import json
import logging
import re
import time
import uuid

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.middleware.base import BaseHTTPMiddleware

from database import engine

logger = logging.getLogger("api.requests")
SAFE_REQUEST_ID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")

router = APIRouter(tags=["health"])


def configure_logging() -> None:
    if logger.handlers:
        return
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = True


@router.get("/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "error", "database": "unreachable"})
    return {"status": "ok", "database": "ok"}


class RequestLogMiddleware(BaseHTTPMiddleware):
    """One JSON line per request: request id, method, path, route template, status and duration."""

    async def dispatch(self, request, call_next):
        incoming = request.headers.get("x-request-id", "")
        # only reuse a caller's id if it's safe to write into a log line
        request_id = incoming if SAFE_REQUEST_ID.match(incoming) else uuid.uuid4().hex
        start = time.perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            response.headers["X-Request-ID"] = request_id
            return response
        finally:
            route = request.scope.get("route")
            logger.info(json.dumps({
                "event": "request",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "route": getattr(route, "path", None),
                "status": status,
                "duration_ms": round((time.perf_counter() - start) * 1000, 2),
            }))
