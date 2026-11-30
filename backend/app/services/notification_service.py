from sqlalchemy.orm import Session

from app.models import Notification


def notify(db: Session, user_id: int, kind: str, message: str, payload: dict | None = None) -> None:
    db.add(Notification(user_id=user_id, kind=kind, message=message[:500], payload=payload))
