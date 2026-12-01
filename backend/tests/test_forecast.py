from datetime import date

import pytest

import forecast
from stats import shift_month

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



def add_months(add_expense, amounts, headers=None):
    """One expense per complete month, ending last month."""
    today = date.today()
    for offset, amount in zip(range(len(amounts), 0, -1), amounts):
        add_expense(headers=headers, amount=amount, date=shift_month(today, -offset))


def test_endpoint_returns_null_without_six_months(client, auth, add_expense):
    r = client.get("/insights/forecast", headers=auth)
    assert r.status_code == 200
    assert r.json() == {"month": date.today().strftime("%Y-%m"), "predicted_total": None}

    add_months(add_expense, [900.0, 1000.0, 1100.0, 950.0, 1050.0])
    assert client.get("/insights/forecast", headers=auth).json()["predicted_total"] is None


def test_endpoint_uses_last_six_complete_months(client, auth, add_expense):
    amounts = [900.0, 1000.0, 1100.0, 950.0, 1050.0, 1200.0]
    add_months(add_expense, amounts)
    add_expense(amount=5000)  # this month is still in progress and shouldn't be used

    body = client.get("/insights/forecast", headers=auth).json()
    assert body["month"] == date.today().strftime("%Y-%m")
    assert body["predicted_total"] == round(forecast.predict(amounts, date.today().month), 2)


def test_endpoint_only_sees_your_own_data(client, auth, make_user, add_expense):
    add_months(add_expense, [1000.0] * 6)
    other = make_user(email="other@example.com")
    assert client.get("/insights/forecast", headers=other).json()["predicted_total"] is None
    assert client.get("/insights/forecast").status_code == 401
