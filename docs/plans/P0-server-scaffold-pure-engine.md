# P0 — Server scaffold + pure domain engine

**Status: DONE** (2026-07-16)

## Goal

Create `server/` (uv-managed Python 3.13 package) with the pure domain layer: Pydantic mirrors of the TS contract, JS-parity money math, versioned rulebook config, the deterministic rule engine, and real snapshot hashing — fully unit-tested, `mypy --strict` clean, no I/O and no LLM anywhere in `domain/`.

## Delivered

- `server/pyproject.toml` — deps: fastapi, uvicorn, pydantic, pydantic-settings, langchain, langgraph, langchain-ollama, sse-starlette; dev: pytest, mypy, httpx. `uv sync --all-groups` resolves clean.
- `server/src/loan_server/config.py` — pydantic-settings: `OLLAMA_BASE_URL`, `OLLAMA_MODEL` (default `qwen3.6:latest`), `DB_PATH`, `RULEBOOK_PATH`, `LOG_LEVEL`.
- `server/src/loan_server/logging_setup.py` — stdlib JSON logging; dynamic values as structured fields.
- `server/src/loan_server/domain/models.py` — field-for-field Pydantic mirrors of `loan-assistant/src/domain/types.ts`: `Verdict`, the 4-variant `RuleResult` union (discriminator `rule`; TS `pass` ↔ Python `passed` via alias), full 17-variant `LocalizedText` union, `ChatMessage` union, `LoanRequest`, `OfficerCase`, `TranscriptEntry`, `RequestDecision`; camelCase wire format via `to_camel` alias generator, `extra="forbid"`. Plus server-internal `ApplicantFacts` / `RequestFacts`.
- `server/src/loan_server/domain/money.py` — `js_round` (Math.round parity: floor(x+0.5)), `installment(amount, months, annual_flat_rate)`, `estimated_range` (±10% to nearest 100), `ceil_to_100`.
- `server/src/loan_server/domain/rulebook.py` — `RulebookConfig` + `load_rulebook` with explicit `RulebookError`s. Thresholds come only from `rulebook.json`; the engine holds no hardcoded numbers.
- `server/src/loan_server/domain/rules.py` — pure engine: per-product rule sets from config; DTI includes the requested loan's installment; status ladder fail→`ineligible` (+improvement when DTI fails), indeterminate→`needsInfo`+missing doc, else `eligible`; LOW confidence when any passing margin sits in the calibrated band OR income verification rests on a just-uploaded, officer-unverified document (this reproduces the demo's car-upload→LOW flow).
- `server/src/loan_server/domain/snapshot.py` — canonical JSON (sorted keys, compact, no NaN), sha256, `short_hash` display form (`0x3B1…9AC`).
- `server/rulebook.json` — initial config (version 2026.07-r1); regenerated and asserted by P1 calibration.
- Tests (24): `test_money_parity.py` (vectors match `domain.test.ts`: installment(15000,24)=694, installment(20000,24)=925, range(20000)=18000/22000), `test_rules.py` (truth table: eligible/normal, DTI-fail improvement reproduces the demo's 2400/42, needsInfo missing doc, upload→eligible LOW, DTI/tenure/simah borderline LOWs incl. seed case C-4820 logic, no-improvement on tenure fail, positive-income guard, no approval language), `test_snapshot.py`, `test_contract.py` (byte round-trip of a verbatim rules.ts verdict; schema contains no "approv"/"decision"; ChatMessage/OfficerCase wire formats).

## Deviations from the original sketch (all deliberate)

- `RuleResult.pass` → Python field `passed` with alias/serialization `"pass"` (`pass` is a Python keyword).
- Improvement amounts round **up** to the next SAR 100 (`ceil_to_100`) so small incomes never produce a "reduce by SAR 0" step; demo parity (2400) preserved.
- `default_tenor_months: 24` added to the rulebook (cards carry no tenor; the demo used `tenor ?? 24`).
- `rules_by_product` added to the rulebook: personal/card → [dti, salaryTenure, simah]; car → [dti, salaryTenure, incomeVerified] (mirrors the demo's per-product reason sets).

## Verification (ran clean 2026-07-16)

```bash
cd "project UI/server"
uv run pytest -q     # 24 passed
uv run mypy src tests  # Success: no issues found in 13 source files
```
