import logging

from sqlalchemy import select

from app.db.session import db_session
from app.models import Watch
from app.services.watch_service import run_locked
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
    if not run_locked(watch_id):
        log.info("watch %s is already being checked", watch_id)
