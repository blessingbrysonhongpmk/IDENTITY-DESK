"""Identity Desk — Lexical URL (Hostname) Risk Classifier.

Trains a leak-free, artifact-free lexical phishing classifier on the official
UCI PhiUSIIL Phishing URL Dataset (Dataset ID 967, CC BY 4.0).

CRITICAL BIAS MITIGATION:
  Raw PhiUSIIL audit showed 100.0% of legitimate rows start with "https://www."
  and 0.0% have a path, versus 48.74% https / 41.36% www / 28.42% path for phishing.
  To prevent learning dataset-collection formatting shortcuts, ALL URLs are reduced
  to lowercase bare hostnames (scheme, "www.", port, path, query, fragment stripped),
  deduplicated strictly by normalized hostname, and split without domain overlap.

Target label convention in this classifier:
  1 = phishing (original PhiUSIIL label == 0)
  0 = legitimate (original PhiUSIIL label == 1)
"""

from __future__ import annotations

import json
import math
import re
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
RAW_CSV = BASE_DIR / "data" / "raw" / "phiusiil" / "PhiUSIIL_Phishing_URL_Dataset.csv"
META_FILE = BASE_DIR / "data" / "raw" / "phiusiil" / "metadata.json"
URL_ARTIFACTS_DIR = BASE_DIR / "artifacts" / "url_lexical"
LATEST_FILE = URL_ARTIFACTS_DIR / "latest.json"

MODEL_VERSION = "1.0.0"
SUSPICIOUS_TOKENS = (
    "login", "signin", "verify", "secure", "account", "update", "bank",
    "wallet", "confirm", "support", "auth", "billing", "unlock", "pay", "free"
)
IPV4_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")


def normalize_to_hostname(raw: str) -> str:
    """Extract lowercase bare hostname matching WHATWG browser parsing (\\ -> / in authority)."""
    s = str(raw or "").strip()
    if not s:
        return ""
    candidate = s if re.match(r"^[a-z][a-z0-9+.-]*://", s, re.I) else "https://" + s
    # Match WHATWG URL parsing: replace backslashes with forward slashes before urlparse
    # so "https://evil.test\\@trusted.edu" resolves to "evil.test", never "trusted.edu".
    candidate = candidate.replace("\\", "/")
    try:
        parsed = urlparse(candidate)
        host = (parsed.hostname or "").strip().lower()
    except Exception:
        return ""
    if host.endswith("."):
        host = host[:-1]
    if host.startswith("www.") and len(host) > 4:
        host = host[4:]
    return host


def shannon_entropy(s: str) -> float:
    if not s:
        return 0.0
    counts = Counter(s)
    n = len(s)
    return -sum((c / n) * math.log2(c / n) for c in counts.values())


def extract_numeric_lexical(host: str) -> List[float]:
    n = max(1, len(host))
    labels = host.split(".")
    tld = labels[-1] if len(labels) > 1 else ""
    digits = sum(ch.isdigit() for ch in host)
    hyphens = host.count("-")
    dots = host.count(".")
    subdomains = max(0, len(labels) - 2)
    vowels = sum(ch in "aeiou" for ch in host if ch.isalpha())
    alpha = max(1, sum(ch.isalpha() for ch in host))
    longest_label = max((len(lb) for lb in labels), default=0)
    is_ipv4 = 1.0 if IPV4_RE.match(host) else 0.0
    has_puny = 1.0 if ("xn--" in host) else 0.0
    kw_hits = sum(1 for tok in SUSPICIOUS_TOKENS if tok in host)
    has_digit_in_sld = 1.0 if (len(labels) >= 2 and any(ch.isdigit() for ch in labels[-2])) else 0.0
    return [
        float(len(host)),
        float(dots),
        float(subdomains),
        float(hyphens),
        float(digits),
        float(digits / n),
        float(shannon_entropy(host)),
        float(len(tld)),
        float(longest_label),
        float(vowels / alpha),
        is_ipv4,
        has_puny,
        float(kw_hits),
        has_digit_in_sld,
    ]


NUMERIC_FEATURE_NAMES = [
    "host_len", "dot_count", "subdomain_count", "hyphen_count", "digit_count",
    "digit_ratio", "entropy", "tld_len", "longest_label_len", "vowel_ratio",
    "is_ipv4", "has_punycode", "suspicious_kw_hits", "digit_in_sld",
]


def _make_feature_df(hosts: List[str]) -> pd.DataFrame:
    arr = np.array([extract_numeric_lexical(h) for h in hosts], dtype=np.float32)
    df = pd.DataFrame(arr, columns=NUMERIC_FEATURE_NAMES)
    df["host_text"] = hosts
    return df


def _eval_metrics(y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray) -> Dict[str, Any]:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def train_url_classifier(random_state: int = 42) -> Dict[str, Any]:
    if not RAW_CSV.exists():
        raise FileNotFoundError(f"PhiUSIIL dataset not found at {RAW_CSV}")
    with open(META_FILE, "r", encoding="utf-8") as f:
        meta = json.load(f)

    raw_df = pd.read_csv(RAW_CSV, usecols=["URL", "label"])
    raw_rows = int(len(raw_df))

    # Original UCI mapping: 0=phishing, 1=legitimate -> flip to standard risk target: 1=phishing, 0=legitimate
    raw_df["y_phish"] = (raw_df["label"] == 0).astype(int)
    raw_df["host"] = raw_df["URL"].map(normalize_to_hostname)
    empty_host_dropped = int((raw_df["host"] == "").sum())
    work = raw_df.loc[raw_df["host"] != "", ["host", "y_phish"]].copy()

    # Check conflicting labels for identical normalized hostnames
    grp = work.groupby("host")["y_phish"].nunique()
    conflict_hosts = set(grp[grp > 1].index)
    conflict_rows_dropped = int(work["host"].isin(conflict_hosts).sum())
    work = work.loc[~work["host"].isin(conflict_hosts)].copy()

    # Deduplicate strictly by normalized hostname (guarantees domain-disjoint splits!)
    before_dedup = int(len(work))
    work = work.drop_duplicates(subset=["host"], keep="first").reset_index(drop=True)
    duplicate_hosts_dropped = int(before_dedup - len(work))

    hosts = work["host"].tolist()
    y = work["y_phish"].to_numpy(dtype=int)

    # Stratified domain-disjoint 70% train / 15% val / 15% untouched test
    idx_all = np.arange(len(hosts))
    idx_train, idx_temp, y_train, y_temp = train_test_split(
        idx_all, y, test_size=0.30, stratify=y, random_state=random_state
    )
    idx_val, idx_test, y_val, y_test = train_test_split(
        idx_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=random_state
    )

    X_train = _make_feature_df([hosts[i] for i in idx_train])
    X_val = _make_feature_df([hosts[i] for i in idx_val])
    X_test = _make_feature_df([hosts[i] for i in idx_test])

    # Majority-class baseline on untouched test set
    majority_cls = int(np.bincount(y_train).argmax())
    base_pred_test = np.full_like(y_test, majority_cls)
    baseline_test_acc = round(float(accuracy_score(y_test, base_pred_test)), 4)

    # Pure lexical pipeline (hostname char n-grams + normalized domain numeric features)
    pre = ColumnTransformer([
        ("char_tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=5, max_features=30000, sublinear_tf=True), "host_text"),
        ("lex_num", StandardScaler(), NUMERIC_FEATURE_NAMES),
    ])
    pipe = Pipeline([
        ("features", pre),
        ("clf", LogisticRegression(C=1.0, max_iter=500, random_state=random_state)),
    ])
    pipe.fit(X_train, y_train)

    val_prob = pipe.predict_proba(X_val)[:, 1]
    val_pred = (val_prob >= 0.5).astype(int)
    val_metrics = _eval_metrics(y_val, val_pred, val_prob)

    test_prob = pipe.predict_proba(X_test)[:, 1]
    test_pred = (test_prob >= 0.5).astype(int)
    test_metrics = _eval_metrics(y_test, test_pred, test_prob)

    # Save & immediately verify reload
    run_id = f"url_run_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    run_dir = URL_ARTIFACTS_DIR / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    model_path = run_dir / "model.joblib"
    joblib.dump(pipe, model_path, compress=3)

    # Smoke reload verification
    reloaded = joblib.load(model_path)
    smoke_host = "secure-login-verify-example.xyz"
    smoke_df = _make_feature_df([smoke_host])
    smoke_p_mem = float(pipe.predict_proba(smoke_df)[0, 1])
    smoke_p_disk = float(reloaded.predict_proba(smoke_df)[0, 1])
    if not np.isclose(smoke_p_mem, smoke_p_disk, rtol=1e-5, atol=1e-5):
        raise RuntimeError(f"Reload check failed: {smoke_p_mem} vs {smoke_p_disk}")

    eval_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    manifest = {
        "model_id": "mdl-url-lexical",
        "model_name": "Lexical URL Risk Classifier",
        "version": MODEL_VERSION,
        "run_id": run_id,
        "training_status": "Trained (verified)",
        "evaluation_date": eval_date,
        "algorithm": "LogisticRegression + Char TF-IDF (3–5) + 14 lexical domain features",
        "positive_class": "phishing (original UCI label == 0)",
        "dataset": {
            "name": meta["name"],
            "source_name": meta["source_name"],
            "source_url": meta["source_url"],
            "license": meta["license"],
            "zip_sha256": meta["zip_sha256"],
            "download_date": meta["download_date"],
        },
        "cleaning": {
            "raw_rows": raw_rows,
            "empty_host_dropped": empty_host_dropped,
            "conflicting_label_rows_dropped": conflict_rows_dropped,
            "duplicate_hostnames_dropped": duplicate_hosts_dropped,
            "unique_domains_modeled": int(len(work)),
            "phishing_domains": int(y.sum()),
            "legitimate_domains": int((y == 0).sum()),
        },
        "bias_mitigation": (
            "Raw PhiUSIIL audit found 100.0% of legitimate URLs had 'https://www.' and 0.0% had paths "
            "(vs 48.7% https / 41.4% www / 28.4% path for phishing). Stripped scheme, 'www.', port, and "
            "path before training so the model learns hostname lexical structure rather than crawl artifacts."
        ),
        "splits": {
            "strategy": "Stratified domain-disjoint 70/15/15 (zero hostname overlap)",
            "train": int(len(idx_train)),
            "validation": int(len(idx_val)),
            "test": int(len(idx_test)),
        },
        "baseline": {
            "name": "Majority-class baseline",
            "majority_class": "phishing" if majority_cls == 1 else "legitimate",
            "test_accuracy": baseline_test_acc,
        },
        "metrics": {
            "validation": val_metrics,
            "test": test_metrics,
        },
        "artifact_bytes": model_path.stat().st_size,
        "artifact_path": str(model_path),
        "smoke_host": smoke_host,
        "smoke_phishing_prob": round(smoke_p_disk, 5),
        "random_state": random_state,
    }
    with open(run_dir / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    with open(LATEST_FILE, "w", encoding="utf-8") as f:
        json.dump({"run_id": run_id}, f, indent=2)

    return manifest


_cached_url_model: Optional[Tuple[str, Any, Dict[str, Any]]] = None


def load_latest_url_model() -> Tuple[Any, Dict[str, Any]]:
    global _cached_url_model
    if not LATEST_FILE.exists():
        raise FileNotFoundError("No trained Lexical URL Risk Classifier artifact found.")
    with open(LATEST_FILE, "r", encoding="utf-8") as f:
        rid = json.load(f)["run_id"]
    if _cached_url_model and _cached_url_model[0] == rid:
        return _cached_url_model[1], _cached_url_model[2]
    run_dir = URL_ARTIFACTS_DIR / rid
    pipe = joblib.load(run_dir / "model.joblib")
    with open(run_dir / "manifest.json", "r", encoding="utf-8") as f:
        manifest = json.load(f)
    _cached_url_model = (rid, pipe, manifest)
    return pipe, manifest


def predict_url(raw_url: str) -> Dict[str, Any]:
    host = normalize_to_hostname(raw_url)
    if not host:
        raise ValueError("Could not extract a valid hostname from the input URL.")
    pipe, manifest = load_latest_url_model()
    feats = _make_feature_df([host])
    prob_phish = float(pipe.predict_proba(feats)[0, 1])
    pred_cls = "phishing" if prob_phish >= 0.5 else "legitimate"
    return {
        "model_id": manifest["model_id"],
        "model_name": manifest["model_name"],
        "model_version": manifest["version"],
        "run_id": manifest["run_id"],
        "normalized_hostname": host,
        "phishing_probability": round(prob_phish, 4),
        "predicted_label": pred_cls,
        "threshold": 0.5,
        "scope_note": "Hostname-only lexical prediction trained on PhiUSIIL (CC BY 4.0). Does not inspect URL paths, live page content, or reputation feeds.",
    }


if __name__ == "__main__":
    result = train_url_classifier()
    print(json.dumps({
        "run_id": result["run_id"],
        "unique_domains": result["cleaning"]["unique_domains_modeled"],
        "conflicts_dropped": result["cleaning"]["conflicting_label_rows_dropped"],
        "dups_dropped": result["cleaning"]["duplicate_hostnames_dropped"],
        "baseline_test_acc": result["baseline"]["test_accuracy"],
        "validation": result["metrics"]["validation"],
        "test": result["metrics"]["test"],
        "artifact_bytes": result["artifact_bytes"],
        "smoke_phishing_prob": result["smoke_phishing_prob"],
    }, indent=2))
