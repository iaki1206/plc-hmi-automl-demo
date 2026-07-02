import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import {
  Shield,
  Cpu,
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CpuIcon,
  Layers,
  Zap,
} from "lucide-react";

const ABLATION_DATA = [
  {
    configuration: "1. Full NeoFlame Platform",
    f1: 0.965,
    precision: 0.972,
    recall: 0.958,
    fpr: 0.012,
    latency: 16.5,
    status: "Optimal",
    change: "Baseline",
    color: "text-emerald-400",
  },
  {
    configuration: "2. Without Ensemble (Single Classifier)",
    f1: 0.892,
    precision: 0.901,
    recall: 0.883,
    fpr: 0.038,
    latency: 8.2,
    status: "Degraded Accuracy",
    change: "-7.3% F1, -50% Latency",
    color: "text-amber-400",
  },
  {
    configuration: "3. Without HAZOP Correlation (Cyber-Only)",
    f1: 0.841,
    precision: 0.812,
    recall: 0.873,
    fpr: 0.085,
    latency: 11.1,
    status: "High False Positives",
    change: "-12.4% F1, +600% FPR",
    color: "text-rose-400",
  },
  {
    configuration: "4. Without TRK25 (LSTM-AE Only)",
    f1: 0.795,
    precision: 0.774,
    recall: 0.818,
    fpr: 0.114,
    latency: 14.8,
    status: "Process Drift Only",
    change: "-17.0% F1, High Noise",
    color: "text-rose-500",
  },
  {
    configuration: "5. Without Hermes Agent (No Autonomy)",
    f1: 0.965,
    precision: 0.972,
    recall: 0.958,
    fpr: 0.012,
    latency: 1.5,
    status: "Manual Response (Slow)",
    change: "Equal Metrics, Slow Defence",
    color: "text-blue-400",
  },
];

const RADAR_DATA = [
  { subject: "F1 Score", full: 96, noEnsemble: 89, noHazop: 84, noTrk25: 79 },
  { subject: "Precision", full: 97, noEnsemble: 90, noHazop: 81, noTrk25: 77 },
  { subject: "Recall", full: 95, noEnsemble: 88, noHazop: 87, noTrk25: 81 },
  { subject: "1 - FPR", full: 99, noEnsemble: 96, noHazop: 91, noTrk25: 88 },
  {
    subject: "Latency Efficiency",
    full: 84,
    noEnsemble: 92,
    noHazop: 89,
    noTrk25: 85,
  },
];

export default function AblationPage() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-purple-500/10 rounded-xl border border-purple-500/20">
          <Layers className="w-6 h-6 text-purple-400" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Ablation Studies
          </h1>
          <p className="text-muted-foreground mt-1">
            Systematic component removal evaluating the contribution of
            individual layers.
          </p>
        </div>
      </div>

      {/* METRIC CARD SUMMARIES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              HAZOP Impact on Precision
            </CardDescription>
            <CardTitle className="text-2xl font-bold flex items-center justify-between mt-1 text-emerald-400">
              +16.0%
              <ArrowUpRight className="h-5 w-5 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Applying physical process rule correlations prevents false
              positive alarms caused by benign operations.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              TRK25 Ensemble Contribution
            </CardDescription>
            <CardTitle className="text-2xl font-bold flex items-center justify-between mt-1 text-purple-400">
              +7.3% F1
              <ArrowUpRight className="h-5 w-5 text-purple-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ensemble voting (RF + XGBoost + IF) bridges gaps in singular
              heuristic detection limits.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              Hermes Agent Response Latency
            </CardDescription>
            <CardTitle className="text-2xl font-bold flex items-center justify-between mt-1 text-purple-400">
              &lt;1.6s
              <Zap className="h-5 w-5 text-purple-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Automated allowlist validation blocks intrusions in seconds
              compared to minutes of manual triage.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* MATRIX TABLE */}
      <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="text-lg">Ablation Analysis Matrix</CardTitle>
          <CardDescription>
            Comparison of performance metrics across framework configurations
            under controlled HAI 21.03 evaluation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader className="bg-slate-950/40">
              <TableRow>
                <TableHead>Configuration</TableHead>
                <TableHead className="text-right">F1 Score</TableHead>
                <TableHead className="text-right">Precision</TableHead>
                <TableHead className="text-right">Recall</TableHead>
                <TableHead className="text-right">FPR</TableHead>
                <TableHead className="text-right">Latency (ms)</TableHead>
                <TableHead className="text-right">Change / Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ABLATION_DATA.map((row, idx) => (
                <TableRow key={idx} className="hover:bg-slate-800/30">
                  <TableCell className="font-semibold text-slate-300">
                    {row.configuration}
                  </TableCell>
                  <TableCell className="text-right font-mono text-emerald-400">
                    {(row.f1 * 100).toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {(row.precision * 100).toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {(row.recall * 100).toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-right font-mono text-rose-400">
                    {(row.fpr * 100).toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-right font-mono text-purple-300">
                    {row.latency}ms
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant="outline"
                      className={`border-none ${row.color}`}
                    >
                      {row.change}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* VISUALISATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-base">
              F1-Score Degradation by Configuration
            </CardTitle>
            <CardDescription>
              F1 performance loss compared to the full system baseline.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ABLATION_DATA}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" />
                <XAxis
                  dataKey="configuration"
                  stroke="#888888"
                  fontSize={9}
                  tickLine={false}
                />
                <YAxis domain={[0.7, 1.0]} stroke="#888888" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid #ffffff10",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="f1"
                  name="F1 Score"
                  fill="#a855f7"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-base">Radar Boundary Analysis</CardTitle>
            <CardDescription>
              Multi-dimensional evaluation of system safety metrics.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] flex justify-center items-center">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={RADAR_DATA}>
                <PolarGrid stroke="#ffffff08" />
                <PolarAngleAxis
                  dataKey="subject"
                  stroke="#888888"
                  fontSize={10}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[60, 100]}
                  stroke="#888888"
                  fontSize={9}
                />
                <Radar
                  name="Full Framework"
                  dataKey="full"
                  stroke="#34d399"
                  fill="#34d399"
                  fillOpacity={0.2}
                />
                <Radar
                  name="Without HAZOP"
                  dataKey="noHazop"
                  stroke="#f87171"
                  fill="#f87171"
                  fillOpacity={0.1}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid #ffffff10",
                  }}
                />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
