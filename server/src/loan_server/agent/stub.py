"""Deterministic stub responder behind the SSE protocol (P2).

Mirrors the prototype's slot-gathering flow with zero LLM: quick replies are the
fast path, free text parses an amount at the amount stage and otherwise returns a
descriptor fallback. When the slots are complete it calls the assessment service,
which is the only thing that produces the `card` event. P3 replaces this module
with the LangGraph agent without changing a single event.
"""

import re
from collections.abc import AsyncIterator
from typing import cast, get_args

from loan_server.agent.events import CardEvent, MessageEvent, StageEvent, StatusEvent, SlotsDTO
from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_chat import (
    ChatSession,
    add_document,
    append_message,
    get_session,
    set_slots,
    set_stage,
)
from loan_server.domain.models import (
    AgentAskAmountText,
    AgentAskTenorText,
    AgentDraftFallbackAmountText,
    AgentDraftFallbackOtherText,
    AgentDraftFallbackProductText,
    AgentMessage,
    ChatMessage,
    CustomerChoseAmountText,
    CustomerChoseProductText,
    CustomerChoseTenorText,
    CustomerMessage,
    LocalizedText,
    Product,
    SystemDocReceivedText,
    SystemMessage,
    VerbatimText,
)
from loan_server.domain.rulebook import RulebookConfig
from loan_server.services.assessment import run_assessment
from loan_server.services.ids import new_message_id

MIN_AMOUNT = 1000
_ACTOR_BY_KIND = {"customer": "customer", "agent": "agent", "system": "system"}


def _slots(session: ChatSession) -> SlotsDTO:
    return SlotsDTO(product=session.product, amount=session.amount, tenor=session.tenor)


def _emit(db: Db, session_id: str, message: ChatMessage) -> dict[str, str]:
    append_message(db, session_id, message)
    append_event(
        db,
        actor=_ACTOR_BY_KIND[message.kind],
        event_type="chat.message",
        session_id=session_id,
        case_id=None,
        payload={"id": message.id, "kind": message.kind},
    )
    return MessageEvent(message=message).sse()


def _agent(text: LocalizedText) -> AgentMessage:
    return AgentMessage(id=new_message_id(), kind="agent", text=text)


async def _emit_assessment(db: Db, session: ChatSession, cfg: RulebookConfig) -> AsyncIterator[dict[str, str]]:
    set_stage(db, session.id, "assessing")
    yield StatusEvent(key="salary").sse()
    yield StatusEvent(key="balances").sse()
    yield StatusEvent(key="rules").sse()
    card = run_assessment(db, session.id, cfg)
    yield CardEvent(
        verdict=card.verdict, snapshot_hash=card.snapshot_hash, message_id=card.id
    ).sse()


async def _apply_amount(
    db: Db, session: ChatSession, amount: int, cfg: RulebookConfig
) -> AsyncIterator[dict[str, str]]:
    set_slots(db, session.id, session.product, amount, session.tenor)
    session = get_session(db, session.id)
    if session.product == "card":
        async for event in _emit_assessment(db, session, cfg):
            yield event
        return
    set_stage(db, session.id, "tenor")
    yield _emit(db, session.id, _agent(AgentAskTenorText(kind="agentAskTenor")))
    yield StageEvent(stage="tenor", slots=_slots(get_session(db, session.id))).sse()


async def run_quick_reply(
    db: Db, session_id: str, slot: str, value: str, cfg: RulebookConfig
) -> AsyncIterator[dict[str, str]]:
    session = get_session(db, session_id)
    if slot == "product":
        if value not in get_args(Product):
            raise ValueError(f"unknown product {value!r}")
        product = cast(Product, value)
        yield _emit(
            db,
            session_id,
            CustomerMessage(
                id=new_message_id(),
                kind="customer",
                text=CustomerChoseProductText(kind="customerChoseProduct", product=product),
            ),
        )
        set_slots(db, session_id, product, session.amount, session.tenor)
        set_stage(db, session_id, "amount")
        yield _emit(db, session_id, _agent(AgentAskAmountText(kind="agentAskAmount", product=product)))
        yield StageEvent(stage="amount", slots=_slots(get_session(db, session_id))).sse()
    elif slot == "amount":
        amount = int(value)
        yield _emit(
            db,
            session_id,
            CustomerMessage(
                id=new_message_id(),
                kind="customer",
                text=CustomerChoseAmountText(kind="customerChoseAmount", amount=amount),
            ),
        )
        async for event in _apply_amount(db, get_session(db, session_id), amount, cfg):
            yield event
    elif slot == "tenor":
        tenor = int(value)
        yield _emit(
            db,
            session_id,
            CustomerMessage(
                id=new_message_id(),
                kind="customer",
                text=CustomerChoseTenorText(kind="customerChoseTenor", months=tenor),
            ),
        )
        set_slots(db, session_id, session.product, session.amount, tenor)
        async for event in _emit_assessment(db, get_session(db, session_id), cfg):
            yield event
    else:
        raise ValueError(f"unknown quick-reply slot {slot!r}")


async def run_message(
    db: Db, session_id: str, text: str, cfg: RulebookConfig
) -> AsyncIterator[dict[str, str]]:
    session = get_session(db, session_id)
    trimmed = text.strip()
    yield _emit(
        db,
        session_id,
        CustomerMessage(
            id=new_message_id(), kind="customer", text=VerbatimText(kind="verbatim", text=trimmed)
        ),
    )
    digits = re.sub(r"[^0-9]", "", trimmed)
    number = int(digits) if digits else None
    if session.stage == "amount" and number is not None and number >= MIN_AMOUNT:
        yield _emit(
            db,
            session_id,
            CustomerMessage(
                id=new_message_id(),
                kind="customer",
                text=CustomerChoseAmountText(kind="customerChoseAmount", amount=number),
            ),
        )
        async for event in _apply_amount(db, get_session(db, session_id), number, cfg):
            yield event
    elif session.stage == "amount":
        yield _emit(db, session_id, _agent(AgentDraftFallbackAmountText(kind="agentDraftFallbackAmount")))
    elif session.stage == "product":
        yield _emit(db, session_id, _agent(AgentDraftFallbackProductText(kind="agentDraftFallbackProduct")))
    else:
        yield _emit(db, session_id, _agent(AgentDraftFallbackOtherText(kind="agentDraftFallbackOther")))


async def run_document(
    db: Db, session_id: str, doc_type: str, cfg: RulebookConfig
) -> AsyncIterator[dict[str, str]]:
    add_document(db, session_id, doc_type, "received")
    append_event(
        db,
        actor="customer",
        event_type="doc.upload",
        session_id=session_id,
        case_id=None,
        payload={"docType": doc_type},
    )
    yield _emit(
        db,
        session_id,
        SystemMessage(
            id=new_message_id(), kind="system", text=SystemDocReceivedText(kind="systemDocReceived")
        ),
    )
    yield StatusEvent(key="docReassess").sse()
    card = run_assessment(db, session_id, cfg)
    yield CardEvent(
        verdict=card.verdict, snapshot_hash=card.snapshot_hash, message_id=card.id
    ).sse()
