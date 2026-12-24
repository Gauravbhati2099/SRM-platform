# OrbitDesk API Services

FastAPI microservices included in the frontend repository on the `test/current-project` branch.

## Setup with uv

```powershell
cd backend
uv venv .venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
Copy-Item .env.example .env
```

If PowerShell blocks activation, run services directly with the environment Python.

## Run services

```powershell
.\.venv\Scripts\python.exe -m uvicorn services.request_service:app --reload --port 8000
.\.venv\Scripts\python.exe -m uvicorn services.identity_service:app --reload --port 8001
```

MongoDB must be running at the `MONGODB_URL` in `.env`. Seed the five test identities explicitly when the database is available:

```powershell
.\.venv\Scripts\python.exe -m scripts.initialize_db
.\.venv\Scripts\python.exe -m scripts.seed_test_users
```

## Deploy both APIs as one service

From the `backend` directory, run `python start.py`. The launcher creates `.venv` if needed, installs `requirements.txt`, copies `.env.example` to `.env` only when `.env` is missing, and starts both APIs in one process on the platform-provided `PORT` (or port `8000` locally). Request routes remain under `/api/requests`; identity routes remain under `/api/identity`.

For deployment, set the backend service start command to `python start.py`. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_IDENTITY_API_URL` in Vercel to the same public HTTPS backend URL. On the backend host, set `APP_ENVIRONMENT=production`, `CORS_ORIGINS` to the exact Vercel production domain and any custom domain, and `MONGODB_URL` as a backend-only secret. CORS does not authenticate callers; protect API routes with verified Entra access tokens and authorization before exposing them publicly.

The normal application user only needs read/write access. Validator updates are disabled by default because Atlas `readWrite` users cannot run `collMod`. For a one-time schema migration, use a temporary database user with `dbAdmin` privileges, set `MONGODB_UPDATE_VALIDATORS=true`, run either service once, then set it back to `false`.

Initialization creates the `requests`, `users`, `role_events`, `form_catalog`, and `audit_logs` collections with MongoDB document validators and indexes. All application timestamps use `Asia/Kolkata` (IST). Existing records can be normalized with:

```powershell
.\.venv\Scripts\python.exe -m scripts.migrate_dates_to_ist
```

MongoDB stores date instants internally, while the driver reads them in IST and records include `recordedTimezone: "Asia/Kolkata"`. The seed fixture creates `TEST-001` through `TEST-005` with requester, approver, agent, admin, and mixed-role scenarios. Both commands are idempotent and do not create passwords or authentication tokens.

The request service owns request creation, status changes, and WebSocket events at `/ws/requests`. The identity service validates that a `@tempsens.com` user has the supplied role and that role grants the requested permission at `POST /api/identity/validate-role`.

MongoDB stores requests in `requests` and identity records in `users`. The role catalog remains service-owned and the identity service checks both assigned roles and role permissions. Replace the test identity fixture with Microsoft Graph/Entra-backed identity data before production use.
