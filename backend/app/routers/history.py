from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import datetime as dt

from ..db import get_db
from ..auth import require_user


router = APIRouter(prefix="/history", tags=["history"])


@router.get("/devices/{device_id}")
async def get_device_history(device_id: int, 
                             frm: str = Query(..., alias="from"), 
                             to: str = Query(...),
                             limit: int = 1000,
                             db: AsyncSession = Depends(get_db),
                             user: str = Depends(require_user)):
    try:
        ts_from = dt.datetime.fromisoformat(frm.replace("Z", "+00:00"))
        ts_to = dt.datetime.fromisoformat(to.replace("Z", "+00:00"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid time format. Use ISO8601.")

    q = text(
        """
        SELECT id, device_id, ts, ST_X(ST_AsText(geom::geometry)) AS lon, ST_Y(ST_AsText(geom::geometry)) AS lat, speed, heading
        FROM positions
        WHERE device_id = :device_id AND ts BETWEEN :from AND :to
        ORDER BY ts ASC
        LIMIT :limit
        """
    )
    rows = (await db.execute(q, {"device_id": device_id, "from": ts_from, "to": ts_to, "limit": limit})).mappings().all()
    return {"points": rows}


