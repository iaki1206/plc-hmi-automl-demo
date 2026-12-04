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
  Brain,
  Search,
  Filter,
  Tag,
  Clock,
  ChevronRight,
  ArrowLeft,
  Network,
  Zap,
  Shield,
  Database,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";

interface MemoryPattern {
  id: string;
  type: "rule" | "pattern" | "decision" | "baseline";
  title: string;
  description: string;
  confidence: number;
  occurrences: number;
  lastSeen: string;
  tags: string[];
  source: "ML" | "Heuristic" | "Operator";
  status: "active" | "deprecated";
}

const MEMORY_PATTERNS: MemoryPattern[] = [
  {
    id: "pat-001",
    type: "pattern",
    title: "Modbus Scan Pattern — T0846",
    description:
      "Modbus FC3/FC16 query sequence with inter-arrival time < 5ms and sequential register addressing. Characteristic for automated scanners or network reconnaissance. Detected based on 47 confirmed incidents.",
    confidence: 94.2,
    occurrences: 247,
    lastSeen: new Date(Date.now() - 3600000).toISOString(),
    tags: ["Modbus", "Reconnaissance", "T0846", "ML"],
    source: "ML",
    status: "active",
  },
  {
    id: "pat-002",
    type: "rule",
    title: "Setpoint Anomaly Rule — Pump Station 4",
    description:
      "Pump P-4 temperature exceeding 75°C (baseline: 68°C ± 2°C) correlated with reduced flow FT-202 < 0.015 m³/s. Rule extracted from HAZOP mapping. SIF PSH-401 activates at 90°C.",
    confidence: 97.8,
    occurrences: 12,
    lastSeen: new Date(Date.now() - 900000).toISOString(),
    tags: ["HAZOP", "Safety", "T0814", "Physical Process"],
    source: "Heuristic",
    status: "active",
  },
  {
    id: "pat-003",
    type: "decision",
    title: "Operator Feedback: False Positive — AIT201 Drift",
    description:
      "Normal drift of AIT201 sensor (±3.5%) incorrectly classified as anomaly by the Isolation Forest model. Operator flagged as False Positive. Hermes updated the threshold for this sensor from σ=2.5 to σ=3.8.",
    confidence: 88.1,
    occurrences: 8,
    lastSeen: new Date(Date.now() - 86400000).toISOString(),
    tags: ["False Positive", "Operator Feedback", "AIT201", "Learning"],
    source: "Operator",
    status: "active",
  },
  {
    id: "pat-004",
    type: "baseline",
    title: "Baseline Normal — Modbus TCP Port 502",
    description:
      "Normal Modbus traffic profile: IAT=12ms ± 3ms, payload entropy=[2.1-2.8] bits, packet size=[66-98] bytes, predominant functions: FC3(42%), FC16(31%), FC1(27%). Calculated over 30 days of normal data.",
    confidence: 99.1,
    occurrences: 946722,
    lastSeen: new Date(Date.now() - 1800000).toISOString(),
    tags: ["Baseline", "Modbus", "Normal Profile", "HAI 21.03"],
    source: "ML",
    status: "active",
  },
  {
    id: "pat-005",
    type: "pattern",
    title: "DNP3 Replay Attack Pattern — T0830",
    description:
      "DNP3 packets with unusually incremented sequence numbers (jump > 50) and double the timestamp of the previous session. Pattern consistent with replay attacks. Detected in 3 adversarial training sessions.",
    confidence: 78.4,
    occurrences: 15,
    lastSeen: new Date(Date.now() - 172800000).toISOString(),
    tags: ["DNP3", "Replay", "T0830", "Adversarial"],
    source: "ML",
    status: "active",
  },
  {
    id: "pat-006",
    type: "rule",
    title: "IEC 62443 Zone Crossing — Deprecated",
    description:
      "Cross-zone communication (IT→OT) detection rule based on subnet classification. Replaced by more precise rule based on protocol fingerprinting.",
    confidence: 61.2,
    occurrences: 3,
    lastSeen: new Date(Date.now() - 864000000).toISOString(),
    tags: ["IEC 62443", "Zone", "Deprecated"],
    source: "Heuristic",
    status: "deprecated",
  },
];

const TYPE_COLORS = {
  rule: "border-cyan-500/30 text-cyan-400 bg-cyan-500/10",
  pattern: "border-purple-500/30 text-purple-400 bg-purple-500/10",
  decision: "border-amber-500/30 text-amber-400 bg-amber-500/10",
  baseline: "border-emerald-500/30 text-emerald-400 bg-emerald-500/10",
};

const TYPE_LABELS = {
  rule: "HAZOP Rule",
  pattern: "ML Pattern",
  decision: "Operator Feedback",
  baseline: "Baseline Profile",
};

export default function HermesMemoryPage() {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<
    "all" | "rule" | "pattern" | "decision" | "baseline"
  >("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = MEMORY_PATTERNS.filter(p => {
    const matchSearch =
      !search ||
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase()) ||
      p.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
    const matchType = filterType === "all" || p.type === filterType;
    return matchSearch && matchType;
  });

  const stats = {
    total: MEMORY_PATTERNS.length,
    active: MEMORY_PATTERNS.filter(p => p.status === "active").length,
    patterns: MEMORY_PATTERNS.filter(p => p.type === "pattern").length,
    rules: MEMORY_PATTERNS.filter(p => p.type === "rule").length,
  };

  return (
    <div className="flex-1 overflow-y-auto pt-4 pb-20 px-4">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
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

        <div className="relative overflow-hidden rounded-xl border border-indigo-500/20 bg-slate-900/60 p-5 backdrop-blur-xl">
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-indigo-500/8 blur-[80px]" />
          <div className="relative flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
              <Brain className="h-6 w-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-white">
                Hermes Memory Browser
              </h1>
              <p className="text-sm text-slate-400">
                Visualization of everything Hermes has "learned": extracted
                rules, ML patterns, operator feedback, baseline profiles.
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              label: "Total Memories",
              value: stats.total,
              color: "text-white",
              icon: Database,
            },
            {
              label: "Active",
              value: stats.active,
              color: "text-emerald-400",
              icon: TrendingUp,
            },
            {
              label: "ML Patterns",
              value: stats.patterns,
              color: "text-purple-400",
              icon: Zap,
            },
            {
              label: "HAZOP Rules",
              value: stats.rules,
              color: "text-cyan-400",
              icon: Shield,
            },
          ].map(({ label, value, color, icon: Icon }) => (
            <div
              key={label}
              className="p-4 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-3"
            >
              <div className="h-8 w-8 rounded-lg bg-white/5 flex items-center justify-center">
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                  {label}
                </p>
                <p className={`text-xl font-bold font-display ${color}`}>
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              placeholder="Search memory... (pattern, tag, keyword)"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 bg-slate-900/50 border-slate-700"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {(["all", "pattern", "rule", "decision", "baseline"] as const).map(
              type => (
                <Button
                  key={type}
                  variant="outline"
                  size="sm"
                  onClick={() => setFilterType(type)}
                  className={`text-xs capitalize border-slate-700 ${filterType === type ? "bg-indigo-500/20 border-indigo-500/30 text-indigo-300" : "text-slate-400 hover:text-slate-300"}`}
                >
                  {type === "all" ? "All" : TYPE_LABELS[type]}
                </Button>
              )
            )}
          </div>
        </div>

        {/* Memory Cards */}
        <div className="space-y-3">
          {filtered.map(pattern => (
            <Card
              key={pattern.id}
              className={`border backdrop-blur-sm transition-all hover:border-opacity-60 ${pattern.status === "deprecated" ? "opacity-50 bg-slate-900/30 border-slate-800/40" : "bg-slate-900/60 border-indigo-500/15"}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${TYPE_COLORS[pattern.type]}`}
                      >
                        {TYPE_LABELS[pattern.type]}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${pattern.source === "ML" ? "border-purple-500/30 text-purple-400" : pattern.source === "Operator" ? "border-amber-500/30 text-amber-400" : "border-cyan-500/30 text-cyan-400"}`}
                      >
                        {pattern.source}
                      </Badge>
                      {pattern.status === "deprecated" && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-slate-600 text-slate-500"
                        >
                          DEPRECATED
                        </Badge>
                      )}
                    </div>

                    <h3 className="font-semibold text-white text-sm leading-tight">
                      {pattern.title}
                    </h3>

                    <p
                      className={`text-xs text-slate-400 leading-relaxed ${expandedId === pattern.id ? "" : "line-clamp-2"}`}
                    >
                      {pattern.description}
                    </p>

                    <button
                      onClick={() =>
                        setExpandedId(
                          expandedId === pattern.id ? null : pattern.id
                        )
                      }
                      className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                      {expandedId === pattern.id ? "Collapse" : "Read more"}
                      <ChevronRight
                        className={`w-3 h-3 transition-transform ${expandedId === pattern.id ? "rotate-90" : ""}`}
                      />
                    </button>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5">
                      {pattern.tags.map(tag => (
                        <span
                          key={tag}
                          className="flex items-center gap-1 text-[10px] font-mono text-slate-500 bg-white/5 border border-white/10 px-2 py-0.5 rounded"
                        >
                          <Tag className="w-2.5 h-2.5" /> {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-2">
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                        Confidence
                      </p>
                      <p
                        className={`text-lg font-bold font-mono ${pattern.confidence > 90 ? "text-emerald-400" : pattern.confidence > 75 ? "text-amber-400" : "text-rose-400"}`}
                      >
                        {pattern.confidence}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                        Occurrences
                      </p>
                      <p className="text-sm font-bold text-white font-mono">
                        {pattern.occurrences.toLocaleString("en-GB")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider flex items-center gap-1 justify-end">
                        <Clock className="w-2.5 h-2.5" /> Last Seen
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {format(new Date(pattern.lastSeen), "dd MMM HH:mm")}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <Brain className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No results found for "{search}"</p>
          </div>
        )}
      </div>
    </div>
  );
}
