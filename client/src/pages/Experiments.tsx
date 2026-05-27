import { trpc } from "@/lib/trpc";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import {
  FlaskConical, Plus, Calendar, Activity, Layers, CheckCircle2,
  ChevronDown, Download, Trash2, Search, ArrowUpRight, BarChart3,
  Database, Cpu, TrendingUp, AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

export default function Experiments() {
  const [, navigate] = useLocation();
  const { data: experiments, isLoading: isLoadingExps } = trpc.experiments.list.useQuery();
  const { data: runs, isLoading: isLoadingRuns } = trpc.experiments.listAllRuns.useQuery();
  const [search, setSearch] = useState("");
  const [expandedExpId, setExpandedExpId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"experiments" | "comparison">("experiments");
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = (user as any)?.role === "admin";

  const seedMutation = trpc.system.seedLabScenario.useMutation({
    onSuccess: (data) => {
      if (data.seeded) {
        toast.success("Seed Complete", { description: `Lab scenario seeded: ${data.counts?.assets ?? 0} assets, ${data.counts?.incidents ?? 0} incidents.` });
      } else {
        toast.info("Already populated", { description: "Database already has data. The seed was skipped." });
      }
      queryClient.invalidateQueries({ queryKey: [["experiments", "list"]] });
      queryClient.invalidateQueries({ queryKey: [["experiments", "listAllRuns"]] });
    },
    onError: (error) => {
      if (error.message?.includes("FORBIDDEN")) {
        toast.error("Admin required", { description: "Only admins can seed the lab scenario." });
      } else {
        toast.error("Seed Failed", { description: error.message });
      }
    },
  });

  const deleteRunMutation = trpc.experiments.listAllRuns.useQuery; // placeholder — wired below

  // ── Stats ──────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    if (!experiments || !runs) return { total: 0, active: 0, completed: 0, totalRuns: 0 };
    const totalRuns = Array.isArray(runs) ? runs.length : 0;
    const expsWithRuns = new Set(
      (Array.isArray(runs) ? runs : []).map((r: any) => String(r.experimentDbId))
    );
    const active = (experiments as any[]).filter((e) => expsWithRuns.has(String(e.id))).length;
    return {
      total: (experiments as any[]).length,
      active,
      completed: Math.max(0, (experiments as any[]).length - active),
      totalRuns,
    };
  }, [experiments, runs]);

  // ── Experiments with their runs ────────────────────────────────────────────
  const experimentsWithRuns = useMemo(() => {
    if (!experiments) return [];
    return (experiments as any[])
      .map((exp) => {
        // Coerce IDs to number for safe comparison (MySQL raw query returns strings)
        const expRuns = (Array.isArray(runs) ? runs : []).filter(
          (r: any) => Number(r.experimentDbId) === Number(exp.id)
        );
        const bestF1  = expRuns.length > 0 ? Math.max(...expRuns.map((r: any) => Number(r.f1Score)  || 0)) : null;
        const bestAuc = expRuns.length > 0 ? Math.max(...expRuns.map((r: any) => Number(r.rocAuc)   || 0)) : null;
        const bestAcc = expRuns.length > 0 ? Math.max(...expRuns.map((r: any) => Number(r.accuracy) || 0)) : null;
        const hasRuns = expRuns.length > 0;
        return { ...exp, runs: expRuns, bestF1, bestAuc, bestAcc, hasRuns };
      })
      .filter(
        (exp) =>
          (exp.title ?? "").toLowerCase().includes(search.toLowerCase()) ||
          (exp.experimentId ?? "").toLowerCase().includes(search.toLowerCase())
      );
  }, [experiments, runs, search]);

  const fmt = (v: number | null, digits = 4) =>
    v != null ? v.toFixed(digits) : "—";

  if (activeTab === "comparison") {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">ML Experiments</h1>
            <p className="text-muted-foreground mt-1">Track, compare, and validate AutoML models across datasets.</p>
          </div>
        </div>
        {/* Tab bar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center bg-muted/30 p-1 rounded-lg border border-border">
            <Button variant="ghost" className="text-muted-foreground hover:text-foreground" onClick={() => setActiveTab("experiments")}>Experiments</Button>
            <Button variant="secondary" className="bg-muted hover:bg-muted text-foreground shadow-sm">Run Comparison</Button>
          </div>
        </div>
        {/* Redirect hint */}
        <Card className="bg-card/50 border-indigo-500/20">
          <CardContent className="p-6 flex flex-col items-center gap-4 text-center">
            <BarChart3 className="h-10 w-10 text-indigo-400" />
            <div>
              <p className="font-semibold text-lg">Full Run Comparison is in the AutoML Engine</p>
              <p className="text-muted-foreground text-sm mt-1">
                The side-by-side metrics comparison table, delta columns, and CSV export live in the
                AutoML Engine page under the <strong>Run Comparison</strong> tab.
              </p>
            </div>
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2" onClick={() => navigate("/automl")}>
              <ArrowUpRight className="h-4 w-4" /> Go to AutoML Engine — Run Comparison
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">ML Experiments</h1>
        <p className="text-muted-foreground mt-1">Track, compare, and validate AutoML models across datasets.</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Experiments", value: stats.total,    icon: <FlaskConical className="h-5 w-5 text-blue-500" /> },
          { label: "With Runs",         value: stats.active,   icon: <Activity      className="h-5 w-5 text-emerald-500" /> },
          { label: "No Runs Yet",       value: stats.completed, icon: <CheckCircle2 className="h-5 w-5 text-purple-500" /> },
          { label: "Total Runs",        value: stats.totalRuns, icon: <Layers       className="h-5 w-5 text-orange-500" /> },
        ].map((stat, i) => (
          <Card key={i} className="bg-card/50 border-border">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold mt-1">{stat.value}</p>
              </div>
              <div className="p-2 bg-muted/50 rounded-lg border border-border/50">{stat.icon}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Controls row */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center bg-muted/30 p-1 rounded-lg border border-border">
          <Button variant="secondary" className="bg-muted hover:bg-muted text-foreground shadow-sm">Experiments</Button>
          <Button variant="ghost" className="text-muted-foreground hover:text-foreground" onClick={() => setActiveTab("comparison")}>Run Comparison</Button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:flex-none">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search experiments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 w-full sm:w-56"
            />
          </div>

          {/* Seed button — only for admins */}
          {isAdmin ? (
            <Button
              variant="outline"
              className="gap-2 whitespace-nowrap"
              onClick={() => seedMutation.mutate({ force: true })}
              disabled={seedMutation.isPending}
              title="Seed HAI 21.03 reference experiment into the database"
            >
              <Database className="h-4 w-4" />
              {seedMutation.isPending ? "Seeding..." : "Seed HAI-21.03 Reference"}
            </Button>
          ) : (
            <Button
              variant="outline"
              className="gap-2 whitespace-nowrap opacity-50"
              disabled
              title="Admin account required to seed lab data"
            >
              <Database className="h-4 w-4" />
              Seed HAI-21.03 Reference
            </Button>
          )}

          <Link href="/automl">
            <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2 whitespace-nowrap">
              <Plus className="w-4 h-4" /> New Experiment
            </Button>
          </Link>
        </div>
      </div>

      {/* Admin notice */}
      {!isAdmin && (
        <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            The <strong>Seed HAI-21.03 Reference</strong> button requires an admin account. Log in as admin and click it once to populate the baseline experiment for comparison.
          </span>
        </div>
      )}

      {/* Experiment list */}
      <div className="space-y-4">
        {isLoadingExps || isLoadingRuns ? (
          <div className="p-12 flex justify-center text-muted-foreground">Loading experiments...</div>
        ) : experimentsWithRuns.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground border border-dashed rounded-xl border-border space-y-4">
            <FlaskConical className="h-12 w-12 mx-auto opacity-30" />
            <div>
              <p className="font-semibold text-lg">No experiments found</p>
              {search ? (
                <p className="text-sm mt-1">No experiments match "<strong>{search}</strong>". Clear the search or create a new one.</p>
              ) : (
                <p className="text-sm mt-1">
                  Get started by clicking <strong>Seed HAI-21.03 Reference</strong> (admin) or run a training session in the
                  AutoML Engine and save it as an experiment.
                </p>
              )}
            </div>
            <div className="flex justify-center gap-3">
              <Link href="/automl">
                <Button variant="outline" className="gap-2">
                  <Cpu className="h-4 w-4" /> Go to AutoML Engine
                </Button>
              </Link>
              <Link href="/data-ingestion">
                <Button variant="outline" className="gap-2">
                  <Database className="h-4 w-4" /> Data Ingestion
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          experimentsWithRuns.map((exp) => (
            <Card key={exp.id} className="bg-card/40 border-border overflow-hidden group">
              <div className="p-5">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="text-lg font-bold text-foreground">{exp.title}</h3>
                    <Badge variant="outline" className="text-xs font-mono bg-muted/20">
                      v{exp.version ?? "1.0"}
                    </Badge>
                    <Badge variant="outline" className="text-xs bg-muted/20 border-border gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${exp.hasRuns ? "bg-emerald-500" : "bg-slate-500"}`} />
                      {exp.hasRuns ? "Active" : "No runs"}
                    </Badge>
                    {exp.experimentId && (
                      <Badge variant="outline" className="text-xs font-mono text-muted-foreground">
                        {exp.experimentId}
                      </Badge>
                    )}
                  </div>
                  {/* Actions — visible on hover */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-blue-400"
                      title="Open in AutoML for comparison"
                      onClick={() => navigate(`/automl?experiment=${encodeURIComponent(exp.experimentId)}`)}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-blue-400"
                      title="View metrics"
                      onClick={() => navigate(`/automl?experiment=${encodeURIComponent(exp.experimentId)}`)}
                    >
                      <TrendingUp className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {exp.description || "No description provided."}
                </p>

                {/* Metric summary */}
                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Runs:</span>
                    <span className="font-semibold">{exp.runs.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Best F1:</span>
                    <span className="font-semibold text-emerald-400">{fmt(exp.bestF1, 4)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Best AUC:</span>
                    <span className="font-semibold text-blue-400">{fmt(exp.bestAuc, 4)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Best Accuracy:</span>
                    <span className="font-semibold">{fmt(exp.bestAcc, 4)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground ml-auto">
                    <Calendar className="h-3.5 w-3.5" />
                    {format(new Date(exp.createdAt), "MMM d, yyyy")}
                  </div>
                </div>
              </div>

              {/* Runs expander */}
              <div className="border-t border-border bg-muted/10">
                <button
                  onClick={() =>
                    setExpandedExpId(expandedExpId === String(exp.id) ? null : String(exp.id))
                  }
                  className="w-full flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
                >
                  {expandedExpId === String(exp.id)
                    ? "Hide runs"
                    : `Show ${exp.runs.length} run${exp.runs.length !== 1 ? "s" : ""}`}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      expandedExpId === String(exp.id) ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {expandedExpId === String(exp.id) && (
                  <div className="p-4 border-t border-border/50">
                    {exp.runs.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">
                        No runs yet. Go to{" "}
                        <button
                          className="underline text-blue-400"
                          onClick={() => navigate("/automl")}
                        >
                          AutoML Engine
                        </button>{" "}
                        and save a training session to this experiment.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {exp.runs.map((run: any) => (
                          <div
                            key={run.id}
                            className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 hover:border-blue-500/30 cursor-pointer transition-all"
                            onClick={() =>
                              navigate(`/automl?experiment=${encodeURIComponent(exp.experimentId)}`)
                            }
                          >
                            <div className="flex items-center gap-3">
                              <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
                                {(run.runId ?? String(run.id))?.substring(0, 8)}
                              </Badge>
                              <span className="text-sm font-medium">
                                {run.runName ?? run.algorithm ?? "AutoML Run"}
                              </span>
                              {run.sourceType && (
                                <Badge variant="outline" className="text-[10px] font-mono text-slate-500">
                                  {run.sourceType}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 text-xs">
                              <span className="text-emerald-400">
                                F1: {Number(run.f1Score || 0).toFixed(4)}
                              </span>
                              <span className="text-blue-400">
                                AUC: {Number(run.rocAuc || 0).toFixed(4)}
                              </span>
                              <span className="text-muted-foreground">
                                {run.createdAt
                                  ? format(new Date(run.createdAt), "MMM d, HH:mm")
                                  : "—"}
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Footer quick-links */}
      {experimentsWithRuns.length > 0 && (
        <div className="flex flex-wrap gap-3 pt-2 border-t border-border/50">
          <p className="text-xs text-muted-foreground self-center">Quick actions:</p>
          <Button variant="outline" size="sm" className="gap-2 text-xs" onClick={() => navigate("/automl")}>
            <Cpu className="h-3.5 w-3.5" /> AutoML Engine
          </Button>
          <Button variant="outline" size="sm" className="gap-2 text-xs" onClick={() => navigate("/data-ingestion")}>
            <Database className="h-3.5 w-3.5" /> Data Ingestion
          </Button>
          <Button variant="outline" size="sm" className="gap-2 text-xs" onClick={() => navigate("/performance")}>
            <BarChart3 className="h-3.5 w-3.5" /> Performance Metrics
          </Button>
        </div>
      )}
    </div>
  );
}
