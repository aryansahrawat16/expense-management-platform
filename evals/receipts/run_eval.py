"""Scores the receipt scanner on the labeled receipts.

    python run_eval.py                    # print the cost estimate only
    python run_eval.py --yes --label before

Uses the exact functions the API uses (backend/scanner.py). Per-receipt details are only kept for
the dev split; the held-out split is reported as totals so it can't influence tuning.
"""
import argparse
import csv
import io
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha1
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

import scanner  # noqa: E402

RESULTS = HERE / "results.json"
MAX_BYTES = 5 * 1024 * 1024
# dollars per million tokens for scanner.MODEL
INPUT_PRICE, OUTPUT_PRICE = 5.00, 25.00
TRICKY_TOTAL = {"tip", "suggested_tip", "cash_change", "discount", "balance"}
FIELDS = ("total", "date", "category", "store")


def load_cases():
    cases = json.loads((HERE / "labels.json").read_text())
    real = HERE / "real" / "labels.csv"
    if real.exists():
        for row in csv.DictReader(real.open()):
            cases.append({
                "id": f"real-{row['file']}", "file": f"real/{row['file']}", "store": row["store"],
                "total": float(row["total"]), "date": row["date"] or None, "date_format": None,
                "category": row["category"], "condition": "real", "tags": ["real"], "split": "real",
            })
    return cases


def image_bytes(case):
    data = (HERE / case["file"]).read_bytes()
    if len(data) > MAX_BYTES:
        # phone photos can be bigger than the app's upload limit, so shrink them the way a user would have to
        from PIL import Image
        img = Image.open(io.BytesIO(data)).convert("RGB")
        img.thumbnail((2000, 2000))
        out = io.BytesIO()
        img.save(out, "JPEG", quality=85)
        data = out.getvalue()
    return data


def normalize_store(name):
    s = (name or "").lower()
    s = re.sub(r"(#|no\.?|store)\s*\d+", " ", s)
    s = s.replace("&", " and ")
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    return " ".join(s.split())


def scan_case(client, case):
    data = image_bytes(case)
    row = {"id": case["id"], "status": "ok", "model": None, "usage": None}
    try:
        response = scanner.read_receipt(client, data, scanner.sniff_image_type(data))
    except scanner.ScanError:
        row["status"] = "schema_invalid"
        return row
    except scanner.API_ERRORS as e:
        row["status"] = "api_error"
        row["error"] = type(e).__name__
        return row

    usage = getattr(response, "usage", None)
    if usage is not None:
        row["usage"] = {"input": usage.input_tokens, "output": usage.output_tokens}
    fields = response.parsed_output
    if fields is not None:
        row["model"] = fields.model_dump()
    try:
        scan = scanner.to_scan(response)
    except scanner.ScanError:
        row["status"] = "schema_invalid" if fields is None else "not_a_receipt"
        return row
    row["scan"] = {"store": scan.title, "total": scan.amount,
                   "date": scan.date.isoformat() if scan.date else None, "category": scan.category}
    return row


def score(case, row):
    got = row.get("scan")
    correct = {f: False for f in FIELDS}
    if got:
        correct = {
            "total": round(got["total"] * 100) == round(case["total"] * 100),
            "date": got["date"] == case["date"],
            "category": got["category"] == case["category"],
            "store": normalize_store(got["store"]) == normalize_store(case["store"]),
        }
    schema_valid = row["status"] in ("ok", "not_a_receipt")
    return {**correct, "schema_valid": schema_valid, "all": all(correct.values())}


def summarize(scored):
    n = len(scored)
    if n == 0:
        return {"n": 0}
    out = {"n": n}
    for key in (*FIELDS, "all", "schema_valid"):
        out[key] = round(100 * sum(s[key] for s in scored) / n, 1)
    return out


def breakdown(cases, scores):
    groups = {}

    def add(name, i):
        groups.setdefault(name, []).append(scores[i])

    for i, c in enumerate(cases):
        add(f"condition: {c['condition']}", i)
        if "long" in c["tags"]:
            add("condition: long", i)
        add("total: tricky (tip/tax/cash/balance)" if TRICKY_TOTAL & set(c["tags"]) else "total: plain", i)
        add(f"date format: {c['date_format'] or 'none printed'}", i)
    return {name: summarize(s) for name, s in sorted(groups.items())}


def evaluate(client, cases, workers=4):
    with ThreadPoolExecutor(workers) as pool:
        rows = list(pool.map(lambda c: scan_case(client, c), cases))
    return rows, [score(c, r) for c, r in zip(cases, rows)]


def cost(rows):
    used = [r["usage"] for r in rows if r.get("usage")]
    tokens_in, tokens_out = sum(u["input"] for u in used), sum(u["output"] for u in used)
    return {"input_tokens": tokens_in, "output_tokens": tokens_out,
            "dollars": round(tokens_in / 1e6 * INPUT_PRICE + tokens_out / 1e6 * OUTPUT_PRICE, 2)}


def build_report(label, cases, rows, scores):
    by_split = {}
    for split in ("dev", "holdout", "real"):
        idx = [i for i, c in enumerate(cases) if c["split"] == split]
        if idx:
            by_split[split] = summarize([scores[i] for i in idx])
    dev = [i for i, c in enumerate(cases) if c["split"] == "dev"]

    failures = []
    for i in dev:
        if not scores[i]["all"]:
            c = cases[i]
            failures.append({
                "id": c["id"], "tags": c["tags"], "status": rows[i]["status"],
                "wrong": [f for f in FIELDS if not scores[i][f]],
                "expected": {"store": c["store"], "total": c["total"], "date": c["date"], "category": c["category"]},
                "got": rows[i].get("scan"),
            })

    return {
        "label": label,
        "ran_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model": scanner.MODEL,
        "prompt_sha1": sha1(scanner.PROMPT.encode()).hexdigest()[:10],
        "statuses": {s: sum(r["status"] == s for r in rows) for s in sorted({r["status"] for r in rows})},
        "overall": summarize(scores),
        "splits": by_split,
        "dev_breakdown": breakdown([cases[i] for i in dev], [scores[i] for i in dev]),
        "dev_failures": failures,
        "cost": cost(rows),
    }


def save(report, path=RESULTS):
    data = json.loads(path.read_text()) if path.exists() else {"runs": {}}
    data["runs"][report["label"]] = report
    path.write_text(json.dumps(data, indent=2) + "\n")


def print_report(r):
    def line(name, s):
        if not s.get("n"):
            return
        print(f"  {name:<40}{s['n']:>4}{s['total']:>8}{s['date']:>8}{s['category']:>10}{s['store']:>8}"
              f"{s['all']:>8}{s['schema_valid']:>9}")

    header = f"  {'':<40}{'n':>4}{'total':>8}{'date':>8}{'category':>10}{'store':>8}{'all 4':>8}{'schema':>9}"
    print(f"\n{r['label']}  ({r['model']}, prompt {r['prompt_sha1']})  accuracy %")
    print(header)
    for split, s in r["splits"].items():
        line(split, s)
    line("overall", r["overall"])
    print("\n  dev breakdown")
    print(header)
    for name, s in r["dev_breakdown"].items():
        line(name, s)
    print(f"\n  statuses: {r['statuses']}")
    print(f"  cost: ${r['cost']['dollars']} ({r['cost']['input_tokens']:,} in, {r['cost']['output_tokens']:,} out)")
    print(f"  dev failures: {len(r['dev_failures'])} (details in {RESULTS.name})")


def estimate(cases):
    from PIL import Image
    tokens = 0
    for c in cases:
        w, h = Image.open(HERE / c["file"]).size
        scale = min(1, 1568 / max(w, h))
        tokens += (w * scale) * (h * scale) / 750
    prompt_tokens = len(scanner.PROMPT) / 4 + 300  # prompt text plus the output schema
    tokens_in = tokens + prompt_tokens * len(cases)
    low = tokens_in / 1e6 * INPUT_PRICE + len(cases) * 300 / 1e6 * OUTPUT_PRICE
    high = tokens_in / 1e6 * INPUT_PRICE + len(cases) * 2000 / 1e6 * OUTPUT_PRICE
    print(f"{len(cases)} receipts, about {tokens_in / len(cases):,.0f} input tokens each.")
    print(f"Output depends on how much the model thinks (assumed 300 to 2,000 tokens each).")
    print(f"Estimated cost for one run: ${low:.2f} to ${high:.2f}")


def read_key():
    if os.getenv("AI_API_KEY"):
        return os.environ["AI_API_KEY"]
    env = ROOT / ".env"
    for line in env.read_text().splitlines() if env.exists() else []:
        if line.startswith("AI_API_KEY="):
            return line.split("=", 1)[1].strip() or None
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--label", default="run")
    parser.add_argument("--yes", action="store_true", help="actually call the API")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    cases = load_cases()
    estimate(cases)
    if not args.yes:
        print("\nNothing was sent. Re-run with --yes to call the API.")
        return
    client = scanner.make_client(read_key())
    if client is None:
        sys.exit("AI_API_KEY isn't set in .env")

    rows, scores = evaluate(client, cases, args.workers)
    report = build_report(args.label, cases, rows, scores)
    save(report)
    print_report(report)


if __name__ == "__main__":
    main()
