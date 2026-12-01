import json
import math
from pathlib import Path

# trained in ml/train.py and exported as plain JSON, so the API doesn't need torch or numpy
WEIGHTS = json.loads((Path(__file__).parent / "forecast_weights.json").read_text())
WINDOW = WEIGHTS["window"]


def features(history: list[float], target_month: int) -> tuple[list[float], float]:
    scale = sum(history) / len(history)
    angle = 2 * math.pi * target_month / 12
    return [v / scale for v in history] + [math.sin(angle), math.cos(angle)], scale


def forward(x: list[float]) -> float:
    layers = WEIGHTS["layers"]
    for i, layer in enumerate(layers):
        x = [b + sum(w * v for w, v in zip(row, x)) for row, b in zip(layer["weight"], layer["bias"])]
        if i < len(layers) - 1:
            x = [max(0.0, v) for v in x]
    return x[0]


def predict(history: list[float], target_month: int) -> float | None:
    """history is the last 6 monthly totals, oldest first. Needs spending in all 6 months."""
    if len(history) != WINDOW or min(history) <= 0:
        return None
    x, scale = features(history, target_month)
    return max(0.0, forward(x) * scale)
