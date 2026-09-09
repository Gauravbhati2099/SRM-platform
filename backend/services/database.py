from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from .settings import get_settings


class MongoDatabase:
    def __init__(self) -> None:
        self.client: AsyncMongoClient[dict[str, Any]] | None = None
        self.database: AsyncDatabase[dict[str, Any]] | None = None

    async def connect(self) -> None:
        settings = get_settings()
        self.client = AsyncMongoClient(
            settings.mongodb_url,
            serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
        )
        await self.client.admin.command("ping")
        self.database = self.client[settings.mongodb_database]

    async def close(self) -> None:
        if self.client is not None:
            await self.client.close()
            self.client = None
            self.database = None

    def require_database(self) -> AsyncDatabase[dict[str, Any]]:
        if self.database is None:
            raise RuntimeError("MongoDB is not connected")
        return self.database


mongo = MongoDatabase()


@asynccontextmanager
async def mongo_lifespan() -> AsyncIterator[None]:
    await mongo.connect()
    try:
        yield
    finally:
        await mongo.close()
