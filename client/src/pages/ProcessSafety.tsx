import React, { useState } from "react";
import { Shield, AlertTriangle, Activity, Database, GitBranch, ArrowRight, CheckCircle2, XCircle, Zap, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const MOCK_HAZOP_DATA = [
  { id: "NODE-05", process: "Reactor R-101", deviation: "High Temperature", cyberTrigger: "Setpoint Tampering on TC-101", consequence: "Runaway Reaction", safeguard: "SIS-101 (Safety Instrumented System)", status: "Active Risk", severity: "Critical" },
  { id: "NODE-12", process: "Cooling Water System", deviation: "Low Flow", cyberTrigger: "Pump P-202 Shutdown", consequence: "Overheating", safeguard: "Backup Pump P-203", status: "Mitigated", severity: "High" },
  { id: "NODE-18", process: "Gas Separation", deviation: "High Pressure", cyberTrigger: "Valve V-304 Force-Closed", consequence: "Vessel Rupture", safeguard: "Pressure Relief Valve PSV-305", status: "Monitoring", severity: "Medium" }
];

const riskData = Array.from({ length: 24 }).map((_, i) => ({
  time: `${i}:00`,
  cyberRisk: Math.floor(Math.random() * 30) + 10,
  safetyRisk: Math.floor(Math.random() * 20) + 5,
  combined: Math.floor(Math.random() * 40) + 15
}));

export default function ProcessSafety() {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">Process-Aware Security</h1>
          <p className="text-muted-foreground mt-1">First-in-class integration of HAZOP/LOPA safety engineering with live ICS cybersecurity telemetry.</p>
        </div>
        <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-4 py-1.5 text-xs font-mono tracking-widest uppercase">
          <Database className="w-3 h-3 mr-2 inline" /> IEC 61511 Compliant
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-card/50 backdrop-blur border-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              HAZOP Node Coverage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className="text-4xl font-bold font-mono">87%</div>
              <span className="text-xs text-emerald-400">+12% this month</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">124 of 142 Safety Nodes actively monitored for cyber-deviations.</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 backdrop-blur border-rose-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              Active SIF Risks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-rose-400">2</div>
            <p className="text-xs text-muted-foreground mt-2">Cyber-anomalies currently mapped to Safety Instrumented Functions (SIF).</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Zap className="w-4 h-4 text-indigo-400" />
              Safeguard Integrity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-indigo-400">99.4%</div>
            <p className="text-xs text-muted-foreground mt-2">Safety barriers confirmed operational and isolated from IT/OT malware vectors.</p>
          </CardContent>
        </Card>
      </div>

      {/* Risk Chart */}
      <Card className="bg-card/50 backdrop-blur border-primary/20">
        <CardHeader>
          <CardTitle>Cyber-Physical Risk Correlation</CardTitle>
          <CardDescription>Real-time fusion of network anomaly scores with HAZOP process criticality.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={riskData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCombined" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorCyber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="combined" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorCombined)" name="Combined Safety-Cyber Risk" />
                <Area type="monotone" dataKey="cyberRisk" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorCyber)" name="Network Cyber Risk" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* HAZOP Map */}
      <Card className="bg-card/50 backdrop-blur border-primary/20">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>HAZOP-to-Cyber Correlation Matrix</CardTitle>
              <CardDescription>Live cyber alerts contextualized against physical safety consequences.</CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search nodes or deviations..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9 bg-black/20 border-white/10" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-white/10 bg-black/20 overflow-hidden">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow>
                  <TableHead>HAZOP Node</TableHead>
                  <TableHead>Process & Deviation</TableHead>
                  <TableHead>Cyber Trigger (Live)</TableHead>
                  <TableHead>Safety Consequence</TableHead>
                  <TableHead>Active Safeguard</TableHead>
                  <TableHead>Priority</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MOCK_HAZOP_DATA.map((node) => (
                  <TableRow key={node.id} className="border-white/5">
                    <TableCell className="font-mono text-xs">{node.id}</TableCell>
                    <TableCell>
                      <div className="font-medium">{node.process}</div>
                      <div className="text-xs text-muted-foreground">{node.deviation}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30">{node.cyberTrigger}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ArrowRight className="w-3 h-3 text-muted-foreground" />
                        <span className="text-rose-400 text-sm font-medium">{node.consequence}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded w-fit">
                        <Shield className="w-3 h-3" /> {node.safeguard}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={node.severity === "Critical" ? "bg-rose-500 text-white" : node.severity === "High" ? "bg-amber-500 text-white" : "bg-slate-500 text-white"}>
                        {node.severity}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
