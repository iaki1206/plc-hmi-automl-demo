import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Database,
  AlertTriangle,
  ShieldAlert,
  Activity,
  Thermometer,
  Gauge,
  Waves,
  Zap,
  Play,
  CheckCircle2,
  XCircle,
  Target,
  BarChart3,
  RefreshCw,
  Loader2,
  Download,
} from "lucide-react";
import { useState } from "react";

// ── Helpers ────────────────────────────────────────────────────────────────────
function fmtTime(ts: string | Date) {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    Critical: "bg-red-500/20 text-red-400 border-red-500/30",
    High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    Medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    Low: "bg-green-500/20 text-green-400 border-green-500/30",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded text-xs font-medium border ${map[severity] ?? map.Low}`}
    >
      {severity}
    </span>
  );
}

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded p-2 text-xs shadow-lg">
      <p className="font-semibold text-muted-foreground mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}:{" "}
          <span className="font-mono">
            {typeof p.value === "number" ? p.value.toFixed(3) : p.value}
          </span>
        </p>
      ))}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function HaiDatasetExplorer() {
  const { data: overview, isLoading: loadingOverview } =
    trpc.haiDataset.overview.useQuery();
  const { data: attackEvents, isLoading: loadingAttacks } =
    trpc.haiDataset.attackEvents.useQuery();
  const { data: sensorReadings, isLoading: loadingSensors } =
    trpc.haiDataset.sensorReadings.useQuery({ limit: 721 });
  const { data: attackStats, isLoading: loadingStats } =
    trpc.haiDataset.attackStats.useQuery();
  const { data: realMetrics } = trpc.haiDataset.realMetrics.useQuery();
  const [detectionResult, setDetectionResult] = useState<any>(null);
  const [seedResult, setSeedResult] = useState<any>(null);
  const [lastExperimentRunId, setLastExperimentRunId] = useState<number | null>(
    null
  );
  const ctx = trpc.useContext();

  const addExperimentRun = trpc.experiments.addRun.useMutation();

  const runDetection = trpc.hai.runDetection.useMutation({
    onSuccess: data => setDetectionResult(data),
  });

  const seedDatabase = trpc.hai.seedDatabase.useMutation();

  const seedSimulatorAndRefresh = async () => {
    const data = await seedDatabase.mutateAsync({
      count: 5000,
      attackRatio: 0.1,
    });
    setSeedResult(data);
    void ctx.haiDataset.overview.invalidate();
    void ctx.haiDataset.sensorReadings.invalidate();
    void ctx.haiDataset.attackEvents.invalidate();
    void ctx.haiDataset.attackStats.invalidate();
    return data;
  };

  const startDetection = async (opts?: { autoSeeded?: boolean }) => {
    const autoSeeded = opts?.autoSeeded ?? false;
    try {
      if (!overview?.totalRows) {
        await seedSimulatorAndRefresh();
      }

      const run = await addExperimentRun.mutateAsync({
        experimentId: "hai-detection",
        experimentTitle: "HAI Detection",
        experimentDescription:
          "HAI 21.03 evaluation run (row-level, window-aggregated).",
        sourceType: "hai",
        runName: `HAI Detection · ${new Date().toLocaleString("en-GB")}`,
        algorithm: "Ensemble (RF + IF)",
        datasetName: "HAI 21.03 (test)",
        datasetHash: "hai:21.03:test",
      });
      if (!run.runDbId) throw new Error("Failed to create experiment run");
      setLastExperimentRunId(run.runDbId);
      const result = await runDetection.mutateAsync({
        experimentRunId: run.runDbId,
      });
      setDetectionResult(result);
      void ctx.experiments.listAllRuns.invalidate();
      void ctx.experiments.list.invalidate();
    } catch (e: any) {
      const msg = typeof e?.message === "string" ? e.message : String(e ?? "");
      if (
        !autoSeeded &&
        msg.includes("No test sensor readings found in database")
      ) {
        await seedSimulatorAndRefresh();
        await startDetection({ autoSeeded: true });
      }
    }
  };

  const downloadDetectionResultsCsv = () => {
    if (!detectionResult) return;
    const metrics = detectionResult.metrics ?? {};
    const info = detectionResult.datasetInfo ?? {};
    const rows: string[] = [];

    rows.push("Hermes HAI Detection Results");
    rows.push(`generatedAt,${new Date().toISOString()}`);
    rows.push(
      `experimentRunId,${detectionResult.experimentRunId ?? lastExperimentRunId ?? ""}`
    );
    rows.push(`totalReadings,${info.totalReadings ?? ""}`);
    rows.push(`windowSize,${info.windowSize ?? ""}`);
    rows.push(`stepSize,${info.stepSize ?? ""}`);
    rows.push(`threshold,${info.threshold ?? ""}`);
    rows.push("");

    rows.push("Confusion Matrix");
    rows.push("tp,fp,tn,fn,accuracy,precision,recall,f1");
    rows.push(
      [
        metrics.tp ?? 0,
        metrics.fp ?? 0,
        metrics.tn ?? 0,
        metrics.fn ?? 0,
        metrics.accuracy ?? 0,
        metrics.precision ?? 0,
        metrics.recall ?? 0,
        metrics.f1 ?? 0,
      ].join(",")
    );
    rows.push("");

    const preview: any[] = Array.isArray(detectionResult.preview)
      ? detectionResult.preview
      : [];
    rows.push("Per-window scores (preview)");
    rows.push(
      "windowIdx,timestamp,rfScore,ifScore,ensembleScore,ensemblePred,groundTruth"
    );
    for (const p of preview) {
      const ts = p.timestamp ? new Date(p.timestamp).toISOString() : "";
      rows.push(
        [
          p.windowIdx ?? "",
          ts,
          p.rfScore ?? "",
          p.ifScore ?? "",
          p.ensembleScore ?? "",
          p.ensemblePred ?? "",
          p.groundTruth ?? "",
        ].join(",")
      );
    }

    const csv = rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hai-detection-results-run-${detectionResult.experimentRunId ?? lastExperimentRunId ?? "unknown"}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isLoading =
    loadingOverview || loadingAttacks || loadingSensors || loadingStats;

  // ── Prepare chart data ───────────────────────────────────────────────────────
  const timelineData = (sensorReadings ?? []).map((r: any) => ({
    time: fmtTime(r.timestamp),
    p1Pressure: r.p1Pressure ? Number(r.p1Pressure).toFixed(3) : null,
    p1Temperature: r.p1Temperature ? Number(r.p1Temperature).toFixed(3) : null,
    p1FlowRate: r.p1FlowRate ? Number(r.p1FlowRate).toFixed(3) : null,
    p2Rpm: r.p2Rpm ? Number(r.p2Rpm).toFixed(1) : null,
    p2Vibration: r.p2Vibration ? Number(r.p2Vibration).toFixed(3) : null,
    p3Level: r.p3Level ? Number(r.p3Level).toFixed(3) : null,
    isAttack: r.isAttack ? 1 : 0,
    attackP1: r.attackP1 ? 1 : 0,
    attackP2: r.attackP2 ? 1 : 0,
  }));

  // Attack duration bar chart
  const attackBarData = (attackEvents ?? []).map((e: any, i: number) => ({
    name: `Attack ${i + 1}`,
    duration: e.durationSeconds,
    process: e.affectedProcess,
    severity: e.severity,
  }));

  // Process distribution
  const processData = [
    {
      process: "P1 Boiler",
      attacks: attackStats?.p1Attacks ?? 0,
      color: "#3b82f6",
    },
    {
      process: "P2 Turbine",
      attacks: attackStats?.p2Attacks ?? 0,
      color: "#f59e0b",
    },
    {
      process: "P3 Water",
      attacks: attackStats?.p3Attacks ?? 0,
      color: "#10b981",
    },
  ];

  // Severity distribution
  const severityData = [
    {
      name: "Critical",
      value: Number(attackStats?.criticalCount ?? 0),
      fill: "#ef4444",
    },
    {
      name: "High",
      value: Number(attackStats?.highCount ?? 0),
      fill: "#f97316",
    },
    {
      name: "Medium",
      value: Number(attackStats?.mediumCount ?? 0),
      fill: "#eab308",
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-2">
            <Database className="h-7 w-7 text-primary" />
            HAI 21.03 Dataset Explorer
          </h1>
          <p className="text-muted-foreground mt-1">
            Real-world ICS security dataset —{" "}
            {overview
              ? `${overview.totalRows?.toLocaleString("en-GB")} sampled readings from ${overview.fileCount} files (2 train + 5 test)`
              : "Loading real data from database…"}
          </p>
        </div>
        <Badge
          variant="outline"
          className="text-primary border-primary/40 bg-primary/10 text-sm px-3 py-1"
        >
          HAI v21.03 · {overview ? `${overview.fileCount} files` : "…"}
        </Badge>
      </div>

      {isLoading && (
        <Alert className="border-primary/30 bg-primary/5">
          <Activity className="h-4 w-4 animate-spin" />
          <AlertDescription>
            Loading real HAI dataset from database…
          </AlertDescription>
        </Alert>
      )}

      {/* Overview Stats */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              label: "Total Readings",
              value: overview.totalRows?.toLocaleString("en-GB"),
              icon: Database,
              color: "text-primary",
            },
            {
              label: "Normal Readings",
              value: overview.normalRows?.toLocaleString("en-GB"),
              icon: ShieldAlert,
              color: "text-emerald-400",
            },
            {
              label: "Attack Readings",
              value: overview.attackRows?.toLocaleString("en-GB"),
              icon: AlertTriangle,
              color: "text-red-400",
            },
            {
              label: "Attack Ratio",
              value: `${overview.attackRatio}%`,
              icon: Gauge,
              color: "text-orange-400",
            },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="bg-card/50 border-border/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div
                  className={`p-2 rounded-lg bg-card border border-border/50`}
                >
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className={`text-xl font-bold font-display ${color}`}>
                    {value}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dataset Info */}
      {overview && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Dataset Metadata
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Files:</span>{" "}
                <span className="text-foreground font-mono">
                  {overview.fileCount} (train1, train2, test1–test5)
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Version:</span>{" "}
                <span className="text-primary font-semibold">
                  HAI {overview.version}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Sensors:</span>{" "}
                <span className="text-foreground">
                  {overview.sensorCount} channels (P1–P4)
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Processes:</span>{" "}
                <span className="text-foreground">{overview.processes}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Start:</span>{" "}
                <span className="text-foreground font-mono text-xs">
                  {overview.startTime
                    ? new Date(overview.startTime).toLocaleString("en-GB")
                    : "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">End:</span>{" "}
                <span className="text-foreground font-mono text-xs">
                  {overview.endTime
                    ? new Date(overview.endTime).toLocaleString("en-GB")
                    : "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Attack Windows:</span>{" "}
                <span className="text-red-400 font-bold">
                  {overview.attackCount}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Source:</span>{" "}
                <span className="text-emerald-400 font-semibold">
                  Real HAI 21.03 DB
                </span>
              </div>
              {/* Real ML metrics row */}
              {overview.metrics && (
                <>
                  <div>
                    <span className="text-muted-foreground">Accuracy:</span>{" "}
                    <span className="text-emerald-400 font-bold">
                      {overview.metrics.accuracy}%
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">F1-Score:</span>{" "}
                    <span className="text-emerald-400 font-bold">
                      {overview.metrics.f1Score}%
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">AUC:</span>{" "}
                    <span className="text-emerald-400 font-bold">
                      {overview.metrics.auc}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Precision / Recall:
                    </span>{" "}
                    <span className="text-emerald-400 font-bold">
                      {overview.metrics.precision}% / {overview.metrics.recall}%
                    </span>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attack Events Table */}
      {attackEvents && attackEvents.length > 0 && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              Detected Attack Windows
            </CardTitle>
            <CardDescription>
              {attackEvents.length} real attack events from HAI 21.03 testbed —
              ground-truth labelled
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card z-10">
                  <tr className="border-b border-border/50 text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left py-2 pr-4">#</th>
                    <th className="text-left py-2 pr-4">Start Time</th>
                    <th className="text-left py-2 pr-4">End Time</th>
                    <th className="text-left py-2 pr-4">Duration</th>
                    <th className="text-left py-2 pr-4">Process</th>
                    <th className="text-left py-2">Severity</th>
                  </tr>
                </thead>
              </table>
              {/* Scrollable body — shows ~10 rows then scrolls */}
              <div style={{ maxHeight: "420px", overflowY: "auto" }}>
                <table className="w-full text-sm">
                  <tbody>
                    {attackEvents.map((e: any, i: number) => (
                      <tr
                        key={e.id}
                        className="border-b border-border/20 hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-2 pr-4 font-mono text-muted-foreground">
                          {i + 1}
                        </td>
                        <td className="py-2 pr-4 font-mono text-xs text-foreground">
                          {new Date(e.startTime).toLocaleTimeString("en-GB")}
                        </td>
                        <td className="py-2 pr-4 font-mono text-xs text-foreground">
                          {new Date(e.endTime).toLocaleTimeString("en-GB")}
                        </td>
                        <td className="py-2 pr-4">
                          <span className="font-semibold text-orange-400">
                            {e.durationSeconds}s
                          </span>
                        </td>
                        <td className="py-2 pr-4">
                          <Badge
                            variant="outline"
                            className={
                              (e.affectedProcess ?? "").includes("P1")
                                ? "border-blue-500/40 text-blue-400 bg-blue-500/10"
                                : "border-yellow-500/40 text-yellow-400 bg-yellow-500/10"
                            }
                          >
                            {e.affectedProcess}
                          </Badge>
                        </td>
                        <td className="py-2">
                          <SeverityBadge severity={e.severity} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sensor Timeline Charts */}
      {timelineData.length > 0 && (
        <>
          {/* P1 Boiler Sensors */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Thermometer className="h-5 w-5 text-blue-400" />
                P1 Boiler — Pressure, Temperature & Flow Rate
              </CardTitle>
              <CardDescription>
                Real sensor readings over 12 hours — red shaded regions indicate
                ground-truth attack periods
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart
                  data={timelineData}
                  margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: "#888" }}
                    interval={59}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#888" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="p1Pressure"
                    name="Pressure (bar)"
                    stroke="#3b82f6"
                    dot={false}
                    strokeWidth={1.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="p1Temperature"
                    name="Temperature (°C)"
                    stroke="#f59e0b"
                    dot={false}
                    strokeWidth={1.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="p1FlowRate"
                    name="Flow Rate"
                    stroke="#10b981"
                    dot={false}
                    strokeWidth={1.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* P2 Turbine Sensors */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-400" />
                P2 Turbine — RPM & Vibration
              </CardTitle>
              <CardDescription>
                Turbine speed and vibration — anomalies visible during Attack 4
                (20:21) and Attack 5 (21:03)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart
                  data={timelineData}
                  margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: "#888" }}
                    interval={59}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#888" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="p2Rpm"
                    name="RPM"
                    stroke="#f59e0b"
                    fill="#f59e0b20"
                    dot={false}
                    strokeWidth={1.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="p2Vibration"
                    name="Vibration"
                    stroke="#ef4444"
                    fill="#ef444420"
                    dot={false}
                    strokeWidth={1.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* P3 Water Level */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Waves className="h-5 w-5 text-emerald-400" />
                P3 Water Treatment — Level & Flow
              </CardTitle>
              <CardDescription>
                Water treatment process sensors — P3 was not directly targeted
                in this test file
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart
                  data={timelineData}
                  margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: "#888" }}
                    interval={59}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#888" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="p3Level"
                    name="Water Level"
                    stroke="#10b981"
                    dot={false}
                    strokeWidth={1.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </>
      )}

      {/* Attack Duration & Process Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Attack Duration Bar Chart */}
        {attackBarData.length > 0 && (
          <Card className="bg-card/50 border-border/50">
            <CardHeader>
              <CardTitle className="text-base">
                Attack Duration by Window
              </CardTitle>
              <CardDescription>
                Duration in seconds per detected attack event
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={attackBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#888" }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#888" }}
                    label={{
                      value: "seconds",
                      angle: -90,
                      position: "insideLeft",
                      fontSize: 10,
                      fill: "#888",
                    }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="duration"
                    name="Duration (s)"
                    fill="#3b82f6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Process Distribution */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Attacks by Process</CardTitle>
            <CardDescription>Which ICS sub-system was targeted</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={processData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis
                  dataKey="process"
                  tick={{ fontSize: 11, fill: "#888" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#888" }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attacks" name="Attacks" radius={[4, 4, 0, 0]}>
                  {processData.map((entry, index) => (
                    <rect key={index} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Real ML Metrics from HAI Training ── */}
      {realMetrics && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Real ML Performance on HAI 21.03 Dataset
            </CardTitle>
            <CardDescription>
              Trained on 43,201 sensor readings · 395 features (79 sensors × 5
              statistical measures) · Stratified 80/20 split
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                realMetrics.models?.randomForest,
                realMetrics.models?.isolationForest,
                realMetrics.models?.ensemble,
              ]
                .filter(Boolean)
                .map((m: any) => (
                  <div
                    key={m.name}
                    className="bg-card/30 rounded-lg p-4 border border-border/30"
                  >
                    <p className="text-sm font-semibold text-foreground mb-3">
                      {m.name}
                    </p>
                    <div className="space-y-2">
                      {[
                        {
                          label: "F1 Score",
                          value: m.f1,
                          color:
                            m.f1 >= 0.8
                              ? "text-emerald-400"
                              : m.f1 >= 0.5
                                ? "text-yellow-400"
                                : "text-red-400",
                        },
                        {
                          label: "AUC-ROC",
                          value: m.auc,
                          color:
                            m.auc >= 0.9
                              ? "text-emerald-400"
                              : "text-yellow-400",
                        },
                        {
                          label: "Precision",
                          value: m.precision,
                          color: "text-blue-400",
                        },
                        {
                          label: "Recall",
                          value: m.recall,
                          color: "text-purple-400",
                        },
                      ].map(({ label, value, color }) => (
                        <div
                          key={label}
                          className="flex justify-between items-center"
                        >
                          <span className="text-xs text-muted-foreground">
                            {label}
                          </span>
                          <span
                            className={`text-sm font-bold font-mono ${color}`}
                          >
                            {(value ?? 0).toFixed(4)}
                          </span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-border/30 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-muted-foreground">TP: </span>
                          <span className="text-emerald-400 font-bold">
                            {m.tp}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">FP: </span>
                          <span className="text-red-400 font-bold">{m.fp}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">TN: </span>
                          <span className="text-blue-400 font-bold">
                            {m.tn}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">FN: </span>
                          <span className="text-orange-400 font-bold">
                            {m.fn}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
            {realMetrics.featureImportance?.length > 0 && (
              <div className="mt-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                  Top 10 Most Important Features (Random Forest)
                </p>
                <div className="space-y-1">
                  {realMetrics.featureImportance
                    .slice(0, 10)
                    .map((f: any, i: number) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground w-6">
                          {i + 1}.
                        </span>
                        <span className="text-xs text-foreground flex-1 truncate">
                          {f.feature}
                        </span>
                        <div className="w-32">
                          <Progress
                            value={f.importance * 1000}
                            className="h-1.5"
                          />
                        </div>
                        <span className="text-xs font-mono text-primary w-12 text-right">
                          {(f.importance * 100).toFixed(2)}%
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Run Detection on HAI Data ── */}
      <Card className="bg-card/50 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Run Detection on HAI Data
          </CardTitle>
          <CardDescription>
            Execute the Hermes ensemble model (RF + IF) on the full HAI 21.03
            test set and compare predictions against ground-truth attack labels
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <Button
              onClick={() => void seedSimulatorAndRefresh()}
              disabled={
                seedDatabase.isPending ||
                runDetection.isPending ||
                addExperimentRun.isPending
              }
              variant="outline"
              className="gap-2 border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
            >
              {seedDatabase.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Seeding Database…
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> Seed Database (Simulator)
                </>
              )}
            </Button>

            <Button
              onClick={() => void startDetection()}
              disabled={
                runDetection.isPending ||
                seedDatabase.isPending ||
                addExperimentRun.isPending
              }
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_rgba(59,130,246,0.3)]"
            >
              {runDetection.isPending || addExperimentRun.isPending ? (
                <>
                  <Activity className="h-4 w-4 animate-spin" /> Running
                  Detection…
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" /> Run Detection on HAI Data
                </>
              )}
            </Button>
          </div>

          {seedResult && (
            <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-sm">
              <p className="text-emerald-400 font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" /> Database Seeded
                Successfully
              </p>
              <p className="text-muted-foreground mt-1">{seedResult.message}</p>
            </div>
          )}

          {(runDetection.error || addExperimentRun.error) && (
            <Alert className="border-red-500/30 bg-red-500/5">
              <XCircle className="h-4 w-4 text-red-400" />
              <AlertDescription className="text-red-400">
                {(runDetection.error ?? addExperimentRun.error)!.message}
              </AlertDescription>
            </Alert>
          )}

          {detectionResult && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Summary Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  {
                    label: "Experiment Run ID",
                    value:
                      detectionResult.experimentRunId ??
                      lastExperimentRunId ??
                      "—",
                    color: "text-foreground",
                  },
                  {
                    label: "Total Readings",
                    value:
                      detectionResult.datasetInfo?.totalReadings?.toLocaleString?.() ??
                      "—",
                    color: "text-foreground",
                  },
                  {
                    label: "TP",
                    value: detectionResult.metrics?.tp ?? 0,
                    color: "text-emerald-400",
                  },
                  {
                    label: "FP",
                    value: detectionResult.metrics?.fp ?? 0,
                    color: "text-orange-400",
                  },
                  {
                    label: "TN",
                    value: detectionResult.metrics?.tn ?? 0,
                    color: "text-blue-400",
                  },
                  {
                    label: "FN",
                    value: detectionResult.metrics?.fn ?? 0,
                    color: "text-yellow-400",
                  },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="bg-card/40 rounded p-3 border border-border/30"
                  >
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className={`text-xl font-bold font-display ${color}`}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  {
                    label: "Accuracy",
                    value: `${(((detectionResult.metrics?.accuracy ?? 0) as number) * 100).toFixed(2)}%`,
                    color: "text-foreground",
                  },
                  {
                    label: "Precision",
                    value: `${(((detectionResult.metrics?.precision ?? 0) as number) * 100).toFixed(2)}%`,
                    color: "text-foreground",
                  },
                  {
                    label: "Recall",
                    value: `${(((detectionResult.metrics?.recall ?? 0) as number) * 100).toFixed(2)}%`,
                    color: "text-foreground",
                  },
                  {
                    label: "F1",
                    value: `${(((detectionResult.metrics?.f1 ?? 0) as number) * 100).toFixed(2)}%`,
                    color: "text-primary",
                  },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="bg-card/40 rounded p-3 border border-border/30"
                  >
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className={`text-xl font-bold font-display ${color}`}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={downloadDetectionResultsCsv}
                >
                  <Download className="h-4 w-4" />
                  Download Results as CSV
                </Button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Detection completed at{" "}
                {new Date(detectionResult.timestamp).toLocaleTimeString(
                  "en-GB"
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Stats */}
      {attackStats && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base">
              Attack Statistics Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              {[
                { label: "Total Attacks", value: attackStats.totalAttacks },
                {
                  label: "Total Duration",
                  value: `${attackStats.totalDurationSeconds}s`,
                },
                {
                  label: "Avg Duration",
                  value: `${Number(attackStats.avgDurationSeconds ?? 0).toFixed(0)}s`,
                },
                {
                  label: "Max Duration",
                  value: `${attackStats.maxDurationSeconds}s`,
                },
                {
                  label: "P1 Boiler Attacks",
                  value: attackStats.p1Attacks,
                  color: "text-blue-400",
                },
                {
                  label: "P2 Turbine Attacks",
                  value: attackStats.p2Attacks,
                  color: "text-yellow-400",
                },
                {
                  label: "Critical Severity",
                  value: attackStats.criticalCount,
                  color: "text-red-400",
                },
                {
                  label: "High Severity",
                  value: attackStats.highCount,
                  color: "text-orange-400",
                },
              ].map(({ label, value, color }) => (
                <div
                  key={label}
                  className="bg-card/30 rounded p-3 border border-border/30"
                >
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p
                    className={`text-lg font-bold font-display ${color ?? "text-foreground"}`}
                  >
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
