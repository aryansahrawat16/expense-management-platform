import base64
import json
from types import SimpleNamespace

import pytest

import run_eval
import scanner

CASES = json.loads((run_eval.HERE / "labels.json").read_text())


class FakeModel:
    """Pretends to be the model: looks up which receipt it was sent and answers from the labels."""

    def __init__(self, answer):
        self.answer = answer
        self.calls = 0
        self.by_image = {base64.standard_b64encode(run_eval.image_bytes(c)).decode(): c for c in CASES}
        self.beta = SimpleNamespace(messages=SimpleNamespace(parse=self.parse))

    def parse(self, **kwargs):
        self.calls += 1
        assert kwargs["output_format"] is scanner.ReceiptFields
        assert kwargs["messages"][0]["content"][1]["text"] == scanner.PROMPT
        case = self.by_image[kwargs["messages"][0]["content"][0]["source"]["data"]]
        return self.answer(case)


def response(case, stop_reason="end_turn", **overrides):
    values = {"merchant": case["store"], "total": case["total"], "date": case["date"],
              "category": case["category"], "summary": "stuff", **overrides}
    return SimpleNamespace(parsed_output=scanner.ReceiptFields(**values), stop_reason=stop_reason,
                           usage=SimpleNamespace(input_tokens=1000, output_tokens=200))


def run(answer):
    fake = FakeModel(answer)
    rows, scores = run_eval.evaluate(fake, CASES, workers=2)
    return fake, run_eval.build_report("test", CASES, rows, scores)


def test_perfect_answers_score_100():
    fake, report = run(lambda c: response(c, merchant=c["store"].upper() + " #0412"))
    assert fake.calls == len(CASES)
    assert report["overall"] == {"n": 50, "total": 100.0, "date": 100.0, "category": 100.0, "store": 100.0,
                                 "all": 100.0, "schema_valid": 100.0}
    assert report["splits"]["dev"]["n"] == 40 and report["splits"]["holdout"]["n"] == 10
    assert report["dev_failures"] == []
    assert report["cost"] == {"input_tokens": 50_000, "output_tokens": 10_000, "dollars": 0.5}


def test_wrong_totals_on_tricky_receipts_show_up_in_the_breakdown():
    def answer(c):
        tricky = run_eval.TRICKY_TOTAL & set(c["tags"])
        return response(c, total=c["total"] + 1) if tricky else response(c)

    _, report = run(answer)
    groups = report["dev_breakdown"]
    assert groups["total: tricky (tip/tax/cash/balance)"]["total"] == 0.0
    assert groups["total: plain"]["total"] == 100.0
    assert all(f["wrong"] == ["total"] for f in report["dev_failures"])


def test_held_out_receipts_never_appear_in_failure_details():
    _, report = run(lambda c: response(c, category="Other" if c["category"] != "Other" else "Travel"))
    holdout = {c["id"] for c in CASES if c["split"] == "holdout"}
    assert report["splits"]["holdout"]["category"] == 0.0
    assert len(report["dev_failures"]) == 40
    assert not holdout & {f["id"] for f in report["dev_failures"]}


def test_refusals_and_not_a_receipt():
    def answer(c):
        if c["id"] == "r01":
            return SimpleNamespace(parsed_output=None, stop_reason="refusal", usage=None)
        if c["id"] == "r02":
            return response(c, total=0)
        return response(c)

    _, report = run(answer)
    assert report["statuses"] == {"not_a_receipt": 1, "ok": 48, "schema_invalid": 1}
    assert report["overall"]["schema_valid"] == 98.0
    assert report["overall"]["all"] == 96.0


def test_schema_validation_error_counts_as_invalid():
    def answer(c):
        if c["id"] == "r03":
            scanner.ReceiptFields(merchant="x", total="a lot", date=None, category="Pizza", summary="")
        return response(c)

    _, report = run(answer)
    assert report["statuses"]["schema_invalid"] == 1


def test_missing_date_is_correct_only_when_none_printed():
    no_date = next(c for c in CASES if c["date"] is None)
    assert run_eval.score(no_date, {"status": "ok", "scan": {
        "store": no_date["store"], "total": no_date["total"], "date": None, "category": no_date["category"]}})["date"]
    assert not run_eval.score(no_date, {"status": "ok", "scan": {
        "store": no_date["store"], "total": no_date["total"], "date": "2026-01-01", "category": no_date["category"]}})["date"]


@pytest.mark.parametrize("a,b", [
    ("THE COPPER POT BISTRO #9096", "The Copper Pot Bistro"),
    ("Bolt and Board Hardware", "Bolt & Board Hardware"),
    ("Metro Cab Co", "Metro Cab Co."),
])
def test_store_normalization(a, b):
    assert run_eval.normalize_store(a) == run_eval.normalize_store(b)


def test_store_normalization_still_tells_stores_apart():
    assert run_eval.normalize_store("Fresh Valley") != run_eval.normalize_store("Fresh Valley Grocers")


def test_results_file_keeps_every_run(tmp_path):
    path = tmp_path / "results.json"
    run_eval.save({"label": "before", "x": 1}, path)
    run_eval.save({"label": "after", "x": 2}, path)
    assert set(json.loads(path.read_text())["runs"]) == {"before", "after"}


def test_nothing_is_sent_without_yes(monkeypatch, capsys):
    pytest.importorskip("PIL")
    monkeypatch.setattr(scanner, "make_client", lambda *a: pytest.fail("tried to create a client"))
    monkeypatch.setattr("sys.argv", ["run_eval.py"])
    run_eval.main()
    assert "Nothing was sent" in capsys.readouterr().out
