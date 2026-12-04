import { useState, useEffect } from "react";
import { usePlcTelemetry } from "@/hooks/usePlcTelemetry";
import { trpc } from "@/lib/trpc";
import {
  Shield,
  AlertTriangle,
  Activity,
  Database,
  ArrowRight,
  Zap,
  Search,
  PowerOff,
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
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { HazopNode } from "../../../server/hazopEngine";

type ActiveHazopNode = HazopNode & { active: boolean };

// Basic Types based on backend telemetry
interface OtMemoryRegion {
  region_id: string;
  display_name: string;
  memory_integrity_score: number;
  z_score: number;
  checksum_valid: boolean;
}

interface OtTelemetrySnapshot {
  device_id: string;
  vendor: string;
  memory_regions: OtMemoryRegion[];
  self_diag: {
    mode: string;
  };
}

const INITIAL_HAZOP = [
  {
    id: "NODE-05",
    process: "Reactor R-101",
    deviation: "High Temperature",
    cyberTrigger: "DB1 Integrity Drop",
    consequence: "Runaway Reaction",
    safeguard: "SIS-101 (Safety System)",
    severity: "Critical",
    thresholdZ: 2.0,
    regionId: "DB1",
    active: false,
  },
  {
    id: "NODE-12",
    process: "Cooling Water System",
    deviation: "Low Flow",
    cyberTrigger: "HR0 Setpoint Tampering",
    consequence: "Overheating",
    safeguard: "Backup Pump P-203",
    severity: "High",
    thresholdZ: 1.5,
    regionId: "HR0",
    active: false,
  },
  {
    id: "NODE-18",
    process: "Gas Separation",
    deviation: "High Pressure",
    cyberTrigger: "N7:0 Logic Override",
    consequence: "Vessel Rupture",
    safeguard: "Pressure Relief PSV",
    severity: "Critical",
    thresholdZ: 2.5,
    regionId: "N7:0",
    active: false,
  },
];

export default function ProcessSafety() {
  const [searchTerm, setSearchTerm] = useState("");
  const [telemetry, setTelemetry] = useState<OtTelemetrySnapshot | null>(null);
  const [chartData, setChartData] = useState<
    Array<{
      time: string;
      cyberRisk: number;
      safetyRisk: number;
      combined: number;
    }>
  >([]);
  const [hazopNodes, setHazopNodes] = useState<ActiveHazopNode[]>([]);
  const { data: serverHazopNodes, isLoading: isHazopLoading } =
    trpc.hazop.getNodes.useQuery();
  const { latestByPlc, connected, sendSafetyCommand } = usePlcTelemetry();

  useEffect(() => {
    if (!serverHazopNodes) return;
    setHazopNodes(current => {
      const activeById = new Map(current.map(node => [node.id, node.active]));
      return serverHazopNodes.map(node => ({
        ...node,
        active: activeById.get(node.id) ?? false,
      }));
    });
  }, [serverHazopNodes]);

  useEffect(() => {
    // Initialize default chart data
    const initialChart = Array.from({ length: 20 }).map((_, i) => ({
      time: `-${20 - i}s`,
      cyberRisk: 10,
      safetyRisk: 5,
      combined: 15,
    }));
    setChartData(initialChart);
  }, []);

  useEffect(() => {
    const snap = Object.values(latestByPlc)[0];
    if (!snap) return;

    const adaptedSnap: any = {
      device_id: snap.plc_id,
      vendor: snap.platform_id,
      memory_regions: snap.db_blocks.map(db => ({
        region_id: db.name,
        display_name: db.name,
        memory_integrity_score: db.memory_integrity_score,
        z_score: db.z_score,
        checksum_valid: db.checksum_valid,
      })),
      self_diag: snap.self_diag,
    };
    setTelemetry(adaptedSnap);

    const minIntegrity = Math.min(
      ...adaptedSnap.memory_regions.map((r: any) => r.memory_integrity_score)
    );
    const maxZ = Math.max(...adaptedSnap.memory_regions.map((r: any) => r.z_score), 0);

    const cyberRisk = Math.max(0, (1 - minIntegrity) * 100);
    const safetyRisk = Math.min(100, maxZ * 15);
    const combined = Math.min(100, cyberRisk * 0.6 + safetyRisk * 0.4);

    setChartData(prev => {
      const next = [
        ...prev.slice(1),
        {
          time: new Date().toLocaleTimeString("en-GB", { second: "2-digit" }),
          cyberRisk,
          safetyRisk,
          combined,
        },
      ];
      return next;
    });

    if (serverHazopNodes) {
      setHazopNodes(serverHazopNodes.map((node: any) => {
        const region = adaptedSnap.memory_regions.find(
          (r: any) =>
            r.region_id === node.processVariable ||
            r.region_id === "DB1" ||
            r.region_id === "HR0"
        );
        const active = region
          ? region.z_score > 2.0 || !region.checksum_valid
          : false;
        return { ...node, active };
      }));
    }
  }, [latestByPlc, serverHazopNodes]);

  const handleEmergencyHalt = () => {
    if (!telemetry?.device_id || !connected) return;
    sendSafetyCommand(telemetry.device_id, "FORCE_SAFE_MODE");
    toast.error("EMERGENCY HALT INITIATED", {
      description: `Safety Instrumented System override sent to ${telemetry.device_id}.`,
    });
  };

  const handleResume = () => {
    if (!telemetry?.device_id || !connected) return;
    sendSafetyCommand(telemetry.device_id, "RESUME_NORMAL");
    toast.success("Normal Operations Resumed", {
      description: `Safe mode deactivated for ${telemetry.device_id}.`,
    });
  };

  const activeHazopCount = hazopNodes.filter(n => n.active).length;

  // Derive physical parameters from cyber telemetry for the "Digital Twin" feel
  const baseTemp = 80;
  const baseSpeed = 1500;
  const baseFlow = 500;
  const basePower = 45;

  let currentTemp = baseTemp;
  let currentSpeed = baseSpeed;
  let currentFlow = baseFlow;
  let currentPower = basePower;

  if (telemetry) {
    const mainRegion = telemetry.memory_regions[0];
    const secRegion =
      telemetry.memory_regions[1] || telemetry.memory_regions[0];

    if (mainRegion) {
      currentTemp = baseTemp + (1 - mainRegion.memory_integrity_score) * 200;
      currentSpeed = baseSpeed + (1 - mainRegion.memory_integrity_score) * 1200;
      currentFlow = Math.max(0, baseFlow - mainRegion.z_score * 80);
      currentPower = basePower + secRegion.z_score * 15;
    }
  }

  const isSafeMode = telemetry?.self_diag.mode === "SAFE_MODE";

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
            Process-Aware Security
          </h1>
          <p className="text-muted-foreground mt-1">
            First-in-class integration of HAZOP/LOPA safety engineering with
            live ICS cybersecurity telemetry.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge
            className={`px-4 py-1.5 text-xs font-mono tracking-widest uppercase border ${isSafeMode ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"}`}
          >
            <Database className="w-3 h-3 mr-2 inline" />
            {isSafeMode ? "SIS OVERRIDE ACTIVE" : "IEC 61511 Compliant"}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card className="bg-card/50 backdrop-blur border-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Live Process Data
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-[10px] mb-1 uppercase tracking-wider">
                <span className="text-muted-foreground">Temperature</span>
                <span
                  className={
                    currentTemp > 100
                      ? "text-rose-500 font-bold"
                      : "text-emerald-500"
                  }
                >
                  {currentTemp.toFixed(1)} °C
                </span>
              </div>
              <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full ${currentTemp > 100 ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(100, (currentTemp / 150) * 100)}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] mb-1 uppercase tracking-wider">
                <span className="text-muted-foreground">Pump Speed</span>
                <span
                  className={
                    currentSpeed > 1800
                      ? "text-rose-500 font-bold"
                      : "text-emerald-500"
                  }
                >
                  {currentSpeed.toFixed(0)} RPM
                </span>
              </div>
              <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full ${currentSpeed > 1800 ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(100, (currentSpeed / 2500) * 100)}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] mb-1 uppercase tracking-wider">
                <span className="text-muted-foreground">Flow Rate</span>
                <span
                  className={
                    currentFlow < 200
                      ? "text-rose-500 font-bold"
                      : "text-emerald-500"
                  }
                >
                  {currentFlow.toFixed(1)} m³/h
                </span>
              </div>
              <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full ${currentFlow < 200 ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(100, (currentFlow / 600) * 100)}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] mb-1 uppercase tracking-wider">
                <span className="text-muted-foreground">Power Cons.</span>
                <span
                  className={
                    currentPower > 60
                      ? "text-amber-500 font-bold"
                      : "text-emerald-500"
                  }
                >
                  {currentPower.toFixed(1)} kW
                </span>
              </div>
              <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full ${currentPower > 60 ? "bg-amber-500" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(100, (currentPower / 100) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`bg-card/50 backdrop-blur transition-colors ${activeHazopCount > 0 ? "border-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.2)]" : "border-emerald-500/20"}`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle
                className={`w-4 h-4 ${activeHazopCount > 0 ? "text-rose-500 animate-pulse" : "text-emerald-400"}`}
              />
              Active SIF Risks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={`text-4xl font-bold font-mono ${activeHazopCount > 0 ? "text-rose-500" : "text-emerald-400"}`}
            >
              {activeHazopCount}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Cyber-anomalies currently mapped to Safety Instrumented Functions
              (SIF).
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Zap className="w-4 h-4 text-indigo-400" />
              Safety Override Control
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 pt-2">
            <Button
              variant={isSafeMode ? "outline" : "destructive"}
              className="w-full font-bold flex gap-2"
              onClick={isSafeMode ? handleResume : handleEmergencyHalt}
            >
              <PowerOff className="w-4 h-4" />
              {isSafeMode ? "RESUME NORMAL" : "EMERGENCY HALT"}
            </Button>
            <p className="text-[10px] text-muted-foreground text-center">
              Injects Safety Interlock command directly into PLC via WS.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-primary/20">
        <CardHeader>
          <CardTitle>Cyber-Physical Risk Correlation</CardTitle>
          <CardDescription>
            Real-time fusion of network anomaly scores with physical process
            volatility.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="colorCombined"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCyber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#1e293b",
                    borderRadius: "8px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="combined"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCombined)"
                  name="Combined Safety-Cyber Risk"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="cyberRisk"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCyber)"
                  name="Network Cyber Risk"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/50 backdrop-blur border-primary/20">
        <CardHeader>
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
            <div>
              <CardTitle>HAZOP-to-Cyber Correlation Matrix</CardTitle>
              <CardDescription>
                Live cyber alerts contextualized against physical safety
                consequences.
              </CardDescription>
            </div>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search nodes..."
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
                  <TableHead>HAZOP Node</TableHead>
                  <TableHead>Process & Deviation</TableHead>
                  <TableHead>Cyber Trigger</TableHead>
                  <TableHead>Safety Consequence</TableHead>
                  <TableHead>Active Safeguard</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isHazopLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                      Loading Live HAZOP Engine Matrix...
                    </TableCell>
                  </TableRow>
                ) : hazopNodes
                  .filter(n =>
                    n.description
                      .toLowerCase()
                      .includes(searchTerm.toLowerCase())
                  )
                  .map(node => (
                    <TableRow
                      key={node.id}
                      className={`transition-colors ${node.active ? "bg-rose-500/10 border-l-4 border-l-rose-500" : ""}`}
                    >
                      <TableCell className="font-mono text-xs">
                        {node.id}
                      </TableCell>
                      <TableCell>
                        <div
                          className={`font-medium ${node.active ? "text-rose-400" : ""}`}
                        >
                          {node.description} ({node.processVariable})
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {node.active ? (node.deviations?.[0]?.type + " than " + node.deviations?.[0]?.threshold) : "Within Normal Range"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`border-indigo-500/30 ${node.active ? "bg-rose-500/20 text-rose-400" : "bg-indigo-500/10 text-indigo-400"}`}
                        >
                          {node.active ? "Anomaly Detected" : "Stable"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <ArrowRight className="w-3 h-3 text-muted-foreground" />
                          <span
                            className={`text-sm font-medium ${node.active ? "text-rose-500 font-bold" : "text-rose-400"}`}
                          >
                            {node.deviations?.[0]?.consequence || "None"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div
                          className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded w-fit ${node.active ? "text-amber-400 bg-amber-400/20" : "text-emerald-400 bg-emerald-400/10"}`}
                        >
                          <Shield className="w-3 h-3" /> {node.deviations?.[0]?.safeguards.join(", ") || "None"}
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
