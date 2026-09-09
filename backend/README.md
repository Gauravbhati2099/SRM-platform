# Tempsens SRM Desk Backend

FastAPI microservices included in the frontend repository on the `test/current-project` branch.

## Setup with uv

```powershell
cd backend
uv venv .venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
```

If PowerShell blocks activation, run services directly with the environment Python.

## Run services

```powershell
.\.venv\Scripts\python.exe -m uvicorn services.request_service:app --reload --port 8000
.\.venv\Scripts\python.exe -m uvicorn services.identity_service:app --reload --port 8001
```

The request service owns request creation, status changes, and WebSocket events at `/ws/requests`. The identity service validates that a `@tempsens.com` user has the supplied role and that role grants the requested permission at `POST /api/identity/validate-role`.

This branch uses in-memory adapters for now. Replace them with persistent storage and Microsoft Graph/Entra identity data before production use.
