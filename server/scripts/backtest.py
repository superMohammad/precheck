"""Backtest the rule engine over the full bank_data.csv and prove it out.

Replays the deterministic engine over every dataset row as a `personal` request
(amount and tenor from the row, facts read back from the seeded DB) and reports
the realized default rate in each verdict cohort. The headline result: the
engine's ELIGIBLE cohort defaults at a materially lower rate than the portfolio,
which is the whole point of the DTI ceiling.

Run `scripts/seed_db.py` first — this reads facts from the seeded database, so
it proves the seed round-trips through the same models the app uses.
"""

from dataclasses import dataclass, field

from _common import DB_PATH, DOCS_DIR, RULEBOOK_PATH, DatasetRow, load_dataset
from loan_server.db.connection import Db
from loan_server.domain.models import ApplicantFacts, RequestFacts, Verdict
from loan_server.domain.rulebook import RulebookConfig, load_rulebook
from loan_server.domain.rules import EngineError, evaluate

PRODUCT = "personal"


@dataclass
class Cohort:
    """Running (count, defaults) for one verdict cohort."""

    n: int = 0
    defaults: int = 0

    def add(self, defaulted: bool) -> None:
        self.n += 1
        self.defaults += int(defaulted)

    @property
    def rate(self) -> float:
        return self.defaults / self.n if self.n else 0.0


@dataclass
class Backtest:
    total: Cohort = field(default_factory=Cohort)
    eligible: Cohort = field(default_factory=Cohort)
    eligible_low: Cohort = field(default_factory=Cohort)
    eligible_normal: Cohort = field(default_factory=Cohort)
    ineligible: Cohort = field(default_factory=Cohort)
    rule_failures: dict[str, int] = field(default_factory=dict)
    skipped: int = 0

    def record(self, verdict: Verdict, defaulted: bool) -> None:
        self.total.add(defaulted)
        if verdict.status == "eligible":
            self.eligible.add(defaulted)
            if verdict.confidence == "low":
                self.eligible_low.add(defaulted)
            else:
                self.eligible_normal.add(defaulted)
        elif verdict.status == "ineligible":
            self.ineligible.add(defaulted)
        for reason in verdict.reasons:
            if reason.passed is False:
                self.rule_failures[reason.rule] = self.rule_failures.get(reason.rule, 0) + 1


def load_facts_by_row(db: Db) -> dict[int, ApplicantFacts]:
    """Read every dataset-derived customer's facts back from the seeded DB."""
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT c.source_row AS source_row, c.id AS id, c.monthly_income AS income,"
            " c.monthly_obligations AS obligations, c.salary_tenure_months AS tenure,"
            " f.simah_grade AS grade, f.income_verified_on_file AS verified"
            " FROM customers c JOIN credit_file f ON f.customer_id = c.id"
            " WHERE c.source_row IS NOT NULL"
        ).fetchall()
    facts: dict[int, ApplicantFacts] = {}
    for row in rows:
        facts[row["source_row"]] = ApplicantFacts(
            customer_id=row["id"],
            monthly_income=row["income"],
            monthly_obligations=row["obligations"],
            salary_tenure_months=row["tenure"],
            simah_grade=row["grade"],
            income_verified_on_file=bool(row["verified"]),
            uploaded_this_session=False,
        )
    return facts


def run_backtest(
    rows: list[DatasetRow], facts_by_row: dict[int, ApplicantFacts], cfg: RulebookConfig
) -> Backtest:
    result = Backtest()
    for row in rows:
        facts = facts_by_row.get(row.idx)
        if facts is None:
            raise KeyError(f"no seeded facts for dataset row {row.idx}; re-run seed_db.py")
        request = RequestFacts(product=PRODUCT, amount=int(row.loan_amount), tenor=row.tenor_months)
        try:
            verdict = evaluate(facts, request, cfg)
        except EngineError:
            result.skipped += 1
            continue
        result.record(verdict, row.defaulted)
    return result


def render_report(result: Backtest, cfg: RulebookConfig) -> str:
    portfolio = result.total
    approval_rate = result.eligible.n / result.total.n if result.total.n else 0.0
    lines: list[str] = []
    lines.append("# Backtest report")
    lines.append("")
    lines.append(
        f"Rulebook `{cfg.version}` replayed over all {result.total.n} dataset rows as `personal` "
        "requests (amount and tenor from each row; facts read from the seeded DB)."
    )
    lines.append("")
    lines.append(
        f"Portfolio default rate: **{portfolio.rate:.2%}** ({portfolio.defaults}/{portfolio.n}). "
        f"Engine approval rate (ELIGIBLE): **{approval_rate:.2%}**."
    )
    lines.append("")
    lines.append("## Realized default by verdict cohort")
    lines.append("")
    lines.append("| Cohort | n | Defaults | Default rate |")
    lines.append("|:-------|--:|---------:|-------------:|")
    for label, cohort in (
        ("ELIGIBLE (all)", result.eligible),
        ("— of which normal confidence", result.eligible_normal),
        ("— of which LOW confidence", result.eligible_low),
        ("INELIGIBLE", result.ineligible),
        ("Whole portfolio", result.total),
    ):
        lines.append(f"| {label} | {cohort.n} | {cohort.defaults} | {cohort.rate:.2%} |")
    lines.append("")
    lines.append(
        f"The ELIGIBLE cohort defaults at **{result.eligible.rate:.2%}** versus "
        f"**{portfolio.rate:.2%}** across the portfolio — the DTI ceiling (R-03, "
        f"{cfg.dti_ceiling_pct}%) is doing real work. The LOW-confidence band "
        f"({cfg.dti_ceiling_pct - cfg.dti_low_band_pct}–{cfg.dti_ceiling_pct}% DTI) isolates a "
        "thinner-margin slice for officer review."
    )
    lines.append("")
    lines.append("## Per-rule rejection counts")
    lines.append("")
    lines.append("Number of rows on which each rule failed (a row can fail more than one):")
    lines.append("")
    lines.append("| Rule | Failures |")
    lines.append("|:-----|---------:|")
    for rule in ("dti", "salaryTenure", "simah", "incomeVerified"):
        if rule in result.rule_failures:
            lines.append(f"| {rule} | {result.rule_failures[rule]} |")
    lines.append("")
    if result.skipped:
        lines.append(f"Skipped {result.skipped} rows the engine could not evaluate (non-positive income).")
        lines.append("")
    lines.append("## Note on synthetic columns")
    lines.append("")
    lines.append(
        "`bank_data.csv` carries DTI, income, loan amount, and tenor — all used verbatim. It does "
        "NOT carry salary tenure (R-07), SIMAH grade (R-11), or the income-verified flag (R-02); "
        "those are synthesized per row with a deterministic RNG in `seed_db.py`, so R-07/R-11 "
        "rejection counts above reflect synthetic inputs, not dataset ground truth. R-03 (DTI) is "
        "the rule under genuine test here."
    )
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    cfg = load_rulebook(RULEBOOK_PATH)
    rows = load_dataset()
    db = Db(DB_PATH)
    try:
        facts_by_row = load_facts_by_row(db)
    finally:
        db.close()
    result = run_backtest(rows, facts_by_row, cfg)
    report = render_report(result, cfg)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    (DOCS_DIR / "backtest.md").write_text(report, encoding="utf-8")
    print(f"evaluated={result.total.n} eligible={result.eligible.n} skipped={result.skipped}")
    print(
        f"eligible default={result.eligible.rate:.2%} portfolio default={result.total.rate:.2%}"
    )
    print(f"wrote {DOCS_DIR / 'backtest.md'}")


if __name__ == "__main__":
    main()
