import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Download,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
} from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const METRICS = [
  "Payload Entropy",
  "Inter-Arrival Time",
  "Packet Rate",
  "Byte Rate",
  "TCP Window Size",
  "Packet Length",
  "Anomaly Score",
] as const;

const PROTOCOLS = [
  "Global",
  "Modbus",
  "DNP3",
  "PROFINET",
  "UDP",
  "ICMP",
  "ARP",
] as const;

type Metric = (typeof METRICS)[number];
type Protocol = (typeof PROTOCOLS)[number];

export default function BaselineAnalytics() {
  const { loading: authLoading } = useAuth();
  const [selectedMetric, setSelectedMetric] = useState<Metric | null>(null);
  const [selectedProtocol, setSelectedProtocol] = useState<Protocol | null>(null);
  const [filterMetric, setFilterMetric] = useState<string | null>(null);
  const [filterProtocol, setFilterProtocol] = useState<string | null>(null);

  // Real data from DB via tRPC
  const {
    data: matrix,
    isLoading: matrixLoading,
    refetch: refetchMatrix,
  } = trpc.dashboard.baselineMatrix.useQuery(undefined, {
    refetchInterval: 60_000,
  });

  const { data: cellDetail, isLoading: cellLoading } =
    trpc.dashboard.baselineCellDetail.useQuery(
      { metric: selectedMetric ?? "", protocol: selectedProtocol ?? "Global" },
      { enabled: !!selectedMetric && !!selectedProtocol }
    );

  // Helpers
  const getDeviationColorByPct = (cv: number, hasData: boolean): string => {
    if (!hasData) return "bg-gray-800/60";
    const abs = Math.abs(cv);
    if (abs < 5) return "bg-green-900/50";
    if (abs < 15) return "bg-yellow-900/50";
    if (abs < 30) return "bg-orange-900/50";
    return "bg-red-900/50";
  };

  const getDeviationIcon = (cv: number, hasData: boolean) => {
    if (!hasData) return <Minus className="h-3 w-3 text-gray-500" />;
    if (Math.abs(cv) < 5) return <Minus className="h-3 w-3 text-green-400" />;
    if (cv > 0) return <TrendingUp className="h-3 w-3 text-red-400" />;
    return <TrendingDown className="h-3 w-3 text-blue-400" />;
  };

  const getCell = (metric: string, protocol: string) =>
    matrix?.find(c => c.metric === metric && c.protocol === protocol);

  const exportBaselineData = () => {
    if (!matrix || matrix.length === 0) return;
    const headers = [
      "Metric","Protocol","Baseline Avg","Min Value","Max Value","Std Dev","Sample Count","Calculated At","Has Data",
    ];
    const rows = matrix.map(c => [
      c.metric,
      c.protocol,
      c.avgValue.toFixed(4),
      c.minValue.toFixed(4),
      c.maxValue.toFixed(4),
      c.stdDev.toFixed(4),
      String(c.sampleCount),
      c.calculatedAt ? new Date(c.calculatedAt).toLocaleString("en-GB") : "N/A",
      c.hasData ? "Yes" : "No",
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `baseline-analytics-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isLoading = authLoading || matrixLoading;
  const hasAnyData = matrix?.some(c => c.hasData) ?? false;
  const visibleMetrics = filterMetric ? METRICS.filter(m => m === filterMetric) : [...METRICS];
  const visibleProtocols = filterProtocol ? PROTOCOLS.filter(p => p === filterProtocol) : [...PROTOCOLS];

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Baseline Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Baseline matrix (7 metrics × 7 protocols). Values are calculated from available captured or ingested data; empty cells mean no data is available.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => void refetchMatrix()}
            className="gap-2"
            disabled={matrixLoading}
          >
            <RefreshCw className={`h-4 w-4 ${matrixLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={exportBaselineData} className="gap-2" disabled={!hasAnyData}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle>Filter Options</CardTitle>
          <CardDescription>Filter the matrix by metric or protocol</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-4">
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Metric</label>
            <Select
              value={filterMetric || "all"}
              onValueChange={v => setFilterMetric(v === "all" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Metrics" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Metrics</SelectItem>
                {METRICS.map(m => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Protocol</label>
            <Select
              value={filterProtocol || "all"}
              onValueChange={v => setFilterProtocol(v === "all" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Protocols" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Protocols</SelectItem>
                {PROTOCOLS.map(p => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Loading skeleton */}
      {isLoading && (
        <div className="flex flex-col gap-4 py-4">
          <div className="h-[200px] bg-card/20 animate-pulse rounded-xl border border-border/50" />
          <div className="h-[400px] bg-card/20 animate-pulse rounded-xl border border-border/50" />
        </div>
      )}

      {/* No data notice */}
      {!isLoading && !hasAnyData && (
        <Card className="bg-card/50 border-yellow-500/30">
          <CardContent className="flex items-center gap-3 py-6">
            <AlertCircle className="h-5 w-5 text-yellow-400 shrink-0" />
            <div>
              <p className="font-medium text-yellow-300">No baseline data available</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                Baselines are calculated from available records in trk25_features and traffic_logs. Start a demo replay or connect a configured sensor and ingest traffic to populate this view.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Heatmap Matrix */}
      {!isLoading && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle>Baseline Matrix Heatmap</CardTitle>
            <CardDescription>
              Seven-day averages from available records. Select a populated cell to view details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border border-border p-3 text-left bg-muted/50 font-semibold whitespace-nowrap">
                      Metric
                    </th>
                    {visibleProtocols.map(protocol => (
                      <th
                        key={protocol}
                        className="border border-border p-3 text-center bg-muted/50 font-semibold whitespace-nowrap"
                      >
                        {protocol}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleMetrics.map(metric => (
                    <tr key={metric}>
                      <td className="border border-border p-3 font-medium bg-muted/30 whitespace-nowrap">
                        {metric}
                      </td>
                      {visibleProtocols.map(protocol => {
                        const cell = getCell(metric, protocol);
                        const hasData = cell?.hasData ?? false;
                        const avg = cell?.avgValue ?? 0;
                        const stdDev = cell?.stdDev ?? 0;
                        const cv = avg > 0 ? (stdDev / avg) * 100 : 0;
                        return (
                          <td
                            key={`${metric}-${protocol}`}
                            className={`border border-border p-3 text-center cursor-pointer hover:opacity-80 transition-opacity ${getDeviationColorByPct(cv, hasData)}`}
                            onClick={() => {
                              setSelectedMetric(metric as Metric);
                              setSelectedProtocol(protocol as Protocol);
                            }}
                            title={
                              hasData
                                ? `Avg: ${avg.toFixed(4)} | StdDev: ${stdDev.toFixed(4)} | n=${cell?.sampleCount}`
                                : "No data"
                            }
                          >
                            {hasData ? (
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex items-center gap-1">
                                  {getDeviationIcon(cv, hasData)}
                                  <span className="text-xs font-mono">
                                    {avg < 1 ? avg.toFixed(4) : avg < 1000 ? avg.toFixed(2) : avg.toFixed(0)}
                                  </span>
                                </div>
                                <Badge
                                  variant={cv > 30 ? "destructive" : cv > 15 ? "default" : "secondary"}
                                  className="text-xs"
                                >
                                  CV {cv.toFixed(1)}%
                                </Badge>
                                {cell?.dataSource?.includes("training") && (
                                  <span className="text-[10px] text-amber-400/80 font-medium">
                                    training
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">N/A</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="mt-6 flex flex-wrap items-center gap-6 justify-center">
              {[
                { bg: "bg-green-900/50", label: "<5% CV (Stable)" },
                { bg: "bg-yellow-900/50", label: "5-15% CV (Low)" },
                { bg: "bg-orange-900/50", label: "15-30% CV (Moderate)" },
                { bg: "bg-red-900/50", label: ">30% CV (High)" },
                { bg: "bg-gray-800/60", label: "No data" },
              ].map(({ bg, label }) => (
                <div key={label} className="flex items-center gap-2">
                  <div className={`w-4 h-4 ${bg} border border-border`} />
                  <span className="text-sm text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Baseline Detail Panel */}
      {selectedMetric && selectedProtocol && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle>
              Details: {selectedMetric} &mdash; {selectedProtocol}
            </CardTitle>
            <CardDescription>
              Current value (last hour) compared with the stored rolling seven-day baseline
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {cellLoading ? (
              <div className="h-20 bg-card/20 animate-pulse rounded-lg" />
            ) : cellDetail ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Baseline average (7 days)</p>
                    <p className="text-2xl font-bold font-mono">
                      {cellDetail.baselineAvg === 0 ? (
                        <span className="text-muted-foreground text-base">N/A</span>
                      ) : cellDetail.baselineAvg < 1 ? (
                        cellDetail.baselineAvg.toFixed(6)
                      ) : (
                        cellDetail.baselineAvg.toFixed(4)
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Current value (1 hour)</p>
                    <p className="text-2xl font-bold font-mono">
                      {cellDetail.sampleCount === 0 ? (
                        <span className="text-muted-foreground text-base italic">No recent traffic</span>
                      ) : cellDetail.currentValue < 1 ? (
                        cellDetail.currentValue.toFixed(6)
                      ) : (
                        cellDetail.currentValue.toFixed(4)
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Deviation</p>
                    <p
                      className={`text-2xl font-bold font-mono ${
                        Math.abs(cellDetail.deviation) > 30
                          ? "text-red-400"
                          : Math.abs(cellDetail.deviation) > 15
                          ? "text-orange-400"
                          : Math.abs(cellDetail.deviation) > 5
                          ? "text-yellow-400"
                          : "text-green-400"
                      }`}
                    >
                      {cellDetail.baselineAvg === 0 || cellDetail.sampleCount === 0
                        ? "-"
                        : `${cellDetail.deviation >= 0 ? "+" : ""}${cellDetail.deviation.toFixed(2)}%`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border">
                  <div>
                    <p className="text-sm text-muted-foreground">Minimum (7 days)</p>
                    <p className="text-sm font-medium font-mono">
                      {(cellDetail.minValue ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Maximum (7 days)</p>
                    <p className="text-sm font-medium font-mono">
                      {(cellDetail.maxValue ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Std Dev</p>
                    <p className="text-sm font-medium font-mono">
                      {(cellDetail.stdDev ?? 0).toFixed(4)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Samples (1h)</p>
                    <p className="text-sm font-medium">
                      {cellDetail.sampleCount.toLocaleString("en-GB")} records
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Baseline calculated at</p>
                    <p className="text-sm font-medium">
                      {cellDetail.calculatedAt
                        ? new Date(cellDetail.calculatedAt).toLocaleString("en-GB")
                        : "Never"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Data source</p>
                    <p className="text-sm font-medium">
                      {cellDetail.dataSource ? (
                        <span className={cellDetail.dataSource.includes("training") ? "text-amber-400" : "text-green-400"}>
                          {cellDetail.dataSource.includes("training") ? "Training data (ingested_records)" : "Captured traffic (trk25_features / traffic_logs)"}
                        </span>
                      ) : (
                        <span className="text-muted-foreground italic">Unknown</span>
                      )}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Rolling period</p>
                    <p className="text-sm font-medium">7 days</p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">No data is available for this cell.</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

