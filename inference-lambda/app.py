import json
import os
import time
import uuid
import boto3
import joblib
import numpy as np

s3 = boto3.client("s3")
dynamodb = boto3.resource("dynamodb")

BUCKET_NAME = os.environ["MODEL_BUCKET"]
TABLE_NAME = os.environ.get("TABLE_NAME", "MLPredictions")
table = dynamodb.Table(TABLE_NAME)

MODEL_CACHE = {}

def get_model(version):
    if version not in MODEL_CACHE:
        local_path = f"/tmp/model_{version}.joblib"
        s3.download_file(BUCKET_NAME, f"model_{version}.joblib", local_path)
        MODEL_CACHE[version] = joblib.load(local_path)
        return MODEL_CACHE[version], True
    return MODEL_CACHE[version], False

def lambda_handler(event, context):
    method = event.get("requestContext", {}).get("http", {}).get("method", "POST")
    if method == "OPTIONS":
        return {"statusCode": 200}

    # GET /stats -> feed the Amplify telemetry dashboard
    if event.get("rawPath") == "/stats" or method == "GET":
        items = table.scan(Limit=30).get("Items", [])
        items.sort(key=lambda x: int(x.get("timestamp", 0)), reverse=True)
        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({"items": items}, default=str)
        }

    start = time.perf_counter()
    body = json.loads(event.get("body", "{}"))
    features = np.array([body["features"]], dtype=float)
    version = body.get("version", "v1")

    model, cold_load = get_model(version)
    pred = int(model.predict(features)[0])
    probs = model.predict_proba(features)[0].tolist()
    confidence = float(max(probs))
    latency_ms = round((time.perf_counter() - start) * 1000, 2)

    record = {
        "prediction_id": str(uuid.uuid4()),
        "timestamp": int(time.time()),
        "model_version": version,
        "prediction": pred,
        "confidence": str(round(confidence, 4)),
        "latency_ms": str(latency_ms),
        "cold_s3_load": cold_load,
        "drift_flag": confidence < 0.75
    }
    table.put_item(Item=record)

    return {
        "statusCode": 200,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(record)
    }