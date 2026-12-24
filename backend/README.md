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

For local use, `python start.py` creates the shared `AUTH_TOKEN_SECRET` in `.env` before starting both APIs. If running the two services separately, use the same `AUTH_TOKEN_SECRET` for both.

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

Provision a distinct password for each test identity. The password prompt is hidden and only a scrypt hash is stored:

```powershell
.\.venv\Scripts\python.exe -m scripts.set_test_password TEST-001
```

Repeat with the required test IDs. Do not reuse one password for identities with different roles.

## Deploy both APIs as one service

From the `backend` directory, run `python start.py`. The launcher creates `.venv` if needed, installs `requirements.txt`, copies `.env.example` to `.env` only when `.env` is missing, and starts both APIs in one process on the platform-provided `PORT` (or port `8000` locally). Request routes remain under `/api/requests`; identity routes remain under `/api/identity`.

### Deploy on Render

The repository includes a Render Blueprint at [`../render.yaml`](../render.yaml). In Render, choose **New > Blueprint**, connect this repository, and apply the Blueprint. It creates a free web service with the backend directory as its root, installs dependencies during the build, starts both APIs together, and checks `/health/ready` against MongoDB.

The Blueprint generates `AUTH_TOKEN_SECRET` for signed sessions. Keep `APP_ENVIRONMENT=production` on Render; the local development fallback is disabled on Render even if that setting is changed accidentally. For an existing Render service, ensure `AUTH_TOKEN_SECRET` is present in its Environment settings before deploying these changes.

When prompted, provide:

- `MONGODB_URL`: your MongoDB connection string. Store it as a Render environment secret; do not put it in the frontend.
- `CORS_ORIGINS`: comma-separated exact frontend origins, such as `https://your-site.vercel.app` and your custom domain. Do not include paths or trailing slashes.
- `AUTH_TOKEN_SECRET`: a random value of at least 32 characters if it was not generated from the Blueprint.

After the service deploys, copy its public `https://...onrender.com` URL into both `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_IDENTITY_API_URL` in Vercel, then redeploy the frontend. Set passwords by running the provisioning command from a trusted machine configured for the same MongoDB database. The Render free plan may spin down when idle, so the first request after inactivity can be delayed. Use a paid plan if you need an always-on API.

Login uses username/password credentials for seeded test identities. The API issues short-lived signed bearer sessions, and request routes enforce the signed-in user's existing role permissions. Health endpoints remain public. CORS is not authentication.

The normal application user only needs read/write access. Validator updates are disabled by default because Atlas `readWrite` users cannot run `collMod`. For a one-time schema migration, use a temporary database user with `dbAdmin` privileges, set `MONGODB_UPDATE_VALIDATORS=true`, run either service once, then set it back to `false`.

Initialization creates the `requests`, `users`, `role_events`, `form_catalog`, and `audit_logs` collections with MongoDB document validators and indexes. All application timestamps use `Asia/Kolkata` (IST). Existing records can be normalized with:

```powershell
.\.venv\Scripts\python.exe -m scripts.migrate_dates_to_ist
```

MongoDB stores date instants internally, while the driver reads them in IST and records include `recordedTimezone: "Asia/Kolkata"`. The seed fixture creates `TEST-001` through `TEST-005` with requester, approver, agent, admin, and mixed-role scenarios. Both commands are idempotent and do not create passwords or authentication tokens.

The request service owns request creation, status changes, and authenticated WebSocket events at `/ws/requests`. The identity service validates that an authenticated user has the supplied role and that role grants the requested permission at `POST /api/identity/validate-role`.

MongoDB stores requests in `requests` and identity records in `users`. The role catalog remains service-owned and the identity service checks both assigned roles and role permissions. Before using real employee accounts or requests, replace the seeded test identities with approved production identities and password lifecycle management.
