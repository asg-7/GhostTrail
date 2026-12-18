from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    allowed_origins: str = Field(default="http://localhost:3000", alias="ALLOWED_ORIGINS")
    allow_vercel_previews: bool = Field(default=False, alias="ALLOW_VERCEL_PREVIEWS")
    site_url: str = Field(default="http://localhost:3000", alias="SITE_URL")
    supabase_url: str = Field(default="", alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(default="", alias="SUPABASE_SERVICE_ROLE_KEY")
    dns_check_enabled: bool = Field(default=True, alias="DNS_CHECK_ENABLED")
    crtsh_pg_enabled: bool = Field(default=False, alias="CRTSH_PG_ENABLED")
    domain_blocklist: str = Field(default="", alias="DOMAIN_BLOCKLIST")
    trust_proxy: bool = Field(default=False, alias="TRUST_PROXY")
    max_nodes: int = Field(default=600, alias="MAX_NODES")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    neg_ttl_s: int = Field(default=120, alias="NEG_TTL_S")
    app_version: str = Field(default="2.1.0", alias="APP_VERSION")

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def blocklist_set(self) -> set[str]:
        return {d.strip().lower() for d in self.domain_blocklist.split(",") if d.strip()}

    @property
    def user_agent(self) -> str:
        base = self.site_url.rstrip("/")
        return f"GhostTrail/2.0 (+{base}/about; passive-osint-demo)"

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_service_role_key.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
