"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """LaunchDesk application settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "LaunchDesk"
    app_env: str = "development"
    debug: bool = False
    log_level: str = "INFO"

    host: str = "127.0.0.1"
    port: int = 8000
    base_url: str = "http://127.0.0.1:8000"

    database_url: str = "sqlite:///./launchdesk.db"
    cors_origins: str = "http://127.0.0.1:8000,http://localhost:8000"

    api_auth_token: str = ""
    mcp_auth_token: str = "launchdesk-dev-mcp-token"
    rate_limit_per_minute: int = 120

    @property
    def is_production(self) -> bool:
        """Return True when running in production environment."""
        return self.app_env.strip().lower() == "production"

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
