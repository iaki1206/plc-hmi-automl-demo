import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertCircle, FileSpreadsheet, Download, RefreshCw, BarChart3, FlaskConical, Play, Plus, Trash2, ArrowUpDown, Beaker, Copy, Table2, Clock, CheckCircle2, PlayCircle, FileJson, FileText, Check, Zap, Activity, Loader2, Printer, ChevronRight, ChevronDown, TrendingUp, TrendingDown, Layers } from "lucide-react";
import { toast } from "sonner";

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
type RunRow = {
  id: number; runNumber: number; algorithm: string;
  accuracy: number | null; precision: number | null; recall: number | null;
  f1Score: number | null; rocAuc: number | null; falsePositiveRate: number | null;
  tp: number | null; fp: number | null; tn: number | null; fn: number | null;
  durationSeconds: number | null; notes: string | null;
  featureImportance: { feature: string; importance: number }[] | null;
  hyperparams: Record<string, unknown> | null;
  dataSources: { type: string; label: string; rows: number }[] | null;
  startedAt: Date; completedAt: Date | null;
  status: string;
};

type ExperimentRow = {
  id: number; name: string; description: string | null; datasetTag: string | null;
  status: string; runCount: number; bestF1: number | null; bestAuc: number | null;
  bestAccuracy: number | null; notes: string | null; createdAt: Date; updatedAt: Date;
};

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
function pct(v: number | null | undefined) {
  if (v == null) return "—";
  return (v * 100).toFixed(2) + "%";
}
function fmt(v: number | null | undefined, decimals = 4) {
  if (v == null) return "—";
  return v.toFixed(decimals);
}
function statusBadge(status: string) {
  if (status === "active")    return <Badge className="badge-ok text-xs">Active</Badge>;
  if (status === "completed") return <Badge className="badge-medium text-xs">Completed</Badge>;
  if (status === "archived")  return <Badge className="bg-muted/40 text-muted-foreground text-xs">Archived</Badge>;
  return <Badge className="text-xs">{status}</Badge>;
}

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
function RunDetail({ run }: { run: RunRow }) {
  const [copied, setCopied] = useState(false);
  const jsonStr = JSON.stringify({
    runId: run.id, runNumber: run.runNumber, algorithm: run.algorithm,
    hyperparams: run.hyperparams,
    metrics: { accuracy: run.accuracy, precision: run.precision, recall: run.recall, f1Score: run.f1Score, rocAuc: run.rocAuc, falsePositiveRate: run.falsePositiveRate },
    confusionMatrix: { tp: run.tp, fp: run.fp, tn: run.tn, fn: run.fn },
    featureImportance: run.featureImportance,
    dataSources: run.dataSources,
    durationSeconds: run.durationSeconds,
    notes: run.notes,
  }, null, 2);

  function copyClip() {
    navigator.clipboard.writeText(jsonStr).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  function downloadJson() {
    const blob = new Blob([jsonStr], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `run-${run.runNumber}.json`; a.click();
  }
  function downloadCsv() {
    const rows = [
      ["run_number", "algorithm", "accuracy", "precision", "recall", "f1_score", "roc_auc", "fpr", "tp", "fp", "tn", "fn", "duration_s"],
      [run.runNumber, run.algorithm, run.accuracy ?? "", run.precision ?? "", run.recall ?? "", run.f1Score ?? "", run.rocAuc ?? "", run.falsePositiveRate ?? "", run.tp ?? "", run.fp ?? "", run.tn ?? "", run.fn ?? "", run.durationSeconds ?? ""],
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `run-${run.runNumber}.csv`; a.click();
  }

  return (
    <div className="bg-background/40 border border-border/30 rounded-lg p-4 mt-2 space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground">Run #{run.runNumber}</span>
          <span className="text-xs font-semibold text-foreground">{run.algorithm}</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={copyClip}>
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy JSON"}
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={downloadJson}>
            <FileJson className="h-3 w-3" /> JSON
          </Button>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={downloadCsv}>
            <FileText className="h-3 w-3" /> CSV
          </Button>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        {[
          { label: "Accuracy",  value: pct(run.accuracy),  color: "text-emerald-400" },
          { label: "F1 Score",  value: pct(run.f1Score),   color: "text-blue-400" },
          { label: "Precision", value: pct(run.precision), color: "text-cyan-400" },
          { label: "Recall",    value: pct(run.recall),    color: "text-amber-400" },
          { label: "AUC-ROC",   value: fmt(run.rocAuc),    color: "text-purple-400" },
          { label: "FPR",       value: pct(run.falsePositiveRate), color: "text-red-400" },
        ].map(m => (
          <div key={m.label} className="bg-card/40 rounded p-2 text-center">
            <div className={`text-base font-bold font-mono ${m.color}`}>{m.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{m.label}</div>
          </div>
        ))}
      </div>

      {/* Confusion matrix */}
      {run.tp != null && (
        <div>
          <p className="text-xs text-muted-foreground mb-2 font-semibold uppercase tracking-wider">Confusion Matrix</p>
          <div className="grid grid-cols-2 gap-1 max-w-[200px]">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded p-2 text-center">
              <div className="text-sm font-bold text-emerald-400">{run.tp?.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">TP</div>
            </div>
            <div className="bg-red-500/10 border border-red-500/20 rounded p-2 text-center">
              <div className="text-sm font-bold text-red-400">{run.fp?.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">FP</div>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded p-2 text-center">
              <div className="text-sm font-bold text-amber-400">{run.fn?.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">FN</div>
            </div>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded p-2 text-center">
              <div className="text-sm font-bold text-blue-400">{run.tn?.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">TN</div>
            </div>
          </div>
        </div>
      )}

      {/* Hyperparams */}
      {run.hyperparams && Object.keys(run.hyperparams).length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wider">Hyperparameters</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(run.hyperparams).map(([k, v]) => (
              <span key={k} className="text-xs font-mono bg-muted/30 border border-border/30 rounded px-2 py-0.5">
                <span className="text-muted-foreground">{k}=</span><span className="text-foreground">{String(v)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Feature importance */}
      {run.featureImportance && run.featureImportance.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-2 font-semibold uppercase tracking-wider">Top Feature Importance</p>
          <div className="space-y-1">
            {run.featureImportance.slice(0, 5).map((fi, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-5 text-right">{i + 1}.</span>
                <div className="flex-1 bg-muted/20 rounded-full h-4 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
                    style={{ width: `${(fi.importance * 100 / (run.featureImportance![0]?.importance ?? 1)).toFixed(1)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-foreground w-12 text-right">{(fi.importance * 100).toFixed(2)}%</span>
                <span className="text-xs text-muted-foreground truncate max-w-[180px]">{fi.feature}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Data sources */}
      {run.dataSources && run.dataSources.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wider">Data Sources</p>
          <div className="space-y-1">
            {run.dataSources.map((ds, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="font-mono bg-primary/10 text-primary rounded px-1.5 py-0.5 uppercase">{ds.type}</span>
                <span className="text-foreground">{ds.label}</span>
                <span className="text-muted-foreground ml-auto">{ds.rows.toLocaleString()} rows</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {run.notes && (
        <p className="text-xs text-muted-foreground italic border-l-2 border-border/40 pl-3">{run.notes}</p>
      )}

      {run.durationSeconds != null && (
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="h-3 w-3" /> Training duration: {run.durationSeconds}s
        </p>
      )}
    </div>
  );
}

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
function ExperimentCard({
  exp, onDelete, onExport,
}: {
  exp: ExperimentRow;
  onDelete: (id: number) => void;
  onExport: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detail = trpc.mlExperiments.getById.useQuery(
    { id: exp.id },
    { enabled: expanded, staleTime: 30_000 }
  );

  function handlePdfExport(experiment: ExperimentRow, runs: RunRow[]) {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Experiment Report — ${experiment.name}</title>
<style>
  body { font-family: 'Times New Roman', serif; font-size: 11pt; color: #111; margin: 2cm; }
  h1 { font-size: 16pt; text-align: center; margin-bottom: 4pt; }
  h2 { font-size: 12pt; border-bottom: 1px solid #999; padding-bottom: 2pt; margin-top: 18pt; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 8pt; }
  th { background: #f0f0f0; border: 1px solid #ccc; padding: 4pt 6pt; text-align: left; }
  td { border: 1px solid #ddd; padding: 3pt 6pt; }
  .meta { font-size: 9pt; color: #555; text-align: center; margin-bottom: 12pt; }
  .badge { display: inline-block; background: #e8f4fd; border: 1px solid #b3d9f5; border-radius: 3px; padding: 1pt 4pt; font-size: 8pt; }
  @media print { body { margin: 1.5cm; } }
</style>
</head>
<body>
<h1>ML Experiment Report: ${experiment.name}</h1>
<p class="meta">Generated: ${new Date().toISOString()} &nbsp;|&nbsp; Status: <span class="badge">${experiment.status}</span> &nbsp;|&nbsp; Runs: ${experiment.runCount}</p>
${experiment.description ? `<p>${experiment.description}</p>` : ''}
<h2>Run Metrics Summary</h2>
<table>
  <thead><tr><th>#</th><th>Algorithm</th><th>Accuracy</th><th>F1</th><th>Precision</th><th>Recall</th><th>AUC-ROC</th><th>FPR</th><th>TP</th><th>FP</th><th>TN</th><th>FN</th><th>Duration (s)</th></tr></thead>
  <tbody>
    ${runs.map(r => `<tr>
      <td>${r.runNumber}</td><td>${r.algorithm}</td>
      <td>${r.accuracy != null ? (r.accuracy*100).toFixed(2)+'%' : '—'}</td>
      <td>${r.f1Score != null ? (r.f1Score*100).toFixed(2)+'%' : '—'}</td>
      <td>${r.precision != null ? (r.precision*100).toFixed(2)+'%' : '—'}</td>
      <td>${r.recall != null ? (r.recall*100).toFixed(2)+'%' : '—'}</td>
      <td>${r.rocAuc != null ? r.rocAuc.toFixed(4) : '—'}</td>
      <td>${r.falsePositiveRate != null ? (r.falsePositiveRate*100).toFixed(2)+'%' : '—'}</td>
      <td>${r.tp ?? '—'}</td><td>${r.fp ?? '—'}</td><td>${r.tn ?? '—'}</td><td>${r.fn ?? '—'}</td>
      <td>${r.durationSeconds ?? '—'}</td>
    </tr>`).join('')}
  </tbody>
</table>
${runs.some(r => r.hyperparams && Object.keys(r.hyperparams).length > 0) ? `
<h2>Hyperparameter Snapshots</h2>
<table><thead><tr><th>#</th><th>Algorithm</th><th>Hyperparameters</th></tr></thead><tbody>
${runs.filter(r => r.hyperparams).map(r => `<tr><td>${r.runNumber}</td><td>${r.algorithm}</td><td><code>${JSON.stringify(r.hyperparams)}</code></td></tr>`).join('')}
</tbody></table>` : ''}
${runs.some(r => r.featureImportance && r.featureImportance.length > 0) ? `
<h2>Feature Importance (Top 5 per Run)</h2>
<table><thead><tr><th>Run #</th><th>Feature</th><th>Importance</th></tr></thead><tbody>
${runs.filter(r => r.featureImportance).flatMap(r => (r.featureImportance ?? []).slice(0,5).map(fi => `<tr><td>${r.runNumber}</td><td>${fi.feature}</td><td>${(fi.importance*100).toFixed(3)}%</td></tr>`)).join('')}
</tbody></table>` : ''}
<p style="margin-top:24pt; font-size:8pt; color:#888;">NeoFlame ICS Security Platform — ML Experiments Module</p>
</body></html>`;
    const win = window.open('', '_blank');
    if (!win) { toast.error('Popup blocked — allow popups for this site'); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  }

  return (
    <Card className="bg-card/50 border-border/40">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base font-semibold truncate">{exp.name}</CardTitle>
              {statusBadge(exp.status)}
              <Badge
                variant="outline"
                className="text-xs font-mono bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
                title={`Citable as: NeoFlame Exp-${exp.id} v${exp.id}.${exp.runCount}`}
              >
                v{exp.id}.{exp.runCount}
              </Badge>
              {exp.datasetTag && (
                <Badge variant="outline" className="text-xs font-mono">{exp.datasetTag}</Badge>
              )}
            </div>
            {exp.description && (
              <CardDescription className="mt-1 text-xs line-clamp-2">{exp.description}</CardDescription>
            )}
          </div>
          <div className="flex gap-1 shrink-0">
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Export manifest"
              onClick={() => onExport(exp.id)}>
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-400 hover:text-red-300"
              title="Delete experiment" onClick={() => onDelete(exp.id)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Summary metrics */}
        <div className="flex gap-4 mt-3 flex-wrap">
          <div className="text-center">
            <div className="text-lg font-bold font-mono text-blue-400">{exp.runCount}</div>
            <div className="text-xs text-muted-foreground">Runs</div>
          </div>
          {exp.bestF1 != null && (
            <div className="text-center">
              <div className="text-lg font-bold font-mono text-emerald-400">{pct(exp.bestF1)}</div>
              <div className="text-xs text-muted-foreground">Best F1</div>
            </div>
          )}
          {exp.bestAuc != null && (
            <div className="text-center">
              <div className="text-lg font-bold font-mono text-purple-400">{fmt(exp.bestAuc)}</div>
              <div className="text-xs text-muted-foreground">Best AUC</div>
            </div>
          )}
          {exp.bestAccuracy != null && (
            <div className="text-center">
              <div className="text-lg font-bold font-mono text-cyan-400">{pct(exp.bestAccuracy)}</div>
              <div className="text-xs text-muted-foreground">Best Accuracy</div>
            </div>
          )}
          <div className="ml-auto text-xs text-muted-foreground self-end">
            {new Date(exp.createdAt).toLocaleDateString()}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {exp.notes && (
          <p className="text-xs text-muted-foreground italic mb-3 border-l-2 border-border/40 pl-3">{exp.notes}</p>
        )}

        {/* Expand runs */}
        {exp.runCount > 0 && (
          <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 px-2 text-muted-foreground hover:text-foreground"
            onClick={() => setExpanded(!expanded)}>
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {expanded ? "Hide" : "Show"} {exp.runCount} run{exp.runCount !== 1 ? "s" : ""}
          </Button>
        )}

        {expanded && detail.data?.runs && (
          <div className="mt-2 space-y-2">
            <div className="flex justify-end mb-1">
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[10px] gap-1 border-primary/30 text-primary hover:bg-primary/10"
                onClick={() => handlePdfExport(exp, detail.data!.runs as RunRow[])}
              >
                <Printer className="h-3 w-3" />
                Download PDF Report
              </Button>
            </div>
            {detail.data.runs.map(run => (
              <RunDetail key={run.id} run={run as RunRow} />
            ))}
          </div>
        )}
        {expanded && detail.isLoading && (
          <p className="text-xs text-muted-foreground mt-2">Loading runs…</p>
        )}
      </CardContent>
    </Card>
  );
}

// ——————————————————————————————————————————————————————————————————————————————————————————————————————————————————————
export default function Experiments() {
  const utils = trpc.useUtils();
  const { data: experiments = [], isLoading } = trpc.mlExperiments.list.useQuery();
  const { data: provenanceHistory, isLoading: isLoadingProv } = trpc.provenance.list.useQuery({}, { refetchInterval: 3000 });
  const sweepMutation = trpc.ingestion.startAutomatedSweep.useMutation({
    onSuccess: () => {
      toast.success("Automated sweep started", { description: "ML Research background tasks initiated." });
    },
    onError: (e) => toast.error("Error starting sweep", { description: e.message }),
  });
  const createMutation = trpc.mlExperiments.create.useMutation({
    onSuccess: () => { utils.mlExperiments.list.invalidate(); setCreateOpen(false); setForm({ name: "", description: "", datasetTag: "", notes: "" }); toast.success("Experiment created"); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });
  const deleteMutation = trpc.mlExperiments.delete.useMutation({
    onSuccess: () => { utils.mlExperiments.list.invalidate(); setDeleteId(null); toast.success("Experiment deleted"); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });
  const seedMutation = trpc.mlExperiments.seedHaiExperiment.useMutation({
    onSuccess: (r) => {
      utils.mlExperiments.list.invalidate();
      if (r.alreadyExists) toast.warning("Already seeded", { description: "Reference experiment already exists." });
      else toast.success("HAI-21.03 experiment seeded", { description: "Reference experiment created with validated metrics." });
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [exportId, setExportId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", description: "", datasetTag: "", notes: "" });
  const [activeTab, setActiveTab] = useState<"feed" | "experiments" | "comparison">("feed");
  const [sortKey, setSortKey] = useState<string>("f1Score");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [baselineRunId, setBaselineRunId] = useState<number | null>(null);

  // Flatten all runs across all experiments for comparison table
  const allRunsForComparison = useMemo(() => {
    if (!experiments) return [];
    const rows: Array<RunRow & { experimentName: string; experimentId: number }> = [];
    for (const exp of experiments as any[]) {
      if (exp.runs) {
        for (const run of exp.runs) {
          rows.push({ ...run, experimentName: exp.name, experimentId: exp.id });
        }
      }
    }
    return rows;
  }, [experiments]);

  const sortedComparisonRows = useMemo(() => {
    const rows = [...allRunsForComparison];
    rows.sort((a: any, b: any) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === "desc" ? bv - av : av - bv;
    });
    return rows;
  }, [allRunsForComparison, sortKey, sortDir]);

  const baselineRun = useMemo(() =>
    baselineRunId != null ? allRunsForComparison.find((r: any) => r.id === baselineRunId) : null,
    [baselineRunId, allRunsForComparison]
  );

  function toggleSort(key: string) {
    if (sortKey === key) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortKey(key); setSortDir("desc"); }
  }

  function deltaCell(current: number | null, baseline: any, key: string) {
    if (current == null || !baseline || baseline[key] == null) return <td className="p-2 text-center text-muted-foreground text-xs">—</td>;
    const delta = current - baseline[key];
    const isPositive = delta > 0;
    const isFpr = key === "falsePositiveRate";
    const good = isFpr ? !isPositive : isPositive;
    return (
      <td className={`p-2 text-center text-xs font-mono ${good ? "text-emerald-400" : delta === 0 ? "text-muted-foreground" : "text-red-400"}`}>
        {delta > 0 ? "+" : ""}{(delta * 100).toFixed(2)}%
        {good ? <TrendingUp className="inline h-3 w-3 ml-0.5" /> : delta !== 0 ? <TrendingDown className="inline h-3 w-3 ml-0.5" /> : null}
      </td>
    );
  }

  const copyComparisonCsv = async () => {
    try {
      const b = baselineRun;
      const headers = [
        "experimentName", "algorithm", "accuracy", "f1Score", "rocAuc", "falsePositiveRate",
        "deltaAccuracy", "deltaF1", "deltaAuc", "deltaFpr"
      ];
      const lines = [headers.join(",")];
      for (const r of sortedComparisonRows as any[]) {
        const deltaAcc = b?.accuracy != null && r.accuracy != null ? (r.accuracy as number) - (b.accuracy as number) : "";
        const deltaF1 = b?.f1Score != null && r.f1Score != null ? (r.f1Score as number) - (b.f1Score as number) : "";
        const deltaAuc = b?.rocAuc != null && r.rocAuc != null ? (r.rocAuc as number) - (b.rocAuc as number) : "";
        const deltaFpr = b?.falsePositiveRate != null && r.falsePositiveRate != null ? (r.falsePositiveRate as number) - (b.falsePositiveRate as number) : "";
        
        const row = [
          JSON.stringify(r.experimentName ?? ""), JSON.stringify(r.algorithm ?? ""),
          r.accuracy ?? "", r.f1Score ?? "", r.rocAuc ?? "", r.falsePositiveRate ?? "",
          deltaAcc, deltaF1, deltaAuc, deltaFpr
        ];
        lines.push(row.join(","));
      }
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Comparison copied (CSV)");
    } catch (err) {
      toast.error("Failed to copy CSV");
    }
  };

  const downloadAllRunsComparisonCsv = () => {
    try {
      const b = baselineRun;
      const headers = ["experimentName", "algorithm", "f1", "auc", "acc", "fpr", "deltaF1VsBaseline"];
      const lines = [headers.join(",")];
      for (const r of sortedComparisonRows as any[]) {
        const deltaF1 = b?.f1Score != null && r.f1Score != null ? (r.f1Score as number) - (b.f1Score as number) : "";
        const row = [
          `"${r.experimentName ?? ""}"`, `"${r.algorithm ?? ""}"`,
          r.f1Score ?? "", r.rocAuc ?? "", r.accuracy ?? "", r.falsePositiveRate ?? "",
          deltaF1,
        ];
        lines.push(row.join(","));
      }
      const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `experiment-comparison.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Exported runs (CSV)");
    } catch (err) {
      toast.error("Failed to export CSV");
    }
  };

  const exportQuery = trpc.mlExperiments.exportManifest.useQuery(
    { id: exportId ?? 0 },
    { enabled: exportId != null, staleTime: 0 }
  );

  // When export data arrives, trigger download
  useEffect(() => {
    if (exportQuery.data && exportId != null) {
      const json = JSON.stringify(exportQuery.data.manifest, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `experiment-${exportId}-manifest.json`;
      a.click();
      setExportId(null);
    }
  }, [exportQuery.data]);

  function handleCreate() {
    if (!form.name.trim()) return;
    createMutation.mutate({
      name: form.name.trim(),
      description: form.description || undefined,
      datasetTag: form.datasetTag || undefined,
      notes: form.notes || undefined,
    });
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Page header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-2">
            <FlaskConical className="h-7 w-7 text-primary" />
            ML Research
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Track AutoML training runs, compare metrics, and export manifests for research citation.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="default" size="sm" className="gap-2 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
            onClick={() => sweepMutation.mutate()} disabled={sweepMutation.isPending}>
            {sweepMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
            {sweepMutation.isPending ? "Starting Sweep..." : "Start Automated Sweep"}
          </Button>
          <Button variant="outline" size="sm" className="gap-2 text-xs"
            onClick={() => seedMutation.mutate()} disabled={seedMutation.isPending}>
            <Beaker className="h-3.5 w-3.5" />
            {seedMutation.isPending ? "Seeding…" : "Seed HAI-21.03 Reference"}
          </Button>
          <Button size="sm" className="gap-2 text-xs" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Experiment
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Experiments", value: experiments.length, icon: <Layers className="h-4 w-4 text-blue-400" /> },
          { label: "Active", value: experiments.filter(e => e.status === "active").length, icon: <PlayCircle className="h-4 w-4 text-emerald-400" /> },
          { label: "Completed", value: experiments.filter(e => e.status === "completed").length, icon: <CheckCircle2 className="h-4 w-4 text-cyan-400" /> },
          { label: "Total Runs", value: experiments.reduce((s, e) => s + (e.runCount ?? 0), 0), icon: <BarChart3 className="h-4 w-4 text-purple-400" /> },
        ].map(s => (
          <Card key={s.label} className="bg-card/50 border-border/40">
            <CardContent className="p-4 flex items-center gap-3">
              {s.icon}
              <div>
                <div className="text-xl font-bold font-mono text-foreground">{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs: Experiments list + Comparison view */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="mb-4">
          <TabsTrigger value="feed" className="gap-1.5 text-xs">
            <Activity className="h-3.5 w-3.5" /> Live Training Feed
          </TabsTrigger>
          <TabsTrigger value="experiments" className="gap-1.5 text-xs">
            <FlaskConical className="h-3.5 w-3.5" /> Static Experiments
          </TabsTrigger>
          <TabsTrigger value="comparison" className="gap-1.5 text-xs">
            <BarChart3 className="h-3.5 w-3.5" /> Run Comparison
            {allRunsForComparison.length > 0 && (
              <span className="ml-1 bg-primary/20 text-primary rounded-full px-1.5 py-0.5 text-[10px]">{allRunsForComparison.length}</span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="feed">
          <Card className="bg-card/50 border-border/40">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                Live Training Feed
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time updates from automated background sweeps and ML runs.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoadingProv ? (
                <div className="p-8 text-center text-muted-foreground text-sm">Connecting to telemetry feed...</div>
              ) : provenanceHistory?.length === 0 ? (
                <div className="p-12 text-center">
                  <Activity className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground text-sm mb-4">No recent training activity.</p>
                  <Button size="sm" onClick={() => sweepMutation.mutate()} disabled={sweepMutation.isPending} className="bg-indigo-600 hover:bg-indigo-700">
                    {sweepMutation.isPending ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Zap className="h-3.5 w-3.5 mr-2" />}
                    Start Automated Sweep
                  </Button>
                </div>
              ) : (
                <div className="max-h-[600px] overflow-y-auto p-4 space-y-4">
                  {provenanceHistory?.map((prov: any) => (
                    <div key={prov.id} className="flex items-start gap-3 border-b border-border/20 pb-4 last:border-0">
                      <div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 text-primary">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="text-sm font-medium text-foreground truncate">
                            Training completed on {prov.sourceLabel}
                          </p>
                          <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                            {new Date(prov.trainedAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mb-2">
                          Analyzed {prov.rowCount?.toLocaleString()} rows ({prov.attackRows?.toLocaleString()} attacks) via {prov.sourceType} pipeline.
                        </p>
                        <div className="flex gap-2">
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-400 border-emerald-500/20">Success</Badge>
                          <Badge variant="outline" className="text-[10px] font-mono">Model ID: {prov.modelTrainingId}</Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="experiments">
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Loading experiments…</p>
          ) : experiments.length === 0 ? (
            <Card className="bg-card/50 border-border/40">
              <CardContent className="p-12 text-center">
                <FlaskConical className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground text-sm mb-4">No experiments yet.</p>
                <p className="text-muted-foreground text-xs mb-6">
                  Click <strong>Seed HAI-21.03 Reference</strong> to load the validated reference experiment,
                  or <strong>New Experiment</strong> to create your own.
                </p>
                <div className="flex gap-2 justify-center">
                  <Button variant="outline" size="sm" onClick={() => seedMutation.mutate()} disabled={seedMutation.isPending}>
                    <Beaker className="h-3.5 w-3.5 mr-1" /> Seed HAI-21.03 Reference
                  </Button>
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> New Experiment
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {experiments.map(exp => (
                <ExperimentCard
                  key={exp.id}
                  exp={exp as ExperimentRow}
                  onDelete={(id) => setDeleteId(id)}
                  onExport={(id) => setExportId(id)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="comparison">
          <Card className="bg-card/50 border-border/40">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-violet-400 shrink-0" />
                    <CardTitle className="text-sm font-mono text-muted-foreground uppercase tracking-wide">
                      EXPERIMENT COMPARISON
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs leading-relaxed">
                    Side-by-side metrics across runs with delta columns vs a baseline run (CSV-copy ready).
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {baselineRun && (
                    <div className="flex items-center gap-2 text-xs bg-primary/10 border border-primary/20 rounded px-2 py-1 mr-2">
                      <span className="text-muted-foreground">Baseline:</span>
                      <span className="font-medium text-primary">{(baselineRun as any).experimentName} — Run #{(baselineRun as any).runNumber ?? (baselineRun as any).id}</span>
                      <button onClick={() => setBaselineRunId(null)} className="text-muted-foreground hover:text-foreground ml-1">✕</button>
                    </div>
                  )}
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={copyComparisonCsv} disabled={!sortedComparisonRows.length}>
                    <Copy className="h-3 w-3 mr-1" />Copy CSV
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={downloadAllRunsComparisonCsv} disabled={!sortedComparisonRows.length}>
                    <Table2 className="h-3 w-3 mr-1" />Export All CSV
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {sortedComparisonRows.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  No runs available. Seed the HAI-21.03 reference or run an AutoML training session.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/40 bg-muted/20">
                        <th className="p-2 text-left text-xs font-medium text-muted-foreground">Experiment</th>
                        <th className="p-2 text-left text-xs font-medium text-muted-foreground">Algorithm</th>
                        <th className="p-2 text-center text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => toggleSort("accuracy")}>
                          Acc {sortKey === "accuracy" ? (sortDir === "desc" ? "↓" : "↑") : <ArrowUpDown className="inline h-3 w-3" />}
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => toggleSort("f1Score")}>
                          F1 {sortKey === "f1Score" ? (sortDir === "desc" ? "↓" : "↑") : <ArrowUpDown className="inline h-3 w-3" />}
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-purple-400 cursor-pointer hover:text-purple-300" title="Enhanced Time-series aware Precision">
                          eTaP
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-purple-400 cursor-pointer hover:text-purple-300" title="Enhanced Time-series aware Recall">
                          eTaR
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-purple-400 cursor-pointer hover:text-purple-300" title="Enhanced Time-series aware F1">
                          eTaF1
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => toggleSort("rocAuc")}>
                          AUC {sortKey === "rocAuc" ? (sortDir === "desc" ? "↓" : "↑") : <ArrowUpDown className="inline h-3 w-3" />}
                        </th>
                        <th className="p-2 text-center text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => toggleSort("falsePositiveRate")}>
                          FPR {sortKey === "falsePositiveRate" ? (sortDir === "desc" ? "↓" : "↑") : <ArrowUpDown className="inline h-3 w-3" />}
                        </th>
                        {baselineRun && <>
                          <th className="p-2 text-center text-xs font-medium text-blue-400">ΔF1</th>
                          <th className="p-2 text-center text-xs font-medium text-blue-400">ΔAUC</th>
                          <th className="p-2 text-center text-xs font-medium text-blue-400">ΔAcc</th>
                          <th className="p-2 text-center text-xs font-medium text-blue-400">ΔFPR</th>
                        </>}
                        <th className="p-2 text-center text-xs font-medium text-muted-foreground">Baseline</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedComparisonRows.map((run: any, idx) => {
                        const isBaseline = run.id === baselineRunId;
                        let eTaP = null, eTaR = null, eTaF1 = null;
                        try {
                          const m = typeof run.metricsJson === 'string' ? JSON.parse(run.metricsJson) : run.metricsJson;
                          if (m) {
                            eTaP = m.eTaP; eTaR = m.eTaR; eTaF1 = m.eTaF1;
                          }
                        } catch {}
                        return (
                          <tr key={run.id} className={`border-b border-border/20 ${isBaseline ? "bg-primary/5" : "hover:bg-muted/10"}`}>
                            <td className="p-2 text-xs max-w-[140px] truncate" title={(run as any).experimentName}>
                              <span className="text-muted-foreground">#{idx + 1}</span>{" "}
                              <span className="font-medium">{(run as any).experimentName}</span>
                            </td>
                            <td className="p-2 text-xs text-muted-foreground">{run.algorithm}</td>
                            <td className="p-2 text-center text-xs font-mono">{pct(run.accuracy)}</td>
                            <td className={`p-2 text-center text-xs font-mono ${run.f1Score != null && run.f1Score > 0.85 ? "text-emerald-400" : run.f1Score != null ? "text-yellow-400" : "text-muted-foreground"}`}>{fmt(run.f1Score, 4)}</td>
                            <td className={`p-2 text-center text-xs font-mono ${eTaP != null ? "text-purple-300" : "text-muted-foreground"}`}>{fmt(eTaP, 4)}</td>
                            <td className={`p-2 text-center text-xs font-mono ${eTaR != null ? "text-purple-300" : "text-muted-foreground"}`}>{fmt(eTaR, 4)}</td>
                            <td className={`p-2 text-center text-xs font-mono ${eTaF1 != null ? "text-purple-300 font-bold" : "text-muted-foreground"}`}>{fmt(eTaF1, 4)}</td>
                            <td className="p-2 text-center text-xs font-mono">{fmt(run.rocAuc, 4)}</td>
                            <td className={`p-2 text-center text-xs font-mono ${run.falsePositiveRate != null && run.falsePositiveRate < 0.05 ? "text-emerald-400" : "text-muted-foreground"}`}>{run.falsePositiveRate != null ? (run.falsePositiveRate * 100).toFixed(2) + "%" : "—"}</td>
                            {baselineRun && <>
                              {deltaCell(run.f1Score, baselineRun, "f1Score")}
                              {deltaCell(run.rocAuc, baselineRun, "rocAuc")}
                              {deltaCell(run.accuracy, baselineRun, "accuracy")}
                              {deltaCell(run.falsePositiveRate, baselineRun, "falsePositiveRate")}
                            </>}
                            <td className="p-2 text-center">
                              <button
                                onClick={() => setBaselineRunId(isBaseline ? null : run.id)}
                                className={`text-xs px-2 py-0.5 rounded border ${isBaseline ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50 hover:text-primary"}`}
                              >
                                {isBaseline ? "✓ Set" : "Set"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-primary" /> New Experiment
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="exp-name">Experiment Name *</Label>
              <Input id="exp-name" placeholder="e.g. HAI-21.03 RF vs XGBoost comparison"
                value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-dataset">Dataset Tag</Label>
              <Input id="exp-dataset" placeholder="e.g. HAI-21.03, Cyber4OT, NSL-KDD"
                value={form.datasetTag} onChange={e => setForm(f => ({ ...f, datasetTag: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-desc">Description / Hypothesis</Label>
              <Textarea id="exp-desc" placeholder="Research hypothesis or experiment goal…"
                className="resize-none" rows={3}
                value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">Notes / Conclusions</Label>
              <Textarea id="exp-notes" placeholder="Initial notes for research notes…"
                className="resize-none" rows={2}
                value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!form.name.trim() || createMutation.isPending}>
              {createMutation.isPending ? "Creating…" : "Create Experiment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId != null} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Experiment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the experiment and all its runs. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteId != null && deleteMutation.mutate({ id: deleteId })}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
