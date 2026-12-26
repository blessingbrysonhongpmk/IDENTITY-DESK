"""Identity Desk — Passphrase Pattern Estimator (Zero-Transmission Browser Model).

Trains a real multinomial LogisticRegression model on the CC BY 4.0
InfinitodeLTD/PWLDS dataset (50,000 uniformly sampled unique passwords across
5 strength classes: 0=very_weak, 1=weak, 2=average, 3=strong, 4=very_strong).

PRIVACY GUARANTEE:
  The learned StandardScaler (mean, scale) and LogisticRegression (coef, intercept)
  weights are exported to browser_weights.json so inference runs 100% LOCALLY
  inside browser memory in JavaScript. User-entered passwords are NEVER sent
  to any server, NEVER logged, and NEVER stored.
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

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data" / "raw" / "pwlds"
SAMPLE_CSV = RAW_DIR / "pwlds_sampled_50k.csv"
RAW_META_JSON = RAW_DIR / "metadata.json"
ARTIFACTS_DIR = BASE_DIR / "artifacts" / "pwd_pattern"
LATEST_FILE = ARTIFACTS_DIR / "latest.json"

MODEL_VERSION = "1.0.0"
CLASS_LABELS = ["Very weak", "Weak", "Average", "Strong", "Very strong"]
KBD_WALKS = ["qwerty", "qwert", "asdfg", "asdf", "zxcvb", "zxcv", "qazwsx", "12345", "1234", "09876", "9876", "password"]
COMMON_TOKENS = ["password", "admin", "login", "welcome", "letmein", "dragon", "monkey", "master", "qwerty", "iloveyou", "abc123", "123456", "pass"]

FEATURE_NAMES = [
    "length", "unique_ratio", "has_lower", "has_upper", "has_digit", "has_symbol",
    "lower_ratio", "upper_ratio", "digit_ratio", "symbol_ratio", "class_count",
    "char_entropy", "total_entropy", "max_repeat_run", "has_repeat_block",
    "has_seq_run", "has_kbd_walk", "common_token_hit",
]


def _fold_leet(s: str) -> str:
    return (
        s.lower()
        .replace("@", "a").replace("4", "a")
        .replace("3", "e")
        .replace("1", "i").replace("!", "i")
        .replace("0", "o")
        .replace("$", "s").replace("5", "s")
        .replace("7", "t")
    )


def _shannon_entropy(s: str) -> float:
    if not s:
        return 0.0
    c = Counter(s)
    n = len(s)
    return -sum((v / n) * math.log2(v / n) for v in c.values())


def extract_pwd_features(raw: str) -> List[float]:
    s = str(raw or "")
    n = len(s)
    if n == 0:
        return [0.0] * len(FEATURE_NAMES)
    lower = sum(1 for ch in s if "a" <= ch <= "z")
    upper = sum(1 for ch in s if "A" <= ch <= "Z")
    digit = sum(1 for ch in s if "0" <= ch <= "9")
    symbol = max(0, n - lower - upper - digit)
    has_l = 1.0 if lower > 0 else 0.0
    has_u = 1.0 if upper > 0 else 0.0
    has_d = 1.0 if digit > 0 else 0.0
    has_s = 1.0 if symbol > 0 else 0.0
    uniq_ratio = len(set(s)) / n
    ent = _shannon_entropy(s)
    total_ent = n * ent

    max_run = 1
    cur = 1
    for i in range(1, n):
        if s[i] == s[i - 1]:
            cur += 1
            if cur > max_run:
                max_run = cur
        else:
            cur = 1

    has_rep_block = 0.0
    for k in range(2, 6):
        if k * 2 <= n:
            for i in range(0, n - 2 * k + 1):
                if s[i : i + k] == s[i + k : i + 2 * k]:
                    has_rep_block = 1.0
                    break
        if has_rep_block:
            break

    has_seq = 0.0
    sl = s.lower()
    for i in range(0, n - 2):
        c0, c1, c2 = ord(sl[i]), ord(sl[i + 1]), ord(sl[i + 2])
        is_alnum = (sl[i].isalnum() and sl[i + 1].isalnum() and sl[i + 2].isalnum())
        if is_alnum and ((c1 == c0 + 1 and c2 == c1 + 1) or (c1 == c0 - 1 and c2 == c1 - 1)):
            has_seq = 1.0
            break

    has_kbd = 1.0 if any(w in sl for w in KBD_WALKS) else 0.0
    folded = _fold_leet(s)
    common_hit = 1.0 if any(tok in folded for tok in COMMON_TOKENS) else 0.0

    return [
        float(n), float(uniq_ratio), has_l, has_u, has_d, has_s,
        float(lower / n), float(upper / n), float(digit / n), float(symbol / n),
        float(has_l + has_u + has_d + has_s),
        float(ent), float(total_ent), float(max_run),
        has_rep_block, has_seq, has_kbd, common_hit,
    ]


def train_pwd_estimator(random_state: int = 42) -> Dict[str, Any]:
    if not SAMPLE_CSV.exists():
        raise FileNotFoundError(f"PWLDS sample missing: {SAMPLE_CSV}")
    raw_meta = json.loads(RAW_META_JSON.read_text(encoding="utf-8"))
    df = pd.read_csv(SAMPLE_CSV, dtype={"Password": str, "Strength_Level": int}, keep_default_na=False)
    raw_rows = int(len(df))
    df = df.drop_duplicates(subset=["Password"], keep="first").reset_index(drop=True)
    dups_dropped = raw_rows - int(len(df))

    pwds = df["Password"].tolist()
    y = df["Strength_Level"].to_numpy(dtype=int)
    X = np.array([extract_pwd_features(p) for p in pwds], dtype=np.float64)

    X_train, X_temp, y_train, y_temp = train_test_split(
        X, y, test_size=0.30, stratify=y, random_state=random_state
    )
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=random_state
    )

    maj = int(np.bincount(y_train).argmax())
    maj_acc = round(float(accuracy_score(y_test, np.full_like(y_test, maj))), 4)

    pipe = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(C=1.0, max_iter=1000, random_state=random_state)),
    ])
    pipe.fit(X_train, y_train)

    def eval_split(Xs: np.ndarray, ys: np.ndarray) -> Dict[str, Any]:
        yp = pipe.predict(Xs)
        acc = float(accuracy_score(ys, yp))
        macro_f1 = float(f1_score(ys, yp, average="macro", zero_division=0))
        within_one = float((np.abs(yp - ys) <= 1).mean())
        cm = confusion_matrix(ys, yp, labels=[0, 1, 2, 3, 4]).tolist()
        return {
            "accuracy": round(acc, 4),
            "macro_f1": round(macro_f1, 4),
            "within_one_class_acc": round(within_one, 4),
            "confusion_matrix": cm,
        }

    val_metrics = eval_split(X_val, y_val)
    test_metrics = eval_split(X_test, y_test)

    # Export exact weights for zero-transmission local browser inference
    scaler = pipe.named_steps["scaler"]
    clf = pipe.named_steps["clf"]
    run_id = f"pwd_run_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    run_dir = ARTIFACTS_DIR / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    model_path = run_dir / "model.joblib"
    weights_path = run_dir / "browser_weights.json"
    joblib.dump(pipe, model_path, compress=3)

    browser_weights = {
        "model_id": "mdl-pwd-pattern",
        "version": MODEL_VERSION,
        "run_id": run_id,
        "classes": [int(c) for c in clf.classes_],
        "class_labels": CLASS_LABELS,
        "feature_names": FEATURE_NAMES,
        "kbd_walks": KBD_WALKS,
        "common_tokens": COMMON_TOKENS,
        "mean": [round(float(v), 8) for v in scaler.mean_],
        "scale": [round(float(v), 8) for v in scaler.scale_],
        "coef": [[round(float(v), 8) for v in row] for row in clf.coef_],
        "intercept": [round(float(v), 8) for v in clf.intercept_],
    }
    weights_path.write_text(json.dumps(browser_weights, indent=2), encoding="utf-8")

    # Smoke reload + manual softmax math parity check (proves JS formula == sklearn)
    reloaded = joblib.load(model_path)
    smoke_samples = ["123456", "abcabcabcabcabc", "P@ssw0rd12345678", "timber-harbor-lantern-quartz-48"]
    smoke_out = []
    for sp in smoke_samples:
        fx = np.array(extract_pwd_features(sp), dtype=np.float64)
        p_sk = reloaded.predict_proba(fx.reshape(1, -1))[0]
        z = (fx - np.array(browser_weights["mean"])) / np.array(browser_weights["scale"])
        logits = np.array(browser_weights["coef"]) @ z + np.array(browser_weights["intercept"])
        ex = np.exp(logits - logits.max())
        p_js = ex / ex.sum()
        assert np.allclose(p_sk, p_js, atol=1e-4), f"Weight parity mismatch on {sp}: {p_sk} vs {p_js}"
        pred = int(p_js.argmax())
        smoke_out.append({"label": CLASS_LABELS[pred], "expected_score_0_100": round(float(np.dot(p_js, [0, 25, 50, 75, 100])), 1)})

    manifest = {
        "model_id": "mdl-pwd-pattern",
        "model_name": "Passphrase Pattern Estimator",
        "version": MODEL_VERSION,
        "run_id": run_id,
        "training_status": "Trained (verified)",
        "evaluation_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "algorithm": "Multinomial LogisticRegression + StandardScaler (18 pattern/entropy features; exported for zero-transmission in-browser inference)",
        "classes": CLASS_LABELS,
        "dataset": {
            "name": raw_meta["name"],
            "source_name": raw_meta["source_name"],
            "source_url": raw_meta["source_url"],
            "license": raw_meta["license"],
            "sample_csv_sha256": raw_meta["sample_csv_sha256"],
            "download_date": raw_meta["download_date"],
        },
        "cleaning": {
            "raw_rows": raw_rows,
            "duplicates_dropped": dups_dropped,
            "unique_passwords_modeled": int(len(df)),
        },
        "splits": {
            "strategy": "Stratified 70/15/15",
            "train": int(len(X_train)),
            "validation": int(len(X_val)),
            "test": int(len(X_test)),
        },
        "baseline": {
            "name": "Majority-class baseline (5 classes)",
            "test_accuracy": maj_acc,
        },
        "metrics": {
            "validation": val_metrics,
            "test": test_metrics,
        },
        "bias_mitigation": (
            "Sampled across 20 evenly spaced HTTP Range windows per official PWLDS class file to eliminate "
            "alphabetical prefix bias. Limitation: PWLDS is synthetically generated (privacy-safe; no real "
            "user breach corpus). Weights execute locally in browser memory — passwords never leave the device."
        ),
        "artifact_bytes": model_path.stat().st_size,
        "artifact_path": str(model_path),
        "weights_bytes": weights_path.stat().st_size,
        "smoke_checks": smoke_out,
        "random_state": random_state,
    }
    (run_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    LATEST_FILE.write_text(json.dumps({"run_id": run_id}, indent=2), encoding="utf-8")
    return manifest


def load_latest_pwd_model() -> Tuple[Dict[str, Any], Dict[str, Any]]:
    if not LATEST_FILE.exists():
        raise FileNotFoundError("No trained Passphrase Pattern Estimator artifact found.")
    rid = json.loads(LATEST_FILE.read_text(encoding="utf-8"))["run_id"]
    run_dir = ARTIFACTS_DIR / rid
    _ = joblib.load(run_dir / "model.joblib")  # verify sklearn artifact loads cleanly
    weights = json.loads((run_dir / "browser_weights.json").read_text(encoding="utf-8"))
    manifest = json.loads((run_dir / "manifest.json").read_text(encoding="utf-8"))
    return weights, manifest


if __name__ == "__main__":
    m = train_pwd_estimator()
    print(json.dumps({
        "run_id": m["run_id"],
        "unique_passwords": m["cleaning"]["unique_passwords_modeled"],
        "baseline_acc": m["baseline"]["test_accuracy"],
        "validation": {k: v for k, v in m["metrics"]["validation"].items() if k != "confusion_matrix"},
        "test": {k: v for k, v in m["metrics"]["test"].items() if k != "confusion_matrix"},
        "smoke_checks": m["smoke_checks"],
        "artifact_bytes": m["artifact_bytes"],
        "weights_bytes": m["weights_bytes"],
    }, indent=2))
