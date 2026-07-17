"""Officer console: queue, case detail, staged decision, confirm-send, copilot."""

from datetime import UTC, datetime

from fastapi import APIRouter

from loan_server.api.deps import DbDep, LocaleDep, OfficerId, RulebookDep
from loan_server.api.schemas import (
    ConfirmRequest,
    ConfirmResponse,
    CopilotRequest,
    CopilotResponse,
    DecisionRequest,
    DecisionResponse,
)
from loan_server.db.repo_cases import get_case, list_cases
from loan_server.domain.models import OfficerCase
from loan_server.services import copilot as copilot_service
from loan_server.services import officer as officer_service

router = APIRouter(prefix="/api/officer", tags=["officer"])


@router.get("/queue", response_model=list[OfficerCase])
def queue(db: DbDep, officer_id: OfficerId, filter: str = "all") -> list[OfficerCase]:
    _ = officer_id
    cases = list_cases(db, datetime.now(UTC))
    if filter == "flagged":
        return [c for c in cases if c.flagged]
    if filter == "needs":
        return [c for c in cases if c.needs_docs]
    return cases


@router.get("/cases/{case_id}", response_model=OfficerCase)
def get_officer_case(db: DbDep, officer_id: OfficerId, case_id: str) -> OfficerCase:
    _ = officer_id
    return get_case(db, case_id, datetime.now(UTC))


@router.post("/cases/{case_id}/decision", response_model=DecisionResponse)
def stage_decision(
    db: DbDep, officer_id: OfficerId, locale: LocaleDep, case_id: str, body: DecisionRequest
) -> DecisionResponse:
    draft = officer_service.stage_decision(
        db, case_id, body.type, body.reason, officer_id, locale, datetime.now(UTC)
    )
    return DecisionResponse(draft=draft)


@router.post("/cases/{case_id}/confirm-send", response_model=ConfirmResponse)
def confirm_send(
    db: DbDep, officer_id: OfficerId, locale: LocaleDep, case_id: str, body: ConfirmRequest
) -> ConfirmResponse:
    result = officer_service.confirm_send(
        db, case_id, body.type, body.reason, body.body, officer_id, locale, datetime.now(UTC)
    )
    return ConfirmResponse(
        case=result.case,
        request=result.request,
        message=result.decision_message,
        notification_seq=result.notification_seq,
    )


@router.post("/cases/{case_id}/copilot", response_model=CopilotResponse)
def copilot(
    db: DbDep, officer_id: OfficerId, locale: LocaleDep, case_id: str, body: CopilotRequest
) -> CopilotResponse:
    _ = officer_id
    case = get_case(db, case_id, datetime.now(UTC))
    return CopilotResponse(answer=copilot_service.answer(body.question, case.verdict, locale))
