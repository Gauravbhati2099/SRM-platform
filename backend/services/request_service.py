from datetime import datetime, timezone
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware

from .models import ServiceRequest, ServiceRequestCreate, StatusUpdate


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


app = FastAPI(title="Tempsens Request Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)

requests: dict[str, ServiceRequest] = {}
event_broker = RequestEventBroker()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "request-service"}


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
def list_requests(request_status: str | None = Query(default=None, alias="status")) -> list[ServiceRequest]:
    values = list(requests.values())
    if request_status:
        values = [request for request in values if request.status == request_status]
    return sorted(values, key=lambda request: request.submittedAt, reverse=True)


@app.get("/api/requests/{request_id}", response_model=ServiceRequest)
def get_request(request_id: str) -> ServiceRequest:
    request = requests.get(request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    return request


@app.post("/api/requests", response_model=ServiceRequest, status_code=status.HTTP_201_CREATED)
async def create_request(payload: ServiceRequestCreate) -> ServiceRequest:
    request = ServiceRequest(
        id=f"TS-{uuid4().hex[:8].upper()}",
        title=payload.title,
        category=payload.category,
        slug=payload.slug,
        status="Submitted",
        submittedAt=datetime.now(timezone.utc),
        details=payload.details,
    )
    requests[request.id] = request
    await event_broker.publish("request.created", request)
    return request


@app.patch("/api/requests/{request_id}", response_model=ServiceRequest)
async def update_request_status(request_id: str, payload: StatusUpdate) -> ServiceRequest:
    request = requests.get(request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Request not found")
    updated_request = request.model_copy(update={"status": payload.status})
    requests[request_id] = updated_request
    await event_broker.publish("request.status_changed", updated_request)
    return updated_request
