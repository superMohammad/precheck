# P2 — Deterministic FastAPI surface with stubbed agent (SSE protocol)

**Status: DONE** (2026-07-16)

## Delivered

- `main.py` (app factory, CORS for :5173, lifespan opening Db + rulebook, one error-type→HTTP handler table), `api/deps.py` (persona/officer/locale headers; persona ids percent-encoded because `·` is non-ASCII — `unquote`d server-side).
- `agent/events.py` (typed SSE event models shared with P3), `agent/stub.py` (deterministic slot-gathering responder; free text parses amount, else descriptor fallback).
- Services: `assessment.py` (sole verdict producer; deterministic facts→engine→sha256 snapshot; emits nothing, returns the card), `submission.py` (freezes case+request+transcript, re-derives the snapshot and asserts the hash matches the card), `officer.py` (reason gate + EN/AR draft + confirm-send fan-out), `copilot.py` (answers computed from frozen `RuleResult` values), plus `text.py`/`format.py`/`ids.py` and `demo_seed.py` (personas + historical cases extracted from the seed script, shared with tests).
- Routers: personas, chat (session/message/quick-reply/documents/messages), requests (submit/list/detail), officer (queue/case/decision/confirm-send/copilot), notifications (poll), audit (read).
- Repo additions: `RequestRow`, `load_loan_request`, `list_loan_requests_by_customer`, decision reads.
- `tests/test_api.py` (6 tests) + `conftest.py` (seeded-demo TestClient, SSE parser). 30 tests total, mypy clean on src/tests/scripts.

## Fixes found during verification

- Audit `?caseId=`/`?sessionId=` query params were not binding (FastAPI uses snake_case keys); added `Query(alias=…)`. Test now asserts every filtered row carries the requested `caseId`, and verifies the hash chain over the **full** log (a case-filtered subset is not contiguous in the global chain).
- Deviation from the sketch: confirm-send accepts `{type, reason, body}` (not just `{body}`) so no server-side staging state is needed; the frontend already holds `caseDecision`.

## Verification (ran clean 2026-07-16)

Live curl walkthrough passed: session → quick-reply `status/stage/message/card` → submit `#4821`/`C-4821` → queue LOW-first (C-4820 first) → decision empty reason **422** → decision draft → confirm-send → notification poll (`#4821 approve`) → audit trail `chat.message*/rule.eval/request.submit/officer.decision/officer.confirm_send/notification.sent`, hash chain OK. Frontend `tsc --noEmit` clean.

## Goal

The complete API surface behind the final SSE protocol, with the chat turn served by a deterministic stub responder (slot parsing + descriptor replies + direct engine call). P3 swaps the stub for the LangGraph agent without touching the protocol; P4's frontend work can start against this phase.

## Deliverables

- `src/loan_server/main.py` — app factory, CORS for `http://localhost:5173`, lifespan (open Db, load rulebook), routers, one exception handler mapping domain errors → HTTP codes.
- `src/loan_server/api/deps.py` — persona auth: `X-Persona-Id` (customer), `X-Officer-Id` (officer), `X-Locale: en|ar`; 401/404 on unknown persona.
- `src/loan_server/agent/events.py` — SSE event models (final protocol, shared with P3):

| Event | Payload | Frontend mapping |
|---|---|---|
| `status` | `{key: salary\|balances\|rules\|docReassess}` | `typing: true`, `typingTextKey` |
| `stage` | `{stage, slots}` | store `stage` → quick-reply chips |
| `token` | `{text}` | optional incremental bubble text |
| `message` | full `ChatMessage` JSON | append to `messages` |
| `card` | `{verdict, snapshotHash, messageId}` | append card, `stage: assessed` |
| `done` / `error` | `{}` / `{code, message}` | clear typing / apology bubble |

- `src/loan_server/services/assessment.py` — engine run → snapshot hash → persist card message → emit `card` event (the ONLY producer of verdicts).
- `src/loan_server/services/submission.py` — freeze snapshot+transcript into request + case in one tx; counter increment; `systemRequestSent` + `agentSubmittedFollowup` messages.
- `src/loan_server/services/officer.py` — decision validation (**422 on empty trimmed reason**), EN/AR draft templates (ported from `en.ts`/`ar.ts` `drafts.*`), confirm-send fan-out tx (case sent + decision row + request status + decision chat message + notification + audit).
- `src/loan_server/services/copilot.py` — deterministic Q&A from the case's frozen `RuleResult` values (e.g. "R-03: DTI 43% vs 45% ceiling — 2 points of margin").
- Routers `api/chat.py`, `api/requests.py`, `api/officer.py`, `api/notifications.py`, `api/audit.py`:

| Endpoint | Purpose |
|---|---|
| `GET /api/personas` | demo persona picker |
| `POST /api/chat/sessions` | create session → greeting descriptor |
| `POST /api/chat/{sid}/message {text}` | SSE turn (stub in this phase) |
| `POST /api/chat/{sid}/quick-reply {slot,value}` | SSE deterministic fast path |
| `POST /api/chat/{sid}/documents {type}` | upload → flip verified → re-run engine → `docReassess` + new `card` |
| `GET /api/chat/{sid}/messages` | rehydrate thread on refresh |
| `POST /api/requests {sessionId, cardMessageId, forced}` | submit (freeze server-side) |
| `GET /api/requests`, `GET /api/requests/{id}` | persona-scoped list/detail |
| `GET /api/officer/queue?filter=` | queue rows |
| `GET /api/officer/cases/{caseId}` | full frozen case |
| `POST /api/officer/cases/{caseId}/decision {type, reason}` | stage decision, return draft |
| `POST /api/officer/cases/{caseId}/confirm-send {body}` | fan-out |
| `POST /api/officer/cases/{caseId}/copilot {question}` | deterministic answer |
| `GET /api/notifications?after=<seq>` | decision poll |
| `GET /api/audit?caseId=&sessionId=` | read-only audit inspection |

- Audit events wired through every path: `chat.message`, `rule.eval`, `doc.upload`, `request.submit`, `officer.decision`, `officer.confirm_send`, `notification.sent`.
- `tests/test_api.py` — httpx TestClient: full customer flow, submit, officer decision (empty-reason 422), confirm-send fan-out, notification poll, audit ordering.

## Verification

curl walkthrough: create session → quick-reply events stream `status/stage/message/card` → submit → decision with empty reason → 422 → decision with reason → confirm-send → notification appears in poll → `GET /api/audit?caseId=C-4821` shows the ordered, hash-chained trail. `uv run pytest` green.
