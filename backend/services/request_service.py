from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
import re
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware

from .auth import AuthConfigurationError, install_auth_middleware, require_permission, verify_access_token
from .database import mongo, mongo_lifespan
from .models import Actor, ApproverAction, AuditEvent, RequestEdit, ServiceRequest, ServiceRequestCreate, StatusUpdate, UserDetails
from .repositories import RequestRepository
from .settings import get_settings
from .time import IST_NAME, now_ist


class RequestEventBroker:
    def __init__(self) -> None:
        self.subscribers: dict[WebSocket, tuple[UserDetails, str]] = {}

    async def subscribe(self, websocket: WebSocket, user: UserDetails, token: str) -> None:
        await websocket.accept(subprotocol="orbitdesk")
        self.subscribers[websocket] = (user, token)

    def unsubscribe(self, websocket: WebSocket) -> None:
        self.subscribers.pop(websocket, None)

    async def publish(self, event: str, request: ServiceRequest) -> None:
        message = {"event": event, "request": request.model_dump(mode="json")}
        disconnected = []
        for subscriber, (user, token) in list(self.subscribers.items()):
            try:
                verify_access_token(token)
            except (AuthConfigurationError, ValueError):
                await subscriber.close(code=4401)
                disconnected.append(subscriber)
                continue
            if "request:read" not in user.permissions and request.requesterEmail != user.email:
                continue
            try:
                await subscriber.send_json(message)
            except Exception:
                disconnected.append(subscriber)
        for subscriber in disconnected:
            self.unsubscribe(subscriber)


@asynccontextmanager
async def service_lifespan(_: FastAPI) -> AsyncIterator[None]:
    async with mongo_lifespan():
        yield


app = FastAPI(title="Tempsens Request Service", version="0.1.0", lifespan=service_lifespan)
install_auth_middleware(app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_origin_regex=get_settings().cors_origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)

event_broker = RequestEventBroker()
request_repository = RequestRepository()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "request-service", "database": get_settings().mongodb_database}


@app.get("/health/ready")
async def readiness() -> dict[str, str]:
    await mongo.require_database().command("ping")
    return {"status": "ready", "service": "request-service", "database": get_settings().mongodb_database}


@app.websocket("/ws/requests")
async def request_events(websocket: WebSocket) -> None:
    origin = websocket.headers.get("origin", "")
    settings = get_settings()
    allowed_origin = origin in settings.allowed_origins or bool(
        origin and re.fullmatch(settings.cors_origin_regex, origin)
    )
    protocols = websocket.scope.get("subprotocols", [])
    token = next((protocol.removeprefix("bearer.") for protocol in protocols if protocol.startswith("bearer.")), "")
    try:
        user = verify_access_token(token)
    except (AuthConfigurationError, ValueError):
        await websocket.close(code=4401)
        return
    if not allowed_origin or not ({"request:read", "request:read_own"} & set(user.permissions)):
        await websocket.close(code=4403)
        return

    await event_broker.subscribe(websocket, user, token)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        event_broker.unsubscribe(websocket)
    except Exception:
        event_broker.unsubscribe(websocket)


@app.get("/api/requests", response_model=list[ServiceRequest])
async def list_requests(
    request: Request,
    request_status: str | None = Query(default=None, alias="status"),
) -> list[ServiceRequest]:
    user = require_permission(request, "request:read", "request:read_own")
    requester_email = None if "request:read" in user.permissions else user.email
    return await request_repository.list(request_status, requester_email)  # type: ignore[arg-type]


@app.get("/api/requests/{request_id}", response_model=ServiceRequest)
async def get_request(request_id: str, http_request: Request) -> ServiceRequest:
    saved_request = await request_repository.get(request_id)
    if saved_request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    user = require_permission(http_request, "request:read", "request:read_own")
    if "request:read" not in user.permissions and saved_request.requesterEmail != user.email:
        raise HTTPException(status_code=403, detail="You are not allowed to view this request.")
    return saved_request


@app.get("/api/requests/{request_id}/audit", response_model=list[AuditEvent])
async def get_request_audit(request_id: str, http_request: Request) -> list[AuditEvent]:
    saved_request = await request_repository.get(request_id)
    if saved_request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    user = require_permission(http_request, "request:read", "request:read_own")
    if "request:read" not in user.permissions and saved_request.requesterEmail != user.email:
        raise HTTPException(status_code=403, detail="You are not allowed to view this request.")
    return [AuditEvent.model_validate(event) for event in await request_repository.list_audits(request_id)]


async def record_action(
    request: ServiceRequest,
    action: str,
    actor: Actor,
    remarks: str,
    changes: dict,
    to_status: str | None = None,
) -> None:
    await request_repository.add_audit({
        "eventId": f"AUDIT-{uuid4().hex[:12].upper()}",
        "requestId": request.id,
        "action": action,
        "actorName": actor.displayName,
        "actorEmail": actor.email,
        "actorRole": actor.role,
        "timestamp": now_ist(),
        "remarks": remarks,
        "changes": changes,
        "fromStatus": request.status,
        "toStatus": to_status or request.status,
        "recordedTimezone": IST_NAME,
    })


@app.post("/api/requests", response_model=ServiceRequest, status_code=status.HTTP_201_CREATED)
async def create_request(payload: ServiceRequestCreate, http_request: Request) -> ServiceRequest:
    user = require_permission(http_request, "request:create")
    new_request = ServiceRequest(
        id=f"TS-{uuid4().hex[:8].upper()}",
        title=payload.title,
        category=payload.category,
        slug=payload.slug,
        status="Submitted",
        submittedAt=now_ist(),
        details=payload.details,
        recordedTimezone=IST_NAME,
        requesterEmail=user.email,
    )
    await request_repository.create(new_request)
    await request_repository.add_audit({"eventId": f"AUDIT-{uuid4().hex[:12].upper()}", "requestId": new_request.id, "action": "request.submitted", "actorName": user.displayName, "actorEmail": user.email, "actorRole": "requester", "timestamp": new_request.submittedAt, "remarks": "Request submitted", "changes": {}, "fromStatus": None, "toStatus": "Submitted", "recordedTimezone": IST_NAME})
    await event_broker.publish("request.created", new_request)
    return new_request


@app.patch("/api/requests/{request_id}", response_model=ServiceRequest)
async def update_request_status(request_id: str, payload: StatusUpdate, http_request: Request) -> ServiceRequest:
    user = require_permission(http_request, "request:update_status")
    if payload.status not in {"In progress", "Completed"}:
        raise HTTPException(status_code=403, detail="Use the approval or rejection action for this status.")
    saved_request = await request_repository.get(request_id)
    if saved_request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    updated_request = await request_repository.update_status(request_id, payload.status)
    if updated_request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    await request_repository.add_audit({
        "eventId": f"AUDIT-{uuid4().hex[:12].upper()}",
        "requestId": request_id,
        "action": "request.status_changed",
        "actorName": user.displayName,
        "actorEmail": user.email,
        "actorRole": "agent" if "agent" in user.roles else "admin",
        "timestamp": now_ist(),
        "remarks": f"Status changed to {payload.status}",
        "changes": {"status": {"from": saved_request.status, "to": payload.status}},
        "fromStatus": saved_request.status,
        "toStatus": payload.status,
        "recordedTimezone": IST_NAME,
    })
    await event_broker.publish("request.status_changed", updated_request)
    return updated_request


@app.post("/api/requests/{request_id}/approve", response_model=ServiceRequest)
async def approve_request(request_id: str, payload: ApproverAction, http_request: Request) -> ServiceRequest:
    user = require_permission(http_request, "request:approve")
    saved_request = await request_repository.get(request_id)
    if saved_request is None: raise HTTPException(404, "Request not found")
    if saved_request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    values = {"status": "Approved", "approvedAt": now_ist(), "approvalRemark": payload.remarks, "assignedAgentId": payload.assignedAgentId, "assignedAgentName": payload.assignedAgentName}
    updated = await request_repository.update(request_id, values)
    actor = Actor(displayName=user.displayName, email=user.email, role="approver")
    await record_action(saved_request, "request.approved", actor, payload.remarks, values, "Approved")
    await event_broker.publish("request.approved", updated)
    return updated


@app.post("/api/requests/{request_id}/reject", response_model=ServiceRequest)
async def reject_request(request_id: str, payload: ApproverAction, http_request: Request) -> ServiceRequest:
    user = require_permission(http_request, "request:reject")
    saved_request = await request_repository.get(request_id)
    if saved_request is None: raise HTTPException(404, "Request not found")
    if saved_request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    values = {"status": "Rejected", "rejectedAt": now_ist(), "approvalRemark": payload.remarks}
    updated = await request_repository.update(request_id, values)
    actor = Actor(displayName=user.displayName, email=user.email, role="approver")
    await record_action(saved_request, "request.rejected", actor, payload.remarks, values, "Rejected")
    await event_broker.publish("request.rejected", updated)
    return updated


@app.patch("/api/requests/{request_id}/details", response_model=ServiceRequest)
async def edit_request_details(request_id: str, payload: RequestEdit, http_request: Request) -> ServiceRequest:
    user = require_permission(http_request, "request:update_status")
    saved_request = await request_repository.get(request_id)
    if saved_request is None: raise HTTPException(404, "Request not found")
    if saved_request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    changed = {key: {"from": saved_request.details.get(key), "to": value} for key, value in payload.details.items() if saved_request.details.get(key) != value}
    if not changed: raise HTTPException(422, "No SAP fields were changed")
    details = {**saved_request.details, **payload.details}
    updated = await request_repository.update(request_id, {"details": details})
    actor = Actor(displayName=user.displayName, email=user.email, role="agent" if "agent" in user.roles else "admin")
    await record_action(saved_request, "request.details_edited", actor, payload.remarks, changed)
    await event_broker.publish("request.details_edited", updated)
    return updated
