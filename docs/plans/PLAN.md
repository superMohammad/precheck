# PLAN — Loan Assistant: real backend (Ollama agent + deterministic rule engine + officer console + append-only audit)

Approved 2026-07-16. Full design rationale lives in the phase files; this is the index.

## Context

`loan-assistant/` is a finished clickable demo: scripted verdicts in `src/domain/rules.ts:buildVerdict`, setTimeout orchestration in `src/store/useAppStore.ts`, cosmetic Math.random snapshot hash, zero networking/persistence. This plan replaces the simulation with a real system: an authenticated customer chats with ONE AI agent running fully locally (Ollama) on the bank's server; the agent gathers the request conversationally, fetches every number through typed tools (profile, salary history, credit file — never invents a figure); a deterministic engine runs the written rulebook (R-02 income verified, R-03 DTI ≤ 45%, R-07 tenure ≥ 6 mo, R-11 SIMAH ≥ fair) and produces the pre-assessment card. [Send request] freezes a snapshot (data + verdict + transcript) into an officer case; a human — no AI on their side — decides with a mandatory reason; the decision returns into the same chat thread. Every message, tool call, rule evaluation, and action lands in an append-only audit log. The AI's output schema contains no approval state. Proven against the full `../dataset/bank_data.csv` (4,446 clean rows, 28.1% default rate).

## Settled decisions (user, 2026-07-16)

1. **Backend: Python 3.13 — FastAPI + LangChain/LangGraph + langchain-ollama**, `uv` + `pyproject.toml`. Pydantic v2 models mirror the TS domain contract (accepted duplication, pinned by parity tests).
2. **Officer copilot stays deterministic** — no LLM on the officer side; Q&A computed from the case's frozen `RuleResult` values; drafts template-based; decisions human-gated (reason + confirm), enforced server-side too.
3. **Dataset: calibrate + seed + backtest** — thresholds & LOW-confidence band derived from real default rates; all 4,446 rows loaded into SQLite as the customer universe; backtest over the full CSV emits the proof report.
4. **Replace the scripted frontend flow fully** — no offline fallback.
- Ollama 0.30.9 confirmed running; default model `qwen3.6:latest`, env-overridable (`gemma4:latest` also installed).

## Key architecture decisions

| Decision | Choice |
|---|---|
| DB access | Raw stdlib `sqlite3`; one `Db` connector class; plain-SQL repo functions. Audit append-only via SQL triggers + sha256 hash chain. |
| Chat transport | POST + SSE (fetch ReadableStream). Events: `status`/`stage`/`token`/`message`/`card`/`done`/`error`. |
| Notifications | Short polling `GET /api/notifications?after=<seq>` (~4s). |
| Snapshot hash | sha256 over canonical JSON of {facts, request, verdict, rulebook version}; same hash on card and case. |
| Chips vs LLM | Quick-reply chips = deterministic fast path; free text = agent; `run_rulebook` tool is the ONLY path to a verdict. |
| Card integrity | `card` SSE event emitted by the server from the engine's output — never parsed from LLM text; Verdict schema has no approval field (contract-tested). |

## Phases

| Phase | File | Status |
|-------|------|--------|
| P0 — Server scaffold + pure domain engine | [P0-server-scaffold-pure-engine.md](P0-server-scaffold-pure-engine.md) | **DONE** |
| P1 — Data layer: schema, repos, calibrate/seed/backtest | [P1-data-layer.md](P1-data-layer.md) | **DONE** |
| P2 — Deterministic API with stubbed agent (SSE) | [P2-deterministic-api.md](P2-deterministic-api.md) | **DONE** |
| P3 — LangGraph agent on Ollama | [P3-langgraph-agent.md](P3-langgraph-agent.md) | **DONE** |
| P4 — Frontend refactor to live API | [P4-frontend-refactor.md](P4-frontend-refactor.md) | **DONE** |
| P5 — E2E hardening + proof docs | [P5-e2e-hardening.md](P5-e2e-hardening.md) | **DONE** |

Statuses: TODO | IN PROGRESS | DONE. Each phase file carries its own verification steps; the frontend must compile at the end of every phase.

## End-to-end verification checklist (final acceptance, run in P5)

1. Persona CUST·4471 → consent gate → chat greeting.
2. Free-text product+amount → agent asks tenor → chip → typing phases (salary/balances/rules) → eligible card: engine-exact range/installment, rule rows with actual-vs-required, disclaimer footer, real short hash.
3. [Send request] → `#4821` system message → Requests screen timeline.
4. `/officer` queue shows C-4821 LOW-first; open case by URL; hard refresh still loads.
5. Decision buttons disabled until reason typed (server also 422s); approve → edit draft → confirm-send.
6. Customer within one poll: push toast + decision bubble in the same thread + status pill + home badge.
7. Needs-docs persona: needsInfo card names salary certificate → upload → docReassess → LOW-confidence eligible card.
8. `GET /api/audit?caseId=C-4821`: full ordered trail, hash-chained; UPDATE attempt aborts.
9. Full AR run: RTL + Arabic agent replies + descriptor messages re-localize.
10. `uv run scripts/backtest.py` regenerates the full-dataset proof report.
