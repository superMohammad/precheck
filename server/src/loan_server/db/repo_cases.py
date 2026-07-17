"""Officer cases, customer requests, decisions, notifications, ID counters.

A `submit()` freezes the customer's data + verdict + transcript into an
`OfficerCase` row (the snapshot is stored verbatim as JSON so it can never
drift). Officer decisions are append-only in spirit — one row per case — with a
non-blank reason enforced by the schema. Notifications carry a monotonic `seq`
the frontend polls with `?after=<seq>`.

`wait` is not stored: it is derived from `created_at` against the read clock, so
the seeded historical cases reproduce their ages by back-dating `created_at`.
"""

import sqlite3
from datetime import datetime

from pydantic import TypeAdapter

from loan_server.db.connection import Db
from loan_server.domain.models import (
    DecisionType,
    InternalModel,
    LoanRequest,
    LocalizedText,
    OfficerCase,
    Product,
    RequestDecision,
    TranscriptEntry,
    Verdict,
)

_VERDICT_ADAPTER: TypeAdapter[Verdict] = TypeAdapter(Verdict)
_BRIEF_ADAPTER: TypeAdapter[LocalizedText] = TypeAdapter(LocalizedText)
_TRANSCRIPT_ADAPTER: TypeAdapter[list[TranscriptEntry]] = TypeAdapter(list[TranscriptEntry])


class CaseNotFoundError(Exception):
    """No case row for the requested id."""


class CounterNotFoundError(Exception):
    """No counter row for the requested name."""


class DecisionReasonError(Exception):
    """The decision reason is blank — the officer gate is not satisfied."""


class NotificationRecord(InternalModel):
    seq: int
    customer_id: str
    request_id: str
    payload_json: str
    created_at: str


def format_wait(created_at: str, now: datetime) -> str:
    """Age of a case as a compact `2h 10m` / `55m` label."""
    created = datetime.fromisoformat(created_at)
    minutes = max(0, int((now - created).total_seconds() // 60))
    if minutes >= 60:
        return f"{minutes // 60}h {minutes % 60}m"
    return f"{minutes}m"


# ---------- counters ----------


def set_counter(db: Db, name: str, value: int) -> None:
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO counters (name, value) VALUES (?, ?)"
            " ON CONFLICT(name) DO UPDATE SET value = excluded.value",
            (name, value),
        )


def next_counter(db: Db, name: str) -> int:
    """Atomically increment and return a counter (e.g. the request sequence)."""
    with db.tx() as conn:
        updated = conn.execute(
            "UPDATE counters SET value = value + 1 WHERE name = ?", (name,)
        ).rowcount
        if updated == 0:
            raise CounterNotFoundError(f"no counter named {name!r}")
        row = conn.execute("SELECT value FROM counters WHERE name = ?", (name,)).fetchone()
    return int(row["value"])


# ---------- cases ----------


def insert_case(db: Db, case: OfficerCase, snapshot_json: str, created_at: str) -> None:
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO cases (id, ref, product, amount, ai_status, conf, flagged, needs_docs,"
            " has_docs, verdict_json, snapshot_json, snapshot_hash, transcript_json, brief_json,"
            " req_id, is_customer, sent, decision_type, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                case.id,
                case.ref,
                case.product,
                case.amount,
                case.ai,
                case.conf,
                int(case.flagged),
                int(case.needs_docs),
                int(case.has_docs),
                _VERDICT_ADAPTER.dump_json(case.verdict, by_alias=True).decode("utf-8"),
                snapshot_json,
                case.snapshot_hash,
                _TRANSCRIPT_ADAPTER.dump_json(case.transcript, by_alias=True).decode("utf-8"),
                _BRIEF_ADAPTER.dump_json(case.brief, by_alias=True).decode("utf-8"),
                case.req_id,
                int(case.is_customer),
                int(case.sent),
                case.decision_type,
                created_at,
            ),
        )


def _row_to_case(row: sqlite3.Row, now: datetime) -> OfficerCase:
    return OfficerCase(
        id=row["id"],
        ref=row["ref"],
        product=row["product"],
        amount=row["amount"],
        ai=row["ai_status"],
        conf=row["conf"],
        wait=format_wait(row["created_at"], now),
        flagged=bool(row["flagged"]),
        needs_docs=bool(row["needs_docs"]),
        verdict=_VERDICT_ADAPTER.validate_json(row["verdict_json"]),
        snapshot_hash=row["snapshot_hash"],
        transcript=_TRANSCRIPT_ADAPTER.validate_json(row["transcript_json"]),
        has_docs=bool(row["has_docs"]),
        brief=_BRIEF_ADAPTER.validate_json(row["brief_json"]),
        req_id=row["req_id"],
        is_customer=bool(row["is_customer"]),
        sent=bool(row["sent"]),
        decision_type=row["decision_type"],
    )


_CASE_COLUMNS = (
    "id, ref, product, amount, ai_status, conf, flagged, needs_docs, has_docs, verdict_json,"
    " snapshot_hash, transcript_json, brief_json, req_id, is_customer, sent, decision_type, created_at"
)


def get_case(db: Db, case_id: str, now: datetime) -> OfficerCase:
    with db.tx() as conn:
        row = conn.execute(
            f"SELECT {_CASE_COLUMNS} FROM cases WHERE id = ?", (case_id,)
        ).fetchone()
    if row is None:
        raise CaseNotFoundError(f"no case with id {case_id!r}")
    return _row_to_case(row, now)


def list_cases(db: Db, now: datetime) -> list[OfficerCase]:
    """Officer queue: LOW-confidence cases first, then most recent."""
    with db.tx() as conn:
        rows = conn.execute(
            f"SELECT {_CASE_COLUMNS} FROM cases"
            " ORDER BY (conf = 'low') DESC, created_at DESC"
        ).fetchall()
    return [_row_to_case(row, now) for row in rows]


def mark_case_decided(db: Db, case_id: str, decision_type: DecisionType) -> None:
    with db.tx() as conn:
        conn.execute(
            "UPDATE cases SET sent = 1, decision_type = ? WHERE id = ?", (decision_type, case_id)
        )


# ---------- requests ----------


def insert_request(
    db: Db,
    request_id: str,
    case_id: str,
    session_id: str,
    customer_id: str,
    product: Product,
    amount: int,
    tenor: int | None,
    status: str,
    forced: bool,
    verdict: Verdict,
    snapshot_hash: str,
    date: str,
    created_at: str,
) -> None:
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO requests (id, case_id, session_id, customer_id, product, amount, tenor,"
            " status, forced, verdict_json, snapshot_hash, date, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                request_id,
                case_id,
                session_id,
                customer_id,
                product,
                amount,
                tenor,
                status,
                int(forced),
                _VERDICT_ADAPTER.dump_json(verdict, by_alias=True).decode("utf-8"),
                snapshot_hash,
                date,
                created_at,
            ),
        )


def set_request_status(db: Db, request_id: str, status: str) -> None:
    with db.tx() as conn:
        conn.execute("UPDATE requests SET status = ? WHERE id = ?", (status, request_id))


class RequestRow(InternalModel):
    id: str
    case_id: str
    session_id: str
    customer_id: str
    product: Product
    amount: int
    tenor: int | None
    status: str
    forced: bool
    snapshot_hash: str
    date: str


class RequestNotFoundError(Exception):
    """No request row for the requested id."""


_REQUEST_COLUMNS = (
    "id, case_id, session_id, customer_id, product, amount, tenor, status, forced,"
    " verdict_json, snapshot_hash, date"
)


def _row_to_request_row(row: sqlite3.Row) -> RequestRow:
    return RequestRow(
        id=row["id"],
        case_id=row["case_id"],
        session_id=row["session_id"],
        customer_id=row["customer_id"],
        product=row["product"],
        amount=row["amount"],
        tenor=row["tenor"],
        status=row["status"],
        forced=bool(row["forced"]),
        snapshot_hash=row["snapshot_hash"],
        date=row["date"],
    )


def get_request_row(db: Db, request_id: str) -> RequestRow:
    with db.tx() as conn:
        row = conn.execute(
            f"SELECT {_REQUEST_COLUMNS} FROM requests WHERE id = ?", (request_id,)
        ).fetchone()
    if row is None:
        raise RequestNotFoundError(f"no request with id {request_id!r}")
    return _row_to_request_row(row)


def _decision_for(conn: sqlite3.Connection, case_id: str) -> RequestDecision | None:
    row = conn.execute(
        "SELECT type, reason, amount, officer, body FROM decisions WHERE case_id = ?"
        " ORDER BY id DESC LIMIT 1",
        (case_id,),
    ).fetchone()
    if row is None:
        return None
    return RequestDecision(
        type=row["type"],
        reason=row["reason"],
        amount=row["amount"],
        officer=row["officer"],
        text=row["body"],
    )


def _row_to_loan_request(conn: sqlite3.Connection, row: sqlite3.Row) -> LoanRequest:
    case = conn.execute(
        "SELECT transcript_json, has_docs FROM cases WHERE id = ?", (row["case_id"],)
    ).fetchone()
    if case is None:
        raise CaseNotFoundError(f"request {row['id']} references missing case {row['case_id']}")
    return LoanRequest(
        id=row["id"],
        case_id=row["case_id"],
        product=row["product"],
        amount=row["amount"],
        tenor=row["tenor"],
        verdict=_VERDICT_ADAPTER.validate_json(row["verdict_json"]),
        snapshot_hash=row["snapshot_hash"],
        status=row["status"],
        date=row["date"],
        forced=bool(row["forced"]),
        transcript=_TRANSCRIPT_ADAPTER.validate_json(case["transcript_json"]),
        has_docs=bool(case["has_docs"]),
        decision=_decision_for(conn, row["case_id"]),
    )


def load_loan_request(db: Db, request_id: str) -> LoanRequest:
    with db.tx() as conn:
        row = conn.execute(
            f"SELECT {_REQUEST_COLUMNS} FROM requests WHERE id = ?", (request_id,)
        ).fetchone()
        if row is None:
            raise RequestNotFoundError(f"no request with id {request_id!r}")
        return _row_to_loan_request(conn, row)


def list_loan_requests_by_customer(db: Db, customer_id: str) -> list[LoanRequest]:
    with db.tx() as conn:
        rows = conn.execute(
            f"SELECT {_REQUEST_COLUMNS} FROM requests WHERE customer_id = ? ORDER BY created_at DESC",
            (customer_id,),
        ).fetchall()
        return [_row_to_loan_request(conn, row) for row in rows]


# ---------- decisions ----------


def insert_decision(
    db: Db,
    case_id: str,
    decision_type: DecisionType,
    reason: str,
    amount: int,
    officer: str,
    body: str,
    created_at: str,
) -> int:
    if not reason.strip():
        raise DecisionReasonError("decision reason must be non-blank")
    with db.tx() as conn:
        cursor = conn.execute(
            "INSERT INTO decisions (case_id, type, reason, amount, officer, body, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (case_id, decision_type, reason, amount, officer, body, created_at),
        )
        decision_id = cursor.lastrowid
    if decision_id is None:
        raise RuntimeError("decision insert returned no rowid")
    return decision_id


# ---------- notifications ----------


def add_notification(
    db: Db, customer_id: str, request_id: str, payload_json: str, created_at: str
) -> int:
    with db.tx() as conn:
        cursor = conn.execute(
            "INSERT INTO notifications (customer_id, request_id, payload_json, created_at)"
            " VALUES (?, ?, ?, ?)",
            (customer_id, request_id, payload_json, created_at),
        )
        seq = cursor.lastrowid
    if seq is None:
        raise RuntimeError("notification insert returned no rowid")
    return seq


def read_notifications_after(db: Db, customer_id: str, after_seq: int) -> list[NotificationRecord]:
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT seq, customer_id, request_id, payload_json, created_at FROM notifications"
            " WHERE customer_id = ? AND seq > ? ORDER BY seq ASC",
            (customer_id, after_seq),
        ).fetchall()
    return [
        NotificationRecord(
            seq=row["seq"],
            customer_id=row["customer_id"],
            request_id=row["request_id"],
            payload_json=row["payload_json"],
            created_at=row["created_at"],
        )
        for row in rows
    ]
