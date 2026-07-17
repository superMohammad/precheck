"""Money math with byte-parity to `loan-assistant/src/domain/money.ts`.

The TS side uses `Math.round`, which rounds half toward +Infinity; Python's
built-in `round` uses banker's rounding, so `js_round` reimplements the JS
semantics. Any drift here would make the card shown in the app disagree with
the engine, so these functions are pinned by parity tests against the same
vectors as `domain.test.ts`.
"""

import math


def js_round(value: float) -> int:
    """`Math.round` parity: round half toward positive infinity."""
    return math.floor(value + 0.5)


def installment(amount: int, months: int, annual_flat_rate: float) -> int:
    """Flat-rate monthly installment, identical to money.ts `installment`."""
    if months <= 0:
        raise ValueError(f"months must be positive, got {months}")
    total = amount * (1 + annual_flat_rate * (months / 12))
    return js_round(total / months)


def estimated_range(amount: int) -> tuple[int, int]:
    """±10% band rounded to the nearest 100, identical to money.ts `estimatedRange`."""
    low = js_round((amount * 0.9) / 100) * 100
    high = js_round((amount * 1.1) / 100) * 100
    return (low, high)


def ceil_to_100(value: float) -> int:
    """Round up to the next multiple of 100 (used for improvement amounts)."""
    return math.ceil(value / 100) * 100
