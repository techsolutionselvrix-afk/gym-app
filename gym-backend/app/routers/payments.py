import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.config import get_settings
from app.deps import CurrentUser, require_roles
from app.routers.gyms import APP_SUBSCRIPTION_PLANS, SubscriptionOut, _days_left
from app.supabase_client import get_service_client

router = APIRouter(prefix="/payments", tags=["payments"])

# UPI reference numbers are 12 digits. Some banks pad or prefix, so accept
# 10-22 alphanumerics but require it to look like a reference, not a word.
UTR_RE = re.compile(r"^[A-Za-z0-9]{10,22}$")


class PaymentInfo(BaseModel):
    upi_id: str | None
    upi_name: str
    qr_image_url: str | None
    plans: list[dict]


class PaymentSubmit(BaseModel):
    plan_id: str
    utr: str = Field(min_length=10, max_length=22)


class PaymentRequestOut(BaseModel):
    id: str
    gym_id: str
    plan_id: str
    amount_inr: int
    days: int
    utr: str
    status: str
    submitted_at: datetime
    reviewed_at: datetime | None = None
    review_note: str | None = None
    new_ends_at: datetime | None = None
    gym_name: str | None = None
    submitted_by_email: str | None = None


class SubmitResult(BaseModel):
    payment: PaymentRequestOut
    subscription: SubscriptionOut


class ReviewAction(BaseModel):
    action: str  # "verified" | "rejected"
    note: str | None = Field(default=None, max_length=300)


def _plan(plan_id: str) -> dict:
    p = next((x for x in APP_SUBSCRIPTION_PLANS if x["id"] == plan_id), None)
    if not p:
        raise HTTPException(400, "Unknown plan")
    return p


def _parse_ts(raw) -> datetime | None:
    if not raw:
        return None
    return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))


@router.get("/info", response_model=PaymentInfo)
def payment_info(user: CurrentUser = Depends(require_roles("admin", "super_admin"))):
    s = get_settings()
    return PaymentInfo(
        upi_id=s.platform_upi_id,
        upi_name=s.platform_upi_name,
        qr_image_url=s.platform_qr_image_url,
        plans=APP_SUBSCRIPTION_PLANS,
    )


@router.get("/mine", response_model=list[PaymentRequestOut])
def my_payments(
    user: CurrentUser = Depends(require_roles("admin")),
    limit: int = Query(20, ge=1, le=100),
):
    if not user.gym_id:
        raise HTTPException(400, "No gym attached")
    sb = get_service_client()
    rows = (
        sb.table("payment_requests")
        .select("*")
        .eq("gym_id", user.gym_id)
        .order("submitted_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )
    return rows


@router.post("/submit", response_model=SubmitResult, status_code=201)
def submit_payment(payload: PaymentSubmit, user: CurrentUser = Depends(require_roles("admin"))):
    """Owner reports a UPI payment. Access extends immediately; a super admin
    verifies the UTR afterwards and can reject, which rolls the extension back.
    """
    if not user.gym_id:
        raise HTTPException(400, "No gym attached to your account")

    utr = payload.utr.strip()
    if not UTR_RE.match(utr):
        raise HTTPException(400, "That doesn't look like a valid UPI reference number")

    plan = _plan(payload.plan_id)
    sb = get_service_client()

    # One open request at a time, so unverified extensions can't be stacked.
    existing = (
        sb.table("payment_requests")
        .select("id")
        .eq("gym_id", user.gym_id)
        .eq("status", "pending")
        .limit(1)
        .execute()
    )
    if existing.data:
        raise HTTPException(
            409,
            "You already have a payment awaiting verification. "
            "We'll confirm it shortly — no need to pay again.",
        )

    # A UTR is one real bank transaction, so it can't be reused.
    dupe = sb.table("payment_requests").select("id").ilike("utr", utr).limit(1).execute()
    if dupe.data:
        raise HTTPException(409, "That reference number has already been submitted")

    gym_res = sb.table("gyms").select("id, subscription_ends_at").eq("id", user.gym_id).limit(1).execute()
    gym = gym_res.data[0] if gym_res.data else None
    if not gym:
        raise HTTPException(404, "Gym not found")

    now = datetime.now(timezone.utc)
    previous_end = _parse_ts(gym.get("subscription_ends_at"))
    base = previous_end if previous_end and previous_end > now else now
    new_end = base + timedelta(days=int(plan["days"]))

    created = (
        sb.table("payment_requests")
        .insert({
            "gym_id": user.gym_id,
            "submitted_by": user.id,
            "plan_id": plan["id"],
            "amount_inr": int(plan["price_inr"]),
            "days": int(plan["days"]),
            "utr": utr,
            "status": "pending",
            "previous_ends_at": previous_end.isoformat() if previous_end else None,
            "new_ends_at": new_end.isoformat(),
        })
        .execute()
    )
    if not created.data:
        raise HTTPException(500, "Could not record the payment")

    upd = (
        sb.table("gyms")
        .update({"subscription_ends_at": new_end.isoformat()})
        .eq("id", user.gym_id)
        .execute()
    )
    if not upd.data:
        # Don't leave a pending request promising access we didn't grant.
        sb.table("payment_requests").delete().eq("id", created.data[0]["id"]).execute()
        raise HTTPException(500, "Could not extend your subscription")

    return SubmitResult(
        payment=PaymentRequestOut(**created.data[0]),
        subscription=SubscriptionOut(
            gym_id=user.gym_id,
            ends_at=new_end,
            days_remaining=_days_left(new_end),
            is_active=True,
        ),
    )


@router.get("/pending", response_model=list[PaymentRequestOut])
def pending_payments(user: CurrentUser = Depends(require_roles("super_admin"))):
    sb = get_service_client()
    rows = (
        sb.table("payment_requests")
        .select("*")
        .eq("status", "pending")
        .order("submitted_at", desc=False)
        .execute()
        .data
        or []
    )
    return _enrich(sb, rows)


@router.get("/all", response_model=list[PaymentRequestOut])
def all_payments(
    user: CurrentUser = Depends(require_roles("super_admin")),
    limit: int = Query(100, ge=1, le=500),
):
    sb = get_service_client()
    rows = (
        sb.table("payment_requests")
        .select("*")
        .order("submitted_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )
    return _enrich(sb, rows)


def _enrich(sb, rows: list[dict]) -> list[dict]:
    """Attach gym name and submitter email so the reviewer has context."""
    if not rows:
        return rows
    gym_ids = {r["gym_id"] for r in rows if r.get("gym_id")}
    user_ids = {r["submitted_by"] for r in rows if r.get("submitted_by")}

    gyms = {}
    if gym_ids:
        for g in sb.table("gyms").select("id, name").in_("id", list(gym_ids)).execute().data or []:
            gyms[g["id"]] = g["name"]
    people = {}
    if user_ids:
        for p in sb.table("profiles").select("id, email").in_("id", list(user_ids)).execute().data or []:
            people[p["id"]] = p.get("email")

    for r in rows:
        r["gym_name"] = gyms.get(r.get("gym_id"))
        r["submitted_by_email"] = people.get(r.get("submitted_by"))
    return rows


@router.post("/{payment_id}/review", response_model=PaymentRequestOut)
def review_payment(
    payment_id: str,
    payload: ReviewAction,
    user: CurrentUser = Depends(require_roles("super_admin")),
):
    if payload.action not in ("verified", "rejected"):
        raise HTTPException(400, "action must be 'verified' or 'rejected'")

    sb = get_service_client()
    found = sb.table("payment_requests").select("*").eq("id", payment_id).limit(1).execute()
    row = found.data[0] if found.data else None
    if not row:
        raise HTTPException(404, "Payment request not found")
    if row["status"] != "pending":
        raise HTTPException(409, f"This request was already {row['status']}")

    if payload.action == "rejected":
        # Undo exactly what this request granted, but only if nothing else has
        # moved the date since — otherwise we'd clobber a later valid payment.
        gym_res = sb.table("gyms").select("subscription_ends_at").eq("id", row["gym_id"]).limit(1).execute()
        current_end = _parse_ts(gym_res.data[0]["subscription_ends_at"]) if gym_res.data else None
        granted_end = _parse_ts(row.get("new_ends_at"))
        if current_end and granted_end and current_end == granted_end:
            prev = row.get("previous_ends_at")
            sb.table("gyms").update({"subscription_ends_at": prev}).eq("id", row["gym_id"]).execute()

    updated = (
        sb.table("payment_requests")
        .update({
            "status": payload.action,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "reviewed_by": user.id,
            "review_note": payload.note,
        })
        .eq("id", payment_id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(500, "Could not update the request")
    return _enrich(sb, updated.data)[0]
