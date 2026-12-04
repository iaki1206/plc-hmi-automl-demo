import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Activity,
  Cpu,
  Wifi,
  Zap,
  Server,
  Monitor,
  Router,
} from "lucide-react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  YAxis,
  XAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { cn } from "@/lib/utils";

interface AttackVisualizationProps {
  activeAttack: string | null;
  progress: number;
}

// Mock data generator for physics simulation
const generatePhysicsData = (attackType: string | null, tick: number) => {
  const now = new Date();
  const baseTime = now.toLocaleTimeString("en-GB", {
    hour12: false,
    minute: "2-digit",
    second: "2-digit",
  });

  let packets = 40 + Math.random() * 10;
  let cpu = 15 + Math.random() * 5;
  let noise = -90 + Math.random() * 2; // Signal Strength (dBm), normal is around -90 to -80
  let latency = 5 + Math.random() * 2;

  if (attackType === "dos-flood") {
    packets = 2500 + Math.random() * 500; // Massive burst
    cpu = 95 + Math.random() * 5; // High load
    latency = 350 + Math.random() * 100; // Congestion
  } else if (attackType === "mitm") {
    latency = 145 + Math.random() * 20; // Added delay due to interception
    // Packets normal
  } else if (attackType === "logic-bomb") {
    // Logic bomb: Spike then crash
    if (tick % 50 > 30) {
      // Crash phase
      cpu = 0;
      packets = 0;
    } else if (tick % 50 > 20) {
      // Trigger phase
      cpu = 100;
    }
  } else if (attackType === "modbus-write") {
    // Unauthorized write might show slight noise or specific pattern
    noise = -60 + Math.random() * 10; // Interference spike (closer to 0 is stronger interference/noise)
  }

  return {
    time: baseTime,
    packets: Math.floor(packets),
    cpu: Math.floor(cpu),
    noise: parseFloat(noise.toFixed(1)),
    latency: Math.floor(latency),
  };
};

export default function AttackVisualization({
  activeAttack,
  progress,
}: AttackVisualizationProps) {
  const [data, setData] = useState<any[]>([]);
  const tickRef = useRef(0);

  useEffect(() => {
    const interval = setInterval(() => {
      tickRef.current += 1;
      setData(prev => {
        const newData = [
          ...prev,
          generatePhysicsData(activeAttack, tickRef.current),
        ];
        if (newData.length > 30) newData.shift();
        return newData;
      });
    }, 500); // Update every 500ms

    return () => clearInterval(interval);
  }, [activeAttack]);

  // Topology Animation Classes
  const getLinkStatus = (source: string, target: string) => {
    if (!activeAttack) return "stroke-primary/30";
    if (activeAttack === "dos-flood")
      return "stroke-destructive animate-pulse stroke-[3px]";
    if (activeAttack === "logic-bomb" && progress > 50)
      return "stroke-muted-foreground stroke-dashed"; // Connection cut
    if (activeAttack === "mitm") return "stroke-purple-500 stroke-[2px]";
    return "stroke-primary/50";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[500px]">
      {/* LEFT COLUMN: Network Topology */}
      <Card className="lg:col-span-1 bg-black/20 border-primary/20 flex flex-col h-full">
        <CardHeader className="pb-2 flex-shrink-0">
          <CardTitle className="text-sm font-mono text-muted-foreground">
            PHYSICAL TOPOLOGY
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center relative overflow-hidden min-h-0">
          {/* SVG Topology */}
          <svg className="w-full h-full absolute inset-0 pointer-events-none">
            {/* Links */}
            <line
              x1="50%"
              y1="20%"
              x2="50%"
              y2="50%"
              className={cn(
                "transition-all duration-500",
                getLinkStatus("hmi", "switch")
              )}
              strokeWidth="2"
            />
            <line
              x1="50%"
              y1="50%"
              x2="50%"
              y2="80%"
              className={cn(
                "transition-all duration-500",
                getLinkStatus("switch", "plc")
              )}
              strokeWidth="2"
            />

            {/* Attack Vector (External) */}
            {activeAttack && (
              <line
                x1="80%"
                y1="50%"
                x2="50%"
                y2="50%"
                className="stroke-destructive stroke-dashed animate-dash"
                strokeWidth="2"
              />
            )}
          </svg>

          <div className="flex flex-col items-center justify-between h-[80%] w-full z-10">
            {/* HMI Node */}
            <div className="flex flex-col items-center gap-2">
              <div className="h-16 w-16 rounded-lg bg-card border border-primary/50 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                <Monitor className="h-8 w-8 text-primary" />
              </div>
              <Badge
                variant="outline"
                className="bg-background/80 backdrop-blur"
              >
                HMI Station
              </Badge>
            </div>

            {/* Switch Node */}
            <div className="flex items-center gap-4 w-full justify-center">
              {activeAttack && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col items-center animate-in fade-in slide-in-from-right-10">
                  <div className="h-12 w-12 rounded-full bg-destructive/20 border border-destructive flex items-center justify-center animate-pulse">
                    <Zap className="h-6 w-6 text-destructive" />
                  </div>
                  <span className="text-xs text-destructive font-mono mt-1 bg-black/50 px-1">
                    ATTACKER
                  </span>
                </div>
              )}

              <div className="h-12 w-12 rounded-full bg-secondary border border-border flex items-center justify-center z-20">
                <Router className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>

            {/* PLC Node */}
            <div className="flex flex-col items-center gap-2">
              <div
                className={cn(
                  "h-20 w-20 rounded-lg bg-card border-2 flex items-center justify-center transition-all duration-300",
                  activeAttack === "logic-bomb" && progress > 50
                    ? "border-destructive bg-destructive/10"
                    : "border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                )}
              >
                <Server
                  className={cn(
                    "h-10 w-10 transition-colors",
                    activeAttack === "logic-bomb" && progress > 50
                      ? "text-destructive"
                      : "text-emerald-500"
                  )}
                />
              </div>
              <div className="text-center">
                <Badge
                  variant="outline"
                  className="bg-background/80 backdrop-blur mb-1"
                >
                  Siemens S7-1500
                </Badge>
                {activeAttack === "logic-bomb" && progress > 50 && (
                  <div className="text-[10px] text-destructive font-bold animate-pulse">
                    OFFLINE / REBOOTING
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* RIGHT COLUMN: Telemetry Charts - 2x2 Grid */}
      <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 h-full">
        {/* Packets/Sec */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 flex flex-col h-full">
          <CardHeader className="p-4 pb-2 border-b border-border/50 flex-shrink-0">
            <CardTitle className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <Activity className="h-3 w-3" /> NETWORK TRAFFIC (PPS)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  opacity={0.3}
                />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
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
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#3b82f6" }}
                  formatter={(value: number) => [`${value} pps`, "Traffic"]}
                />
                <Line
                  type="monotone"
                  dataKey="packets"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* CPU Usage */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 flex flex-col h-full">
          <CardHeader className="p-4 pb-2 border-b border-border/50 flex-shrink-0">
            <CardTitle className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <Cpu className="h-3 w-3" /> PLC CPU LOAD (%)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  opacity={0.3}
                />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 100]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#1e293b",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#f59e0b" }}
                  formatter={(value: number) => [`${value}%`, "CPU Load"]}
                />
                <Line
                  type="step"
                  dataKey="cpu"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Electrical Noise / Interference */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 flex flex-col h-full">
          <CardHeader className="p-4 pb-2 border-b border-border/50 flex-shrink-0">
            <CardTitle className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <Zap className="h-3 w-3" /> SIGNAL STRENGTH (dBm)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  opacity={0.3}
                />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  domain={[-120, -40]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#1e293b",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#ef4444" }}
                  formatter={(value: number) => [`${value} dBm`, "Signal"]}
                />
                <Line
                  type="monotone"
                  dataKey="noise"
                  stroke="#ef4444"
                  strokeWidth={1}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Latency */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 flex flex-col h-full">
          <CardHeader className="p-4 pb-2 border-b border-border/50 flex-shrink-0">
            <CardTitle className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <Wifi className="h-3 w-3" /> LATENCY (ms)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  opacity={0.3}
                />
                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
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
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#8b5cf6" }}
                  formatter={(value: number) => [`${value} ms`, "Latency"]}
                />
                <Line
                  type="monotone"
                  dataKey="latency"
                  stroke="#8b5cf6"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
