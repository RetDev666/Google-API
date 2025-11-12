from pydantic_settings import BaseSettings
from pydantic import AnyHttpUrl
from typing import List
import os


class Settings(BaseSettings):
    app_name: str = "transport-monitoring"
    api_prefix: str = "/api"
    database_url: str = os.getenv("DATABASE_URL", "postgresql+asyncpg://tms:tms@localhost:5432/tms")
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    cors_origins: List[str] = ["*"]

    model_config = {
        "env_prefix": "",
        "env_file": ".env",
        "env_file_encoding": "utf-8",
    }


settings = Settings()


