
import ssl

from celery import Celery

from app.core.config import get_settings
from app.core.logging import setup_logging

setup_logging()
s = get_settings()

celery_app = Celery(
    "nusuk",
    broker=s.redis_url,
    backend=s.redis_url,
    include=["app.workers.tasks"],
)

redis_ssl_options = {
    "ssl_cert_reqs": ssl.CERT_REQUIRED,
}

celery_app.conf.update(
    broker_use_ssl=redis_ssl_options,
    redis_backend_use_ssl=redis_ssl_options,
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

