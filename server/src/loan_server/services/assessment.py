"""The assessment service: the ONLY producer of a Verdict in the running system.

`assess()` reads the customer's facts from the DB (plus the session upload
flag), runs the pure engine, and computes the real sha256 snapshot — no writes,
fully deterministic. `run_assessment()` persists the resulting card message and
returns the id so the SSE layer can emit the `card` event straight from engine
output. The agent (P3) reaches a verdict only through this service.
"""

from dataclasses import dataclass

from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_chat import (
    ChatSession,
    append_message,
    get_session,
    has_uploaded_document,
    set_stage,
)
from loan_server.db.repo_customers import assemble_facts
from loan_server.domain.models import ApplicantFacts, CardMessage, RequestFacts, Verdict
from loan_server.domain.rulebook import RulebookConfig
from loan_server.domain.rules import evaluate
from loan_server.domain.snapshot import canonical_json, short_hash, snapshot_hash
from loan_server.services.ids import new_message_id


class AssessmentIncompleteError(Exception):
    """The session's draft slots are not complete enough to run the engine."""


@dataclass(frozen=True)
class AssessmentResult:
    verdict: Verdict
    full_hash: str
    short_hash: str
    snapshot_json: str
    facts: ApplicantFacts
    request: RequestFacts


def _request_from_session(session: ChatSession) -> RequestFacts:
    if session.product is None or session.amount is None:
        raise AssessmentIncompleteError(
            f"session {session.id} missing product/amount (product={session.product}, "
            f"amount={session.amount})"
        )
    if session.product != "card" and session.tenor is None:
        raise AssessmentIncompleteError(
            f"session {session.id} for product {session.product} needs a tenor before assessment"
        )
    return RequestFacts(product=session.product, amount=session.amount, tenor=session.tenor)


def assess(db: Db, session: ChatSession, cfg: RulebookConfig) -> AssessmentResult:
    """Deterministic: facts → engine → verdict → snapshot hash. No writes."""
    request = _request_from_session(session)
    uploaded = has_uploaded_document(db, session.id)
    facts = assemble_facts(db, session.customer_id, uploaded)
    verdict = evaluate(facts, request, cfg)
    payload = {
        "facts": facts.model_dump(),
        "request": request.model_dump(),
        "verdict": verdict.model_dump(by_alias=True),
        "rulebookVersion": cfg.version,
    }
    snapshot_json = canonical_json(payload)
    full = snapshot_hash(payload)
    return AssessmentResult(
        verdict=verdict,
        full_hash=full,
        short_hash=short_hash(full),
        snapshot_json=snapshot_json,
        facts=facts,
        request=request,
    )


def run_assessment(db: Db, session_id: str, cfg: RulebookConfig) -> CardMessage:
    """Assess, persist the card message, advance the stage, audit — return the card."""
    session = get_session(db, session_id)
    result = assess(db, session, cfg)
    card = CardMessage(
        id=new_message_id(),
        kind="card",
        verdict=result.verdict,
        snapshot_hash=result.short_hash,
    )
    append_message(db, session_id, card)
    set_stage(db, session_id, "assessed")
    append_event(
        db,
        actor="engine",
        event_type="rule.eval",
        session_id=session_id,
        case_id=None,
        payload={
            "status": result.verdict.status,
            "confidence": result.verdict.confidence,
            "snapshotHash": result.short_hash,
            "fullHash": result.full_hash,
        },
    )
    return card
