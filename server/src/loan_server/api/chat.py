"""Customer chat: session lifecycle, SSE turns, document upload, rehydration."""

from collections.abc import AsyncIterator
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from sse_starlette.sse import EventSourceResponse

from loan_server.agent import react, stub
from loan_server.agent.events import DoneEvent, ErrorEvent
from loan_server.api.deps import (
    CustomerId,
    DbDep,
    LocaleDep,
    ModelDep,
    ModelNameDep,
    RulebookDep,
)
from loan_server.api.schemas import (
    CreateSessionResponse,
    DocumentRequest,
    MessageRequest,
    MessagesResponse,
    QuickReplyRequest,
    SlotsOut,
)
from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_chat import (
    ChatSession,
    append_message,
    create_session,
    get_messages,
    get_session,
    set_locale,
)
from loan_server.domain.models import AgentGreetingText, AgentMessage
from loan_server.services.ids import new_message_id

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _owned_session(db: Db, session_id: str, customer_id: str) -> ChatSession:
    session = get_session(db, session_id)
    if session.customer_id != customer_id:
        raise HTTPException(status_code=403, detail="session does not belong to this persona")
    return session


async def _stream(
    db: Db, session_id: str, turn: AsyncIterator[dict[str, str]]
) -> AsyncIterator[dict[str, str]]:
    """Wrap a turn generator: always terminates with `done`; faults become `error`."""
    try:
        async for event in turn:
            yield event
    except Exception as exc:  # noqa: BLE001 - surfaced to the client as an error event
        append_event(
            db,
            actor="system",
            event_type="chat.error",
            session_id=session_id,
            case_id=None,
            payload={"error": str(exc)},
        )
        yield ErrorEvent(code="agent_error", message=str(exc)).sse()
    yield DoneEvent().sse()


@router.post("/sessions", response_model=CreateSessionResponse)
def create_chat_session(db: DbDep, customer_id: CustomerId, locale: LocaleDep) -> CreateSessionResponse:
    session_id = f"s-{uuid4().hex}"
    create_session(db, session_id, customer_id, locale, stage="product")
    greeting = AgentMessage(
        id=new_message_id(), kind="agent", text=AgentGreetingText(kind="agentGreeting")
    )
    append_message(db, session_id, greeting)
    append_event(
        db,
        actor="agent",
        event_type="chat.message",
        session_id=session_id,
        case_id=None,
        payload={"id": greeting.id, "kind": "agent"},
    )
    return CreateSessionResponse(session_id=session_id, stage="product", message=greeting)


@router.get("/{session_id}/messages", response_model=MessagesResponse)
def get_chat_messages(db: DbDep, customer_id: CustomerId, session_id: str) -> MessagesResponse:
    session = _owned_session(db, session_id, customer_id)
    messages = get_messages(db, session_id)
    return MessagesResponse(
        session_id=session_id,
        stage=session.stage,
        slots=SlotsOut(product=session.product, amount=session.amount, tenor=session.tenor),
        messages=messages,
    )


@router.post("/{session_id}/message")
def post_message(
    db: DbDep,
    customer_id: CustomerId,
    locale: LocaleDep,
    cfg: RulebookDep,
    model: ModelDep,
    model_name: ModelNameDep,
    session_id: str,
    body: MessageRequest,
) -> EventSourceResponse:
    # Free text goes to the LangGraph agent; chips/documents stay deterministic.
    _owned_session(db, session_id, customer_id)
    set_locale(db, session_id, locale)
    turn = react.run_agent_message(db, session_id, body.text, cfg, model, model_name)
    return EventSourceResponse(_stream(db, session_id, turn))


@router.post("/{session_id}/quick-reply")
def post_quick_reply(
    db: DbDep,
    customer_id: CustomerId,
    locale: LocaleDep,
    cfg: RulebookDep,
    session_id: str,
    body: QuickReplyRequest,
) -> EventSourceResponse:
    _owned_session(db, session_id, customer_id)
    set_locale(db, session_id, locale)
    turn = stub.run_quick_reply(db, session_id, body.slot, body.value, cfg)
    return EventSourceResponse(_stream(db, session_id, turn))


@router.post("/{session_id}/documents")
def post_document(
    db: DbDep,
    customer_id: CustomerId,
    locale: LocaleDep,
    cfg: RulebookDep,
    session_id: str,
    body: DocumentRequest,
) -> EventSourceResponse:
    _owned_session(db, session_id, customer_id)
    set_locale(db, session_id, locale)
    turn = stub.run_document(db, session_id, body.doc_type, cfg)
    return EventSourceResponse(_stream(db, session_id, turn))
