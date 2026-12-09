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
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 24px", fontFamily: "system-ui, -apple-system, sans-serif", color: "#f4f4f5" }}>
      <header style={{ textAlign: "center", marginBottom: 32 }}>
        <h1 style={{ fontSize: "2rem", lineHeight: 1.35, margin: "0 0 10px 0", fontWeight: 700, letterSpacing: "-0.02em" }}>
          CSE 3250: Serverless ML Inference & Drift Monitor
        </h1>
        <p style={{ color: "#a1a1aa", margin: 0, fontSize: "0.95rem" }}>
          Hosted on <strong style={{ color: "#e4e4e7" }}>AWS Amplify</strong> • Inference via{" "}
          <strong style={{ color: "#e4e4e7" }}>S3 + ECR Lambda</strong> • Drift Alerts via{" "}
          <strong style={{ color: "#e4e4e7" }}>DynamoDB Streams + SNS</strong>
        </p>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Left Card: Controls */}
        <div style={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 10, padding: 20 }}>
          <h2 style={{ fontSize: "1.25rem", margin: "0 0 16px 0" }}>1. Run Inference</h2>

          <label style={{ display: "block", marginBottom: 14 }}>
            <strong style={{ display: "block", marginBottom: 6, fontSize: 14 }}>Model Artifact (from S3):</strong>
            <select
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 6, background: "#27272a", color: "#f4f4f5", border: "1px solid #52525b" }}
            >
              <option value="v1">v1 — Random Forest (50 trees)</option>
              <option value="v2">v2 — Gradient Boosting (150 trees)</option>
            </select>
          </label>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <button onClick={() => loadPreset("benign")} style={{ padding: "6px 12px", borderRadius: 6, cursor: "pointer" }}>
              Benign Sample
            </button>
            <button onClick={() => loadPreset("malignant")} style={{ padding: "6px 12px", borderRadius: 6, cursor: "pointer" }}>
              Malignant Sample
            </button>
            <button
              onClick={() => loadPreset("drift")}
              style={{ padding: "6px 12px", borderRadius: 6, cursor: "pointer", background: "#fef08a", color: "#18181b", fontWeight: 600, border: "1px solid #eab308" }}
            >
              Inject Drifted Sample
            </button>
          </div>

          <p style={{ fontSize: 13, color: "#a1a1aa", margin: "0 0 16px 0" }}>
            Active Input: <strong style={{ color: "#f4f4f5" }}>{sampleLabel}</strong> (30 features)
          </p>

          <button
            onClick={runInference}
            disabled={loading}
            style={{
              padding: "10px 20px",
              background: "#2563eb",
              color: "white",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 600,
              width: "100%",
            }}
          >
            {loading ? "Running Lambda..." : "Run Prediction"}
          </button>

          {error && <p style={{ color: "#f87171", marginTop: 12, fontSize: 14 }}>{error}</p>}
        </div>

        {/* Right Card: Latest Prediction Result */}
        <div style={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 10, padding: 20 }}>
          <h2 style={{ fontSize: "1.25rem", margin: "0 0 16px 0" }}>2. Latest Response Telemetry</h2>
          {!latestResult ? (
            <p style={{ color: "#a1a1aa" }}>Click "Run Prediction" to invoke the Lambda container.</p>
          ) : (
            <div style={{ lineHeight: 1.8, fontSize: 15 }}>
              <div>
                <strong style={{ color: "#a1a1aa" }}>Prediction:</strong>{" "}
                {latestResult.prediction === 1 ? "Benign (1)" : "Malignant (0)"}
              </div>
              <div>
                <strong style={{ color: "#a1a1aa" }}>Confidence:</strong>{" "}
                {(parseFloat(latestResult.confidence) * 100).toFixed(2)}%
              </div>
              <div>
                <strong style={{ color: "#a1a1aa" }}>Lambda Latency:</strong> {latestResult.latency_ms} ms
              </div>
              <div>
                <strong style={{ color: "#a1a1aa" }}>S3 Cold Load:</strong>{" "}
                <span style={{ color: latestResult.cold_s3_load ? "#fbbf24" : "#4ade80", fontWeight: 700 }}>
                  {latestResult.cold_s3_load ? "TRUE (Fetched from S3)" : "FALSE (Warm /tmp Cache)"}
                </span>
              </div>
              <div>
                <strong style={{ color: "#a1a1aa" }}>Drift Status:</strong>{" "}
                <span style={{ color: latestResult.drift_flag ? "#f87171" : "#4ade80", fontWeight: 700 }}>
                  {latestResult.drift_flag ? "DRIFT ALERT TRIGGERED (< 75%)" : "Normal"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Table: DynamoDB Audit Log */}
      <div style={{ marginTop: 32, background: "#18181b", border: "1px solid #3f3f46", borderRadius: 10, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontSize: "1.25rem", margin: 0 }}>3. Live DynamoDB Prediction & Drift Log</h2>
          <button onClick={fetchStats} style={{ padding: "6px 12px", borderRadius: 6, cursor: "pointer" }}>
            Refresh Logs
          </button>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ background: "#27272a", color: "#e4e4e7", textAlign: "left" }}>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Model</th>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Class</th>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Confidence</th>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Latency</th>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Cold S3 Load</th>
              <th style={{ padding: "10px 12px", borderBottom: "1px solid #3f3f46" }}>Drift Flag</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((row) => (
              <tr key={row.prediction_id}>
                <td style={{ padding: "10px 12px", borderBottom: "1px solid #27272a" }}>{row.model_version}</td>
                <td style={{ padding: "10px 12px", borderBottom: "1px solid #27272a" }}>
                  {String(row.prediction) === "1" ? "Benign" : "Malignant"}
                </td>
                <td style={{ padding: "10px 12px", borderBottom: "1px solid #27272a" }}>
                  {(parseFloat(row.confidence) * 100).toFixed(1)}%
                </td>
                <td style={{ padding: "10px 12px", borderBottom: "1px solid #27272a" }}>{row.latency_ms} ms</td>
                <td style={{ padding: "10px 12px", borderBottom: "1px solid #27272a" }}>
                  {row.cold_s3_load ? "Cold" : "Warm"}
                </td>
                <td
                  style={{
                    padding: "10px 12px",
                    borderBottom: "1px solid #27272a",
                    color: row.drift_flag ? "#f87171" : "#4ade80",
                    fontWeight: 700,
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