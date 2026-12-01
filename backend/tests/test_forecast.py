import pytest

import forecast

FLAT = [1000.0] * 6


@pytest.mark.parametrize("check", forecast.WEIGHTS["checks"])
def test_matches_torch_predictions(check):
    # reference outputs were computed with torch when the weights were exported
    assert forecast.predict(check["history"], check["target_month"]) == pytest.approx(check["prediction"], abs=0.01)


def test_flat_history_stays_close_outside_december():
    for month in (1, 3, 6, 9, 11):
        assert forecast.predict(FLAT, month) == pytest.approx(1000, rel=0.05)


def test_learned_seasonality():
    june = forecast.predict(FLAT, 6)
    assert forecast.predict(FLAT, 12) > june * 1.15
    assert forecast.predict(FLAT, 7) > june


def test_one_off_spike_is_mostly_ignored():
    spiky = [1000, 1000, 3000, 1000, 1000, 1000]
    assert forecast.predict(spiky, 6) < sum(spiky) / 6 - 150


def test_scale_free():
    assert forecast.predict([v * 4 for v in FLAT], 6) == pytest.approx(4 * forecast.predict(FLAT, 6))


@pytest.mark.parametrize("history", [FLAT[:5], FLAT + [1000], [1000, 0, 1000, 1000, 1000, 1000]])
def test_needs_six_months_of_spending(history):
    assert forecast.predict(history, 6) is None
