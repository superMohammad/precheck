"""End-to-end API tests over the deterministic stub: full flow, gates, audit."""

from typing import Any
from urllib.parse import quote

from fastapi.testclient import TestClient

from conftest import (
    CUSTOMER,
    NEEDS_DOCS_CUSTOMER,
    customer_headers,
    officer_headers,
    parse_sse,
)


def _quick_reply(client: TestClient, sid: str, slot: str, value: str) -> list[dict[str, Any]]:
    response = client.post(
        f"/api/chat/{sid}/quick-reply",
        json={"slot": slot, "value": value},
        headers=customer_headers(),
    )
    assert response.status_code == 200, response.text
    return parse_sse(response.text)


def _events_of(events: list[dict[str, Any]], name: str) -> list[dict[str, Any]]:
    return [e["data"] for e in events if e["event"] == name]


def _run_happy_path(client: TestClient) -> dict[str, Any]:
    created = client.post("/api/chat/sessions", json={}, headers=customer_headers())
    assert created.status_code == 200, created.text
    sid = created.json()["sessionId"]
    assert created.json()["message"]["kind"] == "agent"

    _quick_reply(client, sid, "product", "personal")
    _quick_reply(client, sid, "amount", "20000")
    tenor_events = _quick_reply(client, sid, "tenor", "24")

    cards = _events_of(tenor_events, "card")
    assert len(cards) == 1
    card = cards[0]
    assert card["verdict"]["status"] == "eligible"
    assert card["verdict"]["confidence"] == "normal"
    assert card["snapshotHash"].startswith("0x")
    assert [e["event"] for e in tenor_events if e["event"] == "done"] == ["done"]
    return {"sid": sid, "cardMessageId": card["messageId"], "verdict": card["verdict"]}


def test_persona_auth(client: TestClient) -> None:
    assert client.post("/api/chat/sessions", json={}).status_code == 401
    unknown = {"X-Persona-Id": quote("CUST·9999")}
    assert client.post("/api/chat/sessions", json={}, headers=unknown).status_code == 404


def test_personas_list(client: TestClient) -> None:
    response = client.get("/api/personas", headers=customer_headers())
    assert response.status_code == 200
    ids = [p["id"] for p in response.json()]
    assert CUSTOMER in ids
    assert len(ids) == 4


def test_full_flow_submit_decision_notify_audit(client: TestClient) -> None:
    happy = _run_happy_path(client)
    sid = happy["sid"]

    submitted = client.post(
        "/api/requests",
        json={"sessionId": sid, "cardMessageId": happy["cardMessageId"], "forced": False},
        headers=customer_headers(),
    )
    assert submitted.status_code == 200, submitted.text
    request = submitted.json()["request"]
    assert request["status"] == "under_review"
    case_id = request["caseId"]
    assert case_id == "C-4821"
    kinds = [m["kind"] for m in submitted.json()["messages"]]
    assert kinds == ["system", "agent"]

    # Officer queue: LOW-confidence first, and the new case is present.
    queue = client.get("/api/officer/queue", headers=officer_headers())
    assert queue.status_code == 200
    rows = queue.json()
    assert any(c["id"] == case_id for c in rows)
    assert rows[0]["conf"] == "low"

    # Reason gate: empty reason is a 422 server-side.
    empty = client.post(
        f"/api/officer/cases/{case_id}/decision",
        json={"type": "approve", "reason": "   "},
        headers=officer_headers(),
    )
    assert empty.status_code == 422

    staged = client.post(
        f"/api/officer/cases/{case_id}/decision",
        json={"type": "approve", "reason": "Income verified, DTI within limit."},
        headers=officer_headers(),
    )
    assert staged.status_code == 200
    draft = staged.json()["draft"]
    assert "approved" in draft.lower()

    confirmed = client.post(
        f"/api/officer/cases/{case_id}/confirm-send",
        json={"type": "approve", "reason": "Income verified, DTI within limit.", "body": draft},
        headers=officer_headers(),
    )
    assert confirmed.status_code == 200, confirmed.text
    assert confirmed.json()["request"]["status"] == "approved"
    assert confirmed.json()["message"]["kind"] == "decision"

    # Customer poll sees exactly one notification.
    notifications = client.get("/api/notifications?after=0", headers=customer_headers())
    assert notifications.status_code == 200
    notes = notifications.json()
    assert len(notes) == 1
    assert notes[0]["decisionType"] == "approve"
    assert notes[0]["requestId"] == request["id"]
    assert notes[0]["sessionId"] == sid

    # Case-scoped audit: filtered to this case, covering each consequential step.
    case_audit = client.get(f"/api/audit?caseId={case_id}", headers=officer_headers())
    assert case_audit.status_code == 200
    entries = case_audit.json()
    assert all(e["caseId"] == case_id for e in entries)
    event_types = {e["eventType"] for e in entries}
    assert {"request.submit", "officer.decision", "officer.confirm_send", "notification.sent"} <= event_types

    # Full log: ordered and hash-chained end to end.
    full = client.get("/api/audit", headers=officer_headers()).json()
    seqs = [e["seq"] for e in full]
    assert seqs == sorted(seqs)
    for prev, curr in zip(full, full[1:], strict=False):
        assert curr["prevHash"] == prev["hash"]


def test_request_list_and_detail(client: TestClient) -> None:
    happy = _run_happy_path(client)
    client.post(
        "/api/requests",
        json={"sessionId": happy["sid"], "cardMessageId": happy["cardMessageId"], "forced": False},
        headers=customer_headers(),
    )
    listing = client.get("/api/requests", headers=customer_headers())
    assert listing.status_code == 200
    assert len(listing.json()) == 1
    request_id = listing.json()[0]["id"]

    detail = client.get(f"/api/requests/{quote(request_id, safe='')}", headers=customer_headers())
    assert detail.status_code == 200
    assert detail.json()["id"] == request_id


def test_needs_docs_upload_flips_to_eligible(client: TestClient) -> None:
    created = client.post(
        "/api/chat/sessions", json={}, headers=customer_headers(NEEDS_DOCS_CUSTOMER)
    )
    sid = created.json()["sessionId"]

    def qr(slot: str, value: str) -> list[dict[str, Any]]:
        response = client.post(
            f"/api/chat/{sid}/quick-reply",
            json={"slot": slot, "value": value},
            headers=customer_headers(NEEDS_DOCS_CUSTOMER),
        )
        assert response.status_code == 200, response.text
        return parse_sse(response.text)

    qr("product", "car")
    qr("amount", "20000")
    tenor_events = qr("tenor", "24")
    first_card = _events_of(tenor_events, "card")[0]
    assert first_card["verdict"]["status"] == "needsInfo"
    assert first_card["verdict"]["missing"] == "salaryCertificate"

    upload = client.post(
        f"/api/chat/{sid}/documents",
        json={"docType": "salaryCertificate"},
        headers=customer_headers(NEEDS_DOCS_CUSTOMER),
    )
    assert upload.status_code == 200, upload.text
    upload_events = parse_sse(upload.text)
    assert any(e["event"] == "status" and e["data"]["key"] == "docReassess" for e in upload_events)
    second_card = _events_of(upload_events, "card")[0]
    assert second_card["verdict"]["status"] == "eligible"
    assert second_card["verdict"]["confidence"] == "low"


def test_officer_copilot_quotes_frozen_values(client: TestClient) -> None:
    # C-4820 is a seeded LOW case with DTI 43% vs 45%.
    response = client.post(
        "/api/officer/cases/C-4820/copilot",
        json={"question": "What is the DTI margin?"},
        headers=officer_headers(),
    )
    assert response.status_code == 200
    answer = response.json()["answer"]
    assert "43%" in answer and "45%" in answer
