"""Demo persona picker: the four named customers that drive the scenarios."""

from fastapi import APIRouter

from loan_server.api.deps import DbDep, LocaleDep
from loan_server.api.schemas import PersonaDTO

router = APIRouter(prefix="/api/personas", tags=["personas"])


@router.get("", response_model=list[PersonaDTO])
def list_personas(db: DbDep, locale: LocaleDep) -> list[PersonaDTO]:
    name_col = "name_ar" if locale == "ar" else "name_en"
    employer_col = "employer_ar" if locale == "ar" else "employer_en"
    with db.tx() as conn:
        rows = conn.execute(
            f"SELECT id, {name_col} AS name, {employer_col} AS employer, monthly_income"
            " FROM customers WHERE is_demo = 1 ORDER BY id ASC"
        ).fetchall()
    return [
        PersonaDTO(
            id=row["id"],
            name=row["name"],
            employer=row["employer"],
            monthly_income=row["monthly_income"],
        )
        for row in rows
    ]
