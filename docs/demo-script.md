# Demo script — 3 minutes

A walkthrough that lands the argument in three minutes. The 47-second video (`media/demo.mp4`) is the short version; this is the live one.

**Before you start:** Ollama running, `seed_db.py` has been run, server on :8000, frontend on :5173. Open two browser windows — customer (`/app/assistant`) and officer (`/officer`) — side by side. The whole point is that judges watch a decision travel between them.

---

## 0:00 — The frame (20s)

> "Checking whether you qualify for a loan takes days, because a human has to verify the preliminary data. The obvious fix is to let an AI decide. No regulated bank will ever accept that — you can't audit it, and it can't explain itself to a regulator.
>
> So we didn't. Our AI cannot approve your loan. It's not allowed to — it's not *able* to. Let me show you."

## 0:20 — The customer (50s)

Start on `/app/assistant`. Point at the trust line, then the consent checkbox.

> "It says up front what it is. And 'Start a new request' is disabled until you consent — that consent is logged to the audit trail."

Consent → **Start a new request**. Then *type free text* — don't use the chips:

```
I need a personal loan of 150,000 SAR over 24 months
```

> "That's a local LLM parsing the request and calling typed tools — profile, salary history, credit file. It fetches every number. It's not allowed to invent one."

The card appears: **UNLIKELY TO QUALIFY**, R-03 at 50% against the 45% limit.

> "Notice the AI didn't write this card. The rule engine did — deterministic Python, no model involved. The AI can't produce a card at all; the server emits it straight from the engine.
>
> And it doesn't just say no. The engine computes the way out: clear about 2,000 riyals and you're at 42%, inside the limit. The customer can still demand human review — the machine never gets the last word."

Point at the hash, bottom-right of the card (`0xF1F…946`).

> "Remember that hash."

## 1:10 — The same thing in Arabic (15s)

Hit the language toggle.

> "Fully bilingual, true right-to-left — and notice the *history* re-rendered, not just new messages. Chat content is stored as structured descriptors, not strings.
>
> Same verdict. Same hash. The language never touches the decision."

Toggle back to English.

## 1:25 — Send it to a human (15s)

Try 20,000 over 24 months instead → **LIKELY ELIGIBLE**, SAR 18,000–22,000, 925/month, hash `0x43D…6A4`. Tap **Send request to the bank**.

> "That freezes a snapshot — the facts, the request, the verdict, the rulebook version — and sha256-hashes it."

## 1:40 — The officer (50s)

Switch to the `/officer` window. Refresh.

> "The officer's queue. Low-confidence cases sort to the top. That column says 'AI status' — advisory. The officer decides."

Open the new case. Point at the snapshot hash on the frozen card.

> "Same hash the customer saw. That's proof this is byte-for-byte the assessment that was shown — not a re-run, not a re-render."

Point at the copilot panel on the right.

> "This is deterministic too. No LLM on the officer's side — the answers are computed from the case's frozen rule values. The accountable human gets facts, not generated prose."

Try clicking **Approve** without typing anything — it's disabled. Type a reason, then approve.

> "You cannot decide without a reason. That's enforced three times: in the service, in the API — it returns 422 — and in the database schema itself, with a CHECK constraint. It's the one place a human's accountability gets recorded, so we enforced it three times."

Confirm and send. Switch back to the customer window.

> "And within one poll, the decision arrives in the same chat thread the customer started in."

## 2:30 — The showstopper (30s)

Drop to a terminal.

```console
$ sqlite3 server/data/loan.db "UPDATE audit_log SET actor='tampered' WHERE seq=1"
Runtime error: audit_log is append-only
```

> "Every message, every tool call, every rule evaluation, every decision goes into an append-only, hash-chained log. That's a SQL trigger — it fires against a direct database shell, not just against our app. And each row hashes the previous row's hash, so you can't rewrite history even by rebuilding the table.
>
> One more thing: this all runs on a local model. There's no cloud provider and no API key anywhere in the codebase. Customer financial data never leaves the bank."

## Close (15s)

> "The thresholds aren't guesses. We calibrated the 45% DTI ceiling against 4,446 rows of real loan data — it's the largest ceiling that keeps the approved cohort's default rate under the bank's 19% target. Backtested over the whole dataset, our approved cohort defaults at 18.17% against a 28% portfolio baseline.
>
> And where the data can't support a claim, we say so: only R-03 is under genuine test — the dataset doesn't carry the columns for the other three, so those inputs are synthetic, and we labelled them that way in the report."

---

## If a judge asks…

**"What if the model hallucinates a number?"** It can say a wrong sentence. It cannot produce a wrong card. The `card` event is emitted by the server from engine output and never parsed from model text, and agent text reaches the UI as opaque bubbles that can't render a card. `RunRulebook` is the only path to a verdict.

**"What if someone jailbreaks the prompt?"** The `Verdict` schema has no approval field. There's nothing to jailbreak *into* — a test asserts the serialized schema contains no `"approv"` or `"decision"` substring. Approval only exists as an officer-authored row the AI has no path to write.

**"Why not use a model to score the risk?"** Because we'd lose the audit story and gain nothing we can defend to a regulator. The rules are written, versioned in `rulebook.json`, and calibrated from data. An officer can see actual-versus-required for every rule.

**"Is the LOW-confidence band arbitrary?"** No — it's a statistical admission. The bucket below the ceiling and the bucket above it have overlapping 95% confidence intervals, so the data genuinely cannot separate "just under" from "just over". Those cases pass but get flagged for human eyes.

**"Is this real data?"** 4,446 rows from the open Spanish CreditScoring dataset, fully anonymized — numeric columns only. Salary tenure, SIMAH grade, and income-verified aren't in it; we synthesize those with a deterministic RNG and label them as synthetic in the backtest report.

**"How long did the LLM take?"** Depends on your machine. We pin the model resident (`keep_alive=-1`) because Ollama unloads after five minutes of idle, and a cold reload would land on the next customer.
