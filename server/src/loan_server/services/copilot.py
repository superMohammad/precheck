"""Deterministic officer copilot: NO LLM on the officer side.

Answers are computed from the case's FROZEN `RuleResult` values (e.g. the actual
DTI and ceiling on this case), so the copilot can never contradict the card or
invent a figure. Questions are routed by keyword to a rule; the answer quotes
that rule's stored numbers.
"""

from loan_server.domain.models import (
    DtiRuleResult,
    IncomeVerifiedRuleResult,
    Locale,
    RuleResult,
    SalaryTenureRuleResult,
    SimahRuleResult,
    Verdict,
)


def seed_message(case_id: str, locale: Locale) -> str:
    if locale == "en":
        return f'I\'ve loaded {case_id}. Ask me anything about the rules — e.g. "why did R-07 pass?"'
    return f"تم تحميل {case_id}. اسألني عن القواعد — مثل: \"لماذا تحققت R-07؟\""


def _answer_dti(rule: DtiRuleResult | None, locale: Locale) -> str:
    if rule is None:
        return _not_on_case("R-03", locale)
    margin = rule.req_pct - rule.value_pct
    if locale == "en":
        if rule.passed:
            return (
                f"R-03 (debt-to-income): {rule.value_pct}% against the {rule.req_pct}% ceiling — "
                f"{margin} point(s) of margin."
            )
        return (
            f"R-03 (debt-to-income): {rule.value_pct}% exceeds the {rule.req_pct}% ceiling by "
            f"{-margin} point(s), so it fails automatically."
        )
    if rule.passed:
        return (
            f"R-03 (نسبة الدين إلى الدخل): {rule.value_pct}% مقابل سقف {rule.req_pct}% — "
            f"هامش {margin} نقطة."
        )
    return (
        f"R-03 (نسبة الدين إلى الدخل): {rule.value_pct}% تتجاوز سقف {rule.req_pct}% بمقدار "
        f"{-margin} نقطة، لذا تفشل تلقائيًا."
    )


def _answer_tenure(rule: SalaryTenureRuleResult | None, locale: Locale) -> str:
    if rule is None:
        return _not_on_case("R-07", locale)
    margin = rule.value_months - rule.req_months
    if locale == "en":
        return (
            f"R-07 (salary tenure): {rule.value_months} months on file vs the {rule.req_months}-month "
            f"minimum — {margin} month(s) of margin."
        )
    return (
        f"R-07 (مدة الاستقرار الوظيفي): {rule.value_months} شهرًا في الملف مقابل الحد الأدنى "
        f"{rule.req_months} أشهر — هامش {margin} شهرًا."
    )


def _answer_simah(rule: SimahRuleResult | None, locale: Locale) -> str:
    if rule is None:
        return _not_on_case("R-11", locale)
    at_min = rule.value == rule.req
    if locale == "en":
        note = " (at the minimum — thin margin)" if at_min else ""
        return f"R-11 (SIMAH): grade {rule.value} vs the {rule.req} minimum{note}."
    note = " (عند الحد الأدنى — هامش ضيق)" if at_min else ""
    return f"R-11 (سمة): الدرجة {rule.value} مقابل الحد الأدنى {rule.req}{note}."


def _answer_income(rule: IncomeVerifiedRuleResult | None, locale: Locale) -> str:
    if rule is None:
        return _not_on_case("R-02", locale)
    if locale == "en":
        if rule.on_file:
            return "R-02 (income verification): a salary certificate is on file, so income is verified."
        return "R-02 (income verification): no salary certificate yet — awaiting upload from the customer."
    if rule.on_file:
        return "R-02 (التحقق من الدخل): توجد شهادة راتب في الملف، لذا تم التحقق من الدخل."
    return "R-02 (التحقق من الدخل): لا توجد شهادة راتب بعد — بانتظار رفعها من العميل."


def _answer_confidence(verdict: Verdict, locale: Locale) -> str:
    if locale == "en":
        if verdict.confidence == "low":
            return (
                "Confidence is LOW: at least one passing rule sits within its calibrated borderline "
                "band, so a small data change could flip the result — that is why it is flagged."
            )
        return "Confidence is NORMAL: every passing rule clears its threshold with margin."
    if verdict.confidence == "low":
        return (
            "الثقة منخفضة: إحدى القواعد المتحققة على الأقل تقع ضمن النطاق الحدّي المعاير، "
            "فقد يقلب أي تغيّر بسيط في البيانات النتيجة — لهذا تم تعليم الحالة."
        )
    return "الثقة عادية: كل قاعدة متحققة تتجاوز حدها بهامش."


def _not_on_case(rule_id: str, locale: Locale) -> str:
    if locale == "en":
        return f"{rule_id} is not part of the rule set on this case."
    return f"{rule_id} ليست ضمن مجموعة القواعد لهذه الحالة."


def _fallback(locale: Locale) -> str:
    if locale == "en":
        return "I can only reason over the rules attached to this case."
    return "يمكنني الاستدلال فقط من القواعد المرتبطة بهذه الحالة."


def answer(question: str, verdict: Verdict, locale: Locale) -> str:
    """Route the question to a rule and quote that rule's frozen values."""
    lc = question.lower()
    reasons = verdict.reasons
    if "r-07" in lc or "tenure" in lc:
        tenure = next((r for r in reasons if isinstance(r, SalaryTenureRuleResult)), None)
        return _answer_tenure(tenure, locale)
    if "r-03" in lc or "dti" in lc or "debt" in lc:
        dti = next((r for r in reasons if isinstance(r, DtiRuleResult)), None)
        return _answer_dti(dti, locale)
    if "r-11" in lc or "simah" in lc:
        simah = next((r for r in reasons if isinstance(r, SimahRuleResult)), None)
        return _answer_simah(simah, locale)
    if "r-02" in lc or "income" in lc:
        income = next((r for r in reasons if isinstance(r, IncomeVerifiedRuleResult)), None)
        return _answer_income(income, locale)
    if "confidence" in lc or "low" in lc:
        return _answer_confidence(verdict, locale)
    return _fallback(locale)
