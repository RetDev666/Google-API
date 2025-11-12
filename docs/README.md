# Transport Monitoring System (MVP Scaffold)

This repository contains a monorepo scaffold for a transport monitoring system with backend (FastAPI), frontend (React+TS), and infrastructure (Docker Compose with PostGIS, Redis, Mosquitto, Nginx).

## Components

- Backend: FastAPI (Python 3.11) with async stack, WebSocket, ingestion HTTP endpoint
- Frontend: React + TypeScript (Vite) with Google Maps placeholder
- Database: PostgreSQL + PostGIS
- Cache/PubSub: Redis
- MQTT broker: Mosquitto
- Reverse proxy: Nginx

## Quick start (local)

1. Ensure Docker and Docker Compose are installed.
2. Create a `.env` at the repo root or use defaults in `infra/docker-compose.yml`.
3. Run: `docker compose -f infra/docker-compose.yml up -d --build`
4. Backend API: http://localhost:8080/api/docs
5. Frontend: http://localhost:3000

## Directory layout

- backend/ — FastAPI app and services
- frontend/ — React app (Vite)
- infra/ — Docker Compose, Nginx, DB init
- docs/ — Documentation

## Next

- Implement persistence models and Alembic migrations
- Add processing service and event detection
- Integrate Google Maps on frontend with WebSocket updates


