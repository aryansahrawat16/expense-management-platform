import numpy as np
import torch
from torch import nn

WINDOW = 6
N_FEATURES = WINDOW + 2


def make_features(history, target_month):
    """history: (n, 6) monthly totals, oldest first. target_month: (n,) values 1-12.

    Each row is divided by its own average so every user looks the same size to the model.
    Returns (features (n, 8) float32, scale (n,)). Prediction in dollars = model output * scale.
    """
    history = np.asarray(history, dtype=np.float64)
    scale = history.mean(axis=1)
    angle = 2 * np.pi * np.asarray(target_month, dtype=np.float64) / 12
    features = np.column_stack([history / scale[:, None], np.sin(angle), np.cos(angle)])
    return features.astype(np.float32), scale


class ForecastMLP(nn.Module):
    def __init__(self, hidden=32):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(N_FEATURES, hidden), nn.ReLU(),
            nn.Linear(hidden, hidden), nn.ReLU(),
            nn.Linear(hidden, 1),
        )

    def forward(self, x):
        return self.net(x).squeeze(-1)
