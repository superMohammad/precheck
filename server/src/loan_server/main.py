"""FastAPI application factory.

Lifespan opens the one shared `Db` and loads the rulebook into `app.state`; a
single exception handler maps the domain error types to HTTP status codes so
every router stays free of status plumbing. The customer app (Vite dev server)
is the only allowed CORS origin.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from loan_server.agent.llm import build_model
from loan_server.api import audit, chat, notifications, officer, personas, requests
from loan_server.config import load_settings
from loan_server.db.connection import Db
from loan_server.db.repo_cases import (
    CaseNotFoundError,
    CounterNotFoundError,
    DecisionReasonError,
    RequestNotFoundError,
)
from loan_server.db.repo_chat import SessionNotFoundError
from loan_server.db.repo_customers import CustomerNotFoundError
from loan_server.domain.rulebook import RulebookError, load_rulebook
from loan_server.domain.rules import EngineError
from loan_server.logging_setup import setup_logging
from loan_server.services.assessment import AssessmentIncompleteError
from loan_server.services.submission import SubmissionError

_STATUS_BY_EXCEPTION: list[tuple[type[Exception], int]] = [
    (SessionNotFoundError, 404),
    (CustomerNotFoundError, 404),
    (CaseNotFoundError, 404),
    (RequestNotFoundError, 404),
    (DecisionReasonError, 422),
    (AssessmentIncompleteError, 409),
    (SubmissionError, 409),
    (CounterNotFoundError, 500),
    (RulebookError, 500),
    (EngineError, 500),
]


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = load_settings()
    setup_logging(settings.log_level)
    app.state.db = Db(settings.db_path)
    app.state.rulebook = load_rulebook(settings.rulebook_path)
    app.state.agent_model = build_model(settings)
    app.state.agent_model_name = settings.ollama_model
    try:
        yield
    finally:
        app.state.db.close()


def _register_error_handlers(app: FastAPI) -> None:
    def make_handler(status_code: int):  # type: ignore[no-untyped-def]
        async def handler(_request: Request, exc: Exception) -> JSONResponse:
            return JSONResponse(status_code=status_code, content={"detail": str(exc)})

        return handler

    for exc_type, status_code in _STATUS_BY_EXCEPTION:
        app.add_exception_handler(exc_type, make_handler(status_code))


def create_app() -> FastAPI:
    app = FastAPI(title="Loan Assistant API", lifespan=_lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173"],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    for module in (personas, chat, requests, officer, notifications, audit):
        app.include_router(module.router)
    _register_error_handlers(app)
    return app


app = create_app()
