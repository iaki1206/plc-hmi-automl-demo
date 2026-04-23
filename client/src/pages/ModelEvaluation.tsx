import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { Download, RefreshCw, TrendingUp, Target, Activity, Zap } from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function ModelEvaluation() {
  const [datasetName, setDatasetName] = useState<'kddcup99' | 'nsl-kdd' | 'cicids2017'>('kddcup99');
  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch sample data
  const { data: sampleData, isLoading: loadingSample } = trpc.evaluation.sampleData.useQuery({
    dataset: datasetName,
    numSamples: 2000
  }, {
    refetchInterval: false
  });

  const isBinary = sampleData?.numClasses === 2;

  // Fetch metrics based on dataset type
  const { data: binaryMetrics } = trpc.evaluation.binaryMetrics.useQuery(
    {
      yTrue: sampleData ? sampleData.yTrue : [],
      yPred: sampleData ? sampleData.yPred : []
    },
    {
      enabled: !!sampleData && isBinary
    }
  );

  const { data: multiClassMetrics } = trpc.evaluation.multiClassMetrics.useQuery(
    {
      yTrue: sampleData ? sampleData.yTrue : [],
      yPred: sampleData ? sampleData.yPred : [],
      numClasses: sampleData?.numClasses || 5
    },
    {
      enabled: !!sampleData && !isBinary
    }
  );

  const { data: confusionMatrix } = trpc.evaluation.confusionMatrix.useQuery(
    {
      yTrue: sampleData ? sampleData.yTrue : [],
      yPred: sampleData ? sampleData.yPred : [],
      labels: sampleData ? sampleData.labels : []
    },
    {
      enabled: !!sampleData
    }
  );

  const { data: rocCurve } = trpc.evaluation.rocCurve.useQuery(
    {
      yTrue: sampleData ? sampleData.yTrue : [],
      yScore: sampleData && sampleData.numClasses === 2 ? (sampleData.yScore as number[]) : []
    },
    {
      enabled: !!sampleData && isBinary
    }
  );

  const { data: multiClassROC } = trpc.evaluation.multiClassROC.useQuery(
    {
      yTrue: sampleData ? sampleData.yTrue : [],
      yScore: sampleData && sampleData.numClasses > 2 ? (sampleData.yScore as number[][]) : [],
      labels: sampleData ? sampleData.labels : []
    },
    {
      enabled: !!sampleData && !isBinary
    }
  );

  const metrics = isBinary ? binaryMetrics : multiClassMetrics;

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleExport = () => {
    if (!metrics) return;
    
    const exportData = {
      dataset: datasetName,
      metrics,
      confusionMatrix,
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluation_metrics_${datasetName}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Confusion Matrix Heatmap Data
  const confusionHeatmapData = confusionMatrix ? {
    labels: confusionMatrix.labels,
    datasets: confusionMatrix.labels.map((label, idx) => ({
      label: `True: ${label}`,
      data: confusionMatrix.matrix[idx],
      backgroundColor: confusionMatrix.matrix[idx].map((value, predIdx) => {
        const maxVal = Math.max(...confusionMatrix.matrix.flat());
        const intensity = value / maxVal;
        return idx === predIdx 
          ? `rgba(34, 197, 94, ${0.3 + intensity * 0.7})` // Green for correct predictions
          : `rgba(239, 68, 68, ${0.2 + intensity * 0.6})`; // Red for incorrect
      }),
      borderColor: 'rgba(255, 255, 255, 0.1)',
      borderWidth: 1
    }))
  } : null;

  // ROC Curve Data
  const rocChartData = isBinary && rocCurve ? {
    labels: rocCurve.fpr.map(f => f.toFixed(3)),
    datasets: [
      {
        label: `ROC Curve (AUC = ${rocCurve.auc.toFixed(3)})`,
        data: rocCurve.fpr.map((fpr, idx) => ({ x: fpr, y: rocCurve.tpr[idx] })),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true,
        tension: 0.1,
        pointRadius: 0
      },
      {
        label: 'Random Classifier',
        data: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        borderColor: 'rgba(156, 163, 175, 0.5)',
        borderDash: [5, 5],
        pointRadius: 0
      }
    ]
  } : null;

  // Multi-class ROC Data
  const multiROCChartData = !isBinary && multiClassROC ? {
    datasets: [
      ...Object.entries(multiClassROC.curves).map(([label, curve], idx) => ({
        label: `${label} (AUC = ${curve.auc.toFixed(3)})`,
        data: curve.fpr.map((fpr, i) => ({ x: fpr, y: curve.tpr[i] })),
        borderColor: `hsl(${idx * 360 / Object.keys(multiClassROC.curves).length}, 70%, 50%)`,
        backgroundColor: 'transparent',
        tension: 0.1,
        pointRadius: 0
      })),
      {
        label: `Micro-Average (AUC = ${multiClassROC.microAverage.auc.toFixed(3)})`,
        data: multiClassROC.microAverage.fpr.map((fpr, i) => ({ 
          x: fpr, 
          y: multiClassROC.microAverage.tpr[i] 
        })),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        fill: true,
        tension: 0.1,
        pointRadius: 0,
        borderWidth: 2
      },
      {
        label: 'Random Classifier',
        data: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        borderColor: 'rgba(156, 163, 175, 0.5)',
        borderDash: [5, 5],
        pointRadius: 0
      }
    ]
  } : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Model Evaluation
          </h1>
          <p className="text-muted-foreground mt-1">
            Performance metrics and validation results for anomaly detection models
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={datasetName} onValueChange={(v: 'kddcup99' | 'nsl-kdd' | 'cicids2017') => setDatasetName(v)}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="kddcup99">KDD Cup 99</SelectItem>
              <SelectItem value="nsl-kdd">NSL-KDD</SelectItem>
              <SelectItem value="cicids2017">CICIDS2017</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!metrics}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Dataset Info */}
      {sampleData && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Dataset</p>
                <p className="text-lg font-semibold text-foreground">
                  {datasetName === 'kddcup99' ? 'KDD Cup 99' : datasetName === 'nsl-kdd' ? 'NSL-KDD' : 'CICIDS2017'}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Train / Test Split</p>
                <p className="text-lg font-semibold text-foreground">
                  {sampleData.trainSize.toLocaleString()} / {sampleData.testSize.toLocaleString()} (80/20)
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Classes</p>
                <p className="text-lg font-semibold text-foreground">
                  {sampleData.numClasses} ({sampleData.labels.join(', ')})
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Evaluation Samples</p>
                <p className="text-lg font-semibold text-foreground">{sampleData.yTrue.length.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metrics Cards */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Accuracy</p>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-3xl font-bold font-display text-emerald-500 mt-1">
                      {(metrics.accuracy * 100).toFixed(2)}%
                    </h3>
                    {metrics.confidenceInterval && (
                      <span className="text-sm text-emerald-500/80 font-mono">
                        ±{(metrics.confidenceInterval * 100).toFixed(2)}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-12 w-12 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <Target className="h-6 w-6 text-emerald-500" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Correct predictions (95% Confidence Interval)
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Precision</p>
                  <h3 className="text-3xl font-bold font-display text-blue-500 mt-1">
                    {(metrics.precision * 100).toFixed(2)}%
                  </h3>
                </div>
                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                  <TrendingUp className="h-6 w-6 text-blue-500" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                True positives / Predicted positives
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Recall</p>
                  <h3 className="text-3xl font-bold font-display text-purple-500 mt-1">
                    {(metrics.recall * 100).toFixed(2)}%
                  </h3>
                </div>
                <div className="h-12 w-12 rounded-full bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                  <Activity className="h-6 w-6 text-purple-500" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                True positives / Actual positives
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">F1-Score</p>
                  <h3 className="text-3xl font-bold font-display text-orange-500 mt-1">
                    {(metrics.f1Score * 100).toFixed(2)}%
                  </h3>
                </div>
                <div className="h-12 w-12 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20">
                  <Zap className="h-6 w-6 text-orange-500" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Harmonic mean of precision & recall
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Confusion Matrix and ROC Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Confusion Matrix */}
        {confusionMatrix && confusionHeatmapData && (
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>Confusion Matrix</CardTitle>
              <CardDescription>
                Predicted vs Actual classifications (Green = Correct, Red = Incorrect)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <Bar
                  data={confusionHeatmapData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      x: {
                        title: { display: true, text: 'Predicted Class', color: '#9ca3af' },
                        ticks: { color: '#9ca3af' },
                        grid: { color: 'rgba(156, 163, 175, 0.1)' }
                      },
                      y: {
                        title: { display: true, text: 'Sample Count', color: '#9ca3af' },
                        ticks: { color: '#9ca3af' },
                        grid: { color: 'rgba(156, 163, 175, 0.1)' }
                      }
                    },
                    plugins: {
                      legend: {
                        display: true,
                        position: 'bottom',
                        labels: { color: '#9ca3af', boxWidth: 15 }
                      },
                      tooltip: {
                        callbacks: {
                          label: (context: any) => {
                            const trueLabel = confusionMatrix.labels[context.datasetIndex];
                            const predLabel = confusionMatrix.labels[context.dataIndex];
                            return `True: ${trueLabel}, Pred: ${predLabel} = ${context.parsed.y}`;
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded bg-emerald-500/50"></div>
                  <span className="text-muted-foreground">Correct Predictions</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded bg-red-500/50"></div>
                  <span className="text-muted-foreground">Misclassifications</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ROC Curve */}
        {((isBinary && rocChartData) || (!isBinary && multiROCChartData)) && (
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>ROC Curve</CardTitle>
              <CardDescription>
                {isBinary 
                  ? `Receiver Operating Characteristic (AUC = ${rocCurve?.auc.toFixed(3)})`
                  : 'Multi-Class ROC Curves (One-vs-Rest)'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <Line
                  data={isBinary ? rocChartData! : multiROCChartData!}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      x: {
                        type: 'linear',
                        title: { display: true, text: 'False Positive Rate', color: '#9ca3af' },
                        ticks: { color: '#9ca3af' },
                        grid: { color: 'rgba(156, 163, 175, 0.1)' },
                        min: 0,
                        max: 1
                      },
                      y: {
                        title: { display: true, text: 'True Positive Rate (Recall)', color: '#9ca3af' },
                        ticks: { color: '#9ca3af' },
                        grid: { color: 'rgba(156, 163, 175, 0.1)' },
                        min: 0,
                        max: 1
                      }
                    },
                    plugins: {
                      legend: {
                        display: true,
                        position: 'bottom',
                        labels: { color: '#9ca3af', boxWidth: 15, font: { size: 10 } }
                      },
                      tooltip: {
                        callbacks: {
                          label: (context: any) => {
                            const point = context.parsed;
                            return `${context.dataset.label}: FPR=${point.x.toFixed(3)}, TPR=${point.y.toFixed(3)}`;
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
              <div className="mt-4 text-sm text-muted-foreground">
                <p>AUC (Area Under Curve): Higher is better (1.0 = perfect classifier, 0.5 = random)</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle>Evaluation Methodology</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Dataset:</strong> Evaluation performed on {datasetName} {isBinary ? 'binary' : 'multi-class'} classification 
            with {sampleData ? sampleData.yTrue.length.toLocaleString() : 0} samples using 80/20 train-test split.
          </p>
          <p>
            <strong className="text-foreground">Metrics:</strong> Standard classification metrics calculated following scikit-learn conventions. 
            Multi-class metrics use macro-averaging for balanced evaluation across classes. Accuracy includes a 95% Confidence Interval.
          </p>
          <p>
            <strong className="text-foreground">ROC Analysis:</strong> {isBinary 
              ? 'Binary ROC curve shows trade-off between true positive rate and false positive rate at various threshold settings.'
              : 'Multi-class ROC uses one-vs-rest strategy with micro-average (global) and macro-average (per-class mean) curves.'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
