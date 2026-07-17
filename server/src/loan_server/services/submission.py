"""Submission: freeze the assessed card into an officer case + customer request.

One logical transaction's worth of writes: allocate the next request number,
freeze the verdict + snapshot + transcript into a `cases` row (the officer sees
exactly this, nothing recomputed), open the customer `requests` row, and append
the `systemRequestSent` + `agentSubmittedFollowup` chat messages. The snapshot
is re-derived deterministically and its hash is asserted equal to the card's, so
a tampered card cannot be submitted.
"""

from dataclasses import dataclass
from datetime import datetime

from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_cases import insert_case, insert_request, next_counter
from loan_server.db.repo_chat import append_message, get_messages, get_session
from loan_server.domain.models import (
    AgentMessage,
    AgentSubmittedFollowupText,
    BriefEligibleText,
    BriefIneligibleText,
    BriefNeedsInfoText,
    CardMessage,
    ChatMessage,
    LoanRequest,
    Locale,
    LocalizedText,
    OfficerCase,
    Product,
    SystemMessage,
    SystemRequestSentText,
    TranscriptEntry,
    Verdict,
)
from loan_server.domain.rulebook import RulebookConfig
from loan_server.services.assessment import assess
from loan_server.services.format import format_request_date, now_time
from loan_server.services.ids import new_message_id
from loan_server.services.text import cust_you_suffix


class SubmissionError(Exception):
    """The referenced card message is missing or the snapshot no longer matches."""


@dataclass(frozen=True)
class SubmissionResult:
    request: LoanRequest
    case: OfficerCase
    messages: list[ChatMessage]


def _is_flagged(verdict: Verdict) -> bool:
    return verdict.confidence == "low" or verdict.status != "eligible"


def _has_verified_income(verdict: Verdict) -> bool:
    return any(r.rule == "incomeVerified" and r.passed is True for r in verdict.reasons)


def _build_brief(verdict: Verdict, product: Product, amount: int) -> LocalizedText:
    if verdict.status == "eligible":
        return BriefEligibleText(
            kind="briefEligible",
            product=product,
            amount=amount,
            min=verdict.min if verdict.min is not None else amount,
            max=verdict.max if verdict.max is not None else amount,
            low_confidence=verdict.confidence == "low",
        )
    if verdict.status == "needsInfo":
        return BriefNeedsInfoText(kind="briefNeedsInfo", product=product, amount=amount)
    return BriefIneligibleText(kind="briefIneligible", product=product, amount=amount)


def _transcript(messages: list[ChatMessage]) -> list[TranscriptEntry]:
    entries: list[TranscriptEntry] = []
    for message in messages:
        if isinstance(message, AgentMessage):
            entries.append(TranscriptEntry(role="agent", text=message.text))
        elif isinstance(message, SystemMessage):
            continue
        elif message.kind == "customer":
            entries.append(TranscriptEntry(role="customer", text=message.text))
    return entries


def submit_request(
    db: Db,
    session_id: str,
    card_message_id: str,
    forced: bool,
    locale: Locale,
    cfg: RulebookConfig,
    now: datetime,
) -> SubmissionResult:
    session = get_session(db, session_id)
    if session.product is None or session.amount is None:
        raise SubmissionError(f"session {session_id} has no product/amount to submit")
    product: Product = session.product
    amount = session.amount

    messages = get_messages(db, session_id)
    card = next(
        (m for m in messages if isinstance(m, CardMessage) and m.id == card_message_id), None
    )
    if card is None:
        raise SubmissionError(f"no card message {card_message_id!r} in session {session_id}")

    result = assess(db, session, cfg)
    if result.short_hash != card.snapshot_hash:
        raise SubmissionError(
            f"snapshot mismatch for card {card_message_id}: card={card.snapshot_hash} "
            f"recomputed={result.short_hash}"
        )

    created_at = now.isoformat()
    verdict = card.verdict
    transcript = _transcript(messages)
    brief = _build_brief(verdict, product, amount)
    has_docs = _has_verified_income(verdict)
    date = format_request_date(now)
    followup = AgentMessage(
        id=new_message_id(), kind="agent", text=AgentSubmittedFollowupText(kind="agentSubmittedFollowup")
    )

    # All writes commit or roll back together: allocate the request number, freeze the
    # case + request, append the chat messages, and chain the audit event as one unit.
    # `db.tx()` is reentrant, so the self-committing repo helpers below join this
    # transaction and only commit when the block exits cleanly.
    with db.tx():
        number = next_counter(db, "req")
        req_id = f"#{number}"
        case_id = f"C-{number}"
        sent_message = SystemMessage(
            id=new_message_id(),
            kind="system",
            text=SystemRequestSentText(kind="systemRequestSent", request_id=req_id, time=now_time(now)),
        )

        case = OfficerCase(
            id=case_id,
            ref=cust_you_suffix(session.customer_id, locale),
            product=product,
            amount=amount,
            ai=verdict.status,
            conf=verdict.confidence,
            wait="",
            flagged=_is_flagged(verdict),
            needs_docs=False,
            verdict=verdict,
            snapshot_hash=card.snapshot_hash,
            transcript=transcript,
            has_docs=has_docs,
            brief=brief,
            req_id=req_id,
            is_customer=True,
            sent=False,
            decision_type=None,
        )
        insert_case(db, case, result.snapshot_json, created_at)

        insert_request(
            db,
            request_id=req_id,
            case_id=case_id,
            session_id=session_id,
            customer_id=session.customer_id,
            product=product,
            amount=amount,
            tenor=session.tenor,
            status="under_review",
            forced=forced,
            verdict=verdict,
            snapshot_hash=card.snapshot_hash,
            date=date,
            created_at=created_at,
        )

        append_message(db, session_id, sent_message)
        append_message(db, session_id, followup)

        append_event(
            db,
            actor=f"customer:{session.customer_id}",
            event_type="request.submit",
            session_id=session_id,
            case_id=case_id,
            payload={"requestId": req_id, "forced": forced, "snapshotHash": card.snapshot_hash},
        )

    request = LoanRequest(
        id=req_id,
        case_id=case_id,
        product=product,
        amount=amount,
        tenor=session.tenor,
        verdict=verdict,
        snapshot_hash=card.snapshot_hash,
        status="under_review",
        date=date,
        forced=forced,
        transcript=transcript,
        has_docs=has_docs,
        decision=None,
    )
    return SubmissionResult(request=request, case=case, messages=[sent_message, followup])
