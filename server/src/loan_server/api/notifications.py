"""Decision notifications: short-poll endpoint the customer app hits (~4s)."""

import json

from fastapi import APIRouter

from loan_server.api.deps import CustomerId, DbDep
from loan_server.api.schemas import NotificationDTO
from loan_server.db.repo_cases import read_notifications_after
from loan_server.domain.models import DecisionMessage

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationDTO])
def poll(db: DbDep, customer_id: CustomerId, after: int = 0) -> list[NotificationDTO]:
    records = read_notifications_after(db, customer_id, after)
    result: list[NotificationDTO] = []
    for record in records:
        payload = json.loads(record.payload_json)
        result.append(
            NotificationDTO(
                seq=record.seq,
                request_id=payload["requestId"],
                session_id=payload["sessionId"],
                decision_type=payload["decisionType"],
                status_pill=payload["statusPill"],
                message=DecisionMessage.model_validate(payload["message"]),
            )
        )
    return result
