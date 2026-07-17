# P5 — E2E hardening + proof docs + documentation

**Status: DONE** (2026-07-16)

## Delivered

- **Refresh resilience**: chat `sessionId` persisted to `localStorage`; `rehydrateChat` (called from `App.tsx`) restores the thread via `GET /chat/{sid}/messages`. Officer case page keys off `useParams().id` and loads from the URL, so a hard-refresh deep link resolves.
- Proof docs regenerated and committed: `server/docs/calibration.md` (ceiling 45, evidence tables) + `server/docs/backtest.md` (ELIGIBLE cohort 18.17% vs 28.09% portfolio).
- Documentation: workspace `CLAUDE.md` updated — server layout + commands (`uv run uvicorn`, calibrate/seed/backtest), real-backend "what this app is", frontend/backend architecture split; dropped the stale `PreCheck-Scenario-Diagrams-v3.pdf` reference and the scripted-demo description.
- Final green run: `npm run build` + `npm run test` (24) clean; `uv run pytest` (33) + `uv run mypy src tests scripts` clean.

## E2E checklist — verified in the running app (real backend + Ollama)

1. ✅ Consent gate (Start disabled until consent) → server chat greeting.
2. ✅ Chip flow → **engine** eligible card (range 18,000–22,000, installment 925, DTI 25%/45%, real hash `0x43D…6A4`), disclaimer footer. (Free-text agent path proven live in P3.)
3. ✅ [Send request] → `Request #4821 sent` system message + UNDER REVIEW pill + agent follow-up; Requests screen loads via `loadRequests` (timeline unit-tested).
4. ✅ `/officer` queue LOW-first (C-4820, C-4819) with `C-4821 (you)`; deep-link `/officer/case/4821` loads after fresh navigation (hard-refresh resilient) — frozen snapshot, rehydrated transcript, hash matches the customer card.
5. ✅ Decision buttons disabled until a reason is typed (server also 422s); approve → server-drafted notification → confirm-send → "✓ Sent to customer".
6. ✅ Customer (fresh client): push toast via the 4s poll + decision bubble (`DECISION BY L. NASSAR`, APPROVED, body, officer's note) + APPROVED pill.
7. ✅ Needs-docs (CUST·4471 car) → needsInfo card naming the salary certificate → upload → LOW-confidence eligible card (R-02 now ✓, new hash `0xBC8…F24`).
8. ✅ `GET /api/audit?caseId=C-4821` → exactly `request.submit / officer.decision / officer.confirm_send / notification.sent`; full 21-row log hash-chained; `UPDATE audit_log …` aborts (`audit_log is append-only`).
9. ✅ Full AR run: RTL + every descriptor message re-localizes (greeting, chips, card, rule names, borderline note, disclaimer, push toast) while SAR/hashes stay Latin.
10. ✅ `uv run python scripts/backtest.py` regenerates the full-dataset proof report.

## Goal

Prove the whole system end-to-end, make it survive refreshes, and commit the evidence.

## Deliverables

- Refresh resilience: chat rehydration via `GET /chat/{sid}/messages`; officer case deep link loads from the URL param after a hard refresh.
- The 10-point end-to-end checklist from [PLAN.md](PLAN.md) run in full, in both EN and AR.
- `server/docs/calibration.md` + `server/docs/backtest.md` regenerated and committed (the "tested on the full bank_data.csv" proof).
- Documentation updates: workspace `CLAUDE.md` (server commands: `uv run uvicorn`, seed/calibrate/backtest scripts; architecture note; drop the stale `PreCheck-Scenario-Diagrams-v3.pdf` reference) and any `project UI/` docs that mention the scripted demo.
- Run `npm run test`, `npm run build`, `uv run pytest`, `uv run mypy src tests` one final time — all green.

## Verification

The E2E checklist itself (PLAN.md) — every step observed in the running app with the real agent, plus the audit-log inspection showing the ordered, hash-chained trail and the append-only UPDATE rejection.
