"""Agent loop tests with a fake LLM — no Ollama required.

Verifies tool routing, that the card is produced only by the engine path, and
the incomplete-slots guard (RunRulebook before the draft is complete errors back
to the model instead of emitting a card).
"""

import asyncio
import json
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage

from conftest import CUSTOMER, RULEBOOK_PATH
from loan_server.agent.react import run_agent_message
from loan_server.db.connection import Db
from loan_server.demo_seed import seed_demo
from loan_server.db.repo_chat import create_session
from loan_server.domain.money import installment
from loan_server.domain.rulebook import load_rulebook


class FakeModel:
    """Returns scripted AIMessages in order; records how many times it ran."""

    def __init__(self, responses: list[AIMessage]) -> None:
        self._responses = responses
        self.calls = 0

    def invoke(self, messages: list[BaseMessage]) -> BaseMessage:
        response = self._responses[self.calls]
        self.calls += 1
        return response


def _tool_call(name: str, args: dict[str, Any], call_id: str) -> dict[str, Any]:
    return {"name": name, "args": args, "id": call_id, "type": "tool_call"}


def _seed_session(tmp_path: Path, session_id: str) -> Db:
    db = Db(tmp_path / "agent.db")
    db.create_schema()
    seed_demo(db, json.loads(RULEBOOK_PATH.read_text(encoding="utf-8")))
    create_session(db, session_id, CUSTOMER, "en", stage="product")
    return db


def _drain(agen: AsyncIterator[dict[str, str]]) -> list[dict[str, Any]]:
    async def _collect() -> list[dict[str, Any]]:
        events: list[dict[str, Any]] = []
        async for event in agen:
            events.append({"event": event["event"], "data": json.loads(event["data"])})
        return events

    return asyncio.run(_collect())


def test_agent_gathers_and_assesses(tmp_path: Path) -> None:
    db = _seed_session(tmp_path, "s-agent-1")
    cfg = load_rulebook(RULEBOOK_PATH)
    model = FakeModel(
        [
            AIMessage(
                content="",
                tool_calls=[
                    _tool_call("UpdateDraftRequest", {"product": "personal", "amount": 20000, "tenor": 24}, "t1")
                ],
            ),
            AIMessage(content="", tool_calls=[_tool_call("RunRulebook", {}, "t2")]),
            AIMessage(content="Here is your pre-assessment. An officer makes the final call."),
        ]
    )

    events = _drain(run_agent_message(db, "s-agent-1", "personal loan 20000 over 24 months", cfg, model, "fake"))
    types = [e["event"] for e in events]
    assert "stage" in types
    cards = [e["data"] for e in events if e["event"] == "card"]
    assert len(cards) == 1
    assert cards[0]["verdict"]["status"] == "eligible"
    # Card comes from the engine: installment matches a direct money.ts-parity call.
    assert cards[0]["verdict"]["installment"] == installment(20000, 24, cfg.annual_flat_rate)
    messages = [e["data"]["message"] for e in events if e["event"] == "message"]
    assert messages[-1]["kind"] == "agent"
    assert messages[-1]["text"]["kind"] == "verbatim"
    assert model.calls == 3


def test_run_rulebook_before_complete_errors_no_card(tmp_path: Path) -> None:
    db = _seed_session(tmp_path, "s-agent-2")
    cfg = load_rulebook(RULEBOOK_PATH)
    model = FakeModel(
        [
            AIMessage(content="", tool_calls=[_tool_call("RunRulebook", {}, "t1")]),
            AIMessage(content="Which product would you like, and for how much?"),
        ]
    )
    events = _drain(run_agent_message(db, "s-agent-2", "assess me", cfg, model, "fake"))
    assert not any(e["event"] == "card" for e in events)
    assert model.calls == 2


def test_amount_validation_rejects_small_amount(tmp_path: Path) -> None:
    db = _seed_session(tmp_path, "s-agent-3")
    cfg = load_rulebook(RULEBOOK_PATH)
    model = FakeModel(
        [
            AIMessage(content="", tool_calls=[_tool_call("UpdateDraftRequest", {"amount": 500}, "t1")]),
            AIMessage(content="The minimum is SAR 1,000 — how much would you like?"),
        ]
    )
    events = _drain(run_agent_message(db, "s-agent-3", "I want 500", cfg, model, "fake"))
    # Invalid amount does not advance the draft, so no stage event is emitted.
    assert not any(e["event"] == "stage" for e in events)
    assert model.calls == 2
