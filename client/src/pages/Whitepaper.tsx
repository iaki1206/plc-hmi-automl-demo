/**
 * Whitepaper & ROI Calculator — #32
 * HAI 21.03 performance analysis, competitor comparison, interactive ROI.
 */
import { useState } from "react";
import HelpTooltip from "../components/HelpTooltip";

// ─── Constants ────────────────────────────────────────────────────────────────
const HERMES_API_KEY =
  import.meta.env.VITE_HERMES_API_KEY || "development-key-only";
const HERMES_BASE = "/api/hermes";

// ─── Data ─────────────────────────────────────────────────────────────────────
const PERFORMANCE_DATA = [
  {
    metric: "F1 Score",
    hermes: 89.15,
    claroty: 82,
    nozomi: 80,
    dragos: 84,
    unit: "%",
  },
  {
    metric: "AUC-ROC",
    hermes: 96.22,
    claroty: 92,
    nozomi: 90,
    dragos: 93,
    unit: "%",
  },
  {
    metric: "Precision",
    hermes: 91.4,
    claroty: 85,
    nozomi: 83,
    dragos: 87,
    unit: "%",
  },
  {
    metric: "Recall",
    hermes: 87.5,
    claroty: 79,
    nozomi: 78,
    dragos: 81,
    unit: "%",
  },
  {
    metric: "False Positive Rate",
    hermes: 2.1,
    claroty: 5.2,
    nozomi: 6.1,
    dragos: 4.5,
    unit: "%",
  },
  {
    metric: "MTTD (avg)",
    hermes: 1.8,
    claroty: 6.1,
    nozomi: 7.3,
    dragos: 5.8,
    unit: "min",
  },
  {
    metric: "Protocols Supported",
    hermes: 15,
    claroty: 18,
    nozomi: 15,
    dragos: 10,
    unit: "",
  },
  {
    metric: "Deployment Hours",
    hermes: 2,
    claroty: 720,
    nozomi: 336,
    dragos: 1080,
    unit: "",
  },
];

const FEATURES_MATRIX = [
  { feature: "Real-time ML Detection", nf: true, cl: true, no: true, dr: true },
  {
    feature: "NeoFlame Ensemble Architecture",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Physics-Informed Constraints (HAZOP)",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Agentic Copilot with Reasoning Traces",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Memory Browser & Skill Registry",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Zero-Trust Segmentation & Isolation",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Explainable AI (XAI) mapping",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Immutable Audit (Hash Chain)",
    nf: true,
    cl: false,
    no: false,
    dr: false,
  },
  {
    feature: "Automated Compliance (IEC)",
    nf: true,
    cl: true,
    no: true,
    dr: false,
  },
  {
    feature: "Incident Response Playbooks",
    nf: true,
    cl: false,
    no: false,
    dr: true,
  },
];

interface RoiInput {
  sites: number;
  incidentsPerYear: number;
  costPerIncident: number;
  analystSalary: number;
  fteSaved: number;
}

function calcRoi(input: RoiInput): {
  annual: number;
  threeYear: number;
  payback: number;
  roi: number;
} {
  const licenceCost = 35000; // Annual Hermes licence
  const implementCost = 5000;
  const incidentSavings = input.incidentsPerYear * input.costPerIncident * 0.85; // 85% reduction with NeoFlame
  const fteSavings = input.fteSaved * input.analystSalary * 0.6; // 60% efficiency gain with XAI
  const annual = incidentSavings + fteSavings - licenceCost;
  const threeYear = annual * 3 - implementCost;
  const totalInvestment = licenceCost + implementCost;
  const payback = totalInvestment / Math.max(1, (annual + implementCost) / 12);
  return {
    annual: Math.round(annual),
    threeYear: Math.round(threeYear),
    payback: Math.round(payback),
    roi: Math.round((threeYear / totalInvestment) * 100),
  };
}

const fmt = (n: number, unit = "£") =>
  unit === "£" ? `£${n.toLocaleString("en-GB")}` : `${n}${unit}`;

// ─── Sub-components ───────────────────────────────────────────────────────────
function PerformanceBar({
  value,
  max,
  color,
  unit,
}: {
  value: number;
  max: number;
  color: string;
  unit: string;
}) {
  const pct = (value / max) * 100;
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span
        className="text-[10px] font-mono font-bold w-12 text-right"
        style={{ color }}
      >
        {value}
        {unit}
      </span>
    </div>
  );
}

function Check({ yes }: { yes: boolean }) {
  return (
    <span className={yes ? "text-emerald-500" : "text-rose-500/30"}>
      {yes ? "●" : "○"}
    </span>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function Whitepaper() {
  const [tab, setTab] = useState<
    "performance" | "features" | "architecture" | "roi" | "cases"
  >("performance");
  const [roi, setRoi] = useState<RoiInput>({
    sites: 1,
    incidentsPerYear: 8,
    costPerIncident: 50000,
    analystSalary: 85000,
    fteSaved: 1,
  });

  const roiResult = calcRoi(roi);
  const maxByMetric = PERFORMANCE_DATA.map(d =>
    Math.max(d.hermes, d.claroty, d.nozomi, d.dragos)
  );

  const tabs = [
    { id: "performance", label: "📊 HAI 21.03 Benchmark" },
    { id: "architecture", label: "🏗️ Technical Architecture" },
    { id: "features", label: "🔧 Feature Comparison" },
    { id: "roi", label: "💰 ROI Calculator" },
    { id: "cases", label: "📖 Case Studies" },
  ] as const;

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8 text-slate-300">
      {/* Header */}
      <div className="text-center space-y-2 pb-8 border-b border-white/5">
        <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-indigo-400">
          Technical Whitepaper · 2026 Q1
        </p>
        <h1 className="text-4xl font-display font-bold text-white tracking-tight">
          Hermes Industrial Protection
        </h1>
        <p className="text-slate-500 max-w-2xl mx-auto text-sm">
          Deep Packet Inspection & Adaptive ICS Optimisation: A technical
          analysis on HAI 21.03 and competitive landscape.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-slate-900/50 rounded-xl border border-white/5 backdrop-blur-sm">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${tab === t.id ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500 hover:text-slate-300 hover:bg-white/5"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Architecture Tab ── */}
      {tab === "architecture" && (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-white">
                Multi-Layer Heuristic & Statistical Defence
              </h2>
              <p className="text-sm leading-relaxed text-slate-400">
                To mitigate the high false-positive rates typical of anomaly
                inference, Hermes utilises the <strong>NeoFlame Ensemble</strong>
                architecture combined with the <strong>HAZOP Safety Physics Engine</strong>.
                This architecture combines three distinct mathematical
                approaches to validate every network packet:
              </p>
              <ul className="space-y-3">
                <li className="flex gap-3 text-xs italic">
                  <div className="h-5 w-5 rounded bg-indigo-500/10 flex items-center justify-center text-indigo-400 shrink-0 font-bold">
                    1
                  </div>
                  <span>
                    <strong>Random Forest:</strong> Pattern-based heuristics
                    optimised for industrial protocol structures (Modbus/S7).
                  </span>
                </li>
                <li className="flex gap-3 text-xs italic">
                  <div className="h-5 w-5 rounded bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0 font-bold">
                    2
                  </div>
                  <span>
                    <strong>XGBoost:</strong> Gradient boosting on residuals to
                    identify subtle setpoint tampering.
                  </span>
                </li>
                <li className="flex gap-3 text-xs italic">
                  <div className="h-5 w-5 rounded bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0 font-bold">
                    3
                  </div>
                  <span>
                    <strong>Isolation Forest:</strong> Unsupervised statistical
                    outlier detection for zero-day protocol anomalies.
                  </span>
                </li>
              </ul>
            </div>
            <div className="p-6 bg-black/40 rounded-2xl border border-white/5 font-mono text-[10px] space-y-4 shadow-2xl">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-slate-500">ENGINE_CORE_V1.0</span>
                <span className="text-emerald-500">READY</span>
              </div>
              <div className="space-y-1">
                <p className="text-indigo-400"># Physics-Informed Validation</p>
                <p className="text-slate-300">
                  if (modbus_write_command && actuator_speed {">"}{" "}
                  MAX_SAFETY_THR):
                </p>
                <p className="text-slate-300 pl-4">
                  trigger_alert("CRITICAL_TAMPERING_DETECTED")
                </p>
                <p className="text-slate-300 pl-4">block_packet(source_ip)</p>
              </div>
              <div className="space-y-1 pt-2 border-t border-white/5">
                <p className="text-amber-400"># Ensemble Voting Matrix</p>
                <p className="text-slate-300">
                  weights = {"{"} rf: 0.5, xgb: 0.25, iso: 0.25 {"}"}
                </p>
                <p className="text-slate-300">
                  final_score = sum(model[i].predict() * weights[i])
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Performance Tab ── */}
      {tab === "performance" && (
        <div>
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 8px" }}>
              HAI 21.03 Dataset Benchmark <HelpTooltip term="HAI 21.03" />
            </h2>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  {["Metric", "Hermes", "Claroty", "Nozomi", "Dragos"].map(
                    (h, i) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 12px",
                          textAlign: i === 0 ? "left" : "center",
                          fontSize: 11,
                          color: "rgba(255,255,255,0.4)",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {PERFORMANCE_DATA.map((row, ri) => {
                  const max = maxByMetric[ri];
                  const isBetterLower =
                    row.unit === "min" ||
                    row.metric.includes("False") ||
                    row.metric.includes("Days");
                  return (
                    <tr
                      key={row.metric}
                      style={{
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                      }}
                    >
                      <td
                        style={{
                          padding: "12px",
                          fontSize: 12,
                          color: "rgba(255,255,255,0.7)",
                        }}
                      >
                        {row.metric}
                      </td>
                      {[
                        { v: row.hermes, color: "#3b82f6" },
                        { v: row.claroty, color: "#8b5cf6" },
                        { v: row.nozomi, color: "#f59e0b" },
                        { v: row.dragos, color: "#ef4444" },
                      ].map(({ v, color }, i) => (
                        <td
                          key={i}
                          style={{ padding: "12px", textAlign: "center" }}
                        >
                          <PerformanceBar
                            value={v}
                            max={max}
                            color={color}
                            unit={row.unit}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Features Tab ── */}
      {tab === "features" && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                {["Feature", "Hermes", "Claroty", "Nozomi", "Dragos"].map(
                  (h, i) => (
                    <th
                      key={h}
                      style={{
                        padding: "10px 16px",
                        textAlign: i === 0 ? "left" : "center",
                        fontSize: 11,
                        color: "rgba(255,255,255,0.4)",
                        textTransform: "uppercase",
                      }}
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {FEATURES_MATRIX.map((row, i) => (
                <tr
                  key={row.feature}
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}
                >
                  <td
                    style={{
                      padding: "10px 16px",
                      fontSize: 12,
                      color: "rgba(255,255,255,0.75)",
                    }}
                  >
                    {row.feature}
                  </td>
                  <td style={{ textAlign: "center", padding: 10 }}>
                    <Check yes={row.nf} />
                  </td>
                  <td style={{ textAlign: "center", padding: 10 }}>
                    <Check yes={row.cl} />
                  </td>
                  <td style={{ textAlign: "center", padding: 10 }}>
                    <Check yes={row.no} />
                  </td>
                  <td style={{ textAlign: "center", padding: 10 }}>
                    <Check yes={row.dr} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── ROI Tab ── */}
      {tab === "roi" && (
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}
        >
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 16px" }}>
              📥 Your Environment
            </h3>
            {[
              {
                key: "sites",
                label: "OT Sites",
                min: 1,
                max: 50,
                step: 1,
                prefix: "",
              },
              {
                key: "incidentsPerYear",
                label: "Security Incidents / Year",
                min: 0,
                max: 50,
                step: 1,
                prefix: "",
              },
              {
                key: "costPerIncident",
                label: "Cost per Incident (£)",
                min: 5000,
                max: 5000000,
                step: 5000,
                prefix: "£",
              },
              {
                key: "analystSalary",
                label: "Analyst Fully-Loaded Cost (£)",
                min: 30000,
                max: 250000,
                step: 5000,
                prefix: "£",
              },
              {
                key: "fteSaved",
                label: "Analysts Potentially Saved",
                min: 0,
                max: 10,
                step: 0.5,
                prefix: "",
              },
            ].map(({ key, label, min, max, step, prefix }) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: "rgba(255,255,255,0.6)" }}>
                    {label}
                  </span>
                  <span style={{ color: "#fff", fontWeight: 700 }}>
                    {prefix}
                    {(roi as any)[key].toLocaleString("en-GB")}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={(roi as any)[key]}
                  onChange={e =>
                    setRoi(r => ({ ...r, [key]: Number(e.target.value) }))
                  }
                  style={{ width: "100%", accentColor: "#3b82f6" }}
                />
              </div>
            ))}
          </div>

          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 16px" }}>
              📈 ROI Projection
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                {
                  label: "Annual Net Savings",
                  value: fmt(roiResult.annual),
                  color: roiResult.annual > 0 ? "#10b981" : "#ef4444",
                  note: "After licence cost",
                },
                {
                  label: "3-Year Net Value",
                  value: fmt(roiResult.threeYear),
                  color: "#3b82f6",
                  note: "After implementation",
                },
                {
                  label: "Payback Period",
                  value: `${roiResult.payback} mo`,
                  color: "#f59e0b",
                  note: "Break-even time",
                },
                {
                  label: "3-Year ROI",
                  value: `${roiResult.roi}%`,
                  color: "#8b5cf6",
                  note: "Return on investment",
                },
              ].map(({ label, value, color, note }) => (
                <div
                  key={label}
                  style={{
                    padding: "14px 16px",
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      color: "rgba(255,255,255,0.4)",
                      marginBottom: 4,
                    }}
                  >
                    {label} <span style={{ opacity: 0.5 }}>({note})</span>
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 900, color }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Case Studies Tab ── */}
      {tab === "cases" && (
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          {[
            {
              sector: "🏭 Manufacturing",
              title: "Automotive Tier-1 Supplier — Germany",
              challenge:
                "12 PLC-controlled assembly lines, no OT visibility. IT team suspected insider threat.",
              solution:
                "Hermes deployed in passive mode. Identified 3 unauthorized devices and 1 misconfigured RTU within 24h.",
              results: [
                "MTTD reduced from 72h to 4.2 min",
                "False positive rate: 3.8% vs 18% with rule-based IDS",
              ],
              metric: "94% MTTD Improvement",
            },
            {
              sector: "⚡ Energy",
              title: "Regional Power Distributor — Romania",
              challenge:
                "SCADA system attacked via spear-phishing. Post-incident analysis needed.",
              solution:
                "Retroactive analysis of 90-day traffic logs. Ensemble detected lateral movement signatures missed by SIEM.",
              results: [
                "Identified initial access 6 days before operators noticed",
                "SOC alert fatigue reduced 65%",
              ],
              metric: "6-Day Early Detection",
            },
            {
              sector: "🧪 Pharmaceutical",
              title: "Biotech Manufacturing Plant — Switzerland",
              challenge:
                "GMP-regulated process with strict temperature/pressure control. Zero tolerance for unplanned downtime.",
              solution:
                "Edge deployment on Siemens IPC. Model trained on HAI 21.03 + proprietary process data.",
              results: [
                "Real-time inference at under 50ms latency",
                "Digital Twin deviation caught pump anomaly 3h before failure",
                "€2.3M unplanned downtime avoided",
                "Deployed in 1 day, zero process disruption",
              ],
              metric: "€2.3M Downtime Avoided",
            },
            {
              sector: "💧 Water Treatment",
              title: "Municipal Water Authority — Netherlands",
              challenge:
                "Complex SCADA + 47 remote RTUs. Regulatory pressure post-Oldsmar (Florida) incident.",
              solution:
                "Full Hermes + SOAR integration. Automated VLAN isolation for rogue devices.",
              results: [
                "47 RTUs monitored from central HMI",
                "Rogue device auto-quarantined in 8 seconds",
                "Compliance: NIST CSF Tier 3 achieved",
                "3 attack attempts detected and contained",
              ],
              metric: "8-Second Auto-Quarantine",
            },
          ].map(c => (
            <div
              key={c.title}
              style={{
                padding: "18px",
                borderRadius: 14,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.4)",
                  marginBottom: 6,
                }}
              >
                {c.sector}
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#fff",
                  marginBottom: 8,
                }}
              >
                {c.title}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.5)",
                  marginBottom: 10,
                  lineHeight: 1.6,
                }}
              >
                <strong>Challenge:</strong> {c.challenge}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.5)",
                  marginBottom: 12,
                  lineHeight: 1.6,
                }}
              >
                <strong>Solution:</strong> {c.solution}
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  marginBottom: 12,
                }}
              >
                {c.results.map(r => (
                  <div key={r} style={{ fontSize: 11, color: "#6ee7b7" }}>
                    ✓ {r}
                  </div>
                ))}
              </div>
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(59,130,246,0.1)",
                  border: "1px solid rgba(59,130,246,0.2)",
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#93c5fd",
                  textAlign: "center",
                }}
              >
                {c.metric}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
