"""The Pydantic models must speak the exact TypeScript wire format — and the
verdict schema must contain no approval state, structurally."""

import json

from loan_server.domain.models import ChatMessage, OfficerCase, Verdict
from pydantic import TypeAdapter

# A verbatim scripted verdict from the demo's rules.ts (card product) — the
# TS-side JSON shape the server must accept and reproduce byte-for-byte.
TS_CARD_VERDICT_JSON = """
{
  "status": "ineligible",
  "min": null,
  "max": null,
  "installment": null,
  "tenor": null,
  "confidence": "normal",
  "reasons": [
    { "rule": "dti", "pass": false, "valuePct": 52, "reqPct": 45 },
    { "rule": "salaryTenure", "pass": true, "valueMonths": 38, "reqMonths": 6 },
    { "rule": "simah", "pass": true, "value": "good", "req": "fair" }
  ],
  "improvement": { "reductionAmount": 2400, "targetDtiPct": 42 },
  "missing": null
}
"""


def test_verdict_round_trips_ts_json_exactly() -> None:
    source = json.loads(TS_CARD_VERDICT_JSON)
    verdict = Verdict.model_validate(source)
    assert verdict.model_dump(by_alias=True) == source


def test_verdict_schema_has_no_approval_state() -> None:
    schema = json.dumps(Verdict.model_json_schema(by_alias=True)).lower()
    assert "approv" not in schema
    assert "decision" not in schema


def test_incomplete_income_verified_serializes_null_pass() -> None:
    source = {"rule": "incomeVerified", "pass": None, "onFile": False}
    adapter: TypeAdapter[object] = TypeAdapter(Verdict.model_fields["reasons"].annotation)
    parsed = adapter.validate_python(
        [source, {"rule": "dti", "pass": True, "valuePct": 39, "reqPct": 45}]
    )
    dumped = adapter.dump_python(parsed, by_alias=True)
    assert dumped[0] == source


def test_chat_message_union_discriminates_on_kind() -> None:
    adapter: TypeAdapter[object] = TypeAdapter(ChatMessage)
    card = adapter.validate_python(
        {
            "id": "m1",
            "kind": "card",
            "verdict": json.loads(TS_CARD_VERDICT_JSON),
            "snapshotHash": "0xABC…DEF",
        }
    )
    assert type(card).__name__ == "CardMessage"
    decision = adapter.validate_python(
        {
            "id": "m2",
            "kind": "decision",
            "decisionType": "approve",
            "officer": "L. NASSAR",
            "reason": "clean profile",
            "amount": 20000,
            "tenor": 24,
            "body": "Good news…",
        }
    )
    assert type(decision).__name__ == "DecisionMessage"


def test_officer_case_wire_format_matches_ts_field_names() -> None:
    case_json = {
        "id": "C-4821",
        "ref": "CUST·4471 (you)",
        "product": "personal",
        "amount": 20000,
        "ai": "eligible",
        "conf": "normal",
        "wait": "2m",
        "flagged": False,
        "needsDocs": False,
        "verdict": json.loads(TS_CARD_VERDICT_JSON),
        "snapshotHash": "0xABC…DEF",
        "transcript": [{"role": "customer", "text": {"kind": "verbatim", "text": "hello"}}],
        "hasDocs": False,
        "brief": {"kind": "briefIneligible", "product": "personal", "amount": 20000},
        "reqId": "#4821",
        "isCustomer": True,
        "sent": False,
        "decisionType": None,
    }
    case = OfficerCase.model_validate(case_json)
    assert case.model_dump(by_alias=True) == case_json
