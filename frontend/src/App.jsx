import { useEffect, useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const BENIGN_SAMPLE = [
  12.47, 18.6, 81.09, 481.9, 0.09965, 0.1058, 0.08005, 0.03821, 0.1925, 0.06373,
  0.3961, 1.044, 2.497, 30.29, 0.006953, 0.01911, 0.02701, 0.01037, 0.01782, 0.003586,
  14.97, 24.64, 96.05, 677.9, 0.1426, 0.2378, 0.2671, 0.1015, 0.3014, 0.0875
];

const MALIGNANT_SAMPLE = [
  17.99, 10.38, 122.8, 1001.0, 0.1184, 0.2776, 0.3001, 0.1471, 0.2419, 0.07871,
  1.095, 0.9053, 8.589, 153.4, 0.006399, 0.04904, 0.05373, 0.01587, 0.03003, 0.006193,
  25.38, 17.33, 184.6, 2019.0, 0.1622, 0.6656, 0.7119, 0.2654, 0.4601, 0.1189
];

export default function App() {
  const [version, setVersion] = useState("v1");
  const [features, setFeatures] = useState(BENIGN_SAMPLE);
  const [sampleLabel, setSampleLabel] = useState("Benign Preset");
  const [latestResult, setLatestResult] = useState(null);
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchStats = async () => {
    if (!API_URL) return;
    try {
      const res = await fetch(`${API_URL}/stats`);
      const data = await res.json();
      setStats(data.items || []);
    } catch (err) {
      console.error("Stats fetch error:", err);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const loadPreset = (type) => {
    if (type === "benign") {
      setFeatures(BENIGN_SAMPLE);
      setSampleLabel("Benign Preset");
    } else if (type === "malignant") {
      setFeatures(MALIGNANT_SAMPLE);
      setSampleLabel("Malignant Preset");
    } else {
      // Inject strong noise to lower confidence below 0.75 and trigger drift alert
      const drifted = BENIGN_SAMPLE.map((val, idx) =>
        idx % 2 === 0 ? val * 1.9 : val * 0.25
      );
      setFeatures(drifted);
      setSampleLabel("Noisy / Drifted Sample");
    }
  };

  const runInference = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, features }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLatestResult(data);
      await fetchStats();
    } catch (err) {
      setError(`Inference failed: ${err.message}. Check VITE_API_URL and Lambda CORS.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <h1>CSE 3250: Serverless ML Inference & Drift Monitor</h1>
      <p style={{ color: "#555" }}>
        Hosted on <strong>AWS Amplify</strong> • Inference via <strong>S3 + ECR Lambda</strong> • Drift Alerts via <strong>DynamoDB Streams + SNS</strong>
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 20 }}>
        {/* Left Card: Controls */}
        <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
          <h2>1. Run Inference</h2>

          <label style={{ display: "block", marginBottom: 12 }}>
            <strong>Model Artifact (from S3): </strong>
            <select value={version} onChange={(e) => setVersion(e.target.value)} style={{ padding: 6 }}>
              <option value="v1">v1 — Random Forest (50 trees)</option>
              <option value="v2">v2 — Gradient Boosting (150 trees)</option>
            </select>
          </label>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <button onClick={() => loadPreset("benign")}>Benign Sample</button>
            <button onClick={() => loadPreset("malignant")}>Malignant Sample</button>
            <button onClick={() => loadPreset("drift")} style={{ background: "#fff3cd", border: "1px solid #ffc107" }}>
              Inject Drifted Sample
            </button>
          </div>

          <p style={{ fontSize: 13, color: "#444" }}>
            Active Input: <strong>{sampleLabel}</strong> (30 features)
          </p>

          <button
            onClick={runInference}
            disabled={loading}
            style={{
              padding: "10px 18px",
              background: "#0066cc",
              color: "white",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            {loading ? "Running Lambda..." : "Run Prediction"}
          </button>

          {error && <p style={{ color: "crimson", marginTop: 10 }}>{error}</p>}
        </div>

        {/* Right Card: Latest Prediction Result */}
        <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
          <h2>2. Latest Response Telemetry</h2>
          {!latestResult ? (
            <p style={{ color: "#777" }}>Click "Run Prediction" to invoke the Lambda container.</p>
          ) : (
            <div>
              <p>
                <strong>Prediction:</strong>{" "}
                {latestResult.prediction === 1 ? "Benign (1)" : "Malignant (0)"}
              </p>
              <p>
                <strong>Confidence:</strong> {(parseFloat(latestResult.confidence) * 100).toFixed(2)}%
              </p>
              <p>
                <strong>Lambda Latency:</strong> {latestResult.latency_ms} ms
              </p>
              <p>
                <strong>S3 Cold Load:</strong>{" "}
                <span style={{ color: latestResult.cold_s3_load ? "#d97706" : "#16a34a", fontWeight: "bold" }}>
                  {latestResult.cold_s3_load ? "TRUE (Fetched from S3)" : "FALSE (Warm /tmp Cache)"}
                </span>
              </p>
              <p>
                <strong>Drift Status:</strong>{" "}
                <span style={{ color: latestResult.drift_flag ? "crimson" : "#16a34a", fontWeight: "bold" }}>
                  {latestResult.drift_flag ? "DRIFT ALERT TRIGGERED (< 75%)" : "Normal"}
                </span>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Table: DynamoDB Audit Log */}
      <div style={{ marginTop: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2>3. Live DynamoDB Prediction & Drift Log</h2>
          <button onClick={fetchStats}>Refresh Logs</button>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 10, fontSize: 14 }}>
          <thead>
            <tr style={{ background: "#f4f4f5", textAlign: "left" }}>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Model</th>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Class</th>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Confidence</th>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Latency</th>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Cold S3 Load</th>
              <th style={{ padding: 8, borderBottom: "1px solid #ddd" }}>Drift Flag</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((row) => (
              <tr key={row.prediction_id}>
                <td style={{ padding: 8, borderBottom: "1px solid #eee" }}>{row.model_version}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #eee" }}>
                  {String(row.prediction) === "1" ? "Benign" : "Malignant"}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #eee" }}>
                  {(parseFloat(row.confidence) * 100).toFixed(1)}%
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #eee" }}>{row.latency_ms} ms</td>
                <td style={{ padding: 8, borderBottom: "1px solid #eee" }}>
                  {row.cold_s3_load ? "Cold" : "Warm"}
                </td>
                <td
                  style={{
                    padding: 8,
                    borderBottom: "1px solid #eee",
                    color: row.drift_flag ? "crimson" : "green",
                    fontWeight: "bold",
                  }}
                >
                  {row.drift_flag ? "ALERT" : "OK"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}