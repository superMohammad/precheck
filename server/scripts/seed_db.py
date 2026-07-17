"""Seed the SQLite database: the customer universe + demo personas + history.

Loads every `bank_data.csv` row as a customer (the universe the agent's tools
read from); the four named personas and four historical officer cases come from
`loan_server.demo_seed` (shared with the API tests). Columns the CSV does not
carry — salary tenure, SIMAH grade, income-verified flag — are synthesized with
a deterministic per-row RNG and labeled synthetic in `docs/backtest.md`.

Existing obligations are reconstructed as `dti*income - row_installment` (the
CSV's DTI already includes the row's loan), so the engine can add its own
flat-rate installment back on top and reproduce a consistent debt ratio.
"""

import json
import random
from typing import Any

from _common import DB_PATH, RULEBOOK_PATH, DatasetRow, load_dataset
from loan_server.db.connection import Db
from loan_server.db.repo_cases import set_counter
from loan_server.demo_seed import (
    REQUEST_COUNTER_START,
    SALARY_HISTORY_MONTHS,
    insert_customer_tuples,
    persona_insert_tuples,
    seed_historical_cases,
    seed_rulebook_version,
)

SIMAH_GRADES = ("fair", "good", "excellent")
SIMAH_WEIGHTS = (25, 45, 30)


def dataset_customer_rows(
    rows: list[DatasetRow],
) -> tuple[list[tuple[Any, ...]], list[tuple[Any, ...]], list[tuple[Any, ...]]]:
    """Build (customers, credit_file, salary_history) insert tuples for the CSV."""
    customers: list[tuple[Any, ...]] = []
    credit_files: list[tuple[Any, ...]] = []
    salary_rows: list[tuple[Any, ...]] = []
    for row in rows:
        rng = random.Random(row.idx)
        customer_id = f"CUST·D{row.idx + 1:04d}"
        obligations = max(row.dti * row.monthly_income - row.installment, 0.0)
        tenure = rng.randint(1, 120)
        grade = rng.choices(SIMAH_GRADES, weights=SIMAH_WEIGHTS, k=1)[0]
        verified = rng.random() < 0.7
        open_loans = rng.randint(0, 3)
        customers.append(
            (
                customer_id,
                f"Customer D{row.idx + 1:04d}",
                f"عميل D{row.idx + 1:04d}",
                "Employer (synthetic)",
                "جهة عمل (اصطناعية)",
                row.age,
                row.monthly_income,
                obligations,
                tenure,
                0,
                row.idx,
            )
        )
        credit_files.append((customer_id, grade, int(verified), open_loans, "2026-07-01"))
        for month in SALARY_HISTORY_MONTHS:
            amount = round(row.monthly_income * rng.uniform(0.98, 1.02), 2)
            salary_rows.append((customer_id, month, amount))
    return customers, credit_files, salary_rows


def reset_db_file() -> None:
    for suffix in ("", "-wal", "-shm"):
        candidate = DB_PATH.with_name(DB_PATH.name + suffix)
        if candidate.exists():
            candidate.unlink()


def main() -> None:
    rows = load_dataset()
    config = json.loads(RULEBOOK_PATH.read_text(encoding="utf-8"))
    reset_db_file()
    db = Db(DB_PATH)
    try:
        db.create_schema()

        ds_customers, ds_credit, ds_salary = dataset_customer_rows(rows)
        pe_customers, pe_credit, pe_salary = persona_insert_tuples()
        insert_customer_tuples(
            db, ds_customers + pe_customers, ds_credit + pe_credit, ds_salary + pe_salary
        )

        seed_historical_cases(db)
        set_counter(db, "req", REQUEST_COUNTER_START)
        seed_rulebook_version(db, config)

        with db.tx() as conn:
            n_customers = conn.execute("SELECT COUNT(*) AS c FROM customers").fetchone()["c"]
            n_cases = conn.execute("SELECT COUNT(*) AS c FROM cases").fetchone()["c"]
            n_credit = conn.execute("SELECT COUNT(*) AS c FROM credit_file").fetchone()["c"]
            n_salary = conn.execute("SELECT COUNT(*) AS c FROM salary_history").fetchone()["c"]
    finally:
        db.close()

    print(f"seeded {DB_PATH}")
    print(f"customers={n_customers} credit_file={n_credit} salary_history={n_salary} cases={n_cases}")


if __name__ == "__main__":
    main()
