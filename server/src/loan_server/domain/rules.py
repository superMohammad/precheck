"""The deterministic rule engine.

Pure functions only: facts in, `Verdict` out. No I/O, no LLM, no clock, no
randomness. The LLM agent can only reach this through the `run_rulebook` tool,
and the verdict card shown in the app is rendered exclusively from this
module's output.

Rule IDs (display labels live in the app's i18n layer):
- R-02 `incomeVerified` — salary certificate on file or uploaded this session.
- R-03 `dti`            — debt-to-income ceiling (calibrated from bank_data.csv).
- R-07 `salaryTenure`   — minimum months in current employment.
- R-11 `simah`          — minimum SIMAH credit grade.
"""

from typing import Final

from loan_server.domain.models import (
    ApplicantFacts,
    Confidence,
    DtiRuleResult,
    IncomeVerifiedRuleResult,
    RequestFacts,
    RuleResult,
    SalaryTenureRuleResult,
    SimahGrade,
    SimahRuleResult,
    Verdict,
    VerdictImprovement,
)
from loan_server.domain.money import ceil_to_100, estimated_range, installment, js_round
from loan_server.domain.rulebook import RulebookConfig

SIMAH_ORDER: Final[dict[SimahGrade, int]] = {"fair": 0, "good": 1, "excellent": 2}


class EngineError(Exception):
    """The engine received facts it cannot evaluate deterministically."""


def effective_tenor_months(request: RequestFacts, cfg: RulebookConfig) -> int:
    """Tenor used for installment/DTI; cards carry no tenor and use the default."""
    if request.tenor is not None:
        return request.tenor
    return cfg.default_tenor_months


def dti_pct(applicant: ApplicantFacts, request: RequestFacts, cfg: RulebookConfig) -> int:
    """Debt-to-income as an integer percent, including the requested loan's installment."""
    if applicant.monthly_income <= 0:
        raise EngineError(
            f"monthly_income must be positive to compute DTI, got {applicant.monthly_income} "
            f"for customer {applicant.customer_id}"
        )
    months = effective_tenor_months(request, cfg)
    new_installment = installment(request.amount, months, cfg.annual_flat_rate)
    ratio = (applicant.monthly_obligations + new_installment) / applicant.monthly_income
    return js_round(ratio * 100)


def evaluate_dti(applicant: ApplicantFacts, request: RequestFacts, cfg: RulebookConfig) -> DtiRuleResult:
    value_pct = dti_pct(applicant, request, cfg)
    return DtiRuleResult(
        rule="dti",
        passed=value_pct <= cfg.dti_ceiling_pct,
        value_pct=value_pct,
        req_pct=cfg.dti_ceiling_pct,
    )


def evaluate_salary_tenure(applicant: ApplicantFacts, cfg: RulebookConfig) -> SalaryTenureRuleResult:
    return SalaryTenureRuleResult(
        rule="salaryTenure",
        passed=applicant.salary_tenure_months >= cfg.min_salary_tenure_months,
        value_months=applicant.salary_tenure_months,
        req_months=cfg.min_salary_tenure_months,
    )


def evaluate_simah(applicant: ApplicantFacts, cfg: RulebookConfig) -> SimahRuleResult:
    return SimahRuleResult(
        rule="simah",
        passed=SIMAH_ORDER[applicant.simah_grade] >= SIMAH_ORDER[cfg.min_simah],
        value=applicant.simah_grade,
        req=cfg.min_simah,
    )


def evaluate_income_verified(applicant: ApplicantFacts) -> IncomeVerifiedRuleResult:
    """R-02: `pass` is None (indeterminate) until a document exists — a missing
    certificate makes the verdict `needsInfo`, never `ineligible`."""
    on_file = applicant.income_verified_on_file or applicant.uploaded_this_session
    return IncomeVerifiedRuleResult(
        rule="incomeVerified",
        passed=True if on_file else None,
        on_file=on_file,
    )


def evaluate_rules(
    applicant: ApplicantFacts, request: RequestFacts, cfg: RulebookConfig
) -> list[RuleResult]:
    """Evaluate the product's rule set in the rulebook's declared order."""
    rule_ids = cfg.rules_by_product.get(request.product)
    if rule_ids is None:
        raise EngineError(f"rulebook {cfg.version} declares no rule set for product {request.product!r}")
    results: list[RuleResult] = []
    for rule_id in rule_ids:
        if rule_id == "dti":
            results.append(evaluate_dti(applicant, request, cfg))
        elif rule_id == "salaryTenure":
            results.append(evaluate_salary_tenure(applicant, cfg))
        elif rule_id == "simah":
            results.append(evaluate_simah(applicant, cfg))
        elif rule_id == "incomeVerified":
            results.append(evaluate_income_verified(applicant))
        else:
            raise EngineError(f"rulebook {cfg.version} references unknown rule {rule_id!r}")
    return results


def improvement_for(
    dti_result: DtiRuleResult, applicant: ApplicantFacts, cfg: RulebookConfig
) -> VerdictImprovement:
    """Concrete improvement step for a DTI failure: how much monthly debt to
    clear to land safely below the ceiling (rounded up to the next SAR 100)."""
    target_pct = cfg.dti_ceiling_pct - cfg.improvement_target_offset_pct
    excess_ratio = (dti_result.value_pct - target_pct) / 100
    reduction = ceil_to_100(excess_ratio * applicant.monthly_income)
    return VerdictImprovement(reduction_amount=reduction, target_dti_pct=target_pct)


def confidence_for(
    reasons: list[RuleResult], applicant: ApplicantFacts, cfg: RulebookConfig
) -> Confidence:
    """LOW when any passing rule sits inside its calibrated borderline band, or
    when income verification rests on a document uploaded this session that no
    officer has verified yet."""
    for reason in reasons:
        if isinstance(reason, DtiRuleResult):
            if reason.passed and reason.value_pct > cfg.dti_ceiling_pct - cfg.dti_low_band_pct:
                return "low"
        elif isinstance(reason, SalaryTenureRuleResult):
            if reason.passed and reason.value_months <= (
                cfg.min_salary_tenure_months + cfg.tenure_low_band_months
            ):
                return "low"
        elif isinstance(reason, SimahRuleResult):
            if reason.passed and reason.value == cfg.min_simah:
                return "low"
        elif isinstance(reason, IncomeVerifiedRuleResult):
            if (
                reason.passed is True
                and applicant.uploaded_this_session
                and not applicant.income_verified_on_file
            ):
                return "low"
    return "normal"


def evaluate(applicant: ApplicantFacts, request: RequestFacts, cfg: RulebookConfig) -> Verdict:
    """Run the full rulebook and produce the pre-assessment verdict.

    Status ladder: any hard rule failure → `ineligible`; else any indeterminate
    rule (missing document) → `needsInfo`; else `eligible`. There is no
    approval state — that word does not exist in this schema.
    """
    reasons = evaluate_rules(applicant, request, cfg)

    failed = [r for r in reasons if r.passed is False]
    if failed:
        dti_failures = [r for r in failed if isinstance(r, DtiRuleResult)]
        improvement = improvement_for(dti_failures[0], applicant, cfg) if dti_failures else None
        return Verdict(
            status="ineligible",
            min=None,
            max=None,
            installment=None,
            tenor=None,
            confidence="normal",
            reasons=reasons,
            improvement=improvement,
            missing=None,
        )

    indeterminate = [r for r in reasons if r.passed is None]
    if indeterminate:
        return Verdict(
            status="needsInfo",
            min=None,
            max=None,
            installment=None,
            tenor=None,
            confidence="normal",
            reasons=reasons,
            improvement=None,
            missing="salaryCertificate",
        )

    months = effective_tenor_months(request, cfg)
    low, high = estimated_range(request.amount)
    return Verdict(
        status="eligible",
        min=low,
        max=high,
        installment=installment(request.amount, months, cfg.annual_flat_rate),
        tenor=months,
        confidence=confidence_for(reasons, applicant, cfg),
        reasons=reasons,
        improvement=None,
        missing=None,
    )
