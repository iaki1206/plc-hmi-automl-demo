import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Zap,
  Download,
  Search,
  FileText,
  Cpu,
  Database,
  Activity,
  LayoutTemplate,
  BarChart3,
  LineChart,
  PieChart,
  FlaskConical,
  Network,
  TableProperties,
  RefreshCw,
  Shield,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const performanceData = [
  {
    name: "Random Forest",
    fp32: 4.2,
    int8: 1.1,
    fp32Size: 12.4,
    int8Size: 3.2,
    fp32Auc: 0.9453,
    int8Auc: 0.9421,
  },
  {
    name: "XGBoost",
    fp32: 8.5,
    int8: 2.1,
    fp32Size: 18.2,
    int8Size: 4.1,
    fp32Auc: 0.9312,
    int8Auc: 0.9284,
  },
  {
    name: "SVM (Linear)",
    fp32: 1.5,
    int8: 1.2,
    fp32Size: 1.1,
    int8Size: 0.8,
    fp32Auc: 0.8841,
    int8Auc: 0.8802,
  },
  {
    name: "SVM (RBF)",
    fp32: 45.2,
    int8: 18.5,
    fp32Size: 22.0,
    int8Size: 10.5,
    fp32Auc: 0.9125,
    int8Auc: 0.9095,
  },
  {
    name: "MLP (2-layer)",
    fp32: 12.1,
    int8: 3.4,
    fp32Size: 4.5,
    int8Size: 1.2,
    fp32Auc: 0.9288,
    int8Auc: 0.9271,
  },
];

export default function EdgePerformance() {
  const [activeTab, setActiveTab] = useState("latency");

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <Cpu className="h-8 w-8 text-blue-400" />
            Edge Deployment Optimisation
          </h1>
          <p className="text-muted-foreground mt-1">
            Post-training quantisation analysis for resource-constrained PLC
            environments.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Recalculate
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
            <Download className="h-4 w-4" /> Export Report
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Avg Latency Reduction",
            value: "66.0%",
            sub: "FP32 → INT8",
            icon: <Zap className="h-5 w-5 text-yellow-400" />,
          },
          {
            label: "Avg Size Reduction",
            value: "73.8%",
            sub: "FP32 → INT8",
            icon: <Database className="h-5 w-5 text-emerald-400" />,
          },
          {
            label: "Max Accuracy Drop",
            value: "0.39%",
            sub: "AUC-ROC",
            icon: <Activity className="h-5 w-5 text-destructive" />,
          },
          {
            label: "Avg Throughput Gain",
            value: "3.1x",
            sub: "on Raspberry Pi 4",
            icon: <Network className="h-5 w-5 text-blue-400" />,
          },
        ].map((stat, i) => (
          <Card key={i} className="bg-card/50 border-border">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  {stat.label}
                </p>
                <p className="text-2xl font-bold font-display mt-1">
                  {stat.value}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
              </div>
              <div className="p-2 rounded-lg bg-muted/50 border border-border/50">
                {stat.icon}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-card/50 border-border">
        <CardHeader className="pb-2 border-b border-border/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-400" />
              Quantisation Benchmark Charts
            </CardTitle>
          </div>
          <div className="flex bg-muted/50 p-1 rounded-lg border border-border">
            {["Latency", "Model Size", "Accuracy", "Throughput"].map(tab => (
              <Button
                key={tab}
                variant="ghost"
                size="sm"
                className={`text-xs ${activeTab === tab.toLowerCase() ? "bg-muted shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab(tab.toLowerCase())}
              >
                {tab}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={performanceData}
                margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#333"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#888", fontSize: 12 }}
                  axisLine={{ stroke: "#333" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#888", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: "Latency (ms)",
                    angle: -90,
                    position: "insideLeft",
                    style: { textAnchor: "middle", fill: "#888", fontSize: 12 },
                  }}
                />
                <Tooltip
                  cursor={{ fill: "#333", opacity: 0.2 }}
                  contentStyle={{
                    backgroundColor: "#1e1e20",
                    borderColor: "#333",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#fff",
                  }}
                  itemStyle={{ color: "#fff" }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="fp32"
                  name="FP32 (ms)"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  barSize={32}
                />
                <Bar
                  dataKey="int8"
                  name="INT8 (ms)"
                  fill="#a855f7"
                  radius={[4, 4, 0, 0]}
                  barSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/50 border-border">
        <CardHeader className="pb-3 border-b border-border/50">
          <CardTitle className="text-lg flex items-center gap-2">
            <TableProperties className="h-5 w-5 text-emerald-400" />
            Full Quantisation Comparison Table
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-muted/20 border-b border-border text-muted-foreground">
                  <th className="py-3 px-4 font-medium">Model</th>
                  <th className="py-3 px-4 font-medium">FP32 Latency</th>
                  <th className="py-3 px-4 font-medium">INT8 Latency</th>
                  <th className="py-3 px-4 font-medium">Reduction</th>
                  <th className="py-3 px-4 font-medium">FP32 Size</th>
                  <th className="py-3 px-4 font-medium">INT8 Size</th>
                  <th className="py-3 px-4 font-medium">FP32 AUC</th>
                  <th className="py-3 px-4 font-medium">INT8 AUC</th>
                  <th className="py-3 px-4 font-medium">AUC Drop</th>
                </tr>
              </thead>
              <tbody>
                {performanceData.map((row, i) => {
                  const reduction = (
                    ((row.fp32 - row.int8) / row.fp32) *
                    100
                  ).toFixed(1);
                  const drop = ((row.fp32Auc - row.int8Auc) * 100).toFixed(2);
                  return (
                    <tr
                      key={i}
                      className="border-b border-border/40 hover:bg-muted/10 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-foreground">
                        {row.name}
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-mono">
                        {row.fp32.toFixed(1)} ms
                      </td>
                      <td className="py-3 px-4 text-emerald-400 font-mono">
                        {row.int8.toFixed(1)} ms
                      </td>
                      <td className="py-3 px-4 text-emerald-400 font-mono">
                        {reduction}%
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-mono">
                        {row.fp32Size.toFixed(1)} MB
                      </td>
                      <td className="py-3 px-4 text-blue-400 font-mono">
                        {row.int8Size.toFixed(1)} MB
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-mono">
                        {row.fp32Auc.toFixed(4)}
                      </td>
                      <td className="py-3 px-4 text-purple-400 font-mono">
                        {row.int8Auc.toFixed(4)}
                      </td>
                      <td className="py-3 px-4 text-destructive font-mono">
                        {drop}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Stress Test & Recommendations Card */}
      <Card className="bg-card/50 border-orange-500/30">
        <CardHeader className="pb-3 border-b border-orange-500/10 bg-orange-500/5">
          <CardTitle className="text-lg flex items-center gap-2 text-orange-400">
            <Activity className="h-5 w-5" />
            High Volume Latency & Security (Stress Test)
          </CardTitle>
          <CardDescription className="text-orange-200/60">
            Behaviour analysis under extreme loads and edge model resilience
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">High Volume Latency:</strong>{" "}
            When artificially increasing the load to over 5000 packets/second,
            the processing time of the adaptive algorithm slightly increases up
            to 115ms.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            We recommend implementing a micro-batching mechanism for the input
            buffer of both layers to stabilize response times under extreme
            load.
          </p>
          <div className="flex gap-3 p-4 bg-orange-500/10 border border-orange-500/20 rounded-xl mt-4">
            <Shield className="h-5 w-5 text-orange-400 shrink-0 mt-0.5" />
            <p className="text-sm text-orange-100/80">
              Another area requiring future attention is implementing a periodic
              cleaning algorithm or controlled node reset in the adaptive tree,
              to fully counteract long-term data poisoning attempts on the
              learning model.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
