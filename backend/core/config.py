"""Mantle backend configuration.

All settings are loaded from environment variables (or a local ``.env``
file in development). The pydantic-settings ``BaseSettings`` model also
validates types and gives us a single import path for the rest of the
backend.
"""

from __future__ import annotations

from functools import lru_cache
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Backend runtime configuration."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = Field(default="development", validation_alias="ENVIRONMENT")
    log_level: str = Field(default="INFO", validation_alias="LOG_LEVEL")

    supabase_url: str = Field(default="", validation_alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(default="", validation_alias="SUPABASE_SERVICE_ROLE_KEY")
    supabase_jwt_secret: str = Field(default="", validation_alias="SUPABASE_JWT_SECRET")

    anthropic_api_key: str = Field(default="", validation_alias="ANTHROPIC_API_KEY")
    anthropic_model: str = Field(default="claude-3-5-haiku-latest", validation_alias="ANTHROPIC_MODEL")

    allowed_origins_raw: str = Field(
        default="http://localhost:3000", validation_alias="ALLOWED_ORIGINS"
    )

    rate_limit_per_org: str = Field(default="1000/minute", validation_alias="RATE_LIMIT_PER_ORG")
    rate_limit_per_user: str = Field(default="100/minute", validation_alias="RATE_LIMIT_PER_USER")

    @property
    def allowed_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins_raw.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Cached settings singleton."""

    return Settings()
