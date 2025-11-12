from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..db import get_db
from ..models import Device
from ..schemas import DeviceCreate, DeviceOut
from ..utils import generate_api_key
from ..auth import require_user


router = APIRouter(prefix="/devices")


@router.get("/", response_model=list[DeviceOut])
async def list_devices(db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    result = await db.execute(select(Device).order_by(Device.id))
    return result.scalars().all()


@router.post("/", response_model=DeviceOut)
async def create_device(payload: DeviceCreate, db: AsyncSession = Depends(get_db), user: str = Depends(require_user)):
    device = Device(name=payload.name, imei=payload.imei, owner_id=payload.owner_id, protocol=payload.protocol, status="active", api_key=generate_api_key())
    db.add(device)
    await db.commit()
    await db.refresh(device)
    return device


