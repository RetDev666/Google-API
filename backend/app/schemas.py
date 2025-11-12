from pydantic import BaseModel, Field
from typing import Optional, Any, Dict


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: Optional[str] = Field(None, pattern=r'^[^@]+@[^@]+\.[^@]+$')
    password: str = Field(..., min_length=6)


class UserOut(BaseModel):
    id: int
    username: str
    email: Optional[str]
    is_active: bool
    is_admin: bool
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class DeviceCreate(BaseModel):
    name: Optional[str] = None
    imei: Optional[str] = None
    owner_id: Optional[int] = None
    protocol: Optional[str] = None


class DeviceOut(BaseModel):
    id: int
    name: Optional[str]
    imei: Optional[str]
    owner_id: Optional[int]
    protocol: Optional[str]
    status: Optional[str]
    api_key: Optional[str] = None

    class Config:
        from_attributes = True


class IngestionPayload(BaseModel):
    device_id: str = Field(..., description="External device identifier (e.g., IMEI)")
    timestamp: str
    lat: float
    lon: float
    speed: Optional[float] = None
    heading: Optional[float] = None
    sat: Optional[int] = None
    extras: Optional[Dict[str, Any]] = None


class GeofenceCreate(BaseModel):
    name: str
    owner_id: Optional[int] = None
    # WKT polygon or array of [lon,lat] closed ring; MVP uses WKT for simplicity
    wkt: str
    params: Optional[Dict[str, Any]] = None


class GeofenceOut(BaseModel):
    id: int
    name: str
    owner_id: Optional[int]
    params: Optional[Dict[str, Any]]

    class Config:
        from_attributes = True


