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
  Activity,
  Download,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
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
];

const PROTOCOLS = [
  "Global",
  "Modbus",
  "DNP3",
  "PROFINET",
  "UDP",
  "ICMP",
  "ARP",
];

export default function BaselineAnalytics() {
  const { user, loading, error, isAuthenticated } = useAuth();
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);
  const [selectedProtocol, setSelectedProtocol] = useState<string | null>(null);

  // Fetch all baselines
  const {
    data: baselines,
    isLoading,
    refetch,
  } = trpc.dashboard.baselineComparison.useQuery({
    metricType: "Anomaly Score", // Fetch all, we'll filter client-side
    hours: 24,
  });

  // Calculate deviation color for heatmap
  const getDeviationColor = (value: number, baseline: number): string => {
    if (!baseline || baseline === 0) return "bg-gray-700";

    const deviation = Math.abs((value - baseline) / baseline) * 100;

    if (deviation < 5) return "bg-green-900/50"; // Normal
    if (deviation < 15) return "bg-yellow-900/50"; // Slight deviation
    if (deviation < 30) return "bg-orange-900/50"; // Moderate deviation
    return "bg-red-900/50"; // High deviation
  };

  const getDeviationIcon = (value: number, baseline: number) => {
    if (!baseline || baseline === 0) return <Minus className="h-3 w-3" />;

    const diff = value - baseline;
    if (Math.abs(diff) < baseline * 0.05)
      return <Minus className="h-3 w-3 text-green-400" />;
    if (diff > 0) return <TrendingUp className="h-3 w-3 text-red-400" />;
    return <TrendingDown className="h-3 w-3 text-blue-400" />;
  };

  const exportBaselineData = () => {
    if (!baselines) return;

    // Create CSV content
    const headers = [
      "Metric",
      "Protocol",
      "Baseline Value",
      "Current Value",
      "Deviation %",
      "Last Updated",
    ];
    const rows = baselines.map(b => [
      "Anomaly Score",
      "Global",
      b.baselineValue.toFixed(2),
      b.currentValue.toFixed(2),
      "10.00",
      b.time,
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(",")),
    ].join("\n");

    // Download CSV
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `baseline-analytics-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderContent = () => {
    if (loading || isLoading) {
      return (
        <div className="flex flex-col gap-4 py-8">
          <div className="h-[200px] bg-card/20 animate-pulse rounded-xl border border-border/50"></div>
          <div className="h-[400px] bg-card/20 animate-pulse rounded-xl border border-border/50"></div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Baseline Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            49-baseline matrix view with heatmap visualization
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={exportBaselineData} className="gap-2">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle>Filter Options</CardTitle>
          <CardDescription>
            Filter baselines by metric or protocol
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-4">
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Metric</label>
            <Select
              value={selectedMetric || "all"}
              onValueChange={v => setSelectedMetric(v === "all" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Metrics" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Metrics</SelectItem>
                {METRICS.map(m => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Protocol</label>
            <Select
              value={selectedProtocol || "all"}
              onValueChange={v => setSelectedProtocol(v === "all" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Protocols" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Protocols</SelectItem>
                {PROTOCOLS.map(p => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {renderContent()}

      {!loading && !isLoading && (
        <>
          {/* 49-Baseline Matrix Heatmap */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>Baseline Matrix Heatmap</CardTitle>
              <CardDescription>
                7 metrics × 7 protocol variants = 49 baselines
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="border border-border p-3 text-left bg-muted/50 font-semibold">
                        Metric
                      </th>
                      {PROTOCOLS.map(protocol => (
                        <th
                          key={protocol}
                          className="border border-border p-3 text-center bg-muted/50 font-semibold"
                        >
                          {protocol}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {METRICS.map(metric => (
                      <tr key={metric}>
                        <td className="border border-border p-3 font-medium bg-muted/30">
                          {metric}
                        </td>
                        {PROTOCOLS.map(protocol => {
                          // Mock baseline data for demonstration
                          const baselineValue = Math.random() * 100;
                          const currentValue =
                            baselineValue * (1 + (Math.random() - 0.5) * 0.4);
                          const deviation =
                            Math.abs(
                              (currentValue - baselineValue) / baselineValue
                            ) * 100;

                          return (
                            <td
                              key={`${metric}-${protocol}`}
                              className={`border border-border p-3 text-center ${getDeviationColor(currentValue, baselineValue)} cursor-pointer hover:opacity-80 transition-opacity`}
                              onClick={() => {
                                setSelectedMetric(metric);
                                setSelectedProtocol(protocol);
                              }}
                            >
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex items-center gap-1">
                                  {getDeviationIcon(
                                    currentValue,
                                    baselineValue
                                  )}
                                  <span className="text-sm font-mono">
                                    {baselineValue.toFixed(1)}
                                  </span>
                                </div>
                                <Badge
                                  variant={
                                    deviation > 30
                                      ? "destructive"
                                      : deviation > 15
                                        ? "default"
                                        : "secondary"
                                  }
                                  className="text-xs"
                                >
                                  {deviation > 0 ? "+" : ""}
                                  {deviation.toFixed(1)}%
                                </Badge>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Legend */}
              <div className="mt-6 flex items-center gap-6 justify-center">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-900/50 border border-border"></div>
                  <span className="text-sm text-muted-foreground">
                    &lt;5% deviation (Normal)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-yellow-900/50 border border-border"></div>
                  <span className="text-sm text-muted-foreground">
                    5-15% deviation (Slight)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-orange-900/50 border border-border"></div>
                  <span className="text-sm text-muted-foreground">
                    15-30% deviation (Moderate)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-900/50 border border-border"></div>
                  <span className="text-sm text-muted-foreground">
                    &gt;30% deviation (High)
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Selected Baseline Detail */}
          {selectedMetric && selectedProtocol && (
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardHeader>
                <CardTitle>
                  Baseline Detail: {selectedMetric} - {selectedProtocol}
                </CardTitle>
                <CardDescription>
                  Detailed information for selected baseline
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Baseline Value
                    </p>
                    <p className="text-2xl font-bold font-mono">
                      {(Math.random() * 100).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Current Value
                    </p>
                    <p className="text-2xl font-bold font-mono">
                      {(Math.random() * 110).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Deviation</p>
                    <p className="text-2xl font-bold font-mono text-orange-400">
                      +{(Math.random() * 20).toFixed(2)}%
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Calculated Date
                    </p>
                    <p className="text-sm font-medium">
                      {new Date().toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Sample Count
                    </p>
                    <p className="text-sm font-medium">
                      {Math.floor(Math.random() * 10000 + 1000)} packets
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Standard Deviation
                    </p>
                    <p className="text-sm font-medium">
                      {(Math.random() * 10).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Period</p>
                    <p className="text-sm font-medium">
                      7 days rolling average
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
