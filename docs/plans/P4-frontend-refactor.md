# P4 — Frontend refactor: API client + SSE + store rewrite + tests

**Status: DONE** (2026-07-16)

## Delivered

- `api/client.ts` (typed fetch wrapper; module auth state with `setLocale`/`setPersona`; `ApiError`; one fn per endpoint; persona ids percent-encoded), `api/sse.ts` (POST+ReadableStream reader yielding the typed `SseEvent` union), `api/types.ts` (SSE union + DTOs reusing `domain/types`).
- `store/useAppStore.ts` rewritten: same state fields (minus `reqCounter`, plus `sessionId`/`notifAfter`) and identical action names. `startNewRequest`→`POST /chat/sessions`; `chooseProduct/Amount/Tenor`→quick-reply SSE; `sendDraft`→message SSE (agent); `runAssessment` deleted; `doUpload`→documents SSE (cosmetic ticks kept); `submit`→`POST /requests` (card looked up by snapshotHash→messageId; no local officer mirroring); `decide`/`confirmSend`/`copilotSend`/`openCase` hit the API; added `loadQueue`/`loadRequests`/`pollNotifications`. Timers reduced to the upload ticks + docs-reopen. `consumeStream` applies `status/stage/message/card/done/error`; an `error` event yields a localized apology bubble (`chat.errorFallback`, added to en/ar).
- `domain/rules.ts` — `buildVerdict` deleted (presentation helpers kept). `domain/snapshot.ts` — random `hash()` → pure `shortHash()`. `domain/seeds.ts` deleted (lives in `server/loan_server/demo_seed.py`).
- `OfficerQueuePage` loads on mount; `OfficerCasePage` keys off `useParams().id`, loads the case, shows a loading state (hard-refresh deep link works); `RequestsScreen`/`RequestDetailScreen` load on mount. `App.tsx` starts the 4s notification poll + syncs the client locale; `vite.config.ts` proxies `/api`→`:8000`; `src/vite-env.d.ts` added for `import.meta.env`.
- Tests rewritten: `store.test.ts` (mocked client + a hoisted stub-server `streamSse` yielding canned SSE), `domain.test.ts` (money/timeline/queue + `shortHash`; `buildVerdict` dropped), component tests (inline `Verdict` literals; queue/case tests mock the client and await async loads).

## Deviation

- `confirmSend` sends `{type, reason, body}` and applies the customer-side update immediately (single-store demo) while advancing `notifAfter` so the poll doesn't double-apply; the poll path remains for real multi-client behavior. Money-vector JSON fixture export skipped — parity is already pinned identically on both sides (`domain.test.ts` ↔ `test_money_parity.py`).

## Verification

`npm run build` (tsc strict + vite) clean; `npm run test` 24 passed. Officer pages remain lazy-loaded as separate chunks. Live dev-proxy walkthrough is covered by the P5 E2E.

## Goal

Replace the store's in-browser simulation with the live backend. State shape and action NAMES stay identical so every screen, domain type, and trust touchpoint remains untouched.

## New files (`loan-assistant/src/`)

- `api/client.ts` — typed fetch wrapper (`import.meta.env.VITE_API_URL ?? '/api'`, persona/locale headers, explicit `ApiError`); one exported function per endpoint. This is the mock seam for tests.
- `api/sse.ts` — POST-based SSE reader over `fetch` + `ReadableStream`; yields the typed event union (`status/stage/token/message/card/done/error`).
- `api/types.ts` — SSE event union + request/response DTOs (reusing `domain/types.ts`).

## Modified

- `store/useAppStore.ts` — internals become API calls:
  - `startNewRequest` → `POST /chat/sessions`; delete `pendingTimers`/`later` machinery.
  - `chooseProduct/chooseAmount/chooseTenor` → quick-reply SSE; `sendDraft` → message SSE (delete digit-parsing fallback).
  - `runAssessment` → deleted (server-driven; the `card` event handler replaces it).
  - `doUpload` → `POST /chat/{sid}/documents` (keep the cosmetic progress ticks).
  - `submit` → `POST /requests` (drop local OfficerCase mirroring + `reqCounter`).
  - `decide` → decision endpoint (keep the UX early-return; server enforces 422 too); `confirmSend` → confirm-send with the edited draft; `copilotSend` → copilot endpoint; `openCase(id)` → `GET /officer/cases/{id}`.
  - Add `loadQueue()`, `loadRequests()`, `pollNotifications()` (started from `App.tsx`; applies decision bubble / pushToast / statusPill / homeBadge).
  - Keep `resetAppStoreForTests()` and `tryDifferentAmount`.
- `domain/rules.ts` — delete `buildVerdict` only; keep tone/filter/timeline/queue helpers.
- `domain/snapshot.ts` — random `hash()` → short-display helper. `domain/seeds.ts` — delete (content lives in `server/scripts/seed_db.py`).
- `features/officer/OfficerCasePage.tsx` — key off `useParams().id` + loading state (deep-link refresh works). `OfficerQueuePage.tsx` — `loadQueue()` on mount.
- `RequestsScreen/RequestDetailScreen` — `loadRequests()` on mount.
- `vite.config.ts` — proxy `/api` → `http://localhost:8000`. `App.tsx` — start polling, locale header.

## Untouched (verified against actual store reads)

`ChatScreen`, `AssessmentCard`, `DecisionBubble`, `UploadSheet`, all `components/`, all `i18n/` (LLM text flows as `verbatim`), `VerdictPanel/TranscriptCard/DocumentsCard/DecisionBar/CopilotPanel`, `routes.tsx`, `money.ts`. All trust touchpoints (landing trust line, chat banner, card disclaimer, consent gate, officer reason gate) live in untouched components.

## Tests

- `test/store.test.ts` — rewritten with `vi.mock('../api/client')` + canned SSE event sequences; same invariants (chat flow, upload flip, submit, reason gate, confirmSend fan-out, docs reopening upload).
- `test/domain.test.ts` — drop `buildVerdict` cases; keep money/timeline/queue; export money vectors as JSON fixtures consumed by the Python parity tests.
- `test/components/**` — keep; replace `buildVerdict(...)` fixture calls with inline `Verdict` literals.

## Verification

`npm run build` (tsc strict) and `npm run test` green. Manual dev-proxy walkthrough: chat with chips + free text, typing indicator phases driven by server events, upload flip on the needs-docs flow, EN↔AR toggle re-renders descriptor messages and keeps verbatim LLM text.
