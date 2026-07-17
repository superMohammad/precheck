"""Shared test fixtures: a seeded demo DB wired into a live TestClient app."""

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from urllib.parse import quote

import pytest
from fastapi.testclient import TestClient

from loan_server.db.connection import Db
from loan_server.demo_seed import seed_demo
from loan_server.main import create_app

SERVER_DIR = Path(__file__).resolve().parents[1]
RULEBOOK_PATH = SERVER_DIR / "rulebook.json"

CUSTOMER = "CUST·4471"
NEEDS_DOCS_CUSTOMER = "CUST·4474"
OFFICER = "L. Nassar"


def _rulebook_config() -> dict[str, object]:
    data: dict[str, object] = json.loads(RULEBOOK_PATH.read_text(encoding="utf-8"))
    return data


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    db_path = tmp_path / "test.db"
    db = Db(db_path)
    db.create_schema()
    seed_demo(db, _rulebook_config())
    db.close()

    monkeypatch.setenv("DB_PATH", str(db_path))
    monkeypatch.setenv("RULEBOOK_PATH", str(RULEBOOK_PATH))
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client


# Persona/officer ids carry non-ASCII (·) or spaces; the client percent-encodes
# them for the ASCII-only header and the server `unquote`s them back.
def customer_headers(persona: str = CUSTOMER, locale: str = "en") -> dict[str, str]:
    return {"X-Persona-Id": quote(persona), "X-Locale": locale}


def officer_headers(locale: str = "en") -> dict[str, str]:
    return {"X-Officer-Id": quote(OFFICER), "X-Locale": locale}


def parse_sse(text: str) -> list[dict[str, Any]]:
    """Parse an SSE stream body into [{event, data}] with data JSON-decoded."""
    events: list[dict[str, Any]] = []
    event_name: str | None = None
    data_lines: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.rstrip("\r")
        if line.startswith("event:"):
            event_name = line[len("event:") :].strip()
        elif line.startswith("data:"):
            data_lines.append(line[len("data:") :].strip())
        elif line == "":
            if event_name is not None:
                payload = "\n".join(data_lines) or "{}"
                events.append({"event": event_name, "data": json.loads(payload)})
            event_name = None
            data_lines = []
    return events
