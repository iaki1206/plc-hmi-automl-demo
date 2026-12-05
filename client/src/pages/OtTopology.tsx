import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Network,
  Wifi,
  WifiOff,
  Shield,
  ShieldAlert,
  Download,
  RefreshCw,
  Search,
  Activity,
  Eye,
  Scan,
  X,
  Map,
  Terminal,
  CheckCircle2,
  FolderOpen,
  Copy,
  Info,
  AlertTriangle,
  Zap,
  Radio,
  Bot,
  Loader2,
  CheckCircle,
  Server,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import PurdueTopologyCanvas from "../components/PurdueTopologyCanvas";
import BeaconScannerPanel from "../components/BeaconScannerPanel";

const HERMES_KEY = "hermes-hermes-secret-key-2026";
const API = "/api/hermes";

interface TopologyNode {
  id: number;
  ipAddress: string;
  macAddress?: string;
  hostname?: string;
  deviceType?: string;
  vendor?: string;
  protocol?: string;
  isAuthorized: boolean;
  isActive: boolean;
  firstSeen: string;
  lastSeen: string;
  riskScore?: number;
  operatingSystem?: string;
  connectedToSwitch?: string;
  switchPort?: string;
  segmentationRiskLevel?: "LOW" | "MEDIUM" | "HIGH";
}

interface ScanResult {
  ok: boolean;
  scan_target: string;
  hosts_found: number;
  assets_imported: number;
  assets_updated: number;
  duration_ms?: number;
  scanner_binary?: string;
  scanner_path?: string;
  hosts: any[];
}

interface StatusData {
  ok: boolean;
  system_status: string;
  open_incidents: number;
  critical: number;
  high: number;
  uptime_seconds: number;
}

async function hermesFetch(path: string) {
  const r = await fetch(`${API}${path}`, {
    headers: { "X-Hermes-Key": HERMES_KEY },
  });
  return r.json();
}

// Determine probe install path suggestions based on OS detection
function getInstallPaths() {
  return {
    linux: {
      installDir: "/opt/hermes",
      scriptPath: "/opt/hermes/ot_scanner.py",
      serviceFile: "/etc/systemd/system/hermes-probe.service",
      logFile: "/var/log/hermes/probe.log",
    },
    windows: {
      installDir: "C:\\ProgramData\\Hermes",
      scriptPath: "C:\\ProgramData\\Hermes\\ot_scanner.py",
      serviceKey: "HKLM\\SYSTEM\\CurrentControlSet\\Services\\HermesFlameProbe",
      logFile: "C:\\ProgramData\\Hermes\\logs\\probe.log",
    },
  };
}

function CopyBox({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 bg-muted/40 rounded-md px-3 py-2 group">
      <code className="text-xs font-mono text-foreground/80 flex-1 truncate">
        {value}
      </code>
      <button
        onClick={() => {
          navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
          toast.success(`${label} copied`);
        }}
        className="text-muted-foreground hover:text-primary transition-colors shrink-0"
        title={`Copy ${label}`}
      >
        {copied ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

export default function OtTopology() {
  const [nodes, setNodes] = useState<TopologyNode[]>([]);
  const [status, setStatus] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<
    "topology" | "canvas" | "scan" | "agent" | "nmap" | "safe" | "beacon"
  >("canvas");

  // ── nmap Scan state (from OT Scanner) ──
  const [nmapCidr, setNmapCidr] = useState("192.168.1.0/24");
  const [nmapPortProfile, setNmapPortProfile] = useState<
    "ot-common" | "full" | "stealth"
  >("ot-common");
  const [nmapTimeout, setNmapTimeout] = useState(120);
  const [nmapHermesAnalysis, setNmapHermesAnalysis] = useState<string | null>(
    null
  );
  const [nmapHermesLoading, setNmapHermesLoading] = useState(false);

  // ── Safe Mode state (from OT Scanner) ──
  const [safeTarget, setSafeTarget] = useState("192.168.1.0/24");
  const [safeMethod, setSafeMethod] = useState<
    "ping_sweep" | "arp_table" | "combined"
  >("combined");
  const [safeDelay, setSafeDelay] = useState(300);
  const [safeResult, setSafeResult] = useState<any | null>(null);
  const [safeHermesAnalysis, setSafeHermesAnalysis] = useState<string | null>(
    null
  );
  const [safeHermesLoading, setSafeHermesLoading] = useState(false);

  // Scan state
  const [scanTargets, setScanTargets] = useState<string[]>([]);
  const [scanTargetInput, setScanTargetInput] = useState("");
  const [scanPorts, setScanPorts] = useState(
    "21,80,102,443,502,2404,4840,20000,44818,47808"
  );
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [agentOs, setAgentOs] = useState<"linux" | "windows">("linux");
  // Edge Agent confirmation gate
  const [confirmAgentInstall, setConfirmAgentInstall] = useState(false);
  // Connected agents (probe IDs that have reported in)
  const [connectedAgents, setConnectedAgents] = useState<any[]>([]);

  const paths = getInstallPaths();

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [topologyRes, statusRes, agentsRes] = await Promise.all([
        hermesFetch("/topology"),
        fetch(`${API}/status`).then(r => r.json()),
        hermesFetch("/agents").catch(() => ({ ok: false, agents: [] })),
      ]);
      if (topologyRes.ok) setNodes(topologyRes.nodes ?? []);
      if (statusRes.ok) setStatus(statusRes);
      if (agentsRes.ok) setConnectedAgents(agentsRes.agents ?? []);
      setLastRefresh(new Date());
    } catch (e) {
      console.error("OT Topology fetch failed:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, [refresh]);

  const addTarget = (raw: string) => {
    const val = raw.trim().replace(/\s+/g, "");
    if (!val) return;
    if (!/^[0-9a-zA-Z./,\-:]+$/.test(val)) {
      toast.error("Invalid target format");
      return;
    }
    if (scanTargets.includes(val)) {
      toast.info("Already in list");
      return;
    }
    setScanTargets(prev => [...prev, val]);
    setScanTargetInput("");
  };

  const removeTarget = (t: string) =>
    setScanTargets(prev => prev.filter(x => x !== t));

  const runScan = async () => {
    let targetsToScan = [...scanTargets];
    const inputVal = scanTargetInput.trim().replace(/\s+/g, "");
    if (inputVal) {
      if (/^[0-9a-zA-Z./,\-:]+$/.test(inputVal)) {
        if (!targetsToScan.includes(inputVal)) {
          targetsToScan.push(inputVal);
          setScanTargets(prev => [...prev, inputVal]);
        }
        setScanTargetInput("");
      } else {
        toast.error("Invalid target format in input");
        if (targetsToScan.length === 0) return;
      }
    }

    if (targetsToScan.length === 0) {
      toast.error("Add at least one target");
      return;
    }
    setScanError(null);
    setScanResult(null);
    setScanning(true);
    const allHosts: any[] = [];
    let totalImported = 0;
    let totalUpdated = 0;
    let lastErr: string | null = null;
    let scannerPath = "";
    let totalMs = 0;

    for (const t of targetsToScan) {
      try {
        const t0 = Date.now();
        const res = await fetch(`${API}/scan`, {
          method: "POST",
          headers: {
            "X-Hermes-Key": HERMES_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            target: t,
            ports: scanPorts,
            mode: "ot-safe",
          }),
        });
        const data = await res.json();
        totalMs += Date.now() - t0;
        if (data.ok) {
          allHosts.push(...(data.hosts ?? []));
          totalImported += data.assets_imported ?? 0;
          totalUpdated += data.assets_updated ?? 0;
          if (data.scanner_path) scannerPath = data.scanner_path;
        } else {
          lastErr = `${t}: ${data.error ?? "failed"}`;
        }
      } catch (e: any) {
        lastErr = `${t}: ${e?.message}`;
      }
    }
    setScanning(false);
    if (lastErr && allHosts.length === 0) {
      setScanError(lastErr);
    } else {
      setScanResult({
        ok: true,
        scan_target: targetsToScan.join(", "),
        hosts_found: allHosts.length,
        assets_imported: totalImported,
        assets_updated: totalUpdated,
        duration_ms: totalMs,
        scanner_path: scannerPath,
        hosts: allHosts,
      });
      if (lastErr) toast.warning(`Some targets failed: ${lastErr}`);
      refresh();
    }
  };

  const filteredNodes = nodes.filter(
    n =>
      n.ipAddress.includes(search) ||
      (n.macAddress ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (n.hostname ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (n.deviceType ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const authorizedCount = nodes.filter(n => n.isAuthorized).length;
  const activeCount = nodes.filter(n => n.isActive).length;
  const anomalyCount = nodes.filter(n => (n.riskScore ?? 0) > 5).length;

  const getRiskColor = (score: number = 0) => {
    if (score >= 8) return "bg-red-500/10 text-red-400 border-red-500/30";
    if (score >= 5)
      return "bg-orange-500/10 text-orange-400 border-orange-500/30";
    if (score >= 2)
      return "bg-yellow-500/10 text-yellow-400 border-yellow-500/30";
    return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
  };

  const getSegmentRiskColor = (level?: string) => {
    if (level === "HIGH") return "bg-red-500/10 text-red-400 border-red-500/30";
    if (level === "MEDIUM")
      return "bg-orange-500/10 text-orange-400 border-orange-500/30";
    return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("en-GB");
    } catch {
      return iso;
    }
  };

  const currentPaths = agentOs === "linux" ? paths.linux : paths.windows;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <Network className="h-8 w-8 text-primary" />
            OT Network Topology
          </h1>
          <p className="text-muted-foreground mt-1">
            Live map of the industrial network — data collected by Edge Agents
            deployed on-premise
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Updated: {lastRefresh.toLocaleTimeString("en-GB")}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <a href="/api/hermes/download/probe" download="hermes-agent.py">
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="h-4 w-4" />
              Download Agent
            </Button>
          </a>
          <Button
            size="sm"
            className="gap-2"
            onClick={() => setActiveTab("scan")}
          >
            <Scan className="h-4 w-4" />
            Scan Network
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Total Nodes
                </p>
                <p className="text-3xl font-bold text-foreground mt-1">
                  {nodes.length}
                </p>
              </div>
              <Network className="h-8 w-8 text-primary opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Active
                </p>
                <p className="text-3xl font-bold text-emerald-400 mt-1">
                  {activeCount}
                </p>
              </div>
              <Wifi className="h-8 w-8 text-emerald-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Authorized
                </p>
                <p className="text-3xl font-bold text-blue-400 mt-1">
                  {authorizedCount}
                </p>
              </div>
              <Shield className="h-8 w-8 text-blue-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20 bg-red-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  High Risk
                </p>
                <p className="text-3xl font-bold text-red-400 mt-1">
                  {anomalyCount}
                </p>
              </div>
              <ShieldAlert className="h-8 w-8 text-red-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hermes Status bar */}
      {status && (
        <Card className="border-border/40">
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Activity
                  className={`h-4 w-4 ${status.system_status === "OPERATIONAL" ? "text-emerald-400" : "text-yellow-400"}`}
                />
                <span className="text-muted-foreground">Hermes:</span>
                <Badge
                  className={
                    status.system_status === "OPERATIONAL"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
                  }
                >
                  {status.system_status}
                </Badge>
              </div>
              <span className="text-muted-foreground">
                Open Incidents:{" "}
                <strong className="text-foreground">
                  {status.open_incidents}
                </strong>
              </span>
              <span className="text-muted-foreground">
                Critical:{" "}
                <strong className="text-red-400">{status.critical}</strong>
              </span>
              <span className="text-muted-foreground">
                High: <strong className="text-orange-400">{status.high}</strong>
              </span>
              <span className="text-muted-foreground ml-auto">
                Uptime: {Math.floor(status.uptime_seconds / 3600)}h{" "}
                {Math.floor((status.uptime_seconds % 3600) / 60)}m
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border/40 flex-wrap">
        <button
          onClick={() => setActiveTab("canvas")}
          className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "canvas"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Map className="h-4 w-4 inline mr-2" />
          Visual Map
        </button>
        <button
          onClick={() => setActiveTab("topology")}
          className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "topology"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Network className="h-4 w-4 inline mr-2" />
          Network Nodes ({nodes.length})
        </button>
        {/* Agentless Scan — nothing installed on devices */}
        <button
          onClick={() => setActiveTab("scan")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "scan"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Scan className="h-4 w-4" />
          Agentless Scan
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            No install
          </span>
        </button>
        {/* nmap Active Scanner */}
        <button
          onClick={() => setActiveTab("nmap")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "nmap"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Scan className="h-4 w-4" />
          nmap Scan
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">
            Active
          </span>
        </button>
        {/* OT-Safe Passive Scanner */}
        <button
          onClick={() => setActiveTab("safe")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "safe"
              ? "bg-emerald-500/10 text-emerald-400 border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Shield className="h-4 w-4" />
          OT-Safe Scan
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            Passive
          </span>
        </button>
        {/* Edge Agent — requires installation on OT host */}
        <button
          onClick={() => setActiveTab("agent")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "agent"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Radio className="h-4 w-4" />
          Edge Agent Monitoring
          {connectedAgents.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">
              {connectedAgents.length} online
            </span>
          )}
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
            Requires install
          </span>
        </button>
        <button
          onClick={() => setActiveTab("beacon")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
            activeTab === "beacon"
              ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Radio className="h-4 w-4" />
          Beacon Scan
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">
            On-prem
          </span>
        </button>
      </div>

      {/* ── Visual Canvas Tab ──────────────────────────────────────────── */}
      {activeTab === "canvas" && (
        <Card>
          <CardHeader>
            <CardTitle>Purdue Model — Interactive Topology</CardTitle>
            <CardDescription>
              Level 0–3 network view with anomaly pulses. Scroll to zoom · Drag
              to pan · Click node for details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PurdueTopologyCanvas nodes={nodes} />
          </CardContent>
        </Card>
      )}

      {/* ── Network Nodes Tab ──────────────────────────────────────────── */}
      {activeTab === "topology" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Device Map — OT Network</CardTitle>
                <CardDescription>
                  Nodes auto-discovered by Edge Agents via passive ARP table
                  monitoring and protocol probing
                </CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search IP, MAC, hostname..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <RefreshCw className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredNodes.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>IP Address</TableHead>
                    <TableHead>MAC / Vendor</TableHead>
                    <TableHead>Hostname</TableHead>
                    <TableHead>Device Type</TableHead>
                    <TableHead>Protocol</TableHead>
                    <TableHead>Connected Switch</TableHead>
                    <TableHead>Seg. Risk</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Last Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredNodes.map(node => (
                    <TableRow key={node.id}>
                      <TableCell className="font-mono text-sm text-primary">
                        {node.ipAddress}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-mono">
                          {node.macAddress ?? "—"}
                        </span>
                        {node.vendor && (
                          <span className="text-muted-foreground ml-1 block text-[10px]">
                            {node.vendor}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {node.hostname ?? "—"}
                      </TableCell>
                      <TableCell>
                        {node.deviceType ? (
                          <Badge variant="outline">{node.deviceType}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            Unknown
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {node.protocol ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {node.connectedToSwitch ? (
                          <span>
                            {node.connectedToSwitch}
                            {node.switchPort && (
                              <span className="text-primary ml-1">
                                :{node.switchPort}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={getSegmentRiskColor(
                            node.segmentationRiskLevel
                          )}
                        >
                          {node.segmentationRiskLevel ?? "LOW"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {node.isActive ? (
                          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 gap-1">
                            <Wifi className="h-3 w-3" /> Active
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-500/10 text-gray-400 border-gray-500/30 gap-1">
                            <WifiOff className="h-3 w-3" /> Offline
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={getRiskColor(node.riskScore)}>
                          {(node.riskScore ?? 0).toFixed(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(node.lastSeen)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-16 space-y-4">
                <Network className="h-12 w-12 text-muted-foreground mx-auto opacity-50" />
                <div>
                  <p className="text-muted-foreground font-medium">
                    No topology discovered yet
                  </p>
                  <p className="text-muted-foreground/60 text-sm mt-1">
                    Deploy an Edge Agent on an OT system, or run an OT-Safe
                    Discovery Scan.
                  </p>
                </div>
                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => setActiveTab("agent")}
                  >
                    <Terminal className="h-4 w-4" />
                    Deploy Edge Agent
                  </Button>
                  <Button
                    className="gap-2"
                    onClick={() => setActiveTab("scan")}
                  >
                    <Scan className="h-4 w-4" />
                    Run Discovery Scan
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Agentless Scan Tab ──────────────────────────────────────────── */}
      {activeTab === "beacon" && <BeaconScannerPanel />}

      {activeTab === "scan" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scan className="h-5 w-5 text-primary" />
              Agentless Discovery Scan
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                ✓ No installation required
              </span>
            </CardTitle>
            <CardDescription>
              Full TCP connect scan — no SYN half-open packets. Targets probed
              one at a time with 20–50 ms inter-host delay to protect legacy PLC
              and RTU devices. Results are automatically imported into Asset
              Inventory and the Physical Topology map.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* ── How this works callout ─── */}
            <div className="flex items-start gap-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
                <Zap className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-sm">
                <p className="font-semibold text-emerald-400">
                  Nothing is installed on your devices
                </p>
                <p className="mt-1 text-muted-foreground">
                  This scan runs entirely from the{" "}
                  <strong className="text-foreground">Hermes server</strong>. It
                  connects to target IPs over your existing network using
                  standard TCP — exactly like a browser opening a webpage. No
                  agent, no script, no changes are made to any device on your OT
                  network.
                </p>
                <p className="mt-2 text-muted-foreground/70 text-xs">
                  Use this for one-time discovery, periodic audits, or detecting
                  new unauthorized devices. For continuous 24/7 monitoring
                  without repeated scans, see the{" "}
                  <button
                    onClick={() => setActiveTab("agent")}
                    className="text-primary underline underline-offset-2"
                  >
                    Edge Agent Monitoring
                  </button>{" "}
                  tab.
                </p>
              </div>
            </div>

            {/* ── Target Manager ─────────────────────────────── */}
            <div className="space-y-3">
              <label className="text-sm font-semibold">Scan Targets</label>
              <div className="min-h-[52px] flex flex-wrap gap-2 p-3 rounded-lg border border-border/60 bg-muted/10 focus-within:border-primary/40 transition-colors">
                {scanTargets.length === 0 && !scanTargetInput && (
                  <span className="text-sm text-muted-foreground/40 self-center">
                    Add IPs or subnets to scan…
                  </span>
                )}
                {scanTargets.map(t => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-primary/10 border border-primary/25 text-primary"
                  >
                    {t}
                    <button
                      onClick={() => removeTarget(t)}
                      className="opacity-60 hover:opacity-100 hover:text-destructive transition-colors"
                      title="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  className="flex-1 min-w-[220px] bg-transparent text-sm font-mono outline-none placeholder:text-muted-foreground/40"
                  placeholder={
                    scanTargets.length === 0
                      ? "e.g. 192.168.1.50 or 10.0.0.0/24"
                      : "Add another target…"
                  }
                  value={scanTargetInput}
                  onChange={e => setScanTargetInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTarget(scanTargetInput);
                    }
                    if (
                      e.key === "Backspace" &&
                      !scanTargetInput &&
                      scanTargets.length > 0
                    )
                      removeTarget(scanTargets[scanTargets.length - 1]);
                  }}
                  onBlur={() => {
                    if (scanTargetInput.trim()) addTarget(scanTargetInput);
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted-foreground font-medium">
                  Quick add:
                </span>
                {[
                  { label: "192.168.1.0/24", tip: "Home / small office" },
                  { label: "192.168.0.0/24", tip: "Alt home subnet" },
                  { label: "10.0.0.0/24", tip: "Corporate subnet" },
                  { label: "10.10.10.0/24", tip: "OT/ICS zone" },
                  { label: "172.16.0.0/24", tip: "DMZ / SCADA segment" },
                ].map(({ label, tip }) => (
                  <button
                    key={label}
                    title={tip}
                    onClick={() => addTarget(label)}
                    disabled={scanTargets.includes(label)}
                    className="px-2 py-0.5 text-[11px] font-mono rounded border border-border/50 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    + {label}
                  </button>
                ))}
                {scanTargets.length > 0 && (
                  <button
                    onClick={() => setScanTargets([])}
                    className="px-2 py-0.5 text-[11px] rounded border border-destructive/30 text-destructive/70 hover:border-destructive hover:text-destructive transition-colors ml-auto"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Accepted: single IP · CIDR (192.168.1.0/24) · range
                (10.0.0.1-50) · hostname &nbsp;·&nbsp; Multiple targets scanned
                sequentially.
              </p>
            </div>

            {/* ── OT Ports ───────────────────────────────────── */}
            <div className="space-y-2">
              <label className="text-sm font-medium">OT/ICS Target Ports</label>
              <Input
                value={scanPorts}
                onChange={e => setScanPorts(e.target.value)}
                placeholder="21,80,102,443,502,2404,4840,20000,44818,47808"
              />
              <p className="text-xs text-muted-foreground">
                FTP(21) · HTTP(80/443) · S7comm(102) · Modbus(502) · IEC
                60870(2404) · OPC-UA(4840) · DNP3(20000) · EtherNet/IP(44818)
              </p>
            </div>

            {/* OT Safety Notice */}
            <div className="flex items-start gap-3 bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
              <Info className="h-5 w-5 text-blue-400 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-blue-400">
                  OT Safety — Full TCP Connect Mode
                </p>
                <p className="text-muted-foreground mt-1">
                  This scanner uses only full TCP handshakes (connect + FIN). No
                  SYN-only half-open packets are sent. Targets are probed
                  strictly one port at a time per IP, with a configurable
                  inter-host delay (default 30 ms) to avoid overwhelming legacy
                  PLCs, RTUs, and HMIs.
                </p>
              </div>
            </div>

            {/* Operational Security Warning */}
            <div className="flex items-start gap-3 bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-4">
              <ShieldAlert className="h-5 w-5 text-yellow-400 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-yellow-400">
                  Operational Security Notice
                </p>
                <p className="text-muted-foreground mt-1">
                  Even passive TCP connect scans generate network traffic. Only
                  scan networks you own or have explicit written authorization
                  to test. Scan during maintenance windows for sensitive
                  production OT segments.
                </p>
              </div>
            </div>

            <Button
              onClick={runScan}
              disabled={
                scanning ||
                (scanTargets.length === 0 && !scanTargetInput.trim())
              }
              className="gap-2 w-full md:w-auto"
            >
              {scanning ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Scanning{" "}
                  {scanTargets.length + (scanTargetInput.trim() ? 1 : 0)} target
                  {scanTargets.length + (scanTargetInput.trim() ? 1 : 0) > 1
                    ? "s"
                    : ""}
                  …
                </>
              ) : (
                <>
                  <Scan className="h-4 w-4" /> Launch OT-Safe Scan (
                  {scanTargets.length + (scanTargetInput.trim() ? 1 : 0)} target
                  {scanTargets.length + (scanTargetInput.trim() ? 1 : 0) !== 1
                    ? "s"
                    : ""}
                  )
                </>
              )}
            </Button>

            {/* Error */}
            {scanError && (
              <div className="flex items-start gap-3 bg-red-500/5 border border-red-500/20 rounded-lg p-4">
                <X className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-red-400">Scan Failed</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {scanError}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Make sure the OT Scanner Agent is deployed and reachable,
                    and the target subnet is accessible from this server.
                  </p>
                </div>
              </div>
            )}

            {/* Scan stats */}
            {scanResult && (
              <div className="space-y-4">
                {/* Scanner path display */}
                {scanResult.scanner_path && (
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-emerald-400 mb-1">
                        Agent Executed From
                      </p>
                      <code className="text-xs font-mono text-foreground/80 truncate block">
                        {scanResult.scanner_path}
                      </code>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Hosts Found",
                      value: scanResult.hosts_found,
                      color: "text-primary",
                    },
                    {
                      label: "Assets Imported",
                      value: scanResult.assets_imported,
                      color: "text-emerald-400",
                    },
                    {
                      label: "Assets Updated",
                      value: scanResult.assets_updated,
                      color: "text-blue-400",
                    },
                    {
                      label: "Duration",
                      value: scanResult.duration_ms
                        ? `${(scanResult.duration_ms / 1000).toFixed(1)}s`
                        : "—",
                      color: "text-yellow-400",
                    },
                  ].map(({ label, value, color }) => (
                    <div
                      key={label}
                      className="bg-muted/30 rounded-lg p-3 text-center"
                    >
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className={`text-sm font-bold ${color} mt-1 truncate`}>
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                {scanResult.hosts.length > 0 && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>IP Address</TableHead>
                        <TableHead>MAC / Vendor</TableHead>
                        <TableHead>Operating System</TableHead>
                        <TableHead>Open Ports &amp; Services</TableHead>
                        <TableHead>Protocol Discovery</TableHead>
                        <TableHead>Device Class</TableHead>
                        <TableHead>Seg. Risk</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scanResult.hosts.map((h: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-sm text-primary">
                            {h.ip}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono">{h.mac ?? "—"}</span>
                            {(h.vendor || h.osVendor) && (
                              <span className="text-muted-foreground ml-1">
                                ({h.vendor ?? h.osVendor})
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[160px] truncate">
                            {h.osName ?? "—"}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {h.ports?.map((p: any) => (
                                <div key={p.port} className="text-center">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-mono block"
                                  >
                                    {p.port}/{p.service ?? "?"}
                                  </Badge>
                                  {p.version && (
                                    <span className="text-[9px] text-muted-foreground block">
                                      {p.version}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {h.protocols?.length ? (
                              <div className="space-y-0.5">
                                {h.protocols.map((pr: any) => (
                                  <div key={pr.name}>
                                    <span className="font-mono text-[10px] text-primary">
                                      {pr.name}:
                                    </span>
                                    <span className="text-[10px] text-muted-foreground ml-1 truncate max-w-[200px] inline-block align-bottom">
                                      {pr.detail}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {h.ports?.some((p: any) =>
                                [
                                  "502",
                                  "102",
                                  "44818",
                                  "20000",
                                  "2404",
                                  "34962",
                                ].includes(String(p.port))
                              )
                                ? "PLC / RTU"
                                : "Network"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={getSegmentRiskColor(
                                h.segmentationRiskLevel
                              )}
                            >
                              {h.segmentationRiskLevel ?? "LOW"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Edge Agent Monitoring Tab ──────────────────────────────────── */}
      {activeTab === "agent" && (
        <div className="space-y-4">
          {/* ── Connected Agents panel ────────────────────────────────── */}
          <Card className="border-blue-500/20 bg-blue-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Radio className="h-4 w-4 text-blue-400" />
                Connected Edge Agents
                {connectedAgents.length > 0 && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    {connectedAgents.length} reporting
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {connectedAgents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No Edge Agents have reported in yet. Follow the installation
                  steps below to deploy your first agent.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Probe ID / Hostname</TableHead>
                      <TableHead>Last Seen</TableHead>
                      <TableHead>Readings</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {connectedAgents.map((a: any) => {
                      const lastSeen = new Date(a.lastSeen);
                      const minsAgo = Math.floor(
                        (Date.now() - lastSeen.getTime()) / 60000
                      );
                      const online = minsAgo < 5;
                      return (
                        <TableRow key={a.probeId}>
                          <TableCell className="font-mono text-sm text-primary">
                            {a.probeId}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {lastSeen.toLocaleString("en-GB")}
                          </TableCell>
                          <TableCell className="text-sm">
                            {a.count ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={
                                online
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
                              }
                            >
                              {online ? "● Online" : `${minsAgo}m ago`}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* ── Installation requires confirmation gate ────────────────── */}
          {!confirmAgentInstall ? (
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="pt-6 pb-6">
                <div className="flex flex-col items-center text-center gap-4 max-w-lg mx-auto">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15">
                    <AlertTriangle className="h-6 w-6 text-amber-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-amber-400 text-lg">
                      This action installs software on an OT host
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      The Edge Agent is a Python script that runs{" "}
                      <strong className="text-foreground">
                        permanently in the background
                      </strong>{" "}
                      on a machine inside your OT network. Unlike the Agentless
                      Scan, this requires you to copy and execute commands on a
                      device you choose.
                    </p>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Only proceed if you have{" "}
                      <strong className="text-foreground">
                        explicit authorization
                      </strong>{" "}
                      to install software on the target host and have completed
                      a change-management request for your OT segment.
                    </p>
                  </div>
                  <div className="flex gap-3 mt-2">
                    <Button
                      variant="outline"
                      onClick={() => setActiveTab("scan")}
                      className="gap-2"
                    >
                      <Scan className="h-4 w-4" />
                      Use Agentless Scan instead
                    </Button>
                    <Button
                      onClick={() => setConfirmAgentInstall(true)}
                      className="gap-2 bg-amber-500 hover:bg-amber-600 text-black font-semibold"
                    >
                      <CheckCircle2 className="h-4 w-4" />I understand — show
                      install steps
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* OS selector */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Terminal className="h-5 w-5 text-primary" />
                    Edge Agent — Permanent Monitoring
                    <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      ⚠ Requires installation on OT host
                    </span>
                  </CardTitle>
                  <CardDescription>
                    The Hermes Edge Agent is a zero-dependency Python script you
                    install directly on a machine inside the OT network segment.
                    It passively monitors ARP tables, probes OT protocols, and
                    performs SNMP topology walks — then reports results back to
                    Hermes over HTTPS every 30 seconds.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* OS Tab buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAgentOs("linux")}
                      className={`px-4 py-2 text-sm font-medium rounded-md border transition-colors ${agentOs === "linux" ? "bg-primary/10 text-primary border-primary/40" : "border-border/40 text-muted-foreground hover:text-foreground"}`}
                    >
                      🐧 Linux / Raspberry Pi
                    </button>
                    <button
                      onClick={() => setAgentOs("windows")}
                      className={`px-4 py-2 text-sm font-medium rounded-md border transition-colors ${agentOs === "windows" ? "bg-primary/10 text-primary border-primary/40" : "border-border/40 text-muted-foreground hover:text-foreground"}`}
                    >
                      🪟 Windows
                    </button>
                  </div>

                  {/* Install Paths Info Box */}
                  <div className="rounded-lg border border-border/40 bg-muted/10 divide-y divide-border/30">
                    <div className="px-4 py-3 flex items-center gap-2">
                      <FolderOpen className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm font-semibold">
                        Installation Paths (
                        {agentOs === "linux" ? "Linux" : "Windows"})
                      </span>
                    </div>
                    <div className="px-4 py-3 space-y-2">
                      <div>
                        <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide font-medium">
                          Install Directory
                        </p>
                        <CopyBox
                          value={currentPaths.installDir}
                          label="Install Directory"
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide font-medium">
                          Agent Script Path
                        </p>
                        <CopyBox
                          value={currentPaths.scriptPath}
                          label="Script Path"
                        />
                      </div>
                      {"serviceFile" in currentPaths && (
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide font-medium">
                            Systemd Service File
                          </p>
                          <CopyBox
                            value={currentPaths.serviceFile}
                            label="Service File"
                          />
                        </div>
                      )}
                      {"serviceKey" in currentPaths && (
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide font-medium">
                            Windows Service Registry Key
                          </p>
                          <CopyBox
                            value={currentPaths.serviceKey}
                            label="Registry Key"
                          />
                        </div>
                      )}
                      <div>
                        <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide font-medium">
                          Log File
                        </p>
                        <CopyBox
                          value={currentPaths.logFile}
                          label="Log File"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Step-by-step install */}
                  {agentOs === "linux" ? (
                    <div className="space-y-4">
                      <p className="text-sm font-semibold">
                        Quick Install — Linux
                      </p>
                      <div className="space-y-3">
                        {[
                          {
                            step: "1",
                            label:
                              "Create install directory and download agent",
                            code: `sudo mkdir -p /opt/hermes
sudo curl -o /opt/hermes/ot_scanner.py https://hermes.tech/api/hermes/download/probe
sudo chmod +x /opt/hermes/ot_scanner.py`,
                          },
                          {
                            step: "2",
                            label: "Configure environment variables",
                            code: `sudo tee /opt/hermes/.env > /dev/null <<EOF
HERMES_SERVER=https://hermes.tech
HERMES_KEY=hermes-hermes-secret-key-2026
PROBE_ID=$(hostname)
HERMES_IFACE=eth0
INTERVAL=30
EOF`,
                          },
                          {
                            step: "3",
                            label: "Create systemd service for auto-start",
                            code: `sudo tee /etc/systemd/system/hermes-probe.service > /dev/null <<EOF
[Unit]
Description=Hermes Edge Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/hermes
EnvironmentFile=/opt/hermes/.env
ExecStart=/usr/bin/python3 /opt/hermes/ot_scanner.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now hermes-probe`,
                          },
                          {
                            step: "4",
                            label:
                              "Verify the agent is running and sending data",
                            code: `# Check service status
sudo systemctl status hermes-probe

# Tail live logs
sudo journalctl -u hermes-probe -f

# Log file location
tail -f /var/log/hermes/probe.log`,
                          },
                        ].map(({ step, label, code }) => (
                          <div
                            key={step}
                            className="rounded-lg border border-border/40 bg-muted/5 overflow-hidden"
                          >
                            <div className="flex items-center gap-3 px-4 py-2 bg-muted/20 border-b border-border/30">
                              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                                {step}
                              </span>
                              <span className="text-sm font-medium">
                                {label}
                              </span>
                            </div>
                            <div className="relative">
                              <pre className="text-xs font-mono text-foreground/80 p-4 overflow-x-auto whitespace-pre">
                                {code}
                              </pre>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(code);
                                  toast.success("Command copied");
                                }}
                                className="absolute top-2 right-2 p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-muted/40 transition-colors"
                                title="Copy command"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-sm font-semibold">
                        Quick Install — Windows (PowerShell as Administrator)
                      </p>
                      <div className="space-y-3">
                        {[
                          {
                            step: "1",
                            label:
                              "Create install directory and download agent",
                            code: `New-Item -ItemType Directory -Force -Path "C:\\ProgramData\\Hermes"
Invoke-WebRequest -Uri "https://hermes.tech/api/hermes/download/probe" \`
  -OutFile "C:\\ProgramData\\Hermes\\ot_scanner.py"`,
                          },
                          {
                            step: "2",
                            label: "Create configuration file",
                            code: `@"
HERMES_SERVER=https://hermes.tech
HERMES_KEY=hermes-hermes-secret-key-2026
PROBE_ID=$env:COMPUTERNAME
INTERVAL=30
"@ | Out-File -FilePath "C:\\ProgramData\\Hermes\\.env" -Encoding UTF8`,
                          },
                          {
                            step: "3",
                            label:
                              "Register as a Windows Service (NSSM recommended)",
                            code: `# Download NSSM (Non-Sucking Service Manager)
Invoke-WebRequest -Uri "https://nssm.cc/release/nssm-2.24.zip" -OutFile "$env:TEMP\\nssm.zip"
Expand-Archive "$env:TEMP\\nssm.zip" -DestinationPath "$env:TEMP\\nssm"
Copy-Item "$env:TEMP\\nssm\\nssm-2.24\\win64\\nssm.exe" "C:\\ProgramData\\Hermes\\"

# Install service
C:\\ProgramData\\Hermes\\nssm.exe install HermesFlameProbe python.exe \`
  "C:\\ProgramData\\Hermes\\ot_scanner.py"
C:\\ProgramData\\Hermes\\nssm.exe start HermesFlameProbe`,
                          },
                          {
                            step: "4",
                            label: "Verify the agent is running",
                            code: `# Check service status
Get-Service -Name HermesFlameProbe

# View live log
Get-Content "C:\\ProgramData\\Hermes\\logs\\probe.log" -Wait -Tail 20`,
                          },
                        ].map(({ step, label, code }) => (
                          <div
                            key={step}
                            className="rounded-lg border border-border/40 bg-muted/5 overflow-hidden"
                          >
                            <div className="flex items-center gap-3 px-4 py-2 bg-muted/20 border-b border-border/30">
                              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                                {step}
                              </span>
                              <span className="text-sm font-medium">
                                {label}
                              </span>
                            </div>
                            <div className="relative">
                              <pre className="text-xs font-mono text-foreground/80 p-4 overflow-x-auto whitespace-pre">
                                {code}
                              </pre>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(code);
                                  toast.success("Command copied");
                                }}
                                className="absolute top-2 right-2 p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-muted/40 transition-colors"
                                title="Copy command"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Download button */}
                  <div className="flex items-center gap-4 pt-2 border-t border-border/40">
                    <a
                      href="/api/hermes/download/probe"
                      download="hermes-agent.py"
                    >
                      <Button className="gap-2">
                        <Download className="h-4 w-4" />
                        Download Agent Script
                      </Button>
                    </a>
                    <div className="text-xs text-muted-foreground">
                      <p>
                        Requires Python 3.8+ · Zero external package
                        dependencies
                      </p>
                      <p className="text-muted-foreground/60 mt-0.5">
                        Works on Raspberry Pi, Ubuntu, Debian, Windows Server,
                        Windows 10/11
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Passive monitoring info */}
              <Card className="border-emerald-500/20 bg-emerald-500/5">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <Eye className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <p className="font-medium text-emerald-400">
                        Passive Monitoring Mode
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Once installed, the Edge Agent runs continuously in the
                        background. It passively reads the local ARP table,
                        listens to LLDP/CDP announcements, and performs
                        lightweight SNMP topology walks on managed switches —
                        without generating any harmful traffic toward field
                        devices. Data is reported to Hermes via HTTPS every 30
                        seconds.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
      {/* ── nmap Active Scan Tab ─────────────────────────────────────── */}
      {activeTab === "nmap" && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-blue-500/10 border border-blue-500/30">
            <Scan className="h-5 w-5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-blue-400">
                Active nmap Scanner
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Scans a CIDR range using nmap — discovers IP, MAC, OS, open
                ports, firmware. Requires nmap installed on the server.
                <strong className="text-foreground">
                  {" "}
                  Not safe for live ICS/OT — use OT-Safe tab for passive
                  discovery.
                </strong>
              </p>
            </div>
          </div>

          <Card className="bg-card/50 border-primary/20">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Scan className="h-4 w-4 text-primary" />
                Configure nmap Scan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Target CIDR
                  </label>
                  <Input
                    value={nmapCidr}
                    onChange={e => setNmapCidr(e.target.value)}
                    placeholder="192.168.1.0/24"
                    className="font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Port Profile
                  </label>
                  <Select
                    value={nmapPortProfile}
                    onValueChange={v => setNmapPortProfile(v as any)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ot-common">
                        OT Common (102, 502, 2404, 44818…)
                      </SelectItem>
                      <SelectItem value="stealth">
                        Stealth (SYN scan)
                      </SelectItem>
                      <SelectItem value="full">Full (all ports)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Timeout (s)
                  </label>
                  <Input
                    type="number"
                    value={nmapTimeout}
                    onChange={e =>
                      setNmapTimeout(parseInt(e.target.value) || 120)
                    }
                    min={30}
                    max={600}
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={async () => {
                    if (!nmapCidr.trim()) {
                      toast.error("Enter a CIDR range");
                      return;
                    }
                    setNmapHermesAnalysis(null);
                    setScanning(true);
                    setScanError(null);
                    setScanResult(null);
                    try {
                      const res = await fetch(`${API}/scan`, {
                        method: "POST",
                        headers: {
                          "X-Hermes-Key": HERMES_KEY,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          target: nmapCidr.trim(),
                          ports: scanPorts,
                          mode: nmapPortProfile,
                          timeoutSeconds: nmapTimeout,
                        }),
                      });
                      const data = await res.json();
                      if (data.ok) {
                        setScanResult({
                          ok: true,
                          scan_target: nmapCidr,
                          hosts_found: data.hosts?.length ?? 0,
                          assets_imported: data.assets_imported ?? 0,
                          assets_updated: data.assets_updated ?? 0,
                          duration_ms: data.duration_ms,
                          scanner_path: data.scanner_path,
                          hosts: data.hosts ?? [],
                        });
                        toast.success(
                          `nmap scan complete — ${data.hosts?.length ?? 0} host(s) found`
                        );
                        refresh();
                      } else {
                        setScanError(data.error ?? "Scan failed");
                      }
                    } catch (e: any) {
                      setScanError(e?.message);
                    } finally {
                      setScanning(false);
                    }
                  }}
                  disabled={scanning}
                  className="gap-2 bg-primary hover:bg-primary/90"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning…
                    </>
                  ) : (
                    <>
                      <Scan className="h-4 w-4" />
                      Start nmap Scan
                    </>
                  )}
                </Button>
                {scanResult && scanResult.hosts.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={nmapHermesLoading}
                    onClick={async () => {
                      setNmapHermesLoading(true);
                      const summary = scanResult.hosts
                        .map(
                          (h: any) =>
                            `IP: ${h.ip ?? h.ipAddress} | OS: ${h.osName ?? "N/A"} | Ports: ${(h.openPorts ?? []).map((p: any) => p.port + "/" + p.service).join(", ")}`
                        )
                        .join("\n");
                      try {
                        const res = await fetch("/api/hermes/automl-insight", {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            "x-hermes-key": HERMES_KEY,
                          },
                          body: JSON.stringify({
                            sessionId: 0,
                            prompt: `Analyse OT network scan results:\n${summary}\n\nIdentify: exposed OT devices, segmentation issues, vulnerable ports, MITRE ATT&CK for ICS techniques, hardening actions.`,
                          }),
                        });
                        const json = await res.json();
                        setNmapHermesAnalysis(
                          json?.insight ??
                            json?.error ??
                            "Hermes Agent unavailable"
                        );
                        if (json?.insight)
                          toast.success("Hermes analysis ready");
                      } catch (e: any) {
                        setNmapHermesAnalysis("Could not reach Hermes Agent");
                      } finally {
                        setNmapHermesLoading(false);
                      }
                    }}
                    className="gap-2 border-primary/30 text-primary hover:bg-primary/10"
                  >
                    {nmapHermesLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Bot className="h-3 w-3" />
                    )}
                    Hermes Analysis
                  </Button>
                )}
              </div>
              {scanError && (
                <div className="flex items-start gap-3 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm">
                  <AlertTriangle className="h-4 w-4 mt-0.5 text-red-400" />
                  <div>
                    <p className="font-semibold text-red-300">Scan failed</p>
                    <p className="text-red-200/80">{scanError}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Ensure nmap is installed on the server and the CIDR is
                      reachable. Use <strong>OT-Safe Scan</strong> tab for
                      passive discovery without nmap.
                    </p>
                  </div>
                </div>
              )}
              {scanResult && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
                  <CheckCircle className="h-4 w-4" />
                  <span>
                    Scan complete — <strong>{scanResult.hosts_found}</strong>{" "}
                    host(s) in {scanResult.scan_target} (
                    {scanResult.duration_ms}ms)· Imported:{" "}
                    {scanResult.assets_imported}, Updated:{" "}
                    {scanResult.assets_updated}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {nmapHermesAnalysis && (
            <Card className="bg-card/50 border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Bot className="h-4 w-4 text-primary" />
                  Hermes Agent Analysis — nmap Results
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap text-sm text-foreground font-mono leading-relaxed bg-muted/30 p-4 rounded-lg border border-border max-h-96 overflow-y-auto">
                  {nmapHermesAnalysis}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── OT-Safe Passive Scan Tab ─────────────────────────────────── */}
      {activeTab === "safe" && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <Shield className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-emerald-400 flex items-center gap-2">
                OT-Safe Passive Scanner
                <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">
                  Safe for Live OT/ICS
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Uses only read-only passive techniques: ICMP ping, ARP table
                read, traceroute, NetBIOS name query, reverse DNS.
                <strong className="text-foreground">
                  {" "}
                  No TCP SYN probes, no port scanning, no banner grabbing.
                </strong>
              </p>
            </div>
          </div>

          <Card className="bg-card/50 border-emerald-500/20">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Eye className="h-4 w-4 text-emerald-400" />
                Configure Passive Scan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Target (CIDR / IP / Range)
                  </label>
                  <Input
                    value={safeTarget}
                    onChange={e => setSafeTarget(e.target.value)}
                    placeholder="192.168.1.0/24"
                    className="font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">
                    Scan Method
                  </label>
                  <Select
                    value={safeMethod}
                    onValueChange={v => setSafeMethod(v as any)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ping_sweep">
                        Ping Sweep (ICMP only)
                      </SelectItem>
                      <SelectItem value="arp_table">
                        ARP Table Read (local cache)
                      </SelectItem>
                      <SelectItem value="combined">
                        Combined (ping + ARP + traceroute)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs text-muted-foreground">
                    Inter-packet Delay:{" "}
                    <span className="text-foreground font-medium">
                      {safeDelay}ms
                    </span>
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {safeDelay < 300
                      ? "⚡ Fast"
                      : safeDelay < 800
                        ? "🛡 Balanced"
                        : "🔒 Ultra-safe"}
                  </span>
                </div>
                <Slider
                  value={[safeDelay]}
                  onValueChange={([v]) => setSafeDelay(v)}
                  min={100}
                  max={2000}
                  step={50}
                  className="w-full"
                />
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={async () => {
                    if (!safeTarget.trim()) {
                      toast.error("Enter a valid target");
                      return;
                    }
                    setSafeResult(null);
                    setSafeHermesAnalysis(null);
                    setScanning(true);
                    try {
                      const res = await fetch(`${API}/safe-scan`, {
                        method: "POST",
                        headers: {
                          "X-Hermes-Key": HERMES_KEY,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          target: safeTarget.trim(),
                          method: safeMethod,
                          delayMs: safeDelay,
                          maxConcurrent: 2,
                          intensity: "low",
                          timeoutMs: 1000,
                        }),
                      });
                      const data = await res.json();
                      setSafeResult(data);
                      toast.success(
                        `Passive scan complete — ${data.reachableHosts ?? 0} host(s) found`
                      );
                    } catch (e: any) {
                      toast.error("Passive scan failed: " + e?.message);
                    } finally {
                      setScanning(false);
                    }
                  }}
                  disabled={scanning}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning…
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4" />
                      Start Safe Scan
                    </>
                  )}
                </Button>
                {safeResult && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safeHermesLoading}
                    onClick={async () => {
                      setSafeHermesLoading(true);
                      const deviceSummary = (safeResult.devices ?? [])
                        .filter((d: any) => d.reachable)
                        .map(
                          (d: any) =>
                            `IP: ${d.ip} | Hostname: ${d.hostname ?? "N/A"} | MAC: ${d.mac ?? "N/A"} | RTT: ${d.rttMs != null ? d.rttMs + "ms" : "N/A"}`
                        )
                        .join("\n");
                      const arpSummary = (safeResult.arpEntries ?? [])
                        .map((e: any) => `IP: ${e.ip} | MAC: ${e.mac}`)
                        .join("\n");
                      try {
                        const res = await fetch("/api/hermes/automl-insight", {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            "x-hermes-key": HERMES_KEY,
                          },
                          body: JSON.stringify({
                            sessionId: 0,
                            prompt: `Analyse PASSIVE OT network scan results:\nTarget: ${safeResult.target} | Method: ${safeResult.method} | Reachable: ${safeResult.reachableHosts}/${safeResult.totalHosts}\n\nHosts:\n${deviceSummary || "None"}\n\nARP:\n${arpSummary || "None"}\n\nIdentify OT/ICS devices, segmentation issues, unexpected hosts, MITRE ATT&CK for ICS techniques.`,
                          }),
                        });
                        const json = await res.json();
                        setSafeHermesAnalysis(
                          json?.insight ??
                            json?.error ??
                            "Hermes Agent unavailable"
                        );
                        if (json?.insight)
                          toast.success("Hermes analysis ready");
                      } catch (e: any) {
                        setSafeHermesAnalysis("Could not reach Hermes Agent");
                      } finally {
                        setSafeHermesLoading(false);
                      }
                    }}
                    className="gap-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                  >
                    {safeHermesLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Bot className="h-3 w-3" />
                    )}
                    Hermes Analysis
                  </Button>
                )}
              </div>
              {safeResult && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                  {[
                    {
                      label: "Reachable Hosts",
                      value: safeResult.reachableHosts,
                      color: "text-emerald-400",
                    },
                    {
                      label: "Total Scanned",
                      value: safeResult.totalHosts,
                      color: "text-foreground",
                    },
                    {
                      label: "ARP Entries",
                      value: safeResult.arpEntries?.length ?? 0,
                      color: "text-blue-400",
                    },
                    {
                      label: "Duration",
                      value: safeResult.durationMs
                        ? (safeResult.durationMs / 1000).toFixed(1) + "s"
                        : "0s",
                      color: "text-purple-400",
                    },
                  ].map(({ label, value, color }) => (
                    <Card key={label} className="bg-card/50">
                      <CardContent className="p-4">
                        <div
                          className={`text-2xl font-bold font-display ${color}`}
                        >
                          {value}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {label}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {safeHermesAnalysis && (
            <Card className="bg-card/50 border-emerald-500/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Bot className="h-4 w-4 text-emerald-400" />
                  Hermes Agent Analysis — Passive Scan Results
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap text-sm text-foreground font-mono leading-relaxed bg-muted/30 p-4 rounded-lg border border-border max-h-96 overflow-y-auto">
                  {safeHermesAnalysis}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
