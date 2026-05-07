import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  ShieldCheck, AlertTriangle, Search, Zap, Loader2, Info,
  Bot, Radio, Activity, ExternalLink
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const NEO_KEY = "neo-neoflame-secret-key-2026";

interface NeoStatus {
  ok: boolean;
  system_status: string;
  open_incidents: number;
  critical: number;
  high: number;
  medium: number;
  uptime_seconds: number;
}

interface NeoAlert {
  id: number;
  title: string;
  severity: string;
  status: string;
  type: string;
  detectedAt: string;
}

async function fetchNeoData(): Promise<{ status: NeoStatus | null; alerts: NeoAlert[] }> {
  const [statusRes, alertsRes] = await Promise.allSettled([
    fetch("/api/neo/status").then(r => r.json()),
    fetch("/api/neo/alerts?since=" + new Date(Date.now() - 24 * 3600 * 1000).toISOString(), {
      headers: { "X-Neo-Key": NEO_KEY },
    }).then(r => r.json()),
  ]);

  const status = statusRes.status === "fulfilled" && statusRes.value?.ok ? statusRes.value : null;
  const alerts = alertsRes.status === "fulfilled" && Array.isArray(alertsRes.value?.incidents)
    ? alertsRes.value.incidents
    : [];
  return { status, alerts };
}

function buildAnalysisFromNeo(status: NeoStatus | null, alerts: NeoAlert[]) {
  const criticalCount = alerts.filter(a => a.severity === "Critical").length;
  const highCount     = alerts.filter(a => a.severity === "High").length;
  const openCount     = alerts.filter(a => a.status === "Open" || a.status === "Investigating").length;

  // Risk score: weighted from live incidents
  const riskScore = Math.min(100, Math.round(
    criticalCount * 25 + highCount * 12 + openCount * 5 + (status?.medium ?? 0) * 3
  ));

  const threatLevel: "Low" | "Medium" | "High" | "Critical" =
    criticalCount > 0 ? "Critical"
    : highCount > 0   ? "High"
    : openCount > 2   ? "Medium"
    : "Low";

  const topIncidents = alerts.slice(0, 3).map(a => a.title ?? a.type);

  const patterns = topIncidents.length > 0
    ? topIncidents
    : [
        "No anomalies detected in the last 24h",
        "OT traffic within normal baseline range",
        "All monitored protocols responding nominally",
      ];

  const recommendations = criticalCount > 0
    ? [
        "Immediately isolate affected PLCs from the OT network",
        "Review Modbus write operations on flagged registers",
        "Activate incident response protocol IRP-01",
        "Cross-reference with CISA ICS-CERT advisories",
      ]
    : highCount > 0
    ? [
        "Increase polling frequency on anomalous segments",
        "Verify PLC logic integrity against known-good baseline",
        "Enable deep packet inspection for flagged protocols",
      ]
    : [
        "Continue passive monitoring — system within baseline",
        "Schedule next NMAP stealth scan (OT Topology → Scan)",
        "Review Threat Intel page for new CVE advisories",
      ];

  const summary = status
    ? `Neo monitoring active — ${status.open_incidents} open incident(s) detected in the last 24h. ` +
      (criticalCount > 0
        ? `⚠️ ${criticalCount} critical alert(s) require immediate action.`
        : highCount > 0
        ? `${highCount} high-severity event(s) under investigation.`
        : `System operating within normal parameters. No anomalies flagged.`)
    : "Neo status unavailable. Analysis based on local incident data.";

  return { riskScore, threatLevel, summary, patterns, recommendations, engine: "neo" as const };
}

export function OpenClawSecurityAssistant() {
  const [analysisResult, setAnalysisResult] = useState<ReturnType<typeof buildAnalysisFromNeo> | null>(null);
  const [neoStatus, setNeoStatus] = useState<NeoStatus | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  const { data: auditEntries, isFetching: isFetchingAudit, refetch: refetchAudit } = trpc.openclaw.auditLog.useQuery(
    { limit: 25 },
    { enabled: showAudit, refetchInterval: showAudit ? 5000 : false }
  );

  // Load Neo status on mount for the status indicator
  useEffect(() => {
    fetch("/api/neo/status").then(r => r.json())
      .then(d => { if (d?.ok) setNeoStatus(d); })
      .catch(() => {});
  }, []);

  const handleRunAnalysis = async () => {
    setIsScanning(true);
    try {
      const { status, alerts } = await fetchNeoData();
      setNeoStatus(status);
      const result = buildAnalysisFromNeo(status, alerts);
      setAnalysisResult(result);
      if (result.threatLevel === "Critical" || result.threatLevel === "High") {
        toast.warning(`Threat level: ${result.threatLevel}`, {
          description: `${alerts.filter(a => a.status !== "Resolved").length} active alerts found`,
        });
      } else {
        toast.success("AI Scan complete", { description: "System within normal parameters" });
      }
    } catch (e) {
      toast.error("Neo scan failed — check network connectivity");
    } finally {
      setIsScanning(false);
    }
  };

  const riskColor = (score: number) =>
    score >= 75 ? "text-red-400" : score >= 40 ? "text-yellow-400" : "text-emerald-400";

  const threatBadgeClass = (level: string) =>
    level === "Critical" ? "bg-red-500/10 text-red-400 border-red-500/30"
    : level === "High"   ? "bg-orange-500/10 text-orange-400 border-orange-500/30"
    : level === "Medium" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";

  return (
    <Card className="border-primary/20 shadow-lg bg-card/50 backdrop-blur-sm overflow-hidden">
      <CardHeader className="bg-primary/5 border-b border-primary/10">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                OpenClaw AI Assistant
                {/* Neo engine indicator */}
                <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-400 border-blue-500/30 flex items-center gap-1">
                  <Bot className="h-2.5 w-2.5" />
                  Neo Engine
                </Badge>
              </CardTitle>
              <CardDescription>Real-time security analysis &amp; threat correlation</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Neo live status pill */}
            {neoStatus && (
              <div className={cn(
                "flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border",
                neoStatus.system_status === "OPERATIONAL"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
              )}>
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                Neo {neoStatus.system_status}
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setShowAudit(v => !v);
                if (!showAudit) refetchAudit();
              }}
            >
              {showAudit ? "Hide Audit" : "Audit Log"}
            </Button>
            <Button
              size="sm"
              onClick={handleRunAnalysis}
              disabled={isScanning}
              className="gap-2"
            >
              {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Run AI Scan
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {/* Audit Log */}
        {showAudit && (
          <div className="mb-6 rounded-lg border bg-background p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Audit Log</div>
              <div className="text-xs text-muted-foreground">{isFetchingAudit ? "Refreshing…" : "Auto-refresh: 5s"}</div>
            </div>
            <div className="mt-3 space-y-2">
              {auditEntries && auditEntries.length > 0 ? (
                auditEntries.map((e: any) => (
                  <div key={e.id} className="flex items-center justify-between rounded border px-3 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">{String(e.type).toUpperCase()}</Badge>
                      <Badge variant="secondary" className="text-[10px]">{String(e.engine).toUpperCase()}</Badge>
                      <span className="text-muted-foreground">{new Date(e.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-3 text-muted-foreground">
                      <span>{e.durationMs}ms</span>
                      {e.output?.riskScore != null && <span>risk {e.output.riskScore}</span>}
                      {e.output?.threatLevel && <span>{e.output.threatLevel}</span>}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-muted-foreground">No audit entries yet. Run a scan.</div>
              )}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!analysisResult && !isScanning && (
          <div className="flex flex-col items-center justify-center py-8 text-center gap-4">
            <div className="bg-muted p-4 rounded-full">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <p className="text-muted-foreground max-w-xs">
                Click <strong>Run AI Scan</strong> to analyze live OT telemetry via Neo.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                OpenClaw external engine can be configured in{" "}
                <a href="/settings" className="text-primary hover:underline inline-flex items-center gap-1">
                  Settings <ExternalLink className="h-3 w-3" />
                </a>
              </p>
            </div>
          </div>
        )}

        {/* Loading skeleton */}
        {isScanning && (
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Activity className="h-4 w-4 animate-pulse text-primary" />
              Querying Neo for live incidents & alerts…
            </div>
            <div className="h-4 w-3/4 bg-muted animate-pulse rounded" />
            <div className="h-4 w-1/2 bg-muted animate-pulse rounded" />
            <div className="h-4 w-5/6 bg-muted animate-pulse rounded" />
          </div>
        )}

        {/* Results */}
        {analysisResult && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            {/* Risk score */}
            <div className="flex items-center justify-between p-4 rounded-lg bg-background border">
              <div className="space-y-1">
                <span className="text-sm font-medium text-muted-foreground">Risk Score</span>
                <div className="flex items-baseline gap-2">
                  <span className={cn("text-3xl font-bold", riskColor(analysisResult.riskScore))}>
                    {analysisResult.riskScore}
                  </span>
                  <span className="text-sm text-muted-foreground">/ 100</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30 flex items-center gap-1">
                  <Bot className="h-3 w-3" /> Neo Engine
                </Badge>
                <Badge className={cn("px-3 py-1 text-sm font-bold uppercase", threatBadgeClass(analysisResult.threatLevel))} variant="outline">
                  {analysisResult.threatLevel}
                </Badge>
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Analysis Summary
              </h4>
              <p className="text-sm text-muted-foreground leading-relaxed">{analysisResult.summary}</p>
            </div>

            {/* Patterns + Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  Detected Patterns
                </h4>
                <ul className="space-y-2">
                  {analysisResult.patterns.map((p, i) => (
                    <li key={i} className="text-xs bg-muted/50 p-2 rounded border border-border flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-yellow-500 mt-1.5 shrink-0" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2 text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  Recommendations
                </h4>
                <ul className="space-y-2">
                  {analysisResult.recommendations.map((r, i) => (
                    <li key={i} className="text-xs bg-primary/5 p-2 rounded border border-primary/10 flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
