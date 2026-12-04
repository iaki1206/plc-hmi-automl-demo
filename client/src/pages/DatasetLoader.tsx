import { useState, useRef } from "react";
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
  CheckCircle2,
  AlertCircle,
  Database,
  Zap,
  FlaskConical,
  ArrowRight,
  Info,
  BarChart3,
  Loader2,
  Cpu,
  Upload,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

import DatasetPipeline from "@/components/DatasetPipeline";

export default function DatasetLoader() {
  const [sampleCount, setSampleCount] = useState(1000);
  const [attackRatio, setAttackRatio] = useState(0.12);
  const [generatedStats, setGeneratedStats] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    | "pipeline"
    | "overview"
    | "features"
    | "mapping"
    | "attacks"
    | "hai"
    | "nsl-kdd"
    | "cicids"
    | "upload"
  >("pipeline");
  const [haiStats, setHaiStats] = useState<any>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvParseResult, setCsvParseResult] = useState<any>(null);
  const [csvParsing, setCsvParsing] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch SWaT feature definitions and metadata
  const { data: swatMeta, isLoading: metaLoading } =
    trpc.swat.features.useQuery();

  // Fetch HAI feature definitions
  const { data: haiMeta, isLoading: haiMetaLoading } =
    trpc.hai.features.useQuery();

  // Generate HAI samples
  const generateHAIMutation = trpc.hai.generateSamples.useMutation({
    onSuccess: data => {
      setHaiStats(data.stats);
      toast.success("HAI 22.04 Dataset Loaded", {
        description: `Generated ${data.stats.total.toLocaleString("en-GB")} samples (${data.stats.normal.toLocaleString("en-GB")} normal, ${data.stats.attack.toLocaleString("en-GB")} attack)`,
      });
    },
    onError: (err: any) => {
      toast.error("HAI Generation Failed", { description: err.message });
    },
  });

  // Upload real SWaT CSV
  const uploadCSVMutation = trpc.swat.uploadCSV.useMutation({
    onSuccess: data => {
      setCsvParseResult(data);
      setCsvParsing(false);
      toast.success("SWaT CSV Parsed Successfully", {
        description: `${data.rowCount.toLocaleString("en-GB")} rows parsed, ${data.detectedFeatures.length} features detected`,
      });
    },
    onError: (err: any) => {
      setCsvParsing(false);
      toast.error("CSV Parse Failed", { description: err.message });
    },
  });

  const handleCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    setCsvParsing(true);
    const text = await file.text();
    uploadCSVMutation.mutate({ csvContent: text, filename: file.name });
  };

  const uploadCSVFromUrlMutation = trpc.swat.uploadCSVFromUrl.useMutation({
    onSuccess: data => {
      setCsvParseResult(data);
      setCsvParsing(false);
      toast.success("CSV Downloaded & Parsed Successfully", {
        description: `${data.rowCount.toLocaleString("en-GB")} rows parsed, ${data.detectedFeatures.length} features detected`,
      });
    },
    onError: (err: any) => {
      setCsvParsing(false);
      toast.error("Fetch/Parse Failed", { description: err.message });
    },
  });

  const handleUrlFetch = () => {
    if (!urlInput) return;
    setCsvParsing(true);
    setCsvFile(null); // Clear any previously selected file
    uploadCSVFromUrlMutation.mutate({ url: urlInput });
  };

  // Generate SWaT sample data mutation
  const generateMutation = trpc.swat.generateSamples.useMutation({
    onSuccess: data => {
      setGeneratedStats(data.stats);
      toast.success("SWaT Dataset Loaded", {
        description: `Generated ${data.stats.total.toLocaleString("en-GB")} samples (${data.stats.normal.toLocaleString("en-GB")} normal, ${data.stats.attack.toLocaleString("en-GB")} attack)`,
      });
    },
    onError: (err: any) => {
      toast.error("Generation Failed", { description: err.message });
    },
  });

  const handleGenerate = () => {
    generateMutation.mutate({ count: sampleCount, attackRatio });
  };

  const subprocessColors: Record<string, string> = {
    P1: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    P2: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    P3: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    P4: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    P5: "bg-red-500/20 text-red-400 border-red-500/30",
    P6: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  };

  const subprocessLabels: Record<string, string> = {
    P1: "P1 — Raw Water Storage",
    P2: "P2 — Pre-treatment (UF Feed)",
    P3: "P3 — Ultrafiltration (UF)",
    P4: "P4 — De-chlorination",
    P5: "P5 — Reverse Osmosis (RO)",
    P6: "P6 — Post-treatment",
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Dataset Loader
          </h1>
          <p className="text-muted-foreground mt-1">
            SWaT (Secure Water Treatment) — ICS benchmark dataset for Hermes
            anomaly detection
          </p>
        </div>
        <Badge className="bg-blue-500/20 text-blue-400 border border-blue-500/30 text-sm px-3 py-1">
          iTrust Centre · SUTD Singapore · 2016
        </Badge>
      </div>

      {/* Dataset Stats Banner */}
      {swatMeta && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Total Samples
                  </p>
                  <h3 className="text-2xl font-bold font-display text-foreground mt-1">
                    946,722
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    11-day capture
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                  <Database className="h-5 w-5 text-blue-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Normal Samples
                  </p>
                  <h3 className="text-2xl font-bold font-display text-emerald-500 mt-1">
                    496,800
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    52.5% of total
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Attack Samples
                  </p>
                  <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                    449,922
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    47.5% · 36 attacks
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Features
                  </p>
                  <h3 className="text-2xl font-bold font-display text-purple-500 mt-1">
                    51
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    25 sensors + 26 actuators
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                  <Cpu className="h-5 w-5 text-purple-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Generate SWaT Samples */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Load SWaT Dataset
          </CardTitle>
          <CardDescription>
            Generate a representative SWaT sample for analysis. The real dataset
            requires access approval from iTrust Centre (itrust.sutd.edu.sg).
            This generator replicates the statistical properties of the
            published dataset for demonstration purposes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Sample Count
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={100}
                  max={5000}
                  step={100}
                  value={sampleCount}
                  onChange={e => setSampleCount(Number(e.target.value))}
                  className="flex-1 accent-primary"
                />
                <span className="text-sm font-mono text-primary w-16 text-right">
                  {sampleCount.toLocaleString("en-GB")}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Attack Ratio
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.01}
                  value={attackRatio}
                  onChange={e => setAttackRatio(Number(e.target.value))}
                  className="flex-1 accent-red-500"
                />
                <span className="text-sm font-mono text-red-400 w-16 text-right">
                  {(attackRatio * 100).toFixed(0)}%
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Real SWaT: 47.5% attack ratio
              </p>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending}
            className="gap-2 bg-primary hover:bg-primary/90"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Loading SWaT
                Data...
              </>
            ) : (
              <>
                <FlaskConical className="h-4 w-4" /> Load SWaT Dataset
              </>
            )}
          </Button>

          {/* Generated Stats */}
          {generatedStats && (
            <div className="mt-4 p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4" />
                Dataset Loaded Successfully
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Total</p>
                  <p className="font-bold text-foreground">
                    {generatedStats.total.toLocaleString("en-GB")}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Normal</p>
                  <p className="font-bold text-emerald-400">
                    {generatedStats.normal.toLocaleString("en-GB")}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Attack</p>
                  <p className="font-bold text-red-400">
                    {generatedStats.attack.toLocaleString("en-GB")}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">TRK25 Features</p>
                  <p className="font-bold text-purple-400">
                    {generatedStats.trk25Features}
                  </p>
                </div>
              </div>
              {generatedStats.attackTypeDistribution && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">
                    Attack Type Distribution:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(generatedStats.attackTypeDistribution).map(
                      ([type, count]) => (
                        <Badge
                          key={type}
                          variant="outline"
                          className="text-xs border-red-500/30 text-red-400"
                        >
                          {type}: {count as number}
                        </Badge>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border flex-wrap">
        {(
          [
            "pipeline",
            "overview",
            "features",
            "mapping",
            "attacks",
            "hai",
            "nsl-kdd",
            "cicids",
            "upload",
          ] as const
        ).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "pipeline"
              ? "Ingestion Pipeline (Academic)"
              : tab === "mapping"
                ? "TRK25 Mapping"
                : tab === "hai"
                  ? "HAI 22.04"
                  : tab === "nsl-kdd"
                    ? "NSL-KDD"
                    : tab === "cicids"
                      ? "CICIDS-2017"
                      : tab === "upload"
                        ? "Upload Real CSV"
                        : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Pipeline Tab */}
      {activeTab === "pipeline" && <DatasetPipeline />}

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Dataset Description
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                The{" "}
                <strong className="text-foreground">
                  SWaT (Secure Water Treatment)
                </strong>{" "}
                dataset is collected from a fully operational water treatment
                plant at the iTrust Centre for Research in Cyber Security,
                Singapore University of Technology and Design (SUTD). It
                represents one of the most realistic ICS/OT security datasets
                publicly available.
              </p>
              <p>
                The testbed comprises{" "}
                <strong className="text-foreground">
                  6 sub-processes (P1–P6)
                </strong>{" "}
                controlled by Allen-Bradley PLCs communicating via{" "}
                <strong className="text-foreground">Modbus/TCP</strong> and
                <strong className="text-foreground"> EtherNet/IP</strong> — the
                same protocols targeted in ICS threat models.
              </p>
              <p>
                Data was collected over{" "}
                <strong className="text-foreground">11 days</strong>: 7 days of
                normal operation followed by 4 days with{" "}
                <strong className="text-foreground">
                  36 physical and cyber attacks
                </strong>
                , including sensor spoofing, actuator manipulation, replay
                attacks, and coordinated multi-point attacks.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                Why SWaT Replaces NSL-KDD
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 text-muted-foreground font-medium">
                        Criterion
                      </th>
                      <th className="text-center py-2 text-emerald-400 font-medium">
                        SWaT
                      </th>
                      <th className="text-center py-2 text-red-400 font-medium">
                        NSL-KDD
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    {[
                      [
                        "Real ICS/PLC hardware",
                        "✅ Allen-Bradley PLCs",
                        "❌ IT network only",
                      ],
                      [
                        "ICS protocols",
                        "✅ Modbus, EtherNet/IP",
                        "❌ TCP/IP generic",
                      ],
                      [
                        "Physical process data",
                        "✅ Sensors + actuators",
                        "❌ None",
                      ],
                      [
                        "Attack realism",
                        "✅ 36 physical attacks",
                        "⚠️ Simulated IT attacks",
                      ],
                      [
                        "Publication year",
                        "✅ 2016 (active)",
                        "⚠️ 1999 (dated)",
                      ],
                      [
                        "OT deployment validity",
                        "✅ Direct",
                        "❌ Requires adaptation",
                      ],
                      ["Research alignment", "✅ Hermes context", "⚠️ Partial"],
                    ].map(([crit, swatVal, kddVal]) => (
                      <tr key={crit} className="border-b border-border/50">
                        <td className="py-2 text-foreground">{crit}</td>
                        <td className="py-2 text-center text-emerald-400">
                          {swatVal}
                        </td>
                        <td className="py-2 text-center text-red-400">
                          {kddVal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Sub-process Overview */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20 md:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                SWaT Sub-Process Architecture
              </CardTitle>
              <CardDescription>
                6 sub-processes controlled by Allen-Bradley PLCs via Modbus/TCP
                and EtherNet/IP
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {Object.entries(subprocessLabels).map(([key, label]) => (
                  <div
                    key={key}
                    className={`p-3 rounded-lg border text-center ${subprocessColors[key]}`}
                  >
                    <p className="font-bold text-lg">{key}</p>
                    <p className="text-xs mt-1 leading-tight">
                      {label.split(" — ")[1]}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
                <ArrowRight className="h-3 w-3" />
                <span>
                  Raw Water → Pre-treatment → Ultrafiltration → De-chlorination
                  → Reverse Osmosis → Product Water
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Features Tab */}
      {activeTab === "features" && swatMeta && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">
              SWaT Feature Set — 51 Sensors & Actuators
            </CardTitle>
            <CardDescription>
              All 51 features across 6 sub-processes. Sensors measure physical
              process values; actuators represent control commands
              (ON/OFF/state).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {metaLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading features...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-2 pr-3">Feature</th>
                      <th className="text-left py-2 pr-3">Description</th>
                      <th className="text-left py-2 pr-3">Unit</th>
                      <th className="text-left py-2 pr-3">Type</th>
                      <th className="text-left py-2 pr-3">Sub-process</th>
                      <th className="text-left py-2">Normal Range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {swatMeta.features.map(feat => (
                      <tr
                        key={feat.name}
                        className="border-b border-border/40 hover:bg-muted/10"
                      >
                        <td className="py-1.5 pr-3 font-mono font-bold text-primary">
                          {feat.name}
                        </td>
                        <td className="py-1.5 pr-3 text-muted-foreground">
                          {feat.description}
                        </td>
                        <td className="py-1.5 pr-3 text-muted-foreground font-mono">
                          {feat.unit}
                        </td>
                        <td className="py-1.5 pr-3">
                          <Badge
                            variant="outline"
                            className={
                              feat.type === "sensor"
                                ? "border-blue-500/30 text-blue-400 text-xs"
                                : "border-amber-500/30 text-amber-400 text-xs"
                            }
                          >
                            {feat.type}
                          </Badge>
                        </td>
                        <td className="py-1.5 pr-3">
                          <Badge
                            variant="outline"
                            className={`text-xs ${subprocessColors[feat.subprocess]}`}
                          >
                            {feat.subprocess}
                          </Badge>
                        </td>
                        <td className="py-1.5 text-muted-foreground font-mono text-xs">
                          [{feat.normalRange[0]}, {feat.normalRange[1]}]
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TRK25 Mapping Tab */}
      {activeTab === "mapping" && swatMeta && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">
              TRK25 ↔ SWaT Feature Mapping
            </CardTitle>
            <CardDescription>
              Each TRK25 protocol-agnostic feature is mapped to one or more SWaT
              physical sensors/actuators. This demonstrates that TRK25
              generalises from network traffic to ICS process data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-2 pr-4">TRK25 Feature</th>
                    <th className="text-left py-2 pr-4">
                      SWaT Sensors/Actuators
                    </th>
                    <th className="text-left py-2">Mapping Rationale</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(swatMeta.trk25Mapping).map(
                    ([trk25, mapping]) => (
                      <tr
                        key={trk25}
                        className="border-b border-border/40 hover:bg-muted/10"
                      >
                        <td className="py-2 pr-4 font-mono font-bold text-purple-400">
                          {trk25}
                        </td>
                        <td className="py-2 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {mapping.swatFeatures.map((f: string) => (
                              <Badge
                                key={f}
                                variant="outline"
                                className="text-xs border-blue-500/30 text-blue-400"
                              >
                                {f}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 text-muted-foreground leading-relaxed">
                          {mapping.rationale}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attacks Tab */}
      {activeTab === "attacks" && swatMeta && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">
              SWaT Attack Taxonomy — 36 Attacks Across 6 Sub-processes
            </CardTitle>
            <CardDescription>
              Each attack targets specific sensors or actuators to manipulate
              the physical water treatment process. Attack categories align with
              MITRE ATT&CK ICS tactics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs">
                    <th className="text-left py-2 pr-3">ID</th>
                    <th className="text-left py-2 pr-3">Attack Name</th>
                    <th className="text-left py-2 pr-3">Sub-process</th>
                    <th className="text-left py-2 pr-3">Target</th>
                    <th className="text-left py-2">Description</th>
                  </tr>
                </thead>
                <tbody>
                  {swatMeta.attackTypes.map(attack => (
                    <tr
                      key={attack.id}
                      className="border-b border-border/40 hover:bg-muted/10 text-xs"
                    >
                      <td className="py-2 pr-3 font-mono font-bold text-red-400">
                        {attack.id}
                      </td>
                      <td className="py-2 pr-3 font-medium text-foreground">
                        {attack.name}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${subprocessColors[attack.subprocess]}`}
                        >
                          {attack.subprocess}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 font-mono text-amber-400">
                        {attack.target}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {attack.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 p-3 rounded-lg bg-blue-500/5 border border-blue-500/20 text-xs text-muted-foreground">
              <strong className="text-blue-400">Note:</strong> The full SWaT
              dataset contains 36 attack scenarios. The table above shows
              representative attack categories. The complete attack list is
              available in the Attack Taxonomy page.
            </div>
          </CardContent>
        </Card>
      )}

      {/* HAI 22.04 Tab */}
      {activeTab === "hai" && (
        <div className="space-y-6">
          {/* HAI Stats Banner */}
          {haiMeta && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Total Samples
                  </p>
                  <h3 className="text-2xl font-bold font-display text-foreground mt-1">
                    2.31M
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    4 operational scenarios
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Features
                  </p>
                  <h3 className="text-2xl font-bold font-display text-emerald-500 mt-1">
                    86
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Process + network
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Attack Ratio
                  </p>
                  <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                    10%
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    34 attack scenarios
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Protocols
                  </p>
                  <h3 className="text-2xl font-bold font-display text-purple-500 mt-1">
                    2
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Modbus/TCP + OPC-UA
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Info className="h-4 w-4 text-emerald-400" />
                  HAI 22.04 — Hardware-In-the-Loop ICS Dataset
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  The{" "}
                  <strong className="text-foreground">
                    HAI (HIL-based Augmented ICS Security) 22.04
                  </strong>{" "}
                  dataset is collected from a Hardware-In-the-Loop testbed
                  simulating a thermal power plant with three sub-systems:{" "}
                  <strong className="text-foreground">
                    Boiler, Turbine, and HRSG
                  </strong>
                  .
                </p>
                <p>
                  Operated by the{" "}
                  <strong className="text-foreground">
                    National Security Research Institute (NSRI), South Korea
                  </strong>
                  , the testbed uses real GE/Emerson PLCs communicating via{" "}
                  <strong className="text-foreground">Modbus/TCP</strong> and
                  <strong className="text-foreground"> OPC-UA</strong>. Freely
                  downloadable from GitHub — no access approval required.
                </p>
                <p>
                  HAI serves as the{" "}
                  <strong className="text-foreground">
                    secondary benchmark
                  </strong>{" "}
                  alongside SWaT, enabling multi-dataset evaluation that
                  demonstrates TRK25 generalisation across two independent ICS
                  testbeds (water treatment vs. power generation).
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-400" />
                  SWaT vs HAI — Multi-Dataset Comparison
                </CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-2">Criterion</th>
                      <th className="text-center py-2 text-blue-400">SWaT</th>
                      <th className="text-center py-2 text-emerald-400">
                        HAI 22.04
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    {[
                      ["Domain", "Water Treatment", "Thermal Power Plant"],
                      ["Samples", "946,722", "2,310,000"],
                      ["Features", "51", "86"],
                      ["Attack Ratio", "47.5%", "10%"],
                      ["Protocols", "Modbus, EtherNet/IP", "Modbus, OPC-UA"],
                      ["Access", "Request (1-3 days)", "Free (GitHub)"],
                      ["TRK25 Mapped", "✅ 16 features", "✅ 16 features"],
                    ].map(([crit, swatVal, haiVal]) => (
                      <tr key={crit} className="border-b border-border/50">
                        <td className="py-2 text-foreground">{crit}</td>
                        <td className="py-2 text-center text-blue-400">
                          {swatVal}
                        </td>
                        <td className="py-2 text-center text-emerald-400">
                          {haiVal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* Generate HAI Samples */}
          <Card className="bg-card/50 backdrop-blur-sm border-emerald-500/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-emerald-400" />
                Load HAI 22.04 Dataset
              </CardTitle>
              <CardDescription>
                Generate HAI 22.04 representative samples for analysis. The real
                dataset is freely downloadable from GitHub. This generator
                replicates the statistical properties for demonstration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                onClick={() =>
                  generateHAIMutation.mutate({ count: 1000, attackRatio: 0.1 })
                }
                disabled={generateHAIMutation.isPending}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {generateHAIMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading HAI
                    Data...
                  </>
                ) : (
                  <>
                    <FlaskConical className="h-4 w-4" /> Load HAI 22.04 Dataset
                  </>
                )}
              </Button>

              {haiStats && (
                <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                    <CheckCircle2 className="h-4 w-4" />
                    HAI Dataset Loaded Successfully
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Total</p>
                      <p className="font-bold text-foreground">
                        {haiStats.total.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Normal</p>
                      <p className="font-bold text-emerald-400">
                        {haiStats.normal.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Attack</p>
                      <p className="font-bold text-red-400">
                        {haiStats.attack.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">TRK25 Features</p>
                      <p className="font-bold text-purple-400">
                        {haiStats.trk25Features}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* HAI Features Table */}
              {haiMeta && (
                <div className="mt-4">
                  <p className="text-sm font-medium text-foreground mb-3">
                    HAI Feature Set (representative subset)
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="text-left py-2 pr-3">Feature</th>
                          <th className="text-left py-2 pr-3">Description</th>
                          <th className="text-left py-2 pr-3">Subsystem</th>
                          <th className="text-left py-2 pr-3">Type</th>
                          <th className="text-left py-2">TRK25 Mapping</th>
                        </tr>
                      </thead>
                      <tbody>
                        {haiMeta.features.map((feat: any) => (
                          <tr
                            key={feat.name}
                            className="border-b border-border/40 hover:bg-muted/10"
                          >
                            <td className="py-1.5 pr-3 font-mono font-bold text-emerald-400">
                              {feat.name}
                            </td>
                            <td className="py-1.5 pr-3 text-muted-foreground">
                              {feat.description}
                            </td>
                            <td className="py-1.5 pr-3">
                              <Badge
                                variant="outline"
                                className="text-xs border-emerald-500/30 text-emerald-400"
                              >
                                {feat.subsystem}
                              </Badge>
                            </td>
                            <td className="py-1.5 pr-3">
                              <Badge
                                variant="outline"
                                className={`text-xs ${feat.type === "sensor" ? "border-blue-500/30 text-blue-400" : feat.type === "network" ? "border-purple-500/30 text-purple-400" : "border-amber-500/30 text-amber-400"}`}
                              >
                                {feat.type}
                              </Badge>
                            </td>
                            <td className="py-1.5 font-mono text-xs text-purple-400">
                              {feat.trk25Mapping ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Upload Real CSV Tab */}
      {/* NSL-KDD Tab */}
      {activeTab === "nsl-kdd" && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-card/50 backdrop-blur-sm border-blue-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Total Samples
                </p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">
                  148,517
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Train + Test Splits
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-blue-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Features
                </p>
                <h3 className="text-2xl font-bold font-display text-blue-500 mt-1">
                  41
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Network traffic features
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-blue-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Attack Ratio
                </p>
                <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                  51.8%
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  4 main categories
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-blue-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Type
                </p>
                <h3 className="text-2xl font-bold font-display text-purple-500 mt-1">
                  IT
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Classic intrusion detection
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card/50 backdrop-blur-sm border-blue-500/20">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4 text-blue-400" />
                NSL-KDD Dataset Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">NSL-KDD</strong> is a data
                set suggested to solve some of the inherent problems of the
                KDD'99 data set. Although this new version of the KDD data set
                still suffers from some of the problems discussed by McHugh and
                may not be a perfect representative of existing real networks,
                because of the lack of public data sets for network-based IDSs,
                we believe it still can be applied as an effective benchmark
                data set to help researchers compare different intrusion
                detection methods.
              </p>
              <p>
                It contains IT network features. My TRK25 parser maps the
                relevant network features (like protocol, flags, service,
                payload sizes) to my standardised format. You can upload the
                NSL-KDD CSV files using the Upload tab.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* CICIDS Tab */}
      {activeTab === "cicids" && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Total Samples
                </p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">
                  2.83M
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  PCAP converted to flows
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Features
                </p>
                <h3 className="text-2xl font-bold font-display text-purple-500 mt-1">
                  80+
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Network flow statistics
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Attack Ratio
                </p>
                <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                  19.7%
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Modern attack families
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
              <CardContent className="p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Type
                </p>
                <h3 className="text-2xl font-bold font-display text-blue-500 mt-1">
                  IT/Net
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Comprehensive modern threats
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4 text-purple-400" />
                CICIDS-2017 Dataset Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">CICIDS-2017</strong>{" "}
                contains benign and the most up-to-date common attacks, which
                resembles the true real-world data (PCAPs). It also includes the
                results of the network traffic analysis using CICFlowMeter with
                labelled flows based on the timestamp, source, and destination
                IPs, source and destination ports, protocols and attack.
              </p>
              <p>
                Since it is highly granular on flow statistics (like packet
                rates, byte rates, inter-arrival times), it perfectly aligns
                with my TRK25 backend parser network statistical features.
                Upload the generated CSVs from the Upload tab.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "upload" && (
        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur-sm border-amber-500/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-amber-400" />
                Upload Real CSV Dataset
              </CardTitle>
              <CardDescription>
                Upload the real SWaT, HAI 22.04, NSL-KDD, or CICIDS CSV file.
                The parser will automatically extract TRK25 features and
                validate the dataset structure.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Access Instructions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-blue-500/5 border border-blue-500/20 space-y-2">
                  <p className="text-sm font-semibold text-blue-400 flex items-center gap-2">
                    <Database className="h-4 w-4" /> SWaT Dataset Access
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Submit a data access request at iTrust Centre. Approval
                    typically takes 1–3 working days. You will receive a
                    download link for the CSV files.
                  </p>
                  <a
                    href="https://itrust.sutd.edu.sg/itrust-labs_datasets/dataset_info/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" /> itrust.sutd.edu.sg —
                    Request Access
                  </a>
                </div>
                <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                  <p className="text-sm font-semibold text-emerald-400 flex items-center gap-2">
                    <Database className="h-4 w-4" /> HAI 22.04 Dataset Access
                  </p>
                  <p className="text-xs text-muted-foreground">
                    HAI 22.04 is freely available on GitHub. No access request
                    required. Download the CSV files directly from the
                    repository.
                  </p>
                  <a
                    href="https://github.com/icsdataset/hai"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" />{" "}
                    github.com/icsdataset/hai — Download Free
                  </a>
                </div>
              </div>

              {/* Fetch from URL */}
              <div className="flex items-center gap-3">
                <input
                  type="url"
                  placeholder="Paste dataset URL here (e.g. https://raw.githubusercontent.com/.../test1.csv)"
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  className="flex-1 px-3 py-2 bg-background border border-border rounded-md text-sm"
                  disabled={csvParsing}
                />
                <Button
                  onClick={handleUrlFetch}
                  disabled={csvParsing || !urlInput}
                  className="gap-2 bg-primary hover:bg-primary/90"
                >
                  {csvParsing && urlInput ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Fetching...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-4 w-4" /> Fetch URL
                    </>
                  )}
                </Button>
              </div>

              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-border"></div>
                <span className="flex-shrink-0 mx-4 text-muted-foreground text-xs uppercase tracking-wide">
                  OR
                </span>
                <div className="flex-grow border-t border-border"></div>
              </div>

              {/* File Upload */}
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center space-y-3">
                <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Drop SWaT, HAI, NSL-KDD, or CICIDS CSV file here
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Supports standard CSV formats with header rows
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCSVUpload}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={csvParsing}
                  className="gap-2"
                >
                  {csvParsing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Parsing
                      CSV...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" /> Select CSV File
                    </>
                  )}
                </Button>
                {csvFile && !csvParsing && (
                  <p className="text-xs text-muted-foreground">
                    Selected: {csvFile.name} (
                    {(csvFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>

              {/* Parse Results */}
              {csvParseResult && (
                <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                    <CheckCircle2 className="h-4 w-4" />
                    CSV Parsed Successfully — Real Dataset Ready
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Rows Parsed</p>
                      <p className="font-bold text-foreground">
                        {csvParseResult.rowCount?.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Normal</p>
                      <p className="font-bold text-emerald-400">
                        {csvParseResult.normalCount?.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Attack</p>
                      <p className="font-bold text-red-400">
                        {csvParseResult.attackCount?.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Features Detected</p>
                      <p className="font-bold text-purple-400">
                        {csvParseResult.detectedFeatures?.length}
                      </p>
                    </div>
                  </div>
                  {csvParseResult.detectedDataset && (
                    <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Detected: {csvParseResult.detectedDataset}
                    </Badge>
                  )}
                  {csvParseResult.warnings?.length > 0 && (
                    <div className="space-y-1">
                      {csvParseResult.warnings.map((w: string, i: number) => (
                        <p
                          key={i}
                          className="text-xs text-amber-400 flex items-center gap-1"
                        >
                          <AlertCircle className="h-3 w-3" /> {w}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
