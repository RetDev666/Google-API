# Run without Docker (Windows)

## 1) Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15 with PostGIS extension
- Redis 7+
- Mosquitto MQTT broker

Notes:
- PostgreSQL + PostGIS: use EDB installer and select PostGIS, or install PostGIS via StackBuilder.
- Redis: install via `winget install Memurai.MemuraiCommunity` (Redis-compatible Windows build) or use WSL Ubuntu `sudo apt install redis-server`.
- Mosquitto: `winget install EclipseFoundation.Mosquitto`.

## 2) Database setup
Create DB `tms` and user `tms`:

```sql
-- psql (adjust superuser as needed)
CREATE USER tms WITH PASSWORD 'tms';
CREATE DATABASE tms OWNER tms;
\c tms
CREATE EXTENSION IF NOT EXISTS postgis;
```

Apply schema from repo (run each under DB `tms`):

```bash
# PowerShell from repo root
psql -U tms -d tms -f infra/db/init/001_enable_postgis.sql
psql -U tms -d tms -f infra/db/init/010_schema.sql
psql -U tms -d tms -f infra/db/init/015_geofences.sql
psql -U tms -d tms -f infra/db/init/020_events.sql
```

## 3) Start Redis and Mosquitto
- Redis: start the installed service (Memurai or Redis for Windows) or `redis-server` if WSL.
- Mosquitto: run the Windows service; default ports 1883 and 9001.

## 4) Backend (FastAPI)
From repo root:

```powershell
# One-time venv setup
scripts\windows\create_venv_backend.ps1

# Run backend (sets env vars then starts Uvicorn)
scripts\windows\run_backend.ps1
```

Environment used by backend:
- DATABASE_URL=postgresql+asyncpg://tms:tms@localhost:5432/tms
- REDIS_URL=redis://localhost:6379/0
- JWT_SECRET=dev-secret, JWT_ALG=HS256
- ADMIN_USER=admin, ADMIN_PASS=admin

API:
- Health: http://localhost:8080/health
- Swagger: http://localhost:8080/api/docs
- WS: ws://localhost:8080/ws

## 5) Processing worker
In a new PowerShell window:

```powershell
scripts\windows\run_processing.ps1
```

## 6) Frontend (Vite)
In a new PowerShell window:

```powershell
# First run installs deps automatically
scripts\windows\run_frontend.ps1
```

Open http://localhost:3000 and paste your JWT token into the header field.

## 7) Quick test
- Get JWT: POST /api/auth/token (form fields: username, password)
- Create a device with JWT: POST /api/devices → note `api_key`
- Send a sample position with device API key:

```powershell
curl -Method Post "http://localhost:8080/api/ingest/http" `
  -Headers @{"Content-Type"="application/json"; "X-Api-Key"="<DEVICE_API_KEY>"} `
  -Body '{
    "device_id":"ABC123",
    "timestamp":"2025-11-04T08:12:34Z",
    "lat":50.4501,
    "lon":30.5234,
    "speed":45.6,
    "heading":120,
    "sat":8,
    "extras":{"battery":3.7}
  }'
```

You should see the marker move on the map within a couple of seconds and events appear in the feed when applicable.

## 8) Troubleshooting
- Ensure PostGIS is enabled and schema applied.
- Verify Redis and Mosquitto services are running.
- Backend console should show startup logs; fix missing packages with `pip install -r backend/requirements.txt`.
- Frontend uses `VITE_GMAPS_API_KEY` if set in the shell before starting `run_frontend.ps1`.

