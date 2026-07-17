"""Runtime configuration from environment variables.

Every value has a development default; production overrides via env
(OLLAMA_BASE_URL, OLLAMA_MODEL, DB_PATH, RULEBOOK_PATH, LOG_LEVEL).
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma4:latest"
    db_path: Path = Path("data/loan.db")
    rulebook_path: Path = Path("rulebook.json")
    log_level: str = "INFO"


def load_settings() -> Settings:
    return Settings()
