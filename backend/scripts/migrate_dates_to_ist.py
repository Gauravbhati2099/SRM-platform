import asyncio

from services.database import mongo, mongo_lifespan
from services.time import IST_NAME, to_ist


DATE_FIELDS = {
    "requests": ("createdAt", "submittedAt", "startedAt", "completedAt", "dueAt"),
    "audit_logs": ("timestamp",),
    "role_events": ("createdAt",),
}


async def migrate() -> None:
    updated = 0
    async with mongo_lifespan():
        database = mongo.require_database()
        for collection_name, date_fields in DATE_FIELDS.items():
            collection = database[collection_name]
            async for document in collection.find({}):
                changes = {"recordedTimezone": IST_NAME}
                for field in date_fields:
                    if field in document:
                        changes[field] = to_ist(document[field])
                result = await collection.update_one({"_id": document["_id"]}, {"$set": changes})
                updated += result.modified_count
    print(f"Updated {updated} date records to {IST_NAME}")


if __name__ == "__main__":
    asyncio.run(migrate())