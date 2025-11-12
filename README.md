# Transport Monitoring System — MVP

Monorepo scaffold implementing the MVP described: FastAPI backend with HTTP ingestion and WebSocket streaming via Redis pub/sub, React frontend showing live messages, Docker Compose infrastructure with PostGIS, Redis, Mosquitto, and Nginx.

## Run locally (Docker Compose)

```bash
docker compose -f infra/docker-compose.yml up -d --build
```

- API docs: `http://localhost:8080/api/docs`
- Health: `http://localhost:8080/health`
- Frontend: `http://localhost:3000`

### Send a sample ingestion payload

```bash
curl -X POST http://localhost:8080/api/ingest/http \
  -H 'Content-Type: application/json' \
  -H 'X-Api-Key: <DEVICE_API_KEY>' \
  -d '{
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

Open the frontend page and observe the WebSocket feed updating within seconds.

### Auth

- User JWT (for API):
  - Obtain token: `POST /api/auth/token` (form fields `username`, `password`).
  - Default creds: `ADMIN_USER=admin`, `ADMIN_PASS=admin` (override via env for backend).
  - Use as header: `Authorization: Bearer <token>` for protected endpoints (e.g., `/api/devices`).

- Device API key (for ingestion):
  - Created automatically when you `POST /api/devices` (requires JWT).
  - Use header `X-Api-Key: <DEVICE_API_KEY>` in ingestion requests.

### History endpoint

Fetch positions for a device between two timestamps:

```bash
curl -H "Authorization: Bearer <token>" \
  "http://localhost:8080/api/history/devices/1?from=2025-11-04T00:00:00Z&to=2025-11-04T23:59:59Z&limit=1000"
```

### Geofences

- Create geofence (WKT polygon):

```bash
curl -X POST http://localhost:8080/api/geofences \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{
    "name":"Depot",
    "owner_id":1,
    "wkt":"SRID=4326;POLYGON((30.523 50.45, 30.533 50.45, 30.533 50.455, 30.523 50.455, 30.523 50.45))"
  }'
```

- On position updates, processing generates `geofence_enter`/`geofence_exit` events into DB `events` and WS feed.

### Google Maps API key

Карти Google Maps вимагають API ключ для роботи. Без API ключа карта не завантажиться.

#### Як отримати API ключ:

1. Перейдіть на [Google Cloud Console](https://console.cloud.google.com/)
2. Створіть новий проект або оберіть існуючий
3. Увімкніть "Maps JavaScript API":
   - Перейдіть в "APIs & Services" → "Library"
   - Знайдіть "Maps JavaScript API"
   - Натисніть "Enable"
4. Створіть API ключ:
   - Перейдіть в "APIs & Services" → "Credentials"
   - Натисніть "Create Credentials" → "API Key"
   - Скопіюйте створений ключ
5. (Рекомендовано) Обмежте API ключ:
   - Натисніть на створений API ключ для редагування
   - В "API restrictions" оберіть "Restrict key"
   - Виберіть "Maps JavaScript API"
   - В "Application restrictions" оберіть "HTTP referrers (web sites)"
   - Додайте ваші домени (наприклад: `localhost:3000/*`, `yourdomain.com/*`)

#### Налаштування для локальної розробки (без Docker):

**Варіант 1: Через .env файл (рекомендовано)**

Створіть файл `frontend/.env`:
```env
VITE_GMAPS_API_KEY=ваш_api_ключ_тут
```

**Варіант 2: Через змінну середовища (Windows PowerShell)**
```powershell
$env:VITE_GMAPS_API_KEY = "ваш_api_ключ_тут"
```

**Варіант 3: Через змінну середовища (Windows CMD)**
```cmd
set VITE_GMAPS_API_KEY=ваш_api_ключ_тут
```

Після встановлення API ключа перезапустіть сервер розробки frontend.

#### Налаштування для Docker:

```bash
# Windows PowerShell
setx VITE_GMAPS_API_KEY "YOUR_KEY"

# Linux/Mac
export VITE_GMAPS_API_KEY="YOUR_KEY"

# Або створіть frontend/.env файл
docker compose -f infra/docker-compose.yml up -d --build
```

**Примітка:** Після зміни змінної середовища через `setx` потрібно перезапустити PowerShell/термінал.

## Run without Docker (Windows)

See `docs/NON_DOCKER.md` for a step-by-step guide and helper scripts in `scripts/windows/`.

## Structure

- `backend/` FastAPI app and services
- `frontend/` React + Vite app
- `infra/` Docker Compose, Nginx, DB init scripts
- `docs/` Additional documentation

## Next steps

- Implement auth (JWT), roles, API keys for device ingestion
- Add processing service for geofences, speed events, history queries
- Replace frontend feed with Google Maps visualization and device filters
- Add CI, tests, and deployment manifests


