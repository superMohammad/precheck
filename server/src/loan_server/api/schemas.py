"""Request/response DTOs for the HTTP surface (camelCase wire format).

Responses reuse the domain contract models (`OfficerCase`, `LoanRequest`,
`ChatMessage`) directly — FastAPI serializes them by alias — so there is one
source of truth for those shapes. These wrappers cover only the envelope fields.
"""

from typing import Any

from loan_server.domain.models import (
    ChatMessage,
    ContractModel,
    DecisionMessage,
    DecisionType,
    LoanRequest,
    OfficerCase,
    Product,
)


class PersonaDTO(ContractModel):
    id: str
    name: str
    employer: str
    monthly_income: float


class SlotsOut(ContractModel):
    product: Product | None
    amount: int | None
    tenor: int | None


class CreateSessionResponse(ContractModel):
    session_id: str
    stage: str
    message: ChatMessage


class MessagesResponse(ContractModel):
    session_id: str
    stage: str
    slots: SlotsOut
    messages: list[ChatMessage]


class MessageRequest(ContractModel):
    text: str


class QuickReplyRequest(ContractModel):
    slot: str
    value: str


class DocumentRequest(ContractModel):
    doc_type: str


class SubmitRequest(ContractModel):
    session_id: str
    card_message_id: str
    forced: bool


class SubmitResponse(ContractModel):
    request: LoanRequest
    messages: list[ChatMessage]


class DecisionRequest(ContractModel):
    type: DecisionType
    reason: str


class DecisionResponse(ContractModel):
    draft: str


class ConfirmRequest(ContractModel):
    type: DecisionType
    reason: str
    body: str


class ConfirmResponse(ContractModel):
    case: OfficerCase
    request: LoanRequest | None
    message: DecisionMessage | None
    notification_seq: int | None


class CopilotRequest(ContractModel):
    question: str


class CopilotResponse(ContractModel):
    answer: str


class NotificationDTO(ContractModel):
    seq: int
    request_id: str
    session_id: str
    decision_type: DecisionType
    status_pill: str
    message: DecisionMessage


class AuditEntryDTO(ContractModel):
    seq: int
    ts: str
    actor: str
    event_type: str
    session_id: str | None
    case_id: str | None
    payload: dict[str, Any]
    prev_hash: str
    hash: str
