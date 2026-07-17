"""Request dependencies: persona auth and shared app resources.

There is no real login in this demo; identity is carried by headers —
`X-Persona-Id` for the customer, `X-Officer-Id` for the officer, `X-Locale` for
the render language. Unknown personas are rejected so the agent can never be
pointed at a customer id that has no records.
"""

from typing import Annotated
from urllib.parse import unquote

from fastapi import Depends, Header, HTTPException, Request

from loan_server.agent.llm import ChatModel
from loan_server.db.connection import Db
from loan_server.domain.models import Locale
from loan_server.domain.rulebook import RulebookConfig


def get_db(request: Request) -> Db:
    db: Db = request.app.state.db
    return db


def get_rulebook(request: Request) -> RulebookConfig:
    cfg: RulebookConfig = request.app.state.rulebook
    return cfg


def get_model(request: Request) -> ChatModel:
    model: ChatModel = request.app.state.agent_model
    return model


def get_model_name(request: Request) -> str:
    name: str = request.app.state.agent_model_name
    return name


def get_locale(x_locale: Annotated[str | None, Header()] = None) -> Locale:
    if x_locale is None:
        return "en"
    if x_locale not in ("en", "ar"):
        raise HTTPException(status_code=400, detail=f"unsupported locale {x_locale!r}")
    return "ar" if x_locale == "ar" else "en"


def get_customer_id(
    db: Annotated[Db, Depends(get_db)],
    x_persona_id: Annotated[str | None, Header()] = None,
) -> str:
    # Persona ids contain '·' (U+00B7); the client percent-encodes them for the
    # ASCII-only header, so decode before matching the stored id.
    if not x_persona_id:
        raise HTTPException(status_code=401, detail="X-Persona-Id header required")
    persona_id = unquote(x_persona_id)
    with db.tx() as conn:
        row = conn.execute(
            "SELECT 1 FROM customers WHERE id = ? AND is_demo = 1", (persona_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"unknown persona {persona_id!r}")
    return persona_id


def get_officer_id(x_officer_id: Annotated[str | None, Header()] = None) -> str:
    if not x_officer_id:
        raise HTTPException(status_code=401, detail="X-Officer-Id header required")
    return unquote(x_officer_id)


CustomerId = Annotated[str, Depends(get_customer_id)]
OfficerId = Annotated[str, Depends(get_officer_id)]
LocaleDep = Annotated[Locale, Depends(get_locale)]
DbDep = Annotated[Db, Depends(get_db)]
RulebookDep = Annotated[RulebookConfig, Depends(get_rulebook)]
ModelDep = Annotated[ChatModel, Depends(get_model)]
ModelNameDep = Annotated[str, Depends(get_model_name)]
