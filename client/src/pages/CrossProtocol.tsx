import React, { useState } from "react";
import {
  Network,
  Activity,
  GitCommit,
  AlertTriangle,
  ShieldAlert,
  Key,
  Search,
  ChevronRight,
  Clock,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

const MOCK_ATTACKS = [
  {
    id: "CP-001",
    name: "PIPEDREAM Variant",
    confidence: "98%",
    impact: "Critical",
    timeline: [
      {
        protocol: "Modbus TCP",
        action: "Reconnaissance (Read Device Info)",
        time: "10:14:22",
        type: "recon",
      },
      {
        protocol: "OPC-UA",
        action: "Lateral Movement (Tag Enumeration)",
        time: "10:16:05",
        type: "lateral",
      },
      {
        protocol: "DNP3",
        action: "Setpoint Tampering (Write Command)",
        time: "10:21:44",
        type: "impact",
      },
    ],
  },
  {
    id: "CP-002",
    name: "VOLTZYTE APT Campaign",
    confidence: "92%",
    impact: "High",
    timeline: [
      {
        protocol: "DNS",
        action: "C2 Beaconing (DGA query)",
        time: "08:05:10",
        type: "c2",
      },
      {
        protocol: "SMB",
        action: "Network Share Enumeration",
        time: "08:12:33",
        type: "lateral",
      },
      {
        protocol: "S7comm",
        action: "Logic Download (Manipulation)",
        time: "08:45:00",
        type: "impact",
      },
    ],
  },
];

export default function CrossProtocol() {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
            Cross-Protocol Correlation
          </h1>
          <p className="text-muted-foreground mt-1">
            Detecting Advanced Persistent Threats (APT) that traverse multiple
            ICS protocols.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/50 backdrop-blur border-purple-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Network className="w-4 h-4 text-purple-400" />
              Multi-Protocol Anomalies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-purple-400">
              14
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Active correlations spanning ≥2 protocols.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-pink-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Key className="w-4 h-4 text-pink-400" />
              Protocol Bridges Monitored
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-pink-400">8</div>
            <p className="text-xs text-muted-foreground mt-2">
              Gateways translating IT/OT traffic actively monitored.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-rose-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Kill-Chains Identified
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-rose-400">2</div>
            <p className="text-xs text-muted-foreground mt-2">
              Correlated attack paths matching known APT profiles.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">
            Active Unified Attack Timelines
          </h2>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search campaigns..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {MOCK_ATTACKS.map(attack => (
          <Card key={attack.id} className="bg-slate-900/40 border-white/5">
            <CardHeader className="pb-3 border-b border-white/5">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Badge
                    variant="outline"
                    className="font-mono bg-rose-500/10 text-rose-400 border-rose-500/20"
                  >
                    {attack.id}
                  </Badge>
                  <CardTitle className="text-lg">{attack.name}</CardTitle>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Confidence:</span>{" "}
                    <span className="font-bold text-emerald-400">
                      {attack.confidence}
                    </span>
                  </div>
                  <Badge className="bg-rose-500 text-white">
                    {attack.impact}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="relative">
                <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-white/10" />
                <div className="space-y-6">
                  {attack.timeline.map((step, idx) => (
                    <div
                      key={idx}
                      className="relative pl-10 flex items-center justify-between"
                    >
                      <div className="absolute left-[11px] w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge
                            variant="outline"
                            className="text-[10px] uppercase bg-black/40 text-slate-300 border-white/10"
                          >
                            {step.protocol}
                          </Badge>
                          <span className="text-sm font-medium text-white">
                            {step.action}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground font-mono flex items-center gap-1.5">
                          <Clock className="w-3 h-3" /> {step.time}
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] uppercase ${step.type === "impact" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20"}`}
                      >
                        {step.type}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
