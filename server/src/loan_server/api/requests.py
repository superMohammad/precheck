"""Customer requests: submit (freeze) + persona-scoped list/detail."""

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException

from loan_server.api.deps import CustomerId, DbDep, LocaleDep, RulebookDep
from loan_server.api.schemas import SubmitRequest, SubmitResponse
from loan_server.db.repo_cases import (
    get_request_row,
    list_loan_requests_by_customer,
    load_loan_request,
)
from loan_server.db.repo_chat import get_session
from loan_server.domain.models import LoanRequest
from loan_server.services.submission import submit_request

router = APIRouter(prefix="/api/requests", tags=["requests"])


@router.post("", response_model=SubmitResponse)
def submit(
    db: DbDep, customer_id: CustomerId, locale: LocaleDep, cfg: RulebookDep, body: SubmitRequest
) -> SubmitResponse:
    session = get_session(db, body.session_id)
    if session.customer_id != customer_id:
        raise HTTPException(status_code=403, detail="session does not belong to this persona")
    result = submit_request(
        db,
        session_id=body.session_id,
        card_message_id=body.card_message_id,
        forced=body.forced,
        locale=locale,
        cfg=cfg,
        now=datetime.now(UTC),
    )
    return SubmitResponse(request=result.request, messages=result.messages)


@router.get("", response_model=list[LoanRequest])
def list_requests(db: DbDep, customer_id: CustomerId) -> list[LoanRequest]:
    return list_loan_requests_by_customer(db, customer_id)


@router.get("/{request_id}", response_model=LoanRequest)
def get_request(db: DbDep, customer_id: CustomerId, request_id: str) -> LoanRequest:
    row = get_request_row(db, request_id)  # raises RequestNotFoundError if absent
    if row.customer_id != customer_id:
        raise HTTPException(status_code=403, detail="request does not belong to this persona")
    return load_loan_request(db, request_id)
