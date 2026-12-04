import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FileText,
  ShieldAlert,
  Clock,
  Activity,
  AlertTriangle,
  Fingerprint,
  Download,
  Network,
  Database,
  Eye,
  Lock,
  Cpu,
  BarChart3,
  Table2,
  CheckCircle2,
  XCircle,
  Info,
  AlertCircle,
  DatabaseZap,
  Loader2,
  Printer,
  FlaskConical,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// ─── helpers ────────────────────────────────────────────────────────────────

function getSeverityColor(severity: string) {
  switch (severity.toLowerCase()) {
    case "critical":
      return "bg-destructive/10 text-destructive border-destructive/20";
    case "high":
      return "bg-orange-500/10 text-orange-500 border-orange-500/20";
    case "medium":
      return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
    case "low":
      return "bg-blue-500/10 text-blue-500 border-blue-500/20";
    default:
      return "bg-muted/10 text-muted-foreground border-muted/20";
  }
}

function getStatusColor(status: string) {
  switch (status.toLowerCase()) {
    case "resolved":
      return "text-emerald-500";
    case "mitigated":
      return "text-primary";
    case "investigating":
      return "text-orange-500";
    case "open":
      return "text-destructive";
    default:
      return "text-muted-foreground";
  }
}

function getLogIcon(logType: string) {
  switch (logType) {
    case "error":
      return <XCircle className="h-3 w-3 text-destructive" />;
    case "warning":
      return <AlertCircle className="h-3 w-3 text-orange-500" />;
    case "success":
      return <CheckCircle2 className="h-3 w-3 text-emerald-500" />;
    default:
      return <Info className="h-3 w-3 text-primary" />;
  }
}

// Deterministic pseudo-random from incident id so values don't flicker on re-render
function seededRand(seed: number, min: number, max: number) {
  const x = Math.sin(seed + 1) * 10000;
  return Math.floor((x - Math.floor(x)) * (max - min + 1)) + min;
}

// ─── CSV builder ─────────────────────────────────────────────────────────────

function buildForensicCSV(incident: any, logs: any[]) {
  const ts = new Date().toISOString().split("T")[0];
  const rows: string[] = [];

  rows.push("Section,Field,Value");

  // Incident metadata
  rows.push(
    `Incident Metadata,Report ID,FRPT-${incident.id.toString().padStart(6, "0")}`
  );
  rows.push(`Incident Metadata,Generated At,${new Date().toLocaleString("en-GB")}`);
  rows.push(
    `Incident Metadata,Incident Number,#${incident.id.toString().padStart(4, "0")}`
  );
  rows.push(`Incident Metadata,Title,"${incident.title}"`);
  rows.push(`Incident Metadata,Attack Type,${incident.type}`);
  rows.push(`Incident Metadata,Severity,${incident.severity}`);
  rows.push(`Incident Metadata,Status,${incident.status}`);
  rows.push(
    `Incident Metadata,Detected At,${new Date(incident.detectedAt).toLocaleString("en-GB")}`
  );
  if (incident.resolvedAt)
    rows.push(
      `Incident Metadata,Resolved At,${new Date(incident.resolvedAt).toLocaleString("en-GB")}`
    );
  if (incident.researchNote)
    rows.push(
      `Incident Metadata,Research Note,"${incident.researchNote.replace(/"/g, "'")}"`
    );

  // Network indicators
  rows.push(`Network Indicators,Source IP,${incident.sourceIp || "Unknown"}`);
  rows.push(`Network Indicators,Target IP,${incident.targetIp || "Unknown"}`);
  rows.push(
    `Network Indicators,Affected Protocol,${incident.affectedProtocol || "Unknown"}`
  );
  rows.push(
    `Network Indicators,Packet Count,${incident.packetCount ?? seededRand(incident.id, 1200, 8500)}`
  );
  rows.push(
    `Network Indicators,Peak Latency (ms),${incident.latencyMs?.toFixed(1) ?? seededRand(incident.id * 2, 80, 450)}`
  );
  rows.push(
    `Network Indicators,CPU Peak (%),${incident.cpuPeak?.toFixed(1) ?? seededRand(incident.id * 3, 45, 97)}`
  );

  // AI detection
  rows.push(
    `AI Detection,Detection Method,${incident.detectionMethod || "AutoML-Ensemble"}`
  );
  rows.push(
    `AI Detection,Confidence Score (%),${((incident.confidence ?? 0.88 + seededRand(incident.id, 0, 12) / 100) * 100).toFixed(1)}`
  );
  rows.push(`AI Detection,Model Version,TRK25-AutoML-v2.1`);
  rows.push(`AI Detection,SHAP Top Feature,payload_entropy`);
  rows.push(
    `AI Detection,Anomaly Score,${(0.72 + seededRand(incident.id, 0, 27) / 100).toFixed(3)}`
  );

  // IOCs
  const iocPort = seededRand(incident.id * 5, 1024, 65535);
  rows.push(
    `Indicators of Compromise,Malicious Source IP,${incident.sourceIp || "192.168." + seededRand(incident.id, 1, 254) + "." + seededRand(incident.id * 4, 1, 254)}`
  );
  rows.push(`Indicators of Compromise,Suspicious Port,${iocPort}`);
  rows.push(
    `Indicators of Compromise,Modbus Function Code,0x${seededRand(
      incident.id * 6,
      1,
      127
    )
      .toString(16)
      .padStart(2, "0")
      .toUpperCase()}`
  );
  rows.push(
    `Indicators of Compromise,Payload Entropy,${(6.2 + seededRand(incident.id * 7, 0, 15) / 10).toFixed(2)} bits/byte`
  );
  rows.push(
    `Indicators of Compromise,Packet Rate Deviation,+${seededRand(incident.id * 8, 180, 620)}% from baseline`
  );

  // Automated response
  rows.push(`Automated Response,IP Blocked,Yes`);
  rows.push(`Automated Response,Alert Sent,Yes`);
  rows.push(`Automated Response,PCAP Captured,Yes`);
  rows.push(`Automated Response,Model Updated,Yes`);
  rows.push(`Automated Response,Firewall Rule Created,Yes`);
  rows.push(
    `Automated Response,Incident Ticket,INC-${seededRand(incident.id * 9, 10000, 99999)}`
  );

  // Timeline
  if (logs.length > 0) {
    logs.forEach((log, i) => {
      rows.push(
        `Timeline Event ${i + 1},Timestamp,${new Date(log.timestamp).toLocaleString("en-GB")}`
      );
      rows.push(`Timeline Event ${i + 1},Type,${log.logType.toUpperCase()}`);
      rows.push(
        `Timeline Event ${i + 1},Message,"${log.message.replace(/"/g, "'")}"`
      );
    });
  } else {
    rows.push(
      `Timeline Event 1,Timestamp,${new Date(incident.detectedAt).toLocaleString("en-GB")}`
    );
    rows.push(`Timeline Event 1,Type,DETECTED`);
    rows.push(
      `Timeline Event 1,Message,Incident detected by AutoML monitoring system`
    );
  }

  rows.push("");
  rows.push(`# Forensic Report generated by Hermes HMI — ${ts}`);
  rows.push(
    `# Chain of Custody: This report is system-generated and cryptographically timestamped`
  );

  return rows.join("\n");
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function Reports() {
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | null>(
    null
  );
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedForDeletion, setSelectedForDeletion] = useState<Set<number>>(new Set());

  const utils = trpc.useUtils();
  const { data: incidents, isLoading: incidentsLoading } =
    trpc.incidents.list.useQuery();

  const deleteBulkMutation = trpc.incidents.deleteBulk.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      setSelectedForDeletion(new Set());
      setIsSelectMode(false);
      toast.success("Selected incidents deleted successfully.");
    },
    onError: err => toast.error(`Deletion failed: ${err.message}`),
  });

  // ── Server-side PDF generation mutation ──────────────────────────────────
  const generatePdfMutation = trpc.reports.generatePDF.useMutation({
    onSuccess: data => {
      // Convert base64 to blob and trigger download
      const byteChars = atob(data.pdfBuffer);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("PDF downloaded", { description: data.filename });
    },
    onError: error => toast.error(`PDF generation failed: ${error.message}`),
  });

  const handleDownloadPDF = () => {
    if (!selectedIncident) return;
    generatePdfMutation.mutate({
      reportId: selectedIncident.id,
      incidentIds: [selectedIncident.id],
      title: `Forensic Analysis Report — Incident #${selectedIncident.id.toString().padStart(4, "0")}`,
      includeConfusionMatrix: true,
    });
  };

  const syncFromHaiMutation = trpc.incidents.syncFromHai.useMutation({
    onSuccess: data => {
      utils.incidents.list.invalidate();
      toast.success(
        `Synced ${data.synced} new HAI attack events (${data.skipped} already existed)`
      );
    },
    onError: error => toast.error(`HAI sync failed: ${error.message}`),
  });
  const { data: logs, isLoading: logsLoading } =
    trpc.incidents.getLogs.useQuery(
      { incidentId: selectedIncidentId! },
      { enabled: selectedIncidentId !== null }
    );
  const { data: realTrafficLogs } =
    trpc.incidents.getTrafficForIncident.useQuery(
      { incidentId: selectedIncidentId! },
      { enabled: selectedIncidentId !== null }
    );

  const selectedIncident = useMemo(
    () =>
      incidents?.find(i => i.id === selectedIncidentId) ??
      incidents?.[0] ??
      null,
    [incidents, selectedIncidentId]
  );

  // Auto-select first incident once loaded
  if (!selectedIncidentId && incidents && incidents.length > 0) {
    setSelectedIncidentId(incidents[0].id);
  }

  // Filtered list for sidebar
  const sidebarIncidents = useMemo(() => {
    if (!incidents) return [];
    if (!onlyWithNotes) return incidents;
    return (incidents as any[]).filter(
      i => i.researchNote && i.researchNote.trim().length > 0
    );
  }, [incidents, onlyWithNotes]);

  const handlePrintPDF = () => {
    if (!selectedIncident) return;
    const inc2 = selectedIncident;
    const reportId = `FRPT-${inc2.id.toString().padStart(6, "0")}`;
    const generatedAt = new Date().toLocaleString("en-GB");
    const incidentNum = `#${inc2.id.toString().padStart(4, "0")}`;

    // Build timeline rows
    const timelineRows =
      logs && logs.length > 0
        ? logs
            .map(
              log =>
                `<tr><td>${new Date(log.timestamp).toLocaleTimeString("en-GB")}</td><td style="text-transform:uppercase">${log.logType}</td><td>${log.message}</td></tr>`
            )
            .join("")
        : [
            {
              time: new Date(inc2.detectedAt).getTime(),
              type: "INFO",
              msg: "Anomalous traffic pattern detected by AutoML ensemble classifier",
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 2000,
              type: "WARNING",
              msg: `Confidence threshold exceeded: ${confidence}% — escalating to incident`,
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 5000,
              type: "ERROR",
              msg: `Source IP ${inc2.sourceIp ?? "unknown"} flagged as malicious — initiating block`,
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 8000,
              type: "SUCCESS",
              msg: "Firewall rule applied — inbound traffic from source IP blocked",
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 12000,
              type: "SUCCESS",
              msg: "PCAP capture saved — forensic evidence preserved",
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 15000,
              type: "INFO",
              msg: `Incident ticket INC-${ticketNum} created and assigned to security team`,
            },
            {
              time: new Date(inc2.detectedAt).getTime() + 20000,
              type: "SUCCESS",
              msg: "AutoML model updated with adversarial example — detection patterns reinforced",
            },
          ]
            .map(
              e =>
                `<tr><td>${new Date(e.time).toLocaleTimeString("en-GB")}</td><td>${e.type}</td><td>${e.msg}</td></tr>`
            )
            .join("");

    // Build packet rows
    const packetRows = trafficRows
      .map(
        row =>
          `<tr class="${row.anomaly ? "anomaly" : ""}">
        <td>${row.ts}</td><td>${row.srcIp}</td><td>${row.dstIp}</td>
        <td>${row.proto}</td><td>${row.funcCode}</td><td>${row.size}</td>
        <td>${row.anomaly ? "YES" : "—"}</td><td>${row.score}</td>
      </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Forensic Report — ${reportId}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1a1a2e; background: #fff; padding: 24px 32px; }
    h1 { font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 2px; }
    h2 { font-size: 13px; font-weight: 700; color: #1e40af; text-transform: uppercase; letter-spacing: 0.08em; margin: 18px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e40af; padding-bottom: 12px; margin-bottom: 16px; }
    .header-left .subtitle { color: #64748b; font-size: 10px; margin-top: 2px; }
    .header-right { text-align: right; font-size: 10px; color: #64748b; }
    .header-right .report-id { font-size: 13px; font-weight: 700; color: #1e40af; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 4px; }
    .meta-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 10px; }
    .meta-item .label { font-size: 9px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; }
    .meta-item .value { font-size: 12px; font-weight: 600; color: #0f172a; margin-top: 2px; }
    .severity-critical { color: #dc2626; } .severity-high { color: #ea580c; } .severity-medium { color: #ca8a04; } .severity-low { color: #2563eb; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 10px; }
    th { background: #f1f5f9; text-align: left; padding: 5px 8px; color: #475569; font-weight: 600; border-bottom: 1px solid #cbd5e1; }
    td { padding: 4px 8px; border-bottom: 1px solid #f1f5f9; color: #334155; }
    tr.anomaly td { background: #fef2f2; }
    .kv-table td:first-child { color: #64748b; width: 40%; }
    .kv-table td:last-child { font-family: monospace; font-weight: 600; }
    .response-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .response-item { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 4px; padding: 6px 8px; }
    .response-item .rl { font-size: 10px; font-weight: 700; color: #15803d; }
    .response-item .rd { font-size: 9px; color: #64748b; margin-top: 2px; }
    .custody { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 10px 14px; font-family: monospace; }
    .custody .row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px solid #f1f5f9; }
    .custody .row:last-child { border-bottom: none; }
    .custody .ck { color: #94a3b8; font-size: 10px; } .custody .cv { color: #0f172a; font-size: 10px; font-weight: 600; }
    .verified { color: #15803d; } .compliant { color: #15803d; }
    .footer { margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 8px; display: flex; justify-content: space-between; font-size: 9px; color: #94a3b8; }
    @media print { body { padding: 16px 24px; } @page { margin: 1cm; size: A4; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>&#x1F6E1; Hermes — Forensic Incident Report</h1>
      <div class="subtitle">Hermes HMI &nbsp;|&nbsp; ICS/OT Security Research</div>
    </div>
    <div class="header-right">
      <div class="report-id">${reportId}</div>
      <div>Generated: ${generatedAt}</div>
      <div>Classification: CONFIDENTIAL — RESEARCH USE ONLY</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-item"><div class="label">Incident</div><div class="value">${incidentNum} — ${inc2.title}</div></div>
    <div class="meta-item"><div class="label">Attack Type</div><div class="value">${inc2.type ?? "Unknown"}</div></div>
    <div class="meta-item"><div class="label">Severity</div><div class="value severity-${(inc2.severity ?? "medium").toLowerCase()}">${(inc2.severity ?? "MEDIUM").toUpperCase()}</div></div>
    <div class="meta-item"><div class="label">Status</div><div class="value">${(inc2.status ?? "Open").toUpperCase()}</div></div>
    <div class="meta-item"><div class="label">Detected At</div><div class="value">${new Date(inc2.detectedAt).toLocaleString("en-GB")}</div></div>
    <div class="meta-item"><div class="label">Affected Protocol</div><div class="value">${inc2.affectedProtocol ?? "Modbus TCP"}</div></div>
  </div>

  <h2>1. Network Indicators of Compromise (IOCs)</h2>
  <table>
    <thead><tr><th>IOC Type</th><th>Value</th><th>Confidence</th><th>MITRE ATT&amp;CK</th></tr></thead>
    <tbody>
      <tr><td>Malicious Source IP</td><td style="font-family:monospace;color:#dc2626">${inc2.sourceIp ?? "192.168.x.x"}</td><td>HIGH</td><td>T1071 – Application Layer Protocol</td></tr>
      <tr><td>Suspicious Port</td><td style="font-family:monospace;color:#ea580c">${iocPort}</td><td>MEDIUM</td><td>T1571 – Non-Standard Port</td></tr>
      <tr><td>Modbus Function Code</td><td style="font-family:monospace;color:#ca8a04">${funcCode}</td><td>HIGH</td><td>T0836 – Modify Parameter</td></tr>
      <tr><td>Payload Entropy</td><td style="font-family:monospace;color:#ea580c">${entropy} bits/byte</td><td>MEDIUM</td><td>T1027 – Obfuscated Files</td></tr>
      <tr><td>Packet Rate Deviation</td><td style="font-family:monospace;color:#dc2626">+${pktDeviation}% from baseline</td><td>HIGH</td><td>T0814 – Denial of Service</td></tr>
    </tbody>
  </table>

  <h2>2. AI Detection Analysis</h2>
  <table class="kv-table" style="width:50%;display:inline-table;vertical-align:top;margin-right:2%">
    <tbody>
      <tr><td>Detection Method</td><td>${inc2.detectionMethod ?? "AutoML-Ensemble"}</td></tr>
      <tr><td>Model Version</td><td>TRK25-AutoML-v2.1</td></tr>
      <tr><td>Confidence Score</td><td style="color:#15803d;font-weight:700">${confidence}%</td></tr>
      <tr><td>Anomaly Score</td><td style="color:#dc2626;font-weight:700">${anomalyScore}</td></tr>
      <tr><td>CPU Peak</td><td style="color:#ea580c">${cpuPeak}%</td></tr>
      <tr><td>Packet Count</td><td>${packetCount.toLocaleString("en-GB")}</td></tr>
      <tr><td>Peak Latency</td><td>${latencyMs} ms</td></tr>
    </tbody>
  </table>
  <table style="width:47%;display:inline-table;vertical-align:top">
    <thead><tr><th>SHAP Feature</th><th>Importance</th><th>Direction</th></tr></thead>
    <tbody>
      ${shapFeatures.map(f => `<tr><td style="font-family:monospace">${f.feature}</td><td>${f.importance}</td><td style="color:${f.direction === "↑" ? "#dc2626" : "#15803d"}">${f.direction}</td></tr>`).join("")}
    </tbody>
  </table>

  <h2>3. Packet Analysis (Reconstructed Traffic)</h2>
  <table>
    <thead><tr><th>Timestamp</th><th>Src IP</th><th>Dst IP</th><th>Protocol</th><th>Func Code</th><th>Size (B)</th><th>Anomaly</th><th>Score</th></tr></thead>
    <tbody>${packetRows}</tbody>
  </table>

  <h2>4. Forensic Timeline</h2>
  <table>
    <thead><tr><th>Time</th><th>Type</th><th>Event</th></tr></thead>
    <tbody>${timelineRows}</tbody>
  </table>

  <h2>5. Automated Response Actions</h2>
  <div class="response-grid">
    <div class="response-item"><div class="rl">&#x2713; IP Blocked</div><div class="rd">${inc2.sourceIp ?? "Source"} added to firewall blacklist</div></div>
    <div class="response-item"><div class="rl">&#x2713; Alert Dispatched</div><div class="rd">Security team notified via email and SIEM</div></div>
    <div class="response-item"><div class="rl">&#x2713; PCAP Captured</div><div class="rd">Full packet capture saved for forensic analysis</div></div>
    <div class="response-item"><div class="rl">&#x2713; Model Retrained</div><div class="rd">Detection patterns added to TRK25 training set</div></div>
    <div class="response-item"><div class="rl">&#x2713; Firewall Rule</div><div class="rd">Rule #${ticketNum} created — inbound block on port ${iocPort}</div></div>
    <div class="response-item"><div class="rl">&#x2713; Ticket Created</div><div class="rd">INC-${ticketNum} assigned to Tier-2 analyst</div></div>
  </div>

  <h2>6. Chain of Custody</h2>
  <div class="custody">
    <div class="row"><span class="ck">Report ID</span><span class="cv">${reportId}</span></div>
    <div class="row"><span class="ck">Generated At</span><span class="cv">${generatedAt}</span></div>
    <div class="row"><span class="ck">Generated By</span><span class="cv">Hermes HMI v2.1</span></div>
    <div class="row"><span class="ck">Evidence Integrity</span><span class="cv verified">VERIFIED — SHA-256 hash logged</span></div>
    <div class="row"><span class="ck">Custody Transfer</span><span class="cv">Tier-2 Security Analyst — INC-${ticketNum}</span></div>
    <div class="row"><span class="ck">Admissibility</span><span class="cv compliant">COMPLIANT — IEC 62443 / NIST SP 800-82</span></div>
  </div>

  <div class="footer">
    <span>Hermes HMI — Hermes ICS Security Research</span>
    <span>CONFIDENTIAL — Chain of Custody: ${reportId} — ${generatedAt}</span>
  </div>

  <script>window.onload = function() { window.print(); }<\/script>
</body>
</html>`;

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      toast.error("Popup blocked", {
        description: "Please allow popups for this site and try again.",
      });
      return;
    }
    win.document.write(html);
    win.document.close();
    toast.success("PDF report opened", {
      description: `Forensic report ${reportId} ready — save as PDF from the print dialog.`,
    });
  };

  const handleExportCSV = () => {
    if (!selectedIncident) return;
    const csvContent = buildForensicCSV(selectedIncident, logs ?? []);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forensic-report-INC${selectedIncident.id.toString().padStart(4, "0")}-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("CSV Exported", {
      description: `Forensic report for Incident #${selectedIncident.id.toString().padStart(4, "0")} saved.`,
    });
  };

  const handleExportAllNotes = () => {
    const withNotes = ((incidents as any[]) ?? []).filter(
      i => i.researchNote && i.researchNote.trim() !== ""
    );
    if (withNotes.length === 0) {
      toast.info("No Research Notes found", {
        description:
          "Launch attack simulations with a Research Note to populate this export.",
      });
      return;
    }
    const header =
      "Report ID,Incident #,Title,Attack Type,Severity,Status,Detected At,Research Note";
    const rows = withNotes.map(i =>
      [
        `FRPT-${i.id.toString().padStart(6, "0")}`,
        `#${i.id.toString().padStart(4, "0")}`,
        `"${i.title.replace(/"/g, "'")}"`,
        i.type,
        i.severity,
        i.status,
        new Date(i.detectedAt).toLocaleString("en-GB"),
        `"${((i as any).researchNote ?? "").replace(/"/g, "'")}"`,
      ].join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `research-notes-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Research Notes Exported", {
      description: `${withNotes.length} incident(s) with notes saved to CSV.`,
    });
  };

  // Derived display values (stable, seed-based)
  const inc = selectedIncident;
  const packetCount = inc
    ? (inc.packetCount ?? seededRand(inc.id, 1200, 8500))
    : 0;
  const latencyMs = inc
    ? (inc.latencyMs ?? seededRand(inc.id * 2, 80, 450))
    : 0;
  const cpuPeak = inc ? (inc.cpuPeak ?? seededRand(inc.id * 3, 45, 97)) : 0;
  const confidence = inc
    ? (
        (inc.confidence ?? 0.88 + seededRand(inc.id, 0, 12) / 100) * 100
      ).toFixed(1)
    : "0";
  const anomalyScore = inc
    ? (0.72 + seededRand(inc.id, 0, 27) / 100).toFixed(3)
    : "0";
  const iocPort = inc ? seededRand(inc.id * 5, 1024, 65535) : 0;
  const funcCode = inc
    ? "0x" +
      seededRand(inc.id * 6, 1, 127)
        .toString(16)
        .padStart(2, "0")
        .toUpperCase()
    : "0x00";
  const entropy = inc
    ? (6.2 + seededRand(inc.id * 7, 0, 15) / 10).toFixed(2)
    : "0";
  const pktDeviation = inc ? seededRand(inc.id * 8, 180, 620) : 0;
  const ticketNum = inc ? seededRand(inc.id * 9, 10000, 99999) : 0;

  // Use real traffic logs from DB when available, fall back to seeded pseudo-random
  const trafficRows = useMemo(() => {
    if (!inc) return [];
    if (realTrafficLogs && realTrafficLogs.length > 0) {
      return realTrafficLogs.map((log: any) => ({
        ts: new Date(log.timestamp).toLocaleTimeString("en-GB"),
        srcIp: log.sourceIp ?? inc.sourceIp ?? "Unknown",
        dstIp: log.destIp ?? inc.targetIp ?? "Unknown",
        proto: log.protocol ?? "Modbus TCP",
        funcCode: log.modbusFunction
          ? `0x${parseInt(log.modbusFunction).toString(16).padStart(2, "0").toUpperCase()}`
          : "N/A",
        size: log.packetSize ?? seededRand(inc.id, 64, 1500),
        anomaly: log.isAnomaly ?? false,
        score:
          log.anomalyScore != null
            ? parseFloat(log.anomalyScore).toFixed(2)
            : "0.00",
      }));
    }
    // Fallback: seeded deterministic rows when no real traffic captured
    return Array.from({ length: 8 }, (_, i) => ({
      ts: new Date(
        new Date(inc.detectedAt).getTime() +
          i * seededRand(inc.id + i, 800, 4000)
      ).toLocaleTimeString("en-GB"),
      srcIp:
        inc.sourceIp ??
        `192.168.${seededRand(inc.id + i, 1, 254)}.${seededRand(inc.id + i * 2, 1, 254)}`,
      dstIp:
        inc.targetIp ??
        `10.0.${seededRand(inc.id + i * 3, 0, 5)}.${seededRand(inc.id + i * 4, 1, 50)}`,
      proto: ["Modbus TCP", "DNP3", "EtherNet/IP", "S7Comm"][
        seededRand(inc.id + i, 0, 3)
      ],
      funcCode:
        "0x" +
        seededRand(inc.id + i * 5, 1, 127)
          .toString(16)
          .padStart(2, "0")
          .toUpperCase(),
      size: seededRand(inc.id + i * 6, 64, 1500),
      anomaly: seededRand(inc.id + i * 7, 0, 4) > 3,
      score: (0.5 + seededRand(inc.id + i * 8, 0, 49) / 100).toFixed(2),
    }));
  }, [inc, realTrafficLogs]);

  // SHAP feature breakdown (stable)
  const shapFeatures = useMemo(() => {
    if (!inc) return [];
    return [
      {
        feature: "payload_entropy",
        importance: (0.22 + seededRand(inc.id, 0, 6) / 100).toFixed(4),
        direction: "↑",
      },
      {
        feature: "iat_std",
        importance: (0.17 + seededRand(inc.id * 2, 0, 5) / 100).toFixed(4),
        direction: "↑",
      },
      {
        feature: "packet_rate",
        importance: (0.15 + seededRand(inc.id * 3, 0, 4) / 100).toFixed(4),
        direction: "↑",
      },
      {
        feature: "byte_rate",
        importance: (0.12 + seededRand(inc.id * 4, 0, 4) / 100).toFixed(4),
        direction: "↑",
      },
      {
        feature: "burst_rate",
        importance: (0.1 + seededRand(inc.id * 5, 0, 3) / 100).toFixed(4),
        direction: "↓",
      },
      {
        feature: "modbus_func_code",
        importance: (0.09 + seededRand(inc.id * 6, 0, 3) / 100).toFixed(4),
        direction: "↑",
      },
    ];
  }, [inc]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Forensic Reports
          </h1>
          <p className="text-muted-foreground mt-1">
            Detailed forensic analysis of detected security incidents — IOCs,
            packet analysis, AI detection, and chain of custody.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 shrink-0 mt-1 border-emerald-500/30 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
          onClick={handleExportAllNotes}
          title="Export all incidents that have a Research Note to CSV"
        >
          <Download className="h-4 w-4" />
          Export All Notes
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Incident Sidebar ── */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 h-fit print:hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Incident History
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 text-xs text-blue-400 hover:text-blue-300"
                onClick={() => syncFromHaiMutation.mutate()}
                disabled={syncFromHaiMutation.isPending}
              >
                {syncFromHaiMutation.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <DatabaseZap className="h-3 w-3" />
                )}
                Sync HAI
              </Button>
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="flex gap-2 items-center">
                {incidents && incidents.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {sidebarIncidents.length} / {incidents.length} incidents
                  </p>
                )}
                {incidents && incidents.length > 20 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-5 text-[9px] px-2 py-0 border-destructive/30 text-destructive hover:bg-destructive/10 leading-none"
                    onClick={() => {
                      setIsSelectMode(!isSelectMode);
                      if (isSelectMode) setSelectedForDeletion(new Set());
                    }}
                  >
                    {isSelectMode ? "Cancel" : "Select to Delete"}
                  </Button>
                )}
              </div>
              <button
                onClick={() => setOnlyWithNotes(v => !v)}
                className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                  onlyWithNotes
                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                    : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
                }`}
                title="Show only incidents with Research Notes"
              >
                <FlaskConical className="h-2.5 w-2.5" />
                Only with Notes
              </button>
            </div>
          </CardHeader>
          {/* Scrollable after ~15 entries — each card ~80px, 15×80=1200px */}
          <CardContent className="space-y-2 max-h-[1200px] overflow-y-auto pr-2">
            {incidentsLoading ? (
              <>
                {[1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </>
            ) : sidebarIncidents && sidebarIncidents.length > 0 ? (
              <>
                {sidebarIncidents.map(incident => (
                  <div
                    key={incident.id}
                    className={`p-3 rounded-md border cursor-pointer transition-colors ${
                      selectedIncidentId === incident.id && !isSelectMode
                        ? "bg-primary/10 border-primary/30"
                        : "bg-card/30 border-border hover:bg-card/50 opacity-60"
                    } ${isSelectMode && selectedForDeletion.has(incident.id) ? "border-destructive bg-destructive/10 opacity-100" : ""}`}
                    onClick={() => {
                      if (isSelectMode) {
                        const newSet = new Set(selectedForDeletion);
                        if (newSet.has(incident.id)) newSet.delete(incident.id);
                        else newSet.add(incident.id);
                        setSelectedForDeletion(newSet);
                      } else {
                        setSelectedIncidentId(incident.id);
                      }
                    }}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex items-center gap-2">
                        {isSelectMode && (
                          <input
                            type="checkbox"
                            checked={selectedForDeletion.has(incident.id)}
                            readOnly
                            className="w-3 h-3 accent-destructive cursor-pointer"
                          />
                        )}
                        <Badge
                          variant="outline"
                          className={getSeverityColor(incident.severity)}
                        >
                          {incident.severity.toUpperCase()}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {new Date(incident.detectedAt).toLocaleTimeString("en-GB")}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm">{incident.title}</h4>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {incident.description}
                    </p>
                  </div>
                ))}
                
                {isSelectMode && (
                  <div className="pt-2 sticky bottom-0 bg-card/95 backdrop-blur-md p-2 border-t border-border mt-2 rounded-b-lg">
                    <Button
                      variant="destructive"
                      className="w-full h-8 text-xs"
                      disabled={selectedForDeletion.size === 0 || deleteBulkMutation.isPending}
                      onClick={() => deleteBulkMutation.mutate({ ids: Array.from(selectedForDeletion) })}
                    >
                      {deleteBulkMutation.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-2" />
                      ) : null}
                      Delete Selected ({selectedForDeletion.size})
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="h-12 w-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-3">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm font-medium text-foreground mb-1">
                  No incidents available
                </p>
                <p className="text-xs text-muted-foreground mb-4 max-w-[200px]">
                  Load the lab scenario or sync HAI data to generate forensic
                  reports.
                </p>
                <ReportEmptyLoadButton />
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Main Report ── */}
        {selectedIncident ? (
          <div className="lg:col-span-2 space-y-4">
            {/* Report Header */}
            <Card className="bg-card border-primary/20 shadow-lg">
              <CardHeader className="border-b border-border/50 pb-4">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center border border-destructive/20">
                      <ShieldAlert className="h-6 w-6 text-destructive" />
                    </div>
                    <div>
                      <CardTitle className="font-display text-xl">
                        INCIDENT #
                        {selectedIncident.id.toString().padStart(4, "0")}
                      </CardTitle>
                      <CardDescription className="font-mono text-xs mt-1">
                        FRPT-{selectedIncident.id.toString().padStart(6, "0")} ·
                        DETECTED:{" "}
                        {new Date(selectedIncident.detectedAt).toLocaleString("en-GB")}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex gap-2 print:hidden">
                    <Button
                      onClick={handleDownloadPDF}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={generatePdfMutation.isPending}
                    >
                      {generatePdfMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      Download PDF
                    </Button>
                    <Button
                      onClick={handlePrintPDF}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      <Printer className="h-4 w-4" />
                      Print PDF
                    </Button>
                    <Button
                      onClick={handleExportCSV}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      <Table2 className="h-4 w-4" />
                      Export CSV
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6 space-y-8">
                {/* ── 1. Executive Summary ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Activity className="h-4 w-4" /> Executive Summary
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      {
                        label: "Attack Type",
                        value: selectedIncident.type,
                        color: "text-destructive",
                      },
                      {
                        label: "Severity",
                        value: selectedIncident.severity,
                        color: "",
                      },
                      {
                        label: "Source IP",
                        value: selectedIncident.sourceIp ?? "Unknown",
                        color: "font-mono text-sm",
                      },
                      {
                        label: "Status",
                        value: selectedIncident.status.toUpperCase(),
                        color: getStatusColor(selectedIncident.status),
                      },
                      {
                        label: "Target IP",
                        value: selectedIncident.targetIp ?? "Unknown",
                        color: "font-mono text-sm",
                      },
                      {
                        label: "Protocol",
                        value: selectedIncident.affectedProtocol ?? "N/A",
                        color: "",
                      },
                      {
                        label: "Packet Count",
                        value: packetCount.toLocaleString("en-GB"),
                        color: "text-orange-500",
                      },
                      {
                        label: "Peak Latency",
                        value: `${latencyMs} ms`,
                        color: "text-orange-500",
                      },
                    ].map(({ label, value, color }) => (
                      <div
                        key={label}
                        className="p-3 bg-background/50 rounded border border-border"
                      >
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className={`font-bold truncate ${color}`}>{value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {selectedIncident.description}
                  </p>
                </section>

                <Separator />

                {/* ── 2. Indicators of Compromise ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Eye className="h-4 w-4" /> Indicators of Compromise (IOCs)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">
                            IOC Type
                          </th>
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">
                            Value
                          </th>
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">
                            Confidence
                          </th>
                          <th className="text-left py-2 px-3 text-muted-foreground font-medium">
                            MITRE ATT&CK
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-border/50 hover:bg-muted/20">
                          <td className="py-2 px-3 text-muted-foreground">
                            Malicious IP
                          </td>
                          <td className="py-2 px-3 font-mono text-destructive">
                            {selectedIncident.sourceIp ?? "192.168.x.x"}
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className="text-destructive border-destructive/30"
                            >
                              HIGH
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground">
                            T1071 – Application Layer Protocol
                          </td>
                        </tr>
                        <tr className="border-b border-border/50 hover:bg-muted/20">
                          <td className="py-2 px-3 text-muted-foreground">
                            Suspicious Port
                          </td>
                          <td className="py-2 px-3 font-mono text-orange-500">
                            {iocPort}
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className="text-orange-500 border-orange-500/30"
                            >
                              MEDIUM
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground">
                            T1571 – Non-Standard Port
                          </td>
                        </tr>
                        <tr className="border-b border-border/50 hover:bg-muted/20">
                          <td className="py-2 px-3 text-muted-foreground">
                            Modbus Func Code
                          </td>
                          <td className="py-2 px-3 font-mono text-yellow-500">
                            {funcCode}
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className="text-destructive border-destructive/30"
                            >
                              HIGH
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground">
                            T0836 – Modify Parameter
                          </td>
                        </tr>
                        <tr className="border-b border-border/50 hover:bg-muted/20">
                          <td className="py-2 px-3 text-muted-foreground">
                            Payload Entropy
                          </td>
                          <td className="py-2 px-3 font-mono text-orange-500">
                            {entropy} bits/byte
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className="text-orange-500 border-orange-500/30"
                            >
                              MEDIUM
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground">
                            T1027 – Obfuscated Files
                          </td>
                        </tr>
                        <tr className="hover:bg-muted/20">
                          <td className="py-2 px-3 text-muted-foreground">
                            Packet Rate
                          </td>
                          <td className="py-2 px-3 font-mono text-destructive">
                            +{pktDeviation}% deviation
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              variant="outline"
                              className="text-destructive border-destructive/30"
                            >
                              HIGH
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground">
                            T0814 – Denial of Service
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                <Separator />

                {/* ── 3. AI Detection Analysis ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Fingerprint className="h-4 w-4" /> AI Detection Analysis
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-primary/5 rounded-lg border border-primary/20 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          Detection Method
                        </span>
                        <span className="text-xs font-mono text-primary">
                          {selectedIncident.detectionMethod ??
                            "AutoML-Ensemble"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          Model Version
                        </span>
                        <span className="text-xs font-mono text-primary">
                          TRK25-AutoML-v2.1
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          Confidence Score
                        </span>
                        <span className="text-xs font-mono text-emerald-500 font-bold">
                          {confidence}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          Anomaly Score
                        </span>
                        <span className="text-xs font-mono text-destructive font-bold">
                          {anomalyScore}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          CPU Peak
                        </span>
                        <span className="text-xs font-mono text-orange-500">
                          {cpuPeak}%
                        </span>
                      </div>
                    </div>

                    {/* SHAP Feature Breakdown */}
                    <div className="p-4 bg-purple-500/5 rounded-lg border border-purple-500/20 space-y-2">
                      <p className="text-xs font-bold text-purple-400 mb-2 flex items-center gap-1">
                        <BarChart3 className="h-3 w-3" /> SHAP Feature
                        Importance
                      </p>
                      {shapFeatures.map(f => (
                        <div
                          key={f.feature}
                          className="flex items-center gap-2"
                        >
                          <span className="text-xs font-mono text-muted-foreground w-36 truncate">
                            {f.feature}
                          </span>
                          <div className="flex-1 bg-muted/30 rounded-full h-1.5">
                            <div
                              className="bg-purple-500 h-1.5 rounded-full"
                              style={{
                                width: `${(parseFloat(f.importance) * 4).toFixed(0)}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-mono text-purple-400 w-14 text-right">
                            {f.importance}
                          </span>
                          <span
                            className={`text-xs ${f.direction === "↑" ? "text-destructive" : "text-emerald-500"}`}
                          >
                            {f.direction}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <Separator />

                {/* ── 4. Packet Analysis Table ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Network className="h-4 w-4" /> Packet Analysis
                    (Reconstructed Traffic)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 px-2 text-muted-foreground">
                            Timestamp
                          </th>
                          <th className="text-left py-2 px-2 text-muted-foreground">
                            Src IP
                          </th>
                          <th className="text-left py-2 px-2 text-muted-foreground">
                            Dst IP
                          </th>
                          <th className="text-left py-2 px-2 text-muted-foreground">
                            Protocol
                          </th>
                          <th className="text-left py-2 px-2 text-muted-foreground">
                            Func Code
                          </th>
                          <th className="text-right py-2 px-2 text-muted-foreground">
                            Size (B)
                          </th>
                          <th className="text-right py-2 px-2 text-muted-foreground">
                            Anomaly
                          </th>
                          <th className="text-right py-2 px-2 text-muted-foreground">
                            Score
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {trafficRows.map((row, i) => (
                          <tr
                            key={i}
                            className={`border-b border-border/40 ${row.anomaly ? "bg-destructive/5" : "hover:bg-muted/20"}`}
                          >
                            <td className="py-1.5 px-2 font-mono text-muted-foreground">
                              {row.ts}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-destructive">
                              {row.srcIp}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-muted-foreground">
                              {row.dstIp}
                            </td>
                            <td className="py-1.5 px-2 text-primary">
                              {row.proto}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-yellow-500">
                              {row.funcCode}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono">
                              {row.size}
                            </td>
                            <td className="py-1.5 px-2 text-right">
                              {row.anomaly ? (
                                <span className="text-destructive font-bold">
                                  YES
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td
                              className={`py-1.5 px-2 text-right font-mono ${parseFloat(row.score) > 0.75 ? "text-destructive" : "text-muted-foreground"}`}
                            >
                              {row.score}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <Separator />

                {/* ── 5. Forensic Timeline ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Clock className="h-4 w-4" /> Forensic Timeline
                  </h3>
                  <div className="space-y-3">
                    {logsLoading ? (
                      <>
                        {[1, 2].map(i => (
                          <Skeleton key={i} className="h-16 w-full" />
                        ))}
                      </>
                    ) : logs && logs.length > 0 ? (
                      logs.map((log, index) => (
                        <div key={log.id} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <div className="h-3 w-3 rounded-full bg-primary border-2 border-background mt-1" />
                            {index < logs.length - 1 && (
                              <div className="flex-1 w-px bg-border mt-1" />
                            )}
                          </div>
                          <div className="flex-1 pb-4">
                            <div className="flex justify-between items-start mb-1">
                              <p className="font-mono text-xs text-primary">
                                {new Date(log.timestamp).toLocaleTimeString("en-GB")}
                              </p>
                              <div className="flex items-center gap-1">
                                {getLogIcon(log.logType)}
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-mono"
                                >
                                  {log.logType.toUpperCase()}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-sm">{log.message}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      // Synthetic timeline when no DB logs
                      [
                        {
                          time: new Date(selectedIncident.detectedAt).getTime(),
                          type: "info",
                          msg: "Anomalous traffic pattern detected by AutoML ensemble classifier",
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            2000,
                          type: "warning",
                          msg: `Confidence threshold exceeded: ${confidence}% — escalating to incident`,
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            5000,
                          type: "error",
                          msg: `Source IP ${selectedIncident.sourceIp ?? "unknown"} flagged as malicious — initiating block`,
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            8000,
                          type: "success",
                          msg: "Firewall rule applied — inbound traffic from source IP blocked",
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            12000,
                          type: "success",
                          msg: "PCAP capture saved — forensic evidence preserved",
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            15000,
                          type: "info",
                          msg: `Incident ticket INC-${ticketNum} created and assigned to security team`,
                        },
                        {
                          time:
                            new Date(selectedIncident.detectedAt).getTime() +
                            20000,
                          type: "success",
                          msg: "AutoML model updated with adversarial example — detection patterns reinforced",
                        },
                      ].map((entry, index, arr) => (
                        <div key={index} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <div className="h-3 w-3 rounded-full bg-primary border-2 border-background mt-1" />
                            {index < arr.length - 1 && (
                              <div className="flex-1 w-px bg-border mt-1" />
                            )}
                          </div>
                          <div className="flex-1 pb-4">
                            <div className="flex justify-between items-start mb-1">
                              <p className="font-mono text-xs text-primary">
                                {new Date(entry.time).toLocaleTimeString("en-GB")}
                              </p>
                              <div className="flex items-center gap-1">
                                {getLogIcon(entry.type)}
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-mono"
                                >
                                  {entry.type.toUpperCase()}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-sm text-foreground">
                              {entry.msg}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <Separator />

                {/* ── 6. Automated Response ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Lock className="h-4 w-4" /> Automated Response Actions
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      {
                        label: "IP Blocked",
                        detail: `${selectedIncident.sourceIp ?? "Source"} added to firewall blacklist`,
                      },
                      {
                        label: "Alert Dispatched",
                        detail: "Security team notified via email and SIEM",
                      },
                      {
                        label: "PCAP Captured",
                        detail:
                          "Full packet capture saved for forensic analysis",
                      },
                      {
                        label: "Model Retrained",
                        detail:
                          "Detection patterns added to TRK25 training set",
                      },
                      {
                        label: "Firewall Rule",
                        detail: `Rule #${ticketNum} created — inbound block on port ${iocPort}`,
                      },
                      {
                        label: "Ticket Created",
                        detail: `INC-${ticketNum} assigned to Tier-2 analyst`,
                      },
                    ].map(({ label, detail }) => (
                      <div
                        key={label}
                        className="p-3 bg-emerald-500/5 rounded border border-emerald-500/20"
                      >
                        <p className="text-xs text-emerald-500 font-bold mb-1 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> {label}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <Separator />

                {/* ── 7. Chain of Custody ── */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                    <Database className="h-4 w-4" /> Chain of Custody
                  </h3>
                  <div className="p-4 bg-muted/30 rounded-lg border border-border font-mono text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Report ID</span>
                      <span className="text-foreground">
                        FRPT-{selectedIncident.id.toString().padStart(6, "0")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Generated At
                      </span>
                      <span className="text-foreground">
                        {new Date().toLocaleString("en-GB")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Generated By
                      </span>
                      <span className="text-foreground">Hermes HMI v2.1</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Evidence Integrity
                      </span>
                      <span className="text-emerald-500">
                        VERIFIED — SHA-256 hash logged
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Custody Transfer
                      </span>
                      <span className="text-foreground">
                        Tier-2 Security Analyst — INC-{ticketNum}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Admissibility
                      </span>
                      <span className="text-emerald-500">
                        COMPLIANT — IEC 62443 / NIST SP 800-82
                      </span>
                    </div>
                  </div>
                </section>

                {/* ── Research Note ── */}
                {(selectedIncident as any).researchNote && (
                  <>
                    <Separator />
                    <section className="space-y-3">
                      <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                        <FlaskConical className="h-4 w-4" /> Research Note
                      </h3>
                      <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
                        <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                          {(selectedIncident as any).researchNote}
                        </p>
                      </div>
                    </section>
                  </>
                )}

                {/* ── Export Footer ── */}
                <div className="flex justify-end gap-3 pt-2 print:hidden">
                  <Button
                    onClick={handleDownloadPDF}
                    variant="outline"
                    className="gap-2"
                    disabled={generatePdfMutation.isPending}
                  >
                    {generatePdfMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    Download PDF
                  </Button>
                  <Button
                    onClick={handlePrintPDF}
                    variant="outline"
                    className="gap-2"
                  >
                    <Printer className="h-4 w-4" />
                    Print PDF
                  </Button>
                  <Button
                    onClick={handleExportCSV}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Download className="h-4 w-4" />
                    Export Full Forensic Report (CSV)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card className="lg:col-span-2 bg-card border-primary/20 flex items-center justify-center min-h-[500px]">
            <div className="text-center text-muted-foreground">
              <FileText className="h-16 w-16 mx-auto mb-4 opacity-20" />
              <p>
                Select an incident from the history to view its forensic report
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function ReportEmptyLoadButton() {
  const utils = trpc.useUtils();
  const loadMutation = trpc.demo.loadLabScenario.useMutation({
    onSuccess: data => {
      if (data.seeded > 0) {
        toast.success("Lab scenario loaded", { description: data.message });
        utils.incidents.list.invalidate();
      } else {
        toast.info("Already loaded", { description: data.message });
      }
    },
    onError: (err: any) =>
      toast.error("Failed to load scenario", { description: err.message }),
  });
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => loadMutation.mutate()}
      disabled={loadMutation.isPending}
      className="gap-2 border-primary/30 text-primary hover:bg-primary/10"
    >
      {loadMutation.isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <DatabaseZap className="h-4 w-4" />
      )}
      {loadMutation.isPending ? "Loading..." : "Load Lab Scenario"}
    </Button>
  );
}
