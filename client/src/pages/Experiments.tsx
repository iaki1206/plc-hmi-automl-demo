import React, { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import {
  Play,
  Download,
  Settings,
  Activity,
  FileText,
  AlertTriangle,
  Cpu,
  ShieldAlert,
  Crosshair,
  BarChart3,
  ShieldCheck,
  SquareTerminal,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine,
} from "recharts";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface AttackConfiguration {
  targetMemoryBlock: string;
  intensityPercent: number;
  durationMs: number;
  modelVersion: string;
}

export interface ExperimentTelemetry {
  timestamp: number;
  actualProcessValue: number;
  manipulatedValue: number;
  isAnomaly: boolean;
  cycleTimeUs: number;
  memoryDeviationBytes: number;
  attackActive: boolean;
}

export default function Experiments() {
  const [config, setConfig] = useState<AttackConfiguration>({
    targetMemoryBlock: "Relay Control Block",
    intensityPercent: 25,
    durationMs: 5000,
    modelVersion: "v2.1.1-rc1 (Hoeffding Tree)",
  });

  const [isRunning, setIsRunning] = useState(false);
  const [telemetry, setTelemetry] = useState<ExperimentTelemetry[]>([]);
  const [metrics, setMetrics] = useState({
    f1Score: 0,
    tpr: 0,
    fpr: 0,
    maxMemoryDeviationBytes: 0,
    tp: 0,
    fp: 0,
    tn: 0,
    fn: 0,
  });
  const [attackStartTime, setAttackStartTime] = useState<number | null>(null);

  // Simulation loop
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
      let tick = 0;
      let localTp = 0;
      let localFp = 0;
      let localTn = 0;
      let localFn = 0;
      let maxMem = 0;

      interval = setInterval(() => {
        tick++;
        const now = Date.now();
        const timeSinceStart = attackStartTime ? now - attackStartTime : 0;

        // Attack is active during the specified duration window after clicking run
        const attackActive =
          timeSinceStart > 1000 && timeSinceStart < 1000 + config.durationMs;

        // Base process sine wave
        const baseSignal = Math.sin(tick / 5) * 100 + 200;

        // Manipulate if attack active
        const perturbation = attackActive
          ? baseSignal *
            (config.intensityPercent / 100) *
            (Math.random() > 0.5 ? 1 : -1)
          : 0;
        const manipulatedValue =
          baseSignal + perturbation + (Math.random() - 0.5) * 5;

        // Model decision (with simulated slight error rate depending on attack)
        const trueAnomaly = attackActive;
        const predictedAnomaly = attackActive
          ? Math.random() > 0.1
          : Math.random() > 0.95; // 90% TPR, 5% FPR

        if (trueAnomaly && predictedAnomaly) localTp++;
        if (!trueAnomaly && predictedAnomaly) localFp++;
        if (!trueAnomaly && !predictedAnomaly) localTn++;
        if (trueAnomaly && !predictedAnomaly) localFn++;

        const memoryDev = attackActive
          ? Math.floor(Math.random() * 256)
          : Math.floor(Math.random() * 16);
        if (memoryDev > maxMem) maxMem = memoryDev;

        // Calculate cycle time (overhead). Should be < 50us. Spikes occasionally if attacked.
        const cycleTime =
          12 + Math.random() * 3 + (attackActive ? Math.random() * 15 : 0);

        const newPoint: ExperimentTelemetry = {
          timestamp: now,
          actualProcessValue: parseFloat(baseSignal.toFixed(2)),
          manipulatedValue: parseFloat(manipulatedValue.toFixed(2)),
          isAnomaly: predictedAnomaly,
          cycleTimeUs: parseFloat(cycleTime.toFixed(2)),
          memoryDeviationBytes: memoryDev,
          attackActive: attackActive,
        };

        setTelemetry(prev => {
          const arr = [...prev, newPoint];
          if (arr.length > 100) return arr.slice(arr.length - 100);
          return arr;
        });

        // Update metrics
        const precision =
          localTp + localFp > 0 ? localTp / (localTp + localFp) : 0;
        const recall =
          localTp + localFn > 0 ? localTp / (localTp + localFn) : 0;
        const f1 =
          precision + recall > 0
            ? 2 * ((precision * recall) / (precision + recall))
            : 0;
        const fpr = localFp + localTn > 0 ? localFp / (localFp + localTn) : 0;

        setMetrics({
          f1Score: f1,
          tpr: recall,
          fpr: fpr,
          maxMemoryDeviationBytes: maxMem,
          tp: localTp,
          fp: localFp,
          tn: localTn,
          fn: localFn,
        });

        // Stop experiment after window + 2 seconds cooldown
        if (timeSinceStart > config.durationMs + 3000) {
          setIsRunning(false);
          toast.success("Experiment Completed", {
            description: "Simulation payload concluded. Data ready for export.",
          });
        }
      }, 100); // Poll 10x per second for smooth chart
    }
    return () => clearInterval(interval);
  }, [isRunning, attackStartTime, config]);

  const handleStartExperiment = () => {
    setTelemetry([]);
    setMetrics({
      f1Score: 0,
      tpr: 0,
      fpr: 0,
      maxMemoryDeviationBytes: 0,
      tp: 0,
      fp: 0,
      tn: 0,
      fn: 0,
    });
    setAttackStartTime(Date.now());
    setIsRunning(true);
    toast.info("Experiment Initialized", {
      description: "Injecting perturbations into the isolated testbed.",
    });
  };

  const exportConfigJson = () => {
    const payload = {
      experimentDate: new Date().toISOString(),
      configuration: config,
      finalMetrics: metrics,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `experiment_config_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("Configuration exported (JSON)");
  };

  const exportDatasetCsv = () => {
    if (telemetry.length === 0) {
      toast.error("No data", { description: "Run an experiment first." });
      return;
    }
    const headers =
      "timestamp,actualProcessValue,manipulatedValue,isAnomaly,cycleTimeUs,memoryDeviationBytes,attackActive\n";
    const rows = telemetry
      .map(
        t =>
          `${t.timestamp},${t.actualProcessValue},${t.manipulatedValue},${t.isAnomaly},${t.cycleTimeUs},${t.memoryDeviationBytes},${t.attackActive}`
      )
      .join("\n");

    const blob = new Blob([headers + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `experiment_dataset_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("Dataset exported (CSV)");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <ShieldAlert className="w-8 h-8 text-rose-500" />
            Cyber-Physical Testbed
          </h1>
          <p className="text-slate-400 mt-2 text-sm max-w-3xl leading-relaxed">
            Native security module evaluation. Inject targeted anomalies into
            memory blocks and monitor deterministic overhead versus detection
            accuracy in real-time.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={exportConfigJson}
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
            disabled={isRunning}
          >
            <Settings className="w-4 h-4 mr-2" /> Export Config JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportDatasetCsv}
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
            disabled={isRunning || telemetry.length === 0}
          >
            <Download className="w-4 h-4 mr-2" /> Export Dataset CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Configurator & Metrics */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="bg-slate-900/60 border-slate-800 shadow-xl">
            <CardHeader className="pb-3 border-b border-slate-800">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <Crosshair className="w-5 h-5 text-rose-400" /> Attack Scenario
                Setup
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Target Memory Block
                </label>
                <Select
                  disabled={isRunning}
                  value={config.targetMemoryBlock}
                  onValueChange={v =>
                    setConfig({ ...config, targetMemoryBlock: v })
                  }
                >
                  <SelectTrigger className="bg-slate-950 border-slate-800">
                    <SelectValue placeholder="Select target block" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Relay Control Block">
                      Relay Control Block (0x4A)
                    </SelectItem>
                    <SelectItem value="Voltage Reference">
                      Voltage Reference (0x12)
                    </SelectItem>
                    <SelectItem value="Sensor Input">
                      Sensor Input Buffer (0x0F)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Attack Intensity
                  </label>
                  <span className="text-sm font-mono text-rose-400">
                    {config.intensityPercent}% dev
                  </span>
                </div>
                <Slider
                  disabled={isRunning}
                  defaultValue={[config.intensityPercent]}
                  max={100}
                  min={5}
                  step={5}
                  onValueChange={val =>
                    setConfig({ ...config, intensityPercent: val[0] })
                  }
                />
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Time Window
                  </label>
                  <span className="text-sm font-mono text-indigo-400">
                    {config.durationMs} ms
                  </span>
                </div>
                <Slider
                  disabled={isRunning}
                  defaultValue={[config.durationMs]}
                  max={15000}
                  min={1000}
                  step={500}
                  onValueChange={val =>
                    setConfig({ ...config, durationMs: val[0] })
                  }
                />
              </div>

              <Button
                onClick={handleStartExperiment}
                disabled={isRunning}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold h-12 mt-4"
              >
                {isRunning ? (
                  <span className="flex items-center gap-2 animate-pulse">
                    <Activity className="w-5 h-5" /> Experiment in Progress...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Play className="w-5 h-5" /> Run Security Experiment
                  </span>
                )}
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/60 border-slate-800 shadow-xl">
            <CardHeader className="pb-3 border-b border-slate-800">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-400" /> Academic
                Evaluation Matrix
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded p-3 text-center">
                  <div className="text-2xl font-mono font-bold text-emerald-400">
                    {(metrics.f1Score * 100).toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">
                    F1-Score
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-3 text-center">
                  <div className="text-2xl font-mono font-bold text-amber-400">
                    {metrics.maxMemoryDeviationBytes}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">
                    Max Mem Dev (B)
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-3 text-center">
                  <div className="text-xl font-mono font-bold text-blue-400">
                    {(metrics.tpr * 100).toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">
                    TPR (Recall)
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded p-3 text-center">
                  <div className="text-xl font-mono font-bold text-rose-400">
                    {(metrics.fpr * 100).toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">
                    FPR
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1 text-xs font-mono text-center pt-2">
                <div
                  className="bg-emerald-500/10 text-emerald-400 p-1.5 rounded"
                  title="True Positives"
                >
                  TP: {metrics.tp}
                </div>
                <div
                  className="bg-rose-500/10 text-rose-400 p-1.5 rounded"
                  title="False Positives"
                >
                  FP: {metrics.fp}
                </div>
                <div
                  className="bg-blue-500/10 text-blue-400 p-1.5 rounded"
                  title="True Negatives"
                >
                  TN: {metrics.tn}
                </div>
                <div
                  className="bg-amber-500/10 text-amber-400 p-1.5 rounded"
                  title="False Negatives"
                >
                  FN: {metrics.fn}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Dual Synchronized Charts */}
        <div className="lg:col-span-8 space-y-6">
          <Card className="bg-slate-900/60 border-slate-800 shadow-xl overflow-hidden">
            <CardHeader className="bg-slate-950 border-b border-slate-800 py-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" /> Security
                Detection (Telemetry vs ML Boundary)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={telemetry}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#1e293b"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={val => format(new Date(val), "mm:ss.S")}
                    stroke="#475569"
                    fontSize={10}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    stroke="#475569"
                    fontSize={10}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#1e293b",
                      fontSize: "12px",
                    }}
                    labelFormatter={val =>
                      format(new Date(val), "HH:mm:ss.SSS")
                    }
                  />

                  {telemetry.map((entry, index) => {
                    if (entry.isAnomaly) {
                      return (
                        <ReferenceArea
                          key={`anom-${index}`}
                          x1={entry.timestamp}
                          x2={entry.timestamp}
                          fill="#f43f5e"
                          fillOpacity={0.15}
                        />
                      );
                    }
                    if (entry.attackActive) {
                      return (
                        <ReferenceArea
                          key={`atk-${index}`}
                          x1={entry.timestamp}
                          x2={entry.timestamp}
                          fill="#f59e0b"
                          fillOpacity={0.05}
                        />
                      );
                    }
                    return null;
                  })}

                  <Line
                    type="monotone"
                    dataKey="actualProcessValue"
                    stroke="#3b82f6"
                    strokeWidth={1}
                    dot={false}
                    name="Expected Baseline"
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="manipulatedValue"
                    stroke="#eab308"
                    strokeWidth={2}
                    dot={false}
                    name="Live Telemetry"
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
            <div className="bg-slate-950 px-4 py-2 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between uppercase">
              <span>X-Axis: Time (ms)</span>
              <span className="flex gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-blue-500 rounded-full"></span>{" "}
                  Expected
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-amber-500 rounded-full"></span>{" "}
                  Live
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-rose-500 rounded-full"></span>{" "}
                  Detected Anomaly
                </span>
              </span>
            </div>
          </Card>

          <Card className="bg-slate-900/60 border-slate-800 shadow-xl overflow-hidden">
            <CardHeader className="bg-slate-950 border-b border-slate-800 py-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <SquareTerminal className="w-4 h-4 text-emerald-400" />{" "}
                Controller Cycle Time Monitor (Deterministic Overhead)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={telemetry}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#1e293b"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={val => format(new Date(val), "mm:ss.S")}
                    stroke="#475569"
                    fontSize={10}
                  />
                  <YAxis domain={[0, 60]} stroke="#475569" fontSize={10} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#1e293b",
                      fontSize: "12px",
                    }}
                    labelFormatter={val =>
                      format(new Date(val), "HH:mm:ss.SSS")
                    }
                  />

                  {/* Hard deterministic deadline (e.g. 50us) */}
                  <ReferenceLine
                    y={50}
                    stroke="#f43f5e"
                    strokeDasharray="3 3"
                    label={{
                      position: "top",
                      value: "Deterministic Deadline (50 µs)",
                      fill: "#f43f5e",
                      fontSize: 10,
                    }}
                  />

                  <Line
                    type="stepAfter"
                    dataKey="cycleTimeUs"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    dot={false}
                    name="Cycle Time (µs)"
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
            <div className="bg-slate-950 px-4 py-2 border-t border-slate-800 text-[10px] text-slate-500 uppercase">
              Y-Axis: Time in Microseconds (µs)
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
