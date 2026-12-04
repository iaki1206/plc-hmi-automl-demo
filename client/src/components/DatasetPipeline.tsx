import React, { useState, useEffect } from "react";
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
  CheckCircle2,
  Play,
  AlertTriangle,
  Loader2,
  BarChart3,
  Database,
  Filter,
  ArrowRight,
  Table as TableIcon,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const PIE_DATA = [
  { name: "Normal Traffic", value: 88.03, color: "#10b981" }, // Emerald-500
  { name: "Anomaly / Attacks", value: 11.97, color: "#f43f5e" }, // Rose-500
];

const TIMELINE_DATA = [
  { time: "0h", name: "Stabilisation", type: "Normal", mitigation: "Dropped" },
  {
    time: "2h",
    name: "Modbus Write FC5",
    type: "Cyber",
    mitigation: "Detected",
  },
  {
    time: "12h",
    name: "Sensor Spoofing",
    type: "Physical",
    mitigation: "Detected",
  },
  { time: "24h", name: "Replay Attack", type: "Cyber", mitigation: "Detected" },
  {
    time: "36h",
    name: "Multi-point Coordinated",
    type: "Complex",
    mitigation: "Detected",
  },
];

const SAMPLE_ROWS = Array.from({ length: 8 }).map((_, i) => ({
  id: i,
  timestamp: `2015-12-28 10:0${i}:00`,
  fit101: (2.4 + Math.random() * 0.2).toFixed(3),
  lit101: (520 + Math.random() * 10).toFixed(1),
  mv101: i === 4 ? 0 : 2, // 2 = Open, 0 = Closed
  p101: 2, // Running
  label: i === 4 ? "Anomaly" : "Normal",
}));

export default function DatasetPipeline() {
  const [ingestionState, setIngestionState] = useState<
    "idle" | "validating" | "processing" | "completed"
  >("idle");
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("");

  const startIngestion = () => {
    setIngestionState("validating");
    setProgress(0);
    setCurrentStep("Validating 51-feature Modbus schema...");

    setTimeout(() => {
      setIngestionState("processing");
      setProgress(25);
      setCurrentStep(
        "Dropping the first 2,160 samples (testbed stabilisation period)..."
      );

      setTimeout(() => {
        setProgress(65);
        setCurrentStep(
          "Applying MinMax Scaler to continuous physical features..."
        );

        setTimeout(() => {
          setProgress(90);
          setCurrentStep("Mapping attacks to MITRE ICS Tactics...");

          setTimeout(() => {
            setProgress(100);
            setIngestionState("completed");
            setCurrentStep(
              "Ingestion complete: 47,515 Train / 44,986 Test samples loaded."
            );
          }, 1500);
        }, 1500);
      }, 1500);
    }, 1500);
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
      {/* INGESTION SIMULATOR */}
      <Card className="bg-card/50 backdrop-blur-sm border-indigo-500/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-indigo-400">
            <Play className="h-4 w-4" /> SWaT Live Ingestion & Preprocessing
          </CardTitle>
          <CardDescription>
            Simulates the exact pipeline used to parse the raw CSV into Hermes's
            TRK25 backend.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {ingestionState === "idle" ? (
            <Button
              onClick={startIngestion}
              className="bg-indigo-600 hover:bg-indigo-700 w-full md:w-auto"
            >
              Start Academic Ingestion Pipeline
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="font-mono text-indigo-400">{currentStep}</span>
                <span className="font-mono">{progress}%</span>
              </div>
              <Progress
                value={progress}
                className="h-2 bg-slate-800"
                indicatorClassName={
                  ingestionState === "completed"
                    ? "bg-emerald-500"
                    : "bg-indigo-500"
                }
              />
            </div>
          )}

          {ingestionState === "completed" && (
            <div className="mt-4 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-emerald-400">
                  Pipeline Execution Successful
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Data is ready for the AutoML Random Forest / XGBoost ensemble.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* PREPROCESSING STEPS */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" /> Preprocessing Flow
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-6 w-6 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">
                  1
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Data Cleaning
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Remove rows with missing values or invalid data types.
                  </p>
                </div>
              </div>
              <div className="ml-3 border-l-2 border-slate-800 h-4"></div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-6 w-6 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">
                  2
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Stabilisation Trimming
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Drop the first 2,160 rows. The SWaT testbed requires ~3.5
                    hours to reach steady-state physical operation.
                  </p>
                </div>
              </div>
              <div className="ml-3 border-l-2 border-slate-800 h-4"></div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-6 w-6 rounded-full bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-400 shrink-0">
                  3
                </div>
                <div>
                  <p className="text-sm font-bold text-indigo-400">
                    TRK25 Feature Engineering
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Extract 25 network/physical features per packet
                    (inter-arrival times, sequence deltas, payload entropy).
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* CLASS DISTRIBUTION */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-400" /> Class Imbalance
              (SWaT Test)
            </CardTitle>
            <CardDescription>Normal 88.03% vs Anomaly 11.97%</CardDescription>
          </CardHeader>
          <CardContent className="h-[250px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={PIE_DATA}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {PIE_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#1e293b",
                  }}
                  itemStyle={{ color: "#f8fafc" }}
                  formatter={(value: number) => [`${value}%`, "Dataset Share"]}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* DATA PREVIEW TABLE */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TableIcon className="h-4 w-4 text-primary" /> Live Data Schema
            Preview
          </CardTitle>
          <CardDescription>
            Snapshot of the SWaT continuous sensors (FIT/LIT) and discrete
            actuators (MV/P) alongside labels.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-white/10">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-2 font-mono">Timestamp</th>
                  <th className="px-4 py-2 font-mono">FIT101 (Flow)</th>
                  <th className="px-4 py-2 font-mono">LIT101 (Level)</th>
                  <th className="px-4 py-2 font-mono">MV101 (Valve)</th>
                  <th className="px-4 py-2 font-mono">P101 (Pump)</th>
                  <th className="px-4 py-2 font-mono text-right">Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {SAMPLE_ROWS.map(row => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="px-4 py-2 text-muted-foreground">
                      {row.timestamp}
                    </td>
                    <td className="px-4 py-2 text-blue-400">
                      {row.fit101} m3/h
                    </td>
                    <td className="px-4 py-2 text-blue-400">{row.lit101} mm</td>
                    <td className="px-4 py-2 text-amber-400">{row.mv101}</td>
                    <td className="px-4 py-2 text-amber-400">{row.p101}</td>
                    <td className="px-4 py-2 text-right">
                      {row.label === "Normal" ? (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 font-mono text-[10px]">
                          Normal
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30 font-mono text-[10px] animate-pulse">
                          Anomaly
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ATTACK TIMELINE */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400" /> Attack Execution
            Timeline (MITRE Mapping)
          </CardTitle>
          <CardDescription>
            Subset of the 41 attacks executed during the 4-day SWaT attack
            window.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 pt-2">
            {TIMELINE_DATA.map((attack, idx) => (
              <div key={idx} className="flex items-center gap-4 group">
                <div className="w-12 text-right font-mono text-xs text-muted-foreground">
                  {attack.time}
                </div>
                <div className="relative flex flex-col items-center">
                  <div
                    className={`h-3 w-3 rounded-full ${attack.type === "Normal" ? "bg-slate-500" : "bg-rose-500"}`}
                  ></div>
                  {idx !== TIMELINE_DATA.length - 1 && (
                    <div className="h-8 w-0.5 bg-slate-800 my-1"></div>
                  )}
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex justify-between items-center bg-slate-900/50 p-3 rounded border border-white/5 group-hover:border-white/10 transition-colors">
                    <div>
                      <p
                        className={`text-sm font-bold ${attack.type === "Normal" ? "text-slate-300" : "text-rose-400"}`}
                      >
                        {attack.name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Category: {attack.type}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        attack.mitigation === "Dropped"
                          ? "border-slate-500/30 text-slate-400"
                          : "border-emerald-500/30 text-emerald-400"
                      }
                    >
                      {attack.mitigation}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
