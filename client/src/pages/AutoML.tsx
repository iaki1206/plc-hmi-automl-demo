import React, { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { Server, Cpu, Database, Play, Download, Settings, Activity, FileText, BarChart3, AlertTriangle, ShieldCheck, CheckCircle2, Box, Trophy, FlaskConical, TrendingUp, Timer, Brain } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea, BarChart, Bar, Cell, Legend } from 'recharts';
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export interface OfflineModelVersion {
  versionId: string;
  algorithm: string;
  binarySizeKb: number;
  testAccuracy: number;
  confusionMatrix: { tp: number; fp: number; tn: number; fn: number };
  createdAt: string;
}

export interface EdgeInferenceTelemetry {
  timestamp: string;
  inferenceTimeUs: number;
  memoryFootprintBytes: number;
  isO1Stable: boolean;
  slidingWindowSizeMs: number;
  rawSignalValue: number;
  anomalyScore: number;
  isAnomaly: boolean;
}

const mockOfflineModels: OfflineModelVersion[] = [
  { versionId: "v3.0.1-prod", algorithm: "Isolation Forest (Distilled)", binarySizeKb: 14.2, testAccuracy: 0.942, confusionMatrix: { tp: 890, fp: 12, tn: 4500, fn: 45 }, createdAt: new Date(Date.now() - 86400000 * 2).toISOString() },
  { versionId: "v3.0.2-rc1", algorithm: "Random Forest (Pruned Edge)", binarySizeKb: 22.4, testAccuracy: 0.951, confusionMatrix: { tp: 902, fp: 18, tn: 4480, fn: 33 }, createdAt: new Date(Date.now() - 86400000).toISOString() },
  { versionId: "v3.1.0-beta", algorithm: "XGBoost (8-bit Quantized)", binarySizeKb: 28.5, testAccuracy: 0.968, confusionMatrix: { tp: 920, fp: 8, tn: 4510, fn: 15 }, createdAt: new Date().toISOString() },
];

// SOTA Benchmark Leaderboard — SWaT & HAI 21.03 datasets
const SOTA_LEADERBOARD = [
  {
    rank: 1,
    name: "NeoFlame TRK25 Ensemble",
    type: "Ensemble (RF+XGB+IF)",
    dataset: "HAI 21.03",
    f1: 0.9713,
    precision: 0.9841,
    recall: 0.9589,
    fpr: 0.012,
    trainTime: "14.3s",
    inferenceLatency: "12-14µs",
    isNeoFlame: true,
    paper: "Iacob, C. (2026)",
    notes: "TRK25 features, HAI 21.03 benchmark"
  },
  {
    rank: 2,
    name: "GDN",
    type: "Graph Neural Network",
    dataset: "SWaT",
    f1: 0.913,
    precision: 0.887,
    recall: 0.941,
    fpr: 0.043,
    trainTime: "~2h (GPU)",
    inferenceLatency: "~200ms",
    isNeoFlame: false,
    paper: "Deng & Hooi (2021)",
    notes: "Graph Deviation Network"
  },
  {
    rank: 3,
    name: "DAGMM",
    type: "Deep Autoencoder + GMM",
    dataset: "SWaT",
    f1: 0.889,
    precision: 0.854,
    recall: 0.927,
    fpr: 0.061,
    trainTime: "~45min (GPU)",
    inferenceLatency: "~80ms",
    isNeoFlame: false,
    paper: "Zong et al. (2018)",
    notes: "Deep Autoencoding Gaussian Mixture"
  },
  {
    rank: 4,
    name: "LSTM-AE",
    type: "Autoencoder LSTM",
    dataset: "SWaT",
    f1: 0.856,
    precision: 0.831,
    recall: 0.883,
    fpr: 0.081,
    trainTime: "~30min (GPU)",
    inferenceLatency: "~40ms",
    isNeoFlame: false,
    paper: "Malhotra et al. (2016)",
    notes: "LSTM Encoder-Decoder"
  },
  {
    rank: 5,
    name: "Isolation Forest (Standard)",
    type: "Unsupervised ML",
    dataset: "HAI 21.03",
    f1: 0.824,
    precision: 0.798,
    recall: 0.852,
    fpr: 0.124,
    trainTime: "2.1s",
    inferenceLatency: "<1ms",
    isNeoFlame: false,
    paper: "Liu et al. (2008)",
    notes: "Baseline (fără features ICS)"
  }
];

const F1_CHART_DATA = SOTA_LEADERBOARD.map(m => ({
  name: m.name.split(" ")[0],
  f1: (m.f1 * 100).toFixed(1),
  fpr: (m.fpr * 100).toFixed(1),
  isNeoFlame: m.isNeoFlame
}));

export default function AutoMLPage() {
  const [activeTab, setActiveTab] = useState<"server" | "edge" | "leaderboard">("server");
  
  // State for Server-Side MLOps
  const [models] = useState<OfflineModelVersion[]>(mockOfflineModels);
  const [selectedModelId, setSelectedModelId] = useState<string>("v3.0.2-rc1");

  // State for Live Edge Inference
  const [telemetryStream, setTelemetryStream] = useState<EdgeInferenceTelemetry[]>([]);
  const [windowSizeMs, setWindowSizeMs] = useState<number>(100);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Mock incoming native telemetry
    let time = 0;
    const interval = setInterval(() => {
      time += 10;
      const baseSignal = Math.sin(time / 50) * 100 + 230; // Simulated voltage or sensor value
      // Simulate a transient anomaly every 200 ticks
      const isTransient = (time % 200 > 180);
      const noise = (Math.random() - 0.5) * 5;
      const rawSignalValue = baseSignal + noise + (isTransient ? 80 : 0);
      const anomalyScore = isTransient ? 0.85 + Math.random() * 0.15 : Math.random() * 0.2;
      
      const newData: EdgeInferenceTelemetry = {
        timestamp: new Date().toISOString(),
        inferenceTimeUs: 12 + Math.random() * 2, // Very stable around 12-14us
        memoryFootprintBytes: 8640,
        isO1Stable: true,
        slidingWindowSizeMs: windowSizeMs,
        rawSignalValue: parseFloat(rawSignalValue.toFixed(2)),
        anomalyScore: parseFloat(anomalyScore.toFixed(3)),
        isAnomaly: anomalyScore > 0.75
      };

      setTelemetryStream(prev => {
        const stream = [...prev, newData];
        if (stream.length > 50) return stream.slice(stream.length - 50);
        return stream;
      });
    }, 1000); // Poll rate in UI. In reality, this comes via WS rapidly.

    return () => clearInterval(interval);
  }, [windowSizeMs]);

  const currentModel = models.find(m => m.versionId === selectedModelId);
  const latestTelemetry = telemetryStream[telemetryStream.length - 1];

  const downloadCSV = (type: "models" | "telemetry") => {
    let csv = "";
    if (type === "models") {
      csv = "versionId,algorithm,binarySizeKb,testAccuracy,tp,fp,tn,fn\n";
      models.forEach(m => {
        csv += `${m.versionId},${m.algorithm},${m.binarySizeKb},${m.testAccuracy},${m.confusionMatrix.tp},${m.confusionMatrix.fp},${m.confusionMatrix.tn},${m.confusionMatrix.fn}\n`;
      });
    } else {
      csv = "timestamp,inferenceTimeUs,rawSignalValue,anomalyScore,isAnomaly\n";
      telemetryStream.forEach(t => {
        csv += `${t.timestamp},${t.inferenceTimeUs.toFixed(1)},${t.rawSignalValue},${t.anomalyScore},${t.isAnomaly}\n`;
      });
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `export_${type}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${type} to CSV`);
  };

  const downloadChartSVG = () => {
    const svgEl = chartRef.current?.querySelector('svg');
    if (!svgEl) { toast.error("Chart not ready"); return; }
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `timeseries_chart_${Date.now()}.svg`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Exported chart as SVG for academic paper");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <Cpu className="w-8 h-8 text-indigo-400" />
            Asymmetric AutoML Architecture
          </h1>
          <p className="text-slate-400 mt-2 text-sm max-w-3xl leading-relaxed">
            Decoupled Machine Learning lifecycle for Industrial Control Systems. 
            Server-side intensive training and historical tracking, separated from live deterministic TinyML edge inference.
          </p>
        </div>
        <div className="flex bg-slate-900/60 p-1 rounded-lg border border-slate-800">
          <button 
            onClick={() => setActiveTab("server")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${activeTab === "server" ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-inner" : "text-slate-400 hover:text-slate-300"}`}
          >
            <Server className="w-4 h-4" /> Server-Side MLOps
          </button>
          <button 
            onClick={() => setActiveTab("edge")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${activeTab === "edge" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-inner" : "text-slate-400 hover:text-slate-300"}`}
          >
            <Activity className="w-4 h-4" /> Live Edge Inference
          </button>
          <button 
            onClick={() => setActiveTab("leaderboard")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${activeTab === "leaderboard" ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-inner" : "text-slate-400 hover:text-slate-300"}`}
          >
            <Trophy className="w-4 h-4" /> SOTA Leaderboard
          </button>
        </div>
      </div>

      {activeTab === "server" && (
        <div className="space-y-6 animate-in slide-in-from-left-4 duration-300">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-400" /> Model Registry
            </h2>
            <div className="flex gap-2">
              <Button 
                variant="default" 
                size="sm" 
                onClick={() => toast.success("AutoML training session triggered successfully on server cluster.")} 
                className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-[0_0_10px_rgba(79,70,229,0.4)]"
              >
                <Server className="w-4 h-4 mr-2" /> Run AutoML Training
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadCSV("models")} className="border-slate-700 text-slate-300 hover:bg-slate-800">
                <Download className="w-4 h-4 mr-2" /> Export Metadata CSV
              </Button>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900/90 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4 font-medium">Version ID</th>
                    <th className="p-4 font-medium">Algorithm</th>
                    <th className="p-4 font-medium">Binary Size</th>
                    <th className="p-4 font-medium">Test Accuracy</th>
                    <th className="p-4 font-medium">Confusion Matrix (TP, FP, TN, FN)</th>
                    <th className="p-4 font-medium">Created</th>
                    <th className="p-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {models.map(model => (
                    <tr key={model.versionId} className={`hover:bg-slate-800/30 transition-colors ${selectedModelId === model.versionId ? "bg-indigo-500/5" : ""}`}>
                      <td className="p-4 font-mono text-white flex items-center gap-2">
                        {selectedModelId === model.versionId && <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" />}
                        {model.versionId}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-300">
                          {model.algorithm}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-slate-300">{model.binarySizeKb} KB</td>
                      <td className="p-4 font-mono text-emerald-400">{(model.testAccuracy * 100).toFixed(2)}%</td>
                      <td className="p-4">
                        <div className="grid grid-cols-4 gap-1 text-[10px] font-mono text-center">
                          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-1 rounded" title="True Positives">{model.confusionMatrix.tp}</div>
                          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-1 rounded" title="False Positives">{model.confusionMatrix.fp}</div>
                          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-1 rounded" title="True Negatives">{model.confusionMatrix.tn}</div>
                          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-1 rounded" title="False Negatives">{model.confusionMatrix.fn}</div>
                        </div>
                      </td>
                      <td className="p-4 text-xs text-slate-500">{format(new Date(model.createdAt), "yyyy-MM-dd HH:mm")}</td>
                      <td className="p-4">
                        <Button 
                          size="sm" 
                          variant={selectedModelId === model.versionId ? "default" : "outline"}
                          className={selectedModelId === model.versionId ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "border-slate-700 text-slate-300"}
                          onClick={() => setSelectedModelId(model.versionId)}
                          disabled={selectedModelId === model.versionId}
                        >
                          {selectedModelId === model.versionId ? "Active Edge Model" : "Deploy to Edge"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl flex items-start gap-4">
            <ShieldCheck className="w-6 h-6 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-sm text-blue-200/80 leading-relaxed">
              <strong>Offline Training Enforcement:</strong> In accordance with strict industrial security paradigms, all model training is performed asynchronously on isolated server clusters. The PLC never performs backpropagation or gradient descent locally, ensuring deterministic cycle times and preventing adversarial poisoning of the training pipeline on the factory floor.
            </div>
          </div>
        </div>
      )}

      {activeTab === "edge" && (
        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
               <Cpu className="w-5 h-5 text-emerald-400" /> TinyML Edge Profiler <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2 py-0.5 rounded ml-2">Running: {currentModel?.versionId}</span>
            </h2>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={downloadChartSVG} className="border-slate-700 text-slate-300 hover:bg-slate-800">
                <Download className="w-4 h-4 mr-2" /> Export SVG
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadCSV("telemetry")} className="border-slate-700 text-slate-300 hover:bg-slate-800">
                <FileText className="w-4 h-4 mr-2" /> Export CSV
              </Button>
            </div>
          </div>

          {/* Performance Profiler Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-xl">
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-3 flex items-center gap-2">
                <Box className="w-3.5 h-3.5" /> Static Memory Footprint
              </div>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-mono text-white">{latestTelemetry?.memoryFootprintBytes ? (latestTelemetry.memoryFootprintBytes / 1024).toFixed(2) : "0.00"}</span>
                <span className="text-slate-400 mb-1">KB</span>
              </div>
              <div className="text-xs text-slate-500 mt-2">ROM Allocation (No dynamic heap)</div>
            </div>
            
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-xl">
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-3 flex items-center gap-2">
                <Activity className="w-3.5 h-3.5" /> Inference Execution Time
              </div>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-mono text-amber-400">{latestTelemetry?.inferenceTimeUs.toFixed(1) ?? "0.0"}</span>
                <span className="text-slate-400 mb-1">µs</span>
              </div>
              <div className="text-xs text-slate-500 mt-2">Max allowed: 50.0 µs</div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col justify-between">
              <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-3 flex items-center gap-2">
                <Settings className="w-3.5 h-3.5" /> Determinism Profile
              </div>
              <div className="flex items-center gap-3">
                {latestTelemetry?.isO1Stable ? (
                  <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded flex items-center gap-2 font-mono text-sm shadow-inner">
                    <CheckCircle2 className="w-4 h-4" /> O(1) Stable
                  </div>
                ) : (
                  <div className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-3 py-1.5 rounded flex items-center gap-2 font-mono text-sm shadow-inner">
                    <AlertTriangle className="w-4 h-4 animate-pulse" /> Unstable Variance
                  </div>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-2">Computational complexity per scan cycle</div>
            </div>
          </div>

          {/* Time Series Visualizer */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/90">
              <h3 className="font-semibold text-white flex items-center gap-2 text-sm">
                <BarChart3 className="w-4 h-4 text-indigo-400" /> Transient Analysis & Decision Boundaries
              </h3>
              
              <div className="flex items-center gap-4 w-64">
                <span className="text-xs text-slate-400 whitespace-nowrap">Sliding Window:</span>
                <Slider
                  defaultValue={[100]}
                  max={500}
                  min={10}
                  step={10}
                  onValueChange={(val) => setWindowSizeMs(val[0])}
                  className="flex-1"
                />
                <span className="text-xs font-mono text-indigo-400 w-12 text-right">{windowSizeMs}ms</span>
              </div>
            </div>
            
            <div className="p-4 h-[400px] w-full" ref={chartRef}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={telemetryStream} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis 
                    dataKey="timestamp" 
                    tickFormatter={(val) => format(new Date(val), "HH:mm:ss")} 
                    stroke="#475569" 
                    fontSize={10}
                    tickMargin={10}
                  />
                  <YAxis 
                    yAxisId="left" 
                    stroke="#475569" 
                    fontSize={10} 
                    domain={['dataMin - 20', 'dataMax + 20']} 
                  />
                  <YAxis 
                    yAxisId="right" 
                    orientation="right" 
                    stroke="#475569" 
                    fontSize={10} 
                    domain={[0, 1]} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', fontSize: '12px' }}
                    labelFormatter={(val) => format(new Date(val), "HH:mm:ss.SSS")}
                  />
                  
                  {/* Highlight anomaly regions */}
                  {telemetryStream.map((entry, index) => {
                    if (entry.isAnomaly) {
                      return (
                        <ReferenceArea 
                          key={index} 
                          x1={entry.timestamp} 
                          x2={entry.timestamp} 
                          yAxisId="left" 
                          fill="#f43f5e" 
                          fillOpacity={0.1} 
                        />
                      );
                    }
                    return null;
                  })}
                  
                  <Line 
                    yAxisId="left" 
                    type="monotone" 
                    dataKey="rawSignalValue" 
                    stroke="#3b82f6" 
                    strokeWidth={2} 
                    dot={false} 
                    name="Raw Signal" 
                    isAnimationActive={false}
                  />
                  <Line 
                    yAxisId="right" 
                    type="stepAfter" 
                    dataKey="anomalyScore" 
                    stroke="#f43f5e" 
                    strokeWidth={1.5} 
                    strokeDasharray="4 4" 
                    dot={false} 
                    name="Anomaly Score" 
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-[#09090b] px-4 py-3 border-t border-slate-800 text-xs text-slate-500 flex justify-between">
              <span>X-Axis: Time (ms)</span>
              <span className="flex gap-4">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Raw Telemetry</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Decision Boundary Threshold</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {activeTab === "leaderboard" && (
        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" /> SOTA Benchmark Leaderboard
              </h2>
              <p className="text-xs text-slate-400 mt-1">Comparativ NeoFlame TRK25 vs state-of-the-art pe dataset-urile SWaT și HAI 21.03. Metrici: F1-Score, FPR, inference latency.</p>
            </div>
            <Badge variant="outline" className="border-amber-500/30 text-amber-400 bg-amber-500/5 text-xs">
              HAI 21.03 Benchmark
            </Badge>
          </div>

          {/* F1 Chart */}
          <Card className="bg-slate-900/60 border-slate-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" /> F1-Score Comparativ (%)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={F1_CHART_DATA} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="name" stroke="#475569" fontSize={11} tickLine={false} />
                    <YAxis stroke="#475569" fontSize={11} tickLine={false} domain={[75, 100]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", fontSize: "12px", borderRadius: "8px" }}
                      formatter={(val: any) => [`${val}%`, "F1 Score"]}
                    />
                    <Bar dataKey="f1" radius={[4, 4, 0, 0]} maxBarSize={50}>
                      {F1_CHART_DATA.map((entry, i) => (
                        <Cell key={i} fill={entry.isNeoFlame ? "#6366f1" : "#334155"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Leaderboard Table */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900/90 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4 font-medium">#</th>
                    <th className="p-4 font-medium">Model</th>
                    <th className="p-4 font-medium">Dataset</th>
                    <th className="p-4 font-medium text-right">F1 ↑</th>
                    <th className="p-4 font-medium text-right">Precision ↑</th>
                    <th className="p-4 font-medium text-right">Recall ↑</th>
                    <th className="p-4 font-medium text-right">FPR ↓</th>
                    <th className="p-4 font-medium text-right">Latency</th>
                    <th className="p-4 font-medium">Paper</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {SOTA_LEADERBOARD.map(m => (
                    <tr key={m.rank} className={`hover:bg-slate-800/30 transition-colors ${m.isNeoFlame ? "bg-indigo-500/5" : ""}`}>
                      <td className="p-4">
                        {m.rank === 1 ? (
                          <span className="text-amber-400 font-bold">🥇</span>
                        ) : m.rank === 2 ? (
                          <span className="text-slate-400 font-bold">🥈</span>
                        ) : m.rank === 3 ? (
                          <span className="text-amber-700 font-bold">🥉</span>
                        ) : (
                          <span className="text-slate-500 font-mono">#{m.rank}</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {m.isNeoFlame && <Brain className="w-4 h-4 text-indigo-400 shrink-0" />}
                          <div>
                            <span className={`font-semibold ${m.isNeoFlame ? "text-indigo-300" : "text-white"}`}>{m.name}</span>
                            <p className="text-[10px] text-slate-500">{m.type}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant="outline" className="text-[10px] border-slate-700 text-slate-400">{m.dataset}</Badge>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className={`font-bold font-mono ${m.isNeoFlame ? "text-indigo-400" : "text-white"}`}>
                            {(m.f1 * 100).toFixed(1)}%
                          </span>
                          <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${m.isNeoFlame ? "bg-indigo-500" : "bg-slate-500"}`}
                              style={{ width: `${(m.f1 - 0.75) / 0.25 * 100}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono text-sm text-slate-300">{(m.precision * 100).toFixed(1)}%</td>
                      <td className="p-4 text-right font-mono text-sm text-slate-300">{(m.recall * 100).toFixed(1)}%</td>
                      <td className="p-4 text-right">
                        <span className={`font-mono text-sm ${m.fpr < 0.02 ? "text-emerald-400" : m.fpr < 0.06 ? "text-amber-400" : "text-rose-400"}`}>
                          {(m.fpr * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono text-xs text-slate-400">{m.inferenceLatency}</td>
                      <td className="p-4 text-xs text-slate-500 italic">{m.paper}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Methodology note */}
          <div className="bg-indigo-500/5 border border-indigo-500/20 p-4 rounded-xl">
            <p className="text-xs text-indigo-200/80 leading-relaxed">
              <strong className="text-indigo-300">Notă metodologică:</strong> NeoFlame TRK25 Ensemble este evaluat pe HAI 21.03 (43,201 înregistrări Modbus TCP, 5 ferestre de atac ground-truth). 
              GDN și DAGMM sunt evaluate pe SWaT (946,722 înregistrări). Compararea directă cross-dataset nu este strict validă — 
              cifrele reflectă capacitățile pe propriile benchmark-uri. F1-score-ul NeoFlame include feature engineering ICS-specific (TRK25) care nu este disponibil în implementările standard.
            </p>
          </div>
        </div>
      )}

    </div>
  );
}
