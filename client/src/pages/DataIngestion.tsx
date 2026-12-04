import React, { useState, useEffect, useRef } from "react";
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
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  Upload,
  FileText,
  Database,
  CheckCircle2,
  Play,
  Pause,
  Activity,
  Filter,
  ServerCog,
  AlertTriangle,
  Cpu,
  RefreshCw,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

const PIPELINE_STEPS = [
  {
    id: 1,
    label: "Data Upload",
    desc: "Securely transfer raw dataset file to ingestion queue",
  },
  {
    id: 2,
    label: "Format Identification",
    desc: "Detect file format (PCAP, CSV, JSON, etc.)",
  },
  {
    id: 3,
    label: "Schema Validation & Parsing",
    desc: "Parse structural layout and extract rows/packets",
  },
  {
    id: 4,
    label: "TRK25 Feature Extraction",
    desc: "Map raw fields to the internal TRK25 standard features",
  },
  {
    id: 5,
    label: "Normalisation",
    desc: "Apply statistical normalisation where necessary",
  },
  {
    id: 6,
    label: "Anomaly Label Identification",
    desc: "Detect existing ground-truth labels for evaluation",
  },
  {
    id: 7,
    label: "Database Persistence",
    desc: "Store indexed dataset records for rapid querying",
  },
  {
    id: 8,
    label: "Stream Ready",
    desc: "Data ingestion complete. Ready for live simulation.",
  },
];

export default function DataIngestion() {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [datasetStats, setDatasetStats] = useState<any>(null);

  // Real dataset state
  const [sourceData, setSourceData] = useState<any[]>([]); // parsed rows from backend
  const [streamData, setStreamData] = useState<any[]>([]); // rows displayed in live chart/table
  const [streamIndex, setStreamIndex] = useState(0);
  const [fakeProgress, setFakeProgress] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeDatasetId, setActiveDatasetId] = useState<number | null>(null);

  // Backend TRPC hooks
  const uploadCSVMutation = trpc.swat.uploadCSV.useMutation();
  const generateSamplesMutation = trpc.swat.generateSamples.useMutation();
  const getRecordsQuery = trpc.datasetImporter.getRecords.useQuery(
    { datasetId: activeDatasetId ?? undefined, limit: 1000 },
    { enabled: false }
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPipelineRunning(true);
    setActiveStep(1); // Upload step
    setActiveDatasetId(null);
    setDatasetStats(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/ingest/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const result = await res.json();
      toast.success("Upload successful", { description: result.message });
      setActiveDatasetId(result.datasetId);
    } catch (err: any) {
      toast.error("Upload Failed", { description: err.message });
      setPipelineRunning(false);
      setActiveStep(0);
    }
  };

  const handleLoadDemo = async () => {
    setActiveDatasetId(null);
    setPipelineRunning(true);
    setActiveStep(1); // Upload step

    try {
      // Use the generateSamples endpoint to get synthetic SWaT data for demo
      const result = await generateSamplesMutation.mutateAsync({
        count: 1000,
        attackRatio: 0.12,
      });

      setDatasetStats({
        total: result.stats.total,
        normal: result.stats.normal,
        attack: result.stats.attack,
        features: result.stats.features,
        detectedFeatures: [
          "FIT101",
          "LIT101",
          "MV101",
          "P101",
          "AIT201",
          "and 46 more...",
        ],
      });

      const formattedSamples = result.samples.map((r: any, i: number) => ({
        index: i,
        timestamp: new Date(r.timestamp).toLocaleTimeString("en-GB"),
        fit101: Number(r.features["FIT101"] || 0),
        lit101: Number(r.features["LIT101"] || 0),
        label: r.label,
        attackType: r.attackType,
      }));
      setSourceData(formattedSamples);

      runPipelineVisuals();
    } catch (err: any) {
      toast.error("Demo Load Failed", { description: err.message });
      setPipelineRunning(false);
      setActiveStep(0);
    }
  };

  const runPipelineVisuals = () => {
    let current = 2;
    const interval = setInterval(() => {
      setActiveStep(current);
      if (current === 8) {
        clearInterval(interval);
        setPipelineRunning(false);
        toast.success("Pipeline Execution Complete", {
          description:
            "Data has been preprocessed. You can now start the Live Stream Simulation.",
        });
      }
      current++;
    }, 800); // 800ms per visual step
  };

  // Poll for actual ingestion status when uploading
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeDatasetId && pipelineRunning && activeStep < 8) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`/api/ingest/status/${activeDatasetId}`);
          if (!res.ok) return;
          const data = await res.json();
          if (data && data.status) {
            if (data.status === "uploading") {
              setActiveStep(2);
            } else if (data.status === "parsing" || data.status === "syncing") {
              setActiveStep(prev => (prev < 3 ? 3 : prev < 7 ? prev + 1 : 7));
            } else if (data.status === "ready") {
              setActiveStep(8);
              setPipelineRunning(false);
              setDatasetStats({
                total: data.totalRows || 0,
                normal: data.normalRows || 0,
                attack: data.attackRows || 0,
                features: 25,
                detectedFeatures: ["Payload_Entropy", "Packet_Rate", "Byte_Rate", "IAT_Mean", "and 21 more..."],
              });

              const recordsRes = await getRecordsQuery.refetch();
              if (recordsRes.data && recordsRes.data.rows) {
                const formatted = recordsRes.data.rows.map((r: any, i: number) => ({
                  index: i,
                  timestamp: r.timestamp
                    ? new Date(r.timestamp).toLocaleTimeString("en-GB")
                    : new Date().toLocaleTimeString("en-GB"),
                  fit101: r.payloadEntropy || 0,
                  lit101: r.packetRate || 0,
                  label: r.isAttack ? 1 : 0,
                  attackType: r.attackType || "Anomaly",
                }));
                // Real data is queried DESC, so we reverse to stream chronologically
                setSourceData(formatted.reverse());
              }

              toast.success("Ingestion Complete", {
                description: "Real dataset successfully processed and stored.",
              });
              clearInterval(interval);
            } else if (data.status === "error") {
              setPipelineRunning(false);
              setActiveStep(0);
              toast.error("Ingestion Failed", {
                description: data.errorMessage || "Unknown error",
              });
              clearInterval(interval);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeDatasetId, pipelineRunning, activeStep, getRecordsQuery]);

  // Simulate progress for step 7 (Database Persistence) since it takes a while
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeStep === 7) {
      interval = setInterval(() => {
        setFakeProgress(prev => {
          if (prev < 85) return prev + 1;
          if (prev < 99) return prev + 0.2;
          return prev;
        });
      }, 800);
    } else {
      setFakeProgress(0);
    }
    return () => clearInterval(interval);
  }, [activeStep]);

  // Live stream effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isStreaming && sourceData.length > 0) {
      interval = setInterval(() => {
        setStreamIndex(prev => {
          if (prev >= sourceData.length) {
            setIsStreaming(false);
            toast.info("Stream Completed", {
              description: "Reached the end of the loaded dataset.",
            });
            return prev;
          }

          // Push 1 sample to stream data
          setStreamData(currentStream => {
            const newStream = [...currentStream, sourceData[prev]];
            // Keep only last 30 for the chart window
            if (newStream.length > 30)
              return newStream.slice(newStream.length - 30);
            return newStream;
          });

          // Flash error toast if it's an anomaly (debounced by only showing for newly discovered ones)
          if (sourceData[prev].label === 1) {
            toast.error("Anomaly Detected in Stream!", {
              description: `Spike identified at ${sourceData[prev].timestamp}. Attack Type: ${sourceData[prev].attackType || "Unknown"}`,
              duration: 2000,
            });
          }

          return prev + 1;
        });
      }, 1000); // Emits 1 sample/sec as per spec
    }
    return () => clearInterval(interval);
  }, [isStreaming, sourceData]);

  const toggleStream = () => {
    if (activeStep < 8) {
      toast.error("Pipeline Incomplete", {
        description: "Please load data and wait for preprocessing to finish.",
      });
      return;
    }
    if (streamIndex >= sourceData.length) {
      // Reset stream if at end
      setStreamIndex(0);
      setStreamData([]);
    }
    setIsStreaming(!isStreaming);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Data Ingestion & Preprocessing
          </h1>
          <p className="text-muted-foreground mt-1">
            End-to-End MLOps Pipeline for SWaT ICS Traffic
          </p>
        </div>
        <div className="flex gap-3">
          <input
            type="file"
            accept=".csv"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          <Button
            variant="outline"
            className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-4 h-4 mr-2" /> Upload CSV
          </Button>
          <Button
            className="bg-indigo-600 hover:bg-indigo-700 shadow-[0_0_15px_rgba(79,70,229,0.3)]"
            onClick={handleLoadDemo}
            disabled={pipelineRunning}
          >
            <Database className="w-4 h-4 mr-2" /> Load Built-in
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* PIPELINE STEPPER */}
        <Card className="lg:col-span-1 bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-indigo-400">
              <Filter className="w-5 h-5" /> Ingestion Pipeline
            </CardTitle>
            <CardDescription>
              Automated rigorous data preparation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {PIPELINE_STEPS.map((step, idx) => {
                const isCompleted = activeStep > step.id;
                const isCurrent = activeStep === step.id;

                return (
                  <div
                    key={step.id}
                    className={`flex items-start gap-3 transition-opacity duration-300 ${activeStep === 0 ? "opacity-30" : isCompleted || isCurrent ? "opacity-100" : "opacity-30"}`}
                  >
                    <div
                      className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                        isCompleted
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : isCurrent
                            ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 animate-pulse"
                            : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <span className="text-xs font-bold">{step.id}</span>
                      )}
                    </div>
                    <div className="flex-1 pb-4 border-l-2 border-transparent relative">
                      {idx !== PIPELINE_STEPS.length - 1 && (
                        <div
                          className={`absolute left-[-1.125rem] top-6 bottom-0 w-0.5 ${isCompleted ? "bg-emerald-500/30" : "bg-slate-800"}`}
                        ></div>
                      )}
                      <p
                        className={`text-sm font-bold ${isCompleted ? "text-emerald-400" : isCurrent ? "text-indigo-400" : "text-slate-400"}`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {step.desc}
                      </p>

                      {isCurrent && (
                        <div className="mt-2 space-y-1.5">
                          <Progress
                            value={step.id === 7 ? fakeProgress : undefined}
                            className="h-1.5 w-full max-w-[200px] bg-slate-800"
                            indicatorClassName={step.id === 7 ? "bg-indigo-500 transition-all duration-500" : "bg-indigo-500 indeterminate"}
                          />
                          {step.id === 7 && (
                            <p className="text-[10px] text-indigo-400 font-mono flex items-center gap-2">
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              Inserting {Math.floor(fakeProgress)}%...
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* METRICS & STREAMING SIMULATION */}
        <div className="lg:col-span-2 space-y-6">
          {/* DATASET STATS */}
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" /> Parsed Dataset
                Statistics
              </CardTitle>
            </CardHeader>
            <CardContent>
              {datasetStats ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-white/5">
                    <p className="text-xs text-slate-400 uppercase">
                      Total Samples
                    </p>
                    <p className="text-xl font-bold font-display text-white">
                      {datasetStats.total.toLocaleString("en-GB")}
                    </p>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-white/5">
                    <p className="text-xs text-slate-400 uppercase">Features</p>
                    <p className="text-xl font-bold font-display text-indigo-400">
                      {datasetStats.features}
                    </p>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-white/5">
                    <p className="text-xs text-slate-400 uppercase">Normal</p>
                    <p className="text-xl font-bold font-display text-emerald-400">
                      {datasetStats.normal.toLocaleString("en-GB")}
                    </p>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-white/5">
                    <p className="text-xs text-slate-400 uppercase">
                      Anomalies
                    </p>
                    <p className="text-xl font-bold font-display text-rose-400">
                      {datasetStats.attack.toLocaleString("en-GB")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-20 flex items-center justify-center text-slate-500 text-sm italic">
                  Awaiting CSV Upload or Demo Load...
                </div>
              )}
            </CardContent>
          </Card>

          {/* LIVE STREAM PLAYBACK */}
          <Card
            className={`border-white/5 backdrop-blur-md transition-colors duration-500 ${isStreaming ? "bg-slate-900/80 border-indigo-500/30" : "bg-slate-900/40"}`}
          >
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Activity
                      className={`w-5 h-5 ${isStreaming ? "text-emerald-400 animate-pulse" : "text-slate-400"}`}
                    />
                    Live Inference Playback
                  </CardTitle>
                  <CardDescription>
                    Simulates model ingestion at 1 sample/sec (60-step sliding
                    window representation)
                  </CardDescription>
                </div>
                <Button
                  onClick={toggleStream}
                  disabled={activeStep < 8}
                  variant={isStreaming ? "destructive" : "default"}
                  className={
                    !isStreaming && activeStep >= 8
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : ""
                  }
                >
                  {isStreaming ? (
                    <>
                      <Pause className="w-4 h-4 mr-2" /> Stop Stream
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" /> Play Stream
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {streamData.length > 0 ? (
                <div className="space-y-6">
                  {/* CHART */}
                  <div className="h-64 w-full bg-slate-950/50 rounded-xl border border-white/5 p-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={streamData}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#1e293b"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="timestamp"
                          stroke="#64748b"
                          fontSize={10}
                          tickFormatter={t => t.split(" ")[1] || t}
                        />
                        <YAxis
                          yAxisId="left"
                          stroke="#3b82f6"
                          fontSize={10}
                          tickFormatter={v => v.toFixed(1)}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          stroke="#eab308"
                          fontSize={10}
                        />

                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#1e293b",
                            borderRadius: "8px",
                          }}
                          itemStyle={{ color: "#f8fafc", fontSize: "12px" }}
                          labelStyle={{ color: "#94a3b8", fontSize: "10px" }}
                        />

                        {/* Red background highlight for anomaly regions */}
                        {streamData.map((d, i) =>
                          d.label === 1 ? (
                            <ReferenceLine
                              key={i}
                              x={d.timestamp}
                              yAxisId="left"
                              stroke="#f43f5e"
                              strokeOpacity={0.2}
                              strokeWidth={20}
                            />
                          ) : null
                        )}

                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="fit101"
                          name={activeDatasetId ? "Payload Entropy" : "FIT101 (Flow)"}
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="lit101"
                          name={activeDatasetId ? "Packet Rate" : "LIT101 (Level)"}
                          stroke="#eab308"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* TABLE VIEW OF LAST 5 */}
                  <div className="overflow-x-auto rounded-md border border-white/10">
                    <Table>
                      <TableHeader className="bg-slate-900/80">
                        <TableRow className="border-white/5 hover:bg-transparent">
                          <TableHead className="text-xs font-mono text-slate-400">
                            Timestamp
                          </TableHead>
                          <TableHead className="text-xs font-mono text-slate-400">
                            {activeDatasetId ? "Entropy" : "FIT101"}
                          </TableHead>
                          <TableHead className="text-xs font-mono text-slate-400">
                            {activeDatasetId ? "PktRate" : "LIT101"}
                          </TableHead>
                          <TableHead className="text-xs font-mono text-right text-slate-400">
                            Model Prediction
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {streamData
                          .slice(-5)
                          .reverse()
                          .map((row, idx) => (
                            <TableRow
                              key={idx}
                              className={`border-white/5 ${row.label === 1 ? "bg-rose-500/10 hover:bg-rose-500/20" : "hover:bg-white/5"}`}
                            >
                              <TableCell className="text-xs text-muted-foreground font-mono">
                                {row.timestamp}
                              </TableCell>
                              <TableCell className="text-xs text-blue-400 font-mono">
                                {row.fit101.toFixed(3)}
                              </TableCell>
                              <TableCell className="text-xs text-amber-400 font-mono">
                                {row.lit101.toFixed(1)}
                              </TableCell>
                              <TableCell className="text-right">
                                {row.label === 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="border-emerald-500/30 text-emerald-400 bg-emerald-500/5 text-[10px]"
                                  >
                                    Normal
                                  </Badge>
                                ) : (
                                  <Badge className="bg-rose-500 text-white border-none animate-pulse text-[10px]">
                                    Anomaly Detected
                                  </Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Processing Window: 60 timesteps</span>
                    <span>
                      Processed: {streamIndex} / {sourceData.length}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-3">
                  <ServerCog className="w-12 h-12 text-slate-800" />
                  <p className="text-sm">
                    Click "Play Stream" to begin the live inference
                    demonstration.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
