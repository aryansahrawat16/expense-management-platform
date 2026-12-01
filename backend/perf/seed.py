"""Creates perf@example.com with 2 years of expenses, budgets and recurring bills.

    DATABASE_URL=postgresql://... python perf/seed.py
"""
import os
import random
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("SECRET_KEY", "perf")

from auth import hash_password  # noqa: E402
from database import Base, SessionLocal, engine  # noqa: E402
import models  # noqa: E402

EMAIL, PASSWORD = "perf@example.com", "perf-pass-123"
SPEND = [  # category, chance per day, typical amount
    ("Food & Dining", 0.9, 22), ("Transportation", 0.45, 14), ("Shopping", 0.25, 45),
    ("Entertainment", 0.2, 30), ("Health & Medical", 0.06, 40), ("Travel", 0.02, 300),
    ("Education", 0.03, 80), ("Other", 0.1, 18),
]


def main():
    Base.metadata.create_all(bind=engine)
    rng = random.Random(1)
    db = SessionLocal()
    old = db.query(models.User).filter_by(email=EMAIL).first()
    if old:
        db.delete(old)
        db.commit()

    user = models.User(email=EMAIL, name="Perf User", hashed_password=hash_password(PASSWORD))
    db.add(user)
    db.flush()

    today = date.today()
    start = today - timedelta(days=730)
    rows = []
    for i in range(731):
        d = start + timedelta(days=i)
        for category, chance, typical in SPEND:
            for _ in range(2 if rng.random() < chance * 0.3 else 1 if rng.random() < chance else 0):
                rows.append(models.Expense(title=f"{category} purchase", amount=round(rng.lognormvariate(0, 0.5) * typical, 2),
                                           category=category, date=d, notes="", owner_id=user.id))
    db.add_all(rows)

    for category, limit in [("Food & Dining", 700), ("Transportation", 250), ("Shopping", 400),
                            ("Entertainment", 200), ("Health & Medical", 100)]:
        db.add(models.Budget(owner_id=user.id, category=category, monthly_limit=limit))

    for title, amount, category, freq in [("Rent", 1450, "Housing", "monthly"), ("Phone", 65, "Utilities", "monthly"),
                                          ("Hydro", 90, "Utilities", "monthly"), ("Gym", 15, "Health & Medical", "weekly")]:
        db.add(models.RecurringExpense(owner_id=user.id, title=title, amount=amount, category=category, notes="",
                                       frequency=freq, anchor_day=start.day, next_date=start, active=True))
    db.commit()
    print(f"seeded {EMAIL}: {len(rows)} expenses over 2 years, 5 budgets, 4 recurring bills")


if __name__ == "__main__":
    main()
