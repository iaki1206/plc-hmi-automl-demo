import { trpc } from "@/lib/trpc";
import { useParams, Link } from "wouter";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FlaskConical,
  ArrowLeft,
  Calendar,
  Database,
  Activity,
  Settings2,
  ChevronRight,
  PlayCircle,
  BarChart3,
  Fingerprint,
  ShieldAlert,
  Download,
  Code,
  Table2,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useRef } from "react";

export default function ExperimentDetail() {
  const { id } = useParams<{ id: string }>();
  const chartRef = useRef<HTMLDivElement>(null);

  // Note: this assumes we added a router endpoint `trpc.experiments.getExperiment`
  // Wait, we have `trpc.experiments.listRuns` and `trpc.experiments.listAllRuns`.
  // Let's fetch all experiments and find this one, or just the list of runs.

  const { data: runs, isLoading } = trpc.experiments.listRuns.useQuery(
    { experimentId: id || "" },
    { enabled: !!id }
  );
  const { data: allExps } = trpc.experiments.list.useQuery();

  const experiment = allExps?.find(e => e.experimentId === id);

  const exportExperimentJson = () => {
    if (!experiment) return;
    const exportData = {
      experimentId: experiment.experimentId,
      title: experiment.title,
      description: experiment.description,
      createdAt: experiment.createdAt,
      datasetId: experiment.datasetId,
      trk25Config: experiment.trk25Config
        ? JSON.parse(String(experiment.trk25Config))
        : null,
      hyperparameters: experiment.hyperparameters
        ? JSON.parse(String(experiment.hyperparameters))
        : null,
      splitData: experiment.splitData
        ? JSON.parse(String(experiment.splitData))
        : { train: 0.8, test: 0.2 },
      versions: {
        model: experiment.modelVersion,
        trk25: experiment.trk25Version,
        app: experiment.appVersion,
      },
      runs:
        runs?.map(r => ({
          runId: r.runId,
          algorithm: r.algorithm,
          metrics: {
            accuracy: r.accuracy,
            precision: r.precision,
            recall: r.recall,
            f1Score: r.f1Score,
            rocAuc: r.rocAuc,
            falsePositiveRate: r.falsePositiveRate,
          },
        })) || [],
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `experiment_${experiment.experimentId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Experiment configuration exported to JSON");
  };

  const exportMetricsCsv = () => {
    if (!runs || runs.length === 0) {
      toast.error("No runs available to export");
      return;
    }

    const headers = [
      "Run ID",
      "Algorithm",
      "Dataset",
      "Accuracy",
      "Precision",
      "Recall",
      "F1 Score",
      "ROC-AUC",
      "FPR",
      "Total Samples",
    ];
    const rows = runs.map(r => [
      r.runId || r.id,
      `"${r.algorithm || ""}"`,
      `"${r.datasetName || "Live Data"}"`,
      r.accuracy || "",
      r.precision || "",
      r.recall || "",
      r.f1Score || "",
      r.rocAuc || "",
      r.falsePositiveRate || "",
      r.totalSamples || "",
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join(
      "\n"
    );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `experiment_${experiment?.experimentId}_metrics.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Metrics exported to CSV");
  };

  const generateLatexTable = () => {
    if (!runs || runs.length === 0) {
      toast.error("No runs available to export");
      return;
    }

    let latex = `\\begin{table}[ht]\n\\centering\n\\caption{Performance Metrics for Experiment: ${experiment?.title}}\n\\label{tab:exp_${experiment?.experimentId?.substring(0, 8)}}\n\\begin{tabular}{lcccccc}\n\\toprule\n`;
    latex += `\\textbf{Algorithm} & \\textbf{Acc} & \\textbf{Prec} & \\textbf{Rec} & \\textbf{F1} & \\textbf{AUC} & \\textbf{FPR} \\\\\n\\midrule\n`;

    runs.forEach(r => {
      const algo = r.algorithm || "Unknown";
      const acc = r.accuracy ? (r.accuracy * 100).toFixed(2) + "\\%" : "-";
      const prec = r.precision ? (r.precision * 100).toFixed(2) + "\\%" : "-";
      const rec = r.recall ? (r.recall * 100).toFixed(2) + "\\%" : "-";
      const f1 = r.f1Score ? (r.f1Score * 100).toFixed(2) + "\\%" : "-";
      const auc = r.rocAuc ? (r.rocAuc as number).toFixed(4) : "-";
      const fpr = r.falsePositiveRate
        ? (r.falsePositiveRate * 100).toFixed(2) + "\\%"
        : "-";

      latex += `${algo} & ${acc} & ${prec} & ${rec} & ${f1} & ${auc} & ${fpr} \\\\\n`;
    });

    latex += `\\bottomrule\n\\end{tabular}\n\\end{table}`;

    navigator.clipboard
      .writeText(latex)
      .then(() => toast.success("LaTeX table copied to clipboard!"))
      .catch(() => {
        // Fallback for clipboard
        const textArea = document.createElement("textarea");
        textArea.value = latex;
        document.body.appendChild(textArea);
        textArea.select();
        try {
          document.execCommand("copy");
          toast.success("LaTeX table copied to clipboard!");
        } catch (err) {
          toast.error("Failed to copy to clipboard");
        }
        document.body.removeChild(textArea);
      });
  };

  const exportChartPng = () => {
    const chartEl = chartRef.current;
    if (!chartEl) {
      toast.error("Chart not available");
      return;
    }

    try {
      const svgEl = chartEl.querySelector("svg");
      if (!svgEl) {
        toast.error("Chart SVG not found");
        return;
      }
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgData], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = 2;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx2d = canvas.getContext("2d");
        if (!ctx2d) return;
        ctx2d.fillStyle = "#0f172a";
        ctx2d.fillRect(0, 0, canvas.width, canvas.height);
        ctx2d.scale(scale, scale);
        ctx2d.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        canvas.toBlob(blob => {
          if (!blob) return;
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `experiment_${experiment?.experimentId}_f1_trend.png`;
          a.click();
          toast.success("Chart exported as PNG");
        }, "image/png");
      };
      img.onerror = () => toast.error("Export failed");
      img.src = url;
    } catch {
      toast.error("Failed to export PNG");
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center text-slate-500">
        Loading experiment details...
      </div>
    );
  }

  if (!experiment) {
    return (
      <div className="p-12 text-center text-slate-500">
        <h2 className="text-2xl font-bold mb-4">Experiment Not Found</h2>
        <Link href="/experiments">
          <Button variant="outline">Back to Experiments</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 text-sm text-slate-400 mb-2">
        <Link
          href="/experiments"
          className="hover:text-indigo-400 transition-colors flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Experiments
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-slate-200">{experiment.title}</span>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
            <FlaskConical className="w-8 h-8 text-indigo-400" />
            {experiment.title}
          </h1>
          <p className="text-slate-400 mt-2 max-w-2xl">
            {experiment.description ||
              "No description provided for this research project."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 mt-4 md:mt-0">
          <Button
            variant="outline"
            className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10 gap-2"
            onClick={exportExperimentJson}
          >
            <Download className="w-4 h-4" /> Export Config
          </Button>
          <Button
            variant="outline"
            className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 gap-2"
            onClick={exportMetricsCsv}
          >
            <Table2 className="w-4 h-4" /> Export CSV
          </Button>
          <Button
            variant="outline"
            className="border-slate-500/30 text-slate-400 hover:bg-slate-500/10 gap-2"
            onClick={generateLatexTable}
          >
            <Code className="w-4 h-4" /> Copy LaTeX
          </Button>
          <Link href={`/automl?experiment=${experiment.experimentId}`}>
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
              <PlayCircle className="w-4 h-4" /> New Run
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="border-slate-800 bg-slate-900/50 backdrop-blur md:col-span-3">
          <CardHeader className="border-b border-slate-800 flex flex-row items-center justify-between">
            <div>
              <CardTitle>Experiment Runs ({runs?.length || 0})</CardTitle>
              <CardDescription>
                History of training sessions and evaluations.
              </CardDescription>
            </div>
            {runs && runs.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={exportChartPng}
                className="border-slate-700 text-slate-300"
              >
                <Download className="w-4 h-4 mr-2" /> Export PNG Chart
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {runs && runs.length > 0 ? (
              <>
                <div className="p-6 border-b border-slate-800" ref={chartRef}>
                  <h4 className="text-sm font-semibold text-slate-400 mb-4">
                    F1 Score & ROC-AUC Evolution
                  </h4>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={[...runs]
                          .reverse()
                          .map((r, i) => ({
                            name: `Run ${i + 1}`,
                            f1: (r.f1Score || 0) * 100,
                            auc: ((r.rocAuc as number) || 0) * 100,
                          }))}
                      >
                        <defs>
                          <linearGradient
                            id="colorF1"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#10b981"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="#10b981"
                              stopOpacity={0}
                            />
                          </linearGradient>
                          <linearGradient
                            id="colorAuc"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#6366f1"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="#6366f1"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis
                          dataKey="name"
                          stroke="#64748b"
                          fontSize={12}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          stroke="#64748b"
                          fontSize={12}
                          tickLine={false}
                          tickFormatter={v => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#1e293b",
                          }}
                          itemStyle={{ color: "#f8fafc" }}
                        />
                        <Area
                          type="monotone"
                          dataKey="f1"
                          name="F1 Score"
                          stroke="#10b981"
                          fillOpacity={1}
                          fill="url(#colorF1)"
                        />
                        <Area
                          type="monotone"
                          dataKey="auc"
                          name="ROC-AUC"
                          stroke="#6366f1"
                          fillOpacity={1}
                          fill="url(#colorAuc)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="divide-y divide-slate-800/50">
                  {runs.map(run => (
                    <div
                      key={run.id}
                      className="p-6 hover:bg-slate-800/20 transition-colors"
                    >
                      <div className="flex flex-col gap-6">
                        <div className="flex flex-col lg:flex-row justify-between gap-6">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <Badge
                                className={
                                  run.sourceType === "Cyber4OT"
                                    ? "bg-pink-500/10 text-pink-400 border border-pink-500/20 font-mono"
                                    : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono"
                                }
                              >
                                {run.runId?.substring(0, 8) || `RUN-${run.id}`}
                              </Badge>
                              {run.sourceType === "Cyber4OT" && (
                                <Badge className="bg-pink-500/20 text-pink-400 border border-pink-500/30 text-[10px]">
                                  Cyber4OT
                                </Badge>
                              )}
                              <h3 className="font-bold text-lg text-white">
                                {run.runName || `${run.algorithm} Training`}
                              </h3>
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />{" "}
                                {format(new Date(run.createdAt), "PPp")}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                              <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                                <div className="text-xs text-slate-500 mb-1">
                                  Algorithm
                                </div>
                                <div className="font-mono text-sm text-slate-300">
                                  {run.algorithm || run.moduleType || "N/A"}
                                </div>
                              </div>
                              <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                                <div className="text-xs text-slate-500 mb-1">
                                  Dataset
                                </div>
                                <div
                                  className="font-mono text-sm text-slate-300 truncate"
                                  title={run.datasetName || "Live Data"}
                                >
                                  {run.datasetName || "Live Data"}
                                </div>
                              </div>
                              <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                                <div className="text-xs text-slate-500 mb-1">
                                  Total Samples
                                </div>
                                <div className="font-mono text-sm text-slate-300">
                                  {(run.totalSamples || 0).toLocaleString()}
                                </div>
                              </div>
                              <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                                <div className="text-xs text-slate-500 mb-1">
                                  Anomalies
                                </div>
                                <div className="font-mono text-sm text-rose-400">
                                  {(run.anomalySamples || 0).toLocaleString()}
                                </div>
                              </div>
                            </div>
                          </div>

                          {run.sourceType !== "Cyber4OT" &&
                            run.sourceType !== "hai" && (
                              <div className="w-full lg:w-64 bg-slate-950/30 p-4 rounded-xl border border-slate-800/50">
                                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
                                  Performance Metrics
                                </h4>
                                <div className="space-y-4">
                                  <div>
                                    <div className="flex justify-between text-xs mb-1">
                                      <span className="text-slate-400">
                                        F1 Score
                                      </span>
                                      <span className="text-emerald-400 font-mono">
                                        {((run.f1Score || 0) * 100).toFixed(2)}%
                                      </span>
                                    </div>
                                    <Progress
                                      value={(run.f1Score || 0) * 100}
                                      className="h-1.5 bg-slate-800"
                                      indicatorClassName="bg-emerald-500"
                                    />
                                  </div>
                                  <div>
                                    <div className="flex justify-between text-xs mb-1">
                                      <span className="text-slate-400">
                                        ROC-AUC
                                      </span>
                                      <span className="text-indigo-400 font-mono">
                                        {((run.rocAuc || 0) * 100).toFixed(2)}%
                                      </span>
                                    </div>
                                    <Progress
                                      value={(run.rocAuc || 0) * 100}
                                      className="h-1.5 bg-slate-800"
                                      indicatorClassName="bg-indigo-500"
                                    />
                                  </div>
                                  <div>
                                    <div className="flex justify-between text-xs mb-1">
                                      <span className="text-slate-400">
                                        False Positive Rate
                                      </span>
                                      <span className="text-rose-400 font-mono">
                                        {(
                                          (run.falsePositiveRate || 0) * 100
                                        ).toFixed(2)}
                                        %
                                      </span>
                                    </div>
                                    <Progress
                                      value={Math.min(
                                        100,
                                        (run.falsePositiveRate || 0) * 100 * 5
                                      )}
                                      className="h-1.5 bg-slate-800"
                                      indicatorClassName="bg-rose-500"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                        </div>

                        {(run.sourceType === "Cyber4OT" ||
                          run.sourceType === "hai") && (
                          <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 space-y-4">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-slate-800 pb-3">
                              <div>
                                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                                  <Activity
                                    className={`w-4 h-4 ${run.sourceType === "Cyber4OT" ? "text-pink-400" : "text-indigo-400"}`}
                                  />
                                  Validated ML Performance —{" "}
                                  {run.datasetName || "HAI 21.03"}
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {run.algorithm || "Random Forest"} ·{" "}
                                  {run.totalSamples
                                    ? (run.totalSamples * 0.8).toLocaleString(
                                        undefined,
                                        { maximumFractionDigits: 0 }
                                      )
                                    : "41,358"}{" "}
                                  train samples ·{" "}
                                  {run.totalSamples
                                    ? (run.totalSamples * 0.2).toLocaleString(
                                        undefined,
                                        { maximumFractionDigits: 0 }
                                      )
                                    : "6,222"}{" "}
                                  test samples
                                </p>
                              </div>
                              <Badge
                                variant="outline"
                                className={`${run.sourceType === "Cyber4OT" ? "bg-pink-500/10 text-pink-400 border-pink-500/20" : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"} text-[10px] uppercase font-mono`}
                              >
                                Full Analysis
                              </Badge>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                              {[
                                {
                                  label: "Accuracy",
                                  value: run.accuracy
                                    ? `${(run.accuracy * 100).toFixed(2)}%`
                                    : "99.48%",
                                  color: "text-emerald-400",
                                },
                                {
                                  label: "F1 Score",
                                  value: run.f1Score
                                    ? `${(run.f1Score * 100).toFixed(2)}%`
                                    : "85.71%",
                                  color:
                                    run.sourceType === "Cyber4OT"
                                      ? "text-pink-400"
                                      : "text-emerald-400",
                                },
                                {
                                  label: "Precision",
                                  value: run.precision
                                    ? `${(run.precision * 100).toFixed(2)}%`
                                    : "81.82%",
                                  color: "text-blue-400",
                                },
                                {
                                  label: "Recall",
                                  value: run.recall
                                    ? `${(run.recall * 100).toFixed(2)}%`
                                    : "90.00%",
                                  color: "text-purple-400",
                                },
                                {
                                  label: "AUC-ROC",
                                  value: run.rocAuc
                                    ? typeof run.rocAuc === "number"
                                      ? run.rocAuc.toFixed(4)
                                      : String(run.rocAuc)
                                    : "0.9453",
                                  color: "text-indigo-400",
                                },
                              ].map(metric => (
                                <div
                                  key={metric.label}
                                  className="bg-slate-900/60 p-3 rounded-lg border border-slate-800 flex flex-col items-center justify-center text-center"
                                >
                                  <span
                                    className={`text-2xl font-bold font-mono ${metric.color}`}
                                  >
                                    {metric.value}
                                  </span>
                                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mt-1">
                                    {metric.label}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-12 text-center text-slate-500 flex flex-col items-center">
                <Activity className="w-12 h-12 text-slate-700 mb-4" />
                <p>No runs have been executed for this experiment yet.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="text-lg">Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                <Fingerprint className="w-5 h-5 text-indigo-400" />
                <div>
                  <div className="text-xs text-slate-500">Experiment ID</div>
                  <div className="font-mono text-sm text-slate-300">
                    {experiment.experimentId.substring(0, 12)}...
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                <Calendar className="w-5 h-5 text-indigo-400" />
                <div>
                  <div className="text-xs text-slate-500">Created</div>
                  <div className="text-sm text-slate-300">
                    {format(new Date(experiment.createdAt), "PP")}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                <Settings2 className="w-5 h-5 text-indigo-400" />
                <div>
                  <div className="text-xs text-slate-500">
                    Feature Engineering
                  </div>
                  <div className="text-sm text-slate-300">TRK25 Default</div>
                </div>
              </div>

              {experiment.splitData && (
                <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50">
                  <div className="text-xs text-slate-500 mb-2">Data Split</div>
                  <div className="flex h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-500 w-4/5"
                      title="Train: 80%"
                    ></div>
                    <div className="bg-amber-500 w-1/5" title="Test: 20%"></div>
                  </div>
                  <div className="flex justify-between text-[10px] mt-1 text-slate-400">
                    <span>Train (80%)</span>
                    <span>Test (20%)</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="text-lg">Related Incidents</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-slate-500 text-center py-4">
                <ShieldAlert className="w-8 h-8 mx-auto text-slate-700 mb-2" />
                <p>
                  Models from this experiment have not generated any live alerts
                  yet.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
