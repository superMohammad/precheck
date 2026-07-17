# Architecture

How PreCheck is put together, and why. The short version is in the [README](../README.md); this is the detail.

The organizing idea: **the LLM talks, the engine decides, the human approves.** Every structural choice below exists to make that separation impossible to violate by accident.

## Layering

Both sides are strictly layered, and the layering is enforced by convention plus tests rather than by a framework.

### Server (`server/src/loan_server/`)

```
domain/     pure — no I/O, no clock, no randomness, no LLM, no strings
  ↑
db/         one Db connector + plain-SQL repositories over SQLite
  ↑
services/   orchestration — assessment is the SOLE producer of a verdict
  ↑
agent/      the tool-calling loop over ChatOllama, behind the SSE protocol
  ↑
api/        FastAPI routers
```

`domain/` is the heart, and it is deliberately boring: Pydantic models mirroring the TypeScript contract, money math, the rule engine, and the snapshot hash. It imports nothing from the layers above it. You can reason about a verdict without knowing a database or an LLM exists.

### Frontend (`loan-assistant/src/`)

```
domain/     types + pure functions — and NO natural-language strings
  ↓
api/        the network seam: typed fetch per endpoint, SSE reader
  ↓
store/      one Zustand store (customer slice + officer slice)
  ↓
features/   customer screens (phone frame) · officer console (desktop, lazy-loaded)

i18n/       the ONLY place user-visible text lives
```

The frontend has no `buildVerdict`. It cannot compute a verdict even if someone tried — verdicts arrive from the server or not at all.

## The verdict contract

The single most important type in the system:

```python
status:      Literal["eligible", "needsInfo", "ineligible"]   # no approval state
min/max/installment/tenor: int | None
confidence:  Literal["normal", "low"]
reasons:     list[RuleResult]          # discriminated union on `rule`
improvement: VerdictImprovement | None
missing:     MissingDocument | None
```

There is no `approved` field, and adding one would fail `tests/test_contract.py`, which asserts the serialized schema contains neither `"approv"` nor `"decision"`. Approval exists in exactly one place in the system: an officer-authored `RequestDecision` row, which the AI has no path to write.

The wire format is camelCase via a `to_camel` alias generator with `extra="forbid"`. TypeScript's `pass` maps to Python's `passed` (`pass` is a keyword). `test_contract.py` round-trips a verbatim verdict from `rules.ts` byte-for-byte, so the two languages cannot drift.

## Money parity

`domain/money.py` reimplements JavaScript's rounding:

```python
def js_round(x: float) -> int:
    return math.floor(x + 0.5)     # Math.round, NOT Python's banker's rounding
```

Python's built-in `round(0.5)` returns `0`; JavaScript's `Math.round(0.5)` returns `1`. Left alone, the server's installment could differ from the browser's by one riyal — and a card that contradicts the engine destroys the entire trust argument. `test_money_parity.py` pins both to identical vectors (`installment(15000, 24) == 694`, `installment(20000, 24) == 925`, `range(20000) == (18000, 22000)`).

Installments use a flat annual rate of 5.5% from the rulebook: `js_round(amount × (1 + 0.055 × months/12) / months)`. The estimated range is ±10%, rounded to the nearest 100.

## The rule engine

Pure, and driven entirely by `rulebook.json` — no thresholds are hardcoded.

**Status ladder.** Any hard failure → `ineligible` (plus an `improvement` if DTI was the cause). Otherwise any indeterminate rule → `needsInfo` with the missing document named. Otherwise → `eligible`.

**Three-valued logic matters.** `RuleResult.passed` is `bool | None`. R-02 returns `None` when no salary certificate is on file — *unknown*, not *failed*. That is the difference between "we need a document from you" and "you are rejected", and collapsing it to a boolean would make the system lie to people.

**Which rules run** depends on the product (`rules_by_product`): personal and card loans run `dti`/`salaryTenure`/`simah`; car loans run `dti`/`salaryTenure`/`incomeVerified`.

**Improvement**, for DTI failures only, targets 3 points under the ceiling (42%):
`reduction = ceil_to_100(((actual − 42) / 100) × monthly_income)`.

## The snapshot hash

```python
sha256(canonical_json({facts, request, verdict, rulebookVersion}))
```

Canonical means `sort_keys=True`, `separators=(",", ":")`, `ensure_ascii=False`, `allow_nan=False` — so the same inputs always produce the same bytes. Displayed as `0x43D…6A4`.

This hash appears on the customer's card and on the officer's frozen case. If they match, the officer is reviewing exactly what the customer saw — including the facts, the request, and the rulebook version in force at that moment. It is the cheapest possible integrity proof, and it is visible in the UI.

## The agent

**Not** `create_react_agent` or a `StateGraph`. A deliberate deviation, documented in [`plans/P3`](plans/P3-langgraph-agent.md): an explicit tool-calling loop over `ChatOllama.bind_tools`, `MAX_STEPS = 6`. The prebuilt agents own their control flow, and this loop must interleave `status`/`stage`/`card` SSE events between tool steps and audit every call. Owning the loop was cheaper than fighting it.

Model config (`agent/llm.py`): `temperature=0.2`, `num_ctx=8192` (the 32k default only inflates the KV cache), and `keep_alive=-1` to pin the model resident — Ollama unloads idle models after five minutes, and a tens-of-seconds reload would land on the next customer. The `ChatModel` protocol needs only `.invoke`, so tests inject a fake LLM and run without Ollama.

### The five tools

| Tool | Returns | Status event |
|:--|:--|:--|
| `GetCustomerProfile` | Monthly income, employer, salary tenure | — |
| `GetSalaryHistory` | Last 6 months of salary deposits | `salary` |
| `GetCreditFile` | SIMAH grade, obligations, income-verified flag | `balances` |
| `UpdateDraftRequest(product?, amount?, tenor?)` | Persists slots; validates amount ≥ 1000, tenor 6–60; normalizes `"20,000"` → `20000` | — |
| `RunRulebook` | **The only path to a verdict.** Errors if slots are incomplete; otherwise calls the assessment service | `rules` |

The model sees typed Pydantic schemas; execution happens server-side with full context, and every call is audited as `tool.call` (name, args, result truncated to 500 chars).

The prompts (EN + AR) say things like *"NEVER state an income, obligation, DTI, or any number that a tool did not return"* and *"Never say a loan is approved, guaranteed, or granted"* — but the guarantees do not depend on the prompt holding. The schema has no approval state, the card comes only from engine output, and agent text reaches the UI only as opaque `verbatim` bubbles. A jailbroken model can produce a wrong sentence; it cannot produce a wrong card.

**Failure mode:** an Ollama fault raises out of the loop into a single SSE `error` event (code `agent_error`). No partial card is ever emitted. `llm.call ok=false` and `chat.error` are audited.

## Transport

POST + SSE over `fetch`'s `ReadableStream` — not `EventSource`, which cannot POST. Events are a typed union:

```
status{key}  ·  stage{stage, slots}  ·  token{text}  ·  message{ChatMessage}
card{verdict, snapshotHash, messageId}  ·  done  ·  error{code, message}
```

Quick-reply chips take a deterministic fast path (`agent/stub.py`) and never touch the LLM. Free text goes to the agent. Both emit the same event union, so the client cannot tell — and does not care — which produced a card.

Officer decisions reach the customer by short polling: `GET /api/notifications?after=<seq>`, every 4 seconds. Unglamorous and completely adequate; WebSockets would have been infrastructure for its own sake.

## The audit log

The compliance story, and the part worth reading the source for (`db/repo_audit.py`).

```
audit_log(seq, ts, actor, event_type, session_id, case_id, payload_json, prev_hash, hash)
```

- **Append-only via SQL triggers.** `audit_no_update` and `audit_no_delete` both `RAISE(ABORT, 'audit_log is append-only')`. Enforced in the database, so it holds even against a direct `sqlite3` shell — not just against the application.
- **Hash-chained.** `GENESIS_HASH = "0" * 64`; each row's hash covers the previous row's hash:
  `hash = sha256(canonical_json({ts, actor, event_type, session_id, case_id, payload_json, prev_hash}))`.
  Altering any historical row invalidates every row after it.
- **`verify_chain(db)`** recomputes the whole chain and returns True only if untampered.

Actors: `customer:CUST·4471` · `agent` · `engine` · `officer:L. Nassar` · `system`.

Events wired through every path: `chat.message`, `llm.call` (model, durationMs, messageCount, toolCalls, ok), `tool.call`, `rule.eval` (status, confidence, snapshotHash), `doc.upload`, `request.submit`, `officer.decision`, `officer.confirm_send`, `notification.sent`, `chat.error`.

Read it back with `GET /api/audit?caseId=C-4821`.

## Database

Stdlib `sqlite3` in WAL mode, one `Db` connector class, plain-SQL repository functions. No ORM — the schema is small, the queries are simple, and the audit triggers are easier to trust when the SQL is right there.

Tables: `customers`, `salary_history`, `credit_file`, `chat_sessions`, `chat_messages`, `documents`, `cases`, `requests`, `decisions`, `notifications`, `counters`, `rulebook_versions`, `audit_log`.

Note `decisions.reason`: `NOT NULL CHECK (length(trim(reason)) > 0)`. The mandatory-reason rule is enforced in the service, at the API (422), *and* in the schema. Three layers, because it is the one place a human's accountability is recorded.

## API surface

| Method | Path | Purpose |
|:--|:--|:--|
| GET | `/api/personas` | Demo persona picker |
| POST | `/api/chat/sessions` | Create session, return greeting |
| GET | `/api/chat/{id}/messages` | Rehydrate thread (403 across personas) |
| POST | `/api/chat/{id}/message` | **SSE** — agent turn |
| POST | `/api/chat/{id}/quick-reply` | **SSE** — deterministic fast path |
| POST | `/api/chat/{id}/documents` | **SSE** — upload → re-assess |
| POST | `/api/requests` | Freeze snapshot + case + transcript |
| GET | `/api/requests` · `/api/requests/{id}` | Persona-scoped list / detail |
| GET | `/api/officer/queue?filter=` | Queue rows (LOW first) |
| GET | `/api/officer/cases/{id}` | The frozen case |
| POST | `/api/officer/cases/{id}/decision` | Stage decision → EN/AR draft (**422** on blank reason) |
| POST | `/api/officer/cases/{id}/confirm-send` | Fan-out: case + decision + status + chat message + notification + audit |
| POST | `/api/officer/cases/{id}/copilot` | Deterministic answer — no LLM |
| GET | `/api/notifications?after=<seq>` | Decision poll |
| GET | `/api/audit?caseId=&sessionId=` | Read-only hash-chained trail |

There is no login; identity rides in `X-Persona-Id` / `X-Officer-Id` / `X-Locale` headers. This is a hackathon prototype — a real deployment would put the bank's IdP in front and derive the persona from the session, which would not change any layer below `api/`.

## The officer copilot is deterministic

No LLM on the officer's side. Answers are computed from the case's frozen `RuleResult` values and routed by keyword:

> *"R-03 (debt-to-income): 43% against the 45% ceiling — 2 point(s) of margin."*

The temptation to put a chatbot here was real, and refusing it is the point. The officer is the accountable human; their inputs must be facts, not generated prose that might paraphrase a number wrong. Drafts are template-based in `services/text.py`.

## Internationalization

Chat content is stored as `LocalizedText` **descriptors** — a discriminated union of a `kind` plus structured params — not as rendered strings. `resolveText.ts` resolves them at render time through the `en`/`ar` dictionaries, with an exhaustive switch and a `never` check, so adding a message kind without translating it fails to compile.

The payoff: switching locale re-renders the entire history, including messages sent minutes ago. LLM free text arrives as `{kind: 'verbatim'}` and passes through untouched, since it was already generated in the requested language.

RTL is done with CSS logical properties (`ms-*`, `ps-*`, `text-start`, `rounded-s-*`) so layouts flip without a single directional override. `:lang(ar)` swaps the font roles.

## Design

`design/prototype/Loan Assistant.dc.html` is the visual ground truth from Claude Design. All tokens live as Tailwind v4 `@theme` variables in `src/styles/index.css`; components never hardcode a hex value.

Three trust touchpoints are treated as release blockers and must never be removed: the landing trust line, the persistent chat banner (*"Pre-assessment · final decision by an officer"*), and the assessment-card disclaimer footer. Two gating invariants likewise: consent gates starting a request, and officer decision buttons stay disabled until a reason is typed.

## Development history

`docs/plans/` holds the phase-by-phase record written before the code — [`PLAN.md`](plans/PLAN.md) plus P0–P5, including settled decisions, deviations taken (like the hand-rolled agent loop), and each phase's verification steps.
