"""Append-only audit log with a sha256 hash chain.

Every consequential event in the system lands here: chat messages, LLM calls,
tool calls (args + result), rule evaluations, submissions, officer actions,
notifications. Rows can only be inserted — schema triggers abort UPDATE and
DELETE — and each row's hash covers the previous row's hash, so any tampering
breaks the chain.
"""

from datetime import UTC, datetime
from typing import Any

from loan_server.db.connection import Db
from loan_server.domain.snapshot import canonical_json, snapshot_hash

GENESIS_HASH = "0" * 64

AuditEventType = str  # e.g. 'chat.message', 'llm.call', 'tool.call', 'rule.eval', …


def append_event(
    db: Db,
    actor: str,
    event_type: AuditEventType,
    session_id: str | None,
    case_id: str | None,
    payload: dict[str, Any],
) -> int:
    """Append one event, chaining its hash to the previous row. Returns seq."""
    ts = datetime.now(UTC).isoformat()
    payload_json = canonical_json(payload)
    with db.tx() as conn:
        row = conn.execute("SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1").fetchone()
        prev_hash = row["hash"] if row is not None else GENESIS_HASH
        row_hash = snapshot_hash(
            {
                "ts": ts,
                "actor": actor,
                "event_type": event_type,
                "session_id": session_id,
                "case_id": case_id,
                "payload_json": payload_json,
                "prev_hash": prev_hash,
            }
        )
        cursor = conn.execute(
            "INSERT INTO audit_log (ts, actor, event_type, session_id, case_id, payload_json, prev_hash, hash)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (ts, actor, event_type, session_id, case_id, payload_json, prev_hash, row_hash),
        )
        seq = cursor.lastrowid
        if seq is None:
            raise RuntimeError("audit insert returned no rowid")
        return seq


def read_events(
    db: Db, session_id: str | None, case_id: str | None, limit: int
) -> list[dict[str, Any]]:
    """Ordered audit trail, optionally filtered by session and/or case."""
    clauses: list[str] = []
    params: list[str | int] = []
    if session_id is not None:
        clauses.append("session_id = ?")
        params.append(session_id)
    if case_id is not None:
        clauses.append("case_id = ?")
        params.append(case_id)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    params.append(limit)
    with db.tx() as conn:
        rows = conn.execute(
            f"SELECT seq, ts, actor, event_type, session_id, case_id, payload_json, prev_hash, hash"
            f" FROM audit_log {where} ORDER BY seq ASC LIMIT ?",
            params,
        ).fetchall()
    return [dict(row) for row in rows]


def verify_chain(db: Db) -> bool:
    """Recompute the full chain; True iff untampered."""
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT ts, actor, event_type, session_id, case_id, payload_json, prev_hash, hash"
            " FROM audit_log ORDER BY seq ASC"
        ).fetchall()
    expected_prev = GENESIS_HASH
    for row in rows:
        if row["prev_hash"] != expected_prev:
            return False
        recomputed = snapshot_hash(
            {
                "ts": row["ts"],
                "actor": row["actor"],
                "event_type": row["event_type"],
                "session_id": row["session_id"],
                "case_id": row["case_id"],
                "payload_json": row["payload_json"],
                "prev_hash": row["prev_hash"],
            }
        )
        if recomputed != row["hash"]:
            return False
        expected_prev = row["hash"]
    return True
