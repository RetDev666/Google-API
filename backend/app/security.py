from fastapi import Header, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from .db import get_db
from .models import Device


async def require_device_api_key(x_api_key: str | None = Header(None), db: AsyncSession = Depends(get_db)) -> Device:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="Missing X-Api-Key")
    result = await db.execute(select(Device).where(Device.api_key == x_api_key))
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=403, detail="Invalid API key")
    return device


