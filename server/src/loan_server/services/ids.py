"""Server-generated identifiers for chat messages (stable across rehydration)."""

from uuid import uuid4


def new_message_id() -> str:
    return f"m-{uuid4().hex[:12]}"
