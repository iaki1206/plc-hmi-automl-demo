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
import { trpc } from "@/lib/trpc";
import {
  ShieldAlert,
  AlertTriangle,
  Target,
  Zap,
  Eye,
  Download,
  ChevronDown,
  ChevronUp,
  Filter,
  Info,
} from "lucide-react";
import { toast } from "sonner";

type Severity = "Critical" | "High" | "Medium" | "Low";
type Category = string;

const SEVERITY_COLORS: Record<Severity, string> = {
  Critical: "bg-red-500/20 text-red-400 border-red-500/30",
  High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  Low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

const SUBPROCESS_COLORS: Record<string, string> = {
  P1: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  P2: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  P3: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  P4: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  P5: "bg-red-500/20 text-red-400 border-red-500/30",
  P6: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
};

const SUBPROCESS_LABELS: Record<string, string> = {
  P1: "P1 — Raw Water Storage",
  P2: "P2 — Pre-treatment (UF Feed)",
  P3: "P3 — Ultrafiltration (UF)",
  P4: "P4 — De-chlorination",
  P5: "P5 — Reverse Osmosis (RO)",
  P6: "P6 — Post-treatment",
};

const TACTIC_COLORS: Record<string, string> = {
  "Inhibit Response Function": "bg-red-500/10 text-red-300 border-red-500/20",
  "Impair Process Control":
    "bg-orange-500/10 text-orange-300 border-orange-500/20",
  Evasion: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  Impact: "bg-rose-500/10 text-rose-300 border-rose-500/20",
};

export default function AttackTaxonomy() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<Severity | "All">("All");
  const [filterSubprocess, setFilterSubprocess] = useState<string>("All");
  const [filterCategory, setFilterCategory] = useState<Category | "All">("All");

  const { data: taxonomy, isLoading } = trpc.swat.attackTaxonomy.useQuery();

  const allCategories = taxonomy
    ? Array.from(new Set(taxonomy.map(a => a.category)))
    : [];

  const filtered = (taxonomy ?? []).filter(a => {
    if (filterSeverity !== "All" && a.severity !== filterSeverity) return false;
    if (filterSubprocess !== "All" && a.subprocess !== filterSubprocess)
      return false;
    if (filterCategory !== "All" && a.category !== filterCategory) return false;
    return true;
  });

  const criticalCount = (taxonomy ?? []).filter(
    a => a.severity === "Critical"
  ).length;
  const highCount = (taxonomy ?? []).filter(a => a.severity === "High").length;
  const uniqueTactics = taxonomy
    ? Array.from(new Set(taxonomy.map(a => a.mitreTactic))).length
    : 0;

  const handleExportCSV = () => {
    if (!taxonomy) return;
    const headers = [
      "ID",
      "Name",
      "Category",
      "Subprocess",
      "Target",
      "Duration",
      "Severity",
      "MITRE ID",
      "MITRE Tactic",
      "MITRE Technique",
      "Impact",
      "Detection Feature",
      "Description",
    ];
    const rows = taxonomy.map(a => [
      a.id,
      a.name,
      a.category,
      a.subprocess,
      a.target,
      a.duration,
      a.severity,
      a.mitreId,
      a.mitreTactic,
      a.mitreTechnique,
      a.impact,
      a.detectionFeature,
      `"${a.description.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swat-attack-taxonomy-mitre-ics-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Attack Taxonomy Exported", {
      description: `${taxonomy.length} attacks exported as CSV`,
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            SWaT Attack Taxonomy
          </h1>
          <p className="text-muted-foreground mt-1">
            MITRE ATT&CK for ICS mapping of all 36 SWaT dataset attack scenarios
            with TRK25 detection coverage
          </p>
        </div>
        <div className="flex gap-2">
          <Badge className="bg-red-500/20 text-red-400 border border-red-500/30 text-sm px-3 py-1">
            MITRE ATT&CK ICS v14
          </Badge>
          <Button
            onClick={handleExportCSV}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Total Attacks
                </p>
                <h3 className="text-2xl font-bold font-display text-foreground mt-1">
                  {isLoading ? "—" : (taxonomy?.length ?? 0)}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Documented scenarios
                </p>
              </div>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                <ShieldAlert className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-red-500/20">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Critical Severity
                </p>
                <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                  {isLoading ? "—" : criticalCount}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Immediate physical impact
                </p>
              </div>
              <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                <AlertTriangle className="h-5 w-5 text-red-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-orange-500/20">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  High Severity
                </p>
                <h3 className="text-2xl font-bold font-display text-orange-500 mt-1">
                  {isLoading ? "—" : highCount}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Process disruption
                </p>
              </div>
              <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20">
                <Zap className="h-5 w-5 text-orange-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-purple-500/20">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  MITRE Tactics
                </p>
                <h3 className="text-2xl font-bold font-display text-purple-500 mt-1">
                  {isLoading ? "—" : uniqueTactics}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  ATT&CK ICS tactics
                </p>
              </div>
              <div className="h-10 w-10 rounded-full bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                <Target className="h-5 w-5 text-purple-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MITRE ATT&CK ICS Context */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4 text-primary" />
            MITRE ATT&CK for ICS — System Threat Model Context
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="space-y-2">
              <h4 className="font-semibold text-foreground flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
                Inhibit Response Function
              </h4>
              <p className="text-muted-foreground text-xs">
                Attacks that prevent safety systems from responding to abnormal
                process states. Includes T0832 (Manipulation of Control) and
                T0814 (Denial of Control). Directly relevant to Hermes safety
                interlock bypass scenarios.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-foreground flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-orange-500 inline-block"></span>
                Impair Process Control
              </h4>
              <p className="text-muted-foreground text-xs">
                Attacks that manipulate control logic or inject unauthorised
                commands via industrial protocols (Modbus TCP, EtherNet/IP).
                Maps to T0855 (Unauthorized Command Message) — a core threat to
                Modbus-based control systems.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-foreground flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-purple-500 inline-block"></span>
                Evasion
              </h4>
              <p className="text-muted-foreground text-xs">
                Attacks designed to bypass detection systems, including replay
                attacks (T0859) and spoofed reporting messages (T0856). Directly
                motivates the adversarial robustness evaluation through FGSM/PGD
                adversarial testing.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">Filter:</span>

        <div className="flex gap-1 flex-wrap">
          {(["All", "Critical", "High", "Medium"] as const).map(s => (
            <button
              key={s}
              onClick={() => setFilterSeverity(s)}
              className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                filterSeverity === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex gap-1 flex-wrap">
          {["All", "P1", "P2", "P3", "P4", "P5", "P6"].map(sp => (
            <button
              key={sp}
              onClick={() => setFilterSubprocess(sp)}
              className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                filterSubprocess === sp
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {sp}
            </button>
          ))}
        </div>

        <div className="flex gap-1 flex-wrap">
          {["All", ...allCategories].map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                filterCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <span className="text-xs text-muted-foreground ml-auto">
          Showing {filtered.length} of {taxonomy?.length ?? 0} attacks
        </span>
      </div>

      {/* Attack Cards */}
      {isLoading ? (
        <div className="flex items-center justify-center h-32 text-muted-foreground">
          Loading attack taxonomy...
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(attack => (
            <Card
              key={attack.id}
              className={`bg-card/50 backdrop-blur-sm border-border/50 cursor-pointer transition-all duration-200 hover:border-primary/30 ${
                expandedId === attack.id ? "border-primary/40" : ""
              }`}
              onClick={() =>
                setExpandedId(expandedId === attack.id ? null : attack.id)
              }
            >
              <CardContent className="p-4">
                {/* Collapsed Row */}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-mono text-xs text-muted-foreground w-8">
                    {attack.id}
                  </span>

                  <Badge
                    className={`text-xs border ${SEVERITY_COLORS[attack.severity as Severity] ?? ""}`}
                  >
                    {attack.severity}
                  </Badge>

                  <Badge
                    className={`text-xs border ${SUBPROCESS_COLORS[attack.subprocess] ?? ""}`}
                  >
                    {attack.subprocess}
                  </Badge>

                  <span className="font-semibold text-foreground text-sm flex-1 min-w-0">
                    {attack.name}
                  </span>

                  <Badge
                    variant="outline"
                    className="text-xs text-muted-foreground hidden md:flex"
                  >
                    {attack.category}
                  </Badge>

                  <Badge
                    className={`text-xs border hidden md:flex ${TACTIC_COLORS[attack.mitreTactic] ?? "bg-muted/20 text-muted-foreground border-border"}`}
                  >
                    {attack.mitreId}
                  </Badge>

                  {/* TRK25 feature IDs preview — shown on large screens */}
                  {(attack as any).trk25Features && (
                    <div className="hidden xl:flex gap-1">
                      {((attack as any).trk25Features as string[])
                        .slice(0, 2)
                        .map((fid: string) => (
                          <Badge
                            key={fid}
                            className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono px-1 py-0"
                          >
                            {fid}
                          </Badge>
                        ))}
                    </div>
                  )}

                  <span className="text-xs text-muted-foreground hidden lg:block w-16 text-right">
                    {attack.duration}
                  </span>

                  {expandedId === attack.id ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  )}
                </div>

                {/* Expanded Detail */}
                {expandedId === attack.id && (
                  <div className="mt-4 pt-4 border-t border-border space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                            Description
                          </p>
                          <p className="text-sm text-foreground">
                            {attack.description}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                            Physical Impact
                          </p>
                          <p className="text-sm text-red-400">
                            {attack.impact}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                            Target Sensor/Actuator
                          </p>
                          <div className="flex gap-2 flex-wrap">
                            {attack.target.split("+").map(t => (
                              <Badge
                                key={t}
                                variant="outline"
                                className="font-mono text-xs text-primary border-primary/30"
                              >
                                {t}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                            Subprocess
                          </p>
                          <Badge
                            className={`text-xs border ${SUBPROCESS_COLORS[attack.subprocess] ?? ""}`}
                          >
                            {SUBPROCESS_LABELS[attack.subprocess] ??
                              attack.subprocess}
                          </Badge>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/20 space-y-2">
                          <p className="text-xs font-semibold text-purple-400 uppercase tracking-wide flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            MITRE ATT&CK for ICS
                          </p>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <p className="text-muted-foreground">
                                Technique ID
                              </p>
                              <p className="font-mono font-bold text-purple-400">
                                {attack.mitreId}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Tactic</p>
                              <p className="font-semibold text-foreground">
                                {attack.mitreTactic}
                              </p>
                            </div>
                            <div className="col-span-2">
                              <p className="text-muted-foreground">Technique</p>
                              <p className="font-semibold text-foreground">
                                {attack.mitreTechnique}
                              </p>
                            </div>
                          </div>
                          <a
                            href={`https://attack.mitre.org/techniques/${attack.mitreId}/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                            onClick={e => e.stopPropagation()}
                          >
                            <Eye className="h-3 w-3" />
                            View on MITRE ATT&CK
                          </a>
                        </div>

                        <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wide flex items-center gap-1">
                            <Eye className="h-3 w-3" />
                            TRK25 Detection Features
                          </p>
                          {/* Feature ID badges from trk25Features array */}
                          {(attack as any).trk25Features && (
                            <div className="flex flex-wrap gap-1 mb-1">
                              {((attack as any).trk25Features as string[]).map(
                                (fid: string) => (
                                  <Badge
                                    key={fid}
                                    className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono px-1.5 py-0"
                                  >
                                    {fid}
                                  </Badge>
                                )
                              )}
                            </div>
                          )}
                          <p className="text-xs text-foreground leading-relaxed">
                            {attack.detectionFeature}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            These TRK25 protocol-agnostic features detect this
                            attack without protocol-specific signatures,
                            demonstrating cross-protocol generalisation
                            capability.
                          </p>
                        </div>

                        <div className="flex gap-2 text-xs">
                          <div className="flex-1 p-2 rounded bg-muted/30 border border-border">
                            <p className="text-muted-foreground">Duration</p>
                            <p className="font-semibold text-foreground">
                              {attack.duration}
                            </p>
                          </div>
                          <div className="flex-1 p-2 rounded bg-muted/30 border border-border">
                            <p className="text-muted-foreground">Category</p>
                            <p className="font-semibold text-foreground">
                              {attack.category}
                            </p>
                          </div>
                          <div className="flex-1 p-2 rounded bg-muted/30 border border-border">
                            <p className="text-muted-foreground">Severity</p>
                            <p
                              className={`font-semibold ${attack.severity === "Critical" ? "text-red-400" : "text-orange-400"}`}
                            >
                              {attack.severity}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* TRK25 Coverage Heatmap */}
      {taxonomy && taxonomy.length > 0 && (
        <TRK25CoverageHeatmap taxonomy={taxonomy} />
      )}
    </div>
  );
}

// ─── TRK25 Coverage Heatmap Component ────────────────────────────────────────

const SUBPROCESSES = ["P1", "P2", "P3", "P4", "P5", "P6"];
const SUBPROCESS_NAMES: Record<string, string> = {
  P1: "P1 Raw Water",
  P2: "P2 Pre-treatment",
  P3: "P3 UF Filtration",
  P4: "P4 RO Feed",
  P5: "P5 RO Process",
  P6: "P6 Product Water",
};

// TRK25 feature short labels (F1–F25)
const TRK25_LABELS: Record<string, string> = {
  F1: "IAT Mean",
  F2: "IAT Std",
  F3: "IAT Skew",
  F4: "Pkt Rate",
  F5: "Burst Cnt",
  F6: "Payload Mean",
  F7: "Payload Std",
  F8: "Bytes/s",
  F9: "Entropy",
  F10: "Pkt Size Ratio",
  F11: "Uniq Src IPs",
  F12: "Uniq Dst Ports",
  F13: "Conn Dur Mean",
  F14: "Req/Resp Ratio",
  F15: "Retransmit Rate",
  F16: "Fn Code Freq",
  F17: "Ctrl Cmd Freq",
  F18: "Act State Chg",
  F19: "Polling Interval",
  F20: "Proto Dev Score",
  F21: "Flow Rate Mean",
  F22: "Flow Rate Std",
  F23: "Anomaly Score",
  F24: "Resp Time Mean",
  F25: "Cmd Resp Ratio",
};

const ALL_FEATURE_IDS = Object.keys(TRK25_LABELS); // F1..F25

function TRK25CoverageHeatmap({
  taxonomy,
}: {
  taxonomy: Array<{ subprocess: string; trk25Features?: string[] }>;
}) {
  // Build matrix: subprocess → featureId → count
  const matrix: Record<string, Record<string, number>> = {};
  for (const sp of SUBPROCESSES) {
    matrix[sp] = {};
    for (const fid of ALL_FEATURE_IDS) matrix[sp][fid] = 0;
  }
  for (const attack of taxonomy) {
    const sp = attack.subprocess;
    if (!SUBPROCESSES.includes(sp)) continue;
    for (const fid of attack.trk25Features ?? []) {
      if (matrix[sp][fid] !== undefined) matrix[sp][fid]++;
    }
  }

  // Max count for colour scaling
  const maxCount = Math.max(
    1,
    ...SUBPROCESSES.flatMap(sp => ALL_FEATURE_IDS.map(fid => matrix[sp][fid]))
  );

  // Colour intensity based on count
  const cellColor = (count: number) => {
    if (count === 0) return "bg-muted/20 text-muted-foreground/30";
    const intensity = count / maxCount;
    if (intensity >= 0.8) return "bg-emerald-500/80 text-white font-bold";
    if (intensity >= 0.5)
      return "bg-emerald-500/50 text-emerald-200 font-semibold";
    if (intensity >= 0.25) return "bg-emerald-500/30 text-emerald-300";
    return "bg-emerald-500/15 text-emerald-400/70";
  };

  // Feature coverage totals (how many attacks each feature covers across all subprocesses)
  const featureTotals: Record<string, number> = {};
  for (const fid of ALL_FEATURE_IDS) {
    featureTotals[fid] = SUBPROCESSES.reduce(
      (sum, sp) => sum + matrix[sp][fid],
      0
    );
  }
  // Sort features by total coverage descending
  const sortedFeatures = [...ALL_FEATURE_IDS].sort(
    (a, b) => featureTotals[b] - featureTotals[a]
  );

  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-4 w-4 text-primary" />
          TRK25 Feature Coverage Heatmap — P1–P6 × All 25 Features
        </CardTitle>
        <CardDescription>
          Number of SWaT attacks per subprocess detected by each TRK25 feature.
          Darker green = more attacks covered. Features sorted by total
          cross-subprocess coverage (left = highest).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left py-2 pr-3 text-muted-foreground font-medium w-32 sticky left-0 bg-card/80 backdrop-blur-sm z-10">
                  Subprocess
                </th>
                {sortedFeatures.map(fid => (
                  <th
                    key={fid}
                    className="text-center pb-2 px-0.5"
                    style={{ minWidth: 36 }}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="font-mono text-primary font-bold">
                        {fid}
                      </span>
                      <span
                        className="text-muted-foreground/70 font-normal"
                        style={{
                          fontSize: 9,
                          writingMode: "vertical-rl",
                          transform: "rotate(180deg)",
                          height: 56,
                          lineHeight: 1,
                        }}
                      >
                        {TRK25_LABELS[fid]}
                      </span>
                    </div>
                  </th>
                ))}
                <th className="text-center py-2 px-2 text-muted-foreground font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {SUBPROCESSES.map(sp => {
                const rowTotal = ALL_FEATURE_IDS.reduce(
                  (sum, fid) => sum + matrix[sp][fid],
                  0
                );
                return (
                  <tr key={sp} className="border-t border-border/30">
                    <td className="py-1.5 pr-3 sticky left-0 bg-card/80 backdrop-blur-sm z-10">
                      <Badge
                        className={`text-xs border ${SUBPROCESS_COLORS[sp] ?? ""} w-full justify-center`}
                      >
                        {SUBPROCESS_NAMES[sp]}
                      </Badge>
                    </td>
                    {sortedFeatures.map(fid => {
                      const count = matrix[sp][fid];
                      return (
                        <td key={fid} className="text-center px-0.5 py-1">
                          <div
                            className={`rounded text-center mx-auto flex items-center justify-center font-mono ${cellColor(count)}`}
                            style={{ width: 28, height: 24, fontSize: 10 }}
                            title={`${sp} × ${fid} (${TRK25_LABELS[fid]}): ${count} attack${count !== 1 ? "s" : ""}`}
                          >
                            {count > 0 ? count : ""}
                          </div>
                        </td>
                      );
                    })}
                    <td className="text-center px-2 py-1">
                      <span className="font-bold text-foreground">
                        {rowTotal}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {/* Footer: feature totals */}
              <tr className="border-t-2 border-border/60">
                <td className="py-1.5 pr-3 sticky left-0 bg-card/80 backdrop-blur-sm z-10 text-muted-foreground font-semibold">
                  Coverage
                </td>
                {sortedFeatures.map(fid => (
                  <td key={fid} className="text-center px-0.5 py-1">
                    <span className="font-bold text-primary text-xs">
                      {featureTotals[fid]}
                    </span>
                  </td>
                ))}
                <td className="text-center px-2 py-1">
                  <span className="font-bold text-primary">
                    {taxonomy.length}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            Coverage intensity:
          </span>
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded bg-muted/20 border border-border/30" />
            <span>0 attacks</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded bg-emerald-500/15" />
            <span>1 attack</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded bg-emerald-500/30" />
            <span>2 attacks</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded bg-emerald-500/50" />
            <span>3–4 attacks</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded bg-emerald-500/80" />
            <span>5+ attacks</span>
          </div>
          <span className="ml-auto text-muted-foreground/60">
            Hover cells for details · {taxonomy.length} attacks · 25 TRK25
            features · 6 subprocesses
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
