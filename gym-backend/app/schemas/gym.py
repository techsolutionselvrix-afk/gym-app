from typing import Literal, Optional
from pydantic import EmailStr, Field
from app.schemas.common import ORMBase, Timestamps

GymStatus = Literal["active", "suspended", "trial"]


class GymCreate(ORMBase):
    name: str = Field(min_length=2, max_length=120)
    address: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[EmailStr] = None
    logo_url: Optional[str] = None


class GymUpdate(ORMBase):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    address: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[EmailStr] = None
    logo_url: Optional[str] = None
    status: Optional[GymStatus] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class GymOut(ORMBase, Timestamps):
    id: str
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    logo_url: Optional[str] = None
    status: GymStatus
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_updated_at: Optional[str] = None
    subscription_ends_at: Optional[str] = None
    # Only populated for the gym's own admin / super admin; stripped for members.
    join_code: Optional[str] = None
