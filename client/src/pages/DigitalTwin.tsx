import React, { useState } from "react";
import { 
  Copy, 
  Play, 
  CheckCircle, 
  AlertOctagon, 
  Terminal, 
  Server, 
  Shield, 
  BrainCircuit, 
  Activity, 
  Flame, 
  Zap, 
  EyeOff, 
  ShieldAlert, 
  RefreshCw,
  Info
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

interface AptProfile {
  id: "stuxnet" | "industroyer" | "triton";
  name: string;
  codename: string;
  target: string;
  severity: "Critical" | "High";
  description: string;
  vector: string;
  logs: string[];
  result: {
    impact: string;
    details: string;
    financial: string;
    mitigation: string;
  };
}

const APT_PROFILES: AptProfile[] = [
  {
    id: "stuxnet",
    name: "Stuxnet-like Sabotage",
    codename: "APT-ICS-01 (Olympic Games)",
    target: "PLC Frequency Converters & Rotors",
    severity: "Critical",
    description: "Simulates centrifuge/turbine rotor speed manipulation while spoofing HMI telemetry to hide abnormal frequencies from operators.",
    vector: "Compromised engineering station USB vector → Modbus register write override",
    logs: [
      "[twin-red] Initializing Olympic Games attack payload...",
      "[twin-red] Scanning local subnets for Siemens and Vacon frequency controllers...",
      "[twin-red] Identified target PLC-REACTOR-01 at 192.168.1.10 (port 502/TCP open)",
      "[twin-red] Establishing silent proxy tunnel to intercept HMI telemetry...",
      "[twin-red] Sending Modbus FC16 write packets to registers 40010-40015 (frequency control)...",
      "[twin-red] Spoofing engineering values: displaying constant 1,064 Hz speed to operator screen...",
      "[twin-red] Accelerating physical centrifuge frequency from 1,064 Hz to 1,410 Hz...",
      "[twin-red] Centrifuge speed exceeded mechanical tolerance thresholds.",
      "[twin-red] Structural micro-cracking simulated on rotor assembly.",
      "[twin-red] Payload execution complete. Sabotage successful."
    ],
    result: {
      impact: "Centrifuge rotor damage and physical equipment failure.",
      details: "Centrifuge motor frequency pushed past design limits. Operators would not receive warnings due to active telemetry replay spoofing.",
      financial: "€450,000 / destruction of physical assets",
      mitigation: "Deploy dynamic baseline anomaly tracking (Astraea DPI) to flag rapid, non-operator register writes."
    }
  },
  {
    id: "industroyer",
    name: "Industroyer (Grid Blackout)",
    codename: "APT-ICS-02 (CrashOverride)",
    target: "IEC 104 & DNP3 Substation Breakers",
    severity: "Critical",
    description: "Simulates grid disruption by mapping out circuit breakers and issuing raw commands to force disconnect substations.",
    vector: "Infected OPC UA client → Direct protocol command injection",
    logs: [
      "[twin-red] Initiating CrashOverride playbook...",
      "[twin-red] Scanning local network for IEC 60870-5-104 and DNP3 protocols...",
      "[twin-red] Found Substation Breaker RTU-GRID-02 at 192.168.1.55 (port 2404/TCP open)",
      "[twin-red] Mapping Information Object Addresses (IOA) for control commands...",
      "[twin-red] Injecting raw single-command packet to IOA 1024 (Breaker Open)...",
      "[twin-red] Intercepting return status messages to block warning indicators...",
      "[twin-red] Circuit breaker opened successfully (grid blackout status simulated).",
      "[twin-red] Substation isolated. Cascade failure simulated on transformer segment B.",
      "[twin-red] Attack execution complete."
    ],
    result: {
      impact: "Power grid blackout and electrical equipment isolation.",
      details: "DNP3/IEC-104 breaker controls hijacked. Segment B distribution line shut down. Automatic safety trips triggered.",
      financial: "€1,200,000 / local power distribution grid blackout",
      mitigation: "Activate Zero-Trust protocol verification in firewall policy, blocking direct commands from unauthorized IP ranges."
    }
  },
  {
    id: "triton",
    name: "Triton (SIS Disruption)",
    codename: "APT-ICS-03 (TRISIS)",
    target: "Safety Instrumented Systems (SIS)",
    severity: "Critical",
    description: "Targets safety controllers (Triconex) to disable standard safety shutoffs, creating conditions for unsafe physical operation.",
    vector: "Privilege escalation on engineering workstation → Firmware patch payload",
    logs: [
      "[twin-red] Initiating Triton payload injection...",
      "[twin-red] Searching for safety controller units (TriStation protocol UDP 1502)...",
      "[twin-red] Detected Triconex Safety Controller at 192.168.1.99",
      "[twin-red] Hijacking session token from running TriStation engineering process...",
      "[twin-red] Injecting malformed firmware payload into key controller memory zones...",
      "[twin-red] Disabling auto-trip logic for pressure relief valve PRV-44...",
      "[twin-red] Forcing safety controller into RUN state with custom code override...",
      "[twin-red] Emergency shutdown capability fully deactivated.",
      "[twin-red] Simulation shows reactor pressure rising past warning limits with zero automatic safety trip.",
      "[twin-red] Attack execution complete."
    ],
    result: {
      impact: "Automatic emergency shutdown logic fully disabled.",
      details: "Centralele de siguranță (SIS) sunt complet inactive. Presiunea reactorului depășește limitele critice fără a declanșa oprirea de urgență.",
      financial: "€3,000,000 / catastrophic plant damage risk",
      mitigation: "Isolate Safety networks (SIS) from control networks (Purdue Level 2). Deny write commands using strict firewall rules."
    }
  }
];

export default function DigitalTwin() {
  // Remediation Simulation State
  const [remediationRunning, setRemediationRunning] = useState(false);
  const [remediationProgress, setRemediationProgress] = useState(0);

  // Attack Simulation State
  const [selectedAptId, setSelectedAptId] = useState<"stuxnet" | "industroyer" | "triton">("stuxnet");
  const [attackRunning, setAttackRunning] = useState(false);
  const [attackProgress, setAttackProgress] = useState(0);
  const [currentLogs, setCurrentLogs] = useState<string[]>([]);
  const [attackFinished, setAttackFinished] = useState(false);

  const selectedApt = APT_PROFILES.find(p => p.id === selectedAptId) || APT_PROFILES[0];

  const runRemediationSim = () => {
    setRemediationRunning(true);
    setRemediationProgress(0);
    const interval = setInterval(() => {
      setRemediationProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setRemediationRunning(false), 800);
          return 100;
        }
        return prev + 5;
      });
    }, 120);
  };

  const runAttackSim = () => {
    if (attackRunning) return;
    
    setAttackRunning(true);
    setAttackFinished(false);
    setAttackProgress(0);
    setCurrentLogs([]);

    const totalSteps = selectedApt.logs.length;
    let step = 0;

    const interval = setInterval(() => {
      if (step < totalSteps) {
        setCurrentLogs(prev => [...prev, selectedApt.logs[step]]);
        setAttackProgress(Math.min(Math.round(((step + 1) / totalSteps) * 100), 100));
        step++;
      } else {
        clearInterval(interval);
        setAttackRunning(false);
        setAttackFinished(true);
        toast.error(`Attack simulation completed: ${selectedApt.name}`);
      }
    }, 450);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">Digital Twin Security</h1>
          <p className="text-muted-foreground mt-1">Run "What-If" simulations on a virtual replica of the OT network before applying actions in production.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/50 backdrop-blur border-cyan-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Copy className="w-4 h-4 text-cyan-400" />
              Twin Fidelity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-cyan-400">99.8%</div>
            <p className="text-xs text-muted-foreground mt-2">Network topology and configurations mirrored from production.</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 backdrop-blur border-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-emerald-400" />
              Simulations Run
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-emerald-400">1,204</div>
            <p className="text-xs text-muted-foreground mt-2">Response playbooks tested against the digital twin.</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-rose-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              "Friendly Fire" Prevented
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-rose-400">42</div>
            <p className="text-xs text-muted-foreground mt-2">Harmful remediation actions blocked by twin validation.</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-900/60 border-white/5">
        <CardHeader>
          <CardTitle>What-If Scenario Sandbox</CardTitle>
          <CardDescription>Test remediation playbooks or simulate attack patterns in isolation.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="remediation">
            <TabsList className="mb-4 bg-black/40 border border-white/5">
              <TabsTrigger value="remediation">Test Remediation Playbook</TabsTrigger>
              <TabsTrigger value="attack">Simulate Attack (Red Team)</TabsTrigger>
            </TabsList>
            
            {/* Playbook Tab */}
            <TabsContent value="remediation" className="space-y-4">
              <div className="p-4 rounded-lg bg-black/40 border border-white/5 font-mono text-sm text-slate-300">
                <div className="text-muted-foreground mb-2">{'// Proposed Action'}</div>
                <div><span className="text-indigo-400">ACTION</span>: ISOLATE</div>
                <div><span className="text-indigo-400">TARGET</span>: PLC-REACTOR-01</div>
                <div><span className="text-indigo-400">REASON</span>: Suspected Compromise (CVE-2020-15782)</div>
              </div>
              
              <div className="flex gap-4 items-center">
                <Button onClick={runRemediationSim} disabled={remediationRunning} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
                  <Play className="w-4 h-4" /> Run Playbook Simulation
                </Button>
                {remediationRunning && <span className="text-sm text-muted-foreground animate-pulse flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin text-emerald-400" /> Running full-scale behavioral model...
                </span>}
              </div>

              {remediationProgress > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Simulation Progress</span>
                    <span>{remediationProgress}%</span>
                  </div>
                  <Progress value={remediationProgress} className="h-2" />
                </div>
              )}

              {remediationProgress === 100 && !remediationRunning && (
                <div className="mt-4 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 animate-in fade-in">
                  <h4 className="flex items-center gap-2 text-rose-400 font-bold mb-2">
                    <AlertOctagon className="w-5 h-5 animate-bounce" />
                    SIMULATION FAILED: High Risk of \"Friendly Fire\"
                  </h4>
                  <p className="text-sm text-slate-300 mb-3">
                    Isolating <strong>PLC-REACTOR-01</strong> will cause 3 HMIs to go offline, force 2 cooling pumps to stop, and drop the reactor into manual fallback mode. 
                    <br /><span className="text-rose-400 font-semibold">Estimated Financial Impact: €200,000 / 4h downtime.</span>
                  </p>
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider block mb-1">Recommended Alternative</span>
                    <span className="text-sm text-slate-300">Apply virtual patch blocking Modbus Function 90 instead of full isolation.</span>
                  </div>
                </div>
              )}
            </TabsContent>
            
            {/* Attack Tab */}
            <TabsContent value="attack" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* APT Selector Side */}
                <div className="space-y-3">
                  <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">Select APT Profile</p>
                  
                  {APT_PROFILES.map(profile => (
                    <button
                      key={profile.id}
                      onClick={() => {
                        if (!attackRunning) {
                          setSelectedAptId(profile.id);
                          setAttackFinished(false);
                          setCurrentLogs([]);
                          setAttackProgress(0);
                        }
                      }}
                      disabled={attackRunning}
                      className={`w-full p-4 rounded-xl border text-left transition-all duration-200 ${
                        selectedAptId === profile.id
                          ? "border-rose-500/40 bg-rose-500/5 shadow-md scale-[1.01]"
                          : "border-border/40 bg-card/45 hover:border-border/80"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-bold text-foreground">{profile.name}</span>
                        <Badge variant="outline" className="text-[9px] uppercase tracking-wider font-mono border-rose-500/30 text-rose-400 bg-rose-500/10">
                          {profile.severity}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{profile.description}</p>
                      <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>Target: {profile.target}</span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Simulation Screen Side */}
                <div className="lg:col-span-2 space-y-4 flex flex-col">
                  
                  {/* Info Box */}
                  <div className="p-4 rounded-xl border border-white/5 bg-slate-950/20 text-xs text-muted-foreground flex gap-3">
                    <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-foreground mb-0.5">Sandboxed Twin Execution</p>
                      <p>Running this simulation will clone the active devices on the Twin Node network and execute behavioral attack models locally in isolation. There is zero risk of impacting the production environment.</p>
                      <p className="mt-2 font-mono text-[10px] text-rose-400">Vector: {selectedApt.vector}</p>
                    </div>
                  </div>

                  {/* Run Button */}
                  <div className="flex items-center gap-4">
                    <Button
                      onClick={runAttackSim}
                      disabled={attackRunning}
                      className="gap-2 bg-rose-600 hover:bg-rose-700 text-white border-rose-500/30 shrink-0"
                    >
                      <Flame className="w-4 h-4" /> Simulate {selectedApt.name}
                    </Button>
                    
                    {attackRunning && (
                      <span className="text-xs text-muted-foreground animate-pulse flex items-center gap-2">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-rose-500" />
                        Executing red-team model algorithms against simulated RTUs/PLCs...
                      </span>
                    )}
                  </div>

                  {/* Progress bar */}
                  {(attackProgress > 0 || attackRunning) && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                        <span>Simulation Progress</span>
                        <span>{attackProgress}%</span>
                      </div>
                      <Progress value={attackProgress} className="h-1.5 bg-rose-950/20 [&>div]:bg-rose-500" />
                    </div>
                  )}

                  {/* Live Simulation Terminal Console */}
                  <Card className="bg-black border-white/5 font-mono text-xs text-green-400 flex-1 flex flex-col min-h-[220px]">
                    <CardHeader className="py-2 px-3 border-b border-white/5 shrink-0 flex flex-row items-center justify-between">
                      <span className="text-[10px] text-muted-foreground font-bold tracking-wider uppercase">RED-TEAM SIMULATOR CONSOLE</span>
                      <Badge variant="outline" className="text-[8px] bg-red-950/20 text-rose-400 border-rose-950/40">SIMULATION</Badge>
                    </CardHeader>
                    <CardContent className="p-3 overflow-y-auto flex-1 space-y-1.5 font-mono max-h-[240px] text-[11px] leading-relaxed">
                      {currentLogs.length === 0 ? (
                        <div className="text-slate-600 italic">No simulation active. Click button to begin.</div>
                      ) : (
                        currentLogs.map((log, idx) => (
                          <div key={idx} className={log.includes("complete") || log.includes("successful") ? "text-rose-400 font-bold" : "text-green-500"}>
                            {log}
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>

                  {/* Simulation Result */}
                  {attackFinished && (
                    <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 animate-in fade-in space-y-3">
                      <h4 className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                        <ShieldAlert className="w-5 h-5" />
                        ATTACK SIMULATION SUMMARY: Compromise Achieved
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
                        <div>
                          <p className="font-semibold text-foreground mb-0.5">Simulated Physical Impact</p>
                          <p className="text-slate-400">{selectedApt.result.impact}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground mb-0.5">Security Failure Details</p>
                          <p className="text-slate-400">{selectedApt.result.details}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground mb-0.5">Est. Incident Impact</p>
                          <p className="text-rose-400 font-bold font-mono">{selectedApt.result.financial}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground mb-0.5">Mitigation Action Required</p>
                          <p className="text-emerald-400">{selectedApt.result.mitigation}</p>
                        </div>
                      </div>
                    </div>
                  )}

                </div>

              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
