import asyncio

from services.database import mongo, mongo_lifespan


async def initialize() -> None:
    async with mongo_lifespan():
        database = mongo.require_database()
        collections = await database.list_collection_names()
        print(f"Database '{database.name}' ready")
        print(f"Collections: {', '.join(sorted(collections))}")


if __name__ == "__main__":
    asyncio.run(initialize())