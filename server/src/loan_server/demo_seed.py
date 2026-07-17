"""Demo seed data shared by the seed script and the test fixtures.

The four named personas and the four historical officer cases live here (in the
package) so both `scripts/seed_db.py` and the API tests build them the same way.
The dataset universe (bank_data.csv) is added only by the script.
"""

import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from loan_server.db.connection import Db
from loan_server.db.repo_cases import insert_case, set_counter
from loan_server.domain.models import OfficerCase
from loan_server.domain.snapshot import canonical_json

SEED_REF = datetime(2026, 7, 16, 14, 30, tzinfo=UTC)
SALARY_MONTHS = 6
REQUEST_COUNTER_START = 4820


@dataclass(frozen=True)
class Persona:
    id: str
    name_en: str
    name_ar: str
    employer_en: str
    employer_ar: str
    age: int
    monthly_income: float
    monthly_obligations: float
    salary_tenure_months: int
    simah_grade: str
    income_verified_on_file: bool
    open_loans: int


PERSONAS: tuple[Persona, ...] = (
    Persona("CUST·4471", "Nora Al-Harbi", "نورة الحربي", "Saudi Aramco", "أرامكو السعودية", 34, 24000, 5000, 38, "good", False, 1),
    Persona("CUST·4472", "Khalid Al-Zahrani", "خالد الزهراني", "STC", "إس تي سي", 29, 15000, 4600, 7, "fair", True, 2),
    Persona("CUST·4473", "Mona Al-Shammari", "منى الشمري", "SABIC", "سابك", 41, 12000, 5200, 20, "good", True, 2),
    Persona("CUST·4474", "Yousef Al-Dossari", "يوسف الدوسري", "Al Rajhi Bank", "مصرف الراجحي", 26, 18000, 3000, 11, "good", False, 0),
)


def recent_months(count: int, ref: datetime) -> list[str]:
    """The `count` calendar months immediately before `ref`, oldest first."""
    months: list[str] = []
    year, month = ref.year, ref.month
    for _ in range(count):
        month -= 1
        if month == 0:
            month = 12
            year -= 1
        months.append(f"{year:04d}-{month:02d}")
    return list(reversed(months))


SALARY_HISTORY_MONTHS = recent_months(SALARY_MONTHS, SEED_REF)


def persona_insert_tuples() -> tuple[
    list[tuple[Any, ...]], list[tuple[Any, ...]], list[tuple[Any, ...]]
]:
    customers: list[tuple[Any, ...]] = []
    credit_files: list[tuple[Any, ...]] = []
    salary_rows: list[tuple[Any, ...]] = []
    for persona in PERSONAS:
        customers.append(
            (
                persona.id,
                persona.name_en,
                persona.name_ar,
                persona.employer_en,
                persona.employer_ar,
                persona.age,
                persona.monthly_income,
                persona.monthly_obligations,
                persona.salary_tenure_months,
                1,
                None,
            )
        )
        credit_files.append(
            (persona.id, persona.simah_grade, int(persona.income_verified_on_file), persona.open_loans, "2026-07-01")
        )
        for month in SALARY_HISTORY_MONTHS:
            salary_rows.append((persona.id, month, persona.monthly_income))
    return customers, credit_files, salary_rows


def insert_customer_tuples(
    db: Db,
    customers: list[tuple[Any, ...]],
    credit_files: list[tuple[Any, ...]],
    salary_rows: list[tuple[Any, ...]],
) -> None:
    with db.tx() as conn:
        conn.executemany(
            "INSERT INTO customers (id, name_en, name_ar, employer_en, employer_ar, age,"
            " monthly_income, monthly_obligations, salary_tenure_months, is_demo, source_row)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            customers,
        )
        conn.executemany(
            "INSERT INTO credit_file (customer_id, simah_grade, income_verified_on_file, open_loans,"
            " last_updated) VALUES (?, ?, ?, ?, ?)",
            credit_files,
        )
        conn.executemany(
            "INSERT INTO salary_history (customer_id, month, amount) VALUES (?, ?, ?)",
            salary_rows,
        )


# Historical officer cases, ported verbatim from loan-assistant/src/domain/seeds.ts.
# `wait` on the model is for validation only; the DB derives it from the
# back-dated created_at (minutes reproduce the original wait strings).
HISTORICAL_CASES: tuple[tuple[dict[str, Any], int], ...] = (
    (
        {
            "id": "C-4817", "ref": "CUST·8891", "product": "personal", "amount": 15000,
            "ai": "eligible", "conf": "normal", "wait": "2h 10m", "flagged": False,
            "needsDocs": False, "snapshotHash": "0x3B1…9AC",
            "verdict": {
                "status": "eligible", "min": 13500, "max": 16500, "installment": 665, "tenor": 24,
                "confidence": "normal",
                "reasons": [
                    {"rule": "dti", "pass": True, "valuePct": 28, "reqPct": 45},
                    {"rule": "salaryTenure", "pass": True, "valueMonths": 60, "reqMonths": 6},
                    {"rule": "simah", "pass": True, "value": "excellent", "req": "fair"},
                ],
                "improvement": None, "missing": None,
            },
            "transcript": [
                {"role": "agent", "text": {"kind": "verbatim", "text": "Which loan can I check for you?"}},
                {"role": "customer", "text": {"kind": "verbatim", "text": "Personal loan"}},
                {"role": "customer", "text": {"kind": "verbatim", "text": "SAR 15,000 over 24 months"}},
            ],
            "hasDocs": False,
            "brief": {"kind": "verbatim", "text": "Personal loan of SAR 15,000. All rules pass with strong margins; SIMAH excellent. Straightforward approval candidate."},
            "reqId": None, "isCustomer": False, "sent": False, "decisionType": None,
        },
        130,
    ),
    (
        {
            "id": "C-4818", "ref": "CUST·2043", "product": "car", "amount": 60000,
            "ai": "needsInfo", "conf": "normal", "wait": "1h 40m", "flagged": False,
            "needsDocs": True, "snapshotHash": "0xA20…4F1",
            "verdict": {
                "status": "needsInfo", "min": None, "max": None, "installment": None, "tenor": None,
                "confidence": "normal",
                "reasons": [
                    {"rule": "dti", "pass": True, "valuePct": 41, "reqPct": 45},
                    {"rule": "salaryTenure", "pass": True, "valueMonths": 8, "reqMonths": 6},
                    {"rule": "incomeVerified", "pass": None, "onFile": False},
                ],
                "improvement": None, "missing": "salaryCertificate",
            },
            "transcript": [
                {"role": "customer", "text": {"kind": "verbatim", "text": "Car loan, SAR 60,000"}},
                {"role": "agent", "text": {"kind": "verbatim", "text": "I need a salary certificate to verify income."}},
            ],
            "hasDocs": False,
            "brief": {"kind": "verbatim", "text": "Car loan of SAR 60,000. DTI and tenure pass, but income is unverified. Awaiting salary certificate from the customer."},
            "reqId": None, "isCustomer": False, "sent": False, "decisionType": None,
        },
        100,
    ),
    (
        {
            "id": "C-4819", "ref": "CUST·5560", "product": "card", "amount": 8000,
            "ai": "ineligible", "conf": "low", "wait": "55m", "flagged": True,
            "needsDocs": False, "snapshotHash": "0x7C4…21D",
            "verdict": {
                "status": "ineligible", "min": None, "max": None, "installment": None, "tenor": None,
                "confidence": "low",
                "reasons": [
                    {"rule": "dti", "pass": False, "valuePct": 49, "reqPct": 45},
                    {"rule": "salaryTenure", "pass": True, "valueMonths": 16, "reqMonths": 6},
                    {"rule": "simah", "pass": True, "value": "fair", "req": "fair"},
                ],
                "improvement": None, "missing": None,
            },
            "transcript": [
                {"role": "customer", "text": {"kind": "verbatim", "text": "Increase my card limit to SAR 8,000"}},
                {"role": "agent", "text": {"kind": "verbatim", "text": "Your DTI is slightly over the limit."}},
            ],
            "hasDocs": False,
            "brief": {"kind": "verbatim", "text": "Card limit increase to SAR 8,000. Fails R-03 (DTI 49%). Borderline — customer asked for human review. LOW confidence."},
            "reqId": None, "isCustomer": False, "sent": False, "decisionType": None,
        },
        55,
    ),
    (
        {
            "id": "C-4820", "ref": "CUST·7712", "product": "personal", "amount": 25000,
            "ai": "eligible", "conf": "low", "wait": "38m", "flagged": True,
            "needsDocs": False, "snapshotHash": "0x5E8…B03",
            "verdict": {
                "status": "eligible", "min": 22500, "max": 27500, "installment": 1140, "tenor": 24,
                "confidence": "low",
                "reasons": [
                    {"rule": "dti", "pass": True, "valuePct": 43, "reqPct": 45},
                    {"rule": "salaryTenure", "pass": True, "valueMonths": 7, "reqMonths": 6},
                    {"rule": "simah", "pass": True, "value": "fair", "req": "fair"},
                ],
                "improvement": None, "missing": None,
            },
            "transcript": [
                {"role": "customer", "text": {"kind": "verbatim", "text": "Personal loan SAR 25,000"}},
                {"role": "agent", "text": {"kind": "verbatim", "text": "You are close to the DTI limit."}},
            ],
            "hasDocs": False,
            "brief": {"kind": "verbatim", "text": "Personal loan of SAR 25,000. All rules pass but every margin is thin (DTI 43%, tenure 7 mo). LOW confidence — recommend close review."},
            "reqId": None, "isCustomer": False, "sent": False, "decisionType": None,
        },
        38,
    ),
)


def seed_historical_cases(db: Db) -> None:
    for payload, wait_minutes in HISTORICAL_CASES:
        case = OfficerCase.model_validate(payload)
        created_at = (SEED_REF - timedelta(minutes=wait_minutes)).isoformat()
        snapshot_json = canonical_json(
            {
                "note": "seeded historical case (frozen record, no live facts)",
                "verdict": case.verdict.model_dump(by_alias=True),
                "snapshotHash": case.snapshot_hash,
            }
        )
        insert_case(db, case, snapshot_json, created_at)


def seed_rulebook_version(db: Db, config: dict[str, Any]) -> None:
    with db.tx() as conn:
        conn.execute(
            "INSERT INTO rulebook_versions (version, config_json, created_at) VALUES (?, ?, ?)",
            (config["version"], json.dumps(config), SEED_REF.isoformat()),
        )


def seed_demo(db: Db, rulebook_config: dict[str, Any]) -> None:
    """Personas + historical cases + counter + rulebook version (no dataset rows)."""
    customers, credit_files, salary_rows = persona_insert_tuples()
    insert_customer_tuples(db, customers, credit_files, salary_rows)
    seed_historical_cases(db)
    set_counter(db, "req", REQUEST_COUNTER_START)
    seed_rulebook_version(db, rulebook_config)
