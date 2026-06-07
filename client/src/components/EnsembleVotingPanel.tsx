/**
 * Ensemble Voting Visualization — #18 UI
 * Shows detector scores, weights, and consensus result
 */

interface DetectorResult {
  detector: "isolation_forest" | "time_series" | "signature";
  score: number;
  triggered: boolean;
  reason: string;
  confidence: number;
}

interface EnsembleResult {
  finalScore: number;
  isAnomaly: boolean;
  detectors: DetectorResult[];
  votingMethod: "weighted" | "consensus";
  dominantDetector: string;
  explanation: string;
}

const DETECTOR_CONFIG = {
  isolation_forest: {
    label: "Isolation Forest",
    icon: "🌲",
    color: "#3b82f6",
    weight: 0.35,
    description: "Unsupervised outlier detection",
  },
  time_series: {
    label: "Time-Series Model",
    icon: "📈",
    color: "#8b5cf6",
    weight: 0.4,
    description: "Rolling window Z-score / LSTM proxy",
  },
  signature: {
    label: "ICS Signatures",
    icon: "📋",
    color: "#f59e0b",
    weight: 0.25,
    description: "YARA-like rules for known attacks",
  },
};

function ScoreBar({
  score,
  color,
  triggered,
}: {
  score: number;
  color: string;
  triggered: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          flex: 1,
          height: 8,
          borderRadius: 4,
          background: "rgba(255,255,255,0.06)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${score * 100}%`,
            borderRadius: 4,
            background: triggered ? color : color + "88",
            boxShadow: triggered ? `0 0 8px ${color}66` : "none",
            transition: "width 0.8s ease",
          }}
        />
      </div>
      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: triggered ? color : "rgba(255,255,255,0.4)",
          minWidth: 38,
          textAlign: "right",
        }}
      >
        {(score * 100).toFixed(0)}%
      </span>
      {triggered && (
        <span style={{ fontSize: 10, color, fontWeight: 600 }}>⚡</span>
      )}
    </div>
  );
}

// Demo data
const DEMO_RESULT: EnsembleResult = {
  finalScore: 0.82,
  isAnomaly: true,
  votingMethod: "weighted",
  dominantDetector: "time_series",
  explanation:
    "2/3 detectors flagged anomaly. Primary: time_series (88%). Z-score vs 5min baseline: 4.8σ. Trend: ⬆ Rising",
  detectors: [
    {
      detector: "isolation_forest",
      score: 0.76,
      triggered: true,
      confidence: 0.78,
      reason: "Isolation score: 76.2%. Outlier features: 3/5",
    },
    {
      detector: "time_series",
      score: 0.88,
      triggered: true,
      confidence: 0.9,
      reason: "Z-score vs 5min baseline: 4.8σ. Trend: ⬆ Rising",
    },
    {
      detector: "signature",
      score: 0.32,
      triggered: false,
      confidence: 0.92,
      reason: "No signatures matched",
    },
  ],
};

export default function EnsembleVotingPanel({
  result = DEMO_RESULT,
}: {
  result?: EnsembleResult;
}) {
  const scoreColor =
    result.finalScore >= 0.8
      ? "#ef4444"
      : result.finalScore >= 0.6
        ? "#f59e0b"
        : "#10b981";
  const triggeredCount = result.detectors.filter(d => d.triggered).length;

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 14,
        padding: 16,
        fontFamily: "'Inter', sans-serif",
        color: "#e2e8f0",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>
            🧬 Ensemble Detection
          </div>
          <div
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.4)",
              marginTop: 2,
            }}
          >
            {result.votingMethod === "weighted"
              ? "Weighted voting"
              : "Consensus majority"}{" "}
            · {triggeredCount}/3 detectors triggered
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: 28,
              fontWeight: 900,
              color: scoreColor,
              lineHeight: 1,
              filter: `drop-shadow(0 0 10px ${scoreColor}88)`,
            }}
          >
            {(result.finalScore * 100).toFixed(0)}%
          </div>
          <div
            style={{
              fontSize: 10,
              color: "rgba(255,255,255,0.3)",
              marginTop: 2,
            }}
          >
            ensemble score
          </div>
        </div>
      </div>

      {/* Verdict */}
      <div
        style={{
          padding: "8px 12px",
          borderRadius: 8,
          marginBottom: 14,
          background: result.isAnomaly
            ? "rgba(239,68,68,0.1)"
            : "rgba(16,185,129,0.1)",
          border: `1px solid ${result.isAnomaly ? "rgba(239,68,68,0.25)" : "rgba(16,185,129,0.25)"}`,
          fontSize: 12,
          color: result.isAnomaly ? "#fca5a5" : "#6ee7b7",
        }}
      >
        {result.isAnomaly ? "🚨 ANOMALY DETECTED" : "✅ NORMAL"} —{" "}
        {result.explanation}
      </div>

      {/* Detector breakdown */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {result.detectors.map(det => {
          const cfg = DETECTOR_CONFIG[det.detector];
          return (
            <div
              key={det.detector}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 14 }}>{cfg.icon}</span>
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: det.triggered
                          ? cfg.color
                          : "rgba(255,255,255,0.7)",
                      }}
                    >
                      {cfg.label}
                    </div>
                    <div
                      style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}
                    >
                      {cfg.description}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span
                    style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}
                  >
                    weight: {(cfg.weight * 100).toFixed(0)}%
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 4,
                      background: det.triggered
                        ? cfg.color + "22"
                        : "rgba(255,255,255,0.04)",
                      color: det.triggered
                        ? cfg.color
                        : "rgba(255,255,255,0.3)",
                    }}
                  >
                    conf: {(det.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              <ScoreBar
                score={det.score}
                color={cfg.color}
                triggered={det.triggered}
              />

              <div
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.35)",
                  marginTop: 5,
                  lineHeight: 1.4,
                }}
              >
                {det.reason}
              </div>
            </div>
          );
        })}
      </div>

      {/* Weight visualization */}
      <div
        style={{
          marginTop: 12,
          height: 6,
          borderRadius: 3,
          overflow: "hidden",
          display: "flex",
        }}
      >
        {Object.entries(DETECTOR_CONFIG).map(([key, cfg]) => (
          <div
            key={key}
            style={{
              width: `${cfg.weight * 100}%`,
              background: cfg.color,
              opacity: 0.6,
              borderRight: "2px solid #0a0f1e",
            }}
            title={`${cfg.label}: ${cfg.weight * 100}%`}
          />
        ))}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 4,
          fontSize: 9,
          color: "rgba(255,255,255,0.2)",
        }}
      >
        <span>← IF (35%)</span>
        <span>Time-Series (40%)</span>
        <span>Signatures (25%) →</span>
      </div>
    </div>
  );
}
