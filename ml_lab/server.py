"""FastAPI server for Identity Desk + Identity Desk ML Lab.

Routes:
  /                 -> Existing Identity Desk app (e:/my projects/identity-desk/dist, preserved intact)
  /ml-lab/          -> Identity Desk ML Lab (4-page light UI)
  /api/*            -> Real ML Lab API backed by ml_pipeline.py & persisted joblib artifacts

Run:
  cd "e:\my projects\identity-desk"
  py -m uvicorn ml_lab.server:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from ml_lab import ml_pipeline as mp
from ml_lab import url_classifier as uc
from ml_lab import qr_quishing as qq
from ml_lab import pwd_estimator as pe
from ml_lab import risk_fusion as rf

ROOT_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT_DIR / "dist"
ML_STATIC_DIR = Path(__file__).resolve().parent / "static"

app = FastAPI(title="Identity Desk ML Lab API", version="1.0.0")

# Live background training state
_train_lock = threading.Lock()
_train_state: Dict[str, Any] = {
    "running": False,
    "progress": 0,
    "stage": "Idle",
    "events": [],
    "last_run_id": None,
    "last_error": None,
    "started_at": None,
    "finished_at": None,
}


class TrainRequest(BaseModel):
    n_estimators: int = 80
    max_depth: Optional[int] = 16
    min_samples_leaf: int = 2
    random_state: int = 42


class ForecastRequest(BaseModel):
    run_id: str
    start: str
    end: str


class UrlPredictRequest(BaseModel):
    url: str


class QrPredictRequest(BaseModel):
    payload: str


def _verify_model(
    model_id: str,
    latest_file: Path,
    artifacts_dir: Path,
    rel_prefix: str,
    loader_fn,
    include_browser_weights: bool = False,
) -> Dict[str, Any]:
    import json as _json

    status: Dict[str, Any] = {
        "model_id": model_id,
        "connected": False,
        "verified": False,
        "manifest": None,
        "error": None,
    }
    try:
        if not latest_file.exists():
            raise FileNotFoundError("latest.json pointer missing.")
        rid = _json.loads(latest_file.read_text(encoding="utf-8")).get("run_id")
        if not rid:
            raise ValueError("latest.json does not specify a run_id.")
        run_dir = artifacts_dir / rid
        manifest_path = run_dir / "manifest.json"
        model_path = run_dir / "model.joblib"
        if not manifest_path.exists():
            raise FileNotFoundError(f"Evaluation report missing: {manifest_path.name}")
        if not model_path.exists():
            raise FileNotFoundError(f"Model artifact missing: {model_path.name}")
        disk = _json.loads(manifest_path.read_text(encoding="utf-8"))
        if disk.get("run_id") != rid or disk.get("model_id") != model_id:
            raise ValueError("Evaluation report run_id/model_id does not match latest artifact pointer.")
        expected_bytes = disk.get("artifact_bytes")
        actual_bytes = model_path.stat().st_size
        if expected_bytes is not None and actual_bytes != expected_bytes:
            raise ValueError(f"Model artifact size mismatch ({actual_bytes} vs report {expected_bytes} bytes).")

        loaded = loader_fn()
        loaded_manifest = loaded[-1]
        if loaded_manifest.get("version") != disk.get("version") or loaded_manifest.get("run_id") != rid:
            raise ValueError("Loaded model metadata does not match saved evaluation report.")

        manifest_out: Dict[str, Any] = {
            "model_id": disk["model_id"],
            "model_name": disk["model_name"],
            "run_id": disk["run_id"],
            "version": disk["version"],
            "training_status": "Trained (verified)",
            "evaluation_date": disk["evaluation_date"],
            "algorithm": disk.get("algorithm"),
            "positive_class": disk.get("positive_class"),
            "metrics_test": disk["metrics"]["test"],
            "metrics_validation": disk["metrics"].get("validation"),
            "per_corpus_test_auc": disk["metrics"].get("per_corpus_test_auc"),
            "baseline": disk.get("baseline"),
            "baselines": disk.get("baselines"),
            "baseline_test_accuracy": (disk.get("baseline") or {}).get("test_accuracy"),
            "splits": disk.get("splits"),
            "cleaning": disk.get("cleaning"),
            "dataset": disk.get("dataset"),
            "bias_mitigation": disk.get("bias_mitigation"),
            "feature_weights": disk.get("feature_weights"),
            "base_model_run_id": disk.get("base_model_run_id"),
            "classes": disk.get("classes"),
            "artifact_bytes": actual_bytes,
            "report_file": f"{rel_prefix}/{rid}/manifest.json",
            "artifact_file": f"{rel_prefix}/{rid}/model.joblib",
        }
        status["connected"] = True
        status["verified"] = True
        status["manifest"] = manifest_out
        if include_browser_weights:
            wp = run_dir / "browser_weights.json"
            if wp.exists():
                status["browser_weights"] = _json.loads(wp.read_text(encoding="utf-8"))
            else:
                status["verified"] = False
                status["error"] = "browser_weights.json missing."
    except Exception as exc:
        status["error"] = str(exc)
    return status


@app.get("/api/security/models")
def api_security_models() -> Dict[str, Any]:
    url_s = _verify_model(
        "mdl-url-lexical", uc.LATEST_FILE, uc.URL_ARTIFACTS_DIR,
        "ml_lab/artifacts/url_lexical", uc.load_latest_url_model,
    )
    qr_s = _verify_model(
        "mdl-qr-tamper", qq.LATEST_FILE, qq.ARTIFACTS_DIR,
        "ml_lab/artifacts/qr_quishing", qq.load_latest_qr_model,
    )
    pwd_s = _verify_model(
        "mdl-pwd-pattern", pe.LATEST_FILE, pe.ARTIFACTS_DIR,
        "ml_lab/artifacts/pwd_pattern", pe.load_latest_pwd_model,
        include_browser_weights=True,
    )
    fus_s = _verify_model(
        "mdl-risk-fusion", rf.LATEST_FILE, rf.ARTIFACTS_DIR,
        "ml_lab/artifacts/risk_fusion", rf.load_latest_fusion_model,
    )
    return {
        "url_lexical": url_s,
        "qr_tamper": qr_s,
        "pwd_pattern": pwd_s,
        "risk_fusion": fus_s,
    }


@app.post("/api/security/url-predict")
def api_security_url_predict(req: UrlPredictRequest) -> Dict[str, Any]:
    try:
        return uc.predict_url(req.url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"URL classifier inference failed: {exc}")


@app.post("/api/security/qr-predict")
def api_security_qr_predict(req: QrPredictRequest) -> Dict[str, Any]:
    try:
        return qq.predict_qr_payload(req.payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"QR quishing inference failed: {exc}")


@app.post("/api/security/risk-fuse")
def api_security_risk_fuse(req: UrlPredictRequest) -> Dict[str, Any]:
    try:
        return rf.fuse_and_explain_url(req.url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Risk fusion failed: {exc}")


@app.get("/api/health")
def api_health() -> Dict[str, Any]:
    raw_ok = mp.RAW_CSV.exists()
    runs = mp.list_runs()
    trained = [r for r in runs if r.get("status") == "trained" and r.get("artifact_loadable")]
    return {
        "status": "ok",
        "dataset_present": raw_ok,
        "runs_total": len(runs),
        "trained_loadable_runs": len(trained),
    }


@app.get("/api/overview")
def api_overview() -> Dict[str, Any]:
    dataset_error = None
    metadata = None
    quality = None
    split_summary = None
    supported_range = None
    try:
        bundle = mp.get_dataset_bundle()
        metadata = bundle["metadata"]
        quality = bundle["quality"]
        split_summary = bundle["split_summary"]
        feat_df = bundle["feat_df"]
        supported_range = {
            "feature_start": feat_df[mp.DATE_COL].min().strftime("%Y-%m-%d %H:%M"),
            "feature_end": feat_df[mp.DATE_COL].max().strftime("%Y-%m-%d %H:%M"),
            "recursive_end": (
                feat_df[mp.DATE_COL].max()
                + __import__("pandas").Timedelta(minutes=mp.INTERVAL_MINUTES * mp.MAX_RECURSIVE_STEPS)
            ).strftime("%Y-%m-%d %H:%M"),
        }
    except Exception as exc:
        dataset_error = str(exc)

    runs = mp.list_runs()
    latest_run = runs[0] if runs else None
    latest_trained = next(
        (r for r in runs if r.get("status") == "trained" and r.get("artifact_loadable")),
        None,
    )
    with _train_lock:
        t_state = dict(_train_state)

    return {
        "dataset_error": dataset_error,
        "metadata": metadata,
        "quality": quality,
        "splits": split_summary,
        "supported_range": supported_range,
        "runs_count": len(runs),
        "latest_run": latest_run,
        "latest_trained_run": latest_trained,
        "training_state": t_state,
    }


@app.get("/api/dataset/summary")
def api_dataset_summary() -> Dict[str, Any]:
    try:
        bundle = mp.get_dataset_bundle()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    return {
        "metadata": bundle["metadata"],
        "quality": bundle["quality"],
        "splits": bundle["split_summary"],
        "feature_cols": bundle["feature_cols"],
        "columns": mp.COLUMN_DEFINITIONS,
        "raw_columns": list(bundle["clean_df"].columns),
        "data_origin": "real_dataset",
    }


@app.get("/api/dataset/rows")
def api_dataset_rows(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=5, le=100),
    date_prefix: Optional[str] = Query(None),
    sort: str = Query("desc"),
) -> Dict[str, Any]:
    try:
        bundle = mp.get_dataset_bundle()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    df = bundle["clean_df"]
    if date_prefix:
        prefix = date_prefix.strip()
        if prefix:
            mask = df[mp.DATE_COL].dt.strftime("%Y-%m-%d %H:%M:%S").str.contains(prefix, regex=False)
            df = df.loc[mask]

    ascending = sort == "asc"
    df_sorted = df.sort_values(mp.DATE_COL, ascending=ascending, kind="mergesort")
    total = int(len(df_sorted))
    total_pages = max(1, (total + page_size - 1) // page_size)
    safe_page = min(page, total_pages)
    start_idx = (safe_page - 1) * page_size
    page_df = df_sorted.iloc[start_idx : start_idx + page_size]

    preview_cols = [
        c for c in ["date", "Appliances", "lights", "T1", "RH_1", "T2", "T6", "T_out", "RH_out", "Press_mm_hg", "Windspeed"]
        if c in page_df.columns
    ]
    rows = []
    for _, r in page_df.iterrows():
        item: Dict[str, Any] = {}
        for c in preview_cols:
            if c == mp.DATE_COL:
                item[c] = r[c].strftime("%Y-%m-%d %H:%M:%S")
            else:
                val = r[c]
                item[c] = None if __import__("pandas").isna(val) else round(float(val), 2)
        rows.append(item)

    return {
        "data_origin": "real_dataset",
        "page": safe_page,
        "page_size": page_size,
        "total_rows": total,
        "total_pages": total_pages,
        "sort": "asc" if ascending else "desc",
        "columns": preview_cols,
        "rows": rows,
    }


@app.get("/api/runs")
def api_runs() -> Dict[str, Any]:
    return {"runs": mp.list_runs()}


@app.get("/api/runs/{run_id}")
def api_run_detail(run_id: str) -> Dict[str, Any]:
    runs = mp.list_runs()
    found = next((r for r in runs if r.get("run_id") == run_id), None)
    if not found:
        raise HTTPException(status_code=404, detail=f"Training run '{run_id}' not found.")
    return found


@app.post("/api/runs/{run_id}/verify")
def api_verify_run(run_id: str) -> Dict[str, Any]:
    res = mp.verify_run_artifact(run_id)
    if not res["loadable"]:
        return JSONResponse(status_code=422, content=res)
    return res


@app.get("/api/runs/{run_id}/report")
def api_run_report(run_id: str) -> Dict[str, Any]:
    try:
        return mp.build_run_report(run_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/train/status")
def api_train_status() -> Dict[str, Any]:
    with _train_lock:
        return dict(_train_state)


def _background_train(params: Dict[str, Any]) -> None:
    def on_progress(pct: int, msg: str) -> None:
        with _train_lock:
            _train_state["progress"] = pct
            _train_state["stage"] = msg
            _train_state["events"].append({
                "time": mp._utc_now(),
                "pct": pct,
                "stage": msg,
            })

    try:
        record = mp.train_and_evaluate(params=params, progress_cb=on_progress)
        with _train_lock:
            _train_state["running"] = False
            _train_state["progress"] = 100
            _train_state["stage"] = "Completed and verified"
            _train_state["last_run_id"] = record["run_id"]
            _train_state["last_error"] = None
            _train_state["finished_at"] = record["completed_at"]
    except Exception as exc:
        with _train_lock:
            _train_state["running"] = False
            _train_state["progress"] = 100
            _train_state["stage"] = "Failed"
            _train_state["last_error"] = str(exc)
            _train_state["finished_at"] = mp._utc_now()
            _train_state["events"].append({
                "time": mp._utc_now(),
                "pct": 100,
                "stage": f"Error: {exc}",
            })


@app.post("/api/train")
def api_start_train(req: TrainRequest) -> Dict[str, Any]:
    try:
        clean_params = mp.validate_hyperparams(req.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    with _train_lock:
        if _train_state["running"]:
            raise HTTPException(status_code=409, detail="A training run is already in progress.")
        now_ts = mp._utc_now()
        _train_state["running"] = True
        _train_state["progress"] = 2
        _train_state["stage"] = "Queued training job..."
        _train_state["events"] = [{"time": now_ts, "pct": 2, "stage": "Queued training job..."}]
        _train_state["last_error"] = None
        _train_state["started_at"] = now_ts
        _train_state["finished_at"] = None

    t = threading.Thread(target=_background_train, args=(clean_params,), daemon=True)
    t.start()
    return {"accepted": True, "params": clean_params}


@app.post("/api/forecast")
def api_forecast(req: ForecastRequest) -> Dict[str, Any]:
    try:
        return mp.forecast_range(req.run_id, req.start, req.end)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Unexpected inference error: {exc}")


# Serve ML Lab static UI at /ml-lab/
@app.get("/ml-lab")
def ml_lab_redirect():
    return RedirectResponse(url="/ml-lab/")


if ML_STATIC_DIR.exists():
    app.mount("/ml-lab", StaticFiles(directory=str(ML_STATIC_DIR), html=True), name="ml-lab")


# Serve existing Identity Desk untouched at /
if DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(DIST_DIR), html=True), name="identity-desk")
