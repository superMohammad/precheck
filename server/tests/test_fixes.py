"""Regression tests for the five code-review fixes.

Covers: atomic submission rollback, the typed blank-reason error, defensive
numeric tool-arg parsing, and the sessionId now carried on notifications.
"""

import json
from pathlib import Path

import pytest

from conftest import CUSTOMER, RULEBOOK_PATH
from loan_server.agent.tools import _coerce_int, _run_update_draft
from loan_server.api.schemas import NotificationDTO
from loan_server.db.connection import Db
from loan_server.db.repo_cases import DecisionReasonError, insert_decision, next_counter
from loan_server.db.repo_chat import ChatSession, SessionNotFoundError, create_session, get_session
from loan_server.demo_seed import seed_demo


def _seed_db(tmp_path: Path) -> Db:
    db = Db(tmp_path / "fixes.db")
    db.create_schema()
    seed_demo(db, json.loads(RULEBOOK_PATH.read_text(encoding="utf-8")))
    return db


def _counter_value(db: Db, name: str) -> int:
    with db.tx() as conn:
        row = conn.execute("SELECT value FROM counters WHERE name = ?", (name,)).fetchone()
    return int(row["value"])


# ---------- Fix 2: atomic submission via reentrant tx() ----------


def test_tx_rolls_back_all_writes_on_failure(tmp_path: Path) -> None:
    """A raise inside a wrapping tx() rolls back every nested repo write and does
    not advance the counter."""
    db = _seed_db(tmp_path)
    counter_before = _counter_value(db, "req")

    with pytest.raises(RuntimeError):
        with db.tx():
            next_counter(db, "req")  # would-be side effect: counter += 1
            create_session(db, "sess-rollback", CUSTOMER, "en", stage="product")
            raise RuntimeError("boom mid-sequence")

    # Nothing committed: counter untouched and no session row.
    assert _counter_value(db, "req") == counter_before
    with pytest.raises(SessionNotFoundError):
        get_session(db, "sess-rollback")


def test_tx_nested_commits_together(tmp_path: Path) -> None:
    """The outermost tx() is the only one that commits; nested repo helpers join it."""
    db = _seed_db(tmp_path)
    counter_before = _counter_value(db, "req")
    with db.tx():
        next_counter(db, "req")
        create_session(db, "sess-ok", CUSTOMER, "en", stage="product")
    # Committed and visible after the block exits cleanly.
    assert get_session(db, "sess-ok").id == "sess-ok"
    assert _counter_value(db, "req") == counter_before + 1


# ---------- Fix 4: blank decision reason is a typed error, not bare ValueError ----------


def test_insert_decision_blank_reason_raises_typed_error(tmp_path: Path) -> None:
    db = _seed_db(tmp_path)
    with pytest.raises(DecisionReasonError):
        insert_decision(
            db,
            case_id="C-0001",
            decision_type="approve",
            reason="   ",
            amount=20000,
            officer="L. Nassar",
            body="body",
            created_at="2026-07-16T00:00:00+00:00",
        )
    # It must NOT be a ValueError, so the dropped (ValueError, 400) mapping cannot
    # mis-route it to a 400.
    assert not issubclass(DecisionReasonError, ValueError)


# ---------- Fix 5: defensive numeric tool-arg parsing ----------


def test_coerce_int_tolerates_separators_and_rejects_words() -> None:
    assert _coerce_int(20000) == 20000
    assert _coerce_int("20,000") == 20000
    assert _coerce_int("20_000") == 20000
    assert _coerce_int("  5000 ") == 5000
    assert _coerce_int("20k") is None
    assert _coerce_int("twelve") is None
    assert _coerce_int(True) is None


def test_update_draft_returns_error_on_non_numeric_amount(tmp_path: Path) -> None:
    db = _seed_db(tmp_path)
    create_session(db, "sess-draft", CUSTOMER, "en", stage="product")
    session: ChatSession = get_session(db, "sess-draft")

    outcome = _run_update_draft(db, session, {"amount": "20k"})
    assert outcome.result.startswith("error: amount must be a whole number")

    outcome = _run_update_draft(db, session, {"product": "personal", "amount": "20,000", "tenor": 24})
    assert outcome.result.startswith("draft updated")
    assert get_session(db, "sess-draft").amount == 20000


# ---------- Fix 1: notifications carry sessionId ----------


def test_notification_dto_has_session_id() -> None:
    """The DTO the customer polls exposes sessionId so the store can scope the
    decision bubble to the active thread (end-to-end value asserted in test_api.py)."""
    assert "session_id" in NotificationDTO.model_fields
