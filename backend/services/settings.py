from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_environment: str = "development"
    # Loaded from MONGODB_URL in backend/.env (required; no URI in source code).
    mongodb_url: str
    mongodb_database: str = "tempsens_srm"
    mongodb_server_selection_timeout_ms: int = 2000
    mongodb_update_validators: bool = False
    auth_token_secret: str = ""
    auth_token_ttl_seconds: int = Field(default=3600, ge=300, le=86400)
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    # Lets `next dev` use a fallback local port without breaking API access.
    cors_origin_regex: str = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
