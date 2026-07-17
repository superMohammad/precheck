"""Shared paths and dataset loader for the data-layer scripts.

`bank_data.csv` is the system's evidence base: calibrate derives thresholds from
its default rates, seed loads every row as the customer universe, backtest
replays the engine over it. All three read it through `load_dataset` so the
parsing lives in one place.
"""

import csv
from dataclasses import dataclass
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVER_DIR.parent
DATASET_CSV = REPO_ROOT / "dataset" / "bank_data.csv"
RULEBOOK_PATH = SERVER_DIR / "rulebook.json"
DOCS_DIR = SERVER_DIR / "docs"
DB_PATH = SERVER_DIR / "data" / "loan.db"


@dataclass(frozen=True)
class DatasetRow:
    """One `bank_data.csv` record, typed. `dti` is a fraction (0.45 == 45%)."""

    idx: int
    defaulted: bool
    age: int
    monthly_income: float
    dti: float
    loan_amount: float
    tenor_months: int
    installment: float
    amount_to_monthly_income: float


def load_dataset() -> list[DatasetRow]:
    if not DATASET_CSV.is_file():
        raise FileNotFoundError(f"dataset not found at {DATASET_CSV}")
    with DATASET_CSV.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        rows: list[DatasetRow] = []
        for record in reader:
            rows.append(
                DatasetRow(
                    idx=int(record[""]),
                    defaulted=record["defaulted"] == "1",
                    age=int(record["age"]),
                    monthly_income=float(record["monthly_income"]),
                    dti=float(record["dti"]),
                    loan_amount=float(record["loan_amount"]),
                    tenor_months=int(float(record["tenor_months"])),
                    installment=float(record["installment"]),
                    amount_to_monthly_income=float(record["amount_to_monthly_income"]),
                )
            )
    if not rows:
        raise ValueError(f"dataset at {DATASET_CSV} contained no rows")
    return rows
