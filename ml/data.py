import numpy as np

START_MONTH = 1  # data starts in January


def calendar_months(n_months):
    return (np.arange(n_months) + START_MONTH - 1) % 12 + 1


def generate(n_users=400, n_months=48, seed=42):
    """Returns (totals, months): totals is (n_users, n_months) in dollars, months is 1-12 for each column."""
    rng = np.random.default_rng(seed)
    months = calendar_months(n_months)
    t = np.arange(n_months)

    base = rng.lognormal(np.log(1600), 0.45, n_users)
    bill_share = rng.uniform(0.2, 0.5, n_users)
    bills = base * bill_share

    growth = rng.normal(0.03, 0.05, n_users)
    trend = (1 + growth[:, None]) ** (t[None, :] / 12)

    december = rng.uniform(0.15, 0.6, n_users)
    summer = rng.uniform(0.0, 0.15, n_users)
    season = 1 + december[:, None] * (months == 12) + summer[:, None] * np.isin(months, [7, 8])

    noise_sd = rng.uniform(0.06, 0.18, n_users)
    noise = rng.lognormal(0, noise_sd[:, None], (n_users, n_months))

    variable = (base * (1 - bill_share))[:, None] * trend * season * noise

    big = rng.random((n_users, n_months)) < 0.04
    one_offs = np.where(big, base[:, None] * rng.uniform(0.5, 2.5, (n_users, n_months)), 0.0)

    totals = bills[:, None] + variable + one_offs
    return np.round(totals, 2), months


if __name__ == "__main__":
    totals, months = generate()
    print(f"{totals.shape[0]} users x {totals.shape[1]} months")
    print(f"monthly total: median ${np.median(totals):,.0f}, 5th pct ${np.percentile(totals, 5):,.0f}, "
          f"95th pct ${np.percentile(totals, 95):,.0f}")
    ratio = totals / totals.mean(axis=1, keepdims=True)
    print("average spend vs the user's own average, by calendar month:")
    for m in range(1, 13):
        print(f"  {m:2d}: {ratio[:, months == m].mean():.3f}")
    print("first 3 users, first 12 months:")
    for row in totals[:3]:
        print("  " + " ".join(f"{v:7.0f}" for v in row[:12]))
