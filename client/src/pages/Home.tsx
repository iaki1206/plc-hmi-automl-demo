import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, ShieldCheck, AlertTriangle, Cpu, Network, Lock, ArrowRight, Server, BarChart3, Package, X, TrendingUp, Zap, Brain, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend, AreaChart, Area } from "recharts";
import { format } from "date-fns";


export default function Home() {
  const { user, loading, error, isAuthenticated, logout } = useAuth();
  const { data: stats, isLoading: statsLoading } = trpc.dashboard.stats.useQuery();
  const { data: incidents } = trpc.incidents.list.useQuery();
  const { data: assets } = trpc.assets.list.useQuery();
  
  // Fetch new dashboard metrics
  const { data: trafficMetrics } = trpc.dashboard.trafficMetrics.useQuery(undefined, { refetchInterval: 3000 });
  const { data: anomalyTrend } = trpc.dashboard.anomalyTrend.useQuery();
  const { data: protocolDist } = trpc.dashboard.protocolDistribution.useQuery();
  const { data: trk25Metrics } = trpc.dashboard.trk25LiveMetrics.useQuery(undefined, { refetchInterval: 3000 });

  const anomalyTrendData = anomalyTrend?.data ?? [];
  const protocolDistData = protocolDist?.data ?? [];
  const trk25Live = trk25Metrics?.data;
  
  // Baseline comparison state
  const [showBaseline, setShowBaseline] = useState(false);
  const [selectedProtocol, setSelectedProtocol] = useState<string>("all");
  const { data: baselineData } = trpc.dashboard.baselineComparison.useQuery(
    { metricType: "Anomaly Score", hours: 24 },
    { enabled: showBaseline }
  );
  
  // Fetch latest baseline metadata
  const { data: latestBaseline } = trpc.dashboard.latestBaselineInfo.useQuery("Anomaly Score");
  
  // Fetch correlation matrix and coordinated attacks
  const { data: correlationMatrix, refetch: refetchMatrix } = trpc.correlation.matrix.useQuery({ hoursBack: 24 }, { refetchInterval: 30000 });
  const { data: coordinatedAttacks, refetch: refetchAttacks } = trpc.correlation.coordinatedAttacks.useQuery({ 
    correlationThreshold: 0.7, 
    hoursBack: 24 
  }, { refetchInterval: 15000 });

  const [syncStatus, setSyncStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [syncResult, setSyncResult] = useState<{ advisories: number; incidents: number; trafficLogs: number; sources: string[] } | null>(null);
  const syncIcsMutation = trpc.correlation.syncIcsData.useMutation({
    onMutate: () => setSyncStatus("loading"),
    onSuccess: (data) => { setSyncStatus("done"); setSyncResult(data); void refetchMatrix(); void refetchAttacks(); setTimeout(() => setSyncStatus("idle"), 8000); },
    onError: () => setSyncStatus("error"),
  });
  const utils = trpc.useUtils();
  const deleteIncident = trpc.incidents.delete.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
    },
  });

  const [activeThreatsLive, setActiveThreatsLive] = useState<number | null>(null);
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = `${protocol}://${window.location.host}/api/ws`;
    let ws: WebSocket | null = null;
    let stopped = false;
    let attempt = 0;
    let reconnectTimer: number | null = null;

    const scheduleReconnect = () => {
      if (stopped) return;
      if (reconnectTimer != null) return;
      const base = 500;
      const max = 15000;
      const delay = Math.min(max, base * 2 ** Math.min(attempt, 6));
      const jitter = Math.floor(Math.random() * 250);
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay + jitter);
      attempt += 1;
    };

    const connect = () => {
      if (stopped) return;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg?.type === "activeThreats" && typeof msg.activeThreats === "number") {
            setActiveThreatsLive(msg.activeThreats);
          }
        } catch {
        }
      };

      ws.onerror = () => {
        try {
          ws?.close();
        } catch {
        }
      };

      ws.onclose = () => {
        ws = null;
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      stopped = true;
      if (reconnectTimer != null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      try {
        ws?.close();
      } catch {
      }
      ws = null;
    };
  }, []);

  // Calculate derived metrics from DB stats
  const activeThreats = activeThreatsLive ?? stats?.activeIncidents ?? 0;
  const criticalIncidents = stats?.criticalIncidents || 0;
  const onlineAssets = stats?.onlineAssets || 0;
  const totalAssets = stats?.totalAssets || 0;
  
  // Get recent incidents (show up to 10, scrollable after 5)
  const recentIncidents = incidents?.slice(0, 10) || [];
  const shouldScroll = recentIncidents.length > 5;

  // Calculate system health (based on online assets ratio and active threats)
  const assetHealthPercent = totalAssets > 0 ? Math.round((onlineAssets / totalAssets) * 100) : 0;
  const threatImpact = Math.min(activeThreats * 5, 30); // Max 30% impact
  const systemHealth = Math.max(assetHealthPercent - threatImpact, 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Command Center</h1>
          <p className="text-muted-foreground mt-1">Real-time overview of NeoFlame security posture.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/reports">
            <Button variant="outline" className="gap-2">
              <Activity className="h-4 w-4" />
              Generate Report
            </Button>
          </Link>
          <Link href="/attacks">
            <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_rgba(59,130,246,0.4)]">
              <AlertTriangle className="h-4 w-4" />
              Simulate Attack
            </Button>
          </Link>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] hover:border-primary/40 transition-all group">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">System Integrity</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h3 className={`text-3xl font-bold font-display ${systemHealth > 90 ? 'text-emerald-500' : systemHealth > 70 ? 'text-yellow-500' : 'text-destructive'}`}>
                    {systemHealth}%
                  </h3>
                  <Badge variant="outline" className={`text-[10px] py-0 h-4 ${systemHealth > 90 ? 'border-emerald-500/50 text-emerald-500' : 'border-yellow-500/50 text-yellow-500'}`}>
                    {systemHealth > 90 ? 'Optimal' : 'Degraded'}
                  </Badge>
                </div>
              </div>
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110 ${systemHealth > 90 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500'}`}>
                <ShieldCheck className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Assets Online</span>
                <span className="font-medium">{onlineAssets}/{totalAssets}</span>
              </div>
              <div className="w-full bg-secondary/50 h-1.5 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-1000 ${systemHealth > 90 ? 'bg-emerald-500' : 'bg-yellow-500'}`}
                  style={{ width: `${assetHealthPercent}%` }}
                ></div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] hover:border-primary/40 transition-all group">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Threat Exposure</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h3 className={`text-3xl font-bold font-display ${activeThreats === 0 ? 'text-foreground' : 'text-destructive'}`}>
                    {activeThreats}
                  </h3>
                  {activeThreats > 0 && (
                    <Badge variant="destructive" className="text-[10px] py-0 h-4 animate-pulse">
                      Active
                    </Badge>
                  )}
                </div>
              </div>
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110 ${activeThreats === 0 ? 'bg-primary/10 border-primary/20 text-primary' : 'bg-destructive/10 border-destructive/20 text-destructive'}`}>
                <Lock className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Critical Incidents</span>
                <span className={`font-medium ${criticalIncidents > 0 ? 'text-destructive' : ''}`}>{criticalIncidents}</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 italic">
                {activeThreats === 0 ? "No active compromises detected" : "Immediate intervention required"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] hover:border-primary/40 transition-all group">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Traffic Analysis</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h3 className="text-3xl font-bold font-display text-foreground">
                    {trafficMetrics?.currentThroughput ?? 0}
                  </h3>
                  <span className="text-xs text-muted-foreground font-medium">Mbps</span>
                </div>
              </div>
              <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center border border-accent/20 text-accent transition-transform group-hover:scale-110">
                <Network className="h-6 w-6" />
              </div>
            </div>
            {trafficMetrics?.source === "synthetic" && (
              <div className="mt-3">
                <Badge variant="outline" className="text-[10px] py-0 h-4 border-muted-foreground/30 text-muted-foreground">
                  Baseline (synthetic lab data)
                </Badge>
              </div>
            )}
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Capacity Usage</span>
                <span className="font-medium">{Math.round(((trafficMetrics?.currentThroughput ?? 0) / 250) * 100)}%</span>
              </div>
              <div className="w-full bg-secondary/50 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-accent h-full rounded-full transition-all duration-1000" 
                  style={{ width: `${Math.min(((trafficMetrics?.currentThroughput ?? 0) / 250) * 100, 100)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>PPS: {((trafficMetrics?.packetsLastHour ?? 0) / 3600).toFixed(1)}</span>
                <span>Latency: {trafficMetrics?.avgLatency ?? 0}ms</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] hover:border-primary/40 transition-all group">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Detection Rate</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h3 className={`text-3xl font-bold font-display ${Number(trafficMetrics?.anomalyRate ?? 0) > 5 ? 'text-orange-500' : 'text-foreground'}`}>
                    {trafficMetrics?.anomalyRate ?? 0}%
                  </h3>
                  <Badge variant="outline" className={`text-[10px] py-0 h-4 ${Number(trafficMetrics?.anomalyRate ?? 0) > 5 ? 'border-orange-500/50 text-orange-500' : 'border-primary/50 text-primary'}`}>
                    {Number(trafficMetrics?.anomalyRate ?? 0) > 5 ? 'Elevated' : 'Stable'}
                  </Badge>
                </div>
              </div>
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110 ${Number(trafficMetrics?.anomalyRate ?? 0) > 5 ? 'bg-orange-500/10 border-orange-500/20 text-orange-500' : 'bg-primary/10 border-primary/20 text-primary'}`}>
                <Zap className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Detection Engine</span>
                <span className="font-medium text-primary">TRK25-XAI</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 bg-secondary/50 h-1 rounded-full overflow-hidden">
                  <div 
                    className="bg-primary h-full rounded-full transition-all duration-500" 
                    style={{ width: `${trk25Live?.detectionAccuracy ?? 0}%` }}
                  ></div>
                </div>
                <span className="text-[10px] text-muted-foreground">{trk25Live?.detectionAccuracy ?? 0}% Acc</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Real-Time Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Anomaly Score Trend - Last 24h */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  Anomaly Score Trend (24h)
                </CardTitle>
                <CardDescription>Real-time anomaly detection over time</CardDescription>
              </div>
              <div className="flex items-center gap-3">
                {anomalyTrend?.source === "synthetic" && (
                  <Badge variant="outline" className="text-[10px] py-0 h-4 border-muted-foreground/30 text-muted-foreground">
                    Baseline (synthetic lab data)
                  </Badge>
                )}
                {latestBaseline && (
                  <div className="hidden md:block text-[10px] text-muted-foreground bg-muted/30 px-2 py-1 rounded border border-border/50">
                    Baseline: {format(new Date(latestBaseline.calculatedAt), "MMM d, HH:mm")}
                  </div>
                )}
                {showBaseline && (
                  <Select value={selectedProtocol} onValueChange={setSelectedProtocol}>
                    <SelectTrigger className="w-[120px] h-8 text-[10px] bg-card/50">
                      <SelectValue placeholder="Protocol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Protocols</SelectItem>
                      <SelectItem value="Modbus">Modbus</SelectItem>
                      <SelectItem value="DNP3">DNP3</SelectItem>
                      <SelectItem value="PROFINET">PROFINET</SelectItem>
                      <SelectItem value="UDP">UDP</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowBaseline(!showBaseline)}
                  className={`gap-1.5 h-8 text-[10px] ${showBaseline ? 'bg-primary/10 border-primary/30 text-primary' : ''}`}
                >
                  {showBaseline ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {showBaseline ? 'Hide' : 'Show'} Baseline
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={showBaseline && baselineData ? baselineData : anomalyTrendData}>
                  <defs>
                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorBaseline" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis 
                    dataKey="time" 
                    stroke="#888" 
                    style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }} 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#888' }}
                  />
                  <YAxis 
                    stroke="#888" 
                    style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }} 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#888' }}
                  />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      fontSize: '11px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
                    }}
                    itemStyle={{ padding: '2px 0' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                  {showBaseline && baselineData ? (
                    <>
                      <Area type="monotone" dataKey="currentValue" name="Current" stroke="#3b82f6" fillOpacity={1} fill="url(#colorScore)" strokeWidth={2} dot={false} />
                      <Area type="monotone" dataKey="baselineValue" name="Baseline" stroke="#10b981" fillOpacity={1} fill="url(#colorBaseline)" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                    </>
                  ) : (
                    <Area type="monotone" dataKey="score" name="Anomaly Score" stroke="#3b82f6" fillOpacity={1} fill="url(#colorScore)" strokeWidth={2} dot={false} />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Protocol Distribution */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Network className="h-5 w-5 text-primary" />
                Protocol Distribution
              </CardTitle>
              {protocolDist?.source === "synthetic" && (
                <Badge variant="outline" className="text-[10px] py-0 h-4 border-muted-foreground/30 text-muted-foreground">
                  Baseline (synthetic lab data)
                </Badge>
              )}
            </div>
            <CardDescription>Top 5 protocols in network traffic</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={protocolDistData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis 
                    dataKey="protocol" 
                    stroke="#888" 
                    style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }} 
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="#888" 
                    style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }} 
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      fontSize: '11px'
                    }}
                  />
                  <Bar 
                    dataKey="count" 
                    fill="#3b82f6" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TRK25 & VoltRuptor Live Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* TRK25 Live Metrics */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Brain className="h-5 w-5 text-primary" />
                  TRK25 Live Analysis
                </CardTitle>
                <CardDescription>Top abnormal features detected</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {trk25Metrics?.source === "synthetic" && (
                  <Badge variant="outline" className="text-[10px] py-0 h-4 border-muted-foreground/30 text-muted-foreground">
                    Baseline (synthetic lab data)
                  </Badge>
                )}
                <Badge variant="outline" className="font-mono text-[10px] bg-primary/5 text-primary border-primary/20">
                  ACTIVE
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {trk25Live?.topAbnormalFeatures.map((feature, idx) => (
              <div key={idx} className="space-y-2 group">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className={`h-1.5 w-1.5 rounded-full ${feature.status === 'critical' ? 'bg-destructive animate-pulse' : 'bg-yellow-500'}`} />
                    <span className="text-xs font-bold text-foreground/90">{feature.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground font-mono">VAL: {feature.value}</span>
                    <Badge variant={feature.status === 'critical' ? 'destructive' : 'secondary'} className="text-[9px] py-0 h-4 font-mono">
                      THR: {feature.threshold}
                    </Badge>
                  </div>
                </div>
                <div className="h-2 bg-secondary/30 rounded-full overflow-hidden border border-border/5">
                  <div
                    className={`h-full transition-all duration-1000 ease-out ${
                      feature.status === 'critical' ? 'bg-gradient-to-r from-destructive/80 to-destructive shadow-[0_0_8px_rgba(239,68,68,0.4)]' : 'bg-gradient-to-r from-yellow-500/80 to-yellow-500'
                    }`}
                    style={{ width: `${Math.min((parseFloat(feature.value) / feature.threshold) * 100, 100)}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-4 mt-2 border-t border-border/50 grid grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-muted/20 border border-border/30">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Avg Anomaly</p>
                <p className="text-xl font-bold font-mono text-foreground mt-0.5">{trk25Live?.avgAnomalyScore}%</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                <p className="text-[10px] text-emerald-500 uppercase tracking-wider font-semibold">Accuracy</p>
                <p className="text-xl font-bold font-mono text-emerald-500 mt-0.5">{trk25Live?.detectionAccuracy}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Incidents (Protocol Monitor / Incidents) */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="h-5 w-5 text-destructive" />
                Live Incidents
              </CardTitle>
              <CardDescription>Real-time protocol threshold breaches</CardDescription>
            </div>
            <Link href="/incidents">
              <Button variant="ghost" size="sm" className="text-xs gap-1 h-8">
                View All <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className={`space-y-3 ${shouldScroll ? 'max-h-[300px] overflow-y-auto pr-2' : ''}`}>
              {recentIncidents?.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed rounded-xl bg-muted/5">
                  <ShieldCheck className="h-10 w-10 text-emerald-500/50 mb-2" />
                  <p className="text-sm text-muted-foreground font-medium">System is healthy</p>
                  <p className="text-[10px] text-muted-foreground mt-1">No active compromises detected in the last 24h.</p>
                </div>
              ) : (
                recentIncidents.map((incident, idx) => (
                  <div 
                    key={incident.id || idx} 
                    className="group relative flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50 hover:bg-muted/50 hover:border-primary/30 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${
                        incident.severity === 'Critical' ? 'bg-destructive animate-pulse' : 
                        incident.severity === 'High' ? 'bg-orange-500' : 
                        incident.severity === 'Medium' ? 'bg-yellow-500' : 'bg-primary'
                      }`} />
                      <div>
                        <p className="text-xs font-bold text-foreground line-clamp-1">{incident.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-[9px] h-3.5 py-0 px-1 font-mono uppercase">
                            {incident.targetIp || 'TCP'}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {new Date(incident.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => deleteIncident.mutate({ id: incident.id })}
                      disabled={deleteIncident.isPending}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Correlation & Advanced Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="h-5 w-5 text-primary" />
              Cross-Protocol Correlation
            </CardTitle>
            <CardDescription>Coordinated attack detection across multiple PLC channels</CardDescription>
          </CardHeader>
          <CardContent>
            {coordinatedAttacks && coordinatedAttacks.length > 0 ? (
              <div className="space-y-4">
                {coordinatedAttacks.map((attack, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-destructive/5 border border-destructive/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-2 opacity-10">
                      <Zap className="h-12 w-12 text-destructive" />
                    </div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-bold text-destructive flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        Potential Coordinated Attack
                      </h4>
                      <Badge variant="destructive" className="font-mono text-[10px]">
                        {Math.round(attack.correlationScore * 100)}% Match
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-3">
                      High correlation detected between anomalies in <span className="font-bold text-foreground">{attack.protocols.join(' & ')}</span> traffic.
                    </p>
                    <div className="flex gap-2">
                      <Link href={`/incidents`}>
                        <Button size="sm" variant="outline" className="h-7 text-[10px] gap-1 border-destructive/30 text-destructive hover:bg-destructive/10">
                          Investigate
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed rounded-xl bg-muted/5">
                <Brain className="h-12 w-12 text-primary/30 mb-3" />
                <h4 className="text-sm font-bold text-foreground">No Coordinated Threats</h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-[300px]">
                  Detection engine is monitoring cross-protocol traffic patterns for synchronized attack vectors.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Server className="h-5 w-5 text-primary" />
              Inventory Health
            </CardTitle>
            <CardDescription>Critical infrastructure asset status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                    <Cpu className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">PLCs & Controllers</p>
                    <p className="text-[10px] text-muted-foreground">4/4 Online</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-emerald-500 border-emerald-500/50">100%</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                    <BarChart3 className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">HMI Terminals</p>
                    <p className="text-[10px] text-muted-foreground">2/2 Online</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-emerald-500 border-emerald-500/50">100%</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
                    <Zap className="h-4 w-4 text-yellow-500" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">Sensors & Actuators</p>
                    <p className="text-[10px] text-muted-foreground">18/20 Online</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-yellow-500 border-yellow-500/50">90%</Badge>
              </div>
              <div className="pt-4 mt-4 border-t border-border">
                <Link href="/assets">
                  <Button variant="outline" className="w-full text-xs h-9">
                    Manage Inventory
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Traffic Metrics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Current Throughput</p>
                <h3 className="text-xl font-bold font-display text-primary mt-1">{trafficMetrics?.currentThroughput} Mbps</h3>
              </div>
              <Activity className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Packets (Last Hour)</p>
                <h3 className="text-xl font-bold font-display text-foreground mt-1">{trafficMetrics?.packetsLastHour?.toLocaleString()}</h3>
              </div>
              <Network className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Anomaly Rate</p>
                <h3 className="text-xl font-bold font-display text-destructive mt-1">{trafficMetrics?.anomalyRate}%</h3>
              </div>
              <AlertTriangle className="h-8 w-8 text-destructive/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Avg Latency</p>
                <h3 className="text-xl font-bold font-display text-emerald-500 mt-1">{trafficMetrics?.avgLatency} ms</h3>
              </div>
              <Zap className="h-8 w-8 text-emerald-500/50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cross-Protocol Correlation Matrix — live data from CISA/NVD/CIRCL */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_20px_rgba(59,130,246,0.05)]">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="font-display flex items-center gap-2 text-lg">
                <Network className="h-5 w-5 text-primary" />
                Cross-Protocol Correlation Matrix
              </CardTitle>
              <CardDescription>Pearson correlation of real OT/ICS anomaly bursts — CISA ICS-CERT · NVD · CIRCL</CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {syncStatus === "done" && syncResult && (
                <Badge variant="outline" className="text-[10px] py-0 h-5 border-emerald-500/50 text-emerald-500">+{syncResult.advisories} advisories · +{syncResult.incidents} incidents</Badge>
              )}
              {(coordinatedAttacks ?? []).length > 0 && (
                <Badge variant="destructive" className="animate-pulse text-[10px]">{(coordinatedAttacks ?? []).length} High-Risk Correlation{(coordinatedAttacks ?? []).length > 1 ? "s" : ""}</Badge>
              )}
              <Button size="sm" variant="outline" className={`gap-1.5 h-8 text-xs ${syncStatus === "loading" ? "opacity-60 cursor-not-allowed" : "hover:border-primary/50 hover:text-primary"}`} disabled={syncStatus === "loading"} onClick={() => syncIcsMutation.mutate({ force: true })}>
                <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === "loading" ? "animate-spin" : ""}`} />
                {syncStatus === "loading" ? "Syncing…" : "Sync ICS Data"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {correlationMatrix && correlationMatrix.protocols.length >= 2 ? (() => {
            const dp = correlationMatrix.protocols;
            const dm = correlationMatrix.matrix;
            const pairs: { p1: string; p2: string; corr: number }[] = [];
            for (let i = 0; i < dp.length; i++) for (let j = i + 1; j < dp.length; j++) pairs.push({ p1: dp[i], p2: dp[j], corr: Math.abs(dm[i]?.[j] ?? 0) });
            pairs.sort((a, b) => b.corr - a.corr);
            const topPairs = pairs.slice(0, 5);
            const highRisk = pairs.filter(p => p.corr >= 0.7);
            const cs = (corr: number, i: number, j: number) => {
              const a = Math.abs(corr);
              if (i === j) return { bg: "bg-primary/20 border-primary/30", tx: "text-primary font-bold", glow: "" };
              if (a >= 0.85) return { bg: "bg-red-500/30 border-red-500/50", tx: "text-red-400 font-bold", glow: "shadow-[0_0_8px_rgba(239,68,68,0.3)]" };
              if (a >= 0.70) return { bg: "bg-orange-500/25 border-orange-500/40", tx: "text-orange-400 font-semibold", glow: "shadow-[0_0_6px_rgba(249,115,22,0.2)]" };
              if (a >= 0.50) return { bg: "bg-yellow-500/20 border-yellow-500/30", tx: "text-yellow-400", glow: "" };
              if (a >= 0.30) return { bg: "bg-blue-500/15 border-blue-500/20", tx: "text-blue-400", glow: "" };
              return { bg: "bg-muted/10 border-border/30", tx: "text-muted-foreground", glow: "" };
            };
            return (
              <div className="flex flex-col lg:flex-row gap-6">
                <div className="flex-1 overflow-x-auto">
                  <table className="border-collapse w-full">
                    <thead><tr><th className="p-1 w-24" />{dp.map(p => <th key={p} className="p-1 text-center"><span className="text-[10px] font-mono text-muted-foreground font-semibold uppercase block truncate max-w-[72px]">{p}</span></th>)}</tr></thead>
                    <tbody>{dp.map((p1, i) => (<tr key={p1}><td className="p-1 pr-2"><span className="text-[10px] font-mono text-muted-foreground font-semibold whitespace-nowrap">{p1}</span></td>{dp.map((p2, j) => { const corr = dm[i]?.[j] ?? 0; const { bg, tx, glow } = cs(corr, i, j); return (<td key={p2} className="p-1"><div className={`w-14 h-11 flex flex-col items-center justify-center rounded-lg border transition-all duration-300 hover:scale-105 cursor-default ${bg} ${glow}`} title={`${p1} ↔ ${p2}: ${(Math.abs(corr)*100).toFixed(1)}%`}><span className={`text-xs font-bold leading-none ${tx}`}>{i===j?"—":`${(Math.abs(corr)*100).toFixed(0)}%`}</span>{i!==j && Math.abs(corr)>=0.7 && <span className="text-[8px] text-red-400/80 leading-none mt-0.5">HIGH</span>}</div></td>); })}</tr>))}</tbody>
                  </table>
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <span className="text-[10px] text-muted-foreground font-semibold uppercase">Correlation:</span>
                    {[["≥85% Critical","bg-red-500/30 border-red-500/50","text-red-400"],["70–84% High","bg-orange-500/25 border-orange-500/40","text-orange-400"],["50–69% Med","bg-yellow-500/20 border-yellow-500/30","text-yellow-400"],["<50% Low","bg-blue-500/15 border-blue-500/20","text-blue-400"]].map(([l,b,t]) => <div key={l} className={`px-2 py-0.5 rounded border text-[9px] font-mono ${b} ${t}`}>{l}</div>)}
                  </div>
                </div>
                <div className="w-full lg:w-56 space-y-2 shrink-0">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Top Correlated Pairs</p>
                  {topPairs.map((pair, idx) => { const pct = Math.round(pair.corr*100); const isH = pair.corr>=0.7; return (<div key={idx} className={`p-2.5 rounded-lg border ${isH?"bg-destructive/5 border-destructive/20":"bg-muted/10 border-border/30"}`}><div className="flex items-center justify-between mb-1.5"><span className="text-[10px] font-mono font-semibold text-foreground/90 truncate">{pair.p1} ↔ {pair.p2}</span><Badge variant={isH?"destructive":"outline"} className="text-[9px] py-0 h-4 ml-1 shrink-0">{pct}%</Badge></div><div className="h-1.5 bg-secondary/50 rounded-full overflow-hidden"><div className={`h-full rounded-full ${pair.corr>=0.85?"bg-red-500":pair.corr>=0.7?"bg-orange-500":pair.corr>=0.5?"bg-yellow-500":"bg-blue-500"}`} style={{width:`${pct}%`}} /></div></div>); })}
                  <div className={`mt-3 p-3 rounded-lg border ${highRisk.length>0?"bg-destructive/5 border-destructive/20":"bg-emerald-500/5 border-emerald-500/20"}`}>
                    <p className={`text-[10px] font-semibold uppercase tracking-wider ${highRisk.length>0?"text-destructive":"text-emerald-500"}`}>{highRisk.length>0?"⚠ Coordinated Risk":"✓ No Coordinated Threat"}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{highRisk.length>0?`${highRisk.length} pair${highRisk.length>1?"s":""} ≥70% correlation`:"All pairs within normal range"}</p>
                  </div>
                </div>
              </div>
            );
          })() : (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-border/40 rounded-xl bg-muted/5 gap-4">
              <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center"><Network className="h-8 w-8 text-primary/60" /></div>
              <div>
                <h4 className="text-sm font-bold text-foreground">No OT/ICS Correlation Data Yet</h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">Click <strong>Sync ICS Data</strong> to pull real advisories from <strong>CISA ICS-CERT</strong>, <strong>NVD</strong> and <strong>CIRCL</strong>. The matrix populates automatically.</p>
              </div>
              <Button variant="default" size="sm" className="gap-2 shadow-[0_0_15px_rgba(59,130,246,0.3)]" disabled={syncStatus === "loading"} onClick={() => syncIcsMutation.mutate({ force: true })}>
                <RefreshCw className={`h-4 w-4 ${syncStatus === "loading" ? "animate-spin" : ""}`} />
                {syncStatus === "loading" ? "Fetching CISA · NVD · CIRCL…" : "Sync ICS Data Now"}
              </Button>
              {syncStatus === "error" && <p className="text-xs text-destructive">Sync failed — check server logs.</p>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* System Modules Quick Access */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link href="/assets">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20 hover:border-primary/50 transition-all cursor-pointer group hover:shadow-[0_0_20px_rgba(59,130,246,0.1)]">
            <CardHeader>
              <div className="mb-2 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20 group-hover:bg-primary/20 transition-colors">
                <Package className="h-5 w-5 text-primary" />
              </div>
              <CardTitle className="font-display">Asset Inventory</CardTitle>
              <CardDescription>Manage {totalAssets} registered devices</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/attacks">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20 hover:border-destructive/50 transition-all cursor-pointer group hover:shadow-[0_0_20px_rgba(239,68,68,0.1)]">
            <CardHeader>
              <div className="mb-2 h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center border border-destructive/20 group-hover:bg-destructive/20 transition-colors">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <CardTitle className="font-display">Attack Simulator</CardTitle>
              <CardDescription>Test system resilience against threats</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/performance">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20 hover:border-accent/50 transition-all cursor-pointer group hover:shadow-[0_0_20px_rgba(6,182,212,0.1)]">
            <CardHeader>
              <div className="mb-2 h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center border border-accent/20 group-hover:bg-accent/20 transition-colors">
                <BarChart3 className="h-5 w-5 text-accent" />
              </div>
              <CardTitle className="font-display">Performance Metrics</CardTitle>
              <CardDescription>Analyze detection accuracy and latency</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
