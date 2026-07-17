"""Read-only audit inspection: the ordered, hash-chained trail for a case/session."""

import json
from typing import Annotated

from fastapi import APIRouter, Query

from loan_server.api.deps import DbDep, OfficerId
from loan_server.api.schemas import AuditEntryDTO
from loan_server.db.repo_audit import read_events

router = APIRouter(prefix="/api/audit", tags=["audit"])

_MAX_ROWS = 1000


@router.get("", response_model=list[AuditEntryDTO])
def read_audit(
    db: DbDep,
    officer_id: OfficerId,
    case_id: Annotated[str | None, Query(alias="caseId")] = None,
    session_id: Annotated[str | None, Query(alias="sessionId")] = None,
) -> list[AuditEntryDTO]:
    _ = officer_id
    rows = read_events(db, session_id=session_id, case_id=case_id, limit=_MAX_ROWS)
    return [
        AuditEntryDTO(
            seq=row["seq"],
            ts=row["ts"],
            actor=row["actor"],
            event_type=row["event_type"],
            session_id=row["session_id"],
            case_id=row["case_id"],
            payload=json.loads(row["payload_json"]),
            prev_hash=row["prev_hash"],
            hash=row["hash"],
        )
        for row in rows
    ]
