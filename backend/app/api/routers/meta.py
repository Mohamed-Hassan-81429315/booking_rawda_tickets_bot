from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(tags=["meta"])


@router.get("/meta")
def meta() -> dict:
    """Tells the UI whether slots and permits are simulated (mock) or come from the official integration."""
    provider = get_settings().provider
    return {"provider": provider, "demo": provider != "official"}
