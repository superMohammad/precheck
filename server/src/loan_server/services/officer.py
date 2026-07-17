"""Officer decision flow — human-gated, enforced server-side too.

`stage_decision` validates the mandatory reason (empty → 422 upstream) and
returns the drafted customer notification. `confirm_send` performs the fan-out
in one pass: mark the case sent, write the immutable decision row, flip the
request status, append the decision chat message into the customer's thread,
enqueue the notification the customer polls, and audit each step. No LLM
anywhere on this side.
"""

from dataclasses import dataclass
from datetime import datetime

from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_cases import (
    DecisionReasonError,
    add_notification,
    get_case,
    get_request_row,
    insert_decision,
    load_loan_request,
    mark_case_decided,
    set_request_status,
)
from loan_server.db.repo_chat import append_message
from loan_server.domain.models import (
    DecisionMessage,
    DecisionType,
    LoanRequest,
    Locale,
    OfficerCase,
    RequestStatus,
)
from loan_server.domain.snapshot import canonical_json
from loan_server.services.ids import new_message_id
from loan_server.services.text import OFFICER_NAME, draft_body


@dataclass(frozen=True)
class ConfirmResult:
    case: OfficerCase
    decision_message: DecisionMessage | None
    notification_seq: int | None
    request: LoanRequest | None


_REQUEST_STATUS: dict[DecisionType, RequestStatus] = {
    "approve": "approved",
    "decline": "declined",
    "docs": "needs_docs",
}
_STATUS_PILL: dict[DecisionType, str] = {
    "approve": "approved",
    "decline": "declined",
    "docs": "docs",
}


def _decision_amount(case: OfficerCase) -> int:
    return case.verdict.max if case.verdict.max is not None else case.amount


def stage_decision(
    db: Db,
    case_id: str,
    decision_type: DecisionType,
    reason: str,
    officer_id: str,
    locale: Locale,
    now: datetime,
) -> str:
    if not reason.strip():
        raise DecisionReasonError("decision reason must not be blank")
    case = get_case(db, case_id, now)
    amount = _decision_amount(case)
    tenor = case.verdict.tenor if case.verdict.tenor is not None else 0
    draft = draft_body(decision_type, case.product, amount, tenor, reason, locale)
    append_event(
        db,
        actor=f"officer:{officer_id}",
        event_type="officer.decision",
        session_id=None,
        case_id=case_id,
        payload={"type": decision_type, "reason": reason, "staged": True},
    )
    return draft


def confirm_send(
    db: Db,
    case_id: str,
    decision_type: DecisionType,
    reason: str,
    body: str,
    officer_id: str,
    locale: Locale,
    now: datetime,
) -> ConfirmResult:
    if not reason.strip():
        raise DecisionReasonError("decision reason must not be blank")
    case = get_case(db, case_id, now)
    amount = _decision_amount(case)
    created_at = now.isoformat()

    mark_case_decided(db, case_id, decision_type)
    insert_decision(db, case_id, decision_type, reason, amount, OFFICER_NAME, body, created_at)
    append_event(
        db,
        actor=f"officer:{officer_id}",
        event_type="officer.confirm_send",
        session_id=None,
        case_id=case_id,
        payload={"type": decision_type, "reason": reason, "amount": amount},
    )

    if not case.is_customer or case.req_id is None:
        return ConfirmResult(
            case=get_case(db, case_id, now),
            decision_message=None,
            notification_seq=None,
            request=None,
        )

    request_row = get_request_row(db, case.req_id)
    set_request_status(db, case.req_id, _REQUEST_STATUS[decision_type])

    decision_message = DecisionMessage(
        id=new_message_id(),
        kind="decision",
        decision_type=decision_type,
        officer=OFFICER_NAME.upper(),
        reason=reason,
        amount=amount,
        tenor=case.verdict.tenor,
        body=body,
    )
    append_message(db, request_row.session_id, decision_message)

    notification_payload = canonical_json(
        {
            "requestId": case.req_id,
            "sessionId": request_row.session_id,
            "decisionType": decision_type,
            "statusPill": _STATUS_PILL[decision_type],
            "message": decision_message.model_dump(by_alias=True),
        }
    )
    seq = add_notification(db, request_row.customer_id, case.req_id, notification_payload, created_at)
    append_event(
        db,
        actor="system",
        event_type="notification.sent",
        session_id=request_row.session_id,
        case_id=case_id,
        payload={"requestId": case.req_id, "seq": seq, "decisionType": decision_type},
    )

    return ConfirmResult(
        case=get_case(db, case_id, now),
        decision_message=decision_message,
        notification_seq=seq,
        request=load_loan_request(db, case.req_id),
    )
