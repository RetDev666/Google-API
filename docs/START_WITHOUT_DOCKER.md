# Запуск проекту без Docker (Windows)

## Швидкий старт

Просто запустіть головний скрипт:

```powershell
.\scripts\windows\start_all.ps1
```

Це автоматично:
- Перевірить наявність Python, Node.js та інших залежностей
- Створить віртуальні середовища для backend та processing (якщо потрібно)
- Встановить залежності frontend (якщо потрібно)
- Запустить всі три компоненти в окремих вікнах PowerShell

## Після запуску

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8080/api/docs
- **Health check**: http://localhost:8080/health

## Передумови

Перед запуском переконайтеся, що встановлено та запущено:

1. **PostgreSQL 15+ з PostGIS**
   - База даних `tms` з користувачем `tms` (пароль: `tms`)
   - Застосовано схеми з `infra/db/init/`

2. **Redis 7+**
   - Запущений на порту 6379

3. **Python 3.11+**
   - Доступний в PATH

4. **Node.js 20+**
   - Доступний в PATH

## Окремі компоненти

Якщо потрібно запустити компоненти окремо:

### Backend
```powershell
.\scripts\windows\run_backend.ps1
```

### Processing Worker
```powershell
.\scripts\windows\run_processing.ps1
```

### Frontend
```powershell
.\scripts\windows\run_frontend.ps1
```

## Налаштування бази даних

Якщо база даних ще не налаштована:

```sql
CREATE USER tms WITH PASSWORD 'tms';
CREATE DATABASE tms OWNER tms;
\c tms
CREATE EXTENSION IF NOT EXISTS postgis;
```

Потім застосуйте схеми:
```powershell
psql -U tms -d tms -f infra/db/init/001_enable_postgis.sql
psql -U tms -d tms -f infra/db/init/010_schema.sql
psql -U tms -d tms -f infra/db/init/015_geofences.sql
psql -U tms -d tms -f infra/db/init/020_events.sql
```

## Змінні середовища

Можна перевизначити змінні середовища перед запуском:

```powershell
$env:DATABASE_URL = "postgresql+asyncpg://user:pass@localhost:5432/db"
$env:REDIS_URL = "redis://localhost:6379/0"
$env:VITE_GMAPS_API_KEY = "your-api-key"
.\scripts\windows\start_all.ps1
```

## Налаштування Google Maps API

**Важливо:** Для роботи карт потрібен API ключ Google Maps.

### Швидке налаштування:

1. Створіть файл `frontend/.env`:
   ```env
   VITE_GMAPS_API_KEY=ваш_api_ключ_тут
   ```

2. Перезапустіть frontend сервер

### Детальні інструкції:

Дивіться [docs/GOOGLE_MAPS_SETUP.md](../docs/GOOGLE_MAPS_SETUP.md) для повної інструкції з отримання та налаштування API ключа.

