"""Bounded, thread-safe in-memory TTL/LRU cache for CP-SAT solver results."""

from __future__ import annotations

import copy
import hashlib
import json
import os
import threading
import time
from collections import OrderedDict
from typing import Any, Callable, Optional

from schemas.api_models import GenerationPayload

_CACHEABLE_STATUSES = frozenset({"success", "success_with_overflow"})


def _read_bool_env(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() not in {"0", "false", "no", "off"}


def compute_payload_hash(payload: GenerationPayload) -> str:
    """Compute a stable SHA-256 digest over the normalized solver payload."""
    normalized = payload.model_dump(mode="json")
    canonical = json.dumps(
        normalized,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class SolverResultCache:
    """Thread-safe bounded LRU + TTL cache storing deep copies of solver outputs."""

    def __init__(
        self,
        *,
        max_entries: int = 64,
        ttl_seconds: float = 600.0,
        enabled: bool = True,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._max_entries = max(0, max_entries)
        self._ttl_seconds = max(0.0, ttl_seconds)
        self._enabled = enabled and self._max_entries > 0 and self._ttl_seconds > 0
        self._clock = clock
        self._lock = threading.Lock()
        self._entries: OrderedDict[str, tuple[float, dict[str, Any]]] = OrderedDict()

    @property
    def enabled(self) -> bool:
        return self._enabled

    def get(self, key: str) -> Optional[dict[str, Any]]:
        if not self._enabled:
            return None
        now = self._clock()
        with self._lock:
            entry = self._entries.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._entries[key]
                return None
            self._entries.move_to_end(key)
            return copy.deepcopy(value)

    def set(self, key: str, result: dict[str, Any]) -> bool:
        if not self._enabled:
            return False
        if result.get("status") not in _CACHEABLE_STATUSES:
            return False
        expires_at = self._clock() + self._ttl_seconds
        stored = copy.deepcopy(result)
        with self._lock:
            if key in self._entries:
                self._entries.move_to_end(key)
            self._entries[key] = (expires_at, stored)
            while len(self._entries) > self._max_entries:
                self._entries.popitem(last=False)
        return True

    def clear(self) -> None:
        with self._lock:
            self._entries.clear()


solver_cache = SolverResultCache(
    max_entries=int(os.getenv("SOLVER_CACHE_MAX_ENTRIES", "64")),
    ttl_seconds=float(os.getenv("SOLVER_CACHE_TTL_SECONDS", "600")),
    enabled=_read_bool_env("SOLVER_CACHE_ENABLED", True),
)
