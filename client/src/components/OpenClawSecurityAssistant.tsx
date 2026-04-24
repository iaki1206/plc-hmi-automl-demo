import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { ShieldCheck, AlertTriangle, Search, Zap, Loader2, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function OpenClawSecurityAssistant() {
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [lastIncidentId, setLastIncidentId] = useState<number | null>(null);

  const orchestrateMutation = trpc.openclaw.orchestrateResponse.useMutation({
    onSuccess: (data) => {
      setAnalysisResult(data.analysis);
      setLastIncidentId(data.incidentId ?? null);
      if (data.incidentId) toast.success("Incident created", { description: `Incident #${data.incidentId}` });
    },
    onError: () => {
      toast.error("OpenClaw scan failed");
    },
  });

  const { data: auditEntries, isFetching: isFetchingAudit, refetch: refetchAudit } = trpc.openclaw.auditLog.useQuery(
    { limit: 25 },
    { enabled: showAudit, refetchInterval: showAudit ? 5000 : false }
  );

  const handleRunAnalysis = () => {
    // In a real scenario, we'd pass actual logs from the system
    orchestrateMutation.mutate({ logs: [], createIncident: true });
  };

  return (
    <Card className="border-primary/20 shadow-lg bg-card/50 backdrop-blur-sm overflow-hidden">
      <CardHeader className="bg-primary/5 border-b border-primary/10">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">OpenClaw AI Assistant</CardTitle>
              <CardDescription>Real-time security analysis & threat correlation</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
              disabled={orchestrateMutation.isPending}
              className="gap-2"
            >
              {orchestrateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
              Run AI Scan
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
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
                <div className="text-xs text-muted-foreground">No audit entries yet.</div>
              )}
            </div>
          </div>
        )}

        {!analysisResult && !orchestrateMutation.isPending && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="bg-muted p-4 rounded-full mb-4">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground max-w-xs">
              No recent analysis. Run a scan to detect anomalies in your ICS network.
            </p>
          </div>
        )}

        {orchestrateMutation.isPending && (
          <div className="space-y-4 py-4">
            <div className="h-4 w-3/4 bg-muted animate-pulse rounded" />
            <div className="h-4 w-1/2 bg-muted animate-pulse rounded" />
            <div className="h-4 w-5/6 bg-muted animate-pulse rounded" />
          </div>
        )}

        {analysisResult && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex items-center justify-between p-4 rounded-lg bg-background border">
              <div className="space-y-1">
                <span className="text-sm font-medium text-muted-foreground">Risk Score</span>
                <div className="flex items-baseline gap-2">
                  <span className={cn(
                    "text-3xl font-bold",
                    analysisResult.riskScore > 70 ? "text-destructive" : "text-yellow-500"
                  )}>
                    {analysisResult.riskScore}
                  </span>
                  <span className="text-sm text-muted-foreground">/ 100</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="uppercase">
                  {analysisResult.engine ? String(analysisResult.engine) : "simulated"}
                </Badge>
                <Badge className={cn(
                  "px-3 py-1 text-sm font-bold uppercase",
                  analysisResult.threatLevel === "High" || analysisResult.threatLevel === "Critical" 
                    ? "bg-destructive/10 text-destructive border-destructive/20" 
                    : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                )} variant="outline">
                  {analysisResult.threatLevel}
                </Badge>
              </div>
            </div>

            {lastIncidentId && (
              <div className="rounded-lg border bg-background p-3 text-xs text-muted-foreground">
                Incident created: #{lastIncidentId}
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Analysis Summary
              </h4>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {analysisResult.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  Detected Patterns
                </h4>
                <ul className="space-y-2">
                  {analysisResult.detectedPatterns.map((pattern: string, idx: number) => (
                    <li key={idx} className="text-xs bg-muted/50 p-2 rounded border border-border flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-yellow-500 mt-1.5 shrink-0" />
                      {pattern}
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
                  {analysisResult.recommendations.map((rec: string, idx: number) => (
                    <li key={idx} className="text-xs bg-primary/5 p-2 rounded border border-primary/10 flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      {rec}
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
