"""Calls the main read endpoints N times each and records p50/p95 latency.

    python perf/load_test.py http://localhost:8010 perf/before.md
"""
import statistics
import sys
import time
from datetime import date
from pathlib import Path

import httpx

ENDPOINTS = [
    ("Expenses list", "/expenses/"),
    ("Dashboard", "/expenses/dashboard"),
    ("Trends", "/insights/trends"),
    ("Budgets", "/budgets/"),
    ("Forecast", "/insights/forecast"),
]
RUNS, WARMUP = 200, 10


def percentile(values, pct):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(pct / 100 * (len(ordered) - 1)))]


def main(base, out):
    with httpx.Client(base_url=base, timeout=30) as client:
        token = client.post("/auth/login", data={"username": "perf@example.com", "password": "perf-pass-123"}).json()["access_token"]
        client.headers["Authorization"] = f"Bearer {token}"
        rows = []
        for name, path in ENDPOINTS:
            for _ in range(WARMUP):
                client.get(path).raise_for_status()
            times = []
            for _ in range(RUNS):
                start = time.perf_counter()
                r = client.get(path)
                times.append((time.perf_counter() - start) * 1000)
                r.raise_for_status()
            size = len(r.content)
            rows.append((name, path, statistics.median(times), percentile(times, 95), size))
            print(f"{name:<14} p50 {rows[-1][2]:7.1f} ms   p95 {rows[-1][3]:7.1f} ms   {size:,} bytes")
        listing = client.get("/expenses/")
        expense_count = int(listing.headers.get("X-Total-Count", len(listing.json())))

    lines = [
        f"# API latency: {Path(out).stem}", "",
        f"Run {date.today()} with `perf/load_test.py`: {RUNS} sequential requests per endpoint after {WARMUP} warm-up requests,",
        f"one user with {expense_count:,} expenses over 2 years (`perf/seed.py`), PostgreSQL, uvicorn with 1 worker, all on one laptop.", "",
        "| Endpoint | Path | p50 (ms) | p95 (ms) | Response size |", "|---|---|---|---|---|",
        *[f"| {n} | `{p}` | {p50:.1f} | {p95:.1f} | {size / 1024:,.0f} KB |" for n, p, p50, p95, size in rows], "",
    ]
    Path(out).write_text("\n".join(lines))
    print(f"saved {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
