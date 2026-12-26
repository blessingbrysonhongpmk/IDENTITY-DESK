"""Identity Desk ML Lab — Real Energy-Consumption Forecasting Pipeline.

Dataset: UCI Machine Learning Repository — Appliances Energy Prediction (ID 374)
License: CC BY 4.0
Target:  Appliances (energy consumption in Wh, 10-minute intervals)

Strict anti-leakage design:
  - Chronological sort -> validation & cleaning -> strictly shifted (t - 1 or earlier) features
  - 70% Train / 15% Validation / 15% untouched Test (no shuffling)
  - SimpleImputer median fit strictly on Train inside sklearn Pipeline
  - RandomForestRegressor evaluated against Last-Observation Baseline (y_{t-1}) in original Wh
  - Persisted artifact is test-reloaded and smoke-checked before a run is labelled "trained"
"""

from __future__ import annotations

import json
import os
import threading
import traceback
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
RAW_CSV = DATA_DIR / "raw" / "energydata_complete.csv"
META_FILE = DATA_DIR / "metadata.json"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
RUNS_FILE = ARTIFACTS_DIR / "runs.json"

TARGET_COL = "Appliances"
TARGET_UNIT = "Wh"
DATE_COL = "date"
INTERVAL_MINUTES = 10
MAX_FORECAST_POINTS = 1008  # 7 days at 10-min intervals
MAX_RECURSIVE_STEPS = 48    # 8 hours ahead beyond last observed reading

NOISE_COLS = {"rv1", "rv2"}
LAGGED_EXOG_COLS = [
    "lights", "T1", "RH_1", "T2", "T6", "RH_6",
    "T_out", "Press_mm_hg", "RH_out", "Windspeed"
]
TARGET_LAGS = [1, 2, 3, 6, 12, 144]  # 10m, 20m, 30m, 1h, 2h, 24h

COLUMN_DEFINITIONS: List[Dict[str, str]] = [
    {"name": "date", "unit": "ISO timestamp", "role": "Time index", "description": "Observation timestamp (10-minute intervals)."},
    {"name": "Appliances", "unit": "Wh", "role": "Target", "description": "Appliance energy consumption in Watt-hours (forecast target)."},
    {"name": "lights", "unit": "Wh", "role": "Exogenous (lagged)", "description": "Energy use of light fixtures in the house."},
    {"name": "T1", "unit": "°C", "role": "Exogenous (lagged)", "description": "Temperature in kitchen area."},
    {"name": "RH_1", "unit": "%", "role": "Exogenous (lagged)", "description": "Humidity in kitchen area."},
    {"name": "T2", "unit": "°C", "role": "Exogenous (lagged)", "description": "Temperature in living room area."},
    {"name": "RH_2", "unit": "%", "role": "Recorded", "description": "Humidity in living room area."},
    {"name": "T3–T9", "unit": "°C", "role": "Recorded (T6 lagged)", "description": "Indoor room & outside-north-side (T6) temperatures."},
    {"name": "RH_3–RH_9", "unit": "%", "role": "Recorded (RH_6 lagged)", "description": "Indoor room & outside-north-side (RH_6) humidity."},
    {"name": "T_out", "unit": "°C", "role": "Exogenous (lagged)", "description": "Outdoor temperature (Chievres airport weather station)."},
    {"name": "Press_mm_hg", "unit": "mmHg", "role": "Exogenous (lagged)", "description": "Atmospheric pressure (Chievres weather station)."},
    {"name": "RH_out", "unit": "%", "role": "Exogenous (lagged)", "description": "Outdoor relative humidity."},
    {"name": "Windspeed", "unit": "m/s", "role": "Exogenous (lagged)", "description": "Outdoor wind speed."},
    {"name": "Visibility", "unit": "km", "role": "Recorded", "description": "Horizontal visibility."},
    {"name": "Tdewpoint", "unit": "°C", "role": "Recorded", "description": "Dew point temperature."},
    {"name": "rv1, rv2", "unit": "unitless", "role": "Excluded (noise)", "description": "Random variables included by dataset authors; excluded from modeling."},
]

_runs_lock = threading.Lock()
_cache_lock = threading.Lock()
_dataset_cache: Optional[Dict[str, Any]] = None
_dataset_mtime: Optional[float] = None


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_metadata(csv_path: Optional[Path] = None) -> Dict[str, Any]:
    path = csv_path or RAW_CSV
    if not META_FILE.exists():
        raise FileNotFoundError(f"Dataset metadata file not found: {META_FILE}")
    with open(META_FILE, "r", encoding="utf-8") as f:
        meta = json.load(f)
    meta["file_present"] = path.exists()
    meta["local_path"] = str(path)
    return meta


def validate_and_clean_dataset(csv_path: Optional[Path] = None) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    path = csv_path or RAW_CSV
    if not path.exists():
        raise FileNotFoundError(f"Dataset CSV not found at {path}. Download the UCI dataset first.")

    raw_df = pd.read_csv(path)
    raw_row_count = int(len(raw_df))

    required = {DATE_COL, TARGET_COL}
    missing_req = sorted(required - set(raw_df.columns))
    if missing_req:
        raise ValueError(f"Dataset is missing required columns: {', '.join(missing_req)}")

    # Per-column raw missing counts before cleaning
    missing_by_col = {
        col: int(cnt) for col, cnt in raw_df.isna().sum().items() if int(cnt) > 0
    }
    total_missing_cells = int(raw_df.isna().sum().sum())

    # Parse timestamps strictly (try ISO standard first to avoid dateutil fallback warning)
    parsed_dates = pd.to_datetime(raw_df[DATE_COL], format="%Y-%m-%d %H:%M:%S", errors="coerce")
    if parsed_dates.isna().any():
        fallback = pd.to_datetime(raw_df.loc[parsed_dates.isna(), DATE_COL], format="mixed", errors="coerce")
        parsed_dates.loc[parsed_dates.isna()] = fallback
    invalid_ts_mask = parsed_dates.isna()
    invalid_ts_count = int(invalid_ts_mask.sum())

    work = raw_df.loc[~invalid_ts_mask].copy()
    work[DATE_COL] = parsed_dates.loc[~invalid_ts_mask]
    work = work.sort_values(DATE_COL, kind="mergesort").reset_index(drop=True)

    # Duplicate timestamps (keep first chronological occurrence)
    dup_mask = work[DATE_COL].duplicated(keep="first")
    dup_count = int(dup_mask.sum())
    work = work.loc[~dup_mask].reset_index(drop=True)

    # Coerce numeric columns
    num_cols = [c for c in work.columns if c != DATE_COL]
    for c in num_cols:
        work[c] = pd.to_numeric(work[c], errors="coerce")

    # Missing target
    missing_target_mask = work[TARGET_COL].isna()
    missing_target_count = int(missing_target_mask.sum())
    work = work.loc[~missing_target_mask].reset_index(drop=True)

    # Physical validity rules
    invalid_reading_mask = (work[TARGET_COL] < 0) | (~np.isfinite(work[TARGET_COL]))
    if "lights" in work.columns:
        invalid_reading_mask |= work["lights"].notna() & (work["lights"] < 0)
    for c in work.columns:
        if c.startswith("RH_") or c == "RH_out":
            invalid_reading_mask |= work[c].notna() & ((work[c] < 0) | (work[c] > 100))
    if "Press_mm_hg" in work.columns:
        invalid_reading_mask |= work["Press_mm_hg"].notna() & (work["Press_mm_hg"] <= 0)
    if "Windspeed" in work.columns:
        invalid_reading_mask |= work["Windspeed"].notna() & (work["Windspeed"] < 0)
    if "Visibility" in work.columns:
        invalid_reading_mask |= work["Visibility"].notna() & (work["Visibility"] < 0)

    invalid_reading_count = int(invalid_reading_mask.sum())
    work = work.loc[~invalid_reading_mask].reset_index(drop=True)

    # Check timestamp gaps (informative quality metric; rows kept)
    gaps_over_10m = 0
    if len(work) > 1:
        diffs = work[DATE_COL].diff().dt.total_seconds().dropna()
        gaps_over_10m = int((diffs > INTERVAL_MINUTES * 60).sum())

    total_excluded = invalid_ts_count + dup_count + missing_target_count + invalid_reading_count
    quality = {
        "raw_rows": raw_row_count,
        "clean_rows": int(len(work)),
        "excluded_before_lag": total_excluded,
        "missing_cells_raw": total_missing_cells,
        "missing_by_column": missing_by_col,
        "excluded_reasons": [
            {"reason": "Invalid or unparseable timestamp", "count": invalid_ts_count},
            {"reason": "Duplicate timestamp (kept earliest)", "count": dup_count},
            {"reason": "Missing target value (Appliances)", "count": missing_target_count},
            {"reason": "Invalid/out-of-range reading (negative Wh, RH outside 0–100%, pressure ≤ 0, etc.)", "count": invalid_reading_count},
        ],
        "timestamp_gaps_over_10min": gaps_over_10m,
        "date_start": work[DATE_COL].min().strftime("%Y-%m-%d %H:%M:%S") if len(work) else None,
        "date_end": work[DATE_COL].max().strftime("%Y-%m-%d %H:%M:%S") if len(work) else None,
        "target_stats": {
            "min_wh": round(float(work[TARGET_COL].min()), 2) if len(work) else None,
            "max_wh": round(float(work[TARGET_COL].max()), 2) if len(work) else None,
            "mean_wh": round(float(work[TARGET_COL].mean()), 2) if len(work) else None,
            "median_wh": round(float(work[TARGET_COL].median()), 2) if len(work) else None,
            "std_wh": round(float(work[TARGET_COL].std()), 2) if len(work) else None,
        },
        "columns_total": int(len(raw_df.columns)),
        "noise_columns_excluded": sorted([c for c in NOISE_COLS if c in raw_df.columns]),
    }
    return work, quality


def build_features(clean_df: pd.DataFrame) -> Tuple[pd.DataFrame, List[str], int]:
    """Build strictly causal forecasting features (depend only on <= t - 1 readings + calendar t)."""
    df = clean_df.sort_values(DATE_COL, kind="mergesort").reset_index(drop=True).copy()
    feat = pd.DataFrame(index=df.index)
    feat[DATE_COL] = df[DATE_COL]
    feat[TARGET_COL] = df[TARGET_COL].astype(float)

    # Known calendar features at timestamp t
    hours = df[DATE_COL].dt.hour + df[DATE_COL].dt.minute / 60.0
    dow = df[DATE_COL].dt.dayofweek
    feat["hour_sin"] = np.sin(2 * np.pi * hours / 24.0)
    feat["hour_cos"] = np.cos(2 * np.pi * hours / 24.0)
    feat["dow_sin"] = np.sin(2 * np.pi * dow / 7.0)
    feat["dow_cos"] = np.cos(2 * np.pi * dow / 7.0)
    feat["is_weekend"] = (dow >= 5).astype(float)
    feat["month"] = df[DATE_COL].dt.month.astype(float)

    # Strictly shifted target lags
    for lag in TARGET_LAGS:
        feat[f"target_lag_{lag}"] = df[TARGET_COL].shift(lag).astype(float)

    # Strictly shifted rolling statistics (shift(1) BEFORE rolling!)
    past_target = df[TARGET_COL].shift(1).astype(float)
    feat["target_roll_mean_6"] = past_target.rolling(6).mean()
    feat["target_roll_std_6"] = past_target.rolling(6).std()
    feat["target_roll_mean_18"] = past_target.rolling(18).mean()
    feat["target_roll_mean_144"] = past_target.rolling(144).mean()

    # Strictly lagged exogenous weather/sensor covariates (t - 1)
    for col in LAGGED_EXOG_COLS:
        if col in df.columns:
            feat[f"{col}_lag1"] = df[col].shift(1).astype(float)

    feature_cols = [c for c in feat.columns if c not in (DATE_COL, TARGET_COL)]

    # Drop only warm-up rows where required lag_144 / rolling_144 are unavailable
    lag_required = [f"target_lag_{max(TARGET_LAGS)}", "target_roll_mean_144", "target_lag_1"]
    before = len(feat)
    feat = feat.dropna(subset=lag_required).reset_index(drop=True)
    lag_warmup_dropped = int(before - len(feat))
    return feat, feature_cols, lag_warmup_dropped


def split_chronological(feat_df: pd.DataFrame) -> Dict[str, pd.DataFrame]:
    n = len(feat_df)
    if n < 300:
        raise ValueError(f"Insufficient rows ({n}) after cleaning/lag warmup to create chronological splits.")
    train_end = int(n * 0.70)
    val_end = int(n * 0.85)
    return {
        "train": feat_df.iloc[:train_end].copy(),
        "validation": feat_df.iloc[train_end:val_end].copy(),
        "test": feat_df.iloc[val_end:].copy(),
    }


def get_dataset_bundle(force_reload: bool = False) -> Dict[str, Any]:
    global _dataset_cache, _dataset_mtime
    with _cache_lock:
        mtime = RAW_CSV.stat().st_mtime if RAW_CSV.exists() else None
        if not force_reload and _dataset_cache is not None and _dataset_mtime == mtime:
            return _dataset_cache
        meta = load_metadata()
        clean_df, quality = validate_and_clean_dataset()
        feat_df, feature_cols, warmup_dropped = build_features(clean_df)
        splits = split_chronological(feat_df)
        quality["lag_warmup_excluded"] = warmup_dropped
        quality["total_excluded_for_modeling"] = quality["excluded_before_lag"] + warmup_dropped
        quality["modeling_rows"] = int(len(feat_df))
        split_summary = {}
        for name, sdf in splits.items():
            split_summary[name] = {
                "rows": int(len(sdf)),
                "pct": round(100.0 * len(sdf) / len(feat_df), 1),
                "start": sdf[DATE_COL].min().strftime("%Y-%m-%d %H:%M:%S"),
                "end": sdf[DATE_COL].max().strftime("%Y-%m-%d %H:%M:%S"),
            }
        bundle = {
            "metadata": meta,
            "clean_df": clean_df,
            "feat_df": feat_df,
            "feature_cols": feature_cols,
            "quality": quality,
            "splits": splits,
            "split_summary": split_summary,
        }
        _dataset_cache = bundle
        _dataset_mtime = mtime
        return bundle


def build_run_report(run_id: str) -> Dict[str, Any]:
    """Build a unified evaluation report tied strictly to one saved run ID."""
    runs = list_runs()
    run = next((r for r in runs if r.get("run_id") == run_id), None)
    if not run:
        raise FileNotFoundError(f"Training run '{run_id}' not found.")
    bundle = get_dataset_bundle()
    return {
        "disclaimer": "Electricity-consumption forecasting demonstration only — NOT a cyber-threat detection model.",
        "generated_at": _utc_now(),
        "run_id": run["run_id"],
        "status": run["status"],
        "artifact_loadable": run.get("artifact_loadable", False),
        "artifact_error": run.get("artifact_error"),
        "dataset": bundle["metadata"],
        "quality_checks": bundle["quality"],
        "splits": run.get("splits") or bundle["split_summary"],
        "hyperparams": run.get("hyperparams"),
        "baseline_name": run.get("baseline_name"),
        "model_name": run.get("model_name"),
        "metrics": run.get("metrics"),
        "feature_importances": run.get("feature_importances", []),
        "error": run.get("error"),
    }


def _load_runs_raw() -> List[Dict[str, Any]]:
    if not RUNS_FILE.exists():
        return []
    with open(RUNS_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data if isinstance(data, list) else []


def _save_runs_raw(runs: List[Dict[str, Any]]) -> None:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    tmp = RUNS_FILE.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(runs, f, indent=2)
    os.replace(tmp, RUNS_FILE)


def verify_run_artifact(run_id: str) -> Dict[str, Any]:
    """Load persisted model.joblib from disk and run a smoke prediction."""
    if not run_id or "/" in run_id or "\\" in run_id or ".." in run_id:
        return {"run_id": run_id, "loadable": False, "error": "Invalid run ID format."}
    run_dir = ARTIFACTS_DIR / run_id
    model_path = run_dir / "model.joblib"
    manifest_path = run_dir / "manifest.json"
    if not model_path.exists():
        return {"run_id": run_id, "loadable": False, "error": f"Model artifact missing: {model_path.name}"}
    if not manifest_path.exists():
        return {"run_id": run_id, "loadable": False, "error": f"Manifest missing: {manifest_path.name}"}
    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        pipe = joblib.load(model_path)
        sample_row = manifest.get("smoke_input")
        feature_cols = manifest.get("feature_cols")
        if not sample_row or not feature_cols:
            return {"run_id": run_id, "loadable": False, "error": "Manifest missing smoke_input or feature_cols."}
        X_smoke = pd.DataFrame([sample_row], columns=feature_cols)
        pred = float(pipe.predict(X_smoke)[0])
        if not np.isfinite(pred):
            return {"run_id": run_id, "loadable": False, "error": "Reloaded model returned a non-finite prediction."}
        expected = manifest.get("smoke_prediction")
        if expected is not None and not np.isclose(pred, float(expected), rtol=1e-5, atol=1e-4):
            return {"run_id": run_id, "loadable": False, "error": f"Reloaded prediction mismatch ({pred:.4f} vs {expected:.4f})."}
        return {
            "run_id": run_id,
            "loadable": True,
            "artifact_bytes": model_path.stat().st_size,
            "smoke_prediction_wh": round(pred, 4),
            "verified_at": _utc_now(),
            "error": None,
        }
    except Exception as exc:
        return {"run_id": run_id, "loadable": False, "error": f"Failed to load artifact: {exc}"}


def list_runs() -> List[Dict[str, Any]]:
    """Return deduplicated runs with live artifact verification (never labels unloadable run 'trained')."""
    with _runs_lock:
        raw_runs = _load_runs_raw()
    seen = set()
    out: List[Dict[str, Any]] = []
    for r in raw_runs:
        rid = r.get("run_id")
        if not isinstance(rid, str) or rid in seen:
            continue
        seen.add(rid)
        entry = dict(r)
        if entry.get("status") == "trained":
            chk = verify_run_artifact(rid)
            entry["artifact_loadable"] = chk["loadable"]
            entry["artifact_error"] = chk["error"]
            entry["artifact_bytes"] = chk.get("artifact_bytes")
            if not chk["loadable"]:
                entry["status"] = "artifact_error"
                entry["error"] = chk["error"]
        else:
            entry["artifact_loadable"] = False
            entry["artifact_error"] = entry.get("error")
        out.append(entry)
    return out


def validate_hyperparams(params: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    p = params or {}
    try:
        n_est = int(p.get("n_estimators", 80))
    except (TypeError, ValueError):
        raise ValueError("n_estimators must be an integer between 20 and 300.")
    if not (20 <= n_est <= 300):
        raise ValueError("n_estimators must be between 20 and 300.")

    raw_depth = p.get("max_depth", 16)
    if raw_depth in (None, "", "none", "None"):
        max_depth = None
    else:
        try:
            max_depth = int(raw_depth)
        except (TypeError, ValueError):
            raise ValueError("max_depth must be blank (unlimited) or an integer between 3 and 40.")
        if not (3 <= max_depth <= 40):
            raise ValueError("max_depth must be between 3 and 40 (or unlimited).")

    try:
        min_leaf = int(p.get("min_samples_leaf", 2))
    except (TypeError, ValueError):
        raise ValueError("min_samples_leaf must be an integer between 1 and 20.")
    if not (1 <= min_leaf <= 20):
        raise ValueError("min_samples_leaf must be between 1 and 20.")

    try:
        seed = int(p.get("random_state", 42))
    except (TypeError, ValueError):
        raise ValueError("random_state must be an integer between 0 and 999999.")
    if not (0 <= seed <= 999999):
        raise ValueError("random_state must be between 0 and 999999.")

    return {
        "n_estimators": n_est,
        "max_depth": max_depth,
        "min_samples_leaf": min_leaf,
        "random_state": seed,
    }


def train_and_evaluate(
    params: Optional[Dict[str, Any]] = None,
    progress_cb: Optional[Callable[[int, str], None]] = None,
    csv_path: Optional[Path] = None,
) -> Dict[str, Any]:
    """Train Random Forest vs Last-Observation baseline, persist pipeline, test-reload, and record run."""
    run_id = f"run_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    started_at = _utc_now()

    def report(pct: int, msg: str) -> None:
        if progress_cb:
            progress_cb(pct, msg)

    try:
        clean_params = validate_hyperparams(params)
        report(10, "Validating and cleaning dataset...")
        if csv_path is not None:
            clean_df, quality = validate_and_clean_dataset(csv_path)
            feat_df, feature_cols, warmup = build_features(clean_df)
            splits = split_chronological(feat_df)
            quality["lag_warmup_excluded"] = warmup
            quality["total_excluded_for_modeling"] = quality["excluded_before_lag"] + warmup
            quality["modeling_rows"] = int(len(feat_df))
            split_summary = {
                k: {
                    "rows": int(len(v)),
                    "pct": round(100.0 * len(v) / len(feat_df), 1),
                    "start": v[DATE_COL].min().strftime("%Y-%m-%d %H:%M:%S"),
                    "end": v[DATE_COL].max().strftime("%Y-%m-%d %H:%M:%S"),
                }
                for k, v in splits.items()
            }
            meta = load_metadata(csv_path)
        else:
            bundle = get_dataset_bundle(force_reload=True)
            meta = bundle["metadata"]
            quality = bundle["quality"]
            feature_cols = bundle["feature_cols"]
            splits = bundle["splits"]
            split_summary = bundle["split_summary"]

        report(28, "Preparing chronological train, validation, and test splits...")
        X_train = splits["train"][feature_cols]
        y_train = splits["train"][TARGET_COL].to_numpy(dtype=float)

        X_val = splits["validation"][feature_cols]
        y_val = splits["validation"][TARGET_COL].to_numpy(dtype=float)
        base_val = splits["validation"]["target_lag_1"].to_numpy(dtype=float)

        X_test = splits["test"][feature_cols]
        y_test = splits["test"][TARGET_COL].to_numpy(dtype=float)
        base_test = splits["test"]["target_lag_1"].to_numpy(dtype=float)

        report(45, "Computing last-observation baseline metrics...")
        baseline_val_mae = float(mean_absolute_error(y_val, base_val))
        baseline_val_rmse = float(root_mean_squared_error(y_val, base_val))
        baseline_test_mae = float(mean_absolute_error(y_test, base_test))
        baseline_test_rmse = float(root_mean_squared_error(y_test, base_test))

        report(60, f"Fitting Random Forest (n_estimators={clean_params['n_estimators']}) on training split...")
        pipe = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", RandomForestRegressor(
                n_estimators=clean_params["n_estimators"],
                max_depth=clean_params["max_depth"],
                min_samples_leaf=clean_params["min_samples_leaf"],
                random_state=clean_params["random_state"],
                n_jobs=-1,
            )),
        ])
        pipe.fit(X_train, y_train)

        report(82, "Evaluating on validation and untouched held-out test set...")
        pred_val = pipe.predict(X_val)
        pred_test = pipe.predict(X_test)

        rf_val_mae = float(mean_absolute_error(y_val, pred_val))
        rf_val_rmse = float(root_mean_squared_error(y_val, pred_val))
        rf_test_mae = float(mean_absolute_error(y_test, pred_test))
        rf_test_rmse = float(root_mean_squared_error(y_test, pred_test))

        # Top feature importances (real sklearn importances)
        importances = pipe.named_steps["model"].feature_importances_
        feat_imp = sorted(
            [{"feature": f, "importance": round(float(imp), 4)} for f, imp in zip(feature_cols, importances)],
            key=lambda x: x["importance"],
            reverse=True,
        )[:8]

        report(92, "Saving pipeline artifact and verifying reload from disk...")
        run_dir = ARTIFACTS_DIR / run_id
        run_dir.mkdir(parents=True, exist_ok=True)
        model_path = run_dir / "model.joblib"
        manifest_path = run_dir / "manifest.json"

        smoke_row = {k: (None if pd.isna(v) else float(v)) for k, v in X_test.iloc[0].to_dict().items()}
        smoke_pred = float(pred_test[0])

        joblib.dump(pipe, model_path, compress=3)

        metrics = {
            "unit": TARGET_UNIT,
            "validation": {
                "baseline_mae": round(baseline_val_mae, 3),
                "baseline_rmse": round(baseline_val_rmse, 3),
                "rf_mae": round(rf_val_mae, 3),
                "rf_rmse": round(rf_val_rmse, 3),
                "mae_delta_vs_baseline": round(rf_val_mae - baseline_val_mae, 3),
                "rmse_delta_vs_baseline": round(rf_val_rmse - baseline_val_rmse, 3),
            },
            "test": {
                "baseline_mae": round(baseline_test_mae, 3),
                "baseline_rmse": round(baseline_test_rmse, 3),
                "rf_mae": round(rf_test_mae, 3),
                "rf_rmse": round(rf_test_rmse, 3),
                "mae_delta_vs_baseline": round(rf_test_mae - baseline_test_mae, 3),
                "rmse_delta_vs_baseline": round(rf_test_rmse - baseline_test_rmse, 3),
                "rf_beats_baseline_mae": bool(rf_test_mae < baseline_test_mae),
                "rf_beats_baseline_rmse": bool(rf_test_rmse < baseline_test_rmse),
            },
        }

        manifest = {
            "run_id": run_id,
            "model_name": "RandomForestRegressor",
            "baseline_name": "Last-Observation Persistence (y[t-1])",
            "target_column": TARGET_COL,
            "target_unit": TARGET_UNIT,
            "dataset_name": meta.get("name"),
            "dataset_sha256": meta.get("sha256"),
            "hyperparams": clean_params,
            "feature_cols": feature_cols,
            "feature_importances": feat_imp,
            "splits": split_summary,
            "quality_snapshot": {
                "raw_rows": quality["raw_rows"],
                "clean_rows": quality["clean_rows"],
                "modeling_rows": quality["modeling_rows"],
                "total_excluded_for_modeling": quality["total_excluded_for_modeling"],
            },
            "metrics": metrics,
            "smoke_input": smoke_row,
            "smoke_prediction": smoke_pred,
            "started_at": started_at,
            "completed_at": _utc_now(),
        }
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)

        # Mandatory reload verification before marking "trained"
        check = verify_run_artifact(run_id)
        if not check["loadable"]:
            raise RuntimeError(f"Saved model failed reload verification: {check['error']}")

        summary_record = {
            "run_id": run_id,
            "status": "trained",
            "model_name": "RandomForestRegressor",
            "baseline_name": "Last-Observation Persistence (y[t-1])",
            "target_unit": TARGET_UNIT,
            "hyperparams": clean_params,
            "splits": split_summary,
            "metrics": metrics,
            "feature_importances": feat_imp,
            "feature_count": len(feature_cols),
            "dataset_sha256": meta.get("sha256"),
            "artifact_loadable": True,
            "artifact_bytes": check.get("artifact_bytes"),
            "artifact_path": f"ml_lab/artifacts/{run_id}/model.joblib",
            "started_at": started_at,
            "completed_at": manifest["completed_at"],
            "error": None,
        }
        with _runs_lock:
            runs = _load_runs_raw()
            runs.insert(0, summary_record)
            _save_runs_raw(runs)

        report(100, "Training complete. Saved artifact verified.")
        return summary_record

    except Exception as exc:
        err_msg = str(exc)
        failed_record = {
            "run_id": run_id,
            "status": "failed",
            "model_name": "RandomForestRegressor",
            "baseline_name": "Last-Observation Persistence (y[t-1])",
            "target_unit": TARGET_UNIT,
            "hyperparams": params or {},
            "splits": None,
            "metrics": None,
            "feature_importances": [],
            "artifact_loadable": False,
            "artifact_bytes": None,
            "started_at": started_at,
            "completed_at": _utc_now(),
            "error": err_msg,
            "traceback_tail": traceback.format_exc().splitlines()[-3:],
        }
        with _runs_lock:
            runs = _load_runs_raw()
            runs.insert(0, failed_record)
            _save_runs_raw(runs)
        report(100, f"Training failed: {err_msg}")
        raise


def _make_future_row(
    ts: pd.Timestamp,
    history_appliances: List[float],
    last_exog: Dict[str, float],
    feature_cols: List[str],
) -> Dict[str, float]:
    hours = ts.hour + ts.minute / 60.0
    dow = ts.dayofweek
    row: Dict[str, float] = {
        "hour_sin": float(np.sin(2 * np.pi * hours / 24.0)),
        "hour_cos": float(np.cos(2 * np.pi * hours / 24.0)),
        "dow_sin": float(np.sin(2 * np.pi * dow / 7.0)),
        "dow_cos": float(np.cos(2 * np.pi * dow / 7.0)),
        "is_weekend": float(1.0 if dow >= 5 else 0.0),
        "month": float(ts.month),
    }
    for lag in TARGET_LAGS:
        row[f"target_lag_{lag}"] = float(history_appliances[-lag])
    row["target_roll_mean_6"] = float(np.mean(history_appliances[-6:]))
    row["target_roll_std_6"] = float(np.std(history_appliances[-6:], ddof=1)) if len(history_appliances) >= 6 else 0.0
    row["target_roll_mean_18"] = float(np.mean(history_appliances[-18:]))
    row["target_roll_mean_144"] = float(np.mean(history_appliances[-144:]))
    for k, v in last_exog.items():
        row[k] = float(v)
    return {c: row.get(c, np.nan) for c in feature_cols}


def forecast_range(run_id: str, start_str: str, end_str: str) -> Dict[str, Any]:
    """Generate real predictions from a saved trained artifact for a validated time range."""
    if not run_id:
        raise ValueError("Select a trained model run before generating a forecast.")
    check = verify_run_artifact(run_id)
    if not check["loadable"]:
        raise RuntimeError(f"Cannot generate forecast: {check['error']}")

    try:
        start_ts = pd.to_datetime(start_str)
        end_ts = pd.to_datetime(end_str)
    except Exception:
        raise ValueError("Start and end must be valid ISO timestamps (e.g. 2016-05-25 00:00).")
    if pd.isna(start_ts) or pd.isna(end_ts):
        raise ValueError("Start and end timestamps are required.")
    if start_ts >= end_ts:
        raise ValueError("Start timestamp must be earlier than end timestamp.")

    bundle = get_dataset_bundle()
    feat_df = bundle["feat_df"]
    splits = bundle["splits"]
    clean_df = bundle["clean_df"]

    min_ts = feat_df[DATE_COL].min()
    max_obs_ts = feat_df[DATE_COL].max()
    max_future_ts = max_obs_ts + pd.Timedelta(minutes=INTERVAL_MINUTES * MAX_RECURSIVE_STEPS)

    if start_ts < min_ts:
        raise ValueError(f"Start timestamp is earlier than supported feature range ({min_ts.strftime('%Y-%m-%d %H:%M')}).")
    if end_ts > max_future_ts:
        raise ValueError(
            f"End timestamp exceeds supported horizon. Latest observed is {max_obs_ts.strftime('%Y-%m-%d %H:%M')}; "
            f"recursive forecast supports up to +{MAX_RECURSIVE_STEPS * INTERVAL_MINUTES // 60} hours "
            f"({max_future_ts.strftime('%Y-%m-%d %H:%M')})."
        )

    run_dir = ARTIFACTS_DIR / run_id
    with open(run_dir / "manifest.json", "r", encoding="utf-8") as f:
        manifest = json.load(f)
    feature_cols = manifest["feature_cols"]
    pipe = joblib.load(run_dir / "model.joblib")

    train_end = splits["train"][DATE_COL].max()
    val_end = splits["validation"][DATE_COL].max()

    points: List[Dict[str, Any]] = []
    actuals_eval: List[float] = []
    preds_eval: List[float] = []
    bases_eval: List[float] = []
    split_counts = {"train": 0, "validation": 0, "test": 0, "future_recursive": 0}

    # 1. Observed range (where actual readings exist)
    obs_slice = feat_df.loc[(feat_df[DATE_COL] >= start_ts) & (feat_df[DATE_COL] <= min(end_ts, max_obs_ts))]
    if len(obs_slice) > MAX_FORECAST_POINTS:
        raise ValueError(f"Selected range contains {len(obs_slice)} points (max {MAX_FORECAST_POINTS}, ~7 days). Narrow the window.")

    if len(obs_slice) > 0:
        X_obs = obs_slice[feature_cols]
        y_obs = obs_slice[TARGET_COL].to_numpy(dtype=float)
        p_obs = pipe.predict(X_obs)
        b_obs = obs_slice["target_lag_1"].to_numpy(dtype=float)
        ts_list = obs_slice[DATE_COL].tolist()

        for ts, actual_v, pred_v, base_v in zip(ts_list, y_obs, p_obs, b_obs):
            if ts <= train_end:
                sp = "train"
            elif ts <= val_end:
                sp = "validation"
            else:
                sp = "test"
            split_counts[sp] += 1
            actuals_eval.append(float(actual_v))
            preds_eval.append(float(pred_v))
            bases_eval.append(float(base_v))
            points.append({
                "timestamp": ts.strftime("%Y-%m-%d %H:%M"),
                "actual_wh": round(float(actual_v), 2),
                "predicted_wh": round(float(pred_v), 2),
                "baseline_wh": round(float(base_v), 2),
                "residual_wh": round(float(actual_v - pred_v), 2),
                "split": sp,
                "is_recursive": False,
            })

    # 2. Optional recursive horizon strictly after max_obs_ts (no actuals exist)
    if end_ts > max_obs_ts:
        future_start = max(start_ts, max_obs_ts + pd.Timedelta(minutes=INTERVAL_MINUTES))
        future_grid = pd.date_range(start=future_start, end=end_ts, freq=f"{INTERVAL_MINUTES}min")
        if len(points) + len(future_grid) > MAX_FORECAST_POINTS:
            raise ValueError(f"Selected range exceeds maximum of {MAX_FORECAST_POINTS} points.")
        if len(future_grid) > MAX_RECURSIVE_STEPS:
            raise ValueError(f"Future recursive horizon supports at most {MAX_RECURSIVE_STEPS} steps (8 hours).")

        # Walk step-by-step from max_obs_ts + 10m up to end_ts
        full_grid = pd.date_range(
            start=max_obs_ts + pd.Timedelta(minutes=INTERVAL_MINUTES),
            end=end_ts,
            freq=f"{INTERVAL_MINUTES}min",
        )
        history = clean_df[TARGET_COL].astype(float).tail(200).tolist()
        last_exog = {}
        last_clean_row = clean_df.iloc[-1]
        for col in LAGGED_EXOG_COLS:
            if col in clean_df.columns:
                val = last_clean_row[col]
                last_exog[f"{col}_lag1"] = float(val) if pd.notna(val) else np.nan
        persistence_val = float(history[-1])

        for ts in full_grid:
            row_dict = _make_future_row(ts, history, last_exog, feature_cols)
            pred_v = float(pipe.predict(pd.DataFrame([row_dict], columns=feature_cols))[0])
            pred_v = max(0.0, pred_v)
            history.append(pred_v)
            if ts >= start_ts:
                split_counts["future_recursive"] += 1
                points.append({
                    "timestamp": ts.strftime("%Y-%m-%d %H:%M"),
                    "actual_wh": None,
                    "predicted_wh": round(pred_v, 2),
                    "baseline_wh": round(persistence_val, 2),
                    "residual_wh": None,
                    "split": "future_recursive",
                    "is_recursive": True,
                })

    if not points:
        raise ValueError("No timestamps found within the requested range.")

    window_metrics = None
    if actuals_eval:
        rf_mae = float(mean_absolute_error(actuals_eval, preds_eval))
        rf_rmse = float(root_mean_squared_error(actuals_eval, preds_eval))
        b_mae = float(mean_absolute_error(actuals_eval, bases_eval))
        b_rmse = float(root_mean_squared_error(actuals_eval, bases_eval))
        window_metrics = {
            "evaluated_points": len(actuals_eval),
            "rf_mae_wh": round(rf_mae, 3),
            "rf_rmse_wh": round(rf_rmse, 3),
            "baseline_mae_wh": round(b_mae, 3),
            "baseline_rmse_wh": round(b_rmse, 3),
            "unit": TARGET_UNIT,
        }

    return {
        "run_id": run_id,
        "model_name": manifest.get("model_name"),
        "unit": TARGET_UNIT,
        "start": start_ts.strftime("%Y-%m-%d %H:%M"),
        "end": end_ts.strftime("%Y-%m-%d %H:%M"),
        "point_count": len(points),
        "split_counts": split_counts,
        "contains_in_sample_train": split_counts["train"] > 0,
        "contains_recursive_future": split_counts["future_recursive"] > 0,
        "window_metrics": window_metrics,
        "points": points,
    }
