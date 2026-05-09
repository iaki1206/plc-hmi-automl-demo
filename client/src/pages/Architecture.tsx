import React from "react";
import { Server, Cpu, Database, Network, Shield, Workflow, Lock, Code, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Architecture() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">Platform Architecture</h1>
          <p className="text-muted-foreground mt-1">Technical specifications, AutoML pipelines, and deployment options.</p>
        </div>
      </div>

      <Tabs defaultValue="automl">
        <TabsList className="mb-4">
          <TabsTrigger value="automl">AutoML Pipeline Details</TabsTrigger>
          <TabsTrigger value="deployment">Deployment & Integrations</TabsTrigger>
          <TabsTrigger value="core">Core Architecture</TabsTrigger>
        </TabsList>

        <TabsContent value="automl" className="space-y-6">
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                Adaptive ICS Engine (AutoML)
              </CardTitle>
              <CardDescription>Unpacking the "Black Box" of our Machine Learning models.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-slate-300 text-sm">
                Our "AutoML" claim is not a buzzword. It is a multi-stage deterministic pipeline combining supervised and unsupervised learning specifically trained on the <strong>HAI 21.03</strong> dataset and live ICS traffic.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-emerald-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Feature Extraction (XGBoost)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Raw PCAP data is decomposed using Zeek/eBPF. We extract 48 physical features (setpoints, holding registers, cycle times). <strong>XGBoost</strong> is used strictly for feature importance weighting, discarding irrelevant IT noise.
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-blue-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Unsupervised Baseline (Isolation Forest)
                  </h4>
                  <p className="text-xs text-slate-400">
                    A distributed <strong>Isolation Forest</strong> algorithm runs per-PLC. It requires 24 hours of "safe" traffic to build a deterministic baseline. Any operation outside this envelope generates an Anomaly Score (0-100).
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-purple-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Sequential Deep Learning (LSTM)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Industrial processes are time-series based. We use <strong>Long Short-Term Memory (LSTM)</strong> Autoencoders to predict the next expected sensor value. If the actual value deviates by &gt;3σ, an alert is triggered.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-rose-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> HAZOP/LOPA Correlation
                  </h4>
                  <p className="text-xs text-slate-400">
                    The final step. ML anomalies are cross-referenced with static engineering safety limits (SIF). A 99% anomaly score is ignored if it cannot physically harm the process, eliminating alert fatigue.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="deployment" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="w-5 h-5 text-indigo-400" />
                  Deployment Models
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-4 text-sm text-slate-300">
                  <li className="flex gap-3">
                    <Badge className="bg-indigo-500/10 text-indigo-400 mt-0.5">On-Premise (Air-Gapped)</Badge>
                    <div>100% disconnected deployment using Docker Swarm or K8s. All ML models run locally. No data leaves the facility.</div>
                  </li>
                  <li className="flex gap-3">
                    <Badge variant="outline" className="text-slate-400 mt-0.5">Cloud-Native (Hybrid)</Badge>
                    <div>Deployed in AWS/Azure. Edge agents compress and send telemetry via secure TLS 1.3 tunnels to the cloud dashboard.</div>
                  </li>
                  <li className="flex gap-3">
                    <Badge variant="outline" className="text-emerald-400 mt-0.5">Hardware Appliance</Badge>
                    <div>1U Rackmount Server with integrated FPGA/ASIC for high-speed DPI decoding on 10/40G fiber links.</div>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Workflow className="w-5 h-5 text-cyan-400" />
                  Ecosystem Integrations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">SIEM & SOAR</span>
                    <span className="text-xs text-muted-foreground">Splunk, IBM QRadar, Palo Alto XSOAR</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">Firewalls (Zero Trust)</span>
                    <span className="text-xs text-muted-foreground">Fortinet, Palo Alto Networks, Cisco ISE</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">CMMS (Maintenance)</span>
                    <span className="text-xs text-muted-foreground">SAP PM, IBM Maximo, Fiix</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">Identity (IAM)</span>
                    <span className="text-xs text-muted-foreground">Active Directory, Okta, Ping</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="core" className="space-y-6">
          {/* Add a generic architecture diagram placeholder or text here */}
          <Card className="bg-slate-900/40 border-white/5">
            <CardContent className="py-12 flex flex-col items-center justify-center text-center">
              <Network className="w-16 h-16 text-slate-700 mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Microservices Architecture</h3>
              <p className="text-slate-400 max-w-lg">
                NeoFlame is built on a scalable Node.js/React stack utilizing tRPC for end-to-end type safety, backed by a Drizzle ORM layer connecting to PostgreSQL/MySQL. Traffic ingestion is handled by an isolated eBPF C++ collector.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
