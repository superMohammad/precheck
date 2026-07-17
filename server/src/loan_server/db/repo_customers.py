"""Customer records: profile, salary history, credit file, fact assembly.

All figures the rule engine consumes come from here (the bank's own records)
plus the in-session document-upload flag — never from LLM output. Reads are
plain SQL; the assembled `ApplicantFacts` is the sole engine input for a
customer.
"""

from loan_server.db.connection import Db
from loan_server.domain.models import ApplicantFacts, InternalModel, SimahGrade


class CustomerProfile(InternalModel):
    id: str
    name_en: str
    name_ar: str
    employer_en: str
    employer_ar: str
    age: int
    monthly_income: float
    monthly_obligations: float
    salary_tenure_months: int
    is_demo: bool
    source_row: int | None


class SalaryEntry(InternalModel):
    month: str
    amount: float


class CreditFile(InternalModel):
    customer_id: str
    simah_grade: SimahGrade
    income_verified_on_file: bool
    open_loans: int
    last_updated: str


class CustomerNotFoundError(Exception):
    """No customer row for the requested id."""


def get_profile(db: Db, customer_id: str) -> CustomerProfile:
    with db.tx() as conn:
        row = conn.execute(
            "SELECT id, name_en, name_ar, employer_en, employer_ar, age, monthly_income,"
            " monthly_obligations, salary_tenure_months, is_demo, source_row"
            " FROM customers WHERE id = ?",
            (customer_id,),
        ).fetchone()
    if row is None:
        raise CustomerNotFoundError(f"no customer with id {customer_id!r}")
    return CustomerProfile(
        id=row["id"],
        name_en=row["name_en"],
        name_ar=row["name_ar"],
        employer_en=row["employer_en"],
        employer_ar=row["employer_ar"],
        age=row["age"],
        monthly_income=row["monthly_income"],
        monthly_obligations=row["monthly_obligations"],
        salary_tenure_months=row["salary_tenure_months"],
        is_demo=bool(row["is_demo"]),
        source_row=row["source_row"],
    )


def get_salary_history(db: Db, customer_id: str) -> list[SalaryEntry]:
    with db.tx() as conn:
        rows = conn.execute(
            "SELECT month, amount FROM salary_history WHERE customer_id = ? ORDER BY month ASC",
            (customer_id,),
        ).fetchall()
    return [SalaryEntry(month=row["month"], amount=row["amount"]) for row in rows]


def get_credit_file(db: Db, customer_id: str) -> CreditFile:
    with db.tx() as conn:
        row = conn.execute(
            "SELECT customer_id, simah_grade, income_verified_on_file, open_loans, last_updated"
            " FROM credit_file WHERE customer_id = ?",
            (customer_id,),
        ).fetchone()
    if row is None:
        raise CustomerNotFoundError(f"no credit file for customer {customer_id!r}")
    return CreditFile(
        customer_id=row["customer_id"],
        simah_grade=row["simah_grade"],
        income_verified_on_file=bool(row["income_verified_on_file"]),
        open_loans=row["open_loans"],
        last_updated=row["last_updated"],
    )


def assemble_facts(db: Db, customer_id: str, uploaded_this_session: bool) -> ApplicantFacts:
    """Everything the engine may know about the customer, from bank records plus
    the session upload flag. This is the only path facts reach the engine."""
    profile = get_profile(db, customer_id)
    credit = get_credit_file(db, customer_id)
    return ApplicantFacts(
        customer_id=profile.id,
        monthly_income=profile.monthly_income,
        monthly_obligations=profile.monthly_obligations,
        salary_tenure_months=profile.salary_tenure_months,
        simah_grade=credit.simah_grade,
        income_verified_on_file=credit.income_verified_on_file,
        uploaded_this_session=uploaded_this_session,
    )
