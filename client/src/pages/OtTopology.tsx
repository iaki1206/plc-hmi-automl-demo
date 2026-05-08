import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Network, Wifi, WifiOff, Shield, ShieldAlert, Download,
  RefreshCw, Search, Activity, Radio, Eye, Scan, X, Map
} from "lucide-react";
import { toast } from "sonner";
import PurdueTopologyCanvas from "../components/PurdueTopologyCanvas";


const NEO_KEY = "neo-neoflame-secret-key-2026";
const API = "/api/neo";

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
}

interface ScanResult {
  ok: boolean;
  scan_target: string;
  timing: string;
  hosts_found: number;
  assets_imported: number;
  assets_updated: number;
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

async function neoFetch(path: string) {
  const r = await fetch(`${API}${path}`, {
    headers: { "X-Neo-Key": NEO_KEY },
  });
  return r.json();
}

export default function OtTopology() {
  const [nodes, setNodes] = useState<TopologyNode[]>([]);
  const [status, setStatus] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<"topology" | "canvas" | "scan">("canvas");

  // Scan state
  const [scanTarget, setScanTarget] = useState("192.168.1.0/24");
  const [scanTargets, setScanTargets] = useState<string[]>([]);
  const [scanTargetInput, setScanTargetInput] = useState("");
  const [scanTiming, setScanTiming] = useState("T2");
  const [scanPorts, setScanPorts] = useState("102,502,2404,4840,20000,44818,47808");
  const [scanMode, setScanMode] = useState<"light"|"full">("light");
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [topologyRes, statusRes] = await Promise.all([
        neoFetch("/topology"),
        fetch(`${API}/status`).then(r => r.json()),
      ]);
      if (topologyRes.ok) setNodes(topologyRes.nodes ?? []);
      if (statusRes.ok) setStatus(statusRes);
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

  // Validate and add a target to the list
  const addTarget = (raw: string) => {
    const val = raw.trim().replace(/\s+/g, "");
    if (!val) return;
    // Accept: single IP, CIDR, IP range (192.168.1.1-254), hostname
    if (!/^[0-9a-zA-Z./,\-:]+$/.test(val)) { toast.error("Invalid target format"); return; }
    if (scanTargets.includes(val)) { toast.info("Already in list"); return; }
    setScanTargets(prev => [...prev, val]);
    setScanTargetInput("");
  };

  const removeTarget = (t: string) => setScanTargets(prev => prev.filter(x => x !== t));

  const runScan = async () => {
    if (scanTargets.length === 0) { toast.error("Add at least one target"); return; }
    setScanError(null);
    setScanResult(null);
    setScanning(true);
    // Run scans sequentially for each target and merge results
    const allHosts: any[] = [];
    let totalImported = 0;
    let totalUpdated  = 0;
    let lastErr: string | null = null;
    for (const t of scanTargets) {
      try {
        const res = await fetch(`${API}/scan`, {
          method: "POST",
          headers: { "X-Neo-Key": NEO_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ target: t, timing: scanTiming, ports: scanPorts, mode: scanMode }),
        });
        const data = await res.json();
        if (data.ok) {
          allHosts.push(...(data.hosts ?? []));
          totalImported += data.assets_imported ?? 0;
          totalUpdated  += data.assets_updated  ?? 0;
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
      setScanResult({ ok: true, scan_target: scanTargets.join(", "), timing: scanTiming, hosts_found: allHosts.length, assets_imported: totalImported, assets_updated: totalUpdated, hosts: allHosts } as any);
      if (lastErr) toast.warning(`Some targets failed: ${lastErr}`);
      refresh();
    }
  };

  const filteredNodes = nodes.filter(n =>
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
    if (score >= 5) return "bg-orange-500/10 text-orange-400 border-orange-500/30";
    if (score >= 2) return "bg-yellow-500/10 text-yellow-400 border-yellow-500/30";
    return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
  };

  const formatDate = (iso: string) => {
    try { return new Date(iso).toLocaleString("en-GB"); } catch { return iso; }
  };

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
            Live map of the industrial network — data collected by micro-agents via Tailscale
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Updated: {lastRefresh.toLocaleTimeString("en-GB")}
          </span>
          <Button variant="outline" size="sm" className="gap-2" onClick={refresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <a href="/api/neo/download/probe" download="neoflame-probe.py">
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="h-4 w-4" />
              Download Probe
            </Button>
          </a>
          <Button size="sm" className="gap-2" onClick={() => setActiveTab("scan")}>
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
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Nodes</p>
                <p className="text-3xl font-bold text-foreground mt-1">{nodes.length}</p>
              </div>
              <Network className="h-8 w-8 text-primary opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Active</p>
                <p className="text-3xl font-bold text-emerald-400 mt-1">{activeCount}</p>
              </div>
              <Wifi className="h-8 w-8 text-emerald-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Authorized</p>
                <p className="text-3xl font-bold text-blue-400 mt-1">{authorizedCount}</p>
              </div>
              <Shield className="h-8 w-8 text-blue-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20 bg-red-500/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">High Risk</p>
                <p className="text-3xl font-bold text-red-400 mt-1">{anomalyCount}</p>
              </div>
              <ShieldAlert className="h-8 w-8 text-red-400 opacity-70" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* NeoFlame Status bar */}
      {status && (
        <Card className="border-border/40">
          <CardContent className="py-3 px-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Activity className={`h-4 w-4 ${status.system_status === "OPERATIONAL" ? "text-emerald-400" : "text-yellow-400"}`} />
                <span className="text-muted-foreground">NeoFlame:</span>
                <Badge className={status.system_status === "OPERATIONAL"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"}>
                  {status.system_status}
                </Badge>
              </div>
              <span className="text-muted-foreground">Open Incidents: <strong className="text-foreground">{status.open_incidents}</strong></span>
              <span className="text-muted-foreground">Critical: <strong className="text-red-400">{status.critical}</strong></span>
              <span className="text-muted-foreground">High: <strong className="text-orange-400">{status.high}</strong></span>
              <span className="text-muted-foreground ml-auto">
                Uptime: {Math.floor(status.uptime_seconds / 3600)}h {Math.floor((status.uptime_seconds % 3600) / 60)}m
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border/40">
        <button onClick={() => setActiveTab("canvas")}
          className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${activeTab === "canvas"
            ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
            : "text-muted-foreground hover:text-foreground"}`}>
          <Map className="h-4 w-4 inline mr-2" />
          Visual Map
        </button>
        <button onClick={() => setActiveTab("topology")}
          className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${activeTab === "topology"
            ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
            : "text-muted-foreground hover:text-foreground"}`}>
          <Network className="h-4 w-4 inline mr-2" />
          Network Nodes ({nodes.length})
        </button>
        <button onClick={() => setActiveTab("scan")}
          className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${activeTab === "scan"
            ? "bg-primary/10 text-primary border border-b-transparent border-border/40"
            : "text-muted-foreground hover:text-foreground"}`}>
          <Scan className="h-4 w-4 inline mr-2" />
          Stealth NMAP Scan
        </button>
      </div>

      {/* Visual Canvas Tab */}
      {activeTab === "canvas" && (
        <Card>
          <CardHeader>
            <CardTitle>Purdue Model — Interactive Topology</CardTitle>
            <CardDescription>Level 0–3 network view with anomaly pulses. Scroll to zoom · Drag to pan · Click node for details.</CardDescription>
          </CardHeader>
          <CardContent>
            <PurdueTopologyCanvas nodes={nodes} />
          </CardContent>
        </Card>
      )}

      {/* Topology Tab */}
      {activeTab === "topology" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Device Map — OT Network</CardTitle>
                <CardDescription>
                  Nodes auto-discovered by micro-agents via passive ARP table monitoring
                </CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search IP, MAC, hostname..."
                  value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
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
                    <TableHead>MAC Address</TableHead>
                    <TableHead>Hostname</TableHead>
                    <TableHead>Device Type</TableHead>
                    <TableHead>Protocol</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Authorized</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Last Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredNodes.map(node => (
                    <TableRow key={node.id}>
                      <TableCell className="font-mono text-sm text-primary">{node.ipAddress}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{node.macAddress ?? "—"}</TableCell>
                      <TableCell className="text-sm">{node.hostname ?? "—"}</TableCell>
                      <TableCell>
                        {node.deviceType
                          ? <Badge variant="outline">{node.deviceType}</Badge>
                          : <span className="text-muted-foreground text-xs">Unknown</span>}
                      </TableCell>
                      <TableCell className="text-sm">{node.protocol ?? "—"}</TableCell>
                      <TableCell>
                        {node.isActive
                          ? <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 gap-1"><Wifi className="h-3 w-3" /> Active</Badge>
                          : <Badge className="bg-gray-500/10 text-gray-400 border-gray-500/30 gap-1"><WifiOff className="h-3 w-3" /> Offline</Badge>}
                      </TableCell>
                      <TableCell>
                        {node.isAuthorized
                          ? <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/30 gap-1"><Shield className="h-3 w-3" /> Yes</Badge>
                          : <Badge className="bg-orange-500/10 text-orange-400 border-orange-500/30 gap-1"><ShieldAlert className="h-3 w-3" /> No</Badge>}
                      </TableCell>
                      <TableCell>
                        <Badge className={getRiskColor(node.riskScore)}>{(node.riskScore ?? 0).toFixed(1)}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(node.lastSeen)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-16 space-y-4">
                <Network className="h-12 w-12 text-muted-foreground mx-auto opacity-50" />
                <div>
                  <p className="text-muted-foreground font-medium">No topology discovered yet</p>
                  <p className="text-muted-foreground/60 text-sm mt-1">
                    Install the probe on an OT system — it will send data automatically. Or run a Stealth NMAP Scan.
                  </p>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 text-left max-w-lg mx-auto">
                  <p className="text-xs font-mono text-muted-foreground mb-2">Quick start:</p>
                  <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap">{`# Download probe
curl -o probe.py http://localhost/api/neo/download/probe

# Configure and run
NEOFLAME_BASE_URL=http://localhost \\
NEO_API_KEY=neo-neoflame-secret-key-2026 \\
python probe.py`}</pre>
                </div>
                <div className="flex gap-3 justify-center">
                  <a href="/api/neo/download/probe" download="neoflame-probe.py">
                    <Button variant="outline" className="gap-2"><Download className="h-4 w-4" />Download Probe Script</Button>
                  </a>
                  <Button className="gap-2" onClick={() => setActiveTab("scan")}>
                    <Scan className="h-4 w-4" />Run Stealth Scan
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Scan Tab */}
      {activeTab === "scan" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scan className="h-5 w-5 text-primary" />
              Stealth NMAP Scan
            </CardTitle>
            <CardDescription>
              SYN scan (-sS), no ping (-Pn), no DNS (-n), slow timing to avoid IDS detection.
              Results are automatically imported into Asset Inventory.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* ── Target Manager ─────────────────────────────────── */}
            <div className="space-y-3">
              <label className="text-sm font-semibold">Scan Targets</label>

              {/* Tag chips */}
              <div className="min-h-[52px] flex flex-wrap gap-2 p-3 rounded-lg border border-border/60 bg-muted/10 focus-within:border-primary/40 transition-colors">
                {scanTargets.length === 0 && !scanTargetInput && (
                  <span className="text-sm text-muted-foreground/40 self-center">Adaugă IP-urile sau subnet-urile pe care vrei să le scanezi…</span>
                )}
                {scanTargets.map(t => (
                  <span key={t} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-primary/10 border border-primary/25 text-primary">
                    {t}
                    <button onClick={() => removeTarget(t)} className="opacity-60 hover:opacity-100 hover:text-destructive transition-colors" title="Remove">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  className="flex-1 min-w-[220px] bg-transparent text-sm font-mono outline-none placeholder:text-muted-foreground/40"
                  placeholder={scanTargets.length === 0 ? "ex: 192.168.1.50 sau 10.0.0.0/24" : "Adaugă alt target…"}
                  value={scanTargetInput}
                  onChange={e => setScanTargetInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTarget(scanTargetInput); }
                    if (e.key === "Backspace" && !scanTargetInput && scanTargets.length > 0) removeTarget(scanTargets[scanTargets.length - 1]);
                  }}
                  onBlur={() => { if (scanTargetInput.trim()) addTarget(scanTargetInput); }}
                />
              </div>

              {/* Quick presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted-foreground font-medium">Quick add:</span>
                {[
                  { label: "192.168.1.0/24",  tip: "Home / small office" },
                  { label: "192.168.0.0/24",  tip: "Alt home subnet" },
                  { label: "10.0.0.0/24",     tip: "Corporate subnet" },
                  { label: "10.10.10.0/24",   tip: "OT/ICS zone" },
                  { label: "172.16.0.0/24",   tip: "DMZ / SCADA segment" },
                ].map(({ label, tip }) => (
                  <button key={label} title={tip}
                    onClick={() => addTarget(label)}
                    disabled={scanTargets.includes(label)}
                    className="px-2 py-0.5 text-[11px] font-mono rounded border border-border/50 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                    + {label}
                  </button>
                ))}
                {scanTargets.length > 0 && (
                  <button onClick={() => setScanTargets([])} className="px-2 py-0.5 text-[11px] rounded border border-destructive/30 text-destructive/70 hover:border-destructive hover:text-destructive transition-colors ml-auto">
                    Clear all
                  </button>
                )}
              </div>

              <p className="text-[11px] text-muted-foreground">
                Accepted: single IP · CIDR (192.168.1.0/24) · range (10.0.0.1-50) · hostname
                &nbsp;·&nbsp; Multiple targets scanned sequentially.
              </p>
            </div>

            {/* ── Ports + Timing ─────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">OT/ICS Ports</label>
                <Input value={scanPorts} onChange={e => setScanPorts(e.target.value)}
                  placeholder="102,502,2404,4840,20000,44818,47808" />
                <p className="text-xs text-muted-foreground">S7(102) · Modbus(502) · IEC104(2404) · OPC-UA(4840) · DNP3(20000) · EtherNet/IP(44818)</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Timing (IDS evasion)</label>
                <div className="flex gap-2">
                  {[["T0","Paranoid"],["T1","Sneaky"],["T2","Polite ✓"],["T3","Normal"],["T4","Aggressive"]].map(([t, tip]) => (
                    <button key={t} onClick={() => setScanTiming(t)} title={tip}
                      className={`flex-1 py-2 text-xs font-mono rounded border transition-colors ${scanTiming === t
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:border-primary/50"}`}>{t}</button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {({T0:"Paranoid — extremely slow, no IDS",T1:"Sneaky — very slow",T2:"Polite — slow, OT-safe ✓",T3:"Normal",T4:"Aggressive — faster, may trigger IDS"})[scanTiming]}
                </p>
              </div>
            </div>

            {/* Kali scan mode */}
            <div className="flex items-center gap-3 p-3 rounded-lg border border-border/40 bg-muted/10">
              <span className="text-sm font-medium shrink-0">Kali Scan Mode:</span>
              <div className="flex gap-2">
                <button onClick={() => setScanMode("light")}
                  className={`px-3 py-1.5 text-xs rounded border transition-colors ${scanMode === "light" ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                  ⚡ Light — <span className="font-mono">-sS -sV</span>
                </button>
                <button onClick={() => setScanMode("full")}
                  className={`px-3 py-1.5 text-xs rounded border transition-colors ${scanMode === "full" ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:border-orange-500/50"}`}>
                  🔥 Full — <span className="font-mono">-sS -sV -O --script modbus-discover,s7-info,enip-info,bacnet-info</span>
                </button>
              </div>
              {scanMode === "full" && <span className="text-[10px] text-orange-400 ml-auto">Requires root · slower · full OT fingerprint</span>}
            </div>

            {/* Warning */}
            <div className="flex items-start gap-3 bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-4">
              <ShieldAlert className="h-5 w-5 text-yellow-400 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-yellow-400">Operational Security Notice</p>
                <p className="text-muted-foreground mt-1">
                  Even stealth scans generate network traffic. Use only on networks you own or have explicit authorization to scan.
                  T2 timing minimizes detection risk on OT networks.
                </p>
              </div>
            </div>

            <Button onClick={runScan} disabled={scanning || scanTargets.length === 0} className="gap-2 w-full md:w-auto">
              {scanning
                ? <><RefreshCw className="h-4 w-4 animate-spin" /> Scanning {scanTargets.length} target{scanTargets.length > 1 ? "s" : ""}…</>
                : <><Scan className="h-4 w-4" /> Launch Stealth Scan ({scanTargets.length} target{scanTargets.length !== 1 ? "s" : ""})</>}
            </Button>

            {/* Error */}
            {scanError && (
              <div className="flex items-start gap-3 bg-red-500/5 border border-red-500/20 rounded-lg p-4">
                <X className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-red-400">Scan Failed</p>
                  <p className="text-sm text-muted-foreground mt-1">{scanError}</p>
                  <p className="text-xs text-muted-foreground mt-2">Ensure nmap is installed in the container and the target is reachable.</p>
                </div>
              </div>
            )}

            {/* Scan stats */}
            {scanResult && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { label: "Hosts Found",     value: scanResult.hosts_found,     color: "text-primary" },
                    { label: "Assets Imported", value: scanResult.assets_imported, color: "text-emerald-400" },
                    { label: "Assets Updated",  value: scanResult.assets_updated,  color: "text-blue-400" },
                    { label: "Timing",          value: scanResult.timing,           color: "text-yellow-400" },
                    { label: "Mode",            value: (scanResult as any).mode ?? "light", color: "text-orange-400" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-muted/30 rounded-lg p-3 text-center">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className={`text-sm font-bold ${color} mt-1 truncate`}>{value}</p>
                    </div>
                  ))}
                </div>
                {(scanResult as any).nmap_binary && (
                  <p className="text-[11px] text-muted-foreground font-mono">nmap binary: {(scanResult as any).nmap_binary} · duration: {((scanResult as any).duration_ms/1000).toFixed(1)}s</p>
                )}

                {scanResult.hosts.length > 0 && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>IP Address</TableHead>
                        <TableHead>MAC / Vendor</TableHead>
                        <TableHead>OS</TableHead>
                        <TableHead>Open Ports + Version</TableHead>
                        <TableHead>NSE Scripts</TableHead>
                        <TableHead>Classified As</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scanResult.hosts.map((h: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-sm text-primary">{h.ip}</TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono">{h.mac ?? "—"}</span>
                            {(h.vendor || h.osVendor) && <span className="text-muted-foreground ml-1">({h.vendor ?? h.osVendor})</span>}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[160px] truncate">{h.osName ?? "—"}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {h.ports?.map((p: any) => (
                                <div key={p.port} className="text-center">
                                  <Badge variant="outline" className="text-[10px] font-mono block">
                                    {p.port}/{p.service ?? "?"}
                                  </Badge>
                                  {p.version && <span className="text-[9px] text-muted-foreground block">{p.version}</span>}
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {h.scripts?.length ? (
                              <div className="space-y-0.5">
                                {h.scripts.map((s: any) => (
                                  <div key={s.id}>
                                    <span className="font-mono text-[10px] text-primary">{s.id}:</span>
                                    <span className="text-[10px] text-muted-foreground ml-1 truncate max-w-[200px] inline-block align-bottom">{s.output}</span>
                                  </div>
                                ))}
                              </div>
                            ) : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{h.ports?.some((p: any) => ["502","102","44818","20000","2404","34962"].includes(String(p.port))) ? "PLC / RTU" : "Network"}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            )}

            {/* Quick install */}
            <div className="border-t border-border/40 pt-4">
              <p className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <Eye className="h-4 w-4" /> Passive Monitoring (no traffic generated)
              </p>
              <div className="bg-muted/30 rounded-lg p-4 space-y-2">
                <p className="text-xs font-mono text-muted-foreground">Deploy probe on any OT device — replace URL with your NeoFlame address:</p>
                <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap select-all">{`# Download probe script
curl -o probe.py https://neoflame.tech/api/neo/download/probe

# Run with your actual server URL
NEOFLAME_BASE_URL=https://neoflame.tech \\
NEO_API_KEY=neo-neoflame-secret-key-2026 \\
python3 probe.py

# Or local (development)
NEOFLAME_BASE_URL=http://localhost:3000 python3 probe.py`}</pre>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
