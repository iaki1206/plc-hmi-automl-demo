import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, ShieldCheck, AlertTriangle, Cpu, Network, Lock, ArrowRight, Server, BarChart3, Package, X, TrendingUp, Zap, Brain, Eye, EyeOff } from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

export default function Home() {
  const { user, loading, error, isAuthenticated, logout } = useAuth();
  const { data: stats, isLoading: statsLoading } = trpc.dashboard.stats.useQuery();
  const { data: incidents } = trpc.incidents.list.useQuery(undefined, { refetchInterval: 5000 });
  const { data: assets } = trpc.assets.list.useQuery();
  
  // Fetch new dashboard metrics
  const { data: trafficMetrics } = trpc.dashboard.trafficMetrics.useQuery(undefined, { refetchInterval: 3000 });
  const { data: anomalyTrend } = trpc.dashboard.anomalyTrend.useQuery();
  const { data: protocolDist } = trpc.dashboard.protocolDistribution.useQuery();
  const { data: trk25Metrics } = trpc.dashboard.trk25LiveMetrics.useQuery(undefined, { refetchInterval: 3000 });
  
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
  const { data: correlationMatrix } = trpc.correlation.matrix.useQuery({ hoursBack: 24 });
  const { data: coordinatedAttacks } = trpc.correlation.coordinatedAttacks.useQuery({ 
    correlationThreshold: 0.7, 
    hoursBack: 24 
  }, { refetchInterval: 10000 });
  const utils = trpc.useUtils();
  const deleteIncident = trpc.incidents.delete.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
    },
  });

  const syncFromHaiMutation = trpc.incidents.syncFromHai.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
    }
  });

  useEffect(() => {
    // Auto-sync if DB is empty
    if (incidents !== undefined && incidents.length === 0 && !syncFromHaiMutation.isPending && !syncFromHaiMutation.isSuccess) {
      syncFromHaiMutation.mutate();
    }
  }, [incidents, syncFromHaiMutation]);

  // Calculate derived metrics
  const activeThreats = incidents?.filter(i => i.status === "Open" || i.status === "Investigating").length || 0;
  const criticalIncidents = incidents?.filter(i => i.severity === "Critical").length || 0;
  const onlineAssets = assets?.filter(a => a.status === "Online").length || 0;
  const totalAssets = assets?.length || 0;
  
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
          <p className="text-muted-foreground mt-1">Real-time overview of PLC-HMI security posture.</p>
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
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_10px_rgba(59,130,246,0.05)]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">System Health</p>
                <h3 className="text-2xl font-bold font-display text-emerald-500 mt-1">{systemHealth}%</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs text-muted-foreground">
              <span className="text-emerald-500 font-medium flex items-center gap-1">
                {onlineAssets}/{totalAssets} assets online
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_10px_rgba(59,130,246,0.05)]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Threats</p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">{activeThreats}</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                <Lock className="h-5 w-5 text-primary" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs text-muted-foreground">
              <span className={activeThreats === 0 ? "text-primary font-medium" : "text-destructive font-medium"}>
                {activeThreats === 0 ? "Secure" : `${criticalIncidents} critical`}
              </span>
              <span className="ml-2">{activeThreats === 0 ? "No anomalies detected" : "Requires attention"}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_10px_rgba(59,130,246,0.05)]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Network Load</p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">42 Mbps</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center border border-accent/20">
                <Network className="h-5 w-5 text-accent" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs text-muted-foreground">
              <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                <div className="bg-accent h-full rounded-full" style={{ width: '45%' }}></div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-[0_0_10px_rgba(59,130,246,0.05)]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">PLC CPU</p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">12%</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20">
                <Cpu className="h-5 w-5 text-orange-500" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs text-muted-foreground">
              <span className="text-orange-500 font-medium">Normal</span>
              <span className="ml-2">Optimal performance</span>
            </div>
          </CardContent>
        </Card>
      </div>



      {/* Real-Time Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Anomaly Score Trend - Last 24h */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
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
                {latestBaseline && (
                  <div className="text-xs text-muted-foreground">
                    Baseline updated: {new Date(latestBaseline.calculatedAt).toLocaleString()}
                  </div>
                )}
                {showBaseline && (
                  <Select value={selectedProtocol} onValueChange={setSelectedProtocol}>
                    <SelectTrigger className="w-[140px] h-8">
                      <SelectValue placeholder="Protocol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Protocols</SelectItem>
                      <SelectItem value="Modbus">Modbus</SelectItem>
                      <SelectItem value="DNP3">DNP3</SelectItem>
                      <SelectItem value="PROFINET">PROFINET</SelectItem>
                      <SelectItem value="UDP">UDP</SelectItem>
                      <SelectItem value="ICMP">ICMP</SelectItem>
                      <SelectItem value="ARP">ARP</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowBaseline(!showBaseline)}
                  className="gap-2"
                >
                  {showBaseline ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showBaseline ? 'Hide' : 'Show'} Baseline
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={showBaseline && baselineData ? baselineData : anomalyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="time" stroke="#888" style={{ fontSize: '10px' }} />
                <YAxis stroke="#888" style={{ fontSize: '10px' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Legend />
                {showBaseline && baselineData ? (
                  <>
                    <Line type="monotone" dataKey="currentValue" name="Current" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="baselineValue" name="Baseline" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                  </>
                ) : (
                  <Line type="monotone" dataKey="score" name="Anomaly Score" stroke="#3b82f6" strokeWidth={2} dot={false} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Protocol Distribution */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Network className="h-5 w-5 text-primary" />
              Protocol Distribution
            </CardTitle>
            <CardDescription>Top 5 protocols in network traffic</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={protocolDist || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="protocol" stroke="#888" style={{ fontSize: '10px' }} />
                <YAxis stroke="#888" style={{ fontSize: '10px' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Bar dataKey="count" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* TRK25 & VoltRuptor Live Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* TRK25 Live Metrics */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Brain className="h-5 w-5 text-primary" />
              TRK25 Live Metrics
            </CardTitle>
            <CardDescription>Top abnormal features detected</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {trk25Metrics?.topAbnormalFeatures.map((feature, idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">{feature.name}</span>
                  <Badge variant={feature.status === 'critical' ? 'destructive' : 'default'}>
                    {feature.value}
                  </Badge>
                </div>
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      feature.status === 'critical' ? 'bg-destructive' : 'bg-yellow-500'
                    }`}
                    style={{ width: `${(parseFloat(feature.value) / feature.threshold) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-4 border-t border-border space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Avg Anomaly Score</span>
                <span className="font-mono font-bold">{trk25Metrics?.avgAnomalyScore}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Detection Accuracy</span>
                <span className="font-mono font-bold text-emerald-500">{trk25Metrics?.detectionAccuracy}%</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Alerts (Protocol Monitor / Incidents) */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Zap className="h-5 w-5 text-destructive" />
              Recent Incidents
            </CardTitle>
            <CardDescription>Real-time protocol threshold breaches</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
              {recentIncidents?.length === 0 ? (
                <div className="text-center p-4 text-sm text-muted-foreground border border-dashed rounded-lg">
                  No active incidents. System is healthy.
                </div>
              ) : recentIncidents?.slice(0, 5).map((incident, idx) => (
                <div key={incident.id || idx} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50 border border-border">
                  <div className={`h-2 w-2 rounded-full mt-1.5 ${
                    incident.severity === 'Critical' ? 'bg-destructive animate-pulse' :
                    incident.severity === 'High' ? 'bg-orange-500' : 'bg-yellow-500'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{incident.title}</p>
                      <Badge variant={incident.severity === 'Critical' ? 'destructive' : 'default'} className="text-xs">
                        {incident.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {incident.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Target: {incident.targetIp || 'N/A'} • Source: {incident.sourceIp || 'N/A'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(incident.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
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

      {/* Cross-Protocol Correlation Matrix */}
      {correlationMatrix && correlationMatrix.protocols.length > 0 && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-display flex items-center gap-2">
                  <Network className="h-5 w-5 text-primary" />
                  Cross-Protocol Correlation Matrix
                </CardTitle>
                <CardDescription>Detect coordinated attacks across multiple protocols</CardDescription>
              </div>
              {coordinatedAttacks && coordinatedAttacks.length > 0 && (
                <Badge variant="destructive" className="animate-pulse">
                  {coordinatedAttacks.length} Coordinated Attack{coordinatedAttacks.length > 1 ? 's' : ''} Detected
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Correlation Heatmap */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 text-xs font-mono text-muted-foreground"></th>
                      {correlationMatrix.protocols.map(protocol => (
                        <th key={protocol} className="p-2 text-xs font-mono text-muted-foreground rotate-45 origin-left">
                          {protocol}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {correlationMatrix.protocols.map((protocol1, i) => (
                      <tr key={protocol1}>
                        <td className="p-2 text-xs font-mono text-muted-foreground font-bold">{protocol1}</td>
                        {correlationMatrix.protocols.map((protocol2, j) => {
                          const correlation = correlationMatrix.matrix[i][j];
                          const absCorr = Math.abs(correlation);
                          const bgColor = 
                            absCorr > 0.8 ? 'bg-red-500/80' :
                            absCorr > 0.6 ? 'bg-orange-500/80' :
                            absCorr > 0.4 ? 'bg-yellow-500/80' :
                            absCorr > 0.2 ? 'bg-blue-500/40' : 'bg-muted/20';
                          
                          return (
                            <td key={protocol2} className="p-1">
                              <div 
                                className={`w-12 h-12 flex items-center justify-center text-xs font-bold ${bgColor} rounded border border-border`}
                                title={`${protocol1} ↔ ${protocol2}: ${(correlation * 100).toFixed(1)}%`}
                              >
                                {(correlation * 100).toFixed(0)}%
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {/* Coordinated Attacks List */}
              {coordinatedAttacks && coordinatedAttacks.length > 0 && (
                <div className="mt-4 space-y-2">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    Detected Coordinated Attacks
                  </h4>
                  {coordinatedAttacks.map((attack, idx) => (
                    <div key={idx} className="p-3 bg-destructive/10 border border-destructive/30 rounded-md">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {attack.protocols.join(' + ')} Correlation
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">{attack.description}</p>
                        </div>
                        <Badge variant={attack.severity === 'Critical' ? 'destructive' : 'default'}>
                          {attack.severity} ({(attack.correlationScore * 100).toFixed(1)}%)
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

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
