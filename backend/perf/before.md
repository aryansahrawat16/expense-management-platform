# API latency: before

Run 2026-12-01 with `perf/load_test.py`: 200 sequential requests per endpoint after 10 warm-up requests,
one user with 2,280 expenses over 2 years (`perf/seed.py`), PostgreSQL, uvicorn with 1 worker, all on one laptop.

| Endpoint | Path | p50 (ms) | p95 (ms) | Response size |
|---|---|---|---|---|
| Expenses list | `/expenses/` | 23.2 | 58.4 | 392 KB |
| Dashboard | `/expenses/dashboard` | 14.2 | 49.3 | 1 KB |
| Trends | `/insights/trends` | 3.2 | 3.6 | 1 KB |
| Budgets | `/budgets/` | 2.8 | 3.1 | 1 KB |
| Forecast | `/insights/forecast` | 3.1 | 3.4 | 0 KB |
