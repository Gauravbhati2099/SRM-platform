from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
import hashlib

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from .auth import (
    AuthConfigurationError,
    clear_login_failures,
    create_access_token,
    get_current_user,
    hash_password,
    install_auth_middleware,
    login_is_throttled,
    record_login_failure,
    require_permission,
    verify_password,
)
from .database import mongo, mongo_lifespan
from .models import PasswordLogin, PasswordLoginResult, RoleCheck, RoleCheckResult, RoleName, UserDetails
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
_DUMMY_PASSWORD_HASH = hash_password("invalid-login-timing-placeholder")


@asynccontextmanager
async def service_lifespan(_: FastAPI) -> AsyncIterator[None]:
    async with mongo_lifespan():
        yield

app = FastAPI(title="Tempsens Identity Service", version="0.1.0", lifespan=service_lifespan)
install_auth_middleware(app, {"/api/identity/login"})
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


@app.post("/api/identity/login", response_model=PasswordLoginResult)
async def login(payload: PasswordLogin, request: Request) -> PasswordLoginResult:
    client_host = request.client.host if request.client else "unknown"
    attempt_key = hashlib.sha256(f"{client_host}:{payload.username.lower()}".encode()).hexdigest()
    if login_is_throttled(attempt_key):
        raise HTTPException(status_code=429, detail="Too many sign-in attempts. Try again later.")

    try:
        record = await identity_repository.get_login_record(payload.username)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail="Identity database is unavailable.") from error

    password_hash = (record.get("passwordHash") or _DUMMY_PASSWORD_HASH) if record else _DUMMY_PASSWORD_HASH
    if not verify_password(payload.password, password_hash) or not record or not record.get("passwordHash"):
        record_login_failure(attempt_key)
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    user = UserDetails.model_validate(record)
    try:
        access_token, expires_in = create_access_token(user)
    except AuthConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    clear_login_failures(attempt_key)
    return PasswordLoginResult(accessToken=access_token, expiresIn=expires_in, user=user)


@app.get("/api/identity/me", response_model=UserDetails)
async def current_user(request: Request) -> UserDetails:
    return get_current_user(request)


@app.get("/api/identity/users/{test_id}", response_model=UserDetails)
async def get_user(test_id: str, request: Request) -> UserDetails:
    require_permission(request, "request:approve", "request:update_status")
    user = await identity_repository.get_user(test_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/api/identity/user-by-email", response_model=UserDetails)
async def get_user_by_email(request: Request, email: str = Query(min_length=3, max_length=254)) -> UserDetails:
    principal = get_current_user(request)
    if email.strip().lower() != principal.email:
        raise HTTPException(status_code=403, detail="You are not allowed to view this user.")
    user = await identity_repository.get_user_by_email(email.strip().lower())
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/api/identity/test-users", response_model=list[UserDetails])
async def list_test_users(request: Request) -> list[UserDetails]:
    require_permission(request, "request:approve", "request:update_status")
    return await identity_repository.list_test_users()


@app.post("/api/identity/validate-role", response_model=RoleCheckResult)
async def validate_role(payload: RoleCheck, request: Request) -> RoleCheckResult:
    principal = get_current_user(request)
    if payload.email != principal.email:
        raise HTTPException(status_code=403, detail="You can only validate your own roles.")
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
