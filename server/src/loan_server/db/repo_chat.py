"""Chat persistence: sessions, draft slots, messages, uploaded documents.

Messages are stored as their full camelCase wire payload (the same bytes the
frontend consumes) under a `kind` column, and re-validated back into the
`ChatMessage` union on read. The session's product/amount/tenor columns are the
agent's draft slots; documents record in-session uploads that flip the R-02
income-verification fact.
"""

from datetime import UTC, datetime

from pydantic import TypeAdapter

from loan_server.db.connection import Db
from loan_server.domain.models import ChatMessage, InternalModel, Locale, Product

_MESSAGE_ADAPTER: TypeAdapter[ChatMessage] = TypeAdapter(ChatMessage)

ChatStage = str  # product|amount|tenor|assessing|assessed|submitted


class ChatSession(InternalModel):
    id: str
    customer_id: str
    locale: Locale
    stage: str
    product: Product | None
    amount: int | None
    tenor: int | None
    created_at: str


class SessionDocument(InternalModel):
    id: int
    doc_type: str
    status: str
    created_at: str


class SessionNotFoundError(Exception):
    """No chat session for the requested id."""


def create_session(db: Db, session_id: str, customer_id: str, locale: Locale, stage: str) -> None:
    created_at = datetime.now(UTC).isoformat()
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO chat_sessions (id, customer_id, locale, stage, product, amount, tenor, created_at)"
            " VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?)",
            (session_id, customer_id, locale, stage, created_at),
        )


def get_session(db: Db, session_id: str) -> ChatSession:
    with db.tx() as conn:
        row = conn.execute(
            "SELECT id, customer_id, locale, stage, product, amount, tenor, created_at"
            " FROM chat_sessions WHERE id = ?",
            (session_id,),
        ).fetchone()
    if row is None:
        raise SessionNotFoundError(f"no chat session with id {session_id!r}")
    return ChatSession(
        id=row["id"],
        customer_id=row["customer_id"],
        locale=row["locale"],
        stage=row["stage"],
        product=row["product"],
        amount=row["amount"],
        tenor=row["tenor"],
        created_at=row["created_at"],
    )


def set_stage(db: Db, session_id: str, stage: str) -> None:
    with db.tx() as conn:
        conn.execute("UPDATE chat_sessions SET stage = ? WHERE id = ?", (stage, session_id))


def set_slots(db: Db, session_id: str, product: Product | None, amount: int | None, tenor: int | None) -> None:
    """Overwrite the agent's draft slots for the session."""
    with db.tx() as conn:
        conn.execute(
            "UPDATE chat_sessions SET product = ?, amount = ?, tenor = ? WHERE id = ?",
            (product, amount, tenor, session_id),
        )


def set_locale(db: Db, session_id: str, locale: Locale) -> None:
    with db.tx() as conn:
        conn.execute("UPDATE chat_sessions SET locale = ? WHERE id = ?", (locale, session_id))


def append_message(db: Db, session_id: str, message: ChatMessage) -> None:
    """Persist one ChatMessage as its wire payload under its `kind`."""
    created_at = datetime.now(UTC).isoformat()
    payload_json = _MESSAGE_ADAPTER.dump_json(message, by_alias=True).decode("utf-8")
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO chat_messages (session_id, kind, payload_json, created_at) VALUES (?, ?, ?, ?)",
            (session_id, message.kind, payload_json, created_at),
        )


def get_messages(db: Db, session_id: str) -> list[ChatMessage]:
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT payload_json FROM chat_messages WHERE session_id = ? ORDER BY id ASC",
            (session_id,),
        ).fetchall()
    return [_MESSAGE_ADAPTER.validate_json(row["payload_json"]) for row in rows]


def add_document(db: Db, session_id: str, doc_type: str, status: str) -> int:
    created_at = datetime.now(UTC).isoformat()
    with db.tx() as conn:
        cursor = conn.execute(
            "INSERT INTO documents (session_id, doc_type, status, created_at) VALUES (?, ?, ?, ?)",
            (session_id, doc_type, status, created_at),
        )
        doc_id = cursor.lastrowid
    if doc_id is None:
        raise RuntimeError("document insert returned no rowid")
    return doc_id


def has_uploaded_document(db: Db, session_id: str) -> bool:
    """Whether any document was uploaded in this session (drives the R-02 flag)."""
    with db.tx() as conn:
        row = conn.execute(
            "SELECT 1 FROM documents WHERE session_id = ? LIMIT 1", (session_id,)
        ).fetchone()
    return row is not None


def get_documents(db: Db, session_id: str) -> list[SessionDocument]:
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT id, doc_type, status, created_at FROM documents WHERE session_id = ? ORDER BY id ASC",
            (session_id,),
        ).fetchall()
    return [
        SessionDocument(
            id=row["id"], doc_type=row["doc_type"], status=row["status"], created_at=row["created_at"]
        )
        for row in rows
    ]
