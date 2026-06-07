/**
 * Anomaly Drill-Down — #16
 * Raw sensor data, SHAP force plot, baseline comparison, action recommendations.
 * Open via: <AnomalyDrillDown trafficLogId={42} onClose={() => {}} />
 */
import { useState } from "react";

interface ShapFeature {
  name: string;
  value: number; // feature value at inference time
  shap: number; // SHAP contribution (positive = towards anomaly)
  baseline: number; // expected baseline value
}

interface DrillDownData {
  id: number;
  timestamp: string;
  sourceIp: string;
  destinationIp: string;
  protocol: string;
  functionCode: string;
  packetSize: number;
  anomalyScore: number;
  modelVersion: string;
  shapFeatures: ShapFeature[];
  rawPayloadHex?: string;
  recommendedActions: string[];
}

// ── Demo data builder ─────────────────────────────────────────────────────────
function buildDemo(id: number): DrillDownData {
  return {
    id,
    timestamp: new Date().toISOString(),
    sourceIp: "192.168.1.55",
    destinationIp: "192.168.1.10",
    protocol: "Modbus/TCP",
    functionCode: "FC08 — Diagnostics",
    packetSize: 312,
    anomalyScore: 0.94,
    modelVersion: "v1.2.0 (HAI 21.03)",
    rawPayloadHex: "00 01 00 00 00 06 01 08 00 00 FF FF",
    recommendedActions: [
      "Isolate source IP 192.168.1.55 from OT segment immediately",
      "Review recent commands from this asset in the traffic log",
      "Check if FC08 (Diagnostics) is authorized for this PLC model",
      "Capture full PCAP from switch port for forensic analysis",
      "Notify Security Engineer — potential reconnaissance or fuzzing attempt",
    ],
    shapFeatures: [
      {
        name: "function_code_entropy",
        value: 2.81,
        shap: 0.38,
        baseline: 0.42,
      },
      { name: "packet_rate_1m", value: 187, shap: 0.27, baseline: 12 },
      { name: "anomaly_score_avg_5m", value: 0.71, shap: 0.19, baseline: 0.04 },
      { name: "unique_destinations_1m", value: 8, shap: 0.12, baseline: 1 },
      { name: "avg_packet_size_5m", value: 298, shap: 0.08, baseline: 64 },
      { name: "protocol_entropy_5m", value: 1.92, shap: 0.07, baseline: 0.61 },
      { name: "is_business_hours", value: 0, shap: -0.04, baseline: 0.8 },
      { name: "hour_of_day", value: 3, shap: -0.07, baseline: 10 },
      { name: "zscore_vs_24h_baseline", value: 6.2, shap: 0.21, baseline: 0 },
    ],
  };
}

// ── SHAP force plot ───────────────────────────────────────────────────────────
function ShapForcePlot({
  features,
  score,
}: {
  features: ShapFeature[];
  score: number;
}) {
  const sorted = [...features]
    .sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap))
    .slice(0, 8);
  const maxAbs = Math.max(...sorted.map(f => Math.abs(f.shap)), 0.01);

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 6,
          fontSize: 11,
          color: "rgba(255,255,255,0.4)",
        }}
      >
        <span>← Towards Normal</span>
        <span>Towards Anomaly →</span>
      </div>
      {/* Base value axis */}
      <div style={{ position: "relative", marginBottom: 16 }}>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 0,
            bottom: 0,
            width: 1,
            background: "rgba(255,255,255,0.12)",
          }}
        />
        {sorted.map((f, i) => {
          const barW = (Math.abs(f.shap) / maxAbs) * 45; // max 45% each side
          const isPositive = f.shap > 0;
          const color = isPositive ? "#ef4444" : "#10b981";
          return (
            <div
              key={f.name}
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: 4,
                gap: 8,
              }}
            >
              {/* Feature name */}
              <div
                style={{
                  width: 180,
                  textAlign: "right",
                  fontSize: 11,
                  color: "rgba(255,255,255,0.6)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {f.name}
              </div>
              {/* Bar area */}
              <div
                style={{
                  flex: 1,
                  position: "relative",
                  height: 20,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <div
                  style={
                    isPositive
                      ? {
                          position: "absolute",
                          left: "50%",
                          width: `${barW}%`,
                          height: 14,
                          background: color + "55",
                          border: `1px solid ${color}44`,
                          borderRadius: 3,
                        }
                      : {
                          position: "absolute",
                          right: "50%",
                          width: `${barW}%`,
                          height: 14,
                          background: color + "55",
                          border: `1px solid ${color}44`,
                          borderRadius: 3,
                        }
                  }
                />
              </div>
              {/* Values */}
              <div
                style={{
                  width: 120,
                  fontSize: 10,
                  color: "rgba(255,255,255,0.45)",
                  display: "flex",
                  gap: 4,
                }}
              >
                <span style={{ color }}>
                  {f.shap > 0 ? "+" : ""}
                  {f.shap.toFixed(3)}
                </span>
                <span>
                  ({f.value} vs {f.baseline})
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {/* Prediction indicator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 12px",
          borderRadius: 8,
          background: "rgba(239,68,68,0.1)",
          border: "1px solid rgba(239,68,68,0.2)",
        }}
      >
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#ef4444",
            boxShadow: "0 0 8px #ef4444",
          }}
        />
        <span style={{ fontSize: 12, color: "#fca5a5" }}>
          Model prediction: <strong>ANOMALY</strong> (score:{" "}
          {(score * 100).toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}

// ── Baseline comparison ───────────────────────────────────────────────────────
function BaselineComparison({ features }: { features: ShapFeature[] }) {
  const top5 = [...features]
    .sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap))
    .slice(0, 5);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {top5.map(f => {
        const ratio =
          f.baseline > 0 ? f.value / f.baseline : f.value > 0 ? 99 : 1;
        const pct = (Math.min(ratio, 5) / 5) * 100; // cap at 5x for display
        const color =
          ratio > 2 ? "#ef4444" : ratio > 1.3 ? "#f59e0b" : "#10b981";
        return (
          <div key={f.name}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 3,
                fontSize: 11,
              }}
            >
              <span style={{ color: "rgba(255,255,255,0.6)" }}>{f.name}</span>
              <span style={{ color }}>
                {f.value}{" "}
                <span style={{ color: "rgba(255,255,255,0.3)" }}>
                  vs baseline {f.baseline}
                </span>{" "}
                {ratio > 1 ? `(${ratio.toFixed(1)}×)` : ""}
              </span>
            </div>
            <div
              style={{
                height: 6,
                borderRadius: 3,
                background: "rgba(255,255,255,0.06)",
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.min(100, (f.baseline / Math.max(f.value, f.baseline)) * 100)}%`,
                  background: "#10b981",
                  opacity: 0.4,
                  borderRadius: 3,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${pct}%`,
                  background: color,
                  opacity: 0.7,
                  borderRadius: 3,
                  transition: "width 0.6s ease",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AnomalyDrillDown({
  trafficLogId,
  onClose,
  data: externalData,
}: {
  trafficLogId?: number;
  onClose?: () => void;
  data?: DrillDownData;
}) {
  const [activeTab, setActiveTab] = useState<
    "shap" | "raw" | "baseline" | "actions"
  >("shap");
  const data = externalData ?? buildDemo(trafficLogId ?? 1);

  const scoreColor =
    data.anomalyScore >= 0.8
      ? "#ef4444"
      : data.anomalyScore >= 0.6
        ? "#f59e0b"
        : "#10b981";
  const tabs = [
    { id: "shap", label: "🔍 SHAP Analysis" },
    { id: "baseline", label: "📊 Baseline Delta" },
    { id: "raw", label: "📦 Raw Packet" },
    { id: "actions", label: "⚡ Actions" },
  ] as const;

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #0d1627, #0a0f1e)",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 18,
        padding: 24,
        fontFamily: "'Inter', sans-serif",
        color: "#e2e8f0",
        boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 20,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.4)",
              marginBottom: 4,
            }}
          >
            ANOMALY DETAIL — ID #{data.id}
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#fff" }}>
            {data.protocol} · {data.functionCode}
          </div>
          <div
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.5)",
              marginTop: 4,
              display: "flex",
              gap: 12,
            }}
          >
            <span>
              {data.sourceIp} → {data.destinationIp}
            </span>
            <span>{new Date(data.timestamp).toLocaleString("en-GB")}</span>
            <span>{data.packetSize} bytes</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>
              Anomaly Score
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 900,
                color: scoreColor,
                lineHeight: 1,
                filter: `drop-shadow(0 0 12px ${scoreColor})`,
              }}
            >
              {(data.anomalyScore * 100).toFixed(0)}%
            </div>
            <div
              style={{
                fontSize: 10,
                color: "rgba(255,255,255,0.3)",
                marginTop: 2,
              }}
            >
              {data.modelVersion}
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "none",
                borderRadius: 8,
                color: "rgba(255,255,255,0.5)",
                cursor: "pointer",
                padding: "6px 10px",
                fontSize: 16,
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: 4,
          marginBottom: 20,
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          paddingBottom: 0,
        }}
      >
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              padding: "8px 16px",
              borderRadius: "8px 8px 0 0",
              fontSize: 12,
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
              transition: "all 0.2s",
              background:
                activeTab === t.id ? "rgba(255,255,255,0.08)" : "transparent",
              color: activeTab === t.id ? "#fff" : "rgba(255,255,255,0.4)",
              borderBottom:
                activeTab === t.id
                  ? "2px solid #3b82f6"
                  : "2px solid transparent",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "shap" && (
        <ShapForcePlot features={data.shapFeatures} score={data.anomalyScore} />
      )}

      {activeTab === "baseline" && (
        <BaselineComparison features={data.shapFeatures} />
      )}

      {activeTab === "raw" && (
        <div>
          <div
            style={{
              fontFamily: "monospace",
              fontSize: 12,
              color: "#10b981",
              background: "rgba(0,0,0,0.4)",
              padding: "16px",
              borderRadius: 10,
              lineHeight: 2,
              border: "1px solid rgba(16,185,129,0.2)",
            }}
          >
            <div style={{ color: "rgba(255,255,255,0.3)", marginBottom: 8 }}>
              // Raw packet payload (hex)
            </div>
            {data.rawPayloadHex ?? "No raw payload captured"}
          </div>
          <div
            style={{
              marginTop: 12,
              display: "grid",
              gridTemplateColumns: "repeat(3,1fr)",
              gap: 8,
            }}
          >
            {[
              { label: "Protocol", value: data.protocol },
              { label: "Function Code", value: data.functionCode },
              { label: "Packet Size", value: `${data.packetSize} bytes` },
              { label: "Source", value: data.sourceIp },
              { label: "Destination", value: data.destinationIp },
              {
                label: "Timestamp",
                value: new Date(data.timestamp).toLocaleTimeString("en-GB"),
              },
            ].map(({ label, value }) => (
              <div
                key={label}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    color: "rgba(255,255,255,0.35)",
                    marginBottom: 3,
                  }}
                >
                  {label}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#fff",
                    fontFamily: "monospace",
                  }}
                >
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "actions" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.4)",
              marginBottom: 4,
            }}
          >
            Recommended containment actions — execute in order:
          </div>
          {data.recommendedActions.map((action, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "10px 14px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.03)",
                border: `1px solid ${i === 0 ? "rgba(239,68,68,0.3)" : "rgba(255,255,255,0.07)"}`,
              }}
            >
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  flexShrink: 0,
                  background:
                    i === 0 ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.05)",
                  color: i === 0 ? "#ef4444" : "rgba(255,255,255,0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                {i + 1}
              </span>
              <span
                style={{
                  fontSize: 12,
                  color: i === 0 ? "#fca5a5" : "rgba(255,255,255,0.7)",
                  lineHeight: 1.6,
                }}
              >
                {action}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
