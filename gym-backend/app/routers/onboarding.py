from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field

from app.deps import CurrentUser, get_current_user
from app.schemas.user import ProfileOut
from app.supabase_client import get_service_client

router = APIRouter(prefix="/onboarding", tags=["onboarding"])


class OwnerSetup(BaseModel):
    gym_name: str = Field(min_length=2, max_length=120)
    address: str | None = Field(default=None, max_length=300)
    phone: str | None = Field(default=None, max_length=20)
    email: EmailStr | None = None


class JoinRequest(BaseModel):
    join_code: str = Field(min_length=4, max_length=12)


@router.post("/owner", response_model=ProfileOut, status_code=201)
def setup_owner(payload: OwnerSetup, user: CurrentUser = Depends(get_current_user)):
    """A signed-up user creates their gym and becomes its admin.

    Only allowed while the caller has no gym yet, so this can't be used to
    escalate an existing member into an admin of a second gym.
    """
    if user.gym_id:
        raise HTTPException(409, "Your account is already attached to a gym")
    if user.role == "super_admin":
        raise HTTPException(400, "Super admins do not own a gym")

    sb = get_service_client()
    gym_row = {
        "name": payload.gym_name.strip(),
        "address": payload.address,
        "phone": payload.phone,
        "email": str(payload.email) if payload.email else user.email,
        "status": "trial",
    }
    created = sb.table("gyms").insert(gym_row).execute()
    if not created.data:
        raise HTTPException(500, "Could not create gym")
    gym_id = created.data[0]["id"]

    updated = (
        sb.table("profiles")
        .update({"role": "admin", "gym_id": gym_id})
        .eq("id", user.id)
        .execute()
    )
    if not updated.data:
        # Roll back the orphaned gym so a retry doesn't pile up empty rows.
        sb.table("gyms").delete().eq("id", gym_id).execute()
        raise HTTPException(500, "Could not attach you to the new gym")
    return updated.data[0]


@router.post("/join", response_model=ProfileOut)
def join_gym(payload: JoinRequest, user: CurrentUser = Depends(get_current_user)):
    """A signed-up member attaches to a gym using the owner's join code."""
    if user.gym_id:
        raise HTTPException(409, "Your account is already attached to a gym")
    if user.role != "member":
        raise HTTPException(403, "Only members join with a code")

    code = payload.join_code.strip().upper()
    sb = get_service_client()
    found = sb.table("gyms").select("id, name, status").eq("join_code", code).limit(1).execute()
    gym = found.data[0] if found.data else None
    if not gym:
        raise HTTPException(404, "That join code doesn't match any gym")
    if gym.get("status") == "suspended":
        raise HTTPException(403, "That gym is not accepting members right now")

    updated = (
        sb.table("profiles")
        .update({"gym_id": gym["id"]})
        .eq("id", user.id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(500, "Could not attach you to that gym")
    return updated.data[0]
