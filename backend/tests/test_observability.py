import json
import logging

import pytest

import observability


def request_logs(caplog):
    return [json.loads(r.getMessage()) for r in caplog.records if r.name == "api.requests"]


def test_health_reports_database_ok(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "database": "ok"}


def test_health_is_503_when_the_database_is_down(client, monkeypatch):
    class BrokenEngine:
        def connect(self):
            raise ConnectionError("db down")

    monkeypatch.setattr(observability, "engine", BrokenEngine())
    r = client.get("/health")
    assert r.status_code == 503
    assert r.json() == {"status": "error", "database": "unreachable"}


def test_every_response_gets_a_unique_request_id(client):
    first = client.get("/health").headers["X-Request-ID"]
    second = client.get("/health").headers["X-Request-ID"]
    assert first and second and first != second


def test_a_safe_incoming_request_id_is_kept(client):
    r = client.get("/health", headers={"X-Request-ID": "trace-abc.123"})
    assert r.headers["X-Request-ID"] == "trace-abc.123"


@pytest.mark.parametrize("bad", ["has spaces", "line\\nbreak", "x" * 65, '{"inject": 1}'])
def test_an_unsafe_incoming_request_id_is_replaced(client, bad):
    r = client.get("/health", headers={"X-Request-ID": bad})
    assert r.headers["X-Request-ID"] != bad
    assert len(r.headers["X-Request-ID"]) == 32


def test_each_request_is_logged_as_one_json_line(client, auth, add_expense, caplog):
    expense = add_expense(title="Coffee")
    caplog.clear()
    with caplog.at_level(logging.INFO, logger="api.requests"):
        r = client.get(f"/expenses/{expense['id']}?token=secret", headers=auth)

    [line] = request_logs(caplog)
    assert line["event"] == "request"
    assert line["request_id"] == r.headers["X-Request-ID"]
    assert line["method"] == "GET"
    assert line["path"] == f"/expenses/{expense['id']}"
    assert line["route"] == "/expenses/{expense_id}"
    assert line["status"] == 200
    assert isinstance(line["duration_ms"], float) and line["duration_ms"] >= 0
    raw = caplog.records[-1].getMessage()
    assert "secret" not in raw and "Bearer" not in raw


def test_errors_are_logged_with_their_status(client, auth, caplog):
    with caplog.at_level(logging.INFO, logger="api.requests"):
        client.get("/expenses/999999", headers=auth)
        client.get("/expenses/")
        client.get("/no-such-page")
    statuses = [(l["path"], l["status"]) for l in request_logs(caplog)]
    assert statuses == [("/expenses/999999", 404), ("/expenses/", 401), ("/no-such-page", 404)]


def test_unhandled_exceptions_are_logged_as_500(client, auth, monkeypatch, caplog):
    import routers.budgets as budgets

    def boom(*a, **k):
        raise RuntimeError("kaboom")

    monkeypatch.setattr(budgets, "budget_statuses", boom)
    with caplog.at_level(logging.INFO, logger="api.requests"), pytest.raises(RuntimeError):
        client.get("/budgets/", headers=auth)
    assert request_logs(caplog)[-1]["status"] == 500
