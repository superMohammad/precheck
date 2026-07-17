"""Pydantic mirrors of the TypeScript domain contract.

Field-for-field mirror of `loan-assistant/src/domain/types.ts`. Wire format is
camelCase (the TS side); Python attribute names are snake_case. Serialize with
`model_dump(by_alias=True)` at every boundary.

The `Verdict` schema deliberately contains NO approval state: its `status` is a
pre-assessment (`eligible` / `needsInfo` / `ineligible`), never a decision.
Decisions exist only as officer-authored `RequestDecision` records.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Product = Literal["personal", "car", "card"]
VerdictStatus = Literal["eligible", "needsInfo", "ineligible"]
Confidence = Literal["normal", "low"]
SimahGrade = Literal["fair", "good", "excellent"]
DecisionType = Literal["approve", "decline", "docs"]
RequestStatus = Literal["under_review", "approved", "declined", "needs_docs"]
MissingDocument = Literal["salaryCertificate"]
Locale = Literal["en", "ar"]


class ContractModel(BaseModel):
    """Base for models that cross the wire to the TypeScript app."""

    model_config = ConfigDict(populate_by_name=True, alias_generator=to_camel, extra="forbid")


class DtiRuleResult(ContractModel):
    rule: Literal["dti"]
    passed: bool = Field(alias="pass", serialization_alias="pass")
    value_pct: int
    req_pct: int


class SalaryTenureRuleResult(ContractModel):
    rule: Literal["salaryTenure"]
    passed: bool = Field(alias="pass", serialization_alias="pass")
    value_months: int
    req_months: int


class SimahRuleResult(ContractModel):
    rule: Literal["simah"]
    passed: bool = Field(alias="pass", serialization_alias="pass")
    value: SimahGrade
    req: SimahGrade


class IncomeVerifiedRuleResult(ContractModel):
    rule: Literal["incomeVerified"]
    passed: bool | None = Field(alias="pass", serialization_alias="pass")
    on_file: bool


RuleResult = Annotated[
    DtiRuleResult | SalaryTenureRuleResult | SimahRuleResult | IncomeVerifiedRuleResult,
    Field(discriminator="rule"),
]


class VerdictImprovement(ContractModel):
    reduction_amount: int
    target_dti_pct: int


class Verdict(ContractModel):
    status: VerdictStatus
    min: int | None
    max: int | None
    installment: int | None
    tenor: int | None
    confidence: Confidence
    reasons: list[RuleResult]
    improvement: VerdictImprovement | None
    missing: MissingDocument | None


# ---------- LocalizedText descriptor union (discriminated on `kind`) ----------


class VerbatimText(ContractModel):
    kind: Literal["verbatim"]
    text: str


class AgentGreetingText(ContractModel):
    kind: Literal["agentGreeting"]


class AgentAskAmountText(ContractModel):
    kind: Literal["agentAskAmount"]
    product: Product


class AgentAskTenorText(ContractModel):
    kind: Literal["agentAskTenor"]


class AgentTryDifferentAmountText(ContractModel):
    kind: Literal["agentTryDifferentAmount"]


class AgentDraftFallbackAmountText(ContractModel):
    kind: Literal["agentDraftFallbackAmount"]


class AgentDraftFallbackProductText(ContractModel):
    kind: Literal["agentDraftFallbackProduct"]


class AgentDraftFallbackOtherText(ContractModel):
    kind: Literal["agentDraftFallbackOther"]


class AgentSubmittedFollowupText(ContractModel):
    kind: Literal["agentSubmittedFollowup"]


class SystemDocReceivedText(ContractModel):
    kind: Literal["systemDocReceived"]


class SystemRequestSentText(ContractModel):
    kind: Literal["systemRequestSent"]
    request_id: str
    time: str


class CustomerChoseProductText(ContractModel):
    kind: Literal["customerChoseProduct"]
    product: Product


class CustomerChoseAmountText(ContractModel):
    kind: Literal["customerChoseAmount"]
    amount: int


class CustomerChoseTenorText(ContractModel):
    kind: Literal["customerChoseTenor"]
    months: int


class BriefEligibleText(ContractModel):
    kind: Literal["briefEligible"]
    product: Product
    amount: int
    min: int
    max: int
    low_confidence: bool


class BriefNeedsInfoText(ContractModel):
    kind: Literal["briefNeedsInfo"]
    product: Product
    amount: int


class BriefIneligibleText(ContractModel):
    kind: Literal["briefIneligible"]
    product: Product
    amount: int


LocalizedText = Annotated[
    VerbatimText
    | AgentGreetingText
    | AgentAskAmountText
    | AgentAskTenorText
    | AgentTryDifferentAmountText
    | AgentDraftFallbackAmountText
    | AgentDraftFallbackProductText
    | AgentDraftFallbackOtherText
    | AgentSubmittedFollowupText
    | SystemDocReceivedText
    | SystemRequestSentText
    | CustomerChoseProductText
    | CustomerChoseAmountText
    | CustomerChoseTenorText
    | BriefEligibleText
    | BriefNeedsInfoText
    | BriefIneligibleText,
    Field(discriminator="kind"),
]


class TranscriptEntry(ContractModel):
    role: Literal["agent", "customer"]
    text: LocalizedText


# ---------- chat messages (discriminated on `kind`) ----------


class AgentMessage(ContractModel):
    id: str
    kind: Literal["agent"]
    text: LocalizedText


class CustomerMessage(ContractModel):
    id: str
    kind: Literal["customer"]
    text: LocalizedText


class SystemMessage(ContractModel):
    id: str
    kind: Literal["system"]
    text: LocalizedText


class CardMessage(ContractModel):
    id: str
    kind: Literal["card"]
    verdict: Verdict
    snapshot_hash: str


class DecisionMessage(ContractModel):
    id: str
    kind: Literal["decision"]
    decision_type: DecisionType
    officer: str
    reason: str
    amount: int
    tenor: int | None
    body: str


ChatMessage = Annotated[
    AgentMessage | CustomerMessage | SystemMessage | CardMessage | DecisionMessage,
    Field(discriminator="kind"),
]


class RequestDecision(ContractModel):
    type: DecisionType
    reason: str
    amount: int
    officer: str
    text: str


class LoanRequest(ContractModel):
    id: str
    case_id: str
    product: Product
    amount: int
    tenor: int | None
    verdict: Verdict
    snapshot_hash: str
    status: RequestStatus
    date: str
    forced: bool
    transcript: list[TranscriptEntry]
    has_docs: bool
    decision: RequestDecision | None


class OfficerCase(ContractModel):
    id: str
    ref: str
    product: Product
    amount: int
    ai: VerdictStatus
    conf: Confidence
    wait: str
    flagged: bool
    needs_docs: bool
    verdict: Verdict
    snapshot_hash: str
    transcript: list[TranscriptEntry]
    has_docs: bool
    brief: LocalizedText
    req_id: str | None
    is_customer: bool
    sent: bool
    decision_type: DecisionType | None


# ---------- server-internal fact models (snake_case, never sent to the UI) ----------


class InternalModel(BaseModel):
    """Base for server-internal structures (snapshot contents, engine inputs)."""

    model_config = ConfigDict(extra="forbid")


class ApplicantFacts(InternalModel):
    """Everything the rule engine may know about the customer.

    Populated exclusively from the bank's own records (and the in-session
    document upload flag) — never from LLM output.
    """

    customer_id: str
    monthly_income: float
    monthly_obligations: float
    salary_tenure_months: int
    simah_grade: SimahGrade
    income_verified_on_file: bool
    uploaded_this_session: bool


class RequestFacts(InternalModel):
    product: Product
    amount: int
    tenor: int | None
