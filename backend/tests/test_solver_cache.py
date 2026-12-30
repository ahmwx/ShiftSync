"""Tests for the bounded SHA-256 CP-SAT solver result cache."""

from __future__ import annotations

from schemas.api_models import GenerationPayload
from services.solver_cache import SolverResultCache, compute_payload_hash


def _sample_payload(*, seed: int | None = None, max_time: float = 10.0) -> GenerationPayload:
    return GenerationPayload.model_validate(
        {
            "college_settings": {
                "days_active": ["Mon", "Tue"],
                "time_slots": [9, 10],
                "lunch_slot": {"Mon": 12, "Tue": 12},
                "solver_preferences": {
                    "random_seed": seed,
                    "max_time_seconds": max_time,
                },
            },
            "rooms_config": {
                "rooms": [{"id": "r1", "type": "Classroom", "capacity": 60}]
            },
            "faculty": [
                {
                    "id": "f1",
                    "name": "Prof. A",
                    "shift": [9, 10],
                    "max_load_hrs": 4,
                    "workload": [
                        {
                            "id": "w1",
                            "subject": "Math",
                            "type": "Theory",
                            "hours": 1,
                            "target_groups": ["CS-A"],
                        }
                    ],
                }
            ],
        }
    )


def test_compute_payload_hash_is_deterministic_and_sensitive() -> None:
    p1 = _sample_payload(seed=42)
    p2 = _sample_payload(seed=42)
    p3 = _sample_payload(seed=99)

    assert compute_payload_hash(p1) == compute_payload_hash(p2)
    assert len(compute_payload_hash(p1)) == 64
    assert compute_payload_hash(p1) != compute_payload_hash(p3)


def test_cache_stores_copies_and_only_cacheable_statuses() -> None:
    cache = SolverResultCache(max_entries=4, ttl_seconds=60.0)
    success = {"status": "success", "schedule": [{"subject": "Math"}]}
    assert cache.set("k1", success) is True
    assert cache.set("k2", {"status": "infeasible"}) is False
    assert cache.set("k3", {"status": "timeout"}) is False
    assert cache.set("k4", {"status": "model_invalid"}) is False

    success["schedule"].append({"subject": "Mutated"})
    fetched = cache.get("k1")
    assert fetched is not None
    assert fetched["schedule"] == [{"subject": "Math"}]
    assert cache.get("k2") is None


def test_cache_enforces_lru_eviction_and_ttl_expiry() -> None:
    now = [100.0]
    cache = SolverResultCache(max_entries=2, ttl_seconds=10.0, clock=lambda: now[0])
    assert cache.set("a", {"status": "success", "id": "a"}) is True
    assert cache.set("b", {"status": "success_with_overflow", "id": "b"}) is True

    # Touch "a" so "b" becomes least recently used
    assert cache.get("a") is not None
    assert cache.set("c", {"status": "success", "id": "c"}) is True
    assert cache.get("b") is None
    assert cache.get("a") is not None
    assert cache.get("c") is not None

    # Advance clock past TTL
    now[0] += 11.0
    assert cache.get("a") is None
    assert cache.get("c") is None
