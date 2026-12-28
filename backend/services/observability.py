"""Optional, env-gated error monitoring with strict PII scrubbing."""

from __future__ import annotations

import os
from typing import Any, TYPE_CHECKING

if TYPE_CHECKING:
    from sentry_sdk.types import DataCollectionUserOptions, Event

_SENSITIVE_HEADERS = frozenset({"authorization", "cookie", "set-cookie", "x-api-key"})


def _scrub_event(event: Event, _hint: dict[str, Any]) -> Event | None:
    """Remove request bodies, auth headers, and user identifiers before transport."""
    event_dict: dict[str, Any] = event  # type: ignore[assignment]
    event_dict.pop("user", None)
    request = event_dict.get("request")
    if isinstance(request, dict):
        request.pop("data", None)
        request.pop("cookies", None)
        headers = request.get("headers")
        if isinstance(headers, dict):
            request["headers"] = {
                k: v for k, v in headers.items() if str(k).lower() not in _SENSITIVE_HEADERS
            }
    return event


def init_error_monitoring() -> bool:
    """Initialize Sentry only when SENTRY_DSN is explicitly configured."""
    dsn = os.getenv("SENTRY_DSN", "").strip()
    if not dsn:
        return False

    import sentry_sdk

    environment = os.getenv("ENV", "dev").strip().lower() or "dev"
    data_collection: DataCollectionUserOptions = {
        "user_info": False,
        "cookies": {"mode": "off"},
        "http_headers": {"request": {"mode": "off"}},
        "http_bodies": [],
        "url_query_params": {"mode": "off"},
        "database_query_data": False,
        "queues": False,
        "stack_frame_variables": False,
    }
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        data_collection=data_collection,
        traces_sample_rate=0.1,
        before_send=_scrub_event,
    )
    return True
