# IDENTITY-DESK

Identity Desk is a local-first security analysis workspace with four trained, artifact-verified `CC BY 4.0` ML models and a separate electricity-consumption forecasting **ML Lab** (`/ml-lab/`).

## Features

- **Overview**: Unified deduplicated risk summary, alert banner, quick actions, sortable/searchable/paginated activity table, and honest data-source status.
- **URL Analysis**: Deterministic local syntax inspector (`dist/engine.js`) paired with the live **Lexical URL Risk Classifier**, **Risk Fusion & Explanation Layer**, and additive log-odds feature explanations.
- **Password Assessment**: Single-column privacy-first checker. Entered passwords are cleared on submit, never stored, and never transmitted to any server. ML pattern estimation runs 100% locally in browser memory via exported model weights (`browser_weights.json`).
- **QR Scanner**: Local PNG/JPEG decoding via `jsQR.js` paired with the **QR Tampering / Quishing Detector** (`decode-then-classify`).
- **Activity Monitor & Reports**: Shared deduplicated record store (`Actual` local checks kept separate from `Sample` records), filtering, CSV/JSON export, and print styling.
- **Model Information**: Displays live verification status directly against each model's saved artifact (`model.joblib`) and evaluation report (`manifest.json`), showing `Verification unavailable` when offline or unverified.
- **ML Lab (`/ml-lab/`)**: Separate electricity-consumption forecasting demonstration trained on the UCI Appliances Energy Prediction dataset (not a cyber-threat model).

## Trained Security Models (`v1.0.0`, `2026-12-26`)

| Model | Run ID | Dataset (`CC BY 4.0`) | Untouched Test Metrics |
|---|---|---|---|
| Lexical URL Risk Classifier | `url_run_20261226_112606_abb28f` | UCI PhiUSIIL (ID 967, `219,036` unique bare hostnames) | Acc 88.1% · Prec 93.9% · Rec 73.9% · F1 0.827 · AUC 0.922 (`n=32,856`; majority baseline 61.5%) |
| QR Tampering / Quishing Detector | `qr_run_20261226_124229_9a8c38` | Zenodo Quishing Benchmark (`10.5281/zenodo.21242141`, `1,853` real photographed QR codes) | Decode-first: Acc 71.3% · Prec 80.2% · Rec 59.0% · F1 0.680 · AUC 0.848 (`n=279`; image-only baseline AUC 0.435) |
| Passphrase Pattern Estimator | `pwd_run_20261226_124222_d8e403` | Hugging Face PWLDS (`49,953` uniformly sampled unique synthetic passwords, 5 classes) | Acc 90.9% · Macro F1 0.907 · Within-1-class 96.9% (`n=7,493`; baseline 20.0%) |
| Risk Fusion & Explanation Layer | `fusion_run_20261226_124235_0d85b1` | PhiUSIIL held-out validation fit (`n=32,855`) → untouched test (`n=32,856`) | Acc 88.1% · Prec 92.7% · Rec 75.0% · F1 0.829 · AUC 0.922 · Brier 0.0911 · Log loss 0.2991 |

## Run Locally

### Full app (FastAPI backend + live model verification + ML Lab)
```powershell
py -m uvicorn ml_lab.server:app --host 127.0.0.1 --port 8000
```
Open `http://127.0.0.1:8000/` (Identity Desk) or `http://127.0.0.1:8000/ml-lab/` (ML Lab).

### Standalone offline frontend (local rules only)
```powershell
Set-Location dist
py -m http.server 8000
```
Offline mode intentionally displays `Verification unavailable` on Model Information because the backend cannot verify saved artifacts and evaluation reports.

## Reproduce Training

Raw downloaded datasets (~110 MB) are excluded via `.gitignore`. Place the raw files under `ml_lab/data/raw/` (PhiUSIIL, Quishing Benchmark, PWLDS, UCI Energy), then run:

```powershell
py -m ml_lab.url_classifier
py -m ml_lab.qr_quishing
py -m ml_lab.pwd_estimator
py -m ml_lab.risk_fusion
py -m ml_lab.train_cli
```

## Limitations & Data Integrity

- Live external threat feeds, WHOIS lookups, and password breach databases are disconnected and labelled accordingly.
- Overall workspace `securityScore` is intentionally `null` (`No data available`) rather than fabricated.
- Physical sticker-overlay QR tampering is not reliably detectable from image-only structural features on real photographs (reflected honestly in the `0.435` image-only baseline AUC).
- PWLDS password labels are synthetically generated (privacy-safe; no real breached user passwords).
