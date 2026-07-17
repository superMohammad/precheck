# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

The repository root is the git repository. Public, judge-facing entry points are `README.md` / `README.ar.md`.

- `loan-assistant/` — the frontend application (Vite + React 19 + TypeScript strict + Tailwind v4 + Zustand). Talks to the backend over a typed API client (`src/api/`).
- `server/` — the Python 3.13 backend (`uv` + FastAPI + LangGraph agent on local Ollama + a deterministic rule engine + append-only SQLite audit). See `docs/plans/PLAN.md` for the full design and phase history.
- `design/prototype/Loan Assistant.dc.html` — the design handoff prototype (ground truth for visuals). Per the handoff README: read its HTML/CSS source directly instead of rendering/screenshotting it, match the visual output pixel-perfectly, but don't copy its internal DOM structure.
- `dataset/bank_data.csv` — ~4.4k rows of loan data (`defaulted, age, monthly_income, dti, loan_amount, tenor_months, installment, amount_to_monthly_income`). The backend's evidence base: `scripts/calibrate.py` derives the DTI ceiling from its default rates, `scripts/seed_db.py` loads every row as the customer universe, `scripts/backtest.py` replays the engine over it (`server/docs/`). Resolved by `server/scripts/_common.py:REPO_ROOT` as a sibling of `server/`.
- `docs/` — `architecture.md`, `demo-script.md`, `diagrams/`, `screenshots/`, and `plans/` (the P0–P5 design record).
- `media/` — demo video and pitch deck.

The Thmanyah `.woff2` files are gitignored (licensed, not redistributable) — see the "Fonts" section of `README.md`. A fresh clone falls back to a system Arabic font and still runs.

## Commands

Frontend (run from `loan-assistant/`):

- `npm run dev` — Vite dev server (proxies `/api` → `http://localhost:8000`)
- `npm run build` — `tsc --noEmit` then `vite build`
- `npm run test` — `vitest run` (all tests)
- Single test file: `npx vitest run src/test/domain.test.ts`; single test by name: `npx vitest run -t "test name"`

Tests run in a `node` environment by default; only `src/test/components/**` runs under jsdom (see `environmentMatchGlobs` in `vite.config.ts`). Component tests must live there. Store tests call `resetAppStoreForTests()` (exported from `useAppStore.ts`) between cases.

Backend (run from `server/`, requires Ollama running):

- `uv run uvicorn loan_server.main:app --port 8000` — the API server
- `uv run python scripts/calibrate.py` — regenerate `rulebook.json` + `docs/calibration.md` from the dataset
- `uv run python scripts/seed_db.py` — build `data/loan.db` (dataset universe + personas + historical cases); run before starting the server
- `uv run python scripts/backtest.py` — regenerate `docs/backtest.md`
- `uv run pytest -q` — all tests; `uv run mypy src tests scripts` — strict typecheck

PostToolUse hooks in `.claude/` auto-run Prettier and `tsc --noEmit` after every Edit/Write of TS/JS/CSS files and feed type errors back — no need to format manually or re-run tsc after each edit.

## What this app is

A bank loan pre-assessment assistant with a **real backend**. An authenticated customer chats with one AI agent (LangGraph on local Ollama) that gathers the request conversationally and fetches every figure through typed tools — it never invents a number. A deterministic engine runs the written rulebook (R-02 income verified, R-03 DTI ≤ 45%, R-07 tenure ≥ 6 mo, R-11 SIMAH ≥ fair) and produces the pre-assessment card; the Verdict schema has no approval state. [Send request] freezes a snapshot (data + verdict + transcript, sha256-hashed) into an officer case; a human officer decides with a mandatory reason (enforced server-side); the decision returns into the same chat thread via short-poll notifications. Every message, tool call, rule evaluation, and action lands in an append-only, hash-chained audit log. Thresholds are calibrated from `dataset/bank_data.csv` and the engine is backtested over all 4,446 rows.

The card is emitted only by the engine (never parsed from agent text), and the officer copilot is deterministic (computed from the case's frozen rule values, no LLM). See `docs/plans/` for phase-by-phase detail and `docs/architecture.md` for the design in full.

## Architecture

Strict layering, enforced by convention:

### Frontend (`loan-assistant/`)

- `src/domain/` — pure functions and types only, no React and **no natural-language strings**. `types.ts` holds the discriminated unions everything else consumes (`Verdict`, `ChatMessage`, `LoanRequest`, `OfficerCase`, `LocalizedText`); they mirror the server's camelCase wire contract. Verdicts are produced only by the server engine (no `buildVerdict` in the browser).
- `src/api/` — the network seam. `client.ts` (typed fetch per endpoint, persona/officer/locale headers, `ApiError`), `sse.ts` (POST+ReadableStream reader yielding the typed SSE event union), `types.ts` (SSE union + DTOs). Tests mock `client.ts`.
- `src/i18n/` — the only place user-visible text lives. Chat descriptor messages are `LocalizedText` (a `kind` + structured params), resolved at render by `resolveText.ts` through the `en`/`ar` dictionaries, so everything re-renders on locale switch (agent free text arrives as `{kind:'verbatim'}` and stays as-is). Adding a message kind means touching `domain/types.ts`, `i18n/types.ts`, `en.ts`, `ar.ts`, and `resolveText.ts`.
- `src/store/useAppStore.ts` — one Zustand store (customer + officer slices). Every action is an API call: `startNewRequest`→`POST /chat/sessions`; chip picks→quick-reply SSE; free text→message SSE (the agent); `submit`→`POST /requests`; `decide`/`confirmSend`/`copilotSend`/`openCase`→their endpoints; `loadQueue`/`loadRequests`/`pollNotifications` refresh from the server. The chat `sessionId` is persisted to `localStorage` so a hard refresh rehydrates the thread (`rehydrateChat`). Officer decisions reach the customer via the 4s notification poll started in `App.tsx`.
- `src/components/` — shared primitives. `src/features/customer/` renders inside a phone frame (382×812); `src/features/officer/` is desktop-width and lazy-loaded in `routes.tsx`. Customer routes `/app/*` (home, assistant, chat, requests, requests/:id); officer `/officer` and `/officer/case/:id` (keys off the URL param so deep-link refresh works).

### Backend (`server/`)

Strict layering: `domain/` is pure (Pydantic mirrors of the TS contract, JS-parity money math, the rule engine, sha256 snapshot — no I/O, no LLM, no strings); `db/` is one `Db` connector + plain-SQL repos over SQLite (audit append-only via triggers + hash chain); `services/` orchestrates (assessment is the sole verdict producer; submission freezes the snapshot; officer/copilot are deterministic; `text.py` is the server's EN/AR i18n for officer drafts); `agent/` is the LangGraph-style tool-calling loop over `ChatOllama` behind the SSE protocol; `api/` is the FastAPI routers.

## Design system and RTL

- **Before building or styling any UI, load the `loan-assistant-design-system` skill** (`.claude/skills/loan-assistant-design-system/SKILL.md`). It is the extracted token sheet from the handoff: warm-brown palette, Spectral/IBM Plex/Thmanyah typography, semantic status colors, radii, shadows, keyframes, and the domain display rules (SAR formatting, rule IDs R-02/R-03/R-07/R-11).
- All tokens are defined as Tailwind v4 `@theme` variables and custom `@utility` gradient classes in `src/styles/index.css` (`brown-*`, `ink*`, `paper`, `ok/warn/danger/neutral-*`, `bg-page`, `bg-bar`, …). Use those classes; never hardcode hex values in components.
- The app is bilingual (en/ar) with full RTL: locale toggle sets `document.documentElement.dir`, and `:lang(ar)` swaps font roles to the self-hosted Thmanyah faces. Use CSS logical properties (`ms-*`, `ps-*`, `text-start`, `rounded-s-*`) so layouts flip without overrides.
- **Trust touchpoints are release blockers** — never remove or restyle: the landing trust line, the persistent chat banner ("Pre-assessment · final decision by an officer"), and the assessment-card disclaimer footer. Gating invariants: the consent checkbox gates starting a request; officer decision buttons stay disabled until a reason is typed.

## Project tooling

- `/new-component <Name>` skill scaffolds a typed component wired to the design tokens.
- The `ui-reviewer` agent (`.claude/agents/ui-reviewer.md`) does read-only design-fidelity/a11y/RTL review of the running app via chrome-devtools — use it after UI changes.
- `.agents/skills/vercel-react-best-practices/` holds React performance rules referenced by the component skill.
