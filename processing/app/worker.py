import asyncio
import json
import os
from loguru import logger
import redis.asyncio as aioredis
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import text


REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://tms:tms@localhost:5432/tms")
SPEED_LIMIT = float(os.getenv("SPEED_LIMIT_KMH", "90"))
GEOFENCE_REFRESH_SEC = int(os.getenv("GEOFENCE_REFRESH_SEC", "60"))

_geofences_cache: list[dict] = []


async def refresh_geofences(db: AsyncSession) -> None:
    global _geofences_cache
    rows = (await db.execute(text("SELECT id, ST_AsText(geometry::geometry) AS wkt FROM geofences"))).mappings().all()
    _geofences_cache = rows


async def handle_position(msg: dict, db: AsyncSession, redis: aioredis.Redis) -> None:
    try:
        speed = msg.get("speed") or 0
        device_id_ext = msg.get("device_id")
        if speed and speed > SPEED_LIMIT and device_id_ext:
            # map external id to internal id; simple lookup by imei
            res = await db.execute(text("SELECT id FROM devices WHERE imei = :imei"), {"imei": device_id_ext})
            row = res.first()
            if not row:
                return
            device_id = row[0]
            await db.execute(text("""
                INSERT INTO events (device_id, event_type, meta)
                VALUES (:device_id, 'speeding', :meta)
            """), {"device_id": device_id, "meta": json.dumps({"speed": speed})})
            await db.commit()
            await redis.publish("events", json.dumps({"type": "event", "event_type": "speeding", "device_id": device_id_ext, "speed": speed}))

        # Geofence transitions
        if device_id_ext and msg.get("lat") and msg.get("lon"):
            # ensure internal id
            res = await db.execute(text("SELECT id FROM devices WHERE imei = :imei"), {"imei": device_id_ext})
            row = res.first()
            if not row:
                return
            device_id = row[0]
            # fetch or refresh geofences cache periodically
            if not _geofences_cache:
                await refresh_geofences(db)
            # track inside set in Redis key per device
            inside_key = f"device:{device_id_ext}:inside_geofences"
            current_inside_ids = set(map(int, await redis.smembers(inside_key) or []))
            point_wkt = f"SRID=4326;POINT({msg['lon']} {msg['lat']})"
            new_inside_ids: set[int] = set()
            for g in _geofences_cache:
                gid = int(g["id"])
                # ST_Contains(geog::geometry, point::geometry)
                q = text("SELECT ST_Contains(ST_GeomFromText(:gwkt, 4326), ST_GeomFromText(:pwkt, 4326)) AS inside")
                inside = (await db.execute(q, {"gwkt": g["wkt"], "pwkt": point_wkt.replace("SRID=4326;", "")})).scalar()
                if inside:
                    new_inside_ids.add(gid)
            entered = new_inside_ids - current_inside_ids
            exited = current_inside_ids - new_inside_ids
            if entered or exited:
                pipe = redis.pipeline()
                # update redis set
                if entered:
                    pipe.sadd(inside_key, *list(entered))
                if exited:
                    pipe.srem(inside_key, *list(exited))
                await pipe.execute()
                # persist and publish events
                for gid in entered:
                    await db.execute(text("INSERT INTO events (device_id, event_type, meta) VALUES (:d,'geofence_enter', :m)"), {"d": device_id, "m": json.dumps({"geofence_id": gid})})
                    await redis.publish("events", json.dumps({"type": "event", "event_type": "geofence_enter", "device_id": device_id_ext, "geofence_id": gid}))
                for gid in exited:
                    await db.execute(text("INSERT INTO events (device_id, event_type, meta) VALUES (:d,'geofence_exit', :m)"), {"d": device_id, "m": json.dumps({"geofence_id": gid})})
                    await redis.publish("events", json.dumps({"type": "event", "event_type": "geofence_exit", "device_id": device_id_ext, "geofence_id": gid}))
                await db.commit()
    except Exception as exc:
        logger.exception(exc)


async def main() -> None:
    logger.info("Processing worker starting")
    redis = aioredis.from_url(REDIS_URL, decode_responses=True)
    pubsub = redis.pubsub()
    await pubsub.subscribe("positions")

    engine = create_async_engine(DATABASE_URL, echo=False, pool_pre_ping=True)
    Session = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with Session() as db:
        await refresh_geofences(db)
        # periodic geofence refresh task
        async def refresher():
            while True:
                try:
                    await refresh_geofences(db)
                except Exception as exc:
                    logger.warning(f"geofence refresh error: {exc}")
                await asyncio.sleep(GEOFENCE_REFRESH_SEC)

        asyncio.create_task(refresher())
        while True:
            msg = await pubsub.get_message(ignore_subscribe_messages=True, timeout=5.0)
            if msg and msg.get("type") == "message":
                try:
                    data = json.loads(msg["data"])  # position payload from backend
                except Exception:
                    data = None
                if data:
                    await handle_position(data, db, redis)
            await asyncio.sleep(0)


if __name__ == "__main__":
    asyncio.run(main())


