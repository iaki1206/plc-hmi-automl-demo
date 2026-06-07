/**
 * Incident Timeline — #15
 * Gantt-like view: Detect → Investigate → Resolve
 * Filters: severity, attack type, status
 */
import { useState, useMemo } from "react";

type Severity = "critical" | "high" | "medium" | "low";
type Status = "open" | "investigating" | "resolved" | "false_positive";

interface Incident {
  id: number;
  title: string;
  severity: Severity;
  attackType: string;
  status: Status;
  detectedAt: Date;
  investigatedAt?: Date;
  resolvedAt?: Date;
  asset: string;
  score: number;
}

// ── Demo data ─────────────────────────────────────────────────────────────────
const now = Date.now();
const DEMO: Incident[] = [
  {
    id: 1,
    title: "Modbus Function Code 8 — Diagnostics",
    severity: "critical",
    attackType: "Protocol Abuse",
    status: "resolved",
    asset: "PLC-S7-001",
    score: 0.97,
    detectedAt: new Date(now - 5 * 3600000),
    investigatedAt: new Date(now - 4.5 * 3600000),
    resolvedAt: new Date(now - 3 * 3600000),
  },
  {
    id: 2,
    title: "Anomalous OPC-UA Write Burst",
    severity: "high",
    attackType: "Brute Force",
    status: "investigating",
    asset: "HMI-SCADA-02",
    score: 0.88,
    detectedAt: new Date(now - 2 * 3600000),
    investigatedAt: new Date(now - 1.5 * 3600000),
  },
  {
    id: 3,
    title: "Unknown Device on OT Segment",
    severity: "high",
    attackType: "Rogue Device",
    status: "open",
    asset: "192.168.1.77",
    score: 0.82,
    detectedAt: new Date(now - 1 * 3600000),
  },
  {
    id: 4,
    title: "DNP3 Unsolicited Response Flood",
    severity: "medium",
    attackType: "DoS",
    status: "investigating",
    asset: "RTU-DNP3-03",
    score: 0.71,
    detectedAt: new Date(now - 3 * 3600000),
    investigatedAt: new Date(now - 2.5 * 3600000),
  },
  {
    id: 5,
    title: "S7Comm Read Coil Mass Scan",
    severity: "medium",
    attackType: "Reconnaissance",
    status: "resolved",
    asset: "PLC-S7-002",
    score: 0.65,
    detectedAt: new Date(now - 8 * 3600000),
    investigatedAt: new Date(now - 7.5 * 3600000),
    resolvedAt: new Date(now - 6 * 3600000),
  },
  {
    id: 6,
    title: "Modbus Write Holding Register Spike",
    severity: "low",
    attackType: "Data Injection",
    status: "false_positive",
    asset: "PLC-MB-001",
    score: 0.42,
    detectedAt: new Date(now - 6 * 3600000),
    investigatedAt: new Date(now - 5.5 * 3600000),
    resolvedAt: new Date(now - 5 * 3600000),
  },
  {
    id: 7,
    title: "IEC 104 ASDU Out-of-Sequence",
    severity: "critical",
    attackType: "Protocol Abuse",
    status: "open",
    asset: "RTU-IEC104-01",
    score: 0.93,
    detectedAt: new Date(now - 20 * 60000),
  },
];

const SEV_COLOR: Record<Severity, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#f59e0b",
  low: "#3b82f6",
};
const STATUS_LABEL: Record<Status, string> = {
  open: "Open",
  investigating: "Investigating",
  resolved: "Resolved",
  false_positive: "False +",
};
const STATUS_COLOR: Record<Status, string> = {
  open: "#ef4444",
  investigating: "#f59e0b",
  resolved: "#10b981",
  false_positive: "#6b7280",
};
const PHASE_COLOR = {
  detect: "#3b82f6",
  investigate: "#f59e0b",
  resolve: "#10b981",
};

// ── Gantt bar ────────────────────────────────────────────────────────────────
function GanttBar({
  incident,
  windowMs,
  windowStart,
}: {
  incident: Incident;
  windowMs: number;
  windowStart: number;
}) {
  const pct = (ms: number) =>
    Math.max(0, Math.min(100, ((ms - windowStart) / windowMs) * 100));

  const detectX = pct(incident.detectedAt.getTime());
  const investX = incident.investigatedAt
    ? pct(incident.investigatedAt.getTime())
    : null;
  const resolveX = incident.resolvedAt
    ? pct(incident.resolvedAt.getTime())
    : null;
  const nowX = pct(Date.now());

  // Bar spans from detect → resolve (or now if unresolved)
  const endX = resolveX ?? nowX;

  return (
    <div style={{ position: "relative", height: 28, flex: 1 }}>
      {/* Track */}
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: 0,
          right: 0,
          height: 2,
          background: "rgba(255,255,255,0.05)",
          transform: "translateY(-50%)",
        }}
      />

      {/* Duration bar */}
      <div
        style={{
          position: "absolute",
          top: "50%",
          height: 10,
          transform: "translateY(-50%)",
          left: `${detectX}%`,
          width: `${Math.max(1, endX - detectX)}%`,
          background: `linear-gradient(90deg, ${SEV_COLOR[incident.severity]}66, ${SEV_COLOR[incident.severity]}22)`,
          borderRadius: 4,
          border: `1px solid ${SEV_COLOR[incident.severity]}55`,
        }}
      />

      {/* Phase markers */}
      {[
        { x: detectX, color: PHASE_COLOR.detect, label: "D" },
        ...(investX !== null
          ? [{ x: investX, color: PHASE_COLOR.investigate, label: "I" }]
          : []),
        ...(resolveX !== null
          ? [{ x: resolveX, color: PHASE_COLOR.resolve, label: "R" }]
          : []),
      ].map((m, i) => (
        <div
          key={i}
          title={
            m.label === "D"
              ? "Detected"
              : m.label === "I"
                ? "Investigation started"
                : "Resolved"
          }
          style={{
            position: "absolute",
            top: "50%",
            transform: "translate(-50%, -50%)",
            left: `${m.x}%`,
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: m.color,
            border: "2px solid #0a0f1e",
            boxShadow: `0 0 6px ${m.color}`,
            cursor: "help",
            zIndex: 1,
          }}
        />
      ))}
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function IncidentTimeline({
  incidents = DEMO,
}: {
  incidents?: Incident[];
}) {
  const [sevFilter, setSevFilter] = useState<Severity | "all">("all");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selected, setSelected] = useState<number | null>(null);
  const [windowH, setWindowH] = useState(12); // hours to show

  const attackTypes = useMemo(
    () => ["all", ...Array.from(new Set(incidents.map(i => i.attackType)))],
    [incidents]
  );

  const filtered = incidents
    .filter(
      i =>
        (sevFilter === "all" || i.severity === sevFilter) &&
        (statusFilter === "all" || i.status === statusFilter) &&
        (typeFilter === "all" || i.attackType === typeFilter)
    )
    .sort((a, b) => b.detectedAt.getTime() - a.detectedAt.getTime());

  const windowMs = windowH * 3600000;
  const windowStart = Date.now() - windowMs;

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const fmtDur = (ms: number) =>
    ms < 60000
      ? `${Math.round(ms / 1000)}s`
      : ms < 3600000
        ? `${Math.round(ms / 60000)}m`
        : `${(ms / 3600000).toFixed(1)}h`;

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", color: "#e2e8f0" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            ⏳ Incident Timeline
          </h2>
          <div
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.4)",
              marginTop: 2,
            }}
          >
            Detect → Investigate → Resolve
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[6, 12, 24, 48].map(h => (
            <button
              key={h}
              onClick={() => setWindowH(h)}
              style={{
                padding: "3px 10px",
                borderRadius: 6,
                fontSize: 11,
                border: "none",
                cursor: "pointer",
                background:
                  windowH === h
                    ? "rgba(59,130,246,0.25)"
                    : "rgba(255,255,255,0.04)",
                color: windowH === h ? "#3b82f6" : "rgba(255,255,255,0.4)",
              }}
            >
              {h}h
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}
      >
        {/* Severity */}
        {(["all", "critical", "high", "medium", "low"] as const).map(s => (
          <button
            key={s}
            onClick={() => setSevFilter(s)}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              fontSize: 11,
              border: "none",
              cursor: "pointer",
              background:
                sevFilter === s
                  ? s === "all"
                    ? "rgba(255,255,255,0.1)"
                    : SEV_COLOR[s as Severity] + "33"
                  : "rgba(255,255,255,0.03)",
              color:
                sevFilter === s
                  ? s === "all"
                    ? "#fff"
                    : SEV_COLOR[s as Severity]
                  : "rgba(255,255,255,0.35)",
              textTransform: "capitalize",
            }}
          >
            {s}
          </button>
        ))}
        <div style={{ width: 1, background: "rgba(255,255,255,0.1)" }} />
        {(["all", "open", "investigating", "resolved"] as const).map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              fontSize: 11,
              border: "none",
              cursor: "pointer",
              background:
                statusFilter === s
                  ? s === "all"
                    ? "rgba(255,255,255,0.1)"
                    : STATUS_COLOR[s as Status] + "33"
                  : "rgba(255,255,255,0.03)",
              color:
                statusFilter === s
                  ? s === "all"
                    ? "#fff"
                    : STATUS_COLOR[s as Status]
                  : "rgba(255,255,255,0.35)",
              textTransform: "capitalize",
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Timeline axis */}
      <div
        style={{
          display: "flex",
          gap: 6,
          marginBottom: 4,
          paddingLeft: 320,
          fontSize: 10,
          color: "rgba(255,255,255,0.3)",
        }}
      >
        {Array.from({ length: 5 }, (_, i) => {
          const t = new Date(windowStart + (i / 4) * windowMs);
          return (
            <div
              key={i}
              style={{
                flex: i === 0 ? "0 0 auto" : 1,
                textAlign: i === 0 ? "left" : i === 4 ? "right" : "center",
              }}
            >
              {fmtTime(t)}
            </div>
          );
        })}
      </div>

      {/* Rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {filtered.map(inc => (
          <div
            key={inc.id}
            onClick={() => setSelected(selected === inc.id ? null : inc.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 10px",
              borderRadius: 10,
              cursor: "pointer",
              background:
                selected === inc.id
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(255,255,255,0.02)",
              border: `1px solid ${selected === inc.id ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)"}`,
              transition: "all 0.15s",
            }}
          >
            {/* Severity dot */}
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: SEV_COLOR[inc.severity],
                flexShrink: 0,
                boxShadow: `0 0 6px ${SEV_COLOR[inc.severity]}`,
              }}
            />

            {/* Info */}
            <div style={{ width: 300, flexShrink: 0 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#fff",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {inc.title}
              </div>
              <div
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.4)",
                  display: "flex",
                  gap: 8,
                  marginTop: 2,
                }}
              >
                <span>{inc.asset}</span>
                <span style={{ color: STATUS_COLOR[inc.status] }}>
                  {STATUS_LABEL[inc.status]}
                </span>
                <span>Score: {(inc.score * 100).toFixed(0)}%</span>
              </div>
            </div>

            {/* Gantt bar */}
            <GanttBar
              incident={inc}
              windowMs={windowMs}
              windowStart={windowStart}
            />
          </div>
        ))}

        {filtered.length === 0 && (
          <div
            style={{
              textAlign: "center",
              padding: "40px",
              color: "rgba(255,255,255,0.3)",
              fontSize: 13,
            }}
          >
            No incidents match current filters
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected !== null &&
        (() => {
          const inc = filtered.find(i => i.id === selected);
          if (!inc) return null;
          const detectToInvest = inc.investigatedAt
            ? inc.investigatedAt.getTime() - inc.detectedAt.getTime()
            : null;
          const investToResolve =
            inc.investigatedAt && inc.resolvedAt
              ? inc.resolvedAt.getTime() - inc.investigatedAt.getTime()
              : null;
          return (
            <div
              style={{
                marginTop: 12,
                padding: "14px 16px",
                borderRadius: 12,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: "#fff" }}>
                  {inc.title}
                </div>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>
                  #{inc.id}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
                  gap: 10,
                }}
              >
                {[
                  {
                    label: "Detected",
                    value: fmtTime(inc.detectedAt),
                    color: PHASE_COLOR.detect,
                  },
                  {
                    label: "Investigation",
                    value: detectToInvest
                      ? fmtDur(detectToInvest) + " after detect"
                      : "Not started",
                    color: PHASE_COLOR.investigate,
                  },
                  {
                    label: "Resolution",
                    value: investToResolve
                      ? fmtDur(investToResolve) + " to resolve"
                      : "In progress",
                    color: PHASE_COLOR.resolve,
                  },
                  {
                    label: "Attack Type",
                    value: inc.attackType,
                    color: "#a78bfa",
                  },
                  { label: "Asset", value: inc.asset, color: "#94a3b8" },
                  {
                    label: "Anomaly Score",
                    value: (inc.score * 100).toFixed(1) + "%",
                    color: SEV_COLOR[inc.severity],
                  },
                ].map(({ label, value, color }) => (
                  <div key={label}>
                    <div
                      style={{
                        fontSize: 10,
                        color: "rgba(255,255,255,0.35)",
                        marginBottom: 3,
                      }}
                    >
                      {label}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color }}>
                      {value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

      {/* Legend */}
      <div
        style={{
          display: "flex",
          gap: 16,
          marginTop: 12,
          fontSize: 10,
          color: "rgba(255,255,255,0.35)",
        }}
      >
        {[
          { color: PHASE_COLOR.detect, label: "● Detected" },
          { color: PHASE_COLOR.investigate, label: "● Investigation" },
          { color: PHASE_COLOR.resolve, label: "● Resolved" },
        ].map(l => (
          <span key={l.label} style={{ color: l.color }}>
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}
