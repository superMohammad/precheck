"""Calibrate the DTI ceiling and LOW-confidence band from bank_data.csv.

Method (transparent and reproducible):
- Sweep candidate ceilings in 5-percentage-point steps. For each ceiling C, the
  "approved cohort" is every historical row with DTI <= C; its realized default
  rate is the evidence for that ceiling.
- The ceiling is the LARGEST step whose approved-cohort default rate stays at or
  below the bank's target (`TARGET_APPROVED_DEFAULT`). On this dataset that is
  45% (18.46% <= 19%; the next step, 50%, jumps to 19.27%). The app hardcodes
  "45%" in three places, so we ASSERT the derived ceiling is exactly 45.
- The LOW-confidence band is one bucket width (5pp). Justification: the 40–45%
  and 45–50% per-bucket default rates have overlapping Wilson 95% confidence
  intervals, i.e. the data cannot cleanly separate "just under" from "just over"
  the line — so applicants within one bucket of the ceiling are flagged LOW.

Outputs `rulebook.json` (consumed by the engine) and `docs/calibration.md` (the
evidence tables). Policy constants that are not data-derived (tenure, SIMAH,
rate, tenor) are declared here explicitly and pass through unchanged.
"""

import json
import math
from dataclasses import dataclass

from _common import DOCS_DIR, RULEBOOK_PATH, DatasetRow, load_dataset

# --- policy constants (not data-derived; the written rulebook) ---
RULEBOOK_VERSION = "2026.07-r1"
TARGET_APPROVED_DEFAULT = 0.19
MIN_SALARY_TENURE_MONTHS = 6
TENURE_LOW_BAND_MONTHS = 2
MIN_SIMAH = "fair"
IMPROVEMENT_TARGET_OFFSET_PCT = 3
ANNUAL_FLAT_RATE = 0.055
DEFAULT_TENOR_MONTHS = 24
RULES_BY_PRODUCT = {
    "personal": ["dti", "salaryTenure", "simah"],
    "card": ["dti", "salaryTenure", "simah"],
    "car": ["dti", "salaryTenure", "incomeVerified"],
}

# --- calibration search space ---
STEP_PCT = 5
MIN_STEP_PCT = 20
MAX_STEP_PCT = 100
EXPECTED_CEILING_PCT = 45
Z_95 = 1.959963984540054


@dataclass(frozen=True)
class Cohort:
    ceiling_pct: int
    n: int
    defaults: int

    @property
    def rate(self) -> float:
        return self.defaults / self.n if self.n else 0.0


@dataclass(frozen=True)
class Bucket:
    lo_pct: int
    hi_pct: int
    n: int
    defaults: int

    @property
    def rate(self) -> float:
        return self.defaults / self.n if self.n else 0.0


def cumulative_table(rows: list[DatasetRow]) -> list[Cohort]:
    """Approved-cohort default rate for each candidate ceiling (DTI <= C)."""
    table: list[Cohort] = []
    for ceiling in range(MIN_STEP_PCT, MAX_STEP_PCT + 1, STEP_PCT):
        threshold = ceiling / 100
        cohort = [r for r in rows if r.dti <= threshold]
        defaults = sum(1 for r in cohort if r.defaulted)
        table.append(Cohort(ceiling_pct=ceiling, n=len(cohort), defaults=defaults))
    return table


def bucket_table(rows: list[DatasetRow]) -> list[Bucket]:
    """Per-bucket default rate for each [C-5, C) slice."""
    table: list[Bucket] = []
    for hi in range(MIN_STEP_PCT, MAX_STEP_PCT + 1, STEP_PCT):
        lo = hi - STEP_PCT
        slice_rows = [r for r in rows if lo / 100 <= r.dti < hi / 100]
        defaults = sum(1 for r in slice_rows if r.defaulted)
        table.append(Bucket(lo_pct=lo, hi_pct=hi, n=len(slice_rows), defaults=defaults))
    return table


def choose_ceiling(table: list[Cohort]) -> int:
    """Largest ceiling whose approved-cohort default rate <= the target."""
    eligible = [c for c in table if c.rate <= TARGET_APPROVED_DEFAULT]
    if not eligible:
        raise ValueError(
            f"no candidate ceiling meets the {TARGET_APPROVED_DEFAULT:.0%} target; "
            "the target or the dataset is wrong"
        )
    return max(c.ceiling_pct for c in eligible)


def wilson_interval(defaults: int, n: int) -> tuple[float, float]:
    """Wilson score 95% confidence interval for a binomial proportion."""
    if n == 0:
        return (0.0, 0.0)
    p = defaults / n
    z = Z_95
    denom = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denom
    margin = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return (center - margin, center + margin)


def intervals_overlap(a: tuple[float, float], b: tuple[float, float]) -> bool:
    return a[0] <= b[1] and b[0] <= a[1]


def find_bucket(buckets: list[Bucket], lo_pct: int) -> Bucket:
    for bucket in buckets:
        if bucket.lo_pct == lo_pct:
            return bucket
    raise ValueError(f"no bucket starting at {lo_pct}%")


def build_rulebook(ceiling_pct: int, low_band_pct: int) -> dict[str, object]:
    return {
        "version": RULEBOOK_VERSION,
        "dti_ceiling_pct": ceiling_pct,
        "dti_low_band_pct": low_band_pct,
        "min_salary_tenure_months": MIN_SALARY_TENURE_MONTHS,
        "tenure_low_band_months": TENURE_LOW_BAND_MONTHS,
        "min_simah": MIN_SIMAH,
        "improvement_target_offset_pct": IMPROVEMENT_TARGET_OFFSET_PCT,
        "annual_flat_rate": ANNUAL_FLAT_RATE,
        "default_tenor_months": DEFAULT_TENOR_MONTHS,
        "target_approved_default": TARGET_APPROVED_DEFAULT,
        "rules_by_product": RULES_BY_PRODUCT,
    }


def render_report(
    total_rows: int,
    portfolio_defaults: int,
    cohorts: list[Cohort],
    buckets: list[Bucket],
    ceiling_pct: int,
    low_band_pct: int,
    below: Bucket,
    above: Bucket,
    below_ci: tuple[float, float],
    above_ci: tuple[float, float],
) -> str:
    portfolio_rate = portfolio_defaults / total_rows
    lines: list[str] = []
    lines.append("# Calibration report")
    lines.append("")
    lines.append(f"Generated by `scripts/calibrate.py` from `dataset/bank_data.csv` ({total_rows} rows).")
    lines.append("")
    lines.append(
        f"Portfolio default rate: **{portfolio_rate:.2%}** "
        f"({portfolio_defaults}/{total_rows}). Approval target: **{TARGET_APPROVED_DEFAULT:.0%}**."
    )
    lines.append("")
    lines.append("## DTI ceiling (R-03)")
    lines.append("")
    lines.append("Approved cohort = all historical rows with DTI at or below the ceiling.")
    lines.append("")
    lines.append("| Ceiling | Approved n | Defaults | Approved default rate | Meets target |")
    lines.append("|--------:|-----------:|---------:|----------------------:|:------------:|")
    for cohort in cohorts:
        mark = "✅" if cohort.rate <= TARGET_APPROVED_DEFAULT else ""
        lines.append(
            f"| {cohort.ceiling_pct}% | {cohort.n} | {cohort.defaults} | {cohort.rate:.2%} | {mark} |"
        )
    lines.append("")
    lines.append(
        f"**Chosen ceiling: {ceiling_pct}%** — the largest step whose approved-cohort default rate "
        f"stays at or below {TARGET_APPROVED_DEFAULT:.0%}."
    )
    lines.append("")
    lines.append("## LOW-confidence band")
    lines.append("")
    lines.append("Per-bucket default rate with Wilson 95% confidence intervals:")
    lines.append("")
    lines.append("| Bucket | n | Defaults | Rate | 95% CI |")
    lines.append("|:------:|--:|---------:|-----:|:------:|")
    for bucket in buckets:
        ci = wilson_interval(bucket.defaults, bucket.n)
        lines.append(
            f"| {bucket.lo_pct}–{bucket.hi_pct}% | {bucket.n} | {bucket.defaults} | "
            f"{bucket.rate:.2%} | [{ci[0]:.2%}, {ci[1]:.2%}] |"
        )
    lines.append("")
    lines.append(
        f"The bucket just below the ceiling ({below.lo_pct}–{below.hi_pct}%, {below.rate:.2%}, "
        f"CI [{below_ci[0]:.2%}, {below_ci[1]:.2%}]) and the bucket just above "
        f"({above.lo_pct}–{above.hi_pct}%, {above.rate:.2%}, CI [{above_ci[0]:.2%}, {above_ci[1]:.2%}]) "
        "have overlapping confidence intervals: the data cannot separate 'just under' from "
        f"'just over' the line. So the LOW-confidence band is one bucket width, **{low_band_pct}pp** "
        f"below the ceiling — applicants with DTI in {ceiling_pct - low_band_pct}–{ceiling_pct}% pass "
        "but are flagged LOW for close review."
    )
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    rows = load_dataset()
    total_rows = len(rows)
    portfolio_defaults = sum(1 for r in rows if r.defaulted)

    cohorts = cumulative_table(rows)
    buckets = bucket_table(rows)
    ceiling_pct = choose_ceiling(cohorts)
    if ceiling_pct != EXPECTED_CEILING_PCT:
        raise AssertionError(
            f"calibrated ceiling {ceiling_pct}% != expected {EXPECTED_CEILING_PCT}%; the app "
            "hardcodes 45% (en.ts) — investigate the dataset or target before changing the app"
        )

    low_band_pct = STEP_PCT
    below = find_bucket(buckets, ceiling_pct - STEP_PCT)
    above = find_bucket(buckets, ceiling_pct)
    below_ci = wilson_interval(below.defaults, below.n)
    above_ci = wilson_interval(above.defaults, above.n)
    if not intervals_overlap(below_ci, above_ci):
        raise AssertionError(
            "expected overlapping Wilson CIs for the buckets adjacent to the ceiling; "
            "the one-bucket LOW band is no longer justified by the data"
        )

    rulebook = build_rulebook(ceiling_pct, low_band_pct)
    RULEBOOK_PATH.write_text(json.dumps(rulebook, indent=2) + "\n", encoding="utf-8")

    report = render_report(
        total_rows,
        portfolio_defaults,
        cohorts,
        buckets,
        ceiling_pct,
        low_band_pct,
        below,
        above,
        below_ci,
        above_ci,
    )
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    (DOCS_DIR / "calibration.md").write_text(report, encoding="utf-8")

    print(f"ceiling={ceiling_pct} low_band={low_band_pct}")
    print(f"wrote {RULEBOOK_PATH}")
    print(f"wrote {DOCS_DIR / 'calibration.md'}")


if __name__ == "__main__":
    main()
