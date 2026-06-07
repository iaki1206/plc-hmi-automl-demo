import React from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Network, Cpu, Database, Activity, AlertTriangle } from "lucide-react";

const COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444"];

const DeepProtocolMonitor: React.FC = () => {
  const { data: metrics, isLoading } =
    trpc.dashboard.deepProtocolMetrics.useQuery(
      { hours: 24 },
      {
        refetchInterval: 5000,
      }
    );

  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Modbus Function Code Analysis */}
      <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Cpu className="w-5 h-5 text-blue-400" />
            Modbus Function Code Distribution
          </CardTitle>
          <CardDescription>
            Deep Packet Inspection of protocol command usage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics?.modbus || []}
                layout="vertical"
                margin={{ left: 40, right: 20 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  dataKey="label"
                  type="category"
                  width={140}
                  axisLine={false}
                  tickLine={false}
                  style={{ fontSize: "11px", fill: "#94a3b8" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid #1e293b",
                  }}
                  itemStyle={{ color: "#fff" }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20}>
                  {(metrics?.modbus || []).map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                      fillOpacity={0.8}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Critical Register Monitoring */}
      <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="w-5 h-5 text-emerald-400" />
            OT Register Access Patterns
          </CardTitle>
          <CardDescription>
            Direct monitoring of PLC holding & input registers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-[250px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableHead className="text-xs font-bold text-slate-400">
                    Register
                  </TableHead>
                  <TableHead className="text-xs font-bold text-slate-400">
                    Access Count
                  </TableHead>
                  <TableHead className="text-xs font-bold text-slate-400">
                    Anomaly Score
                  </TableHead>
                  <TableHead className="text-xs font-bold text-slate-400">
                    Risk
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics?.registers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-slate-500 py-10"
                    >
                      No register activity detected
                    </TableCell>
                  </TableRow>
                ) : (
                  metrics?.registers.map((reg, idx) => (
                    <TableRow
                      key={idx}
                      className="border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <TableCell className="font-mono text-xs text-white">
                        0x{Number(reg.address).toString(16).toUpperCase()}
                      </TableCell>
                      <TableCell className="text-xs text-slate-300">
                        {reg.count}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-slate-300">
                        {reg.anomaly}%
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`${
                            Number(reg.anomaly) > 10
                              ? "bg-rose-500/20 text-rose-400 border-rose-500/30"
                              : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                          } border px-1.5 py-0 text-[10px]`}
                        >
                          {Number(reg.anomaly) > 10 ? "Elevated" : "Stable"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Advanced Protocols (S7, OPC-UA, DNP3) */}
      <Card className="lg:col-span-2 bg-slate-900/40 border-white/5 backdrop-blur-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Network className="w-5 h-5 text-indigo-400" />
                Advanced Protocol Flow (L7)
              </CardTitle>
              <CardDescription>
                Visibility into S7comm, PROFINET, and OPC-UA Object Activity
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              title="Architecture: eBPF/libpcap kernel-level DPI attached to core SPAN/Mirror port for zero-latency out-of-band analysis."
              className="border-indigo-500/30 text-indigo-400 bg-indigo-500/5 cursor-help hover:bg-indigo-500/20 transition-colors"
            >
              ACTIVE DPI (SPAN/eBPF)
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {metrics?.advanced.length === 0 ? (
              <div className="col-span-3 py-10 text-center border border-dashed border-white/10 rounded-xl text-slate-500">
                Awaiting complex protocol handshakes...
              </div>
            ) : (
              metrics?.advanced.map((adv, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between group hover:bg-white/[0.07] transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        {adv.protocol}
                      </p>
                      <p className="text-sm font-semibold text-white">
                        {adv.function}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-white">{adv.count}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-tighter">
                      Packets
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default DeepProtocolMonitor;
