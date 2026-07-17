<div align="center">

# PreCheck — مساعد التمويل

**A bank loan pre-assessment assistant that is structurally incapable of approving your loan.**

An AI agent gathers the request conversationally and never invents a number.
A deterministic rule engine decides. A human officer approves.
Every step is written to an append-only, hash-chained audit log.

[**العربية**](README.ar.md) · [Architecture](docs/architecture.md) · [Demo script](docs/demo-script.md) · [Calibration](server/docs/calibration.md) · [Backtest](server/docs/backtest.md)

`Python 3.13` · `FastAPI` · `LangGraph` · `Ollama (local)` · `React 19` · `TypeScript strict` · `Tailwind v4` · `SQLite`
**67 tests** · `mypy --strict` · Apache-2.0

**Team MMYR** — محمد المالكي · محمد البلوي · ياسر الطياري · ريان الزهراني

</div>

---

<div align="center">

<img src="media/demo.gif" alt="PreCheck demo" width="300">

<em>47-second walkthrough — <a href="media/demo.mp4">download the full-quality video</a> · <a href="media/MMYR-precheck-deck.pptx">pitch deck (PPTX)</a></em>

</div>

---

## The problem

Loan eligibility checks are slow because the preliminary data verification is manual. The customer waits days to learn something the bank could compute in seconds; officers spend their time re-keying figures instead of judging cases; the bank pays for both.

The obvious fix — "let an LLM decide" — is not acceptable in a regulated bank. An LLM cannot be audited, cannot be held to a written policy, and cannot explain itself in terms a regulator will accept.

## The idea

**Split the job.** The LLM does the part it is genuinely good at — talking to a person and fetching the right facts. It does not decide anything.

The decision is made by a deterministic rule engine running a written rulebook, and the *approval* is made by a human officer who must type a reason. The AI's output schema does not contain an approval state — not by policy, but by construction.

```
Customer  ──chat──▶  AI Agent  ──typed tools──▶  Bank data (profile · salary · SIMAH)
                        │
                        │ run_rulebook  ← the only path to a verdict
                        ▼
                  Rule Engine (no AI)  ──▶  Pre-assessment card  ──▶  Customer
                        │
                        │ [Send request] → sha256 snapshot, frozen
                        ▼
                  Bank Officer  ──decides with a mandatory reason──▶  back into the same chat

  Every message · tool call · rule evaluation · decision  →  append-only hash-chained audit log
```

## Why you can trust it

These are not prompt instructions. They are properties of the system, each enforced in code and pinned by a test.

| Guarantee | How it is enforced | Where |
|---|---|---|
| **The AI cannot approve anything** | The `Verdict` schema has three states — `eligible` / `needsInfo` / `ineligible`. There is no approval field. A contract test asserts the serialized schema contains no `"approv"` or `"decision"` substring. | `server/src/loan_server/domain/models.py`, `tests/test_contract.py` |
| **The AI cannot fake a card** | The `card` SSE event is emitted by the server directly from the engine's output. It is never parsed out of LLM text. | `server/src/loan_server/agent/events.py` |
| **The AI cannot reach a verdict on its own** | `RunRulebook` is the only tool that produces a verdict, and it calls the pure engine. | `server/src/loan_server/agent/tools.py` |
| **The AI cannot invent a number** | Every figure comes from a typed tool call against the database. The agent's text reaches the UI only as opaque `{kind:'verbatim'}` bubbles — it can never render a card. | `server/src/loan_server/agent/tools.py` |
| **A human must decide, with a reason** | Enforced three times over: in the service, at the API (`422` on a blank reason), and in the schema itself — `CHECK (length(trim(reason)) > 0)`. | `server/src/loan_server/api/officer.py`, `db/schema.sql` |
| **Nothing can be quietly rewritten** | `audit_log` is append-only via SQL triggers, and every row hashes the previous row's hash. Tampering breaks the chain. | `server/src/loan_server/db/repo_audit.py` |
| **No data leaves the bank** | The LLM is local Ollama. There is no cloud provider and no API key anywhere in the codebase. | `server/src/loan_server/config.py` |

Try the last one yourself, on a seeded database:

```console
$ sqlite3 server/data/loan.db "UPDATE audit_log SET actor='tampered' WHERE seq=1"
Runtime error: audit_log is append-only
```

## What it looks like

The app is fully bilingual with true RTL — the locale toggle re-renders the entire history, including past messages, because chat content is stored as structured descriptors rather than strings.

| Pre-assessment (EN) | Same thread in Arabic (RTL) |
|:---:|:---:|
| ![Eligible card](docs/screenshots/chat-eligible-en.png) | ![Arabic RTL](docs/screenshots/chat-eligible-ar.png) |
| Engine-computed range, per-rule actual-vs-required, disclaimer footer, real snapshot hash. | Identical verdict and identical hash — the language never touches the decision. |

| Declined, with a way forward | Consent gate |
|:---:|:---:|
| ![Ineligible](docs/screenshots/chat-ineligible-en.png) | ![Landing](docs/screenshots/landing-en.png) |
| R-03 fails at 50%. The engine computes what would fix it, and the customer can still demand human review. | The assistant states its limits up front. "Start a new request" stays disabled until consent is given. |

| Officer console — review queue |
|:---:|
| ![Officer queue](docs/screenshots/officer-queue-en.png) |
| LOW-confidence cases sort to the top. "AI status" is advisory; the officer decides. |

| Officer case workspace (EN) | نفس الشاشة بالعربية |
|:---:|:---:|
| ![Officer case EN](docs/screenshots/officer-case-en.png) | ![Officer case AR](docs/screenshots/officer-case-ar.png) |

The officer's frozen card carries the **same snapshot hash** the customer saw (`0x43D…6A4`) — proof the case under review is byte-for-byte the assessment that was shown. Approve/Decline stay disabled until a reason is typed. The copilot on the right is **deterministic** — no LLM on the officer's side; its answers are computed from the case's frozen rule values.

## How it works

<table>
<tr><td width="50%"><img src="docs/diagrams/01_Big_Picture_Overview.png" alt="Big picture"></td>
<td width="50%"><img src="docs/diagrams/02_Customer_Journey.png" alt="Customer journey"></td></tr>
<tr><td align="center"><a href="docs/diagrams/01_Big_Picture_Overview.pdf">1 · The big picture</a></td>
<td align="center"><a href="docs/diagrams/02_Customer_Journey.pdf">2 · Customer journey</a></td></tr>
<tr><td width="50%"><img src="docs/diagrams/03_Rule_Engine_Decision.png" alt="Rule engine"></td>
<td width="50%"><img src="docs/diagrams/04_Officer_Decision.png" alt="Officer decision"></td></tr>
<tr><td align="center"><a href="docs/diagrams/03_Rule_Engine_Decision.pdf">3 · How the rule engine decides</a></td>
<td align="center"><a href="docs/diagrams/04_Officer_Decision.pdf">4 · The officer's decision</a></td></tr>
</table>

<div align="center">
<img src="docs/diagrams/05_System_Architecture.png" alt="System architecture" width="75%">
<br><a href="docs/diagrams/05_System_Architecture.pdf">5 · How the app is built</a>
</div>

Full detail in [`docs/architecture.md`](docs/architecture.md).

## The rulebook

Four written rules. Every threshold is loaded from [`server/rulebook.json`](server/rulebook.json) (version `2026.07-r1`) — there are no magic numbers in the engine, and the thresholds were **derived from the data**, not chosen by taste.

| Rule | Check | Threshold | Flagged LOW when |
|:--|:--|:--|:--|
| **R-02** `incomeVerified` | Salary certificate on file or uploaded | — | Resting on a document no officer has verified yet |
| **R-03** `dti` | Debt-to-income, **including the requested loan's installment** | ≤ **45%** | Passing but above 40% |
| **R-07** `salaryTenure` | Months in current employment | ≥ **6 months** | Passing but ≤ 8 months |
| **R-11** `simah` | SIMAH credit grade (`fair` < `good` < `excellent`) | ≥ **fair** | Exactly at the minimum |

R-02 is deliberately **three-valued**. A missing salary certificate is not a rejection — it is *unknown*, which yields `needsInfo` and asks for the document. Only a real failure produces `ineligible`.

When R-03 fails, the engine computes the way out: *"Reducing your card balance by about SAR 2,000 would bring DTI to ~42% — within the 45% limit."*

## The evidence

Thresholds are calibrated from real default rates and the engine is replayed over the entire dataset. Both reports regenerate from source — [calibration](server/docs/calibration.md) · [backtest](server/docs/backtest.md).

**The DTI ceiling was chosen, not guessed.** 45% is the largest ceiling whose approved cohort keeps its default rate at or below the bank's 19% target:

| Ceiling | Approved | Default rate | Meets 19% target |
|--:|--:|--:|:--:|
| 40% | 789 | 18.76% | ✅ |
| **45%** | **1089** | **18.46%** | **✅ ← chosen** |
| 50% | 1443 | 19.27% | ❌ |

**The LOW-confidence band is a statistical admission.** The bucket just below the ceiling (40–45%, 17.88%, 95% CI [13.97, 22.60]) and the one just above (45–50%, 21.33%, CI [17.34, 25.94]) have **overlapping confidence intervals** — the data cannot honestly separate "just under" from "just over" the line. So those applicants pass, but are flagged LOW and sorted to the top of the officer's queue.

**The engine works.** Replayed over all 4,446 rows:

| Cohort | n | Defaults | Default rate |
|:--|--:|--:|--:|
| **ELIGIBLE** | 919 | 167 | **18.17%** |
| INELIGIBLE | 3527 | 1082 | 30.68% |
| Whole portfolio | 4446 | 1249 | **28.09%** |

The approved cohort defaults at **18.17%** against a **28.09%** portfolio baseline — a **35% relative reduction**. The DTI ceiling is doing real work.

> **What this evidence does not prove.** `bank_data.csv` carries DTI, income, loan amount and tenor — used verbatim. It does **not** carry salary tenure (R-07), SIMAH grade (R-11), or the income-verified flag (R-02); those are synthesized per row by a deterministic RNG in `seed_db.py`. **R-03 is the only rule under genuine test here**, and the R-07/R-11 rejection counts reflect synthetic inputs. We would rather say so than overclaim.

## Run it

**Prerequisites:** [Ollama](https://ollama.com) running locally · Python 3.13 + [uv](https://docs.astral.sh/uv/) · Node 20+

```bash
ollama pull gemma4          # the default; qwen3.6 also works — see the table below

# Backend → http://localhost:8000
cd server
uv sync --all-groups
uv run python scripts/calibrate.py    # derives rulebook.json from the dataset → prints ceiling=45
uv run python scripts/seed_db.py      # builds data/loan.db — required before first start
uv run uvicorn loan_server.main:app --port 8000

# Frontend → http://localhost:5173
cd ../loan-assistant
npm install
npm run dev
```

Open **http://localhost:5173** for the customer app, **http://localhost:5173/officer** for the officer console. Both run against the same server, so you can watch a decision travel from one to the other.

| Environment variable | Default | Purpose |
|:--|:--|:--|
| `OLLAMA_MODEL` | `gemma4:latest` | Any tool-calling model. Development was also verified against `qwen3.6:latest`. |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Where Ollama listens |
| `DB_PATH` | `data/loan.db` | SQLite file |
| `RULEBOOK_PATH` | `rulebook.json` | Thresholds |
| `VITE_API_URL` | `/api` | Frontend → backend (dev proxies to :8000) |

### Demo personas

There is no login; identity rides in an `X-Persona-Id` header. Each persona reaches a different outcome **through the real rules** — nothing is scripted.

| Persona | Profile | Try this | Outcome |
|:--|:--|:--|:--|
| **CUST·4471** Nora Al-Harbi | 24,000/mo · 5,000 obligations · 38 mo · good | Personal · 20,000 · 24 mo | Eligible, DTI 25% |
| | | Personal · 150,000 | Ineligible, DTI 50% + improvement advice |
| | | Car loan | needsInfo → upload → eligible **LOW** |
| **CUST·4472** Khalid Al-Zahrani | 15,000/mo · 4,600 · 7 mo · fair | Any | Thin-margin **LOW** (tenure *and* SIMAH at the line) |
| **CUST·4473** Mona Al-Shammari | 12,000/mo · 5,200 · 20 mo · good | Personal · 20,000 · 24 mo | Ineligible, DTI 51% |
| **CUST·4474** Yousef Al-Dossari | 18,000/mo · 3,000 · 11 mo · good | Car loan | needsInfo — documents required |

A guided walkthrough is in [`docs/demo-script.md`](docs/demo-script.md).

## Architecture in one paragraph

Both sides are strictly layered. On the server, `domain/` is pure — Pydantic models, JS-parity money math, the rule engine, and the sha256 snapshot, with no I/O, no clock, no randomness and no LLM. `db/` is one connector plus plain-SQL repositories. `services/` orchestrates, and the assessment service is the **sole** producer of a verdict. `agent/` is an explicit tool-calling loop over `ChatOllama` (not `create_react_agent` — the SSE protocol has to interleave status events between tool steps and audit each call). `api/` is FastAPI routers. The frontend mirrors it: `domain/` holds types and pure functions and is forbidden from containing user-visible strings; `api/` is the network seam; one Zustand store; `i18n/` is the only place text lives.

One detail worth calling out: `domain/money.py` reimplements JavaScript's `Math.round` as `floor(x + 0.5)`, because Python's built-in `round` uses banker's rounding. Without that, the server's installment could differ from the browser's by one riyal and the card would contradict the engine. A parity test pins both to the same vectors.

Read [`docs/architecture.md`](docs/architecture.md) for the API surface, the SSE event union, the five agent tools, and the audit chain construction.

## Tests

```bash
cd server && uv run pytest -q && uv run mypy src tests scripts   # 39 passed · 53 files clean
cd loan-assistant && npm run test && npm run build               # 28 passed · tsc --noEmit clean
```

67 tests. The interesting ones are not the happy paths: `test_contract.py` asserts the Verdict schema *cannot* express approval and round-trips a verdict byte-for-byte against the TypeScript definition; `test_money_parity.py` pins Python and JS to identical arithmetic; `test_agent.py` drives the tool loop with a fake LLM, so it runs without Ollama.

## Fonts

The Arabic display typography uses the **Thmanyah** family, which is licensed and **not redistributable** — its license prohibits hosting the font files for download, so they are excluded from this repository via `.gitignore`. The screenshots and video above were rendered with the fonts installed, which the license expressly permits.

To restore them locally, download the family from [thmanyah.com](https://thmanyah.com) and place the `.woff2` files in:

```
loan-assistant/src/assets/fonts/thmanyah/
```

Without them the app falls back to a system Arabic font and remains fully functional. See [`NOTICE`](NOTICE).

## Data

`dataset/bank_data.csv` — 4,446 rows derived from the open **Spanish CreditScoring** dataset. Fully anonymized: every column is numeric, with no names or identifiers. `seed_db.py` loads all of it as the customer universe, so the agent reads real figures rather than fixtures. All customer names in the app are fictional demo personas. See [`NOTICE`](NOTICE) for the synthetic-column disclosure.

## Repository

```
loan-assistant/   React 19 + TS strict + Tailwind v4 + Zustand
server/           FastAPI + LangGraph + rule engine + SQLite audit
  docs/           calibration.md · backtest.md   (regenerated from the dataset)
dataset/          bank_data.csv — the evidence base
docs/             architecture.md · demo-script.md · diagrams/ · screenshots/ · plans/
media/            demo video · pitch deck
design/           the design handoff prototype (visual ground truth)
```

`docs/plans/` holds the phase-by-phase design record (P0–P5) written before the code, including the decisions we settled and the deviations we took.

## License

Apache-2.0 — see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE). The Thmanyah fonts are excluded and remain under their own license.

<div align="center">

**Team MMYR** · Amad Hackathon 2026 · GenAI for FinTech
محمد المالكي · محمد البلوي · ياسر الطياري · ريان الزهراني

</div>
