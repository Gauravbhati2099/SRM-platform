from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .models import RoleCheck, RoleCheckResult, RoleName


ROLE_PERMISSIONS: dict[RoleName, set[str]] = {
    "requester": {"request:create", "request:read_own"},
    "approver": {"request:read", "request:approve", "request:reject"},
    "agent": {"request:read", "request:update_status"},
    "admin": {"request:read", "request:update_status", "request:manage_roles"},
}

USER_ROLES: dict[str, set[RoleName]] = {
    "gaurav.singh@tempsens.com": {"admin", "agent"},
    "it-ops@tempsens.com": {"agent", "approver"},
}

app = FastAPI(title="Tempsens Identity Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "identity-service"}


@app.post("/api/identity/validate-role", response_model=RoleCheckResult)
def validate_role(payload: RoleCheck) -> RoleCheckResult:
    assigned_roles = USER_ROLES.get(payload.email, set())
    role_is_assigned = payload.role in assigned_roles
    permission_is_granted = payload.permission in ROLE_PERMISSIONS[payload.role]
    valid = role_is_assigned and permission_is_granted

    if not role_is_assigned:
        reason = "The supplied role is not assigned to this user."
    elif not permission_is_granted:
        reason = "The assigned role does not grant this permission."
    else:
        reason = "The user role and requested permission are valid."

    return RoleCheckResult(
        email=payload.email,
        providedRole=payload.role,
        permission=payload.permission,
        valid=valid,
        assignedRoles=sorted(assigned_roles),
        reason=reason,
    )
