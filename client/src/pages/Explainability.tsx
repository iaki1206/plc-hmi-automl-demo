import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  Brain,
  RefreshCw,
  Lightbulb,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Bar } from "react-chartjs-2";
import { toast } from "sonner";

export default function Explainability() {
  const [isCalculating, setIsCalculating] = useState(false);
  const [shapResults, setShapResults] = useState<any>(null);
  const [dataSource, setDataSource] = useState<"swat" | "trk25">("swat");

  // Fetch SWaT data for SHAP (primary source)
  const { data: swatData } = trpc.swat.forSHAP.useQuery({ count: 500 });

  // Fetch generic TRK25 sample data (fallback)
  const { data: trk25Data } = trpc.shap.sampleData.useQuery({
    numSamples: 500,
  });

  const sampleData = dataSource === "swat" ? swatData : trk25Data;

  // SHAP calculation mutation
  const calculateSHAP = trpc.shap.calculateValues.useMutation({
    onSuccess: data => {
      setShapResults(data);
      setIsCalculating(false);
      toast.success("SHAP Analysis Complete", {
        description: "Feature importance calculated successfully",
      });
    },
    onError: error => {
      setIsCalculating(false);
      toast.error("SHAP Calculation Failed", {
        description: error.message,
      });
    },
  });

  const handleCalculate = () => {
    if (!sampleData) return;

    setIsCalculating(true);

    // Select 5 random samples to explain
    const numExplain = 5;
    const explainIndices = Array.from({ length: numExplain }, () =>
      Math.floor(Math.random() * sampleData.X_train.length)
    );
    const X_explain = explainIndices.map(i => sampleData.X_train[i]);

    calculateSHAP.mutate({
      X_train: sampleData.X_train,
      y_train: sampleData.y_train,
      X_explain,
      feature_names: sampleData.feature_names,
    });
  };

  // Feature importance bar chart
  const featureImportanceData = shapResults
    ? {
        labels: shapResults.top_features.map((f: any) => f.name),
        datasets: [
          {
            label: "Mean |SHAP Value|",
            data: shapResults.top_features.map((f: any) => f.importance),
            backgroundColor: shapResults.top_features.map(
              (_: any, idx: number) => {
                const hue = 220 - idx * 20; // Blue to purple gradient
                return `hsla(${hue}, 70%, 60%, 0.8)`;
              }
            ),
            borderColor: shapResults.top_features.map((_: any, idx: number) => {
              const hue = 220 - idx * 20;
              return `hsla(${hue}, 70%, 50%, 1)`;
            }),
            borderWidth: 2,
          },
        ],
      }
    : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Explainable AI
          </h1>
          <p className="text-muted-foreground mt-1">
            SHAP-based feature importance on SWaT ICS dataset — explaining
            anomaly detection for Hermes systems
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1 text-xs">
            <button
              onClick={() => setDataSource("swat")}
              className={`px-3 py-1 rounded-md transition-colors ${
                dataSource === "swat"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              SWaT Dataset
            </button>
            <button
              onClick={() => setDataSource("trk25")}
              className={`px-3 py-1 rounded-md transition-colors ${
                dataSource === "trk25"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              TRK25 Generic
            </button>
          </div>
          <Button
            onClick={handleCalculate}
            disabled={isCalculating || !sampleData}
            className="gap-2"
          >
            {isCalculating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Calculating...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4" />
                Calculate SHAP Values
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Info Card */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20 flex-shrink-0">
              <Lightbulb className="h-5 w-5 text-blue-500" />
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground">What is SHAP?</h3>
              <p className="text-sm text-muted-foreground">
                SHAP (SHapley Additive exPlanations) is a game-theoretic
                approach to explain machine learning predictions. Applied to the{" "}
                <strong className="text-foreground">SWaT dataset</strong>, SHAP
                reveals which physical process sensors and actuators (e.g.,
                LIT101 water level, MV101 motorised valve) drive anomaly
                detection decisions — enabling OT operators to understand and
                trust automated ICS security alerts.
              </p>
              <div className="flex gap-2 mt-3">
                <Badge variant="outline" className="text-xs">
                  Lundberg & Lee, 2017
                </Badge>
                <Badge variant="outline" className="text-xs">
                  NeurIPS
                </Badge>
                <Badge variant="outline" className="text-xs">
                  SWaT · SUTD Singapore
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Modbus/TCP · EtherNet/IP
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feature Importance */}
      {shapResults && featureImportanceData && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle>Global Feature Importance</CardTitle>
            <CardDescription>
              Top 10 TRK25 features ranked by mean absolute SHAP value (averaged
              across all predictions)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[400px]">
              <Bar
                data={featureImportanceData}
                options={{
                  indexAxis: "y",
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    x: {
                      title: {
                        display: true,
                        text: "Mean |SHAP Value|",
                        color: "#9ca3af",
                      },
                      ticks: { color: "#9ca3af" },
                      grid: { color: "rgba(156, 163, 175, 0.1)" },
                    },
                    y: {
                      ticks: { color: "#9ca3af" },
                      grid: { display: false },
                    },
                  },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (context: any) => {
                          return `Importance: ${context.parsed.x.toFixed(4)}`;
                        },
                      },
                    },
                  },
                }}
              />
            </div>
            <div className="mt-4 text-sm text-muted-foreground">
              <p>
                Higher SHAP values indicate features that have a stronger impact
                on the model's predictions. These features are critical for
                detecting anomalies in OT/ICS network traffic.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Natural Language Explanations */}
      {shapResults && shapResults.explanations && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle>Sample Explanations</CardTitle>
            <CardDescription>
              Natural language explanations for individual predictions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {shapResults.explanations.map(
              (explanation: string, idx: number) => {
                const isAnomaly = explanation.includes("ANOMALY");
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-lg border ${
                      isAnomaly
                        ? "bg-red-500/5 border-red-500/20"
                        : "bg-emerald-500/5 border-emerald-500/20"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-3">
                      {isAnomaly ? (
                        <>
                          <AlertCircle className="h-5 w-5 text-red-500" />
                          <span className="font-semibold text-red-500">
                            Sample {idx + 1}: Anomaly Detected
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          <span className="font-semibold text-emerald-500">
                            Sample {idx + 1}: Normal Traffic
                          </span>
                        </>
                      )}
                    </div>
                    <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono">
                      {explanation}
                    </pre>
                  </div>
                );
              }
            )}
          </CardContent>
        </Card>
      )}

      {/* Methodology */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle>SHAP Methodology</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Algorithm:</strong>{" "}
            TreeExplainer for Random Forest classifier (optimised for tree-based
            models with polynomial time complexity).
          </p>
          <p>
            <strong className="text-foreground">Interpretation:</strong>{" "}
            Positive SHAP values push the prediction toward anomaly, while
            negative values push toward normal. The sum of all SHAP values plus
            the base value equals the final model output.
          </p>
          <p>
            <strong className="text-foreground">Advantages:</strong>{" "}
            Model-agnostic, theoretically grounded in cooperative game theory
            (Shapley values), satisfies local accuracy, missingness, and
            consistency properties.
          </p>
          <p>
            <strong className="text-foreground">Use Case:</strong> Enables
            OT/ICS operators to understand why specific network packets were
            flagged as anomalous, facilitating trust in automated detection
            systems and supporting incident investigation workflows.
          </p>
        </CardContent>
      </Card>

      {/* Placeholder when no results */}
      {!shapResults && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-12 text-center">
            <Brain className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No SHAP Analysis Yet
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Click "Calculate SHAP Values" to generate feature importance
              explanations
            </p>
            <Button
              onClick={handleCalculate}
              disabled={isCalculating || !sampleData}
            >
              <Brain className="h-4 w-4 mr-2" />
              Start Analysis
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
