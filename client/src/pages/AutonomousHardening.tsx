import React, { useState } from "react";
import {
  Shield,
  Server,
  Activity,
  Wrench,
  Clock,
  Play,
  CheckCircle,
  Search,
  Cpu,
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
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const MOCK_HARDENING_TASKS = [
  {
    id: "HRD-01",
    asset: "PLC-REACTOR-01",
    vulnerability: "CVE-2020-15782 (CVSS 8.1)",
    action: "Virtual Patch: Block Modbus Function 90",
    status: "Active",
    time: "15 min ago",
    riskReduction: "85%",
  },
  {
    id: "HRD-02",
    asset: "HMI-CTRL-RM",
    vulnerability: "CVE-2021-34522 (CVSS 9.8)",
    action: "Isolate in DMZ VLAN",
    status: "Active",
    time: "2 hours ago",
    riskReduction: "98%",
  },
  {
    id: "HRD-03",
    asset: "RTU-SUBSTATION",
    vulnerability: "CVE-2019-10952 (CVSS 7.5)",
    action: "Firmware Update Scheduled via CMMS",
    status: "Pending Maintenance",
    time: "Next 48h",
    riskReduction: "100%",
  },
  {
    id: "HRD-04",
    asset: "ENG-WS-01",
    vulnerability: "Unauthorized SMB Port Open",
    action: "Zero-Trust Policy: Block Port 445",
    status: "Active",
    time: "1 day ago",
    riskReduction: "60%",
  },
];

export default function AutonomousHardening() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleRunScan = () => {
    setIsScanning(true);
    toast.info("Initiating Autonomous Hardening Scan...", {
      description:
        "Analysing network topology and DPI logs for vulnerabilities.",
    });

    setTimeout(() => {
      setIsScanning(false);
      toast.success("Hardening Scan Complete", {
        description:
          "Zero-Trust policies validated. 2 low-risk anomalies auto-corrected.",
      });
    }, 2500);
  };

  const handleSyncCMMS = () => {
    setIsSyncing(true);
    toast.info("Connecting to CMMS (SAP PM)...", {
      description:
        "Synchronising physical maintenance schedules with virtual patches.",
    });

    setTimeout(() => {
      setIsSyncing(false);
      toast.success("CMMS Synchronisation complete", {
        description: "Updated 5 pending physical patching tasks.",
      });
    }, 2000);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
            Autonomous Hardening
          </h1>
          <p className="text-muted-foreground mt-1">
            Transforming Hermes from reactive detection to proactive
            cyber-physical protection.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleSyncCMMS}
            disabled={isSyncing}
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wrench className="w-4 h-4" />
            )}
            {isSyncing ? "Syncing..." : "Sync with CMMS"}
          </Button>
          <Button
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
            onClick={handleRunScan}
            disabled={isScanning}
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            {isScanning ? "Scanning..." : "Run Hardening Scan"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="bg-card/50 backdrop-blur border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-400" />
              Active Virtual Patches
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-indigo-400">
              24
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              DPI filters actively blocking exploits.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              Hardening Score
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-emerald-400">
              92%
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Overall network resilience vs baseline.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-amber-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Mean Time to Patch
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-amber-400">
              12<span className="text-lg">m</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Average time to deploy virtual patches.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-400" />
              Pending CMMS Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold font-mono text-slate-300">5</div>
            <p className="text-xs text-muted-foreground mt-2">
              Physical patching scheduled in SAP PM.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-primary/20">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Automated Remediation Playbooks</CardTitle>
              <CardDescription>
                Live tracking of virtual patching and orchestration actions.
              </CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search assets or CVEs..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 bg-black/20 border-white/10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-white/10 bg-black/20 overflow-hidden">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow>
                  <TableHead>Playbook ID</TableHead>
                  <TableHead>Target Asset</TableHead>
                  <TableHead>Trigger / Vulnerability</TableHead>
                  <TableHead>Remediation Action</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Risk Reduction</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MOCK_HARDENING_TASKS.map(task => (
                  <TableRow key={task.id} className="border-white/5">
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {task.id}
                    </TableCell>
                    <TableCell className="font-medium text-slate-300 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-indigo-400" />
                      {task.asset}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-rose-500/10 text-rose-400 border-rose-500/30 font-mono"
                      >
                        {task.vulnerability}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm font-medium">
                      {task.action}
                    </TableCell>
                    <TableCell>
                      {task.status === "Active" ? (
                        <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Shield className="w-3 h-3 mr-1" /> Active
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Clock className="w-3 h-3 mr-1" /> Pending Maintenance
                        </Badge>
                      )}
                      <div className="text-[10px] text-muted-foreground mt-1">
                        {task.time}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-emerald-400 font-bold">
                        -{task.riskReduction}
                      </div>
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
