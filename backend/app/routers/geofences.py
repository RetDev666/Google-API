from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text

from ..db import get_db
from ..auth import require_user
from ..models import Geofence
from ..schemas import GeofenceCreate, GeofenceOut


router = APIRouter(prefix="/geofences", tags=["geofences"])


@router.get("/", response_model=list[GeofenceOut])
async def list_geofences(db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    res = await db.execute(select(Geofence).order_by(Geofence.id))
    return res.scalars().all()


@router.get("/wkt")
async def geofences_wkt(db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    rows = (await db.execute(text("SELECT id, name, ST_AsText(geometry::geometry) AS wkt FROM geofences ORDER BY id"))).mappings().all()
    return rows


@router.post("/", response_model=GeofenceOut)
async def create_geofence(payload: GeofenceCreate, db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    # Insert using WKT -> geography
    stmt = text(
        """
        INSERT INTO geofences (owner_id, name, geometry, params)
        VALUES (:owner_id, :name, ST_GeogFromText(:wkt), :params)
        RETURNING id
        """
    )
    row = (await db.execute(stmt, {"owner_id": payload.owner_id, "name": payload.name, "wkt": payload.wkt, "params": payload.params})).first()
    await db.commit()
    gid = row[0]
    res = await db.execute(select(Geofence).where(Geofence.id == gid))
    return res.scalar_one()


@router.delete("/{geofence_id}")
async def delete_geofence(geofence_id: int, db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    await db.execute(text("DELETE FROM geofences WHERE id = :id"), {"id": geofence_id})
    await db.commit()
    return {"status": "deleted"}


