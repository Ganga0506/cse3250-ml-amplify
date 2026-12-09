import boto3

sns = boto3.client("sns")
TOPIC_ARN = "arn:aws:sns:us-east-1:428035475984:MLDriftAlerts"

def lambda_handler(event, context):
    for record in event.get("Records", []):
        if record.get("eventName") != "INSERT":
            continue
        new_img = record["dynamodb"]["NewImage"]
        confidence = float(new_img["confidence"]["S"])
        version = new_img["model_version"]["S"]
        pred_id = new_img["prediction_id"]["S"]
        latency = new_img["latency_ms"]["S"]

        if confidence < 0.75:
            sns.publish(
                TopicArn=TOPIC_ARN,
                Subject=f"[ML Drift Alert] Low Confidence ({confidence}) on Model {version}",
                Message=(
                    f"Drift threshold breached!\n"
                    f"Prediction ID: {pred_id}\n"
                    f"Model Version: {version}\n"
                    f"Confidence: {confidence} (Threshold: 0.75)\n"
                    f"Inference Latency: {latency} ms"
                )
            )
    return {"statusCode": 200}