from __future__ import annotations

from datetime import datetime
from typing import Any

from .database import mongo
from .models import RequestStatus, RoleName, ServiceRequest, UserDetails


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

    async def update(self, request_id: str, values: dict[str, Any]) -> ServiceRequest | None:
        await self.collection.update_one({"id": request_id}, {"$set": values})
        return await self.get(request_id)

    @property
    def audits(self):
        return mongo.require_database()["audit_logs"]

    async def add_audit(self, event: dict[str, Any]) -> None:
        await self.audits.insert_one(event)

    async def list_audits(self, request_id: str) -> list[dict[str, Any]]:
        return await self.audits.find({"requestId": request_id}, {"_id": 0}).sort("timestamp", 1).to_list(length=500)


class IdentityRepository:
    @property
    def collection(self):
        return mongo.require_database()["users"]

    async def assigned_roles(self, email: str) -> set[RoleName]:
        document = await self.collection.find_one({"email": email}, {"roles": 1, "_id": 0})
        return set(document.get("roles", [])) if document else set()

    async def get_user(self, test_id: str) -> UserDetails | None:
        document = await self.collection.find_one({"testId": test_id}, {"_id": 0})
        return UserDetails.model_validate(document) if document else None

    async def get_user_by_email(self, email: str) -> UserDetails | None:
        document = await self.collection.find_one({"email": email}, {"_id": 0})
        return UserDetails.model_validate(document) if document else None

    async def list_test_users(self) -> list[UserDetails]:
        documents = await self.collection.find({"seeded": True}, {"_id": 0}).sort("testId", 1).to_list(length=20)
        return [UserDetails.model_validate(document) for document in documents]
