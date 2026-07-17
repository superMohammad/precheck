"""The agent turn: a controlled tool-calling loop that streams SSE events.

One free-text customer turn. The model is invoked; if it returns tool calls we
emit the matching typing indicator, execute each tool (which may emit a `stage`
or `card` event), feed the result back, and loop; on a plain reply we persist it
as a verbatim bubble. Every LLM call is audited as `llm.call`, every tool as
`tool.call`. An Ollama fault raises out of the loop and the caller turns it into
an SSE `error` event — no partial card is ever emitted, because the card only
comes from a successful `RunRulebook` tool execution.
"""

import time
from collections.abc import AsyncIterator

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage

from loan_server.agent.events import MessageEvent, StatusEvent
from loan_server.agent.llm import ChatModel
from loan_server.agent.prompts import system_prompt
from loan_server.agent.tools import STATUS_FOR, execute_tool
from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_chat import append_message, get_messages, get_session
from loan_server.domain.models import AgentMessage, ChatMessage, CustomerMessage, VerbatimText
from loan_server.domain.rulebook import RulebookConfig
from loan_server.domain.rules import EngineError
from loan_server.services.ids import new_message_id

MAX_STEPS = 6


class AgentError(Exception):
    """The model returned something the loop cannot act on."""


def _lc_history(messages: list[ChatMessage]) -> list[BaseMessage]:
    """The visible verbatim conversation as LangChain messages (context)."""
    history: list[BaseMessage] = []
    for message in messages:
        if isinstance(message, CustomerMessage) and isinstance(message.text, VerbatimText):
            history.append(HumanMessage(content=message.text.text))
        elif isinstance(message, AgentMessage) and isinstance(message.text, VerbatimText):
            history.append(AIMessage(content=message.text.text))
    return history


def _invoke(
    db: Db, session_id: str, model: ChatModel, messages: list[BaseMessage], model_name: str
) -> AIMessage:
    start = time.monotonic()
    try:
        response = model.invoke(messages)
    except Exception as exc:
        append_event(
            db,
            actor="agent",
            event_type="llm.call",
            session_id=session_id,
            case_id=None,
            payload={"model": model_name, "ok": False, "error": str(exc)},
        )
        raise
    duration_ms = int((time.monotonic() - start) * 1000)
    if not isinstance(response, AIMessage):
        raise AgentError(f"model returned {type(response).__name__}, expected AIMessage")
    append_event(
        db,
        actor="agent",
        event_type="llm.call",
        session_id=session_id,
        case_id=None,
        payload={
            "model": model_name,
            "ok": True,
            "durationMs": duration_ms,
            "messageCount": len(messages),
            "toolCalls": len(response.tool_calls),
        },
    )
    return response


def _persist_customer_text(db: Db, session_id: str, text: str) -> CustomerMessage:
    message = CustomerMessage(
        id=new_message_id(), kind="customer", text=VerbatimText(kind="verbatim", text=text)
    )
    append_message(db, session_id, message)
    append_event(
        db,
        actor="customer",
        event_type="chat.message",
        session_id=session_id,
        case_id=None,
        payload={"id": message.id, "kind": "customer"},
    )
    return message


def _persist_agent_text(db: Db, session_id: str, text: str) -> AgentMessage:
    message = AgentMessage(
        id=new_message_id(), kind="agent", text=VerbatimText(kind="verbatim", text=text)
    )
    append_message(db, session_id, message)
    append_event(
        db,
        actor="agent",
        event_type="chat.message",
        session_id=session_id,
        case_id=None,
        payload={"id": message.id, "kind": "agent"},
    )
    return message


async def run_agent_message(
    db: Db,
    session_id: str,
    text: str,
    cfg: RulebookConfig,
    model: ChatModel,
    model_name: str,
) -> AsyncIterator[dict[str, str]]:
    session = get_session(db, session_id)
    customer_message = _persist_customer_text(db, session_id, text.strip())
    yield MessageEvent(message=customer_message).sse()

    session = get_session(db, session_id)
    lc_messages: list[BaseMessage] = [SystemMessage(content=system_prompt(session, session.locale))]
    lc_messages.extend(_lc_history(get_messages(db, session_id)))

    for _ in range(MAX_STEPS):
        response = _invoke(db, session_id, model, lc_messages, model_name)
        lc_messages.append(response)
        if response.tool_calls:
            for call in response.tool_calls:
                name = call["name"]
                args = call.get("args") or {}
                call_id = call.get("id") or name
                status = STATUS_FOR.get(name)
                if status is not None:
                    yield StatusEvent(key=status).sse()
                try:
                    outcome = execute_tool(db, session_id, cfg, name, args)
                except EngineError as exc:
                    raise AgentError(str(exc)) from exc
                for event in outcome.events:
                    yield event
                lc_messages.append(ToolMessage(content=outcome.result, tool_call_id=call_id))
            continue
        raw = response.content
        content = (raw if isinstance(raw, str) else str(raw)).strip()
        if content:
            agent_message = _persist_agent_text(db, session_id, content)
            yield MessageEvent(message=agent_message).sse()
        return
