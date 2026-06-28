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
  Loader2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";

export default function DigitalTwin() {
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simProgress, setSimProgress] = useState(0);

  const simulateMutation = trpc.adversarial.simulateThreatProfile.useMutation({
    onSuccess: (data: any) => {
      toast.success(data.message, {
        description: `Adversarial dataset (ID: ${data.datasetId}) saved to library.`,
        action: {
          label: "View Dataset",
          onClick: () => window.location.href = "/dataset-importer",
        },
      });
    },
    onError: (error: any) => {
      toast.error("Simulation failed", {
        description: error.message,
      });
    }
  });

  const handleSimulateAttack = (profileId: "sandworm" | "xenotime" | "stuxnet" | "dragos") => {
    simulateMutation.mutate({ profileId });
  };

  const runSimulation = () => {
    setSimulationRunning(true);
    setSimProgress(0);
    const interval = setInterval(() => {
      setSimProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setSimulationRunning(false), 1000);
          return 100;
        }
        return prev + 5;
      });
    }, 150);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
            Digital Twin Security
          </h1>
          <p className="text-muted-foreground mt-1">
            Run "What-If" simulations on a virtual replica of the OT network
            before applying actions in production.
          </p>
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
            <div className="text-4xl font-bold font-mono text-cyan-400">
              99.8%
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Network topology and configurations mirrored from production.
            </p>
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
            <div className="text-4xl font-bold font-mono text-emerald-400">
              1,204
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Response playbooks tested against the digital twin.
            </p>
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
            <p className="text-xs text-muted-foreground mt-2">
              Harmful remediation actions blocked by twin validation.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-900/60 border-white/5">
        <CardHeader>
          <CardTitle>What-If Scenario Sandbox</CardTitle>
          <CardDescription>
            Test remediation playbooks or simulate attack patterns in isolation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="remediation">
            <TabsList className="mb-4">
              <TabsTrigger value="remediation">
                Test Remediation Playbook
              </TabsTrigger>
              <TabsTrigger value="attack">
                Simulate Attack (Red Team)
              </TabsTrigger>
            </TabsList>
            <TabsContent value="remediation" className="space-y-4">
              <div className="p-4 rounded-lg bg-black/40 border border-white/5 font-mono text-sm text-slate-300">
                <div className="text-muted-foreground mb-2">
                  {"// Proposed Action"}
                </div>
                <div>
                  <span className="text-indigo-400">ACTION</span>: ISOLATE
                </div>
                <div>
                  <span className="text-indigo-400">TARGET</span>:
                  PLC-REACTOR-01
                </div>
                <div>
                  <span className="text-indigo-400">REASON</span>: Suspected
                  Compromise (CVE-2020-15782)
                </div>
              </div>

              <div className="flex gap-4 items-center">
                <Button
                  onClick={runSimulation}
                  disabled={simulationRunning}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                >
                  <Play className="w-4 h-4" /> Run Simulation
                </Button>
                {simulationRunning && (
                  <span className="text-sm text-muted-foreground animate-pulse">
                    Running full-scale behavioural model...
                  </span>
                )}
              </div>

              {simProgress > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Simulation Progress</span>
                    <span>{simProgress}%</span>
                  </div>
                  <Progress value={simProgress} className="h-2" />
                </div>
              )}

              {simProgress === 100 && !simulationRunning && (
                <div className="mt-4 p-4 rounded-lg bg-rose-500/10 border border-rose-500/30">
                  <h4 className="flex items-center gap-2 text-rose-400 font-bold mb-2">
                    <AlertOctagon className="w-5 h-5" />
                    SIMULATION FAILED: High Risk of "Friendly Fire"
                  </h4>
                  <p className="text-sm text-slate-300 mb-3">
                    Isolating <strong>PLC-REACTOR-01</strong> will cause 3 HMIs
                    to go offline, force 2 cooling pumps to stop, and drop the
                    reactor into manual fallback mode.
                    <br />
                    <span className="text-rose-400 font-semibold">
                      Estimated Financial Impact: €200,000 / 4h downtime.
                    </span>
                  </p>
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider block mb-1">
                      Recommended Alternative
                    </span>
                    <span className="text-sm text-slate-300">
                      Apply virtual patch blocking Modbus Function 90 instead of
                      full isolation.
                    </span>
                  </div>
                </div>
              )}
            </TabsContent>
            <TabsContent value="attack">
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button 
                    variant="outline" 
                    className="justify-start h-auto p-4 gap-4 hover:border-rose-500/50 hover:bg-rose-500/5"
                    onClick={() => handleSimulateAttack("sandworm")}
                    disabled={simulateMutation.isPending}
                  >
                    <div className="p-2 rounded-full bg-rose-500/10">
                      {simulateMutation.isPending && simulateMutation.variables?.profileId === "sandworm" ? (
                        <Loader2 className="w-5 h-5 text-rose-400 animate-spin" />
                      ) : (
                        <Terminal className="w-5 h-5 text-rose-400" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-white mb-1">Sandworm (APT44)</div>
                      <div className="text-xs text-slate-400">Target: Modbus TCP (Port 502) • BlackEnergy3</div>
                    </div>
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    className="justify-start h-auto p-4 gap-4 hover:border-orange-500/50 hover:bg-orange-500/5"
                    onClick={() => handleSimulateAttack("xenotime")}
                    disabled={simulateMutation.isPending}
                  >
                    <div className="p-2 rounded-full bg-orange-500/10">
                      {simulateMutation.isPending && simulateMutation.variables?.profileId === "xenotime" ? (
                        <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
                      ) : (
                        <Activity className="w-5 h-5 text-orange-400" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-white mb-1">Xenotime (Triton)</div>
                      <div className="text-xs text-slate-400">Target: Triconex SIS Controllers • Logic alteration</div>
                    </div>
                  </Button>

                  <Button 
                    variant="outline" 
                    className="justify-start h-auto p-4 gap-4 hover:border-amber-500/50 hover:bg-amber-500/5"
                    onClick={() => handleSimulateAttack("stuxnet")}
                    disabled={simulateMutation.isPending}
                  >
                    <div className="p-2 rounded-full bg-amber-500/10">
                      {simulateMutation.isPending && simulateMutation.variables?.profileId === "stuxnet" ? (
                        <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
                      ) : (
                        <AlertOctagon className="w-5 h-5 text-amber-400" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-white mb-1">Stuxnet Profile</div>
                      <div className="text-xs text-slate-400">Target: S7 PLC Logic • Zero-day replication</div>
                    </div>
                  </Button>

                  <Button 
                    variant="outline" 
                    className="justify-start h-auto p-4 gap-4 hover:border-blue-500/50 hover:bg-blue-500/5"
                    onClick={() => handleSimulateAttack("dragos")}
                    disabled={simulateMutation.isPending}
                  >
                    <div className="p-2 rounded-full bg-blue-500/10">
                      {simulateMutation.isPending && simulateMutation.variables?.profileId === "dragos" ? (
                        <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                      ) : (
                        <Server className="w-5 h-5 text-blue-400" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-white mb-1">Dragos Electrum</div>
                      <div className="text-xs text-slate-400">Target: IEC 104 • CRASHOVERRIDE framework</div>
                    </div>
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
