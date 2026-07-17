"""Byte-parity with loan-assistant/src/domain/money.ts.

Vectors mirror `src/test/domain.test.ts` on the TS side; if either side
changes, the shared numbers below must still hold on both.
"""

import pytest

from loan_server.domain.money import ceil_to_100, estimated_range, installment, js_round

ANNUAL_FLAT_RATE = 0.055


def test_js_round_half_toward_positive_infinity() -> None:
    assert js_round(0.5) == 1
    assert js_round(-0.5) == 0
    assert js_round(2.5) == 3
    assert js_round(693.75) == 694
    assert js_round(-1.5) == -1


def test_installment_parity_vectors() -> None:
    assert installment(15000, 24, ANNUAL_FLAT_RATE) == 694
    assert installment(20000, 24, ANNUAL_FLAT_RATE) == 925
    assert installment(20000, 48, ANNUAL_FLAT_RATE) == 508
    assert installment(5000, 12, ANNUAL_FLAT_RATE) == 440


def test_installment_rejects_non_positive_months() -> None:
    with pytest.raises(ValueError):
        installment(10000, 0, ANNUAL_FLAT_RATE)


def test_estimated_range_parity_vectors() -> None:
    assert estimated_range(20000) == (18000, 22000)
    assert estimated_range(15000) == (13500, 16500)
    assert estimated_range(5000) == (4500, 5500)
    assert estimated_range(48250) == (43400, 53100)


def test_ceil_to_100() -> None:
    assert ceil_to_100(2400.0) == 2400
    assert ceil_to_100(2301.0) == 2400
    assert ceil_to_100(13.0) == 100
    assert ceil_to_100(0.0) == 0
