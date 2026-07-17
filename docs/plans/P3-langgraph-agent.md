# P3 — LangGraph agent on Ollama (typed tools, audit, EN/AR)

**Status: DONE** (2026-07-16)

## Delivered

- `agent/tools.py` — five typed tool schemas (`GetCustomerProfile`, `GetSalaryHistory`, `GetCreditFile`, `UpdateDraftRequest`, `RunRulebook`) bound to the model; executed here with full context, each audited as `tool.call`. `UpdateDraftRequest` validates amount ≥ 1000 / tenor ∈ 6–60 and normalizes the model's product phrasing ("personal loan" → `personal`); `RunRulebook` errors if the draft is incomplete, else runs the assessment service and emits the `card`.
- `agent/prompts.py` — EN/AR system prompts (never state untooled numbers, never promise approval, defer to a human officer) with the current draft slots appended.
- `agent/llm.py` — `ChatOllama` factory (model from env, temperature 0.2) + a tiny `ChatModel` protocol so tests inject a fake LLM.
- `agent/react.py` — the controlled tool-calling loop that streams SSE: invoke → emit typing indicator per tool → execute (may emit `stage`/`card`) → feed result back → loop; plain reply becomes a verbatim bubble. Every LLM call audited as `llm.call` (model, duration, message/tool counts, ok flag); the customer's free text becomes the last `HumanMessage`, visible verbatim history is reconstructed for context, and slots ride in the system prompt.
- Wired `/api/chat/{sid}/message` to the agent (chips + documents stay deterministic). Model built once in lifespan; injected via `ModelDep`/`ModelNameDep`.
- `tests/test_agent.py` (3, fake LLM): tool routing → engine card (installment byte-equal to `money.installment`), incomplete-slots guard (no card), amount validation (no stage advance).

## Deviation

- Implemented as an explicit tool-calling loop over `ChatOllama.bind_tools` rather than `create_react_agent`/`StateGraph`, because the SSE protocol needs to interleave `status`/`stage`/`card` events between tool steps and audit each call. Tools are still typed Pydantic schemas, audited, and the structural guarantees hold (verdict schema has no approval field; card only from the engine; agent text only as verbatim bubbles). In-turn history is reconstructed from persisted verbatim messages + slot summary instead of a LangGraph checkpointer.

## Verification (live against Ollama qwen3.6, 2026-07-16)

- EN "I want a personal loan of 20000 over 24 months" → audit shows `UpdateDraftRequest` → profile/salary/credit fetches → `RunRulebook`; card **eligible/normal, installment 925** = a direct engine call; `rule.eval` hash == card hash.
- `X-Locale: ar` → Arabic agent reply + engine card (installment 925).
- Dead Ollama URL mid-turn → single SSE `error` (code `agent_error`), **no card**, `llm.call ok=false` + `chat.error` audited.

## Goal

Replace the P2 stub with the real conversational agent: LangGraph + ChatOllama (model from env, default `qwen3.6:latest`), typed tools, full auditing. The SSE protocol, services, and rule engine do not change.

## Design

- **State**: `{session_id, customer_id, locale, lc_messages, slots{product,amount,tenor}, verdict_emitted}`; graph checkpointed per session. Edges: `agent → tools` when the AIMessage has tool_calls; `tools → agent`; `agent → END` on plain text. Temperature 0.2.
- **Tools** (typed Pydantic schemas; EVERY call audited as `tool.call` with args + result):
  - `get_customer_profile()` — name, income, employer, tenure months (repo lookup by the session's customer).
  - `get_salary_history()` — last 6 months' deposits.
  - `get_credit_file()` — SIMAH grade, obligations, income-verified flag.
  - `update_draft_request(product, amount, tenor)` — validates (amount ≥ 1000, tenor ∈ 6..60), persists slots on the session, emits the `stage` SSE event.
  - `run_rulebook()` — explicit error if slots incomplete (the agent must keep asking); otherwise calls the assessment service: pure engine → Verdict → sha256 snapshot → persist card → server emits the `card` SSE event directly from engine output → returns a compact structured summary as the ToolMessage so the agent can phrase a wrap-up.
- **Guardrails**: EN/AR system prompts (never state numbers not returned by tools; never promise approval; the final decision belongs to a bank officer; call `update_draft_request` whenever the customer specifies a detail; call `run_rulebook` once all details are gathered). Structural guarantees independent of the prompt: the Verdict schema has no approval field; the card renders only from the engine event; agent free text reaches the UI as `{kind: 'verbatim'}` bubbles, never as the card.
- **Status events**: tool starts map to the existing typing indicator — salary history → `salary`, credit file → `balances`, run_rulebook → `rules`, document re-assess → `docReassess`.
- **Auditing**: every LLM invocation logged as `llm.call` (model, duration, message count). Ollama failure mid-turn → SSE `error` event, no partial card, failure audited.
- `tests/test_agent_stub.py` — graph with a fake LLM: tool routing, slot validation, card event produced only by the engine path, incomplete-slots error path.

## Verification

- Free-text EN turn "I want a personal loan of 20,000 over 24 months" → audit shows `update_draft_request` → profile/salary/credit fetches → `run_rulebook`; card numbers byte-equal to a direct engine invocation with the same facts.
- Same flow with `X-Locale: ar` → Arabic replies.
- `pkill ollama` mid-turn → `error` SSE event, no partial card, audit records the failure (then restart Ollama).
