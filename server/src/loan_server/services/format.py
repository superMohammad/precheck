"""Money and date/time formatting, ported from the app's money.ts.

Amounts always render with Latin digit grouping in both locales (matching the
frontend), so the officer draft and the customer card agree byte-for-byte.
"""

from datetime import datetime

_EN_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def fmt_sar(amount: int) -> str:
    """`SAR 20,000` — Latin grouping, matching money.ts `fmt`."""
    return f"SAR {amount:,}"


def now_time(at: datetime) -> str:
    """`14:30`, matching money.ts `nowTime` (en-GB 24h)."""
    return at.strftime("%H:%M")


def format_request_date(at: datetime) -> str:
    """`16 Jul 2026, 14:30`, matching money.ts `formatRequestDate`."""
    return f"{at.day} {_EN_MONTHS[at.month - 1]} {at.year}, {at.strftime('%H:%M')}"
