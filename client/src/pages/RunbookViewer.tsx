/**
 * Runbook Viewer — #27
 * Digital runbooks per attack type with IEC 62443 / vendor-specific steps.
 * Interactive checklist with completion tracking.
 */
import { useState } from "react";

type Severity = "critical" | "high" | "medium" | "low";
type Standard = "IEC62443" | "NIST" | "Siemens" | "Schneider" | "Rockwell";

interface RunbookStep {
  id: string;
  title: string;
  description: string;
  command?: string;
  reference?: string;
  standard?: Standard;
  critical?: boolean;
}

interface Runbook {
  id: string;
  attackType: string;
  severity: Severity;
  title: string;
  description: string;
  estimatedTimeMin: number;
  standards: Standard[];
  steps: RunbookStep[];
  mitreTechniques: string[];
}

// ─── Runbook library ──────────────────────────────────────────────────────────
const RUNBOOKS: Runbook[] = [
  {
    id: "RB-001",
    attackType: "Protocol Abuse",
    severity: "critical",
    title: "Modbus/ICS Protocol Abuse Response",
    description:
      "Respond to unauthorized function code usage or abnormal Modbus/DNP3/S7 traffic patterns.",
    estimatedTimeMin: 25,
    standards: ["IEC62443", "Siemens", "Schneider"],
    mitreTechniques: [
      "T0836 — Modify Parameter",
      "T0855 — Unauthorized Command Message",
    ],
    steps: [
      {
        id: "s1",
        title: "Isolate affected PLC from network",
        critical: true,
        standard: "IEC62443",
        description:
          "Immediately disconnect the affected PLC from the OT network to prevent lateral movement.",
        command:
          '# Via firewall API\nPOST /api/v1/acl/isolate\n{"ip": "<PLC_IP>", "vlan": "999"}',
        reference: "IEC 62443-2-1 §4.3.3",
      },
      {
        id: "s2",
        title: "Capture PLC memory snapshot",
        critical: true,
        standard: "Siemens",
        description:
          "Use TIA Portal or Siemens S7 diagnostic tool to capture current data block state.",
        command: "# TIA Portal → Online → Save Project (forensic copy)",
        reference: "Siemens Security Guidelines §3.2",
      },
      {
        id: "s3",
        title: "Review function code audit trail",
        critical: false,
        standard: "IEC62443",
        description:
          "Check audit trail in Hermes for the last 60 minutes of Modbus traffic to identify all FC08/FC16 calls.",
        reference: "IEC 62443-3-3 SR 6.1",
      },
      {
        id: "s4",
        title: "Compare with authorized function code baseline",
        critical: false,
        standard: "IEC62443",
        description:
          "Verify which function codes are in the authorized baseline. Reject any FC ≥ 8 if not in whitelist.",
        reference: "IEC 62443-3-3 SR 3.2",
      },
      {
        id: "s5",
        title: "Notify plant operations manager",
        critical: true,
        standard: "IEC62443",
        description:
          "Inform plant manager and CISO about the incident. Document in incident log.",
        reference: "IEC 62443-2-1 §4.3.6",
      },
      {
        id: "s6",
        title: "Restore PLC from last verified snapshot",
        critical: false,
        standard: "Siemens",
        description:
          "If PLC configuration was modified, restore from pre-incident backup using TIA Portal.",
        command:
          "# TIA Portal → Restore → Select backup from BEFORE incident timestamp",
      },
      {
        id: "s7",
        title: "Re-enable network connection with monitoring",
        critical: false,
        standard: "IEC62443",
        description:
          "Re-connect PLC after confirming clean state. Enable enhanced monitoring for 72h.",
        reference: "IEC 62443-3-3 SR 6.2",
      },
      {
        id: "s8",
        title: "Submit false positive / true positive feedback",
        critical: false,
        standard: "IEC62443",
        description:
          "Label event in Hermes for model retraining. Include notes about context (e.g., maintenance window).",
      },
    ],
  },
  {
    id: "RB-002",
    attackType: "Rogue Device",
    severity: "high",
    title: "Unauthorized Device Containment",
    description:
      "Contain and investigate an unauthorized device discovered on the OT network.",
    estimatedTimeMin: 20,
    standards: ["IEC62443", "NIST"],
    mitreTechniques: [
      "T0883 — Internet Accessible Device",
      "T0886 — Remote Services",
    ],
    steps: [
      {
        id: "s1",
        title: "Quarantine device to VLAN 900",
        critical: true,
        standard: "IEC62443",
        description: "Move unknown device to quarantine VLAN immediately.",
        command:
          'POST /api/v1/acl/isolate\n{"ip": "<UNKNOWN_IP>", "vlan": "900"}',
        reference: "IEC 62443-2-4 SP.03.01",
      },
      {
        id: "s2",
        title: "Run passive OT fingerprinting",
        critical: false,
        standard: "NIST",
        description:
          "Use the Hermes OT-Safe Discovery Scanner (full TCP connect, no SYN packets) to identify device type, vendor, and open OT ports without crashing legacy devices.",
        command:
          '# Hermes OT-Safe scan (from OT Topology → Discovery Scan tab)\nPOST /api/hermes/scan\n{"target": "<UNKNOWN_IP>", "ports": "102,502,2404,4840,44818", "mode": "ot-safe"}',
      },
      {
        id: "s3",
        title: "Check MAC OUI against authorized vendor list",
        critical: false,
        standard: "IEC62443",
        description:
          "Query MAC OUI database. If vendor is not in authorized list, escalate to CISO.",
        reference: "IEC 62443-2-1 §4.2.2",
      },
      {
        id: "s4",
        title: "Interview plant staff about physical access",
        critical: true,
        standard: "NIST",
        description:
          "Determine if device was connected by maintenance personnel. Check physical access logs.",
        reference: "NIST SP 800-82 §6.2",
      },
      {
        id: "s5",
        title: "Document device in asset inventory",
        critical: false,
        standard: "IEC62443",
        description:
          "Add to asset inventory with status 'unauthorized — under investigation'.",
        reference: "NIST SP 800-82 §3.2",
      },
      {
        id: "s6",
        title: "Decision: Authorize or Remove",
        critical: true,
        standard: "IEC62443",
        description:
          "Security Engineer decides: authorize device (add to whitelist) or remove from network.",
        reference: "IEC 62443-2-1 §4.2.1",
      },
    ],
  },
  {
    id: "RB-003",
    attackType: "Reconnaissance",
    severity: "medium",
    title: "OT Network Reconnaissance Response",
    description:
      "Respond to port scanning or network mapping activity targeting OT assets.",
    estimatedTimeMin: 15,
    standards: ["IEC62443", "NIST"],
    mitreTechniques: [
      "T0842 — Network Sniffing",
      "T0861 — Point & Tag Identification",
    ],
    steps: [
      {
        id: "s1",
        title: "Block source IP via ACL",
        critical: true,
        standard: "IEC62443",
        description: "Temporarily block the scanning source for 60 minutes.",
        command:
          'POST /api/v1/acl/block\n{"ip": "<SOURCE_IP>", "duration": 3600}',
      },
      {
        id: "s2",
        title: "Review scan targets in traffic logs",
        critical: false,
        standard: "NIST",
        description:
          "Identify all OT assets that were scanned. Prioritise PLCs and RTUs.",
      },
      {
        id: "s3",
        title: "Verify source is not authorized scanner",
        critical: true,
        standard: "IEC62443",
        description:
          "Check if source IP is authorized for maintenance scanning (e.g., Nessus, Tenable OT).",
        reference: "IEC 62443-2-1 §4.3.3",
      },
      {
        id: "s4",
        title: "Alert Security Engineer for investigation",
        critical: false,
        standard: "IEC62443",
        description:
          "If source is external or unknown, escalate to Security Engineer immediately.",
      },
      {
        id: "s5",
        title: "Update recon detection baseline",
        critical: false,
        standard: "IEC62443",
        description:
          "Submit event as true positive in SentinelGuard to refine recon detection model.",
      },
    ],
  },
  {
    id: "RB-004",
    attackType: "DoS",
    severity: "high",
    title: "DoS / Flood Mitigation Runbook",
    description:
      "Mitigate flooding or denial-of-service attack targeting OT network components.",
    estimatedTimeMin: 30,
    standards: ["IEC62443", "Schneider", "Rockwell"],
    mitreTechniques: [
      "T0814 — Denial of Service",
      "T0816 — Device Restart/Shutdown",
    ],
    steps: [
      {
        id: "s1",
        title: "Activate emergency rate limiting",
        critical: true,
        standard: "IEC62443",
        description:
          "Enable rate limiting (max 100 pkt/s per IP) on OT network switch.",
        command:
          "# Cisco/Hirschmann switch:\nstorm-control broadcast level 10\nstorm-control multicast level 10",
        reference: "IEC 62443-3-3 SR 7.1",
      },
      {
        id: "s2",
        title: "Verify PLC availability (I/O scan)",
        critical: true,
        standard: "Rockwell",
        description:
          "Verify affected PLCs are responding. If not, activate fail-safe mode.",
        command: "# Allen-Bradley RSLinx → Verify I/O tree status",
        reference: "Rockwell Automation PN1354",
      },
      {
        id: "s3",
        title: "Switch to local PLC control mode",
        critical: false,
        standard: "Schneider",
        description:
          "If HMI is unresponsive, switch PLCs to local control to maintain process continuity.",
        reference: "Schneider Electric CPS-4.0",
      },
      {
        id: "s4",
        title: "Block flood source at network perimeter",
        critical: true,
        standard: "IEC62443",
        description: "Apply ACL at IT/OT firewall to block flood source.",
        reference: "IEC 62443-3-2 §6.4",
      },
      {
        id: "s5",
        title: "Document process impact",
        critical: false,
        standard: "IEC62443",
        description:
          "Record any process deviations during the attack in the incident report.",
      },
      {
        id: "s6",
        title: "Post-incident: review network segmentation",
        critical: false,
        standard: "IEC62443",
        description:
          "Review if Purdue model segmentation adequately isolated the flood. Adjust if needed.",
        reference: "IEC 62443-3-2 §6.2",
      },
    ],
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────
const SEV_COLOR: Record<
  Severity,
  { bg: string; border: string; text: string }
> = {
  critical: { bg: "rgba(239,68,68,0.1)", border: "#ef4444", text: "#fca5a5" },
  high: { bg: "rgba(249,115,22,0.1)", border: "#f97316", text: "#fdba74" },
  medium: { bg: "rgba(245,158,11,0.1)", border: "#f59e0b", text: "#fcd34d" },
  low: { bg: "rgba(59,130,246,0.1)", border: "#3b82f6", text: "#93c5fd" },
};

const STD_COLOR: Record<Standard, string> = {
  IEC62443: "#3b82f6",
  NIST: "#10b981",
  Siemens: "#f59e0b",
  Schneider: "#8b5cf6",
  Rockwell: "#ef4444",
};

function StepRow({
  step,
  checked,
  onToggle,
}: {
  step: RunbookStep;
  checked: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      style={{
        borderRadius: 10,
        marginBottom: 6,
        overflow: "hidden",
        border: `1px solid ${checked ? "rgba(16,185,129,0.3)" : step.critical ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.06)"}`,
        background: checked
          ? "rgba(16,185,129,0.05)"
          : "rgba(255,255,255,0.02)",
        transition: "all 0.2s",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 10,
          padding: "10px 14px",
          cursor: "pointer",
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Checkbox */}
        <div
          onClick={e => {
            e.stopPropagation();
            onToggle();
          }}
          style={{
            width: 18,
            height: 18,
            borderRadius: 4,
            flexShrink: 0,
            marginTop: 1,
            border: `2px solid ${checked ? "#10b981" : "rgba(255,255,255,0.2)"}`,
            background: checked ? "#10b981" : "transparent",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            transition: "all 0.2s",
          }}
        >
          {checked && (
            <span style={{ color: "#fff", fontSize: 11, fontWeight: 700 }}>
              ✓
            </span>
          )}
        </div>
        {/* Content */}
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: checked ? "rgba(255,255,255,0.5)" : "#fff",
                textDecoration: checked ? "line-through" : "none",
              }}
            >
              {step.title}
            </span>
            {step.critical && !checked && (
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  color: "#ef4444",
                  background: "rgba(239,68,68,0.15)",
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                CRITICAL
              </span>
            )}
            {step.standard && (
              <span
                style={{
                  fontSize: 9,
                  padding: "1px 6px",
                  borderRadius: 4,
                  background: STD_COLOR[step.standard] + "22",
                  color: STD_COLOR[step.standard],
                }}
              >
                {step.standard}
              </span>
            )}
          </div>
        </div>
        <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>
          {expanded ? "▲" : "▼"}
        </span>
      </div>

      {expanded && (
        <div
          style={{
            padding: "0 14px 12px 42px",
            borderTop: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.65)",
              lineHeight: 1.7,
              margin: "8px 0 0",
            }}
          >
            {step.description}
          </p>
          {step.command && (
            <pre
              style={{
                marginTop: 8,
                padding: "10px 12px",
                borderRadius: 8,
                background: "rgba(0,0,0,0.4)",
                border: "1px solid rgba(16,185,129,0.2)",
                fontSize: 11,
                color: "#10b981",
                lineHeight: 1.6,
                overflowX: "auto",
                whiteSpace: "pre-wrap",
              }}
            >
              {step.command}
            </pre>
          )}
          {step.reference && (
            <div style={{ marginTop: 6, fontSize: 10, color: "#3b82f6" }}>
              📖 {step.reference}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function RunbookViewer({
  attackTypeFilter,
}: {
  attackTypeFilter?: string;
}) {
  const [selected, setSelected] = useState<string>(RUNBOOKS[0].id);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");

  const filtered = RUNBOOKS.filter(
    rb =>
      (!attackTypeFilter ||
        rb.attackType.toLowerCase().includes(attackTypeFilter.toLowerCase())) &&
      (!search ||
        rb.title.toLowerCase().includes(search.toLowerCase()) ||
        rb.attackType.toLowerCase().includes(search.toLowerCase()))
  );

  const runbook = filtered.find(rb => rb.id === selected) ?? filtered[0];
  if (!runbook)
    return (
      <div
        style={{
          color: "rgba(255,255,255,0.4)",
          padding: 24,
          textAlign: "center",
        }}
      >
        No runbooks found
      </div>
    );

  const sev = SEV_COLOR[runbook.severity];
  const completedCount = runbook.steps.filter(
    s => checked[`${runbook.id}-${s.id}`]
  ).length;
  const progress = Math.round((completedCount / runbook.steps.length) * 100);
  const criticalPending = runbook.steps.filter(
    s => s.critical && !checked[`${runbook.id}-${s.id}`]
  ).length;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "260px 1fr",
        gap: 16,
        fontFamily: "'Inter', sans-serif",
        color: "#e2e8f0",
      }}
    >
      {/* Runbook list */}
      <div>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="🔍 Search runbooks..."
          style={{
            width: "100%",
            padding: "8px 10px",
            borderRadius: 8,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#fff",
            fontSize: 12,
            marginBottom: 10,
            boxSizing: "border-box",
          }}
        />
        {filtered.map(rb => {
          const done = rb.steps.filter(s => checked[`${rb.id}-${s.id}`]).length;
          const c = SEV_COLOR[rb.severity];
          return (
            <div
              key={rb.id}
              onClick={() => setSelected(rb.id)}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                marginBottom: 6,
                cursor: "pointer",
                background:
                  selected === rb.id ? c.bg : "rgba(255,255,255,0.02)",
                border: `1px solid ${selected === rb.id ? c.border : "rgba(255,255,255,0.06)"}`,
                transition: "all 0.2s",
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: selected === rb.id ? c.text : "#fff",
                }}
              >
                {rb.attackType}
              </div>
              <div
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.4)",
                  marginTop: 2,
                }}
              >
                {rb.steps.length} steps · {rb.estimatedTimeMin} min
              </div>
              {done > 0 && (
                <div style={{ fontSize: 9, color: "#10b981", marginTop: 2 }}>
                  ✓ {done}/{rb.steps.length} complete
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Runbook detail */}
      <div>
        {/* Header */}
        <div
          style={{
            padding: "14px 18px",
            borderRadius: 14,
            background: sev.bg,
            border: `1px solid ${sev.border}33`,
            marginBottom: 16,
          }}
        >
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
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: 4,
                    background: sev.border + "33",
                    color: sev.text,
                  }}
                >
                  {runbook.severity.toUpperCase()}
                </span>
                {runbook.standards.map(s => (
                  <span
                    key={s}
                    style={{
                      fontSize: 10,
                      padding: "2px 6px",
                      borderRadius: 4,
                      background: STD_COLOR[s] + "22",
                      color: STD_COLOR[s],
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 16,
                  fontWeight: 800,
                  color: "#fff",
                }}
              >
                {runbook.title}
              </h2>
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: 12,
                  color: "rgba(255,255,255,0.55)",
                }}
              >
                {runbook.description}
              </p>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 16 }}>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: progress === 100 ? "#10b981" : sev.text,
                }}
              >
                {progress}%
              </div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>
                {completedCount}/{runbook.steps.length} done
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div
            style={{
              marginTop: 10,
              height: 4,
              borderRadius: 2,
              background: "rgba(255,255,255,0.1)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${progress}%`,
                background: progress === 100 ? "#10b981" : sev.border,
                borderRadius: 2,
                transition: "width 0.4s ease",
              }}
            />
          </div>

          {criticalPending > 0 && (
            <div style={{ marginTop: 8, fontSize: 11, color: "#fca5a5" }}>
              ⚠️ {criticalPending} critical step{criticalPending > 1 ? "s" : ""}{" "}
              pending
            </div>
          )}

          {/* MITRE */}
          <div
            style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}
          >
            {runbook.mitreTechniques.map(t => (
              <span
                key={t}
                style={{
                  fontSize: 9,
                  padding: "2px 7px",
                  borderRadius: 4,
                  background: "rgba(255,255,255,0.07)",
                  color: "rgba(255,255,255,0.5)",
                  fontFamily: "monospace",
                }}
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Steps */}
        <div>
          {runbook.steps.map(step => (
            <StepRow
              key={step.id}
              step={step}
              checked={!!checked[`${runbook.id}-${step.id}`]}
              onToggle={() =>
                setChecked(prev => ({
                  ...prev,
                  [`${runbook.id}-${step.id}`]:
                    !prev[`${runbook.id}-${step.id}`],
                }))
              }
            />
          ))}
        </div>

        {/* Complete button */}
        {progress === 100 && (
          <div
            style={{
              marginTop: 12,
              padding: "12px 16px",
              borderRadius: 12,
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.3)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 700, color: "#10b981" }}>
              ✅ Runbook Complete
            </div>
            <div
              style={{
                fontSize: 12,
                color: "rgba(255,255,255,0.5)",
                marginTop: 4,
              }}
            >
              All {runbook.steps.length} steps completed. Remember to close the
              incident ticket.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
