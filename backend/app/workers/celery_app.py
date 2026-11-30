from celery import Celery

from app.core.config import get_settings
from app.core.logging import setup_logging

setup_logging()
s = get_settings()

celery_app = Celery("nusuk", broker=s.redis_url, backend=s.redis_url, include=["app.workers.tasks"])
celery_app.conf.update(
    timezone="UTC",
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "monitor-watches": {
            "task": "app.workers.tasks.monitor_all_watches",
            "schedule": float(s.monitor_interval_seconds),
        }
    },
)
