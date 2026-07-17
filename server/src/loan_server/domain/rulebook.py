"""Versioned rulebook configuration.

Thresholds come ONLY from `rulebook.json` (produced by `scripts/calibrate.py`
from the bank_data.csv default rates) — the engine has no hardcoded numbers.
"""

import json
from pathlib import Path

from pydantic import ValidationError

from loan_server.domain.models import InternalModel, Product, SimahGrade


class RulebookError(Exception):
    """The rulebook file is missing or does not match the expected schema."""


class RulebookConfig(InternalModel):
    """The bank's written rulebook, one immutable version.

    - R-03: DTI ceiling (`dti_ceiling_pct`), LOW-confidence band just below it.
    - R-07: minimum salary tenure, LOW-confidence band just above it.
    - R-11: minimum SIMAH grade (grade == minimum is LOW confidence).
    - R-02: income verification; a document uploaded this session satisfies it
      at LOW confidence until an officer verifies.
    """

    version: str
    dti_ceiling_pct: int
    dti_low_band_pct: int
    min_salary_tenure_months: int
    tenure_low_band_months: int
    min_simah: SimahGrade
    improvement_target_offset_pct: int
    annual_flat_rate: float
    default_tenor_months: int
    target_approved_default: float
    rules_by_product: dict[Product, list[str]]


def load_rulebook(path: Path) -> RulebookConfig:
    """Load and validate the rulebook file; raise RulebookError with context."""
    if not path.is_file():
        raise RulebookError(f"rulebook file not found at {path}")
    raw = path.read_text(encoding="utf-8")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RulebookError(f"rulebook at {path} is not valid JSON: {exc}") from exc
    try:
        return RulebookConfig.model_validate(data)
    except ValidationError as exc:
        raise RulebookError(f"rulebook at {path} failed validation: {exc}") from exc
