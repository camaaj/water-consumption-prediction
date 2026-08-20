"""
In-process ML inference engine.

The trained artifacts are loaded inside the FastAPI process so the backend
deploys as a single service. The standalone Flask app in
`final_project/server.py` still runs for local experimentation, but production
no longer depends on a second process being awake.

Models are loaded lazily and cached: the public prediction form only ever
touches `final_model` (Linear Regression, a few KB), so the 32 MB random
forest is never paged in unless the dashboard asks to compare every model.
"""
from __future__ import annotations

import json
import os
import sys
import threading
from pathlib import Path

import joblib

BACKEND_DIR = Path(__file__).resolve().parent
ML_DIR = BACKEND_DIR / "final_project"
MODELS_DIR = ML_DIR / "models"

# `utils.prepare_features_from_row` lives next to the model files.
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

# Some estimators were pickled against a bare `_loss` module path.
try:
    import sklearn._loss._loss

    sys.modules.setdefault("_loss", sklearn._loss._loss)
except Exception:  # pragma: no cover - only matters for old pickles
    pass

from utils import prepare_features_from_row  # noqa: E402

with open(MODELS_DIR / "model_info.json", "r") as f:
    MODEL_INFO = json.load(f)

FINAL_MODEL_NAME = MODEL_INFO["final_model"]
TARGET_COLUMN = MODEL_INFO.get("target_column", "November")
FINAL_METRICS = MODEL_INFO.get("final_selection_metrics", {})
TRAINING_FEATURES = MODEL_INFO.get("training_features", [])

MODEL_FILES = {
    "linear_regression": "linear_regression.joblib",
    "decision_tree": "decision_tree.joblib",
    "random_forest": "random_forest.joblib",
    "gradient_boosting": "gradient_boosting.joblib",
    "xgboost": "xgboost.joblib",
    "tuned_random_forest": "tuned_random_forest.joblib",
    "tuned_xgboost": "tuned_xgboost.joblib",
    "final_model": "final_model.joblib",
}

# Escape hatch for memory-constrained free tiers: ML_EXCLUDE_MODELS=random_forest
_EXCLUDED = {
    name.strip().lower()
    for name in (os.getenv("ML_EXCLUDE_MODELS") or "").split(",")
    if name.strip()
}

ACTIVE_MODELS = [name for name in MODEL_FILES if name not in _EXCLUDED]

_cache: dict[str, object] = {}
_lock = threading.Lock()


def _derive_options(prefix: str) -> list[str]:
    """Recover the categorical values the model was one-hot encoded on."""
    marker = f"{prefix}_"
    values = [
        col[len(marker):].strip()
        for col in TRAINING_FEATURES
        if col.startswith(marker)
    ]
    return sorted(dict.fromkeys(v for v in values if v))


BRANCHES = _derive_options("Branch")
ZONES = _derive_options("Zone")


def load_model(name: str):
    """Return a cached estimator, loading it from disk on first use."""
    if name not in MODEL_FILES:
        raise KeyError(f"Unknown model '{name}'. Available: {list(MODEL_FILES)}")
    if name in _EXCLUDED:
        raise KeyError(f"Model '{name}' is disabled via ML_EXCLUDE_MODELS")

    cached = _cache.get(name)
    if cached is not None:
        return cached

    with _lock:
        # Re-check: another thread may have loaded it while we waited.
        cached = _cache.get(name)
        if cached is None:
            cached = joblib.load(MODELS_DIR / MODEL_FILES[name])
            _cache[name] = cached
    return cached


def predict_one(record: dict, model_name: str = "final_model") -> float:
    """Predict November consumption with a single named model."""
    features = prepare_features_from_row(record)
    return round(float(load_model(model_name).predict(features)[0]), 2)


def predict_all(record: dict, names: list[str] | None = None) -> dict[str, float]:
    """Predict with every active model, sharing one feature-preparation pass."""
    selected = [n for n in (names or ACTIVE_MODELS) if n in MODEL_FILES and n not in _EXCLUDED]
    features = prepare_features_from_row(record)
    results: dict[str, float] = {}
    for name in selected:
        results[name] = round(float(load_model(name).predict(features)[0]), 2)
    return results


def classify(value: float) -> str:
    """Match the status thresholds used by the dashboard prediction flow."""
    if value >= 15:
        return "high"
    if value <= 3:
        return "anomaly"
    return "normal"
