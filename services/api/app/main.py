from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router as v1_router
from app.config import settings
from app.models import APIStatus
from app.observability import init_sentry

init_sentry()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Core API for the JobScraper job search platform.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(v1_router)

    return app


app = create_app()


@app.get("/healthz", response_model=APIStatus, tags=["system"])
async def healthz() -> APIStatus:
    return APIStatus(
        status="ok",
        version=settings.app_version,
        environment=settings.environment,
    )


@app.get("/readyz", response_model=APIStatus, tags=["system"])
async def readyz() -> APIStatus:
    return APIStatus(
        status="ready",
        version=settings.app_version,
        environment=settings.environment,
    )
