import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  Cpu, Wifi, WifiOff, MapPin, Clock, Activity, Shield,
  AlertTriangle, CheckCircle2, RefreshCw, Download, Plus,
  Terminal, Network, Zap, Radio
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";

// ── Types ─────────────────────────────────────────────────────────────────────
interface AgentNode {
  ipAddress: string;
  hostname: string | null;
  deviceType: string | null;
  vendor: string | null;
  protocol: string | null;
  macAddress: string | null;
  isActive: boolean;
  isAuthorized: boolean;
  lastSeen: string | null;
  firstSeen: string | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function isAgentNode(node: AgentNode): boolean {
  return (node.deviceType ?? "").toLowerCase() === "agent" ||
         (node.protocol ?? "").toLowerCase().includes("neoagent") ||
         (node.vendor ?? "").toLowerCase().includes("neo");
}

function getAgentStatus(lastSeen: string | null): "online" | "stale" | "offline" {
  if (!lastSeen) return "offline";
  const diff = Date.now() - new Date(lastSeen).getTime();
  if (diff < 2 * 60 * 1000) return "online";      // < 2 min
  if (diff < 10 * 60 * 1000) return "stale";      // < 10 min
  return "offline";
}

const statusConfig = {
  online:  { label: "Online",  color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/30", dot: "bg-emerald-400" },
  stale:   { label: "Stale",   color: "text-yellow-400",  bg: "bg-yellow-500/10 border-yellow-500/30",   dot: "bg-yellow-400"  },
  offline: { label: "Offline", color: "text-slate-500",   bg: "bg-slate-500/10 border-slate-500/20",     dot: "bg-slate-500"   },
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function EdgePerformance() {
  const [showDeployGuide, setShowDeployGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch topology nodes — agents report here via /api/neo/ot-ingest
  const { data: nodes, isLoading, refetch } = trpc.neo.topologyNodes.useQuery(undefined, {
    refetchInterval: 15000,
  });

  // Agents are topology nodes that reported via NeoAgent protocol
  // In practice: all nodes with lastSeen < 10 min are "potential agents" 
  const allNodes: AgentNode[] = (nodes as AgentNode[] | undefined) ?? [];
  const agents = allNodes.filter(n => {
    const diff = n.lastSeen ? Date.now() - new Date(n.lastSeen).getTime() : Infinity;
    return diff < 60 * 60 * 1000; // seen in last hour
  });

  const onlineCount = agents.filter(n => getAgentStatus(n.lastSeen) === "online").length;
  const staleCount  = agents.filter(n => getAgentStatus(n.lastSeen) === "stale").length;
  const offlineCount = agents.filter(n => getAgentStatus(n.lastSeen) === "offline").length;

  const deployCmd = `docker run -d \\
  --name neoagent \\
  --network host \\
  -e NEO_SERVER=http://${window.location.hostname} \\
  -e NEO_KEY=neo-neoflame-secret-key-2026 \\
  -e PROBE_ID=$(hostname) \\
  -e INTERVAL=30 \\
  --restart unless-stopped \\
  neoagent:latest`;

  const copyCmd = () => {
    navigator.clipboard.writeText(deployCmd).then(() => {
      setCopied(true);
      toast.success("Deploy command copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <Radio className="h-8 w-8 text-primary animate-pulse" />
            Edge Agents
          </h1>
          <p className="text-muted-foreground mt-1">
            Distributed NeoAgent probes deployed across OT network segments.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" className="gap-2" onClick={() => setShowDeployGuide(v => !v)}>
            <Plus className="h-4 w-4" />
            {showDeployGuide ? "Hide Guide" : "Deploy Agent"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Nodes",    value: allNodes.length,  icon: <Network className="h-5 w-5 text-primary" />,       color: "text-primary" },
          { label: "Agents Online",  value: onlineCount,       icon: <Wifi className="h-5 w-5 text-emerald-400" />,      color: "text-emerald-400" },
          { label: "Stale",          value: staleCount,        icon: <Clock className="h-5 w-5 text-yellow-400" />,      color: "text-yellow-400" },
          { label: "Offline",        value: offlineCount,      icon: <WifiOff className="h-5 w-5 text-slate-400" />,     color: "text-slate-400" },
        ].map(s => (
          <Card key={s.label} className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className={`text-2xl font-bold font-display mt-1 ${s.color}`}>{s.value}</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                  {s.icon}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Deploy Guide */}
      {showDeployGuide && (
        <Card className="border-primary/30 bg-primary/5 animate-in slide-in-from-top-2 duration-300">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Terminal className="h-4 w-4 text-primary" />
              Deploy NeoAgent — 1 command on any Linux machine
            </CardTitle>
            <CardDescription>
              Run this on a machine in the OT segment you want to monitor. 
              Requires Docker. Agent will appear here within 30 seconds.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <pre className="bg-background rounded-lg border border-border p-4 text-xs font-mono text-emerald-400 overflow-x-auto">
                {deployCmd}
              </pre>
              <Button
                size="sm"
                variant="outline"
                className="absolute top-2 right-2 h-7 text-xs"
                onClick={copyCmd}
              >
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Download className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy"}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                { title: "Without Docker", cmd: "pip3 install requests pymodbus\nexport NEO_SERVER=http://"+window.location.hostname+"\npython3 neoagent.py", color: "border-blue-400/30" },
                { title: "Systemd Service", cmd: "# Copy neoagent.py to /opt/neoagent/\n# systemctl enable --now neoagent", color: "border-purple-400/30" },
                { title: "With Modbus", cmd: 'export MODBUS_TARGETS=\'[{"host":"192.168.1.10","unit":1,"registers":[0,1,2]}]\'', color: "border-orange-400/30" },
              ].map(opt => (
                <div key={opt.title} className={`rounded-lg border ${opt.color} bg-background/50 p-3`}>
                  <p className="font-semibold text-foreground mb-2">{opt.title}</p>
                  <pre className="text-muted-foreground whitespace-pre-wrap break-all">{opt.cmd}</pre>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              📦 Download <code className="bg-muted px-1 rounded">neoagent.py</code> from 
              the <code className="bg-muted px-1 rounded">neoagent/</code> folder in your NeoFlame installation.
              Hardware: Raspberry Pi 4, any mini PC, or existing Linux server.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Agent List */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Discovered Nodes &amp; Agents
            <Badge variant="outline" className="ml-2 text-xs">{allNodes.length} total</Badge>
          </CardTitle>
          <CardDescription>
            Nodes reported by NeoAgent probes and OT-Safe discovery scans. Auto-refreshes every 15s.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <RefreshCw className="h-5 w-5 animate-spin" />
              Loading nodes...
            </div>
          ) : allNodes.length === 0 ? (
            <div className="text-center py-12">
              <WifiOff className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-30" />
              <p className="font-medium text-muted-foreground">No agents connected yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Deploy a NeoAgent probe using the guide above.
              </p>
              <Button
                className="mt-4 gap-2"
                onClick={() => setShowDeployGuide(true)}
              >
                <Plus className="h-4 w-4" /> Deploy First Agent
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {allNodes.map((node, idx) => {
                const status = getAgentStatus(node.lastSeen);
                const cfg = statusConfig[status];
                const lastSeenDate = node.lastSeen ? new Date(node.lastSeen) : null;

                return (
                  <div
                    key={node.ipAddress ?? idx}
                    className="flex items-center gap-4 p-4 rounded-lg border border-border hover:border-primary/30 hover:bg-primary/5 transition-all"
                  >
                    {/* Status dot */}
                    <div className="flex-shrink-0">
                      <div className={cn(
                        "h-10 w-10 rounded-full flex items-center justify-center border",
                        cfg.bg
                      )}>
                        {status === "online"
                          ? <Wifi className={`h-5 w-5 ${cfg.color}`} />
                          : status === "stale"
                          ? <Activity className={`h-5 w-5 ${cfg.color}`} />
                          : <WifiOff className={`h-5 w-5 ${cfg.color}`} />
                        }
                      </div>
                    </div>

                    {/* Node info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">
                          {node.hostname ?? node.ipAddress}
                        </span>
                        <Badge variant="outline" className={`text-[10px] ${cfg.bg} ${cfg.color}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot} mr-1 inline-block`} />
                          {cfg.label}
                        </Badge>
                        {node.deviceType && (
                          <Badge variant="outline" className="text-[10px]">{node.deviceType}</Badge>
                        )}
                        {node.isAuthorized ? (
                          <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-400/30">
                            <Shield className="h-2.5 w-2.5 mr-1" /> Authorized
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-yellow-400 border-yellow-400/30">
                            <AlertTriangle className="h-2.5 w-2.5 mr-1" /> Unverified
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                        <span className="font-mono">{node.ipAddress}</span>
                        {node.macAddress && <span className="font-mono">{node.macAddress}</span>}
                        {node.vendor && <span>{node.vendor}</span>}
                        {node.protocol && (
                          <span className="flex items-center gap-1">
                            <Zap className="h-3 w-3" />
                            {node.protocol}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Last seen */}
                    <div className="text-right flex-shrink-0">
                      <div className="text-xs text-muted-foreground">
                        {lastSeenDate ? (
                          <>
                            <div className="font-medium">
                              {formatDistanceToNow(lastSeenDate, { addSuffix: true })}
                            </div>
                            <div className="text-[10px] mt-0.5">
                              {format(lastSeenDate, "HH:mm:ss")}
                            </div>
                          </>
                        ) : "Never"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Architecture diagram */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Recommended Deployment Architecture
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            {[
              { segment: "VLAN 10 — OT",      agent: "Agent 01", desc: "PLCs, RTUs, field devices", color: "border-blue-400/30 text-blue-400" },
              { segment: "VLAN 20 — SCADA",   agent: "Agent 02", desc: "HMI servers, historians", color: "border-purple-400/30 text-purple-400" },
              { segment: "VLAN 30 — DMZ",     agent: "Agent 03", desc: "Jump servers, gateways", color: "border-orange-400/30 text-orange-400" },
              { segment: "VLAN 40 — Corp IT", agent: "Agent 04", desc: "Engineering workstations", color: "border-green-400/30 text-green-400" },
            ].map(s => (
              <div key={s.segment} className={`rounded-lg border ${s.color.split(" ")[0]} p-3 space-y-2`}>
                <div className={`text-xs font-bold ${s.color.split(" ")[1]}`}>{s.segment}</div>
                <div className="flex items-center gap-2">
                  <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-mono font-semibold">{s.agent}</span>
                </div>
                <p className="text-muted-foreground">{s.desc}</p>
                <div className="text-[10px] text-muted-foreground">
                  → reports every 30s to NeoFlame
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
