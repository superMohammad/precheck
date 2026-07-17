"""Truth table for the deterministic rule engine."""

import pytest

from loan_server.domain.models import ApplicantFacts, RequestFacts
from loan_server.domain.rulebook import RulebookConfig
from loan_server.domain.rules import EngineError, dti_pct, evaluate


def make_config() -> RulebookConfig:
    return RulebookConfig(
        version="test-r1",
        dti_ceiling_pct=45,
        dti_low_band_pct=5,
        min_salary_tenure_months=6,
        tenure_low_band_months=2,
        min_simah="fair",
        improvement_target_offset_pct=3,
        annual_flat_rate=0.055,
        default_tenor_months=24,
        target_approved_default=0.19,
        rules_by_product={
            "personal": ["dti", "salaryTenure", "simah"],
            "card": ["dti", "salaryTenure", "simah"],
            "car": ["dti", "salaryTenure", "incomeVerified"],
        },
    )


def make_applicant(
    monthly_income: float,
    monthly_obligations: float,
    salary_tenure_months: int,
    simah_grade: str,
    income_verified_on_file: bool,
    uploaded_this_session: bool,
) -> ApplicantFacts:
    return ApplicantFacts(
        customer_id="CUST·TEST",
        monthly_income=monthly_income,
        monthly_obligations=monthly_obligations,
        salary_tenure_months=salary_tenure_months,
        simah_grade=simah_grade,
        income_verified_on_file=income_verified_on_file,
        uploaded_this_session=uploaded_this_session,
    )


def test_eligible_normal_confidence() -> None:
    # installment(20000, 24) = 925; DTI = (5000 + 925) / 24000 = 24.7% -> 25
    applicant = make_applicant(24000, 5000, 38, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "eligible"
    assert verdict.confidence == "normal"
    assert (verdict.min, verdict.max) == (18000, 22000)
    assert verdict.installment == 925
    assert verdict.tenor == 24
    assert verdict.improvement is None
    assert verdict.missing is None
    assert [r.rule for r in verdict.reasons] == ["dti", "salaryTenure", "simah"]
    dti = verdict.reasons[0]
    assert (dti.passed, dti.value_pct, dti.req_pct) == (True, 25, 45)  # type: ignore[union-attr]


def test_ineligible_dti_failure_with_improvement() -> None:
    # Card, no tenor -> default 24 months; DTI = (11500 + 925) / 24000 = 51.8% -> 52 fail.
    applicant = make_applicant(24000, 11500, 38, "good", True, False)
    request = RequestFacts(product="card", amount=20000, tenor=None)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "ineligible"
    assert verdict.confidence == "normal"
    assert verdict.min is None and verdict.max is None
    assert verdict.installment is None and verdict.tenor is None
    assert verdict.missing is None
    dti = verdict.reasons[0]
    assert (dti.passed, dti.value_pct) == (False, 52)  # type: ignore[union-attr]
    assert verdict.improvement is not None
    # target 42; reduction = ceil_to_100((52 - 42)/100 * 24000) = 2400 — the demo's exact numbers.
    assert verdict.improvement.target_dti_pct == 42
    assert verdict.improvement.reduction_amount == 2400


def test_needs_info_when_income_unverified() -> None:
    applicant = make_applicant(24000, 5000, 11, "good", False, False)
    request = RequestFacts(product="car", amount=20000, tenor=48)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "needsInfo"
    assert verdict.missing == "salaryCertificate"
    assert verdict.min is None and verdict.installment is None
    income = verdict.reasons[2]
    assert income.rule == "incomeVerified"
    assert income.passed is None
    assert income.on_file is False


def test_session_upload_flips_to_eligible_low_confidence() -> None:
    applicant = make_applicant(24000, 5000, 11, "good", False, True)
    request = RequestFacts(product="car", amount=20000, tenor=48)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "eligible"
    assert verdict.confidence == "low"
    assert verdict.installment == 508
    income = verdict.reasons[2]
    assert income.passed is True
    assert income.on_file is True  # type: ignore[union-attr]


def test_low_confidence_dti_borderline_band() -> None:
    # DTI must land in (40, 45]: (9400 + 925) / 24000 = 43.02% -> 43.
    applicant = make_applicant(24000, 9400, 38, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "eligible"
    assert verdict.confidence == "low"


def test_low_confidence_simah_at_minimum_grade() -> None:
    applicant = make_applicant(24000, 5000, 38, "fair", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "eligible"
    assert verdict.confidence == "low"


def test_low_confidence_tenure_borderline_band() -> None:
    # Seed case C-4820 logic: tenure 7 vs min 6 -> LOW.
    applicant = make_applicant(24000, 5000, 7, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "eligible"
    assert verdict.confidence == "low"


def test_ineligible_tenure_failure_has_no_improvement() -> None:
    applicant = make_applicant(24000, 5000, 4, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())

    assert verdict.status == "ineligible"
    assert verdict.improvement is None
    tenure = verdict.reasons[1]
    assert tenure.passed is False


def test_dti_pct_requires_positive_income() -> None:
    applicant = make_applicant(0, 5000, 38, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    with pytest.raises(EngineError):
        dti_pct(applicant, request, make_config())


def test_verdict_status_never_contains_approval_language() -> None:
    applicant = make_applicant(24000, 5000, 38, "good", True, False)
    request = RequestFacts(product="personal", amount=20000, tenor=24)
    verdict = evaluate(applicant, request, make_config())
    assert verdict.status in {"eligible", "needsInfo", "ineligible"}
