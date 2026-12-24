from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .time import IST_NAME


RequestStatus = Literal["Submitted", "In progress", "Approved", "Completed", "Rejected"]
RoleName = Literal["requester", "approver", "agent", "admin"]


class ServiceRequestCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=50, pattern=r"^[A-Za-z][A-Za-z -]*$")
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    details: dict[str, Any] = Field(default_factory=dict)

    @field_validator("title", "category", "slug")
    @classmethod
    def strip_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("details")
    @classmethod
    def limit_details(cls, value: dict[str, Any]) -> dict[str, Any]:
        if len(value) > 100:
            raise ValueError("details cannot contain more than 100 fields")
        return value


class ServiceRequest(BaseModel):
    id: str
    title: str
    category: str
    slug: str
    status: RequestStatus
    submittedAt: datetime
    details: dict[str, Any]
    recordedTimezone: str = IST_NAME
    requesterEmail: str | None = None
    assignedAgentId: str | None = None
    assignedAgentName: str | None = None
    approvalRemark: str | None = None
    approvedAt: datetime | None = None
    rejectedAt: datetime | None = None


class Actor(BaseModel):
    displayName: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    role: RoleName


class ApproverAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    actor: Actor
    remarks: str = Field(min_length=2, max_length=2000)
    assignedAgentId: str | None = Field(default=None, max_length=80)
    assignedAgentName: str | None = Field(default=None, max_length=120)


class RequestEdit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    actor: Actor
    remarks: str = Field(min_length=2, max_length=2000)
    details: dict[str, Any] = Field(default_factory=dict)


class AuditEvent(BaseModel):
    eventId: str
    requestId: str
    action: str
    actorName: str = "System"
    actorEmail: str = ""
    actorRole: RoleName = "requester"
    timestamp: datetime
    remarks: str | None = None
    changes: dict[str, Any] = Field(default_factory=dict)
    fromStatus: str | None = None
    toStatus: str | None = None
    recordedTimezone: str = IST_NAME


class StatusUpdate(BaseModel):
    status: RequestStatus


class RoleCheck(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3, max_length=254)
    role: RoleName
    permission: str = Field(min_length=1, max_length=80, pattern=r"^[a-z][a-z_:.-]*$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not value.endswith("@tempsens.com"):
            raise ValueError("only @tempsens.com accounts are allowed")
        return value


class RoleCheckResult(BaseModel):
    email: str
    providedRole: RoleName
    permission: str
    valid: bool
    assignedRoles: list[RoleName]
    reason: str


class UserDetails(BaseModel):
    testId: str
    email: str
    displayName: str
    department: str
    roles: list[RoleName]
    permissions: list[str]


class PasswordLogin(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip()


class PasswordLoginResult(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    expiresIn: int
    user: UserDetails
