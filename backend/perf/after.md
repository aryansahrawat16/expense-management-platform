# API latency: after

Run 2026-12-01 with `perf/load_test.py`: 200 sequential requests per endpoint after 10 warm-up requests,
one user with 2,280 expenses over 2 years (`perf/seed.py`), PostgreSQL, uvicorn with 1 worker, all on one laptop.

| Endpoint | Path | p50 (ms) | p95 (ms) | Response size |
|---|---|---|---|---|
| Expenses list | `/expenses/` | 2.8 | 3.0 | 9 KB |
| Dashboard | `/expenses/dashboard` | 2.5 | 2.7 | 1 KB |
| Trends | `/insights/trends` | 2.3 | 2.6 | 1 KB |
| Budgets | `/budgets/` | 2.2 | 2.3 | 1 KB |
| Forecast | `/insights/forecast` | 2.4 | 2.5 | 0 KB |

## What changed

`/expenses/` was the slowest endpoint. It runs one indexed query that takes about 0.4 ms (`EXPLAIN ANALYZE`) and has no N+1, so the database wasn't the issue. The time went into returning every expense the user has ever entered. For 2,280 rows that meant building ORM objects (about 7 ms), Pydantic validation (5 ms) and JSON encoding (5 ms), and a 400 KB response that grows with the account's history.

- `/expenses/` now returns 50 rows at a time (`limit` up to 500, `offset`). The count and sum of the whole filtered list come back in `X-Total-Count` and `X-Total-Amount`, worked out with SQL `COUNT`/`SUM`. The Expenses page has a "Show more" button.
- `/expenses/dashboard` had the same problem on a smaller scale. It loaded every row into Python just to add them up. It now uses SQL `SUM`/`COUNT` with `GROUP BY category`.

Both runs used the same script and data. The script hits `/expenses/` with the default page size, which is what the Expenses page requests.
