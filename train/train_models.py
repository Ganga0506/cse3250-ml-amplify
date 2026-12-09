import json
from pathlib import Path
import joblib
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# Points to cse3250-ml-amplify/ (one folder above train/)
OUTPUT_DIR = Path(__file__).resolve().parent.parent

data = load_breast_cancer()
X_train, X_test, y_train, y_test = train_test_split(
    data.data, data.target, test_size=0.2, random_state=42
)

# Model v1: Fast Random Forest
v1 = make_pipeline(StandardScaler(), RandomForestClassifier(n_estimators=50, random_state=42))
v1.fit(X_train, y_train)
joblib.dump(v1, OUTPUT_DIR / "model_v1.joblib")

# Model v2: Deeper Gradient Boosting
v2 = make_pipeline(StandardScaler(), GradientBoostingClassifier(n_estimators=150, random_state=42))
v2.fit(X_train, y_train)
joblib.dump(v2, OUTPUT_DIR / "model_v2.joblib")

# Sample vectors & threshold metadata for the frontend and drift monitor
baseline = {
    "sample_benign": X_test[y_test == 1][0].tolist(),
    "sample_malignant": X_test[y_test == 0][0].tolist(),
    "confidence_threshold": 0.75
}

with open(OUTPUT_DIR / "baseline_stats.json", "w") as f:
    json.dump(baseline, f, indent=2)

print(f"Saved model_v1.joblib, model_v2.joblib, and baseline_stats.json to {OUTPUT_DIR}")