from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .db import create_tables, database_path, make_engine
from .routes import activities, contacts, dashboard, deals, meta, organizations
from .services.deals import RuleError

FIELD_LABELS = {
    "name": "Name",
    "organization_id": "Organization",
    "contact_id": "Contact",
    "description": "Description",
    "value_cents": "Value",
    "probability": "Probability",
    "close_date": "Close date",
    "follow_up_date": "Follow-up date",
    "occurred_at": "Date and time",
    "stage": "Stage",
    "status": "Status",
    "type": "Type",
}


def _plain(err: dict) -> str:
    field = err["loc"][-1] if err["loc"] else "value"
    label = FIELD_LABELS.get(str(field), str(field).replace("_", " ").capitalize())
    kind = err["type"]
    if kind in ("missing", "string_too_short", "string_type", "none_required"):
        return f"{label} is required."
    if kind in ("greater_than_equal", "less_than_equal"):
        return f"{label} is out of range."
    return f"{label} isn't valid."


def create_app(db_path: Path | str | None = None, seed_if_new: bool = True) -> FastAPI:
    path = Path(db_path) if db_path else database_path()
    is_new = not path.exists()
    engine = make_engine(path)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        create_tables(engine)
        if is_new and seed_if_new:
            from .seed import seed

            with engine.begin() as conn:
                seed(conn)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine
    # The data is private and there is no sign-in, so a web page that points its own name here is refused.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.exception_handler(RuleError)
    async def _rule_error(_req: Request, exc: RuleError):
        return JSONResponse({"detail": exc.message}, status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def _validation(_req: Request, exc: RequestValidationError):
        errors = exc.errors()
        detail = _plain(errors[0]) if errors else "Check the details and try again."
        return JSONResponse({"detail": detail}, status_code=422)

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    for module in (meta, organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api")
    return app


app = create_app()
