/**
 * OTScanner.tsx
 * OT Network Scanner — powered by nmap (active) and passive OT-Safe mode.
 * nmap mode: Scans a CIDR range and discovers devices: IP, MAC, hostname, OS, firmware, open ports.
 * Safe Mode: Passive-only (ping/ARP/traceroute/NetBIOS/DNS) — NO intrusive packets, safe for live OT/ICS.
 * Tracks first/last seen across multiple scans.
 * Integrates Neo Agent (Local Ollama / Qwen 2.5) for AI-powered scan analysis.
 *
 * REQUIREMENTS: Application must run on a machine with network access to the target CIDR.
 * - Local deployment (laptop with RJ45 or WiFi in OT network): scans real devices.
 * - Cloud deployment: scans cloud network only.
 */

import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import {
  Scan,
  Wifi,
  Server,
  Monitor,
  Shield,
  AlertTriangle,
  CheckCircle,
  Clock,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Cpu,
  Network,
  Bot,
  Loader2,
  Info,
  Globe,
  Zap,
  Activity,
  MapPin,
  Terminal,
  Eye,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────
interface ParsedPort {
  port: number;
  protocol: string;
  service: string;
  version: string;
  state: string;
}

interface ScannedDevice {
  id: number;
  scanSessionId: number;
  ipAddress: string;
  macAddress: string | null;
  hostname: string | null;
  osName: string | null;
  osAccuracy: number | null;
  vendor: string | null;
  firmware: string | null;
  openPorts: ParsedPort[] | null;
  deviceType: string | null;
  zone: "IT" | "OT" | "DMZ" | "Unknown";
  firstSeen: Date;
  lastSeen: Date;
  seenCount: number;
  notes: string | null;
}

// Safe Mode types (matching server otSafeScanner.ts)
interface SafeScanDevice {
  ip: string;
  hostname: string | null;
  mac: string | null;
  reachable: boolean;
  rttMs: number | null;
  netbiosName: string | null;
  ttl: number | null;
  method: string;
  discoveredAt: Date;
  riskScore?: "Low" | "Medium" | "High" | "Critical";
  riskReason?: string;
}
interface ArpEntry {
  ip: string;
  mac: string;
  type: string;
}
interface TracerouteHop {
  hop: number;
  ip: string | null;
  hostname: string | null;
  rttMs: number | null;
}
interface SafeScanResult {
  devices: SafeScanDevice[];
  arpEntries: ArpEntry[];
  tracerouteHops: TracerouteHop[];
  log: string[];
  startedAt: Date;
  finishedAt: Date;
  method: string;
  target: string;
  totalHosts: number;
  reachableHosts: number;
  durationMs: number;
}

type ScanTab = "nmap" | "safe";
type SafeScanMethod = "ping_sweep" | "arp_table" | "traceroute" | "netbios" | "dns_reverse" | "combined";
type ScanIntensity = "minimal" | "low" | "medium";

// ── Helpers ────────────────────────────────────────────────────────────────────
type RiskLevel = "Low" | "Medium" | "High" | "Critical";
function riskBadge(risk?: RiskLevel | null, reason?: string | null) {
  if (!risk) return <Badge variant="outline" className="text-xs">—</Badge>;
  const styles: Record<RiskLevel, string> = {
    Low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    Medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    Critical: "bg-red-500/20 text-red-400 border-red-500/30 animate-pulse",
  };
  return (
    <span title={reason ?? undefined}>
      <Badge className={`text-xs cursor-help ${styles[risk]}`}>{risk}</Badge>
    </span>
  );
}
function zoneBadge(zone: string) {
  if (zone === "OT") return <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-xs">OT</Badge>;
  if (zone === "IT") return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">IT</Badge>;
  if (zone === "DMZ") return <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">DMZ</Badge>;
  return <Badge variant="outline" className="text-xs">Unknown</Badge>;
}

function deviceIcon(type: string | null) {
  const t = (type ?? "").toLowerCase();
  if (t.includes("plc")) return <Cpu className="h-4 w-4 text-orange-400" />;
  if (t.includes("hmi") || t.includes("web")) return <Monitor className="h-4 w-4 text-blue-400" />;
  if (t.includes("switch") || t.includes("router")) return <Network className="h-4 w-4 text-purple-400" />;
  if (t.includes("firewall")) return <Shield className="h-4 w-4 text-red-400" />;
  if (t.includes("opc") || t.includes("bacnet") || t.includes("dnp3")) return <Globe className="h-4 w-4 text-yellow-400" />;
  return <Server className="h-4 w-4 text-muted-foreground" />;
}

function formatTime(date: Date | string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleString();
}

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function exportDevicesCSV(devices: ScannedDevice[]) {
  const headers = ["IP Address", "Hostname", "MAC Address", "Vendor", "OS", "OS Accuracy", "Firmware", "Device Type", "Zone", "Open Ports", "First Seen", "Last Seen", "Seen Count"];
  const rows = devices.map((d) => [
    d.ipAddress,
    d.hostname ?? "",
    d.macAddress ?? "",
    d.vendor ?? "",
    d.osName ?? "",
    d.osAccuracy != null ? `${d.osAccuracy}%` : "",
    d.firmware ?? "",
    d.deviceType ?? "",
    d.zone,
    (d.openPorts ?? []).map((p) => `${p.port}/${p.protocol}(${p.service})`).join("; "),
    formatTime(d.firstSeen),
    formatTime(d.lastSeen),
    String(d.seenCount),
  ]);
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `neoflame_ot_scan_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportSafeScanCSV(result: SafeScanResult) {
  const headers = ["IP", "Hostname", "MAC", "Reachable", "RTT (ms)", "NetBIOS Name", "TTL", "Method", "Discovered At"];
  const rows = result.devices.map((d) => [
    d.ip,
    d.hostname ?? "",
    d.mac ?? "",
    d.reachable ? "Yes" : "No",
    d.rttMs != null ? String(d.rttMs) : "",
    d.netbiosName ?? "",
    d.ttl != null ? String(d.ttl) : "",
    d.method,
    formatTime(d.discoveredAt),
  ]);
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `neoflame_safe_scan_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const METHOD_LABELS: Record<SafeScanMethod, string> = {
  ping_sweep: "Ping Sweep (ICMP)",
  arp_table: "ARP Table (read-only)",
  traceroute: "Traceroute (path discovery)",
  netbios: "NetBIOS Name Query",
  dns_reverse: "Reverse DNS Lookup",
  combined: "Combined (all passive methods)",
};

const INTENSITY_LABELS: Record<ScanIntensity, { label: string; desc: string; color: string }> = {
  minimal: { label: "Minimal", desc: "Ping only — absolute minimum footprint", color: "text-emerald-400" },
  low: { label: "Low", desc: "Ping + ARP — recommended for live OT", color: "text-green-400" },
  medium: { label: "Medium", desc: "Ping + ARP + DNS + NetBIOS", color: "text-yellow-400" },
};

// ── Main Component ─────────────────────────────────────────────────────────────
export default function OTScanner() {
  // ── Shared state ──
  const [activeTab, setActiveTab] = useState<ScanTab>("nmap");
  const [ollamaEndpoint, setOllamaEndpoint] = useState("http://localhost:11434");
  const [showSettings, setShowSettings] = useState(false);
  const [neoAnalysis, setNeoAnalysis] = useState<string | null>(null);
  const [neoLoading, setNeoLoading] = useState(false);

  // ── nmap scan state ──
  const [cidr, setCidr] = useState("192.168.1.0/24");
  const [portProfile, setPortProfile] = useState<"OT" | "IT" | "Full">("OT");
  const [timeout, setTimeout_] = useState(120);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [expandedDevice, setExpandedDevice] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Safe Mode state ──
  const [safeTarget, setSafeTarget] = useState("192.168.1.0/24");
  const [safeMethod, setSafeMethod] = useState<SafeScanMethod>("combined");
  const [safeDelay, setSafeDelay] = useState(300);
  const [safeIntensity, setSafeIntensity] = useState<ScanIntensity>("low");
  const [safeTimeout, setSafeTimeout] = useState(1000);
  const [safeResult, setSafeResult] = useState<SafeScanResult | null>(null);
  const [safeNeoAnalysis, setSafeNeoAnalysis] = useState<string | null>(null);
  const [safeNeoLoading, setSafeNeoLoading] = useState(false);

  // ── tRPC: nmap availability check ──
  const { data: nmapStatus } = trpc.scanner.checkNmapAvailable.useQuery();
  const { data: safeCmdStatus } = trpc.scanner.checkSafeCommands.useQuery();

  // Auto-switch to Safe Mode if nmap is not available
  useEffect(() => {
    if (nmapStatus && !nmapStatus.available) {
      setActiveTab("safe");
    }
  }, [nmapStatus]);

  // ── tRPC: nmap ──
  const startScan = trpc.scanner.startScan.useMutation({
    onSuccess: (data) => {
      setActiveSessionId(data.sessionId);
      toast.success("Scan started — polling for results…");
    },
    onError: (err) => toast.error(`Scan failed: ${err.message}`),
  });

  const { data: session, refetch: refetchSession } = trpc.scanner.getSession.useQuery(
    { sessionId: activeSessionId! },
    { enabled: !!activeSessionId, refetchInterval: activeSessionId ? 3000 : false }
  );

  const { data: devices, refetch: refetchDevices } = trpc.scanner.getDevices.useQuery(
    { sessionId: activeSessionId! },
    { enabled: !!activeSessionId && session?.status === "completed" }
  );

  const { data: allDevices, refetch: refetchAll } = trpc.scanner.getAllDevices.useQuery();

  // ── tRPC: Safe Mode ──
  const startSafeScan = trpc.scanner.startSafeScan.useMutation({
    onSuccess: (data) => {
      setSafeResult(data as SafeScanResult);
      setSafeNeoAnalysis(null);
      toast.success(`Safe scan complete — ${data.reachableHosts} host(s) found in ${formatDuration(data.durationMs)}`);
    },
    onError: (err) => toast.error(`Safe scan failed: ${err.message}`),
  });

  const { data: previewData } = trpc.scanner.previewTarget.useQuery(
    { target: safeTarget },
    { enabled: safeTarget.length >= 7 }
  );

  // Safe Scan history
  const [showSafeHistory, setShowSafeHistory] = useState(false);
  const [selectedHistorySessionId, setSelectedHistorySessionId] = useState<number | null>(null);
  // Risk Score filters for both tabs
  const [nmapRiskFilter, setNmapRiskFilter] = useState<RiskLevel | "All">("All");
  const [safeRiskFilter, setSafeRiskFilter] = useState<RiskLevel | "All">("All");
  const { data: safeScanHistory, refetch: refetchSafeHistory } = trpc.scanner.listSafeScanSessions.useQuery(
    undefined,
    { enabled: showSafeHistory }
  );
  const { data: historicDevices } = trpc.scanner.getSafeScanDevices.useQuery(
    { sessionId: selectedHistorySessionId! },
    { enabled: !!selectedHistorySessionId }
  );

  // ── Neo AI Analysis (direct fetch to /api/neo/automl-insight) ──
  const NEO_API_KEY = "neo-neoflame-secret-key-2026";

  const callNeoAnalysis = async (prompt: string, onResult: (text: string) => void, onError: (msg: string) => void) => {
    try {
      const res = await fetch("/api/neo/automl-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-neo-key": NEO_API_KEY },
        body: JSON.stringify({ sessionId: 0, prompt, ollamaEndpoint, model: "qwen2.5:7b" }),
      });
      const json = await res.json();
      if (json?.insight) {
        onResult(json.insight);
        toast.success("Neo analysis ready", { description: `Model: ${json.model ?? "qwen2.5:7b"} · ${json.durationMs ?? 0}ms` });
      } else {
        onError(json?.error ?? "Neo Agent is not available. Ensure Ollama is running with a qwen2.5 model pulled.");
      }
    } catch (e: any) {
      onError("Could not reach Neo Agent. Check that Ollama is running on " + ollamaEndpoint);
      toast.error("Neo unreachable", { description: e?.message });
    }
  };

  const testNeoConnection = async () => {
    try {
      const res = await fetch(ollamaEndpoint + "/api/tags", { method: "GET" });
      if (res.ok) {
        const json = await res.json();
        const models = (json?.models ?? []).map((m: any) => m.name).join(", ");
        toast.success("Neo Agent connected", { description: models || "Ollama is running" });
      } else {
        toast.error("Neo Agent unreachable", { description: `HTTP ${res.status}` });
      }
    } catch (e: any) {
      toast.error("Neo Agent unreachable", { description: e?.message });
    }
  };

  // Stop polling when scan completes
  useEffect(() => {
    if (session?.status === "completed" || session?.status === "failed") {
      if (pollRef.current) clearInterval(pollRef.current);
      refetchDevices();
      refetchAll();
    }
  }, [session?.status]);

  const handleStartScan = () => {
    if (!cidr.trim()) { toast.error("Enter a valid CIDR range"); return; }
    setNeoAnalysis(null);
    startScan.mutate({ cidr: cidr.trim(), portProfile, timeoutSeconds: timeout });
  };

  const handleStartSafeScan = () => {
    if (!safeTarget.trim()) { toast.error("Enter a valid target"); return; }
    setSafeResult(null);
    setSafeNeoAnalysis(null);
    startSafeScan.mutate({
      target: safeTarget.trim(),
      method: safeMethod,
      delayMs: safeDelay,
      maxConcurrent: 2,
      intensity: safeIntensity,
      timeoutMs: safeTimeout,
    });
  };

  const handleNeoAnalysis = (devList: ScannedDevice[]) => {
    if (devList.length === 0) { toast.error("No devices to analyse"); return; }
    setNeoLoading(true);
    setNeoAnalysis(null);
    const summary = devList.map((d) =>
      `IP: ${d.ipAddress} | Hostname: ${d.hostname ?? "N/A"} | MAC: ${d.macAddress ?? "N/A"} | OS: ${d.osName ?? "N/A"} | Type: ${d.deviceType ?? "N/A"} | Zone: ${d.zone} | Ports: ${(d.openPorts ?? []).map((p) => `${p.port}/${p.service}`).join(", ")} | Firmware: ${d.firmware ?? "N/A"} | First Seen: ${formatTime(d.firstSeen)} | Seen Count: ${d.seenCount}`
    ).join("\n");
    const prompt = `Analyse the following OT/IT network scan results from NeoFlame HMI Scanner. Identify:\n1. Exposed OT devices and their risk level\n2. IT/OT segmentation issues (devices in wrong zone)\n3. Devices with potentially vulnerable firmware or open dangerous ports\n4. MITRE ATT&CK for ICS techniques that could exploit these findings\n5. Recommended immediate hardening actions\n\nScan CIDR: ${cidr} | Port Profile: ${portProfile}\n\nDiscovered Devices:\n${summary}`;
    callNeoAnalysis(
      prompt,
      (text) => { setNeoAnalysis(text); setNeoLoading(false); },
      (msg) => { setNeoAnalysis(msg); setNeoLoading(false); },
    );
  };

  const handleSafeNeoAnalysis = (result: SafeScanResult) => {
    if (result.devices.length === 0 && result.arpEntries.length === 0) {
      toast.error("No data to analyse");
      return;
    }
    setSafeNeoLoading(true);
    setSafeNeoAnalysis(null);
    const deviceSummary = result.devices
      .filter((d) => d.reachable)
      .map((d) => `IP: ${d.ip} | Hostname: ${d.hostname ?? "N/A"} | MAC: ${d.mac ?? "N/A"} | RTT: ${d.rttMs != null ? `${d.rttMs}ms` : "N/A"} | NetBIOS: ${d.netbiosName ?? "N/A"} | TTL: ${d.ttl ?? "N/A"}`)
      .join("\n");
    const arpSummary = result.arpEntries.map((e) => `IP: ${e.ip} | MAC: ${e.mac} | Type: ${e.type}`).join("\n");
    const prompt = `Analyse the following PASSIVE OT network scan results from NeoFlame HMI Safe Scanner (no intrusive packets used).\n\nScan method: ${result.method} | Target: ${result.target} | Duration: ${formatDuration(result.durationMs)}\nReachable hosts: ${result.reachableHosts} / ${result.totalHosts}\n\nDiscovered Hosts (ping/passive):\n${deviceSummary || "None"}\n\nARP Table Entries:\n${arpSummary || "None"}\n\nPlease identify:\n1. Devices that appear to be OT/ICS equipment (based on TTL, hostname patterns, MAC OUI)\n2. Potential IT/OT segmentation issues\n3. Unusual or unexpected hosts on the network\n4. Recommended follow-up actions for OT security assessment\n5. Any MITRE ATT&CK for ICS techniques relevant to the discovered topology`;
    callNeoAnalysis(
      prompt,
      (text) => { setSafeNeoAnalysis(text); setSafeNeoLoading(false); },
      (msg) => { setSafeNeoAnalysis(msg); setSafeNeoLoading(false); },
    );
  };

  const currentDevices = devices ?? [];
  const isScanning = session?.status === "running" || startScan.isPending;
  const scanComplete = session?.status === "completed";
  const scanFailed = session?.status === "failed";

  // Zone breakdown
  const otCount = (allDevices ?? []).filter((d) => d.zone === "OT").length;
  const itCount = (allDevices ?? []).filter((d) => d.zone === "IT").length;
  const dmzCount = (allDevices ?? []).filter((d) => d.zone === "DMZ").length;
  const unknownCount = (allDevices ?? []).filter((d) => d.zone === "Unknown").length;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <Scan className="h-8 w-8 text-primary" />
            OT Network Scanner
          </h1>
          <p className="text-muted-foreground mt-1">
            Active nmap discovery and passive OT-Safe scanning for IT/OT segmentation analysis.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowSettings(!showSettings)} className="gap-2">
            <Bot className="h-4 w-4" />
            Neo Settings
          </Button>
          {(allDevices ?? []).length > 0 && (
            <Button variant="outline" size="sm" onClick={() => exportDevicesCSV(allDevices as ScannedDevice[])} className="gap-2">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
        </div>
      </div>

      {/* Neo Settings Panel */}
      {showSettings && (
        <Card className="bg-card/50 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              Neo Agent Configuration (Local Ollama)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3 items-center">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Ollama Endpoint</label>
                <Input
                  value={ollamaEndpoint}
                  onChange={(e) => setOllamaEndpoint(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="font-mono text-sm"
                />
              </div>
              <div className="pt-5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={testNeoConnection}
                  className="gap-2"
                >
                  <Wifi className="h-3 w-3" />
                  Test Connection
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Info className="h-3 w-3" />
              Neo Agent uses Qwen 2.5 via local Ollama. No data leaves your network. Ensure Ollama is running: <code className="font-mono bg-muted px-1 rounded">ollama serve</code>
            </p>
          </CardContent>
        </Card>
      )}

      {/* Zone Summary (always visible if any data) */}
      {(allDevices ?? []).length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "OT Devices", count: otCount, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20" },
            { label: "IT Devices", count: itCount, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
            { label: "DMZ Devices", count: dmzCount, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
            { label: "Unknown", count: unknownCount, color: "text-muted-foreground", bg: "bg-muted/20 border-border" },
          ].map((item) => (
            <Card key={item.label} className={`${item.bg} border`}>
              <CardContent className="p-4">
                <div className={`text-2xl font-bold font-display ${item.color}`}>{item.count}</div>
                <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Tab Switcher ───────────────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 bg-muted/30 rounded-lg border border-border w-fit">
        <button
          onClick={() => setActiveTab("nmap")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === "nmap"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
        >
          <Zap className="h-4 w-4" />
          nmap Scan
          <Badge variant="outline" className="text-xs px-1 py-0 border-current opacity-70">Active</Badge>
        </button>
        <button
          onClick={() => setActiveTab("safe")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === "safe"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
        >
          <Shield className="h-4 w-4" />
          Safe Mode
          <Badge className="text-xs px-1 py-0 bg-emerald-500/20 text-emerald-400 border-emerald-500/30">OT-Safe</Badge>
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════════
          nmap Scan Tab
      ══════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "nmap" && (
        <>
          {/* Scan Form */}
          <Card className="bg-card/50 border-primary/20">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Network className="h-4 w-4 text-primary" />
                Configure nmap Scan
              </CardTitle>
              <CardDescription>
                Enter a CIDR range (e.g. 192.168.1.0/24) or single IP. The scanner uses nmap with OS detection and service version scanning.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* nmap availability banner */}
              {nmapStatus && !nmapStatus.available && (
                <div className="mb-4 flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold text-amber-300 mb-1">nmap not available in this environment</p>
                    <p className="text-amber-200/80 leading-relaxed">
                      Active scanning requires <code className="bg-amber-500/20 px-1 rounded text-amber-200">nmap</code> to be installed on the host machine.
                      This feature works when the application is run <strong>locally</strong> on a machine connected to the OT network.
                    </p>
                    <p className="text-amber-200/70 mt-1 text-xs">
                      Install: <code className="bg-amber-500/20 px-1 rounded">sudo apt install nmap</code> (Linux) &nbsp;·&nbsp;
                      <code className="bg-amber-500/20 px-1 rounded">brew install nmap</code> (macOS) &nbsp;·&nbsp;
                      <a href="https://nmap.org/download" target="_blank" rel="noopener noreferrer" className="underline text-amber-300 hover:text-amber-200">nmap.org/download</a> (Windows)
                    </p>
                    <p className="text-amber-200/70 mt-1 text-xs">
                      The <strong>OT-Safe passive scan</strong> tab works without nmap.
                    </p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="md:col-span-2">
                  <label className="text-xs text-muted-foreground mb-1 block">Target CIDR / IP Range</label>
                  <Input
                    value={cidr}
                    onChange={(e) => setCidr(e.target.value)}
                    placeholder="192.168.1.0/24 or 10.0.0.1-254"
                    className="font-mono"
                    disabled={isScanning}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Port Profile</label>
                  <Select value={portProfile} onValueChange={(v) => setPortProfile(v as "OT" | "IT" | "Full")} disabled={isScanning}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OT">OT (Modbus, S7, DNP3, EtherNet/IP…)</SelectItem>
                      <SelectItem value="IT">IT (SSH, HTTP, SMB, RDP…)</SelectItem>
                      <SelectItem value="Full">Full (OT + IT combined)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Timeout (seconds)</label>
                  <Input
                    type="number"
                    value={timeout}
                    onChange={(e) => setTimeout_(parseInt(e.target.value) || 120)}
                    min={10}
                    max={300}
                    disabled={isScanning}
                  />
                </div>
              </div>
              <div className="mt-4 flex gap-3 items-center">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className={!nmapStatus?.available ? "cursor-not-allowed" : ""}>
                        <Button
                          onClick={handleStartScan}
                          disabled={isScanning || nmapStatus?.available === false}
                          className="gap-2 bg-primary hover:bg-primary/90 shadow-[0_0_15px_rgba(59,130,246,0.4)]"
                        >
                          {isScanning ? (
                            <><Loader2 className="h-4 w-4 animate-spin" />Scanning…</>
                          ) : (
                            <><Scan className="h-4 w-4" />Start Scan</>
                          )}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {nmapStatus?.available === false && (
                      <TooltipContent side="top" className="max-w-xs">
                        <p className="text-xs">nmap is not installed on this server. Run the app locally with nmap installed to use active scanning. Use the OT-Safe tab for passive discovery.</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
                {activeSessionId && (
                  <Button variant="outline" size="sm" onClick={() => { refetchSession(); refetchDevices(); }} className="gap-2">
                    <RefreshCw className="h-3 w-3" />
                    Refresh
                  </Button>
                )}
                {scanComplete && currentDevices.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleNeoAnalysis(currentDevices as ScannedDevice[])}
                    disabled={neoLoading}
                    className="gap-2 border-primary/30 text-primary hover:bg-primary/10"
                  >
                    {neoLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bot className="h-3 w-3" />}
                    Neo Analysis
                  </Button>
                )}
              </div>

              {/* Scan Status */}
              {session && (
                <div className={`mt-4 p-3 rounded-lg border text-sm flex items-center gap-3 ${
                  session.status === "running" ? "bg-blue-500/10 border-blue-500/30 text-blue-400" :
                  session.status === "completed" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" :
                  "bg-red-500/10 border-red-500/30 text-red-400"
                }`}>
                  {session.status === "running" && <Loader2 className="h-4 w-4 animate-spin" />}
                  {session.status === "completed" && <CheckCircle className="h-4 w-4" />}
                  {session.status === "failed" && <AlertTriangle className="h-4 w-4" />}
                  <span>
                    {session.status === "running" && `Scanning ${session.cidr} — please wait…`}
                    {session.status === "completed" && `Scan complete — ${session.deviceCount} device(s) discovered in ${session.cidr}`}
                    {session.status === "failed" && `Scan failed: ${session.errorMessage}`}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Neo Analysis Panel (nmap) */}
          {(neoLoading || neoAnalysis) && (
            <Card className="bg-card/50 border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Bot className="h-4 w-4 text-primary" />
                  Neo Agent Analysis — Qwen 2.5
                </CardTitle>
              </CardHeader>
              <CardContent>
                {neoLoading ? (
                  <div className="flex items-center gap-3 text-muted-foreground py-8 justify-center">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <span>Neo is analysing your scan results… (may take 30–120 seconds depending on your hardware)</span>
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap text-sm text-foreground font-mono leading-relaxed bg-muted/30 p-4 rounded-lg border border-border max-h-96 overflow-y-auto">
                    {neoAnalysis}
                  </pre>
                )}
              </CardContent>
            </Card>
          )}

          {/* Devices Table */}
          {currentDevices.length > 0 && (
            <Card className="bg-card/50 border-primary/20">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Server className="h-4 w-4 text-primary" />
                    Discovered Devices — Session #{activeSessionId}
                  </CardTitle>
                  <CardDescription>{currentDevices.length} device(s) found in {session?.cidr}</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => exportDevicesCSV(currentDevices as ScannedDevice[])} className="gap-2">
                  <Download className="h-3 w-3" />
                  CSV
                </Button>
              </CardHeader>
              {/* OT Risk Summary Bar + Filter */}
              {(() => {
                const devicesWithRisk = (currentDevices as ScannedDevice[]).map((d) => {
                  const t = (d.deviceType ?? "").toLowerCase();
                  const isOt = d.zone === "OT" || t.includes("plc") || t.includes("hmi") || t.includes("scada") || t.includes("rtu") || t.includes("ied");
                  const isIcs = t.includes("opc") || t.includes("modbus") || t.includes("dnp3") || t.includes("profinet");
                  const risk: RiskLevel = isOt ? (t.includes("plc") || t.includes("rtu") ? "Critical" : "High") : isIcs ? "High" : d.zone === "DMZ" ? "Medium" : "Low";
                  return risk;
                });
                const counts: Record<RiskLevel, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
                devicesWithRisk.forEach((r) => counts[r]++);
                const riskColors: Record<RiskLevel, string> = {
                  Critical: "bg-red-500/20 text-red-400 border-red-500/30 hover:bg-red-500/30",
                  High: "bg-orange-500/20 text-orange-400 border-orange-500/30 hover:bg-orange-500/30",
                  Medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/30",
                  Low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30",
                };
                return (
                  <div className="px-6 py-3 border-b border-border/50 flex flex-wrap items-center gap-3">
                    <span className="text-xs text-muted-foreground font-medium">OT Risk Filter:</span>
                    <button
                      onClick={() => setNmapRiskFilter("All")}
                      className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                        nmapRiskFilter === "All" ? "bg-primary/20 text-primary border-primary/40" : "border-border text-muted-foreground hover:bg-muted/20"
                      }`}
                    >
                      All ({currentDevices.length})
                    </button>
                    {(["Critical", "High", "Medium", "Low"] as RiskLevel[]).map((level) => (
                      <button
                        key={level}
                        onClick={() => setNmapRiskFilter(nmapRiskFilter === level ? "All" : level)}
                        className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                          nmapRiskFilter === level ? riskColors[level] : "border-border text-muted-foreground hover:bg-muted/20"
                        }`}
                      >
                        {level} ({counts[level]})
                      </button>
                    ))}
                  </div>
                );
              })()}
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/20">
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Device</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">IP Address</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">MAC / Vendor</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">OS</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Zone</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Ports</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">OT Risk</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">First / Last Seen</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(currentDevices as ScannedDevice[]).filter((device) => {
                        if (nmapRiskFilter === "All") return true;
                        const t = (device.deviceType ?? "").toLowerCase();
                        const isOt = device.zone === "OT" || t.includes("plc") || t.includes("hmi") || t.includes("scada") || t.includes("rtu") || t.includes("ied");
                        const isIcs = t.includes("opc") || t.includes("modbus") || t.includes("dnp3") || t.includes("profinet");
                        const risk: RiskLevel = isOt ? (t.includes("plc") || t.includes("rtu") ? "Critical" : "High") : isIcs ? "High" : device.zone === "DMZ" ? "Medium" : "Low";
                        return risk === nmapRiskFilter;
                      }).map((device) => (
                        <>
                          <tr
                            key={device.id}
                            className="border-b border-border/50 hover:bg-muted/10 cursor-pointer transition-colors"
                            onClick={() => setExpandedDevice(expandedDevice === device.id ? null : device.id)}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {deviceIcon(device.deviceType)}
                                <div>
                                  <div className="font-medium text-foreground text-xs">{device.deviceType ?? "Unknown"}</div>
                                  {device.hostname && <div className="text-xs text-muted-foreground">{device.hostname}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-foreground">{device.ipAddress}</td>
                            <td className="px-4 py-3">
                              <div className="font-mono text-xs text-muted-foreground">{device.macAddress ?? "—"}</div>
                              {device.vendor && <div className="text-xs text-muted-foreground/70">{device.vendor}</div>}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-xs text-foreground">{device.osName ?? "—"}</div>
                              {device.osAccuracy != null && (
                                <div className="text-xs text-muted-foreground">{device.osAccuracy}% confidence</div>
                              )}
                            </td>
                            <td className="px-4 py-3">{zoneBadge(device.zone)}</td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {(device.openPorts ?? []).slice(0, 3).map((p) => (
                                  <Badge key={p.port} variant="outline" className="text-xs font-mono px-1 py-0">
                                    {p.port}
                                  </Badge>
                                ))}
                                {(device.openPorts ?? []).length > 3 && (
                                  <Badge variant="outline" className="text-xs px-1 py-0">
                                    +{(device.openPorts ?? []).length - 3}
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {/* Inline OT risk: zone OT/ICS device types get High/Critical */}
                              {(() => {
                                const t = (device.deviceType ?? "").toLowerCase();
                                const isOt = device.zone === "OT" || t.includes("plc") || t.includes("hmi") || t.includes("scada") || t.includes("rtu") || t.includes("ied");
                                const isIcs = t.includes("opc") || t.includes("modbus") || t.includes("dnp3") || t.includes("profinet");
                                const risk: RiskLevel = isOt ? (t.includes("plc") || t.includes("rtu") ? "Critical" : "High") : isIcs ? "High" : device.zone === "DMZ" ? "Medium" : "Low";
                                const reason = isOt ? `${device.deviceType ?? "OT device"} in OT zone` : isIcs ? `ICS protocol device (${device.deviceType ?? ""})` : "No OT/ICS indicators";
                                return riskBadge(risk, reason);
                              })()}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-xs text-muted-foreground">{formatTime(device.firstSeen)}</div>
                              <div className="text-xs text-muted-foreground/60">{formatTime(device.lastSeen)}</div>
                            </td>
                            <td className="px-4 py-3">
                              {expandedDevice === device.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                            </td>
                          </tr>
                          {expandedDevice === device.id && (
                            <tr className="bg-muted/5">
                              <td colSpan={9} className="px-6 py-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                  {/* Firmware */}
                                  <div>
                                    <div className="text-xs font-medium text-muted-foreground mb-2">Firmware / Notes</div>
                                    <div className="text-foreground">{device.firmware ?? "Not detected"}</div>
                                    {device.notes && <div className="text-muted-foreground mt-1">{device.notes}</div>}
                                  </div>
                                  {/* Ports detail */}
                                  <div>
                                    <div className="text-xs font-medium text-muted-foreground mb-2">Open Ports ({(device.openPorts ?? []).length})</div>
                                    <div className="space-y-1">
                                      {(device.openPorts ?? []).length === 0 ? (
                                        <span className="text-muted-foreground/60">No open ports detected</span>
                                      ) : (
                                        (device.openPorts ?? []).map((p) => (
                                          <div key={p.port} className="flex items-center gap-2 text-xs">
                                            <Badge variant="outline" className="font-mono text-xs px-1 py-0">{p.port}/{p.protocol}</Badge>
                                            <span className="text-muted-foreground">{p.service}</span>
                                            {p.version && <span className="text-muted-foreground/60 truncate max-w-[200px]">{p.version}</span>}
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  </div>
                                  {/* Scan History */}
                                  <div>
                                    <div className="text-xs font-medium text-muted-foreground mb-2">Scan History</div>
                                    <div className="space-y-1 text-xs text-muted-foreground">
                                      <div>First seen: {formatTime(device.firstSeen)}</div>
                                      <div>Last seen: {formatTime(device.lastSeen)}</div>
                                      <div>Total appearances: <span className="text-foreground font-medium">{device.seenCount}</span></div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* All Devices History */}
          {(allDevices ?? []).length > 0 && activeSessionId && (allDevices ?? []).length !== currentDevices.length && (
            <Card className="bg-card/50 border-border/50">
              <CardHeader>
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  All Devices Ever Seen ({(allDevices ?? []).length} unique)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border bg-muted/20">
                        <th className="text-left px-4 py-2 text-muted-foreground">IP</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">Hostname</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">Type</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">Zone</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">First Seen</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">Last Seen</th>
                        <th className="text-left px-4 py-2 text-muted-foreground">Seen #</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(allDevices as ScannedDevice[]).map((d) => (
                        <tr key={d.id} className="border-b border-border/30 hover:bg-muted/5">
                          <td className="px-4 py-2 font-mono">{d.ipAddress}</td>
                          <td className="px-4 py-2 text-muted-foreground">{d.hostname ?? "—"}</td>
                          <td className="px-4 py-2">{d.deviceType ?? "—"}</td>
                          <td className="px-4 py-2">{zoneBadge(d.zone)}</td>
                          <td className="px-4 py-2 text-muted-foreground">{formatTime(d.firstSeen)}</td>
                          <td className="px-4 py-2 text-muted-foreground">{formatTime(d.lastSeen)}</td>
                          <td className="px-4 py-2">
                            <Badge variant={d.seenCount > 1 ? "default" : "outline"} className="text-xs">
                              {d.seenCount}×
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Empty state */}
          {!activeSessionId && (allDevices ?? []).length === 0 && (
            <Card className="bg-card/30 border-dashed border-border">
              <CardContent className="py-16 text-center">
                <Scan className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-muted-foreground">No scans yet</h3>
                <p className="text-sm text-muted-foreground/70 mt-2 max-w-md mx-auto">
                  Configure a CIDR range above and click <strong>Start Scan</strong>. The scanner uses nmap and works best when the application is running locally on a machine connected to the target OT network.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════
          Safe Mode Tab
      ══════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "safe" && (
        <>
          {/* Safe Mode Banner */}
          <div className="flex items-start gap-3 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <Shield className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-emerald-400 flex items-center gap-2">
                OT-Safe Passive Scanner
                <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Safe for Live OT/ICS</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Uses only read-only, passive techniques: ICMP ping, ARP table read, traceroute, NetBIOS name query, and reverse DNS.
                <strong className="text-foreground"> No TCP SYN probes, no port scanning, no banner grabbing.</strong> Safe to run on live ICS/OT networks.
              </p>
            </div>
          </div>

          {/* Safe Mode system command availability banner */}
          {safeCmdStatus && !safeCmdStatus.allAvailable && (
            <div className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-amber-300 mb-1">Some passive scan commands are unavailable</p>
                <p className="text-amber-200/80 leading-relaxed">
                  {safeCmdStatus.message}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className={`px-2 py-0.5 rounded-full border ${
                    safeCmdStatus.pingAvailable
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-red-500/20 border-red-500/40 text-red-300"
                  }`}>
                    {safeCmdStatus.pingAvailable ? "✓" : "✗"} ping
                  </span>
                  <span className={`px-2 py-0.5 rounded-full border ${
                    safeCmdStatus.arpAvailable
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-red-500/20 border-red-500/40 text-red-300"
                  }`}>
                    {safeCmdStatus.arpAvailable ? "✓" : "✗"} arp
                  </span>
                  <span className={`px-2 py-0.5 rounded-full border ${
                    safeCmdStatus.tracerouteAvailable
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-amber-500/20 border-amber-500/40 text-amber-300"
                  }`}>
                    {safeCmdStatus.tracerouteAvailable ? "✓" : "⚠"} traceroute
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Safe Mode Form */}
          <Card className="bg-card/50 border-emerald-500/20">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Eye className="h-4 w-4 text-emerald-400" />
                Configure Passive Scan
              </CardTitle>
              <CardDescription>
                All methods are passive — they do not send intrusive packets to target devices.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Target + Preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Target (CIDR / IP / Range)</label>
                  <Input
                    value={safeTarget}
                    onChange={(e) => setSafeTarget(e.target.value)}
                    placeholder="192.168.1.0/24 or 10.0.0.1-50"
                    className="font-mono"
                    disabled={startSafeScan.isPending}
                  />
                  {previewData && (
                    <div className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {previewData.valid
                        ? `${previewData.count} host(s) — ${previewData.first} … ${previewData.last}`
                        : <span className="text-red-400">Invalid target format</span>
                      }
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Scan Method</label>
                  <Select
                    value={safeMethod}
                    onValueChange={(v) => setSafeMethod(v as SafeScanMethod)}
                    disabled={startSafeScan.isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(METHOD_LABELS) as SafeScanMethod[]).map((m) => {
                        // Determine if this method requires a command that is unavailable
                        const pingNeeded = m === "ping_sweep" || m === "combined";
                        const arpNeeded  = m === "arp_table"  || m === "combined";
                        const tracerouteNeeded = m === "traceroute" || m === "combined";
                        const pingMissing = pingNeeded && safeCmdStatus && !safeCmdStatus.pingAvailable;
                        const arpMissing  = arpNeeded  && safeCmdStatus && !safeCmdStatus.arpAvailable;
                        const tracerouteMissing = tracerouteNeeded && safeCmdStatus && !safeCmdStatus.tracerouteAvailable;
                        const isDisabled = !!(pingMissing || arpMissing || tracerouteMissing);
                        const missingCmds = [
                          pingMissing        ? "ping"       : null,
                          arpMissing         ? "arp"        : null,
                          tracerouteMissing  ? "traceroute" : null,
                        ].filter(Boolean).join(", ");
                        return (
                          <SelectItem
                            key={m}
                            value={m}
                            disabled={isDisabled}
                            className={isDisabled ? "opacity-40 cursor-not-allowed" : ""}
                          >
                            <span className="flex items-center gap-2">
                              {METHOD_LABELS[m]}
                              {isDisabled && (
                                <span className="text-xs text-amber-400 font-normal">
                                  (requires {missingCmds})
                                </span>
                              )}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Intensity + Timeout */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Scan Intensity</label>
                  <Select
                    value={safeIntensity}
                    onValueChange={(v) => setSafeIntensity(v as ScanIntensity)}
                    disabled={startSafeScan.isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(INTENSITY_LABELS) as ScanIntensity[]).map((i) => (
                        <SelectItem key={i} value={i}>
                          <span className={INTENSITY_LABELS[i].color}>{INTENSITY_LABELS[i].label}</span>
                          <span className="text-muted-foreground text-xs ml-2">— {INTENSITY_LABELS[i].desc}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Per-host Timeout (ms)</label>
                  <Input
                    type="number"
                    value={safeTimeout}
                    onChange={(e) => setSafeTimeout(parseInt(e.target.value) || 1000)}
                    min={500}
                    max={5000}
                    step={100}
                    disabled={startSafeScan.isPending}
                  />
                </div>
              </div>

              {/* Inter-packet Delay Slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs text-muted-foreground">
                    Inter-packet Delay: <span className="text-foreground font-medium">{safeDelay}ms</span>
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {safeDelay < 300 ? "⚡ Fast" : safeDelay < 800 ? "🛡 Balanced" : "🔒 Ultra-safe"}
                  </span>
                </div>
                <Slider
                  value={[safeDelay]}
                  onValueChange={([v]) => setSafeDelay(v)}
                  min={100}
                  max={2000}
                  step={50}
                  disabled={startSafeScan.isPending}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground/60 mt-1">
                  <span>100ms (faster)</span>
                  <span className="text-emerald-400/70">Higher delay = safer for OT</span>
                  <span>2000ms (safest)</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 items-center pt-1">
                <Button
                  onClick={handleStartSafeScan}
                  disabled={startSafeScan.isPending || !previewData?.valid}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                >
                  {startSafeScan.isPending ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Scanning…</>
                  ) : (
                    <><Shield className="h-4 w-4" />Start Safe Scan</>
                  )}
                </Button>
                {safeResult && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => exportSafeScanCSV(safeResult)}
                      className="gap-2"
                    >
                      <Download className="h-3 w-3" />
                      Export CSV
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSafeNeoAnalysis(safeResult)}
                      disabled={safeNeoLoading}
                      className="gap-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                    >
                      {safeNeoLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bot className="h-3 w-3" />}
                      Neo Analysis
                    </Button>
                  </>
                )}
              </div>

              {/* Scanning indicator */}
              {startSafeScan.isPending && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running passive scan on <code className="font-mono">{safeTarget}</code> using <strong>{METHOD_LABELS[safeMethod]}</strong>…</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Safe Scan Results */}
          {safeResult && (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="bg-emerald-500/10 border-emerald-500/20">
                  <CardContent className="p-4">
                    <div className="text-2xl font-bold font-display text-emerald-400">{safeResult.reachableHosts}</div>
                    <div className="text-xs text-muted-foreground mt-1">Reachable Hosts</div>
                  </CardContent>
                </Card>
                <Card className="bg-card/50 border-border/50">
                  <CardContent className="p-4">
                    <div className="text-2xl font-bold font-display text-foreground">{safeResult.totalHosts}</div>
                    <div className="text-xs text-muted-foreground mt-1">Total Scanned</div>
                  </CardContent>
                </Card>
                <Card className="bg-card/50 border-border/50">
                  <CardContent className="p-4">
                    <div className="text-2xl font-bold font-display text-blue-400">{safeResult.arpEntries.length}</div>
                    <div className="text-xs text-muted-foreground mt-1">ARP Entries</div>
                  </CardContent>
                </Card>
                <Card className="bg-card/50 border-border/50">
                  <CardContent className="p-4">
                    <div className="text-2xl font-bold font-display text-purple-400">{formatDuration(safeResult.durationMs)}</div>
                    <div className="text-xs text-muted-foreground mt-1">Duration</div>
                  </CardContent>
                </Card>
              </div>

              {/* Discovered Hosts Table */}
              {safeResult.devices.filter((d) => d.reachable).length > 0 && (
                <Card className="bg-card/50 border-emerald-500/20">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Activity className="h-4 w-4 text-emerald-400" />
                      Reachable Hosts ({safeResult.devices.filter((d) => d.reachable).length})
                    </CardTitle>
                    <CardDescription>Discovered via {METHOD_LABELS[safeResult.method as SafeScanMethod] ?? safeResult.method}</CardDescription>
                  </CardHeader>
                  {/* OT Risk Summary Bar + Filter (Safe Mode) */}
                  {(() => {
                    const reachable = safeResult.devices.filter((d) => d.reachable);
                    const counts: Record<RiskLevel, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
                    reachable.forEach((d) => { if (d.riskScore) counts[d.riskScore as RiskLevel]++; else counts["Low"]++; });
                    const riskColors: Record<RiskLevel, string> = {
                      Critical: "bg-red-500/20 text-red-400 border-red-500/30 hover:bg-red-500/30",
                      High: "bg-orange-500/20 text-orange-400 border-orange-500/30 hover:bg-orange-500/30",
                      Medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/30",
                      Low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30",
                    };
                    return (
                      <div className="px-6 py-3 border-b border-border/50 flex flex-wrap items-center gap-3">
                        <span className="text-xs text-muted-foreground font-medium">OT Risk Filter:</span>
                        <button
                          onClick={() => setSafeRiskFilter("All")}
                          className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                            safeRiskFilter === "All" ? "bg-primary/20 text-primary border-primary/40" : "border-border text-muted-foreground hover:bg-muted/20"
                          }`}
                        >
                          All ({reachable.length})
                        </button>
                        {(["Critical", "High", "Medium", "Low"] as RiskLevel[]).map((level) => (
                          <button
                            key={level}
                            onClick={() => setSafeRiskFilter(safeRiskFilter === level ? "All" : level)}
                            className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                              safeRiskFilter === level ? riskColors[level] : "border-border text-muted-foreground hover:bg-muted/20"
                            }`}
                          >
                            {level} ({counts[level]})
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/20">
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">IP Address</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Hostname</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">MAC Address</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">RTT</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TTL</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NetBIOS</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Method</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">OT Risk</th>
                          </tr>
                        </thead>
                        <tbody>
                          {safeResult.devices
                            .filter((d) => d.reachable && (safeRiskFilter === "All" || (d.riskScore ?? "Low") === safeRiskFilter))
                            .map((d, i) => (
                              <tr key={i} className="border-b border-border/50 hover:bg-muted/10">
                                <td className="px-4 py-3 font-mono text-xs text-foreground">{d.ip}</td>
                                <td className="px-4 py-3 text-xs text-muted-foreground">{d.hostname ?? "—"}</td>
                                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{d.mac ?? "—"}</td>
                                <td className="px-4 py-3 text-xs">
                                  {d.rttMs != null ? (
                                    <span className={d.rttMs < 5 ? "text-emerald-400" : d.rttMs < 50 ? "text-yellow-400" : "text-red-400"}>
                                      {d.rttMs}ms
                                    </span>
                                  ) : "—"}
                                </td>
                                <td className="px-4 py-3 text-xs text-muted-foreground">{d.ttl ?? "—"}</td>
                                <td className="px-4 py-3 text-xs text-muted-foreground">{d.netbiosName ?? "—"}</td>
                                <td className="px-4 py-3">
                                  <Badge variant="outline" className="text-xs font-mono">{d.method}</Badge>
                                </td>
                                <td className="px-4 py-3">{riskBadge(d.riskScore, d.riskReason)}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ARP Table */}
              {safeResult.arpEntries.length > 0 && (
                <Card className="bg-card/50 border-blue-500/20">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Network className="h-4 w-4 text-blue-400" />
                      ARP Table ({safeResult.arpEntries.length} entries)
                    </CardTitle>
                    <CardDescription>Read-only ARP cache from the local system — no packets sent to targets</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/20">
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">IP Address</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">MAC Address</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Type</th>
                          </tr>
                        </thead>
                        <tbody>
                          {safeResult.arpEntries.map((e, i) => (
                            <tr key={i} className="border-b border-border/50 hover:bg-muted/10">
                              <td className="px-4 py-3 font-mono text-xs text-foreground">{e.ip}</td>
                              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{e.mac}</td>
                              <td className="px-4 py-3">
                                <Badge variant="outline" className="text-xs">{e.type}</Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Traceroute Hops */}
              {safeResult.tracerouteHops.length > 0 && (
                <Card className="bg-card/50 border-purple-500/20">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-purple-400" />
                      Traceroute Path ({safeResult.tracerouteHops.length} hops)
                    </CardTitle>
                    <CardDescription>Network path to target — passive path discovery</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/20">
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Hop</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">IP Address</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Hostname</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">RTT</th>
                          </tr>
                        </thead>
                        <tbody>
                          {safeResult.tracerouteHops.map((h) => (
                            <tr key={h.hop} className="border-b border-border/50 hover:bg-muted/10">
                              <td className="px-4 py-3 text-xs font-mono text-purple-400">{h.hop}</td>
                              <td className="px-4 py-3 font-mono text-xs text-foreground">{h.ip ?? "* * *"}</td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">{h.hostname ?? "—"}</td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">{h.rttMs != null ? `${h.rttMs}ms` : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Scan Log */}
              {safeResult.log.length > 0 && (
                <Card className="bg-card/50 border-border/50">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-muted-foreground" />
                      Scan Log ({safeResult.log.length} entries)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="text-xs font-mono text-muted-foreground bg-muted/20 p-4 rounded-lg border border-border max-h-64 overflow-y-auto leading-relaxed whitespace-pre-wrap">
                      {safeResult.log.join("\n")}
                    </pre>
                  </CardContent>
                </Card>
              )}

              {/* Neo Analysis Panel (Safe Mode) */}
              {(safeNeoLoading || safeNeoAnalysis) && (
                <Card className="bg-card/50 border-emerald-500/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Bot className="h-4 w-4 text-emerald-400" />
                      Neo Agent Analysis — Passive Scan Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {safeNeoLoading ? (
                      <div className="flex items-center gap-3 text-muted-foreground py-8 justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                        <span>Neo is analysing your passive scan results…</span>
                      </div>
                    ) : (
                      <pre className="whitespace-pre-wrap text-sm text-foreground font-mono leading-relaxed bg-muted/30 p-4 rounded-lg border border-border max-h-96 overflow-y-auto">
                        {safeNeoAnalysis}
                      </pre>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Empty result state */}
              {safeResult.reachableHosts === 0 && safeResult.arpEntries.length === 0 && safeResult.tracerouteHops.length === 0 && (
                <Card className="bg-card/30 border-dashed border-border">
                  <CardContent className="py-12 text-center">
                    <Shield className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-muted-foreground">No hosts found</h3>
                    <p className="text-sm text-muted-foreground/70 mt-2 max-w-md mx-auto">
                      No reachable hosts were discovered. Ensure the application is running on a machine connected to the target network, or try a different scan method.
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* Safe Scan History Panel */}
          {activeTab === "safe" && (
            <Card className="bg-card/50 border-primary/20">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    Safe Scan History
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 text-xs"
                    onClick={() => { setShowSafeHistory(!showSafeHistory); if (!showSafeHistory) refetchSafeHistory(); }}
                  >
                    {showSafeHistory ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    {showSafeHistory ? "Hide" : "Show"} History
                  </Button>
                </div>
                <CardDescription>Past passive scan sessions saved to database</CardDescription>
              </CardHeader>
              {showSafeHistory && (
                <CardContent className="p-0">
                  {!safeScanHistory || safeScanHistory.length === 0 ? (
                    <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                      No past safe scan sessions found. Run a Safe Scan to start building history.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/20">
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Target</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Method</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Intensity</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Hosts</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Reachable</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Duration</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Started</th>
                            <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {safeScanHistory.map((s) => (
                            <>
                              <tr
                                key={s.id}
                                className={`border-b border-border/50 hover:bg-muted/10 cursor-pointer transition-colors ${selectedHistorySessionId === s.id ? "bg-primary/5" : ""}`}
                                onClick={() => setSelectedHistorySessionId(selectedHistorySessionId === s.id ? null : s.id)}
                              >
                                <td className="px-4 py-2 font-mono text-xs">{s.target}</td>
                                <td className="px-4 py-2 text-xs text-muted-foreground">{METHOD_LABELS[s.method as SafeScanMethod] ?? s.method}</td>
                                <td className="px-4 py-2">
                                  <Badge variant="outline" className="text-xs capitalize">{s.intensity}</Badge>
                                </td>
                                <td className="px-4 py-2 text-xs text-muted-foreground">{s.totalHosts}</td>
                                <td className="px-4 py-2">
                                  <span className={`text-xs font-medium ${s.reachableHosts > 0 ? "text-emerald-400" : "text-muted-foreground"}`}>
                                    {s.reachableHosts}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-xs text-muted-foreground">{formatDuration(s.durationMs)}</td>
                                <td className="px-4 py-2 text-xs text-muted-foreground">{formatTime(s.startedAt)}</td>
                                <td className="px-4 py-2">
                                  {selectedHistorySessionId === s.id ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
                                </td>
                              </tr>
                              {selectedHistorySessionId === s.id && historicDevices && (
                                <tr className="bg-muted/5">
                                  <td colSpan={8} className="px-4 py-3">
                                    {historicDevices.length === 0 ? (
                                      <p className="text-xs text-muted-foreground">No devices recorded for this session.</p>
                                    ) : (
                                      <table className="w-full text-xs">
                                        <thead>
                                          <tr className="text-muted-foreground">
                                            <th className="text-left py-1 pr-4">IP</th>
                                            <th className="text-left py-1 pr-4">Hostname</th>
                                            <th className="text-left py-1 pr-4">MAC</th>
                                            <th className="text-left py-1 pr-4">TTL</th>
                                            <th className="text-left py-1 pr-4">RTT</th>
                                            <th className="text-left py-1 pr-4">OT Risk</th>
                                            <th className="text-left py-1">Risk Reason</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {historicDevices.map((d, i) => (
                                            <tr key={i} className="border-t border-border/30">
                                              <td className="py-1 pr-4 font-mono">{d.ip}</td>
                                              <td className="py-1 pr-4 text-muted-foreground">{d.hostname ?? "—"}</td>
                                              <td className="py-1 pr-4 font-mono text-muted-foreground">{d.mac ?? "—"}</td>
                                              <td className="py-1 pr-4 text-muted-foreground">{d.ttl ?? "—"}</td>
                                              <td className="py-1 pr-4">{d.rttMs != null ? `${d.rttMs}ms` : "—"}</td>
                                              <td className="py-1 pr-4">{riskBadge(d.riskScore as RiskLevel, d.riskReason)}</td>
                                              <td className="py-1 text-muted-foreground/70 text-xs max-w-xs truncate" title={d.riskReason ?? ""}>{d.riskReason ?? "—"}</td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    )}
                                  </td>
                                </tr>
                              )}
                            </>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          )}

          {/* Safe Mode empty state (no scan yet) */}
          {!safeResult && !startSafeScan.isPending && (
            <Card className="bg-card/30 border-dashed border-emerald-500/20">
              <CardContent className="py-16 text-center">
                <Shield className="h-12 w-12 text-emerald-500/30 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-muted-foreground">Ready for passive scan</h3>
                <p className="text-sm text-muted-foreground/70 mt-2 max-w-md mx-auto">
                  Configure the target and method above, then click <strong>Start Safe Scan</strong>.
                  This mode uses only passive techniques — safe to run on live OT/ICS networks.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {(Object.entries(METHOD_LABELS) as [SafeScanMethod, string][]).map(([k, v]) => (
                    <Badge key={k} variant="outline" className="text-xs border-emerald-500/20 text-emerald-400/70">{v}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
