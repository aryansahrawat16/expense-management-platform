# Expense Management Platform

[![CI](https://github.com/aryansahrawat16/expense-management-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/aryansahrawat16/expense-management-platform/actions/workflows/ci.yml)

Personal finance app for tracking spending. You can set monthly budgets per category, see how this month compares to last month, add recurring bills, import a bank statement CSV, fill in expenses from a photo of a receipt, and see a forecast of this month's total from a small neural network.

React (Vite, Tailwind, Recharts) frontend, FastAPI + SQLAlchemy backend, PostgreSQL, all run with Docker Compose. Tests are pytest and run on GitHub Actions.

## Running it

You need Docker.

```bash
cp .env.example .env
docker compose up --build
```

Then open http://localhost:5173. The API docs are at http://localhost:8000/docs.

Put a random string in `SECRET_KEY` in `.env` (`python3 -c "import secrets; print(secrets.token_urlsafe(48))"` works). `AI_API_KEY` is optional and only needed for receipt scanning.

## Features

### Dashboard
Totals, spending by category, and a table breakdown. You can filter by category and date range and export whatever you're looking at to CSV. It refreshes every 15 seconds and when you switch back to the tab.

### Budgets
Set a monthly limit for a category and it shows a progress bar for the current month. At 80% it turns yellow, over 100% it turns red and shows a banner on the dashboard. The totals are calculated with a `GROUP BY` query instead of looping in Python.

### Trends
Shows a line chart of the last 6 months and how this month compares to last month. It also guesses where the month will end up based on what you've spent so far, and lists which categories went up or down the most.

### Spending forecast
The Trends panel shows a forecast for the current month, made by a small PyTorch model. It's trained on **synthetic data**, not real spending, since I don't have a dataset of real people's monthly totals. So the numbers below show the model learns the patterns I built into the data. They don't prove how it would do on real people.

**Data** (`ml/data.py`): 400 fake users over 48 months, generated from a fixed seed. Each user gets:
- a base spending level (lognormal, median around $1,600 a month)
- fixed bills that are 20 to 50% of that and never change
- a slow trend of roughly -7% to +13% a year
- a December spike of 15 to 60% and a smaller July/August bump of up to 15%
- month to month noise
- about a 4% chance each month of a one-off purchase worth 0.5 to 2.5 times their base

**Model** (`ml/model.py`): an MLP with two hidden layers of 32 (1,377 weights). The inputs are the last 6 monthly totals divided by their own average, plus sin and cos of the month being predicted. It predicts next month as a multiple of that average, which gets multiplied back into dollars. Dividing by the average means a $900/month user and a $4,000/month user look the same to the model, so it doesn't matter that real users won't match the synthetic spending levels.

**Training and testing** (`ml/train.py`): every user gives 42 examples (months 1 to 6 predict month 7, months 2 to 7 predict month 8, and so on). Users are split 70/15/15 into train, validation and test, so nobody in the test set is seen during training. Training uses L1 loss and Adam, and stops once validation loss hasn't improved for 20 epochs. The baselines are scored on the same test examples. I ran 5 seeds, each with a different user split and starting weights.

Results on the test users, mean over 5 seeds (min to max in brackets):

| Method | MAE | MAPE |
|---|---|---|
| MLP | **$249.73** ($218 to $282) | **9.5%** (8.9 to 10.3) |
| Last month | $421.01 ($369 to $476) | 18.2% (17.0 to 20.1) |
| Average of last 3 months | $373.35 ($327 to $419) | 15.8% (14.9 to 17.3) |
| Average of last 6 months | $341.61 ($295 to $382) | 14.4% (13.6 to 15.7) |

That's 26.9% lower MAE than the best baseline (the 6 month average), between 25.9% and 30.2% depending on the seed. The gain isn't only December. The model also does better in the other months, mostly because it learned that a one-off purchase in the window usually doesn't repeat, while an average gets pulled up by it. Full numbers per seed are in `ml/metrics.json`.

**In the app:** the trained weights are exported to `backend/forecast_weights.json`, and `backend/forecast.py` does the forward pass in plain Python, so the API doesn't need torch or numpy. `GET /insights/forecast` uses the 6 complete months before the current one, since the current month isn't over yet, and returns `null` if any of those months has no spending. The tests check that the plain Python version matches predictions torch made when the weights were exported.

To retrain (needs Python 3.10 or newer):

```bash
cd ml
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python train.py
```

This rewrites `ml/metrics.json` and `backend/forecast_weights.json`. It takes about 30 seconds on a laptop CPU.

### Recurring expenses
Weekly, monthly or yearly charges (Spotify, rent, gym, etc). There's no cron job. When you load a page the backend checks for anything that's due and adds it, so it still works if the server was asleep for a few days.

A couple of things that took some thought:

- Monthly charges keep their original day. Something that starts on Jan 31 goes to Feb 28 and then back to Mar 31 instead of staying on the 28th. The original day is stored in `anchor_day`.
- The due rows are locked with `SELECT ... FOR UPDATE` so two requests at the same time can't create the same charge twice.
- If you pause something and resume it later, it skips the months it was paused.

### Bank CSV import
Upload the CSV you download from your bank. The tests cover RBC and TD style exports, and other banks should work as long as their columns have normal names like Date and Amount. It looks for the date, description and amount columns by name, or assumes the TD layout if there's no header row. It handles both a single amount column and separate debit/credit columns.

Deposits and refunds get skipped. Each transaction gets a category from what you picked for that merchant before, or from a keyword list of about 130 store names and words like "pizza" or "pharmacy". If nothing matches it goes in "Other". Rows that match an expense you already have get flagged as possible duplicates and are unchecked. You go through everything on a review screen before it saves.

For dates, it picks the one format that works for every row in the file, so something like 03/04/2026 isn't read as March in one row and April in another.

### Receipt scanning
On the Add Expense page you can upload a photo of a receipt. The backend sends it to an AI vision model and gets back the store, total, date and category. The response has to match a Pydantic model and the category has to be one of the app's categories. It only fills in the form, so you can fix anything before saving.

The upload is checked by its file header (not just the extension) and limited to 5 MB. If there's no API key the button just doesn't show up.

### Receipt scanner evals
`evals/receipts/` has a test set and a scoring script for the scanner. **It hasn't been run against the real model yet**, since each run calls a paid API (roughly $0.65 to $2.78 for the 50 receipts). So there are no accuracy numbers here, just the setup.

**Test set.** `generate.py` draws 50 synthetic receipts with Pillow, each with a label for store, total, date and category. The stores are made up, so the model has to work out the category from what's on the receipt instead of recognizing a brand. They cover all 10 categories and 6 layouts (till slips, restaurant and taxi slips, gas, hotel folios, service invoices and bill payments). Some are made hard on purpose:
- tip lines, suggested tip tables, cash tendered and change, member discounts, and bills that show a previous and remaining balance, so the model has to find the amount actually paid
- dates written six ways (`2026-03-14`, `03/14/2026`, `14/03/2026`, `March 14, 2026`, `14-MAR-26`, `Sat Mar 14 2026`), plus 3 receipts with no date where the right answer is null. Slash dates always use a day of 13 or later, so 03/04 vs 04/03 is never ambiguous.
- 18 clean, 11 rotated (photographed on a table), 11 blurry and 10 low contrast, plus 6 long receipts with 28 to 40 items

10 receipts (20%, picked within each condition) are held out. The script only ever reports totals for them and never saves per receipt details, so they can't be used to tune the prompt.

You can also put your own receipt photos in `evals/receipts/real/` with a `labels.csv` (see the README in that folder). They're scored as their own group and git ignores them.

**Scoring.** `run_eval.py` calls the same `read_receipt` and `to_scan` functions the API uses (`backend/scanner.py`), so it tests the real prompt, schema and post-processing rather than a copy. Each field is scored separately: total has to match to the cent, date exactly, category exactly, and store after lowercasing and removing store numbers and punctuation. It also reports how many responses passed schema validation, and breaks the dev results down by condition, by plain vs tricky totals, and by date format. Results go to `evals/receipts/results.json`, one entry per run, along with the actual cost from the API's token counts.

```bash
cd evals/receipts
python3 -m venv ../.venv && ../.venv/bin/pip install -r requirements.txt
../.venv/bin/python run_eval.py                        # cost estimate only, nothing is sent
../.venv/bin/python run_eval.py --yes --label before   # needs AI_API_KEY in .env
```

CI runs `test_run_eval.py`, which puts the whole pipeline through a fake model (right answers, wrong totals on trap receipts, refusals, invalid JSON) to check the scoring without spending anything.

### Security
- Passwords are hashed with bcrypt and login uses JWT tokens
- Every query filters by the logged in user, and there are tests that check one user can't read or edit another user's data
- CSV exports put a `'` in front of cells starting with `=`, `+`, `-` or `@` so Excel doesn't run them as formulas
- Secrets go in `.env`, which is in `.gitignore`

## Project layout

```
backend/
  main.py          app setup and routers
  models.py        database tables
  schemas.py       request/response models
  auth.py          password hashing and JWT
  recurring.py     recurring charge dates
  stats.py         monthly totals used by budgets and trends
  forecast.py      runs the exported forecast model
  scanner.py       receipt scanning prompt, schema and parsing
  observability.py /health and JSON request logging
  importer.py      bank CSV parsing
  categories.py    categories and merchant keywords
  routers/         endpoints, one file per feature
  perf/            seed data, load test and results
  tests/
ml/
  data.py          synthetic spending data
  model.py         forecast model and input features
  train.py         training, baselines and evaluation
evals/receipts/
  generate.py      draws the labeled test receipts
  run_eval.py      scores the scanner against them
frontend/
  src/pages/
  src/components/
  src/api/         typed client; schema.d.ts is generated from the backend
  e2e/             Playwright flows
  a11y/            Lighthouse and axe audit, before and after
```

## Tests

| Suite | Tests | Runs |
|---|---|---|
| Backend (pytest) | 80 | against Postgres 16 in CI |
| Receipt eval logic (pytest, fake model) | 12 | in CI, no API calls |
| Frontend unit (Vitest + Testing Library) | 40 | jsdom, API mocked |
| End to end (Playwright) | 5 | real backend and production build in Chromium |

```bash
cd backend && pip install -r requirements.txt -r requirements-dev.txt && pytest
cd frontend && npm ci && npm test && npx playwright test
```

Backend tests use SQLite by default. Set `DATABASE_URL` to a Postgres URL to run them on Postgres, which is what CI does.

GitHub Actions runs on every push: backend tests, a strict TypeScript check, the Vitest suite, the Playwright flows, a check that the frontend's API types still match the backend's OpenAPI schema, and a `docker compose build`.

## Accessibility

`frontend/a11y/audit.mjs` runs Lighthouse and axe-core on every page against WCAG 2.2 AA. The average Lighthouse accessibility score went from 90.4 to 100, and axe went from 14 violations on 77 elements to 0. `frontend/a11y/after.md` has the per-page scores and the things I checked by hand with a keyboard.

axe also runs in CI, and any violation fails the build:
- Vitest runs axe on every page and on the import review screen (jsdom, so color contrast is skipped there)
- Playwright runs axe in a real browser at each step of the end-to-end flows, which includes color contrast

## Performance

`GET /health` checks that the database answers. Every request writes one JSON log line with a request id, path, route, status and duration, and the response carries the same id in an `X-Request-ID` header so an error report can be matched to its log line.

`backend/perf/load_test.py` calls the main endpoints 200 times each for a seeded user with 2 years of data (2,280 expenses) on Postgres:

| Endpoint | p95 before | p95 after |
|---|---|---|
| `GET /expenses/` | 58.4 ms | 3.0 ms |
| `GET /expenses/dashboard` | 49.3 ms | 2.7 ms |
| `GET /insights/trends` | 3.6 ms | 2.6 ms |
| `GET /budgets/` | 3.1 ms | 2.3 ms |
| `GET /insights/forecast` | 3.4 ms | 2.5 ms |

The expense list used to return every row the user had ever entered, about 400 KB for this account. The query took 0.4 ms; most of the time went into turning 2,280 rows into objects, validating them and encoding the JSON. It now returns 50 rows at a time and works out the totals in SQL. The dashboard was adding up every row in Python and now uses `SUM`/`GROUP BY`. Full results are in `backend/perf/before.md` and `after.md`. I measured on a laptop, so expect different absolute numbers on other machines.

## Deploying

`render.yaml` sets up the database, API and frontend on Render. In Render go to New, then Blueprint, and pick this repo. It'll ask for `VITE_API_URL` (the API's URL) and `CORS_ORIGINS` (the frontend's URL).

On the free plan the API goes to sleep when it's not being used, so the first request can take up to a minute. Render's free Postgres also expires after a while, so check their current limits.

## Environment variables

| Name | Needed | What it's for |
|---|---|---|
| `SECRET_KEY` | yes | signs login tokens |
| `DATABASE_URL` | yes | Postgres connection (Compose and Render set this) |
| `CORS_ORIGINS` | yes | frontend URL(s) allowed to call the API, comma separated |
| `VITE_API_URL` | yes | API URL the frontend uses, set at build time |
| `AI_API_KEY` | no | turns on receipt scanning |
