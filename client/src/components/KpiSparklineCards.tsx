/**
 * KPI Sparkline Cards — #14
 * MTTD, False Positive Rate, Sensors Online, Model Confidence
 * Trend periods: 24h / 7d / 30d
 */
import { useState } from "react";
import { trpc } from "../lib/trpc";

type Period = "24h" | "7d" | "30d";

interface KpiData {
  mttd: { value: number; unit: string; delta: number; trend: number[] };
  fpr: { value: number; unit: string; delta: number; trend: number[] };
  sensorsOnline: {
    value: number;
    total: number;
    delta: number;
    trend: number[];
  };
  modelConfidence: {
    value: number;
    unit: string;
    delta: number;
    trend: number[];
  };
}

// ── Sparkline SVG ─────────────────────────────────────────────────────────────
function Sparkline({
  data,
  color,
  height = 40,
  width = 120,
}: {
  data: number[];
  color: string;
  height?: number;
  width?: number;
}) {
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  const areaPath = `M0,${height} L${pts
    .split(" ")
    .map(p => p)
    .join(" L")} L${width},${height} Z`
    .replace("M0,", `M0,${height} L`)
    .replace(" L0,", " M0,");

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient
          id={`sg-${color.replace("#", "")}`}
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${height} ${pts} ${width},${height}`}
        fill={`url(#sg-${color.replace("#", "")})`}
      />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Last value dot */}
      {data.length > 1 &&
        (() => {
          const last = pts.split(" ").pop()!.split(",");
          return <circle cx={last[0]} cy={last[1]} r="3" fill={color} />;
        })()}
    </svg>
  );
}

// ── Delta badge ───────────────────────────────────────────────────────────────
function Delta({
  value,
  invertColors = false,
}: {
  value: number;
  invertColors?: boolean;
}) {
  const positive = invertColors ? value < 0 : value > 0;
  const color = value === 0 ? "#6b7280" : positive ? "#10b981" : "#ef4444";
  const sign = value > 0 ? "+" : "";
  return (
    <span style={{ fontSize: 11, color, fontWeight: 600 }}>
      {sign}
      {value.toFixed(1)}%
    </span>
  );
}

// ── Single KPI card ───────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  unit,
  delta,
  trend,
  color,
  icon,
  invertDelta,
  sublabel,
}: {
  label: string;
  value: number | string;
  unit?: string;
  delta: number;
  trend: number[];
  color: string;
  icon: string;
  invertDelta?: boolean;
  sublabel?: string;
}) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 16,
        padding: "16px 18px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        position: "relative",
        overflow: "hidden",
        transition: "border-color 0.2s",
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = color + "44")}
      onMouseLeave={e =>
        (e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)")
      }
    >
      {/* Top glow */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${color}66, transparent)`,
        }}
      />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.45)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 6,
            }}
          >
            {icon} {label}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span
              style={{
                fontSize: 28,
                fontWeight: 800,
                color: "#fff",
                lineHeight: 1,
              }}
            >
              {value}
            </span>
            {unit && (
              <span style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
                {unit}
              </span>
            )}
          </div>
          {sublabel && (
            <div
              style={{
                fontSize: 11,
                color: "rgba(255,255,255,0.35)",
                marginTop: 3,
              }}
            >
              {sublabel}
            </div>
          )}
        </div>
        <Delta value={delta} invertColors={invertDelta} />
      </div>

      <Sparkline data={trend} color={color} width={180} height={36} />
    </div>
  );
}

// ── Fallback / demo data ──────────────────────────────────────────────────────
function buildDemoData(period: Period): KpiData {
  const n = period === "24h" ? 24 : period === "7d" ? 7 : 30;
  const rnd = (base: number, variance: number) =>
    Array.from({ length: n }, (_, i) =>
      Math.max(
        0,
        base +
          Math.sin(i * 0.7) * variance +
          (Math.random() - 0.5) * variance * 0.5
      )
    );

  return {
    mttd: { value: 4.2, unit: "min", delta: -12.5, trend: rnd(4.5, 1.2) },
    fpr: { value: 3.8, unit: "%", delta: -2.1, trend: rnd(4.0, 0.8) },
    sensorsOnline: { value: 42, total: 45, delta: 2.3, trend: rnd(41, 3) },
    modelConfidence: { value: 95.4, unit: "%", delta: 0.7, trend: rnd(94, 2) },
  };
}

// ── Main component ────────────────────────────────────────────────────────────
export default function KpiSparklineCards() {
  const [period, setPeriod] = useState<Period>("24h");

  // Try tRPC, fall back to demo
  let kpi: KpiData = buildDemoData(period);
  try {
    const q = (trpc as any).kpi?.getSummary?.useQuery?.({ period });
    if (q?.data) kpi = q.data;
  } catch {
    /* use demo data */
  }

  const periods: Period[] = ["24h", "7d", "30d"];

  return (
    <div>
      {/* Period selector */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 14,
          gap: 6,
        }}
      >
        {periods.map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            style={{
              padding: "4px 12px",
              borderRadius: 8,
              fontSize: 11,
              fontWeight: 600,
              border: "none",
              background: period === p ? "rgba(59,130,246,0.2)" : "transparent",
              color: period === p ? "#3b82f6" : "rgba(255,255,255,0.35)",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {p}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px,1fr))",
          gap: 14,
        }}
      >
        <KpiCard
          label="MTTD"
          icon="⏱️"
          value={kpi.mttd.value}
          unit={kpi.mttd.unit}
          delta={kpi.mttd.delta}
          trend={kpi.mttd.trend}
          color="#3b82f6"
          invertDelta
          sublabel="Mean Time to Detect"
        />
        <KpiCard
          label="False Positive Rate"
          icon="🎯"
          value={kpi.fpr.value}
          unit={kpi.fpr.unit}
          delta={kpi.fpr.delta}
          trend={kpi.fpr.trend}
          color="#f59e0b"
          invertDelta
          sublabel={`${(100 - kpi.fpr.value).toFixed(1)}% precision`}
        />
        <KpiCard
          label="Sensors Online"
          icon="📡"
          value={kpi.sensorsOnline.value}
          unit={`/ ${kpi.sensorsOnline.total}`}
          delta={kpi.sensorsOnline.delta}
          trend={kpi.sensorsOnline.trend}
          color="#10b981"
          sublabel={`${((kpi.sensorsOnline.value / kpi.sensorsOnline.total) * 100).toFixed(0)}% uptime`}
        />
        <KpiCard
          label="Model Confidence"
          icon="🧠"
          value={kpi.modelConfidence.value}
          unit={kpi.modelConfidence.unit}
          delta={kpi.modelConfidence.delta}
          trend={kpi.modelConfidence.trend}
          color="#8b5cf6"
          sublabel="Random Forest · HAI 21.03"
        />
      </div>
    </div>
  );
}
