"""Verify the browser prediction code matches scikit-learn exactly.

The public form computes predictions client-side from exported coefficients
instead of calling the API. That is only safe if the JavaScript reproduces the
scikit-learn pipeline precisely, so this compares the two over a wide range of
inputs — including the edge cases that broke naive implementations: zero
September readings (the growth-rate divide), decreasing consumption, and the
training column "Zone_Seebiyaano " whose trailing space must be trimmed when
matching.

Run after any retrain or export:

    python scripts/verify_parity.py

Requires Node 22.6+ (for TypeScript type stripping) and the backend's Python
dependencies.
"""
from __future__ import annotations

import json
import random
import shutil
import subprocess
import sys
import warnings
from pathlib import Path

warnings.simplefilter("ignore")

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Backend"))

import ml_engine  # noqa: E402

TOLERANCE = 0.005  # both sides round to 2dp, so anything real exceeds this


def build_cases() -> list[dict]:
    branches = list(ml_engine.BRANCHES)
    zones = list(ml_engine.ZONES)

    cases: list[dict] = [
        # Documented regression check used throughout DEPLOYMENT.md.
        {"september": 12.5, "october": 14.0, "branch": "Hodan", "zone": "Seebiyaano"},
        # September = 0 exercises the (september + 0.1) growth-rate guard.
        {"september": 0.0, "october": 0.0, "branch": "Xamar Wayne", "zone": "Beerta"},
        {"september": 0.0, "october": 30.0, "branch": "Bakaaro", "zone": "Yaaqshiid"},
        # Falling consumption -> negative difference and growth rate.
        {"september": 50.0, "october": 2.0, "branch": "Dayniile", "zone": "Raadeel"},
        # Unknown categories must fall through to all-zero one-hots.
        {"september": 5.0, "october": 6.0, "branch": "Nowhere", "zone": "Nowhere"},
        # Trailing-space training column.
        {"september": 12.5, "october": 14.0, "branch": "Hodan", "zone": "Seebiyaano "},
        # Case-insensitive matching.
        {"september": 9.0, "october": 11.0, "branch": "hodan", "zone": "ZOPE"},
    ]

    rng = random.Random(20260821)
    for _ in range(500):
        cases.append({
            "september": round(rng.uniform(0, 120), 2),
            "october": round(rng.uniform(0, 120), 2),
            "branch": rng.choice(branches),
            "zone": rng.choice(zones),
        })
    return cases


def main() -> int:
    node = shutil.which("node") or r"C:\Program Files\nodejs\node.exe"
    if not Path(node).exists():
        print("Node not found — install Node 22.6+ to run this check.")
        return 2

    cases = build_cases()

    result = subprocess.run(
        [node, str(ROOT / "scripts" / "verify_parity.mjs")],
        input=json.dumps(cases).encode("utf-8"),
        capture_output=True,
    )
    if result.returncode != 0:
        print("Node failed:\n" + result.stderr.decode("utf-8", "replace"))
        return 2

    browser = json.loads(result.stdout.decode("utf-8"))

    mismatches = []
    for case, js_value in zip(cases, browser):
        sk_value = ml_engine.predict_one({
            "September": case["september"],
            "October": case["october"],
            "Branch": case["branch"],
            "Zone": case["zone"],
        })
        if abs(js_value - sk_value) > TOLERANCE:
            mismatches.append((case, js_value, sk_value))

    print(f"compared {len(cases)} cases against scikit-learn "
          f"{__import__('sklearn').__version__}")

    if mismatches:
        print(f"\n{len(mismatches)} MISMATCH(ES):")
        for case, js_value, sk_value in mismatches[:10]:
            print(f"  {case} -> browser {js_value} | sklearn {sk_value}")
        return 1

    print("all match — the browser implementation is exact")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
