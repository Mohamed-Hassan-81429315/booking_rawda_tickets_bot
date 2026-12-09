
from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routers import accounts, auth, permits, watches
from app.core.config import get_settings
from app.core.logging import setup_logging
from app.services.errors import ServiceError

setup_logging()
settings = get_settings()

app = FastAPI(
    title="شركة ابو مصطفى لحجز الروضة الشريفة API",
    version="1.0.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
    telemetry={"logs": False},
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(ServiceError)
async def service_error_handler(_: Request, exc: ServiceError) -> JSONResponse:
    return JSONResponse(
        {"detail": exc.detail},
        status_code=exc.status_code,
    )


api = APIRouter(prefix="/api/v1")

for r in (auth.router, accounts.router, watches.router, permits.router):
    api.include_router(r)


@api.get("/meta", tags=["health"])
def runtime_meta() -> dict[str, str | bool]:
    return {
        "provider": settings.provider,
        "real": settings.provider == "https://services.nusuk.sa/nusuk-svc",
    }


app.include_router(api)


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok"}

