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
import { Input } from "@/components/ui/input";
import {
  History,
  Search,
  ArrowLeft,
  Brain,
  Shield,
  Zap,
  CheckCircle2,
  AlertTriangle,
  X,
  Eye,
  Clock,
  ChevronDown,
  ChevronUp,
  Filter,
} from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";

interface DecisionLog {
  id: string;
  timestamp: string;
  trigger: string;
  triggerType: "ML Anomaly" | "Heuristic" | "Threshold" | "Operator";
  reasoning: string;
  action:
    | "Isolated"
    | "Ignored"
    | "Investigating"
    | "Auto-Resolved"
    | "Escalated";
  outcome: "True Positive" | "False Positive" | "Pending" | "Unconfirmed";
  mitreCode?: string;
  confidence: number;
  asset: string;
  skillUsed: string;
  feedbackGiven: boolean;
}

const DECISION_LOGS: DecisionLog[] = [
  {
    id: "log-001",
    timestamp: new Date(Date.now() - 300000).toISOString(),
    trigger: "Unauthorized Modbus Write — FC16 @ Register 40001",
    triggerType: "ML Anomaly",
    reasoning:
      "Random Forest confidence: 94.2%. Feature importance: payload_entropy (0.38), iat_mean (0.31), pkt_size (0.18). Anomaly detected by comparing with 30d baseline. Pattern similar to T0846 (Point & Tag Identification).",
    action: "Investigating",
    outcome: "Pending",
    mitreCode: "T0821",
    confidence: 94.2,
    asset: "PLC-S7-01 (192.168.1.101)",
    skillUsed: "anomaly_detection",
    feedbackGiven: false,
  },
  {
    id: "log-002",
    timestamp: new Date(Date.now() - 900000).toISOString(),
    trigger: "Critical Temperature Setpoint — P4 Pump: 82°C",
    triggerType: "Heuristic",
    reasoning:
      "HAZOP rule HZOP-012 triggered: T_pump > T_baseline+2σ AND flow_FT202 < 0.015. Correlated with setpoint modification from HMI-02 at 10:31:45. SIF PSH-401 will activate at 90°C in ~8 minutes if no intervention.",
    action: "Investigating",
    outcome: "True Positive",
    mitreCode: "T0814",
    confidence: 87.6,
    asset: "Pump Station 4 (192.168.1.54)",
    skillUsed: "incident_response",
    feedbackGiven: true,
  },
  {
    id: "log-003",
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    trigger: "AIT201 Sensor Drift — Value: 0.0019 (Normal: 0.0022)",
    triggerType: "Threshold",
    reasoning:
      "Isolation Forest anomaly score: 0.73 (threshold: 0.75). Below threshold, but Hermes escalated based on correlation with T_env increased by 4°C. Previous operator feedback: AIT201 drift is normal under similar conditions.",
    action: "Ignored",
    outcome: "False Positive",
    confidence: 62.1,
    asset: "Sensor AIT201 (192.168.1.89)",
    skillUsed: "baseline_learning",
    feedbackGiven: true,
  },
  {
    id: "log-004",
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    trigger: "DNP3 Scan — Sequential Register Queries from 10.0.0.50",
    triggerType: "ML Anomaly",
    reasoning:
      "Pattern recognized from Hermes memory: DNP3 sequential scan with IAT < 3ms. Confidence 89.3%. Source IP 10.0.0.50 does not exist in asset registry — unknown device. asset_discovery rule activated.",
    action: "Isolated",
    outcome: "True Positive",
    mitreCode: "T0846",
    confidence: 89.3,
    asset: "Unknown Device (10.0.0.50)",
    skillUsed: "asset_discovery",
    feedbackGiven: true,
  },
  {
    id: "log-005",
    timestamp: new Date(Date.now() - 10800000).toISOString(),
    trigger: "AutoML Model Drift — F1 Score scăzut de la 0.971 la 0.924",
    triggerType: "Threshold",
    reasoning:
      "Model drift detector (ADWIN) detected a significant change in data distribution. The last 500 packets have deviant characteristics compared to the training set. Hermes recommends retraining on recent data.",
    action: "Escalated",
    outcome: "Unconfirmed",
    confidence: 78.4,
    asset: "ML Engine v3.1.0-beta",
    skillUsed: "baseline_learning",
    feedbackGiven: false,
  },
  {
    id: "log-006",
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    trigger: "Modbus Flood — 2,847 req/sec from 192.168.100.22",
    triggerType: "ML Anomaly",
    reasoning:
      "Traffic rate 237× baseline (12 req/sec normal). XGBoost confidence: 98.1%. Packet size constant: 66 bytes (GET request). Source 192.168.100.22 identified as engineer laptop in DMZ zone — possible test or attack.",
    action: "Isolated",
    outcome: "True Positive",
    mitreCode: "T0814",
    confidence: 98.1,
    asset: "PLC-S7-02 (192.168.1.102)",
    skillUsed: "incident_response",
    feedbackGiven: true,
  },
];

const ACTION_COLORS: Record<string, string> = {
  Isolated: "bg-rose-500/10 text-rose-400 border-rose-500/30",
  Ignored: "bg-slate-500/10 text-slate-400 border-slate-500/30",
  Investigating: "bg-amber-500/10 text-amber-400 border-amber-500/30",
  "Auto-Resolved": "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  Escalated: "bg-orange-500/10 text-orange-400 border-orange-500/30",
};

const OUTCOME_COLORS: Record<string, string> = {
  "True Positive": "text-emerald-400",
  "False Positive": "text-rose-400",
  Pending: "text-amber-400 animate-pulse",
  Unconfirmed: "text-slate-400",
};

export default function HermesLogsPage() {
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState<string>("all");
  const [filterOutcome, setFilterOutcome] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = DECISION_LOGS.filter(log => {
    const matchSearch =
      !search ||
      log.trigger.toLowerCase().includes(search.toLowerCase()) ||
      log.asset.toLowerCase().includes(search.toLowerCase()) ||
      log.mitreCode?.toLowerCase().includes(search.toLowerCase());
    const matchAction = filterAction === "all" || log.action === filterAction;
    const matchOutcome =
      filterOutcome === "all" || log.outcome === filterOutcome;
    return matchSearch && matchAction && matchOutcome;
  });

  const stats = {
    total: DECISION_LOGS.length,
    truePositive: DECISION_LOGS.filter(l => l.outcome === "True Positive")
      .length,
    falsePositive: DECISION_LOGS.filter(l => l.outcome === "False Positive")
      .length,
    pending: DECISION_LOGS.filter(l => l.outcome === "Pending").length,
  };

  const precision =
    (stats.truePositive / (stats.truePositive + stats.falsePositive)) * 100;

  return (
    <div className="flex-1 overflow-y-auto pt-4 pb-20 px-4">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Back nav */}
        <div className="flex items-center gap-4">
          <Link href="/hermes">
            <Button
              variant="ghost"
              size="sm"
              className="gap-2 text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Hermes
            </Button>
          </Link>
        </div>

        {/* Header */}
        <div className="relative overflow-hidden rounded-xl border border-indigo-500/20 bg-slate-900/60 p-5 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
              <History className="h-6 w-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-white">
                Hermes Decision Log
              </h1>
              <p className="text-sm text-slate-400">
                Complete chronological log of all Hermes decisions: trigger,
                reasoning, action, outcome, and feedback.
              </p>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">
              Total Decisions
            </p>
            <p className="text-2xl font-bold text-white font-display">
              {stats.total}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-900/60 border border-emerald-500/20">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">
              True Positives
            </p>
            <p className="text-2xl font-bold text-emerald-400 font-display">
              {stats.truePositive}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-900/60 border border-rose-500/20">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">
              False Positives
            </p>
            <p className="text-2xl font-bold text-rose-400 font-display">
              {stats.falsePositive}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-900/60 border border-indigo-500/20">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">
              Precision
            </p>
            <p className="text-2xl font-bold text-indigo-400 font-display">
              {precision.toFixed(0)}%
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              placeholder="Search trigger, asset, MITRE code..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 bg-slate-900/50 border-slate-700"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <span className="flex items-center text-xs text-slate-500 mr-1">
              <Filter className="w-3 h-3 mr-1" /> Action:
            </span>
            {["all", "Isolated", "Investigating", "Ignored", "Escalated"].map(
              a => (
                <Button
                  key={a}
                  variant="outline"
                  size="sm"
                  onClick={() => setFilterAction(a)}
                  className={`text-xs border-slate-700 ${filterAction === a ? "bg-indigo-500/20 border-indigo-500/30 text-indigo-300" : "text-slate-400"}`}
                >
                  {a === "all" ? "All" : a}
                </Button>
              )
            )}
          </div>
        </div>

        {/* Log entries */}
        <div className="space-y-3">
          {filtered.map(log => (
            <Card
              key={log.id}
              className="bg-slate-900/60 border border-slate-800/60 backdrop-blur-sm hover:border-indigo-500/20 transition-all"
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  {/* Timeline dot */}
                  <div className="flex flex-col items-center mt-1 shrink-0">
                    <div
                      className={`h-3 w-3 rounded-full border-2 ${log.outcome === "True Positive" ? "border-emerald-400 bg-emerald-400/30" : log.outcome === "False Positive" ? "border-rose-400 bg-rose-400/30" : "border-amber-400 bg-amber-400/30"}`}
                    />
                    <div
                      className="w-px flex-1 bg-slate-800 mt-1"
                      style={{ minHeight: "20px" }}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${ACTION_COLORS[log.action]}`}
                      >
                        {log.action}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`text-[10px] border-slate-600 ${log.triggerType === "ML Anomaly" ? "text-purple-400" : log.triggerType === "Heuristic" ? "text-cyan-400" : "text-amber-400"}`}
                      >
                        {log.triggerType}
                      </Badge>
                      {log.mitreCode && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-rose-500/30 text-rose-400"
                        >
                          MITRE {log.mitreCode}
                        </Badge>
                      )}
                      <span
                        className={`text-[10px] font-mono font-bold ${OUTCOME_COLORS[log.outcome]}`}
                      >
                        {log.outcome}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-white leading-tight">
                        {log.trigger}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-0.5">
                        <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {format(
                            new Date(log.timestamp),
                            "dd MMM yyyy HH:mm:ss"
                          )}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Asset:{" "}
                          <span className="text-slate-300 font-mono">
                            {log.asset}
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Skill:{" "}
                          <code className="text-indigo-400">
                            {log.skillUsed}
                          </code>
                        </span>
                        <span
                          className={`text-[10px] font-mono ${log.confidence > 90 ? "text-emerald-400" : log.confidence > 75 ? "text-amber-400" : "text-rose-400"}`}
                        >
                          {log.confidence}% conf.
                        </span>
                      </div>
                    </div>

                    {expandedId === log.id && (
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5 mt-2">
                        <p className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <Brain className="w-3 h-3" /> Complete Reasoning Trace
                        </p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {log.reasoning}
                        </p>
                        {log.feedbackGiven && (
                          <p className="text-[10px] text-emerald-400 font-mono mt-2">
                            ✓ Operator feedback recorded — used in learning loop
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      onClick={() =>
                        setExpandedId(expandedId === log.id ? null : log.id)
                      }
                      className="text-[10px] text-slate-500 hover:text-indigo-400 flex items-center gap-1 transition-colors"
                    >
                      {expandedId === log.id ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                      {expandedId === log.id
                        ? "Hide reasoning"
                        : "Show reasoning trace"}
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <History className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No entries found for the selected criteria</p>
          </div>
        )}
      </div>
    </div>
  );
}
