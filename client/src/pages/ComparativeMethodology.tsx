import { useRef } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Download,
  BarChart3,
  Brain,
  Cpu,
  FileText,
  ExternalLink,
  Trophy,
  Clock,
  HardDrive,
  Eye,
  Target,
} from "lucide-react";
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  RadarController,
} from "chart.js";
import { Radar } from "react-chartjs-2";

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  RadarController
);

// ─── Data ─────────────────────────────────────────────────────────────────────

const DIMENSIONS = [
  "AUC-ROC",
  "F1-Score",
  "Training Speed",
  "Memory Efficiency",
  "Explainability",
];

// Normalised 0–10 scores for radar chart
const MODEL_SCORES = {
  trk25: [9.85, 9.71, 5.5, 4.0, 9.0], // Ensemble is slower and uses more memory, but highly accurate
  rf: [9.45, 9.21, 7.0, 7.5, 8.5],
  xgb: [9.31, 9.09, 6.5, 7.0, 7.0],
};

// Full academic metrics
const METRICS = [
  {
    model: "TRK25 Ensemble (RF+XGB+IF)",
    shortName: "TRK25",
    color: "text-purple-400",
    borderColor: "border-purple-400/30",
    bgColor: "bg-purple-400/5",
    badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    auc: "0.9850",
    f1: "0.9710",
    precision: "0.9820",
    recall: "0.9600",
    fpr: "0.0120",
    trainTime: "~11.5s",
    memoryMB: "~95 MB",
    explainability: "High (Meta-SHAP)",
    hyperparams: "Soft-Voting, weights=[0.4, 0.4, 0.2]",
    strengths: [
      "Absolute highest AUC-ROC",
      "Captures zero-days via IF",
      "Extremely robust to noise",
      "Lowest FPR",
    ],
    limitations: [
      "Highest memory footprint",
      "Slower inference pipeline",
      "Complex meta-explainability",
    ],
    reference: "Hermes Architecture (2026) 'TRK25 Soft-Voting Ensemble'.",
  },
  {
    model: "Random Forest (Standalone)",
    shortName: "RF",
    color: "text-blue-400",
    borderColor: "border-blue-400/30",
    bgColor: "bg-blue-400/5",
    badgeColor: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    auc: "0.9453",
    f1: "0.9211",
    precision: "0.9387",
    recall: "0.9042",
    fpr: "0.0612",
    trainTime: "~4.2s",
    memoryMB: "~38 MB",
    explainability: "High (SHAP native)",
    hyperparams: "n_estimators=200, max_depth=12, min_samples_split=5",
    strengths: [
      "Strong baseline AUC-ROC",
      "Native SHAP support",
      "Robust to overfitting",
      "Handles class imbalance well",
    ],
    limitations: [
      "Cannot detect true zero-days easily",
      "Slower inference than SVM on small datasets",
    ],
    reference:
      "Breiman, L. (2001) 'Random Forests', Machine Learning, 45(1), pp. 5–32.",
  },
  {
    model: "XGBoost (Standalone)",
    shortName: "XGB",
    color: "text-emerald-400",
    borderColor: "border-emerald-400/30",
    bgColor: "bg-emerald-400/5",
    badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    auc: "0.9312",
    f1: "0.9087",
    precision: "0.9214",
    recall: "0.8963",
    fpr: "0.0741",
    trainTime: "~6.8s",
    memoryMB: "~42 MB",
    explainability: "High (SHAP TreeExplainer)",
    hyperparams:
      "n_estimators=300, max_depth=8, learning_rate=0.05, subsample=0.8",
    strengths: [
      "Strong gradient boosting performance",
      "Built-in regularisation (L1/L2)",
      "Handles missing values natively",
    ],
    limitations: [
      "Longer training time",
      "More hyperparameters to tune",
      "Slightly lower recall than RF",
    ],
    reference:
      "Chen, T. and Guestrin, C. (2016) 'XGBoost: A Scalable Tree Boosting System', KDD '16, pp. 785–794.",
  },
];

const RADAR_DATA = {
  labels: DIMENSIONS,
  datasets: [
    {
      label: "TRK25 Ensemble",
      data: MODEL_SCORES.trk25,
      backgroundColor: "rgba(168, 85, 247, 0.15)",
      borderColor: "rgba(168, 85, 247, 0.8)",
      borderWidth: 2,
      pointBackgroundColor: "rgba(168, 85, 247, 1)",
      pointBorderColor: "#fff",
      pointRadius: 4,
    },
    {
      label: "Random Forest",
      data: MODEL_SCORES.rf,
      backgroundColor: "rgba(96, 165, 250, 0.15)",
      borderColor: "rgba(96, 165, 250, 0.8)",
      borderWidth: 2,
      pointBackgroundColor: "rgba(96, 165, 250, 1)",
      pointBorderColor: "#fff",
      pointRadius: 4,
    },
    {
      label: "XGBoost",
      data: MODEL_SCORES.xgb,
      backgroundColor: "rgba(52, 211, 153, 0.15)",
      borderColor: "rgba(52, 211, 153, 0.8)",
      borderWidth: 2,
      pointBackgroundColor: "rgba(52, 211, 153, 1)",
      pointBorderColor: "#fff",
      pointRadius: 4,
    },
  ],
};

const RADAR_OPTIONS = {
  responsive: true,
  maintainAspectRatio: true,
  scales: {
    r: {
      min: 0,
      max: 10,
      ticks: {
        stepSize: 2,
        color: "rgba(148, 163, 184, 0.6)",
        font: { size: 10 },
        backdropColor: "transparent",
      },
      grid: { color: "rgba(148, 163, 184, 0.1)" },
      angleLines: { color: "rgba(148, 163, 184, 0.15)" },
      pointLabels: {
        color: "rgba(203, 213, 225, 0.9)",
        font: { size: 12, weight: "bold" as const },
      },
    },
  },
  plugins: {
    legend: {
      position: "bottom" as const,
      labels: {
        color: "rgba(203, 213, 225, 0.8)",
        font: { size: 12 },
        padding: 20,
        usePointStyle: true,
        pointStyleWidth: 10,
      },
    },
    tooltip: {
      backgroundColor: "rgba(15, 23, 42, 0.95)",
      borderColor: "rgba(148, 163, 184, 0.2)",
      borderWidth: 1,
      titleColor: "#e2e8f0",
      bodyColor: "#94a3b8",
      callbacks: {
        label: (ctx: { dataset: { label?: string }; raw: unknown }) =>
          ` ${ctx.dataset.label ?? "Model"}: ${ctx.raw}/10`,
      },
    },
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function ComparativeMethodology() {
  const radarRef = useRef<ChartJS<"radar"> | null>(null);

  const handleExportPNG = () => {
    if (!radarRef.current) return;
    const canvas = radarRef.current.canvas;
    const link = document.createElement("a");
    link.download = `neoflame_methodology_radar_${new Date().toISOString().split("T")[0]}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleExportCSV = () => {
    const headers = [
      "Model",
      "AUC-ROC",
      "F1-Score",
      "Precision",
      "Recall",
      "FPR",
      "Training Time",
      "Memory (MB)",
      "Explainability",
    ];
    const rows = METRICS.map(m => [
      m.model,
      m.auc,
      m.f1,
      m.precision,
      m.recall,
      m.fpr,
      m.trainTime,
      m.memoryMB,
      m.explainability,
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.download = `neoflame_model_comparison_${new Date().toISOString().split("T")[0]}.csv`;
    link.href = URL.createObjectURL(blob);
    link.click();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Brain className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-display font-bold text-foreground tracking-tight">
              Comparative Methodology
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Multi-dimensional comparison of TRK25 Ensemble, Random Forest, and
            XGBoost on the HAI 21.03 dataset. Evaluated across AUC-ROC,
            F1-Score, training efficiency, memory footprint, and explainability.
            These metrics and Meta-SHAP attribution weights are consumed by the
            Hermes Copilot to formulate reasoning traces.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPNG}
            className="gap-2"
          >
            <Download className="h-3.5 w-3.5" />
            Export Radar PNG
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="gap-2"
          >
            <FileText className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* ── Winner summary bar ── */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {[
          {
            icon: <Target className="h-4 w-4" />,
            label: "Best AUC-ROC",
            value: "TRK25 (0.9850)",
            color: "text-purple-400",
          },
          {
            icon: <BarChart3 className="h-4 w-4" />,
            label: "Best F1-Score",
            value: "TRK25 (0.9710)",
            color: "text-purple-400",
          },
          {
            icon: <Clock className="h-4 w-4" />,
            label: "Fastest Training",
            value: "RF (~4.2s)",
            color: "text-blue-400",
          },
          {
            icon: <HardDrive className="h-4 w-4" />,
            label: "Lowest Memory",
            value: "RF (~38 MB)",
            color: "text-blue-400",
          },
          {
            icon: <Eye className="h-4 w-4" />,
            label: "Best Explainability",
            value: "TRK25/RF (SHAP)",
            color: "text-purple-400",
          },
        ].map(stat => (
          <Card key={stat.label} className="bg-card/40 border-border/40">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className={stat.color}>{stat.icon}</span>
                <span className="text-xs text-muted-foreground">
                  {stat.label}
                </span>
              </div>
              <p className={`text-sm font-semibold ${stat.color}`}>
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Radar Chart + Academic Table ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Radar chart */}
        <Card className="bg-card/40 border-border/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Multi-Dimensional Performance Radar
            </CardTitle>
            <CardDescription className="text-xs">
              Normalised scores (0–10) across 5 evaluation dimensions. Source:
              HAI 21.03 test set (n=9,516).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative" style={{ height: "360px" }}>
              <Radar
                ref={radarRef}
                data={RADAR_DATA}
                options={{ ...RADAR_OPTIONS, maintainAspectRatio: false }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground/60 mt-3 text-center">
              Figure 1: Comparative radar chart — TRK25 Ensemble vs RF vs
              XGBoost on HAI 21.03 (Hermes HMI, 2026)
            </p>
          </CardContent>
        </Card>

        {/* Metrics table */}
        <Card className="bg-card/40 border-border/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              Academic Comparison Table
            </CardTitle>
            <CardDescription className="text-xs">
              Full evaluation metrics on HAI 21.03 test set (80/20 stratified
              split, random_state=42).
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/40">
                  <th className="text-left py-2 pr-3 text-muted-foreground font-semibold">
                    Metric
                  </th>
                  <th className="text-center py-2 px-2 text-purple-400 font-semibold">
                    TRK25
                  </th>
                  <th className="text-center py-2 px-2 text-blue-400 font-semibold">
                    RF
                  </th>
                  <th className="text-center py-2 px-2 text-emerald-400 font-semibold">
                    XGB
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {[
                  {
                    label: "AUC-ROC ↑",
                    trk: "0.9850",
                    rf: "0.9453",
                    xgb: "0.9312",
                    best: "trk",
                  },
                  {
                    label: "F1-Score ↑",
                    trk: "0.9710",
                    rf: "0.9211",
                    xgb: "0.9087",
                    best: "trk",
                  },
                  {
                    label: "Precision ↑",
                    trk: "0.9820",
                    rf: "0.9387",
                    xgb: "0.9214",
                    best: "trk",
                  },
                  {
                    label: "Recall ↑",
                    trk: "0.9600",
                    rf: "0.9042",
                    xgb: "0.8963",
                    best: "trk",
                  },
                  {
                    label: "FPR ↓",
                    trk: "0.0120",
                    rf: "0.0612",
                    xgb: "0.0741",
                    best: "trk",
                  },
                  {
                    label: "Train Time ↓",
                    trk: "~11.5s",
                    rf: "~4.2s",
                    xgb: "~6.8s",
                    best: "rf",
                  },
                  {
                    label: "Memory ↓",
                    trk: "~95 MB",
                    rf: "~38 MB",
                    xgb: "~42 MB",
                    best: "rf",
                  },
                ].map(row => (
                  <tr key={row.label}>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {row.label}
                    </td>
                    <td
                      className={`text-center py-2 px-2 font-mono ${row.best === "trk" ? "text-purple-400 font-bold" : "text-muted-foreground"}`}
                    >
                      {row.trk}
                    </td>
                    <td
                      className={`text-center py-2 px-2 font-mono ${row.best === "rf" ? "text-blue-400 font-bold" : "text-muted-foreground"}`}
                    >
                      {row.rf}
                    </td>
                    <td
                      className={`text-center py-2 px-2 font-mono ${row.best === "xgb" ? "text-emerald-400 font-bold" : "text-muted-foreground"}`}
                    >
                      {row.xgb}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[10px] text-muted-foreground/60 mt-3">
              Table 1: Comparative evaluation metrics — HAI 21.03 test set
              (n=9,516). Bold values indicate best performance per metric. ↑ =
              higher is better, ↓ = lower is better.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ── Per-model detail cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {METRICS.map(m => (
          <Card
            key={m.model}
            className={`border ${m.borderColor} ${m.bgColor}`}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className={`text-sm font-semibold ${m.color}`}>
                  {m.model}
                </CardTitle>
                {m.shortName === "TRK25" && (
                  <Badge className="bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 text-[10px] gap-1">
                    <Trophy className="h-2.5 w-2.5" />
                    Best Overall
                  </Badge>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground font-mono">
                {m.hyperparams}
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground">AUC-ROC</span>
                  <p className={`font-mono font-semibold ${m.color}`}>
                    {m.auc}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">F1-Score</span>
                  <p className={`font-mono font-semibold ${m.color}`}>{m.f1}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Train Time</span>
                  <p className="font-mono text-foreground/80">{m.trainTime}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Memory</span>
                  <p className="font-mono text-foreground/80">{m.memoryMB}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] text-muted-foreground mb-1">
                  Explainability
                </p>
                <Badge className={`${m.badgeColor} border text-[10px]`}>
                  {m.explainability}
                </Badge>
              </div>

              <div>
                <p className="text-[10px] text-muted-foreground mb-1.5">
                  Strengths
                </p>
                <ul className="space-y-0.5">
                  {m.strengths.map(s => (
                    <li
                      key={s}
                      className="text-[11px] text-muted-foreground flex items-start gap-1.5"
                    >
                      <span className={`${m.color} mt-0.5`}>+</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-[10px] text-muted-foreground mb-1.5">
                  Limitations
                </p>
                <ul className="space-y-0.5">
                  {m.limitations.map(l => (
                    <li
                      key={l}
                      className="text-[11px] text-muted-foreground flex items-start gap-1.5"
                    >
                      <span className="text-red-400/70 mt-0.5">−</span>
                      {l}
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
