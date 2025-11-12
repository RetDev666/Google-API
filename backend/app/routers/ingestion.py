from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, select
import datetime as dt

from ..db import get_db
from ..schemas import IngestionPayload
from ..models import Device
from ..realtime import RedisBroadcaster
from ..security import require_device_api_key


router = APIRouter(prefix="/ingest")


@router.post("/http")
async def ingest_http(payload: IngestionPayload, device: Device = Depends(require_device_api_key), db: AsyncSession = Depends(get_db)):
    # Upsert device by external id (IMEI used here)
    # Device already authenticated by API key; ensure IMEI mapping is set if provided
    if payload.device_id and not device.imei:
        device.imei = payload.device_id
        await db.commit()

    # Insert position via SQL for Geography point
    ts = dt.datetime.fromisoformat(payload.timestamp.replace("Z", "+00:00"))
    stmt = text(
        """
        INSERT INTO positions (device_id, ts, geom, speed, heading, raw_payload)
        VALUES (:device_id, :ts, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography, :speed, :heading, :raw_payload)
        RETURNING id
        """
    )
    await db.execute(stmt, {
        "device_id": device.id,
        "ts": ts,
        "lon": payload.lon,
        "lat": payload.lat,
        "speed": payload.speed,
        "heading": payload.heading,
        "raw_payload": payload.model_dump()
    })
    await db.commit()

    # Broadcast to WS subscribers
    message = {
        "type": "position",
        "device_id": device.imei or payload.device_id,
        "lat": payload.lat,
        "lon": payload.lon,
        "speed": payload.speed,
        "heading": payload.heading,
        "timestamp": payload.timestamp,
    }
    await RedisBroadcaster.instance().publish_json(message)
    return {"status": "accepted"}


