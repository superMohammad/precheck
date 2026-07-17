"""Agent tools: typed schemas the model sees, executed with full context here.

The model only receives the schemas (via `bind_tools`); execution happens in
this module so every call can read the bank's records, emit the right SSE event,
and be audited. `RunRulebook` is the ONLY path to a verdict, and it reaches the
engine through the assessment service — never by the model emitting numbers.
"""

from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, Field

from loan_server.agent.events import CardEvent, ChatStage, SlotsDTO, StageEvent, StatusKey
from loan_server.db.connection import Db
from loan_server.db.repo_audit import append_event
from loan_server.db.repo_chat import ChatSession, get_session, set_slots
from loan_server.db.repo_customers import get_credit_file, get_profile, get_salary_history
from loan_server.domain.rulebook import RulebookConfig
from loan_server.services.assessment import run_assessment

MIN_AMOUNT = 1000
MIN_TENOR = 6
MAX_TENOR = 60


class GetCustomerProfile(BaseModel):
    """Get the customer's monthly income, employer, and months of salary tenure."""


class GetSalaryHistory(BaseModel):
    """Get the customer's salary deposits for the last 6 months."""


class GetCreditFile(BaseModel):
    """Get the customer's SIMAH credit grade, existing monthly obligations, and whether income is verified on file."""


class UpdateDraftRequest(BaseModel):
    """Record a detail of the loan request the customer gave (call whenever they name a product, amount, or tenor)."""

    product: Literal["personal", "car", "card"] | None = Field(default=None)
    amount: int | None = Field(default=None, description="Loan amount in SAR (at least 1000).")
    tenor: int | None = Field(default=None, description="Repayment tenor in months (6-60); omit for a card.")


class RunRulebook(BaseModel):
    """Run the bank's deterministic rulebook on the gathered request and show the customer an assessment card. Call once product, amount, and tenor (not needed for a card) are known."""


TOOL_SCHEMAS: list[type[BaseModel]] = [
    GetCustomerProfile,
    GetSalaryHistory,
    GetCreditFile,
    UpdateDraftRequest,
    RunRulebook,
]

STATUS_FOR: dict[str, StatusKey] = {
    "GetSalaryHistory": "salary",
    "GetCreditFile": "balances",
    "RunRulebook": "rules",
}


@dataclass(frozen=True)
class ToolOutcome:
    result: str
    events: list[dict[str, str]] = field(default_factory=list)


def _stage_for(session: ChatSession) -> ChatStage:
    if session.product is None:
        return "product"
    if session.amount is None:
        return "amount"
    if session.product != "card" and session.tenor is None:
        return "tenor"
    return "assessing"


def _normalize_product(raw: str) -> Literal["personal", "car", "card"] | None:
    """Map the model's phrasing (e.g. 'personal loan') onto the product literal."""
    lowered = raw.lower()
    if "personal" in lowered:
        return "personal"
    if "car" in lowered:
        return "car"
    if "card" in lowered:
        return "card"
    return None


def _coerce_int(value: object) -> int | None:
    """Parse a model-supplied numeric arg, tolerating thousands separators.

    Models often emit '20,000' or '20_000' for a number; strip those and parse.
    Returns None when the value is not a whole number so the caller can surface a
    recoverable validation message instead of letting int() raise ValueError.
    """
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    text = str(value).strip().replace(",", "").replace("_", "")
    try:
        return int(text)
    except ValueError:
        return None


def _run_update_draft(db: Db, session: ChatSession, args: dict[str, Any]) -> ToolOutcome:
    amount = session.amount
    if args.get("amount") is not None:
        amount = _coerce_int(args["amount"])
        if amount is None:
            return ToolOutcome(f"error: amount must be a whole number, got {args['amount']!r}")
        if amount < MIN_AMOUNT:
            return ToolOutcome(f"error: amount must be at least SAR {MIN_AMOUNT}")
    tenor = session.tenor
    if args.get("tenor") is not None:
        tenor = _coerce_int(args["tenor"])
        if tenor is None:
            return ToolOutcome(f"error: tenor must be a whole number, got {args['tenor']!r}")
        if not (MIN_TENOR <= tenor <= MAX_TENOR):
            return ToolOutcome(f"error: tenor must be between {MIN_TENOR} and {MAX_TENOR} months")
    if args.get("product") is not None:
        product = _normalize_product(str(args["product"]))
        if product is None:
            return ToolOutcome(f"error: unknown product {args['product']!r}; use personal, car, or card")
    else:
        product = session.product
    set_slots(db, session.id, product, amount, tenor)
    updated = get_session(db, session.id)
    event = StageEvent(
        stage=_stage_for(updated),
        slots=SlotsDTO(product=updated.product, amount=updated.amount, tenor=updated.tenor),
    ).sse()
    return ToolOutcome(
        f"draft updated: product={updated.product}, amount={updated.amount}, tenor={updated.tenor}",
        [event],
    )


def _run_rulebook(db: Db, session: ChatSession, cfg: RulebookConfig) -> ToolOutcome:
    if session.product is None or session.amount is None or (
        session.product != "card" and session.tenor is None
    ):
        return ToolOutcome(
            "error: request incomplete — gather product, amount, and tenor (not needed for a card) "
            "before running the rulebook"
        )
    card = run_assessment(db, session.id, cfg)
    verdict = card.verdict
    summary = f"assessment complete: status={verdict.status}, confidence={verdict.confidence}"
    if verdict.status == "eligible":
        summary += f", range={verdict.min}-{verdict.max}, monthly_installment={verdict.installment}"
    elif verdict.status == "needsInfo":
        summary += f", missing={verdict.missing}"
    event = CardEvent(
        verdict=verdict, snapshot_hash=card.snapshot_hash, message_id=card.id
    ).sse()
    return ToolOutcome(summary, [event])


def execute_tool(
    db: Db, session_id: str, cfg: RulebookConfig, name: str, args: dict[str, Any]
) -> ToolOutcome:
    """Run one tool call with full context; audit it; return result + SSE events."""
    session = get_session(db, session_id)
    if name == "GetCustomerProfile":
        profile = get_profile(db, session.customer_id)
        outcome = ToolOutcome(
            f"monthly_income={profile.monthly_income}; "
            f"employer={profile.employer_en}; salary_tenure_months={profile.salary_tenure_months}"
        )
    elif name == "GetSalaryHistory":
        history = get_salary_history(db, session.customer_id)
        outcome = ToolOutcome("; ".join(f"{h.month}={h.amount}" for h in history))
    elif name == "GetCreditFile":
        credit = get_credit_file(db, session.customer_id)
        profile = get_profile(db, session.customer_id)
        outcome = ToolOutcome(
            f"simah_grade={credit.simah_grade}; monthly_obligations={profile.monthly_obligations}; "
            f"income_verified_on_file={credit.income_verified_on_file}"
        )
    elif name == "UpdateDraftRequest":
        outcome = _run_update_draft(db, session, args)
    elif name == "RunRulebook":
        outcome = _run_rulebook(db, session, cfg)
    else:
        raise ValueError(f"unknown tool {name!r}")

    append_event(
        db,
        actor="agent",
        event_type="tool.call",
        session_id=session_id,
        case_id=None,
        payload={"name": name, "args": args, "result": outcome.result[:500]},
    )
    return outcome
