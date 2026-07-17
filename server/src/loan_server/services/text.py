"""Server-side natural-language text (the server's i18n layer).

Domain code carries no strings; this module is the ONLY place server-authored
prose lives — officer decision drafts and the account-ref suffix — kept EN/AR in
parity with the app's `en.ts`/`ar.ts` `drafts.*`. Chat/brief text still travels
to the UI as structured `LocalizedText` descriptors; only officer drafts (frozen
verbatim onto the decision) and the copilot answers are rendered server-side.
"""

from typing import Final

from loan_server.domain.models import DecisionType, Locale, Product
from loan_server.services.format import fmt_sar

OFFICER_NAME: Final[str] = "L. Nassar"

_PRODUCT_LABEL: Final[dict[Locale, dict[Product, str]]] = {
    "en": {"personal": "Personal loan", "car": "Car loan", "card": "Card limit increase"},
    "ar": {"personal": "قرض شخصي", "car": "قرض سيارة", "card": "زيادة حد البطاقة"},
}


def product_label(product: Product, locale: Locale) -> str:
    return _PRODUCT_LABEL[locale][product]


def product_lower(product: Product, locale: Locale) -> str:
    """The product name as it appears mid-sentence in a draft."""
    label = product_label(product, locale)
    return label.lower() if locale == "en" else label


def tenor_suffix(months: int, locale: Locale) -> str:
    if months <= 0:
        return ""
    return f" over {months} months" if locale == "en" else f" على مدى {months} شهرًا"


def cust_you_suffix(account_ref: str, locale: Locale) -> str:
    return f"{account_ref} (you)" if locale == "en" else f"{account_ref} (أنت)"


def draft_body(
    decision_type: DecisionType,
    product: Product,
    amount: int,
    tenor: int,
    reason: str,
    locale: Locale,
) -> str:
    """The drafted customer notification for a staged decision (EN/AR parity
    with `drafts.approve/decline/docs`). `reason` is the officer's own words."""
    lower = product_lower(product, locale)
    if decision_type == "approve":
        amount_formatted = fmt_sar(amount)
        suffix = tenor_suffix(tenor, locale)
        if locale == "en":
            return (
                f"Dear customer, good news — your {lower} request has been approved for "
                f"{amount_formatted}{suffix}. {reason} Please continue to the contract step to finalise."
            )
        return (
            f"عزيزي العميل، خبر سار — تمت الموافقة على طلب {lower} بمبلغ {amount_formatted}{suffix}. "
            f"{reason} يُرجى المتابعة إلى خطوة العقد للإتمام."
        )
    if decision_type == "decline":
        if locale == "en":
            return (
                f"Dear customer, after review we are unable to approve your {lower} request at this "
                f"time. {reason} You are welcome to reapply once your circumstances change."
            )
        return (
            f"عزيزي العميل، بعد المراجعة، لا يمكننا الموافقة على طلب {lower} في الوقت الحالي. "
            f"{reason} نرحب بإعادة التقديم عند تغيّر ظروفك."
        )
    if locale == "en":
        return (
            f"Dear customer, to continue reviewing your {lower} request we need an additional "
            f"document. {reason} Please upload it from the chat and we'll pick the review straight "
            "back up."
        )
    return (
        f"عزيزي العميل، لمتابعة مراجعة طلب {lower} نحتاج مستندًا إضافيًا. {reason} "
        "يُرجى رفعه من المحادثة وسنستكمل المراجعة فورًا."
    )
