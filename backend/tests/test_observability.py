"""Tests for optional env-gated error monitoring helpers."""

from __future__ import annotations

import os
from typing import Any
from services.observability import _scrub_event, init_error_monitoring


def test_init_error_monitoring_skips_when_unset(monkeypatch) -> None:
    monkeypatch.delenv("SENTRY_DSN", raising=False)
    assert init_error_monitoring() is False


def test_init_error_monitoring_skips_blank_dsn(monkeypatch) -> None:
    monkeypatch.setenv("SENTRY_DSN", "   ")
    assert init_error_monitoring() is False


def test_scrub_event_removes_pii_and_sensitive_headers() -> None:
    event: Any = {
        "message": "solver failure",
        "user": {"email": "admin@college.edu", "id": "u-1"},
        "request": {
            "url": "https://api.example.edu/generate",
            "data": {"faculty": [{"name": "Dr. Rao"}]},
            "cookies": {"session": "secret"},
            "headers": {
                "Authorization": "Bearer top-secret",
                "Cookie": "session=secret",
                "X-API-Key": "k-123",
                "Content-Type": "application/json",
            },
        },
    }

    cleaned = _scrub_event(event, {})
    assert cleaned is not None
    cleaned_dict: dict[str, Any] = cleaned  # type: ignore[assignment]
    assert "user" not in cleaned_dict
    assert "data" not in cleaned_dict["request"]
    assert "cookies" not in cleaned_dict["request"]
    assert cleaned_dict["request"]["headers"] == {"Content-Type": "application/json"}
    assert os.getenv("SENTRY_DSN", "") == ""
