import copy
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

from data import generate
from model import WINDOW, ForecastMLP, make_features

HERE = Path(__file__).parent
EXPORT_PATH = HERE.parent / "backend" / "forecast_weights.json"

DATA_SEED = 42
N_USERS, N_MONTHS = 400, 48
SEEDS = [0, 1, 2, 3, 4]
TRAIN_FRAC, VAL_FRAC = 0.70, 0.15
MAX_EPOCHS, PATIENCE = 300, 20
BATCH, LR = 256, 1e-3
EXPORT_SEED = 0


def split_users(seed):
    order = np.random.default_rng(seed).permutation(N_USERS)
    n_train, n_val = int(TRAIN_FRAC * N_USERS), int(VAL_FRAC * N_USERS)
    return order[:n_train], order[n_train:n_train + n_val], order[n_train + n_val:]


def windows(totals, months, users):
    """Every (6 months of history -> next month) example for the given users."""
    hist, target, target_month = [], [], []
    for u in users:
        for t in range(WINDOW, totals.shape[1]):
            hist.append(totals[u, t - WINDOW:t])
            target.append(totals[u, t])
            target_month.append(months[t])
    return np.array(hist), np.array(target), np.array(target_month)


class Examples:
    def __init__(self, totals, months, users):
        self.hist, self.target, self.target_month = windows(totals, months, users)
        X, self.scale = make_features(self.hist, self.target_month)
        self.X = torch.from_numpy(X)
        self.y = torch.from_numpy((self.target / self.scale).astype(np.float32))


def train_one(train, val, seed):
    torch.manual_seed(seed)
    model = ForecastMLP()
    opt = torch.optim.Adam(model.parameters(), lr=LR)
    loss_fn = nn.L1Loss()
    shuffle = torch.Generator().manual_seed(seed)

    best_loss, best_state, best_epoch, waited = float("inf"), None, 0, 0
    for epoch in range(1, MAX_EPOCHS + 1):
        model.train()
        order = torch.randperm(len(train.X), generator=shuffle)
        for i in range(0, len(order), BATCH):
            idx = order[i:i + BATCH]
            opt.zero_grad()
            loss_fn(model(train.X[idx]), train.y[idx]).backward()
            opt.step()

        model.eval()
        with torch.no_grad():
            val_loss = loss_fn(model(val.X), val.y).item()
        if val_loss < best_loss - 1e-5:
            best_loss, best_state, best_epoch, waited = val_loss, copy.deepcopy(model.state_dict()), epoch, 0
        else:
            waited += 1
            if waited >= PATIENCE:
                break

    model.load_state_dict(best_state)
    return model, best_epoch, best_loss


def predict_dollars(model, ex):
    model.eval()
    with torch.no_grad():
        return model(ex.X).numpy().astype(np.float64) * ex.scale


def score(pred, actual):
    err = np.abs(pred - actual)
    return {"mae": float(err.mean()), "mape": float((err / actual).mean() * 100)}


def baseline_preds(hist):
    return {
        "last_month": hist[:, -1],
        "avg_3": hist[:, -3:].mean(axis=1),
        "avg_6": hist.mean(axis=1),
    }


def run_seed(totals, months, seed):
    train_users, val_users, test_users = split_users(seed)
    train, val, test = (Examples(totals, months, u) for u in (train_users, val_users, test_users))
    model, epoch, val_loss = train_one(train, val, seed)

    preds = {"model": predict_dollars(model, test), **baseline_preds(test.hist)}
    results = {name: score(p, test.target) for name, p in preds.items()}
    best = min(baseline_preds(test.hist), key=lambda name: results[name]["mae"])
    improvement = (results[best]["mae"] - results["model"]["mae"]) / results[best]["mae"] * 100

    dec = test.target_month == 12
    by_month = {
        name: {"december_mae": float(np.abs(preds[name] - test.target)[dec].mean()),
               "other_months_mae": float(np.abs(preds[name] - test.target)[~dec].mean())}
        for name in ("model", best)
    }

    run = {
        "seed": seed,
        "users": {"train": len(train_users), "val": len(val_users), "test": len(test_users)},
        "examples": {"train": len(train.X), "val": len(val.X), "test": len(test.X)},
        "best_epoch": epoch,
        "val_l1": val_loss,
        "test": results,
        "best_baseline": best,
        "improvement_pct": improvement,
        "december_split": by_month,
    }
    return run, model, test


def export(model, test, run):
    """Write the weights as plain JSON so the backend can run the model without torch."""
    layers = [m for m in model.net if isinstance(m, nn.Linear)]
    payload_layers = [{"weight": np.round(l.weight.detach().numpy().astype(np.float64), 6).tolist(),
                       "bias": np.round(l.bias.detach().numpy().astype(np.float64), 6).tolist()}
                      for l in layers]

    # reload the rounded weights so the reference predictions match what the backend will compute
    with torch.no_grad():
        for l, p in zip(layers, payload_layers):
            l.weight.copy_(torch.tensor(p["weight"]))
            l.bias.copy_(torch.tensor(p["bias"]))

    rng = np.random.default_rng(0)
    picks = rng.choice(len(test.X), 6, replace=False)
    hist = np.vstack([test.hist[picks], np.full((2, WINDOW), 1000.0)])
    target_month = np.concatenate([test.target_month[picks], [6, 12]])
    X, scale = make_features(hist, target_month)
    with torch.no_grad():
        out = model(torch.from_numpy(X)).numpy().astype(np.float64) * scale
    checks = [{"history": h.tolist(), "target_month": int(m), "prediction": round(float(p), 4)}
              for h, m, p in zip(hist, target_month, out)]

    EXPORT_PATH.write_text(json.dumps({
        "window": WINDOW,
        "trained_on": "synthetic data from ml/data.py",
        "seed": run["seed"],
        "test_mae": round(run["test"]["model"]["mae"], 2),
        "layers": payload_layers,
        "checks": checks,
    }, separators=(",", ":")) + "\n")


def summarize(runs):
    def spread(values):
        return {"mean": round(float(np.mean(values)), 2), "min": round(float(np.min(values)), 2),
                "max": round(float(np.max(values)), 2)}

    methods = ["model", "last_month", "avg_3", "avg_6"]
    summary = {m: {k: spread([r["test"][m][k] for r in runs]) for k in ("mae", "mape")} for m in methods}
    summary["improvement_pct"] = spread([r["improvement_pct"] for r in runs])
    summary["best_baseline_by_seed"] = [r["best_baseline"] for r in runs]
    return summary


def print_table(summary):
    names = {"model": "MLP (ours)", "last_month": "Last month", "avg_3": "Avg of last 3", "avg_6": "Avg of last 6"}
    print(f"\nTest users only, mean over {len(SEEDS)} seeds (min to max)\n")
    print(f"{'Method':<15}{'MAE ($)':>28}{'MAPE (%)':>26}")
    for key, label in names.items():
        mae, mape = summary[key]["mae"], summary[key]["mape"]
        print(f"{label:<15}{mae['mean']:>12.2f} ({mae['min']:.2f} to {mae['max']:.2f})"
              f"{mape['mean']:>10.2f} ({mape['min']:.2f} to {mape['max']:.2f})")
    imp = summary["improvement_pct"]
    print(f"\nMAE improvement over the best baseline: {imp['mean']:.1f}% ({imp['min']:.1f}% to {imp['max']:.1f}%)")


def main():
    totals, months = generate(N_USERS, N_MONTHS, DATA_SEED)
    runs = []
    for seed in SEEDS:
        run, model, test = run_seed(totals, months, seed)
        runs.append(run)
        print(f"seed {seed}: stopped at epoch {run['best_epoch']}, model MAE ${run['test']['model']['mae']:.2f}, "
              f"best baseline ({run['best_baseline']}) ${run['test'][run['best_baseline']]['mae']:.2f}, "
              f"improvement {run['improvement_pct']:.1f}%")
        if seed == EXPORT_SEED:
            export(model, test, run)

    summary = summarize(runs)
    print_table(summary)
    (HERE / "metrics.json").write_text(json.dumps({
        "data": {"users": N_USERS, "months": N_MONTHS, "data_seed": DATA_SEED, "source": "synthetic (ml/data.py)"},
        "split": {"train": TRAIN_FRAC, "val": VAL_FRAC, "test": round(1 - TRAIN_FRAC - VAL_FRAC, 2), "by": "user"},
        "training": {"loss": "L1 on scaled target", "optimizer": "Adam", "lr": LR, "batch": BATCH,
                     "max_epochs": MAX_EPOCHS, "patience": PATIENCE},
        "seeds": SEEDS,
        "exported_seed": EXPORT_SEED,
        "summary": summary,
        "runs": runs,
    }, indent=2) + "\n")
    print(f"\nsaved {HERE / 'metrics.json'} and {EXPORT_PATH}")


if __name__ == "__main__":
    main()
