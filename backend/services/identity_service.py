from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .database import mongo, mongo_lifespan
from .models import RoleCheck, RoleCheckResult, RoleName, UserDetails
from .repositories import IdentityRepository
from .settings import get_settings
from .time import IST_NAME, now_ist


ROLE_PERMISSIONS: dict[RoleName, set[str]] = {
    "requester": {"request:create", "request:read_own"},
    "approver": {"request:read", "request:approve", "request:reject"},
    "agent": {"request:read", "request:update_status"},
    "admin": {"request:read", "request:update_status", "request:manage_roles"},
}

identity_repository = IdentityRepository()


@asynccontextmanager
async def service_lifespan(_: FastAPI) -> AsyncIterator[None]:
    async with mongo_lifespan():
        yield

app = FastAPI(title="Tempsens Identity Service", version="0.1.0", lifespan=service_lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_origin_regex=get_settings().cors_origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "identity-service"}


@app.get("/health/ready")
async def readiness() -> dict[str, str]:
    await mongo.require_database().command("ping")
    return {"status": "ready", "service": "identity-service", "database": get_settings().mongodb_database}


@app.get("/api/identity/users/{test_id}", response_model=UserDetails)
async def get_user(test_id: str) -> UserDetails:
    if get_settings().app_environment != "development":
        raise HTTPException(status_code=404, detail="Test identities are not available")
    user = await identity_repository.get_user(test_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/api/identity/user-by-email", response_model=UserDetails)
async def get_user_by_email(email: str = Query(min_length=3, max_length=254)) -> UserDetails:
    user = await identity_repository.get_user_by_email(email.strip().lower())
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/api/identity/test-users", response_model=list[UserDetails])
async def list_test_users() -> list[UserDetails]:
    if get_settings().app_environment != "development":
        raise HTTPException(status_code=404, detail="Test users are not available")
    return await identity_repository.list_test_users()


@app.post("/api/identity/validate-role", response_model=RoleCheckResult)
async def validate_role(payload: RoleCheck) -> RoleCheckResult:
    assigned_roles = await identity_repository.assigned_roles(payload.email)
    role_is_assigned = payload.role in assigned_roles
    permission_is_granted = payload.permission in ROLE_PERMISSIONS[payload.role]
    valid = role_is_assigned and permission_is_granted

    if not role_is_assigned:
        reason = "The supplied role is not assigned to this user."
    elif not permission_is_granted:
        reason = "The assigned role does not grant this permission."
    else:
        reason = "The user role and requested permission are valid."

    await mongo.require_database()["role_events"].insert_one({
        "email": payload.email,
        "role": payload.role,
        "permission": payload.permission,
        "valid": valid,
        "createdAt": now_ist(),
        "timezone": IST_NAME,
    })

    return RoleCheckResult(
        email=payload.email,
        providedRole=payload.role,
        permission=payload.permission,
        valid=valid,
        assignedRoles=sorted(assigned_roles),
        reason=reason,
    )
