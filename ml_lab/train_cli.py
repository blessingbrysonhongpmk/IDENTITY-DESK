"""Reproducible CLI entry point to train the Identity Desk ML Lab energy model.

Usage:
  cd "e:\my projects\identity-desk"
  py -m ml_lab.train_cli --n-estimators 80 --max-depth 16 --min-samples-leaf 2 --random-state 42
"""

import argparse
import json

from ml_lab.ml_pipeline import train_and_evaluate


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Random Forest energy forecasting model vs baseline.")
    parser.add_argument("--n-estimators", type=int, default=80)
    parser.add_argument("--max-depth", type=str, default="16", help="Integer 3-40 or 'none'")
    parser.add_argument("--min-samples-leaf", type=int, default=2)
    parser.add_argument("--random-state", type=int, default=42)
    args = parser.parse_args()

    max_depth = None if args.max_depth.lower() == "none" else int(args.max_depth)

    def on_progress(pct: int, msg: str) -> None:
        print(f"[{pct:3d}%] {msg}")

    record = train_and_evaluate(
        params={
            "n_estimators": args.n_estimators,
            "max_depth": max_depth,
            "min_samples_leaf": args.min_samples_leaf,
            "random_state": args.random_state,
        },
        progress_cb=on_progress,
    )
    print("\nSAVED RUN SUMMARY:")
    print(json.dumps({
        "run_id": record["run_id"],
        "status": record["status"],
        "artifact_loadable": record["artifact_loadable"],
        "artifact_bytes": record["artifact_bytes"],
        "metrics_test_wh": record["metrics"]["test"],
    }, indent=2))


if __name__ == "__main__":
    main()
