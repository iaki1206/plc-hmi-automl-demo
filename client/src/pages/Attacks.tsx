import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  ShieldAlert,
  Zap,
  Lock,
  FileWarning,
  CheckCircle2,
  Database,
  BarChart3,
  Activity,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import AttackVisualization from "@/components/AttackVisualization";
import { useReports, Report } from "@/contexts/ReportContext";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const defaultScenarios = [
  {
    id: "modbus-write",
    title: "Unauthorized Modbus Write",
    description:
      "Attacker attempts to write to holding registers without proper authentication.",
    severity: "High",
    type: "Integrity",
    icon: Lock,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    borderColor: "border-destructive/20",
  },
  {
    id: "dos-flood",
    title: "PLC Denial of Service",
    description:
      "High-frequency packet flood targeting the PLC's communication port.",
    severity: "Critical",
    type: "Availability",
    icon: Zap,
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20",
  },
  {
    id: "mitm",
    title: "Man-in-the-Middle",
    description: "Interception and modification of HMI read responses.",
    severity: "High",
    type: "Confidentiality",
    icon: ShieldAlert,
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/20",
  },
  {
    id: "logic-bomb",
    title: "Ladder Logic Bomb",
    description:
      "Malicious code injection triggered by specific time or input conditions.",
    severity: "Critical",
    type: "Integrity",
    icon: FileWarning,
    color: "text-red-600",
    bgColor: "bg-red-600/10",
    borderColor: "border-red-600/20",
  },
];

const scenarioToIncidentType: Record<string, string> = {
  "modbus-write": "Unauthorized Access",
  "dos-flood": "DoS Attack",
  mitm: "MITM Attack",
  "logic-bomb": "Malicious Code",
};

export default function Attacks() {
  const [scenarios, setScenarios] = useState(defaultScenarios);
  const [activeAttack, setActiveAttack] = useState<string | null>(null);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const { addReport } = useReports();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();

  // Create new simulation state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newScenario, setNewScenario] = useState({
    title: "",
    description: "",
    severity: "High",
    type: "Integrity",
  });

  // Fetch real attack patterns from ingested data
  const { data: attackData } = trpc.ingestion.attackPatterns.useQuery(
    undefined,
    { staleTime: 30000 }
  );
  const patterns = attackData?.patterns ?? [];
  const baseline = attackData?.baseline ?? [];
  const topIps = attackData?.topAttackerIps ?? [];

  const createIncidentMutation = trpc.incidents.create.useMutation({
    onSuccess: () => utils.incidents.list.invalidate(),
  });

  const handleCreateScenario = () => {
    if (!newScenario.title || !newScenario.description) {
      toast.error("Please fill in the title and description.");
      return;
    }
    const id = "custom-" + Date.now();
    const colorOpts = [
      {
        color: "text-rose-500",
        bgColor: "bg-rose-500/10",
        borderColor: "border-rose-500/20",
      },
      {
        color: "text-amber-500",
        bgColor: "bg-amber-500/10",
        borderColor: "border-amber-500/20",
      },
      {
        color: "text-indigo-500",
        bgColor: "bg-indigo-500/10",
        borderColor: "border-indigo-500/20",
      },
    ];
    const c = colorOpts[Math.floor(Math.random() * colorOpts.length)];

    setScenarios(prev => [
      ...prev,
      {
        id,
        title: newScenario.title,
        description: newScenario.description,
        severity: newScenario.severity,
        type: newScenario.type,
        icon: Activity,
        ...c,
      },
    ]);

    setNewScenario({
      title: "",
      description: "",
      severity: "High",
      type: "Integrity",
    });
    setIsDialogOpen(false);
    toast.success("New attack simulation created.");
  };

  const startSimulation = (id: string) => {
    if (activeAttack) return;
    const scenario = scenarios.find(s => s.id === id);
    if (!scenario) return;

    setActiveAttack(id);
    setSimulationProgress(0);
    const startTime = new Date();

    // Use real pattern data for simulation logs
    const matchingPattern =
      patterns.find(
        p =>
          (id === "modbus-write" &&
            p.patternName.toLowerCase().includes("modbus")) ||
          (id === "dos-flood" &&
            (p.patternName.toLowerCase().includes("flood") ||
              p.patternName.toLowerCase().includes("dos"))) ||
          (id === "mitm" && p.patternName.toLowerCase().includes("entropy")) ||
          (id === "logic-bomb" &&
            p.patternName.toLowerCase().includes("injection"))
      ) ?? patterns[0];

    const matchingBaseline =
      baseline.find(b => b.protocol === matchingPattern?.protocol) ??
      baseline[0];

    setLogs([
      `[${startTime.toLocaleTimeString("en-GB")}] Initialising ${scenario.title} scenario...`,
    ]);
    const reportLogs: {
      timestamp: string;
      message: string;
      type: "info" | "warning" | "error" | "success";
    }[] = [
      {
        timestamp: startTime.toLocaleTimeString("en-GB"),
        message: `Initialising ${scenario.title} scenario...`,
        type: "info",
      },
    ];

    let progress = 0;
    const interval = setInterval(() => {
      progress += 5;
      setSimulationProgress(progress);
      const t = new Date().toLocaleTimeString("en-GB");

      if (progress === 10 && matchingPattern) {
        const msg = `[${t}] Loading pattern fingerprint: "${matchingPattern.patternName}" (${matchingPattern.count} samples from ${matchingPattern.datasetsCount} datasets)`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "info",
        });
      }
      if (progress === 20) {
        const msg = matchingPattern
          ? `[${t}] Injecting attack profile — avg score: ${matchingPattern.avgScore.toFixed(3)}, entropy: ${matchingPattern.avgEntropy.toFixed(2)}, frame: ${matchingPattern.avgFrameLength.toFixed(0)}B`
          : `[${t}] Injecting malicious packets...`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "warning",
        });
      }
      if (progress === 40 && matchingBaseline) {
        const msg = `[${t}] Baseline comparison — normal avg score: ${matchingBaseline.avgScore.toFixed(3)} vs attack: ${(matchingPattern?.avgScore ?? 0).toFixed(3)} (Δ ${(((matchingPattern?.avgScore ?? 0) - matchingBaseline.avgScore) * 100).toFixed(1)}%)`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "info",
        });
      }
      if (progress === 50) {
        const msg =
          topIps.length > 0
            ? `[${t}] Known attacker IPs from ingested data: ${topIps
                .slice(0, 3)
                .map(ip => `${ip.ip} (${ip.count}x)`)
                .join(", ")}`
            : `[${t}] Target PLC responding...`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "warning",
        });
      }
      if (progress === 70 && matchingPattern && matchingBaseline) {
        const entropyDiff = Math.abs(
          matchingPattern.avgEntropy - matchingBaseline.avgEntropy
        );
        const frameDiff = Math.abs(
          matchingPattern.avgFrameLength - matchingBaseline.avgFrameLength
        );
        const msg = `[${t}] Pattern deviation: entropy Δ${entropyDiff.toFixed(2)}, frame size Δ${frameDiff.toFixed(0)}B — anomaly threshold exceeded!`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "error",
        });
      }
      if (progress === 85) {
        const msg = `[${t}] AutoML engine matched pattern to ${patterns.length} known attack signatures from ${attackData?.datasets ?? 0} ingested datasets`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({
          timestamp: t,
          message: msg.slice(msg.indexOf("]") + 2),
          type: "error",
        });
      }

      if (progress >= 100) {
        clearInterval(interval);
        const completionMsg = `[${t}] Attack blocked. Forensic report generated with ${attackData?.totalAttacks ?? 0} reference patterns.`;
        setLogs(prev => [...prev, completionMsg]);
        reportLogs.push({
          timestamp: t,
          message: "Attack blocked. Report generated.",
          type: "success",
        });

        const cpuPeak = matchingPattern
          ? Math.round(matchingPattern.avgScore * 100)
          : 75;
        const pktCount = matchingPattern?.count ?? 1000;
        const latencyMs = matchingPattern
          ? Math.round(matchingPattern.avgEntropy * 8)
          : 30;

        const newReport: Report = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: new Date().toLocaleString("en-GB"),
          scenarioId: scenario.id,
          title: `Incident: ${scenario.title}`,
          description: scenario.description,
          severity: scenario.severity as any,
          type: scenario.type,
          status: "Blocked",
          logs: reportLogs,
          metrics: { cpuPeak, packetCount: pktCount, latency: latencyMs },
        };
        addReport(newReport);

        const incidentType = scenarioToIncidentType[scenario.id] ?? "Anomaly";
        createIncidentMutation
          .mutateAsync({
            title: `[Simulation] ${scenario.title}`,
            description: `Attack simulation based on ${matchingPattern ? `real pattern "${matchingPattern.patternName}" (${matchingPattern.count} samples)` : "synthetic scenario"}.\n\nScenario: ${scenario.title}\nType: ${scenario.type}\nPattern Match: ${matchingPattern ? `${matchingPattern.patternName} — avg score ${matchingPattern.avgScore.toFixed(3)}` : "N/A"}`,
            type: incidentType as any,
            severity: scenario.severity === "Critical" ? "Critical" : "High",
            sourceIp: topIps[0]?.ip ?? "10.10.0.99",
            targetIp: "192.168.1.10",
            detectionMethod: "Attack Simulation — AutoML Engine",
            affectedProtocol: matchingPattern?.protocol ?? "Modbus TCP",
            confidence: matchingPattern ? matchingPattern.avgScore : 0.85,
            cpuPeak,
            packetCount: pktCount,
            latencyMs,
            detectedAt: startTime,
          })
          .catch(() => {});

        toast.success("Forensic Report Generated", {
          description: `Report for ${scenario.title} is ready for review.`,
          action: {
            label: "View Report",
            onClick: () => setLocation("/reports"),
          },
        });
        setTimeout(() => setActiveAttack(null), 2000);
      }
    }, 200);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Attack Simulation
          </h1>
          <p className="text-muted-foreground mt-1">
            Simulate attacks using real patterns from ingested datasets.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          {attackData && (
            <>
              <Badge variant="outline" className="gap-1">
                <Database className="h-3 w-3" />
                {attackData.datasets} datasets
              </Badge>
              <Badge
                variant="outline"
                className="gap-1 text-destructive border-destructive/30"
              >
                <AlertTriangle className="h-3 w-3" />
                {attackData.totalAttacks.toLocaleString("en-GB")} attacks
              </Badge>
              <Badge variant="outline" className="gap-1">
                <Activity className="h-3 w-3" />
                {patterns.length} patterns
              </Badge>
            </>
          )}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 ml-4">
                <Plus className="h-4 w-4" /> Create New Simulation
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create Attack Simulation</DialogTitle>
                <DialogDescription>
                  Define a new custom attack scenario.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    value={newScenario.title}
                    onChange={e =>
                      setNewScenario(prev => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="E.g. S7Comm Stop Request"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    value={newScenario.description}
                    onChange={e =>
                      setNewScenario(prev => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Detailed behaviour of the attack..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Severity</Label>
                    <Select
                      value={newScenario.severity}
                      onValueChange={v =>
                        setNewScenario(prev => ({ ...prev, severity: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Low">Low</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={newScenario.type}
                      onValueChange={v =>
                        setNewScenario(prev => ({ ...prev, type: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Integrity">Integrity</SelectItem>
                        <SelectItem value="Availability">
                          Availability
                        </SelectItem>
                        <SelectItem value="Confidentiality">
                          Confidentiality
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleCreateScenario}>Save Simulation</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Real Attack Pattern Fingerprints from Ingested Data */}
      {patterns.length > 0 && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">
                Ingested Attack Patterns vs Baseline
              </CardTitle>
            </div>
            <CardDescription>
              Real patterns extracted from{" "}
              {attackData?.totalRecords.toLocaleString("en-GB")} ingested records
              across {attackData?.datasets} datasets
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 text-muted-foreground">
                    <th className="text-left py-2 px-3 font-medium">Pattern</th>
                    <th className="text-left py-2 px-3 font-medium">
                      Protocol
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Samples
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Avg Score
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Baseline Score
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Δ Deviation
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Entropy
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Frame (B)
                    </th>
                    <th className="text-right py-2 px-3 font-medium">
                      Src IPs
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {patterns.slice(0, 8).map((p, i) => {
                    const bl = baseline.find(b => b.protocol === p.protocol);
                    const deviation = bl ? (p.avgScore - bl.avgScore) * 100 : 0;
                    return (
                      <tr
                        key={i}
                        className="border-b border-border/20 hover:bg-muted/30 transition-colors"
                      >
                        <td
                          className="py-2.5 px-3 font-mono text-xs max-w-[200px] truncate"
                          title={p.patternName}
                        >
                          {p.patternName}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge variant="outline" className="text-[10px]">
                            {p.protocol}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {p.count.toLocaleString("en-GB")}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-destructive">
                          {p.avgScore.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-500">
                          {bl?.avgScore.toFixed(3) ?? "—"}
                        </td>
                        <td
                          className={cn(
                            "py-2.5 px-3 text-right font-mono font-bold",
                            deviation > 0
                              ? "text-destructive"
                              : "text-emerald-500"
                          )}
                        >
                          {deviation > 0 ? "+" : ""}
                          {deviation.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {p.avgEntropy.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {p.avgFrameLength.toFixed(0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {p.uniqueSrcIps}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {topIps.length > 0 && (
              <div className="mt-4 pt-3 border-t border-border/30 flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">
                  Top attacker IPs:
                </span>
                {topIps.map((ip, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="font-mono text-[10px] text-destructive border-destructive/30"
                  >
                    {ip.ip} ({ip.count}x, score {ip.avgScore.toFixed(2)})
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scenario Selection */}
        <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {scenarios.map(scenario => (
            <Card
              key={scenario.id}
              className={cn(
                "bg-card/50 backdrop-blur-sm transition-all duration-300 cursor-pointer hover:shadow-lg group relative overflow-hidden flex flex-col h-full",
                activeAttack === scenario.id
                  ? "border-primary ring-1 ring-primary"
                  : `border-primary/20 hover:${scenario.borderColor}`
              )}
              onClick={() => startSimulation(scenario.id)}
            >
              {activeAttack === scenario.id && (
                <div className="absolute inset-0 bg-primary/5 animate-pulse pointer-events-none" />
              )}
              <CardHeader className="pb-2 flex-1 flex flex-col items-center text-center">
                <div className="w-full flex justify-between items-start mb-4">
                  <div
                    className={cn(
                      "h-10 w-10 rounded-lg flex items-center justify-center border transition-colors",
                      scenario.bgColor,
                      scenario.borderColor
                    )}
                  >
                    <scenario.icon className={cn("h-5 w-5", scenario.color)} />
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-xs",
                      scenario.color,
                      scenario.borderColor
                    )}
                  >
                    {scenario.severity.toUpperCase()}
                  </Badge>
                </div>
                <CardTitle className="font-display text-lg mb-2">
                  {scenario.title}
                </CardTitle>
                <CardDescription className="line-clamp-3">
                  {scenario.description}
                </CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto pt-4">
                <Button
                  className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                  variant={
                    activeAttack === scenario.id ? "secondary" : "outline"
                  }
                  disabled={activeAttack !== null}
                >
                  {activeAttack === scenario.id
                    ? "Running..."
                    : "Launch Simulation"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Visualization & Console */}
        <div className="lg:col-span-3 space-y-6">
          <div className="h-[500px]">
            <AttackVisualization
              activeAttack={activeAttack}
              progress={simulationProgress}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Live Console */}
            <Card className="lg:col-span-2 bg-black/40 border-primary/20 h-full flex flex-col min-h-[300px]">
              <CardHeader className="pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="font-mono text-sm text-primary flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                    TERMINAL
                  </CardTitle>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    /bin/bash
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-4 font-mono text-xs space-y-2 overflow-y-auto">
                <div className="text-muted-foreground">
                  System ready.{" "}
                  {attackData
                    ? `${attackData.totalAttacks} attack patterns loaded from ${attackData.datasets} datasets.`
                    : "Waiting for input..."}
                </div>
                {logs.map((log, i) => (
                  <div
                    key={i}
                    className={cn(
                      "animate-in slide-in-from-left-2 duration-300",
                      log.includes("deviation") || log.includes("exceeded")
                        ? "text-red-400"
                        : log.includes("Baseline")
                          ? "text-cyan-400"
                          : log.includes("blocked") || log.includes("Report")
                            ? "text-yellow-400"
                            : "text-emerald-500"
                    )}
                  >
                    <span className="text-primary mr-2">{">"}</span>
                    {log}
                  </div>
                ))}
                {activeAttack && (
                  <div className="mt-4">
                    <div className="flex justify-between text-muted-foreground mb-1">
                      <span>Progress</span>
                      <span>{simulationProgress}%</span>
                    </div>
                    <Progress
                      value={simulationProgress}
                      className="h-1.5 bg-secondary"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Defence Status */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20 h-full flex flex-col justify-center">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Defence Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "h-12 w-12 rounded-full flex items-center justify-center border-2 transition-all duration-500",
                      activeAttack
                        ? "bg-destructive/10 border-destructive text-destructive"
                        : "bg-emerald-500/10 border-emerald-500 text-emerald-500"
                    )}
                  >
                    {activeAttack ? (
                      <AlertTriangle className="h-6 w-6 animate-pulse" />
                    ) : (
                      <CheckCircle2 className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold font-display text-lg">
                      {activeAttack ? "THREAT DETECTED" : "SYSTEM SECURE"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {activeAttack
                        ? "Comparing against ingested attack patterns..."
                        : `${patterns.length} attack signatures loaded`}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
