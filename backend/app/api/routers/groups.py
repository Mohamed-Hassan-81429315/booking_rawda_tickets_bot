"""Group + pilgrim tracking, permit attachment, reporting.
Adjust the three imports marked ADAPT to your project layout."""
import csv, io
from datetime import date, datetime, timezone
from enum import Enum

from cryptography.fernet import Fernet
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import Date, DateTime, ForeignKey, Integer, LargeBinary, String
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from app.core.config import settings                      # ADAPT (needs .FERNET_KEY)
from app.db.base import Base                              # ADAPT
from app.api.deps import get_current_user, get_db         # ADAPT
from app.services.group_import import parse_group_file    # place group_import.py here

ALLOWED_PERMIT_TYPES = {"image/png", "image/jpeg", "application/pdf"}
MAX_PERMIT_BYTES = 5 * 1024 * 1024
_fernet = lambda: Fernet(settings.FERNET_KEY)


class PilgrimStatus(str, Enum):
    pending = "pending"            # imported, not booked yet
    booked = "booked"              # permit attached (booked via official Nusuk app)
    delivered = "delivered"        # sent to client
    failed = "failed"              # could not be booked


class Group(Base):
    __tablename__ = "groups"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    pilgrims: Mapped[list["Pilgrim"]] = relationship(back_populates="group", cascade="all, delete-orphan")


class Pilgrim(Base):
    __tablename__ = "pilgrims"
    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id"), index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    nationality: Mapped[str] = mapped_column(String(60))
    passport_enc: Mapped[bytes] = mapped_column(LargeBinary)        # Fernet-encrypted
    passport_last4: Mapped[str] = mapped_column(String(4))
    visa_enc: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    preferred_date: Mapped[date] = mapped_column(Date)
    preferred_period: Mapped[str] = mapped_column(String(20), default="any")
    status: Mapped[str] = mapped_column(String(20), default=PilgrimStatus.pending.value, index=True)
    booking_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    permit_blob: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    permit_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc),
                                                 onupdate=lambda: datetime.now(timezone.utc))
    group: Mapped[Group] = relationship(back_populates="pilgrims")


class GroupIn(BaseModel):
    name: str


class StatusIn(BaseModel):
    status: PilgrimStatus


router = APIRouter(tags=["groups"])


def _group(db: Session, user, gid: int) -> Group:
    g = db.get(Group, gid)
    if not g or g.user_id != user.id:
        raise HTTPException(404, "group not found")
    return g


def _pilgrim(db: Session, user, pid: int) -> Pilgrim:
    p = db.get(Pilgrim, pid)
    if not p or p.group.user_id != user.id:
        raise HTTPException(404, "pilgrim not found")
    return p


def _out(p: Pilgrim) -> dict:
    return {"id": p.id, "full_name": p.full_name, "nationality": p.nationality,
            "passport": f"*****{p.passport_last4}", "date": p.preferred_date,
            "period": p.preferred_period, "status": p.status,
            "booking_ref": p.booking_ref, "has_permit": p.permit_blob is not None}


@router.post("/groups")
def create_group(body: GroupIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    g = Group(user_id=user.id, name=body.name.strip()[:120])
    db.add(g); db.commit()
    return {"id": g.id, "name": g.name}


@router.post("/groups/{gid}/import")
async def import_file(gid: int, file: UploadFile = File(...), dry_run: bool = False,
                      db: Session = Depends(get_db), user=Depends(get_current_user)):
    g = _group(db, user, gid)
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "file too large")
    try:
        res = parse_group_file(file.filename or "", data)
    except ValueError as e:
        raise HTTPException(400, str(e))
    if not dry_run:
        f = _fernet()
        for r in res.rows:
            db.add(Pilgrim(group_id=g.id, full_name=r.full_name, nationality=r.nationality,
                           passport_enc=f.encrypt(r.passport.encode()), passport_last4=r.passport[-4:],
                           visa_enc=f.encrypt(r.visa.encode()) if r.visa else None,
                           preferred_date=r.date, preferred_period=r.period))
        db.commit()
    return {"valid": len(res.rows), "errors": res.errors, "saved": not dry_run}


@router.get("/groups/{gid}/pilgrims")
def list_pilgrims(gid: int, status: PilgrimStatus | None = None,
                  db: Session = Depends(get_db), user=Depends(get_current_user)):
    g = _group(db, user, gid)
    return [_out(p) for p in g.pilgrims if status is None or p.status == status.value]


@router.get("/groups/{gid}/summary")
def summary(gid: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    g = _group(db, user, gid)
    counts = {s.value: 0 for s in PilgrimStatus}
    for p in g.pilgrims:
        counts[p.status] += 1
    return {"total": len(g.pilgrims), **counts}


@router.patch("/pilgrims/{pid}/status")
def set_status(pid: int, body: StatusIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    p = _pilgrim(db, user, pid)
    if body.status == PilgrimStatus.delivered and not p.permit_blob:
        raise HTTPException(400, "attach the permit first")
    p.status = body.status.value; db.commit()
    return _out(p)


@router.post("/pilgrims/{pid}/permit")
async def attach_permit(pid: int, booking_ref: str, file: UploadFile = File(...),
                        db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Attach the permit (QR/PDF) issued by the official Nusuk app."""
    p = _pilgrim(db, user, pid)
    if file.content_type not in ALLOWED_PERMIT_TYPES:
        raise HTTPException(400, "permit must be PNG, JPEG or PDF")
    data = await file.read()
    if not data or len(data) > MAX_PERMIT_BYTES:
        raise HTTPException(400, "empty or too large (max 5MB)")
    p.permit_blob, p.permit_type = _fernet().encrypt(data), file.content_type
    p.booking_ref, p.status = booking_ref.strip()[:80], PilgrimStatus.booked.value
    db.commit()
    return _out(p)


@router.get("/pilgrims/{pid}/permit")
def download_permit(pid: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    p = _pilgrim(db, user, pid)
    if not p.permit_blob:
        raise HTTPException(404, "no permit")
    return Response(_fernet().decrypt(p.permit_blob), media_type=p.permit_type)


@router.get("/groups/{gid}/report.csv")
def report(gid: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    g = _group(db, user, gid)
    buf = io.StringIO(); w = csv.writer(buf)
    w.writerow(["name", "nationality", "passport", "date", "period", "status", "booking_ref"])
    for p in g.pilgrims:
        w.writerow([p.full_name, p.nationality, f"*****{p.passport_last4}", p.preferred_date,
                    p.preferred_period, p.status, p.booking_ref or ""])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="group-{gid}-report.csv"'})
