import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, ShieldAlert, Zap, Lock, FileWarning, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import AttackVisualization from "@/components/AttackVisualization";
import { useReports, Report } from "@/contexts/ReportContext";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const scenarios = [
  {
    id: "modbus-write",
    title: "Unauthorized Modbus Write",
    description: "Attacker attempts to write to holding registers without proper authentication.",
    severity: "High",
    type: "Integrity",
    icon: Lock,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    borderColor: "border-destructive/20"
  },
  {
    id: "dos-flood",
    title: "PLC Denial of Service",
    description: "High-frequency packet flood targeting the PLC's communication port.",
    severity: "Critical",
    type: "Availability",
    icon: Zap,
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20"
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
    borderColor: "border-purple-500/20"
  },
  {
    id: "logic-bomb",
    title: "Ladder Logic Bomb",
    description: "Malicious code injection triggered by specific time or input conditions.",
    severity: "Critical",
    type: "Integrity",
    icon: FileWarning,
    color: "text-red-600",
    bgColor: "bg-red-600/10",
    borderColor: "border-red-600/20"
  }
];

// Maps simulation scenario to the incident type enum used in the DB
const scenarioToIncidentType: Record<string, string> = {
  "modbus-write": "Unauthorized Access",
  "dos-flood":    "DoS Attack",
  "mitm":         "MITM Attack",
  "logic-bomb":   "Malicious Code",
};

export default function Attacks() {
  const [activeAttack, setActiveAttack] = useState<string | null>(null);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const { addReport } = useReports();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();

  const createIncidentMutation = trpc.incidents.create.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
    },
  });

  const startSimulation = (id: string) => {
    if (activeAttack) return;
    
    const scenario = scenarios.find(s => s.id === id);
    if (!scenario) return;

    setActiveAttack(id);
    setSimulationProgress(0);
    const startTime = new Date();
    const initialLog = `[${startTime.toLocaleTimeString()}] Initializing ${scenario.title} scenario...`;
    setLogs([initialLog]);
    
    const reportLogs: { timestamp: string; message: string; type: 'info' | 'warning' | 'error' | 'success' }[] = [
      { timestamp: startTime.toLocaleTimeString(), message: `Initializing ${scenario.title} scenario...`, type: 'info' }
    ];

    let progress = 0;
    const interval = setInterval(() => {
      progress += 5;
      setSimulationProgress(progress);
      
      const currentTime = new Date().toLocaleTimeString();

      if (progress === 20) {
        const msg = `[${currentTime}] Injecting malicious packets...`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({ timestamp: currentTime, message: "Injecting malicious packets...", type: 'warning' });
      }
      if (progress === 50) {
        const msg = `[${currentTime}] Target PLC responding...`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({ timestamp: currentTime, message: "Target PLC responding...", type: 'warning' });
      }
      if (progress === 75) {
        const msg = `[${currentTime}] Anomaly detected by AutoML engine!`;
        setLogs(prev => [...prev, msg]);
        reportLogs.push({ timestamp: currentTime, message: "Anomaly detected by AutoML engine!", type: 'error' });
      }
      
      if (progress >= 100) {
        clearInterval(interval);
        const completionMsg = `[${currentTime}] Attack blocked. Report generated.`;
        setLogs(prev => [...prev, completionMsg]);
        reportLogs.push({ timestamp: currentTime, message: "Attack blocked. Report generated.", type: 'success' });
        
        // Generate Dynamic Report (in-memory, for the Reports context)
        const cpuPeak   = Math.floor(Math.random() * 40) + 60;
        const pktCount  = Math.floor(Math.random() * 5000) + 1000;
        const latencyMs = Math.floor(Math.random() * 50) + 20;

        const newReport: Report = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: new Date().toLocaleString(),
          scenarioId: scenario.id,
          title: `Incident: ${scenario.title}`,
          description: scenario.description,
          severity: scenario.severity as any,
          type: scenario.type,
          status: 'Blocked',
          logs: reportLogs,
          metrics: { cpuPeak, packetCount: pktCount, latency: latencyMs },
        };
        
        addReport(newReport);

        // Persist a real incident to the database so it appears on the Incidents/Reports pages
        const incidentType = scenarioToIncidentType[scenario.id] ?? "Anomaly";
        createIncidentMutation.mutateAsync({
          title: `[Simulation] ${scenario.title}`,
          description: `Attack simulation completed by NeoFlame Simulation Engine.\n\nScenario: ${scenario.title}\nType: ${scenario.type}\n\nResearch Note: This incident was created automatically by the Attack Simulation module at ${new Date().toLocaleString()}. AutoML engine detected the pattern and blocked the attack.`,
          type: incidentType as any,
          severity: scenario.severity === "Critical" ? "Critical" : scenario.severity === "High" ? "High" : "Medium",
          sourceIp: "10.10.0.99",
          targetIp: "192.168.1.10",
          detectionMethod: "Attack Simulation — AutoML Engine",
          affectedProtocol: scenario.id === "dos-flood" ? "Modbus TCP" : scenario.id === "mitm" ? "DNP3" : "Modbus TCP",
          confidence: 1.0,
          cpuPeak,
          packetCount: pktCount,
          latencyMs,
          detectedAt: startTime,
        }).catch(() => { /* silently ignore — report is already in context */ });

        toast.success("Forensic Report Generated", {
          description: `Report for ${scenario.title} is ready for review.`,
          action: {
            label: "View Report",
            onClick: () => setLocation("/reports")
          }
        });

        setTimeout(() => setActiveAttack(null), 2000);
      }
    }, 200);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Attack Simulation</h1>
        <p className="text-muted-foreground mt-1">Test system resilience against common ICS/OT attack vectors.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scenario Selection */}
        <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {scenarios.map((scenario) => (
            <Card 
              key={scenario.id}
              className={cn(
                "bg-card/50 backdrop-blur-sm transition-all duration-300 cursor-pointer hover:shadow-lg group relative overflow-hidden flex flex-col h-full",
                activeAttack === scenario.id ? "border-primary ring-1 ring-primary" : `border-primary/20 hover:${scenario.borderColor}`
              )}
              onClick={() => startSimulation(scenario.id)}
            >
              {activeAttack === scenario.id && (
                <div className="absolute inset-0 bg-primary/5 animate-pulse pointer-events-none" />
              )}
              <CardHeader className="pb-2 flex-1 flex flex-col items-center text-center">
                <div className="w-full flex justify-between items-start mb-4">
                  <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center border transition-colors", scenario.bgColor, scenario.borderColor)}>
                    <scenario.icon className={cn("h-5 w-5", scenario.color)} />
                  </div>
                  <Badge variant="outline" className={cn("font-mono text-xs", scenario.color, scenario.borderColor)}>
                    {scenario.severity.toUpperCase()}
                  </Badge>
                </div>
                <CardTitle className="font-display text-lg mb-2">{scenario.title}</CardTitle>
                <CardDescription className="line-clamp-3">{scenario.description}</CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto pt-4">
                <Button 
                  className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors" 
                  variant={activeAttack === scenario.id ? "secondary" : "outline"}
                  disabled={activeAttack !== null}
                >
                  {activeAttack === scenario.id ? "Running..." : "Launch Simulation"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Visualization & Console */}
        <div className="lg:col-span-3 space-y-6">
          {/* Physics Visualization */}
          <div className="h-[500px]">
            <AttackVisualization activeAttack={activeAttack} progress={simulationProgress} />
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
                  <Badge variant="outline" className="font-mono text-[10px]">/bin/bash</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-4 font-mono text-xs space-y-2 overflow-y-auto">
                <div className="text-muted-foreground">System ready. Waiting for input...</div>
                {logs.map((log, i) => (
                  <div key={i} className="text-emerald-500 animate-in slide-in-from-left-2 duration-300">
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
                    <Progress value={simulationProgress} className="h-1.5 bg-secondary" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Defense Status */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20 h-full flex flex-col justify-center">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Defense Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "h-12 w-12 rounded-full flex items-center justify-center border-2 transition-all duration-500",
                    activeAttack ? "bg-destructive/10 border-destructive text-destructive" : "bg-emerald-500/10 border-emerald-500 text-emerald-500"
                  )}>
                    {activeAttack ? <AlertTriangle className="h-6 w-6 animate-pulse" /> : <CheckCircle2 className="h-6 w-6" />}
                  </div>
                  <div>
                    <h3 className="font-bold font-display text-lg">
                      {activeAttack ? "THREAT DETECTED" : "SYSTEM SECURE"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {activeAttack ? "AutoML engine analyzing patterns..." : "Monitoring active channels"}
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
