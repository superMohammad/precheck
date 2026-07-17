# Backtest report

Rulebook `2026.07-r1` replayed over all 4446 dataset rows as `personal` requests (amount and tenor from each row; facts read from the seeded DB).

Portfolio default rate: **28.09%** (1249/4446). Engine approval rate (ELIGIBLE): **20.67%**.

## Realized default by verdict cohort

| Cohort | n | Defaults | Default rate |
|:-------|--:|---------:|-------------:|
| ELIGIBLE (all) | 919 | 167 | 18.17% |
| — of which normal confidence | 480 | 84 | 17.50% |
| — of which LOW confidence | 439 | 83 | 18.91% |
| INELIGIBLE | 3527 | 1082 | 30.68% |
| Whole portfolio | 4446 | 1249 | 28.09% |

The ELIGIBLE cohort defaults at **18.17%** versus **28.09%** across the portfolio — the DTI ceiling (R-03, 45%) is doing real work. The LOW-confidence band (40–45% DTI) isolates a thinner-margin slice for officer review.

## Per-rule rejection counts

Number of rows on which each rule failed (a row can fail more than one):

| Rule | Failures |
|:-----|---------:|
| dti | 3487 |
| salaryTenure | 193 |

## Note on synthetic columns

`bank_data.csv` carries DTI, income, loan amount, and tenor — all used verbatim. It does NOT carry salary tenure (R-07), SIMAH grade (R-11), or the income-verified flag (R-02); those are synthesized per row with a deterministic RNG in `seed_db.py`, so R-07/R-11 rejection counts above reflect synthetic inputs, not dataset ground truth. R-03 (DTI) is the rule under genuine test here.
