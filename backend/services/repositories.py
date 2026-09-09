from datetime import datetime
from typing import Any

from .database import mongo
from .models import RequestStatus, RoleName, ServiceRequest


class RequestRepository:
    @property
    def collection(self):
        return mongo.require_database()["requests"]

    async def list(self, request_status: RequestStatus | None = None) -> list[ServiceRequest]:
        query = {"status": request_status} if request_status else {}
        documents = await self.collection.find(query).sort("submittedAt", -1).to_list(length=1000)
        return [ServiceRequest.model_validate(document) for document in documents]

    async def get(self, request_id: str) -> ServiceRequest | None:
        document = await self.collection.find_one({"id": request_id}, {"_id": 0})
        return ServiceRequest.model_validate(document) if document else None

    async def create(self, request: ServiceRequest) -> ServiceRequest:
        await self.collection.insert_one(request.model_dump())
        return request

    async def update_status(self, request_id: str, request_status: RequestStatus) -> ServiceRequest | None:
        await self.collection.update_one({"id": request_id}, {"$set": {"status": request_status}})
        return await self.get(request_id)


class IdentityRepository:
    @property
    def collection(self):
        return mongo.require_database()["users"]

    async def assigned_roles(self, email: str) -> set[RoleName]:
        document = await self.collection.find_one({"email": email}, {"roles": 1, "_id": 0})
        return set(document.get("roles", [])) if document else set()


async def ensure_indexes() -> None:
    database = mongo.require_database()
    await database["requests"].create_index("id", unique=True)
    await database["requests"].create_index("status")
    await database["users"].create_index("email", unique=True)
