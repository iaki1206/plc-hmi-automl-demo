import React, { useState } from "react";
import {
  Shield,
  Lock,
  Search,
  Network,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const MOCK_POLICIES = [
  {
    id: 1,
    source: "HMI_Control_Room (192.168.1.50)",
    dest: "PLC_Mixing_Tank (192.168.1.100)",
    protocol: "Modbus TCP",
    port: "502",
    action: "Allow",
    status: "Enforced",
  },
  {
    id: 2,
    source: "Engineering_Workstation (10.0.0.15)",
    dest: "PLC_Mixing_Tank (192.168.1.100)",
    protocol: "S7comm",
    port: "102",
    action: "Allow",
    status: "Enforced",
  },
  {
    id: 3,
    source: "Any (IT_Network)",
    dest: "SCADA_Server (192.168.1.10)",
    protocol: "Any",
    port: "Any",
    action: "Deny",
    status: "Enforced",
  },
  {
    id: 4,
    source: "Guest_WiFi (172.16.0.0/24)",
    dest: "OT_Network (192.168.1.0/24)",
    protocol: "Any",
    port: "Any",
    action: "Deny",
    status: "Enforced",
  },
  {
    id: 5,
    source: "PLC_Mixing_Tank (192.168.1.100)",
    dest: "Internet",
    protocol: "Any",
    port: "Any",
    action: "Deny",
    status: "Enforced",
  },
  {
    id: 6,
    source: "Third_Party_Vendor (VPN)",
    dest: "HMI_Control_Room (192.168.1.50)",
    protocol: "RDP",
    port: "3389",
    action: "Allow",
    status: "Pending Approval",
  },
];

export default function ZeroTrust() {
  const [searchTerm, setSearchTerm] = useState("");
  const [enforcementMode, setEnforcementMode] = useState(true);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">
            Zero Trust & Microsegmentation
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage OT isolation policies and identity-based access control.
          </p>
        </div>
        <div className="flex gap-4 items-center">
          <div className="flex items-center space-x-2 bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-lg">
            <Switch
              id="enforcement-mode"
              checked={enforcementMode}
              onCheckedChange={setEnforcementMode}
            />
            <Label
              htmlFor="enforcement-mode"
              className="text-rose-400 font-bold cursor-pointer"
            >
              Strict Enforcement (Drop Unmatched)
            </Label>
          </div>
          <Button className="gap-2">
            <Lock className="w-4 h-4" /> Add Policy
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card/50 backdrop-blur border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              Active Enclaves
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono">4</div>
            <p className="text-xs text-muted-foreground mt-1">
              Isolated OT Zones
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              Enforced Policies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono">1,492</div>
            <p className="text-xs text-muted-foreground mt-1">
              Microsegmentation Rules
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              Blocked Connections (24h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono text-rose-400">38</div>
            <p className="text-xs text-muted-foreground mt-1">
              Lateral movement attempts denied
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border bg-card shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Microsegmentation Policies</CardTitle>
              <CardDescription>
                Define granular communication rules between assets.
              </CardDescription>
            </div>
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search policies..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr className="text-left">
                  <th className="p-3 font-medium text-muted-foreground">ID</th>
                  <th className="p-3 font-medium text-muted-foreground">
                    Source Identity
                  </th>
                  <th className="p-3 font-medium text-muted-foreground"></th>
                  <th className="p-3 font-medium text-muted-foreground">
                    Target Asset
                  </th>
                  <th className="p-3 font-medium text-muted-foreground">
                    Service
                  </th>
                  <th className="p-3 font-medium text-muted-foreground">
                    Action
                  </th>
                  <th className="p-3 font-medium text-muted-foreground">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MOCK_POLICIES.filter(
                  p =>
                    p.source.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    p.dest.toLowerCase().includes(searchTerm.toLowerCase())
                ).map(policy => (
                  <tr key={policy.id} className="hover:bg-muted/20">
                    <td className="p-3 font-mono text-xs text-muted-foreground">
                      #{policy.id}
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-indigo-400">
                        {policy.source.split(" ")[0]}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {policy.source.split(" ")[1] || ""}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <ArrowRight className="w-4 h-4 text-slate-500 mx-auto" />
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-emerald-400">
                        {policy.dest.split(" ")[0]}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {policy.dest.split(" ")[1] || ""}
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-slate-900"
                      >
                        {policy.protocol}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground ml-2">
                        Port {policy.port}
                      </span>
                    </td>
                    <td className="p-3">
                      {policy.action === "Allow" ? (
                        <Badge className="bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-emerald-500/20 shadow-none">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Allow
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border-rose-500/20 shadow-none">
                          <XCircle className="w-3 h-3 mr-1" /> Deny
                        </Badge>
                      )}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className={
                          policy.status === "Enforced"
                            ? "text-slate-300"
                            : "text-amber-400 border-amber-500/30"
                        }
                      >
                        {policy.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
