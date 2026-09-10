from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from .settings import get_settings
from .time import IST


class MongoDatabase:
    def __init__(self) -> None:
        self.client: AsyncMongoClient[dict[str, Any]] | None = None
        self.database: AsyncDatabase[dict[str, Any]] | None = None

    async def connect(self) -> None:
        settings = get_settings()
        try:
            self.client = AsyncMongoClient(
                settings.mongodb_url,
                serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
                tz_aware=True,
                tzinfo=IST,
            )
            await self.client.admin.command("ping")
            self.database = self.client[settings.mongodb_database]
        except Exception:
            self.client = None
            self.database = None
            print("MongoDB unavailable; continuing with default test-user fallback.")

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


COLLECTION_VALIDATORS = {
    "requests": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["id", "title", "category", "slug", "status", "submittedAt", "details"],
            "properties": {
                "id": {"bsonType": "string"},
                "title": {"bsonType": "string"},
                "category": {"bsonType": "string"},
                "slug": {"bsonType": "string"},
                "status": {"enum": ["Submitted", "In progress", "Approved", "Completed", "Rejected"]},
                "submittedAt": {"bsonType": "date"},
                "details": {"bsonType": "object"},
            },
        }
    },
    "users": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["testId", "email", "roles", "permissions"],
            "properties": {
                "testId": {"bsonType": "string"},
                "email": {"bsonType": "string"},
                "roles": {"bsonType": "array", "items": {"enum": ["requester", "approver", "agent", "admin"]}},
                "permissions": {"bsonType": "array", "items": {"bsonType": "string"}},
            },
        }
    },
    "role_events": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["email", "role", "permission", "valid", "createdAt"],
            "properties": {
                "email": {"bsonType": "string"},
                "role": {"enum": ["requester", "approver", "agent", "admin"]},
                "permission": {"bsonType": "string"},
                "valid": {"bsonType": "bool"},
                "createdAt": {"bsonType": "date"},
            },
        }
    },
    "form_catalog": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["formId", "slug", "title", "category", "active"],
            "properties": {
                "formId": {"bsonType": "string"},
                "slug": {"bsonType": "string"},
                "title": {"bsonType": "string"},
                "category": {"bsonType": "string"},
                "active": {"bsonType": "bool"},
            },
        }
    },
    "audit_logs": {
        "$jsonSchema": {
            "bsonType": "object",
            "required": ["eventId", "requestId", "action", "actorName", "actorEmail", "actorRole", "timestamp"],
            "properties": {
                "eventId": {"bsonType": "string"},
                "requestId": {"bsonType": "string"},
                "action": {"bsonType": "string"},
                "actorName": {"bsonType": "string"},
                "actorEmail": {"bsonType": "string"},
                "actorRole": {"enum": ["requester", "approver", "agent", "admin"]},
                "timestamp": {"bsonType": "date"},
            },
        }
    },
}


async def initialize_database() -> None:
    if mongo.database is None:
        return

    settings = get_settings()
    database = mongo.require_database()
    existing_collections = set(await database.list_collection_names())
    for collection_name, validator in COLLECTION_VALIDATORS.items():
        if collection_name not in existing_collections:
            await database.create_collection(
                collection_name,
                validator=validator,
                validationLevel="moderate",
            )
        elif settings.mongodb_update_validators:
            await database.command(
                "collMod",
                collection_name,
                validator=validator,
                validationLevel="moderate",
            )

    await database["requests"].create_index("id", unique=True)
    await database["requests"].create_index("status")
    await database["requests"].create_index("submittedAt")
    await database["users"].create_index("email", unique=True)
    await database["users"].create_index("testId", unique=True)
    await database["role_events"].create_index("createdAt")
    await database["form_catalog"].create_index("slug", unique=True)
    await database["audit_logs"].create_index("eventId", unique=True)
    await database["audit_logs"].create_index([("requestId", 1), ("timestamp", 1)])


@asynccontextmanager
async def mongo_lifespan() -> AsyncIterator[None]:
    await mongo.connect()
    try:
        await initialize_database()
        yield
    finally:
        await mongo.close()
