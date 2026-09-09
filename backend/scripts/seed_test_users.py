import asyncio

from services.database import mongo, mongo_lifespan


TEST_USERS = [
    {"testId": "TEST-001", "email": "requester.test@tempsens.com", "roles": ["requester"], "permissions": ["request:create", "request:read_own"]},
    {"testId": "TEST-002", "email": "approver.test@tempsens.com", "roles": ["approver"], "permissions": ["request:read", "request:approve", "request:reject"]},
    {"testId": "TEST-003", "email": "agent.test@tempsens.com", "roles": ["agent"], "permissions": ["request:read", "request:update_status"]},
    {"testId": "TEST-004", "email": "admin.test@tempsens.com", "roles": ["admin"], "permissions": ["request:read", "request:update_status", "request:manage_roles"]},
    {"testId": "TEST-005", "email": "mixed.test@tempsens.com", "roles": ["requester", "approver"], "permissions": ["request:create", "request:read_own", "request:read", "request:approve", "request:reject"]},
]


async def seed() -> None:
    async with mongo_lifespan():
        users = mongo.require_database()["users"]
        for user in TEST_USERS:
            await users.update_one({"testId": user["testId"]}, {"$set": user}, upsert=True)
        print(f"Seeded {len(TEST_USERS)} test users")


if __name__ == "__main__":
    asyncio.run(seed())