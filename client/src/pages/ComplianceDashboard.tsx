import { useState } from "react";
import { trpc } from "../lib/trpc";

// ── Types ──────────────────────────────────────────────────────────────────────
type Standard = "IEC62443" | "NIST_CSF" | "ISO27001" | "NIS2" | "NERC_CIP";
type Status = "compliant" | "partial" | "non_compliant" | "not_applicable";

interface ControlResult {
  controlId: string;
  status: Status;
  score: number;
  evidence: string;
  remediation?: string;
  autoChecked: boolean;
}

interface ComplianceReport {
  standard: Standard;
  generatedAt: string;
  overallScore: number;
  tier: string;
  controls: ControlResult[];
  gaps: ControlResult[];
  summary: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const STANDARDS: { id: Standard; label: string; icon: string; color: string }[] = [
  { id: "IEC62443",  label: "IEC 62443",  icon: "⚙️",  color: "#f59e0b" },
  { id: "NIST_CSF",  label: "NIST CSF",   icon: "🛡️",  color: "#3b82f6" },
  { id: "NIS2",      label: "NIS2",       icon: "🇪🇺", color: "#8b5cf6" },
  { id: "ISO27001",  label: "ISO 27001",  icon: "📋",  color: "#10b981" },
  { id: "NERC_CIP",  label: "NERC CIP",   icon: "⚡",  color: "#ef4444" },
];

const STATUS_CONFIG: Record<Status, { label: string; color: string; bg: string; icon: string }> = {
  compliant:       { label: "Compliant",       color: "#10b981", bg: "rgba(16,185,129,0.15)", icon: "✅" },
  partial:         { label: "Partial",         color: "#f59e0b", bg: "rgba(245,158,11,0.15)",  icon: "⚠️" },
  non_compliant:   { label: "Non-Compliant",   color: "#ef4444", bg: "rgba(239,68,68,0.15)",   icon: "❌" },
  not_applicable:  { label: "N/A",             color: "#6b7280", bg: "rgba(107,114,128,0.1)",  icon: "➖" },
};

// ── Score Gauge ───────────────────────────────────────────────────────────────
function ScoreGauge({ score, size = 120 }: { score: number; size?: number }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={10} />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={10}
          strokeDasharray={`${progress} ${circumference}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.8s ease", filter: `drop-shadow(0 0 8px ${color})` }}
        />
      </svg>
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
      }}>
        <span style={{ fontSize: size * 0.22, fontWeight: 700, color, lineHeight: 1 }}>{score}%</span>
        <span style={{ fontSize: size * 0.09, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>Score</span>
      </div>
    </div>
  );
}

// ── Standard Card ─────────────────────────────────────────────────────────────
function StandardCard({
  std,
  report,
  selected,
  loading,
  onSelect,
  onRun,
}: {
  std: typeof STANDARDS[0];
  report: ComplianceReport | null;
  selected: boolean;
  loading: boolean;
  onSelect: () => void;
  onRun: () => void;
}) {
  const score = report?.overallScore ?? null;

  return (
    <div
      onClick={onSelect}
      style={{
        background: selected
          ? `linear-gradient(135deg, rgba(${hexToRgb(std.color)},0.2), rgba(${hexToRgb(std.color)},0.05))`
          : "rgba(255,255,255,0.03)",
        border: `1px solid ${selected ? std.color : "rgba(255,255,255,0.08)"}`,
        borderRadius: 16,
        padding: "20px 16px",
        cursor: "pointer",
        transition: "all 0.2s",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {selected && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: 2,
          background: `linear-gradient(90deg, transparent, ${std.color}, transparent)`,
        }} />
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <span style={{ fontSize: 22 }}>{std.icon}</span>
        <div>
          <div style={{ fontWeight: 700, color: "#fff", fontSize: 14 }}>{std.label}</div>
          {report && <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginTop: 1 }}>{report.tier}</div>}
        </div>
      </div>

      {score !== null ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <ScoreGauge score={score} size={72} />
          <div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }}>
              {report!.controls.filter(c => c.status === "compliant").length}/{report!.controls.length} passed
            </div>
            <div style={{ fontSize: 11, color: "#ef4444", marginTop: 4 }}>
              {report!.gaps.length} gaps
            </div>
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", fontStyle: "italic", marginBottom: 8 }}>
          Not assessed
        </div>
      )}

      <button
        onClick={(e) => { e.stopPropagation(); onRun(); }}
        disabled={loading}
        style={{
          marginTop: 12, width: "100%",
          padding: "6px 0", borderRadius: 8,
          border: `1px solid ${std.color}`,
          background: loading ? "rgba(255,255,255,0.05)" : `rgba(${hexToRgb(std.color)},0.15)`,
          color: std.color, fontSize: 11, fontWeight: 600,
          cursor: loading ? "not-allowed" : "pointer",
          transition: "all 0.2s",
        }}
      >
        {loading ? "Scanning…" : score !== null ? "Re-assess" : "Run Assessment"}
      </button>
    </div>
  );
}

// ── Control Row ───────────────────────────────────────────────────────────────
function ControlRow({ ctrl }: { ctrl: ControlResult }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CONFIG[ctrl.status];

  return (
    <div
      onClick={() => setExpanded(!expanded)}
      style={{
        borderRadius: 10, marginBottom: 6,
        background: expanded ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.02)",
        border: `1px solid ${expanded ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)"}`,
        cursor: "pointer", overflow: "hidden",
        transition: "all 0.2s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}>
        <span style={{ fontSize: 14 }}>{cfg.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, color: "#fff", fontSize: 13 }}>{ctrl.controlId}</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {ctrl.evidence}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <span style={{
            fontSize: 10, fontWeight: 700, padding: "2px 8px",
            borderRadius: 4, background: cfg.bg, color: cfg.color,
          }}>
            {cfg.label}
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: cfg.color, minWidth: 36, textAlign: "right" }}>
            {ctrl.score}%
          </span>
          <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 12 }}>{expanded ? "▲" : "▼"}</span>
        </div>
      </div>

      {expanded && (
        <div style={{ padding: "0 14px 14px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 10, lineHeight: 1.6 }}>
            <strong>Evidence:</strong> {ctrl.evidence}
          </div>
          {ctrl.remediation && (
            <div style={{
              marginTop: 8, padding: "8px 10px", borderRadius: 6,
              background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
              fontSize: 12, color: "#fca5a5", lineHeight: 1.6,
            }}>
              🔧 <strong>Remediation:</strong> {ctrl.remediation}
            </div>
          )}
          {!ctrl.autoChecked && (
            <div style={{ marginTop: 6, fontSize: 11, color: "#f59e0b" }}>
              ⚠️ Manual verification required — auto-check not available
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ComplianceDashboard() {
  const [selected, setSelected] = useState<Standard>("IEC62443");
  const [runningStd, setRunningStd] = useState<Standard | null>(null);
  const [reports, setReports] = useState<Record<Standard, ComplianceReport | null>>({
    IEC62443: null, NIST_CSF: null, ISO27001: null, NIS2: null, NERC_CIP: null,
  });
  const [activeTab, setActiveTab] = useState<"all" | "gaps">("all");
  const [filter, setFilter] = useState<Status | "all">("all");

  const runMutation = (trpc as any).compliance?.runAssessment?.useMutation?.({
    onSuccess: (data: ComplianceReport) => {
      setReports((prev) => ({ ...prev, [data.standard]: data }));
      setRunningStd(null);
    },
    onError: () => setRunningStd(null),
  });

  const handleRun = async (std: Standard) => {
    setRunningStd(std);
    setSelected(std);
    if (runMutation?.mutate) {
      runMutation.mutate({ standard: std });
    } else {
      // Fallback: direct fetch if tRPC endpoint not wired yet
      try {
        const res = await fetch(`/api/compliance/run?standard=${std}`);
        if (res.ok) {
          const data = await res.json();
          setReports((prev) => ({ ...prev, [std]: data }));
        }
      } catch { /* noop */ } finally {
        setRunningStd(null);
      }
    }
  };

  const currentReport = reports[selected];
  const displayControls = currentReport
    ? (activeTab === "gaps" ? currentReport.gaps : currentReport.controls).filter(
        (c) => filter === "all" || c.status === filter
      )
    : [];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0a0f1e 0%, #0d1627 50%, #0a0f1e 100%)",
      fontFamily: "'Inter', 'Outfit', sans-serif",
      color: "#e2e8f0",
      padding: "32px 24px",
    }}>
      {/* Header */}
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 28 }}>🛡️</span>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, letterSpacing: -0.5, color: "#fff" }}>
                Compliance Dashboard
              </h1>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>
                IEC 62443 · NIST CSF · NIS2 · ISO 27001 · NERC CIP — automated gap analysis
              </div>
            </div>
          </div>

          {/* Overall status bar */}
          {currentReport && (
            <div style={{
              marginTop: 16, padding: "12px 18px", borderRadius: 12,
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
              display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
            }}>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", fontWeight: 600 }}>
                {currentReport.standard}
              </span>
              <span style={{ fontSize: 13, color: "#fff" }}>{currentReport.summary}</span>
              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginLeft: "auto" }}>
                Last assessed: {new Date(currentReport.generatedAt).toLocaleString()}
              </span>
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(280px,320px) 1fr", gap: 24 }}>
          {/* Left — Standard cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {STANDARDS.map((std) => (
              <StandardCard
                key={std.id}
                std={std}
                report={reports[std.id]}
                selected={selected === std.id}
                loading={runningStd === std.id}
                onSelect={() => setSelected(std.id)}
                onRun={() => handleRun(std.id)}
              />
            ))}

            {/* Chain Integrity */}
            <div style={{
              background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 16, padding: "16px",
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginBottom: 8 }}>🔗 Audit Chain</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", lineHeight: 1.6 }}>
                Hash-chained audit trail provides tamper-evident logging per NIST SP 800-92.
              </div>
              <button
                style={{
                  marginTop: 10, width: "100%", padding: "6px 0", borderRadius: 8,
                  border: "1px solid rgba(16,185,129,0.4)",
                  background: "rgba(16,185,129,0.1)", color: "#10b981",
                  fontSize: 11, fontWeight: 600, cursor: "pointer",
                }}
                onClick={() => {/* trigger verify */}}
              >
                Verify Integrity
              </button>
            </div>
          </div>

          {/* Right — Controls panel */}
          <div>
            {currentReport ? (
              <>
                {/* Stats row */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
                  {[
                    { label: "Overall Score", value: `${currentReport.overallScore}%`, color: currentReport.overallScore >= 80 ? "#10b981" : currentReport.overallScore >= 60 ? "#f59e0b" : "#ef4444" },
                    { label: "Tier / Level",  value: currentReport.tier.split(" — ")[0], color: "#3b82f6" },
                    { label: "Controls",      value: `${currentReport.controls.filter(c => c.status === "compliant").length}/${currentReport.controls.length}`, color: "#10b981" },
                    { label: "Open Gaps",     value: String(currentReport.gaps.length), color: currentReport.gaps.length > 0 ? "#ef4444" : "#10b981" },
                  ].map((stat) => (
                    <div key={stat.label} style={{
                      padding: "14px 16px", borderRadius: 12,
                      background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
                    }}>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 6 }}>{stat.label}</div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: stat.color }}>{stat.value}</div>
                    </div>
                  ))}
                </div>

                {/* Tabs + Filter */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                  {(["all", "gaps"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      style={{
                        padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600,
                        border: "none", cursor: "pointer", transition: "all 0.2s",
                        background: activeTab === tab ? "rgba(255,255,255,0.1)" : "transparent",
                        color: activeTab === tab ? "#fff" : "rgba(255,255,255,0.4)",
                      }}
                    >
                      {tab === "all" ? `All Controls (${currentReport.controls.length})` : `Gaps (${currentReport.gaps.length})`}
                    </button>
                  ))}
                  <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                    {(["all", "compliant", "partial", "non_compliant"] as const).map((f) => {
                      const cfg = f === "all" ? { label: "All", color: "#fff" } : STATUS_CONFIG[f as Status];
                      return (
                        <button
                          key={f}
                          onClick={() => setFilter(f as any)}
                          style={{
                            padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                            border: `1px solid ${filter === f ? (f === "all" ? "rgba(255,255,255,0.3)" : cfg.color) : "rgba(255,255,255,0.08)"}`,
                            background: filter === f ? "rgba(255,255,255,0.08)" : "transparent",
                            color: filter === f ? (f === "all" ? "#fff" : (cfg as any).color) : "rgba(255,255,255,0.4)",
                            cursor: "pointer",
                          }}
                        >
                          {f === "all" ? "All" : (STATUS_CONFIG[f as Status].icon + " " + STATUS_CONFIG[f as Status].label)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Controls list */}
                <div>
                  {displayControls.length > 0
                    ? displayControls.map((ctrl) => <ControlRow key={ctrl.controlId} ctrl={ctrl} />)
                    : (
                      <div style={{ textAlign: "center", padding: "40px", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>
                        No controls match current filter
                      </div>
                    )
                  }
                </div>
              </>
            ) : (
              <div style={{
                display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                height: 400, gap: 16,
                background: "rgba(255,255,255,0.02)", borderRadius: 16,
                border: "1px dashed rgba(255,255,255,0.08)",
              }}>
                <span style={{ fontSize: 48 }}>🔍</span>
                <div style={{ fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.5)" }}>
                  No assessment for {selected}
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.3)" }}>
                  Click "Run Assessment" to scan compliance status
                </div>
                <button
                  onClick={() => handleRun(selected)}
                  disabled={runningStd === selected}
                  style={{
                    padding: "10px 24px", borderRadius: 10,
                    background: "linear-gradient(135deg, #3b82f6, #8b5cf6)",
                    border: "none", color: "#fff", fontSize: 14,
                    fontWeight: 600, cursor: "pointer",
                  }}
                >
                  {runningStd === selected ? "Running…" : "Run Assessment"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Utility ───────────────────────────────────────────────────────────────────
function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}
