# P1 — Data layer: schema, Db connector, repos, calibrate/seed/backtest

**Status: DONE** (2026-07-16)

## Goal

SQLite persistence with a tamper-evident append-only audit log, plus the three dataset scripts that make `bank_data.csv` the system's evidence base: calibrate (thresholds from real default rates), seed (the customer universe), backtest (the "tested on the full dataset" proof).

## Deliverables

- [x] `server/src/loan_server/db/schema.sql` — customers, salary_history, credit_file, chat_sessions (draft slots), chat_messages (LocalizedText payloads), documents, cases (frozen verdict/snapshot/transcript/brief JSON), requests, decisions (`reason` NOT NULL + CHECK non-blank), notifications (seq for polling), counters (('req', 4820)), rulebook_versions, **audit_log** (actor, event_type, payload, prev_hash, hash) with `BEFORE UPDATE/DELETE … RAISE(ABORT)` triggers and indexes.
- [x] `db/connection.py` — the one `Db` connector class: WAL, foreign_keys ON, row factory, thread lock, `tx()` context manager.
- [x] `db/repo_customers.py` — profile / salary history / credit file lookups; `ApplicantFacts` assembly (with the session-upload flag).
- [x] `db/repo_audit.py` — `append(event)` INSERT-only with sha256 hash chain; ordered reads by session/case.
- [x] `db/repo_chat.py` — sessions, messages, slots, documents.
- [x] `db/repo_cases.py` — cases, requests, decisions, notifications, counters.
- [x] `scripts/calibrate.py` — 5%-step DTI buckets + cumulative default table from the CSV; ceiling = largest step whose approved-cohort default ≤ 19% target (expected: 45 — **asserts == 45** because `en.ts:143,161,360` hardcode "45%"); LOW band = one bucket width (5pp) justified by overlapping binomial CIs of the 40–45 vs 45–50 buckets; emits `rulebook.json` + `docs/calibration.md` with evidence tables.
- [x] `scripts/seed_db.py` — schema + all 4,446 CSV rows as customers `CUST·D0001…` (obligations = max(dti·income − row installment, 0); R-07 tenure / R-11 grade / verified flag synthesized with a deterministic per-row RNG — labeled synthetic) + 4 named demo personas + 6 months salary history each + credit files + the 4 historical officer cases C-4817–4820 (ported verbatim from `seeds.ts`, `created_at` back-dated to reproduce their wait times) + counter ('req', 4820) + rulebook version row.
- [x] `scripts/backtest.py` — engine over all 4,446 rows (product `personal`, amount/tenor from the row, facts from the seeded DB) → `docs/backtest.md`: approval rate, realized default among eligible / LOW-band / ineligible cohorts, per-rule rejection counts, note on synthetic columns.

## Delivered (2026-07-16)

- `scripts/_common.py` added: shared paths + typed `DatasetRow` loader (DRY across the three scripts).
- `src/loan_server/py.typed` added (PEP 561) so the scripts' imports of the package are type-checked; `server/.gitignore` keeps `data/`, caches, and `.venv/` out of history while the `docs/` proof reports stay tracked.
- Calibration result: ceiling **45%** (approved-cohort default 18.46% ≤ 19% target; next step 50% → 19.27%), LOW band **5pp** — the 40–45% (17.88%) and 45–50% (21.33%) buckets have overlapping Wilson 95% CIs. `rulebook.json` regenerated with identical values to P0 (asserts hold).
- Seed: 4,450 customers (4,446 CSV + 4 personas), 4,450 credit files, 26,700 salary-history rows, 4 historical cases, counter `('req', 4820)`, rulebook version row.
- Backtest: ELIGIBLE cohort default **18.17%** vs **28.09%** portfolio (INELIGIBLE 30.68%); per-rule failures dti 3,487 / salaryTenure 193 (synthetic). Frontend still compiles (`tsc --noEmit` clean).
- Deviation: cohorts computed from engine DTI (which adds the flat-rate interest to the installment), so the eligible set (919) is tighter than the raw `dti ≤ 45%` cohort (1,089) — the intended, more conservative behavior.

## Demo personas (drive every demo scenario with real rules)

| ID | Profile | Purpose |
|----|---------|---------|
| `CUST·4471` | income 24000, obligations 5000, tenure 38, SIMAH good, income NOT verified on file | Primary persona ("you"). personal 20000/24 → eligible (DTI 25%); car → needsInfo → upload → eligible LOW; large amount (e.g. 150k) → ineligible + improvement. Scenario differentiation comes from the request, not canned scripts. |
| `CUST·4472` | income 15000, obligations 4600, tenure 7, SIMAH fair, verified | Thin-margin LOW-confidence persona. |
| `CUST·4473` | income 12000, obligations 5200, tenure 20, SIMAH good, verified | Over-DTI persona (20000/24 → DTI 51% → ineligible + improvement). |
| `CUST·4474` | income 18000, obligations 3000, tenure 11, SIMAH good, NOT verified | Car/needs-docs persona. |

## Verification

```bash
cd "project UI/server"
uv run python scripts/calibrate.py      # prints ceiling=45, writes rulebook.json + docs/calibration.md
uv run python scripts/seed_db.py        # creates data/loan.db
sqlite3 data/loan.db 'SELECT COUNT(*) FROM customers'          # 4450
sqlite3 data/loan.db 'SELECT COUNT(*) FROM cases'              # 4
uv run python scripts/backtest.py       # writes docs/backtest.md; approved-cohort default ≈ 18.5% vs 28.1% portfolio
# append-only proof (after at least one audit row exists):
sqlite3 data/loan.db 'UPDATE audit_log SET actor=''x'' WHERE seq=1'   # -> Runtime error: audit_log is append-only
uv run pytest -q && uv run mypy src tests
```
