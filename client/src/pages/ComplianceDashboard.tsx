import { useState } from "react";
import { trpc } from "../lib/trpc";

// ── Types ──────────────────────────────────────────────────────────────────────
type Standard = "IEC62443";
type Status = "compliant" | "partial" | "non_compliant" | "not_applicable";

interface ControlResult {
  controlId: string;
  status: Status;
  score: number; // Raw metric value if needed, but we won't display it as a global commercial %
  evidence: string;
  remediation?: string;
  autoChecked: boolean;
}

interface ComplianceReport {
  standard: Standard;
  generatedAt: string;
  controls: ControlResult[];
  gaps: ControlResult[];
  summary: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<
  Status,
  { label: string; color: string; bg: string; icon: string }
> = {
  compliant: {
    label: "Compliant",
    color: "#10b981",
    bg: "rgba(16,185,129,0.15)",
    icon: "✅",
  },
  partial: {
    label: "Partial",
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.15)",
    icon: "⚠️",
  },
  non_compliant: {
    label: "Non-Compliant",
    color: "#ef4444",
    bg: "rgba(239,68,68,0.15)",
    icon: "❌",
  },
  not_applicable: {
    label: "N/A",
    color: "#6b7280",
    bg: "rgba(107,114,128,0.1)",
    icon: "➖",
  },
};

// ── Control Row ───────────────────────────────────────────────────────────────
function ControlRow({ ctrl }: { ctrl: ControlResult }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CONFIG[ctrl.status];

  return (
    <div
      onClick={() => setExpanded(!expanded)}
      style={{
        borderRadius: 10,
        marginBottom: 6,
        background: expanded
          ? "rgba(255,255,255,0.05)"
          : "rgba(255,255,255,0.02)",
        border: `1px solid ${expanded ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)"}`,
        cursor: "pointer",
        overflow: "hidden",
        transition: "all 0.2s",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 14px",
        }}
      >
        <span style={{ fontSize: 14 }}>{cfg.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, color: "#fff", fontSize: 13 }}>
            {ctrl.controlId}
          </div>
          <div
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.5)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {ctrl.evidence}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 4,
              background: cfg.bg,
              color: cfg.color,
            }}
          >
            {cfg.label}
          </span>
          <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 12 }}>
            {expanded ? "▲" : "▼"}
          </span>
        </div>
      </div>

      {expanded && (
        <div
          style={{
            padding: "0 14px 14px",
            borderTop: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.7)",
              marginTop: 10,
              lineHeight: 1.6,
            }}
          >
            <strong>Evidence:</strong> {ctrl.evidence}
          </div>
          {ctrl.remediation && (
            <div
              style={{
                marginTop: 8,
                padding: "8px 10px",
                borderRadius: 6,
                background: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.2)",
                fontSize: 12,
                color: "#fca5a5",
                lineHeight: 1.6,
              }}
            >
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
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "gaps">("all");
  const [filter, setFilter] = useState<Status | "all">("all");

  const runMutation = (trpc as any).compliance?.runAssessment?.useMutation?.({
    onSuccess: (data: ComplianceReport) => {
      setReport(data);
      setRunning(false);
    },
    onError: () => setRunning(false),
  });

  const handleRun = async () => {
    setRunning(true);
    if (runMutation?.mutate) {
      runMutation.mutate({ standard: "IEC62443" });
    } else {
      // Fallback: direct fetch if tRPC endpoint not wired yet
      try {
        const res = await fetch(`/api/compliance/run?standard=IEC62443`);
        if (res.ok) {
          const data = await res.json();
          setReport(data);
        }
      } catch {
        /* noop */
      } finally {
        setRunning(false);
      }
    }
  };

  const displayControls = report
    ? (activeTab === "gaps" ? report.gaps : report.controls).filter(
        c => filter === "all" || c.status === filter
      )
    : [];

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #0a0f1e 0%, #0d1627 50%, #0a0f1e 100%)",
        fontFamily: "'Inter', 'Outfit', sans-serif",
        color: "#e2e8f0",
        padding: "32px 24px",
      }}
    >
      {/* Header */}
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 28 }}>⚙️</span>
            <div>
              <h1
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  margin: 0,
                  letterSpacing: -0.5,
                  color: "#fff",
                }}
              >
                Technical Compliance Monitor
              </h1>
              <div
                style={{
                  fontSize: 13,
                  color: "rgba(255,255,255,0.45)",
                  marginTop: 2,
                }}
              >
                IEC 62443-4-2 (Technical security requirements for IACS
                components)
              </div>
            </div>

            <button
              onClick={handleRun}
              disabled={running}
              style={{
                marginLeft: "auto",
                padding: "10px 24px",
                borderRadius: 10,
                background: running
                  ? "rgba(255,255,255,0.05)"
                  : "linear-gradient(135deg, #3b82f6, #8b5cf6)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#fff",
                fontSize: 14,
                fontWeight: 600,
                cursor: running ? "not-allowed" : "pointer",
              }}
            >
              {running ? "Scanning…" : "Run Assessment"}
            </button>
          </div>

          {/* Overall status bar */}
          {report && (
            <div
              style={{
                marginTop: 16,
                padding: "12px 18px",
                borderRadius: 12,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                display: "flex",
                alignItems: "center",
                gap: 16,
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  color: "rgba(255,255,255,0.5)",
                  fontWeight: 600,
                }}
              >
                {report.standard}
              </span>
              <span style={{ fontSize: 13, color: "#fff" }}>
                {report.summary}
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.35)",
                  marginLeft: "auto",
                }}
              >
                Last assessed: {new Date(report.generatedAt).toLocaleString("en-GB")}
              </span>
            </div>
          )}
        </div>

        {report ? (
          <div>
            {/* Stats row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 12,
                marginBottom: 20,
              }}
            >
              {[
                {
                  label: "Controls Verified",
                  value: report.controls.length,
                  color: "#3b82f6",
                },
                {
                  label: "Compliant",
                  value: report.controls.filter(c => c.status === "compliant")
                    .length,
                  color: "#10b981",
                },
                {
                  label: "Identified Gaps",
                  value: report.gaps.length,
                  color: report.gaps.length > 0 ? "#ef4444" : "#10b981",
                },
              ].map(stat => (
                <div
                  key={stat.label}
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
                      marginBottom: 6,
                    }}
                  >
                    {stat.label}
                  </div>
                  <div
                    style={{ fontSize: 22, fontWeight: 800, color: stat.color }}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Tabs + Filter */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 14,
                flexWrap: "wrap",
              }}
            >
              {(["all", "gaps"] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    border: "none",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    background:
                      activeTab === tab
                        ? "rgba(255,255,255,0.1)"
                        : "transparent",
                    color: activeTab === tab ? "#fff" : "rgba(255,255,255,0.4)",
                  }}
                >
                  {tab === "all"
                    ? `All Controls (${report.controls.length})`
                    : `Gaps (${report.gaps.length})`}
                </button>
              ))}
              <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                {(
                  ["all", "compliant", "partial", "non_compliant"] as const
                ).map(f => {
                  const cfg =
                    f === "all"
                      ? { label: "All", color: "#fff" }
                      : STATUS_CONFIG[f as Status];
                  return (
                    <button
                      key={f}
                      onClick={() => setFilter(f as any)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 600,
                        border: `1px solid ${filter === f ? (f === "all" ? "rgba(255,255,255,0.3)" : cfg.color) : "rgba(255,255,255,0.08)"}`,
                        background:
                          filter === f
                            ? "rgba(255,255,255,0.08)"
                            : "transparent",
                        color:
                          filter === f
                            ? f === "all"
                              ? "#fff"
                              : (cfg as any).color
                            : "rgba(255,255,255,0.4)",
                        cursor: "pointer",
                      }}
                    >
                      {f === "all"
                        ? "All"
                        : STATUS_CONFIG[f as Status].icon +
                          " " +
                          STATUS_CONFIG[f as Status].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Controls list */}
            <div>
              {displayControls.length > 0 ? (
                displayControls.map(ctrl => (
                  <ControlRow key={ctrl.controlId} ctrl={ctrl} />
                ))
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "rgba(255,255,255,0.3)",
                    fontSize: 13,
                  }}
                >
                  No controls match current filter
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: 300,
              gap: 16,
              background: "rgba(255,255,255,0.02)",
              borderRadius: 16,
              border: "1px dashed rgba(255,255,255,0.08)",
            }}
          >
            <span style={{ fontSize: 48 }}>⚙️</span>
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "rgba(255,255,255,0.5)",
              }}
            >
              No active assessment data
            </div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.3)" }}>
              Extracting direct processor telemetry for IEC 62443-4-2
              validation...
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
