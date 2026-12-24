from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware

from .database import mongo, mongo_lifespan
from .models import ApproverAction, AuditEvent, RequestEdit, ServiceRequest, ServiceRequestCreate, StatusUpdate
from .repositories import RequestRepository
from .settings import get_settings
from .time import IST_NAME, now_ist


class RequestEventBroker:
    def __init__(self) -> None:
        self.subscribers: set[WebSocket] = set()

    async def subscribe(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.subscribers.add(websocket)

    def unsubscribe(self, websocket: WebSocket) -> None:
        self.subscribers.discard(websocket)

    async def publish(self, event: str, request: ServiceRequest) -> None:
        message = {"event": event, "request": request.model_dump(mode="json")}
        disconnected = []
        for subscriber in self.subscribers:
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
    await event_broker.subscribe(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        event_broker.unsubscribe(websocket)
    except Exception:
        event_broker.unsubscribe(websocket)


@app.get("/api/requests", response_model=list[ServiceRequest])
async def list_requests(request_status: str | None = Query(default=None, alias="status")) -> list[ServiceRequest]:
    return await request_repository.list(request_status)  # type: ignore[arg-type]


@app.get("/api/requests/{request_id}", response_model=ServiceRequest)
async def get_request(request_id: str) -> ServiceRequest:
    request = await request_repository.get(request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    return request


@app.get("/api/requests/{request_id}/audit", response_model=list[AuditEvent])
async def get_request_audit(request_id: str) -> list[AuditEvent]:
    if await request_repository.get(request_id) is None:
        raise HTTPException(status_code=404, detail="Request not found")
    return [AuditEvent.model_validate(event) for event in await request_repository.list_audits(request_id)]


async def record_action(request: ServiceRequest, action: str, payload: ApproverAction | RequestEdit, changes: dict, to_status: str | None = None) -> None:
    await request_repository.add_audit({
        "eventId": f"AUDIT-{uuid4().hex[:12].upper()}", "requestId": request.id, "action": action,
        "actorName": payload.actor.displayName, "actorEmail": payload.actor.email, "actorRole": payload.actor.role,
        "timestamp": now_ist(), "remarks": payload.remarks, "changes": changes,
        "fromStatus": request.status, "toStatus": to_status or request.status, "recordedTimezone": IST_NAME,
    })


@app.post("/api/requests", response_model=ServiceRequest, status_code=status.HTTP_201_CREATED)
async def create_request(payload: ServiceRequestCreate) -> ServiceRequest:
    request = ServiceRequest(
        id=f"TS-{uuid4().hex[:8].upper()}",
        title=payload.title,
        category=payload.category,
        slug=payload.slug,
        status="Submitted",
        submittedAt=now_ist(),
        details=payload.details,
        recordedTimezone=IST_NAME,
    )
    await request_repository.create(request)
    await request_repository.add_audit({"eventId": f"AUDIT-{uuid4().hex[:12].upper()}", "requestId": request.id, "action": "request.submitted", "actorName": "Requester", "actorEmail": "", "actorRole": "requester", "timestamp": request.submittedAt, "remarks": "Request submitted", "changes": {}, "fromStatus": None, "toStatus": "Submitted", "recordedTimezone": IST_NAME})
    await event_broker.publish("request.created", request)
    return request


@app.patch("/api/requests/{request_id}", response_model=ServiceRequest)
async def update_request_status(request_id: str, payload: StatusUpdate) -> ServiceRequest:
    request = await request_repository.get(request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    updated_request = await request_repository.update_status(request_id, payload.status)
    if updated_request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    await request_repository.add_audit({
        "eventId": f"AUDIT-{uuid4().hex[:12].upper()}",
        "requestId": request_id,
        "action": "request.status_changed",
        "actorName": "System",
        "actorEmail": "",
        "actorRole": "admin",
        "timestamp": now_ist(),
        "remarks": f"Status changed to {payload.status}",
        "changes": {"status": {"from": request.status, "to": payload.status}},
        "fromStatus": request.status,
        "toStatus": payload.status,
        "recordedTimezone": IST_NAME,
    })
    await event_broker.publish("request.status_changed", updated_request)
    return updated_request


@app.post("/api/requests/{request_id}/approve", response_model=ServiceRequest)
async def approve_request(request_id: str, payload: ApproverAction) -> ServiceRequest:
    request = await request_repository.get(request_id)
    if request is None: raise HTTPException(404, "Request not found")
    if request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    values = {"status": "Approved", "approvedAt": now_ist(), "approvalRemark": payload.remarks, "assignedAgentId": payload.assignedAgentId, "assignedAgentName": payload.assignedAgentName}
    updated = await request_repository.update(request_id, values)
    await record_action(request, "request.approved", payload, values, "Approved")
    await event_broker.publish("request.approved", updated)
    return updated


@app.post("/api/requests/{request_id}/reject", response_model=ServiceRequest)
async def reject_request(request_id: str, payload: ApproverAction) -> ServiceRequest:
    request = await request_repository.get(request_id)
    if request is None: raise HTTPException(404, "Request not found")
    if request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    values = {"status": "Rejected", "rejectedAt": now_ist(), "approvalRemark": payload.remarks}
    updated = await request_repository.update(request_id, values)
    await record_action(request, "request.rejected", payload, values, "Rejected")
    await event_broker.publish("request.rejected", updated)
    return updated


@app.patch("/api/requests/{request_id}/details", response_model=ServiceRequest)
async def edit_request_details(request_id: str, payload: RequestEdit) -> ServiceRequest:
    request = await request_repository.get(request_id)
    if request is None: raise HTTPException(404, "Request not found")
    if request.status in {"Approved", "Rejected", "Completed"}: raise HTTPException(409, "A finalised request cannot be changed")
    changed = {key: {"from": request.details.get(key), "to": value} for key, value in payload.details.items() if request.details.get(key) != value}
    if not changed: raise HTTPException(422, "No SAP fields were changed")
    details = {**request.details, **payload.details}
    updated = await request_repository.update(request_id, {"details": details})
    await record_action(request, "request.details_edited", payload, changed)
    await event_broker.publish("request.details_edited", updated)
    return updated
