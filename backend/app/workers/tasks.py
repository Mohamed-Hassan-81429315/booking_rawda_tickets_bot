import logging

import redis
from sqlalchemy import select

from app.core.config import get_settings
from app.db.session import db_session
from app.models import Watch
from app.services.watch_service import check_watch as run_check
from app.workers.celery_app import celery_app

log = logging.getLogger(__name__)


@celery_app.task
def monitor_all_watches() -> int:
    with db_session() as db:
        ids = list(db.scalars(select(Watch.id).where(Watch.is_active.is_(True))))
    for i in ids:
        check_watch.delay(i)
    return len(ids)


@celery_app.task(max_retries=0)
def check_watch(watch_id: int) -> None:
    # Per-watch lock prevents overlapping checks (and double booking).
    r = redis.Redis.from_url(get_settings().redis_url)
    lock = r.lock(f"watch-lock:{watch_id}", timeout=120, blocking=False)
    if not lock.acquire():
        return
    try:
        with db_session() as db:
            run_check(db, watch_id)
    except Exception:
        log.exception("watch %s failed", watch_id)
    finally:
        try:
            lock.release()
        except redis.exceptions.LockError:
            pass
