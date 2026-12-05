"""In-process execution metrics and history for the local AI Engine."""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, asdict
from threading import Lock
import time

MAX_HISTORY = 250


@dataclass(frozen=True)
class ExecutionRecord:
    route: str
    duration_ms: float
    ok: bool
    timestamp: float
    detail: str | None = None


class ExecutionMonitor:
    def __init__(self) -> None:
        self._lock = Lock()
        self._history: deque[ExecutionRecord] = deque(maxlen=MAX_HISTORY)
        self._routes: dict[str, dict[str, float]] = {}

    def record(
        self,
        route: str,
        duration_ms: float,
        *,
        ok: bool = True,
        detail: str | None = None,
    ) -> None:
        with self._lock:
            self._history.appendleft(
                ExecutionRecord(
                    route=route,
                    duration_ms=round(float(duration_ms), 3),
                    ok=ok,
                    timestamp=time.time(),
                    detail=detail,
                )
            )
            bucket = self._routes.setdefault(
                route,
                {"count": 0.0, "errors": 0.0, "total_ms": 0.0},
            )
            bucket["count"] += 1
            bucket["total_ms"] += duration_ms
            if not ok:
                bucket["errors"] += 1

    def summary(self) -> dict:
        with self._lock:
            routes = {
                route: {
                    "count": int(values["count"]),
                    "errors": int(values["errors"]),
                    "avgLatencyMs": round(
                        values["total_ms"] / values["count"],
                        3,
                    )
                    if values["count"]
                    else 0.0,
                }
                for route, values in self._routes.items()
            }
            total = int(sum(item["count"] for item in routes.values()))
            errors = int(sum(item["errors"] for item in routes.values()))
            avg = (
                round(
                    sum(self._routes[r]["total_ms"] for r in self._routes)
                    / max(total, 1),
                    3,
                )
                if total
                else 0.0
            )
            return {
                "requestsTotal": total,
                "errorsTotal": errors,
                "errorRate": round(errors / total, 4) if total else 0.0,
                "avgLatencyMs": avg,
                "routes": routes,
            }

    def history(self, limit: int = 50) -> list[dict]:
        limit = max(1, min(limit, MAX_HISTORY))
        with self._lock:
            return [
                asdict(record)
                for record in list(self._history)[:limit]
            ]


monitor = ExecutionMonitor()