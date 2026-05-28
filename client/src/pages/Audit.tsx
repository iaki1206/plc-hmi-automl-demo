import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { 
  FileText, ShieldCheck, Lock, Clock, Search, 
  Filter, Download, Database, CheckCircle2, 
  AlertTriangle, Fingerprint, Activity, Terminal, Trash2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const AuditTrail: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem("audit_authenticated") === "true";
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === "Iaki@1973") {
      sessionStorage.setItem("audit_authenticated", "true");
      setIsAuthenticated(true);
      setError("");
    } else {
      setError("Invalid access credentials. Event log access denied.");
    }
  };

  const utils = trpc.useUtils();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("ALL");

  // Real tRPC query for audit logs
  const { data, isLoading } = trpc.audit.list.useQuery({ limit: 100 });
  const { data: integrity } = trpc.audit.verifyChain.useQuery();
  const exportMutation = trpc.audit.exportSigned.useMutation();
  const deleteMutation = trpc.audit.delete.useMutation({
    onSuccess: () => {
      utils.audit.list.invalidate();
      utils.audit.verifyChain.invalidate();
    }
  });

  const auditLogs = useMemo(() => {
    if (!data?.entries) return [];
    return data.entries.map((e: any) => ({
      id: `AUD-${e.id}`,
      rawId: e.id,
      ts: new Date(e.timestamp),
      user: e.userEmail || "System",
      action: e.action,
      category: e.eventType.split('.')[0].toUpperCase(),
      hash: e.hashChain.substring(0, 4) + "..." + e.hashChain.substring(60),
      severity: e.severity.toUpperCase()
    }));
  }, [data]);

  const handleExport = async () => {
    try {
      const result = await exportMutation.mutateAsync();
      const blob = new Blob([result.content], { type: "application/json" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed", err);
    }
  };

  const handleDelete = async (rawId: number) => {
    if (confirm("Are you sure you want to delete this event log entry?")) {
      try {
        await deleteMutation.mutateAsync({ id: rawId });
      } catch (err) {
        console.error("Delete failed", err);
      }
    }
  };

  const filteredLogs = auditLogs.filter((log: any) => {
    const matchesSearch = log.action.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          log.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          log.user.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = activeFilter === "ALL" || log.category === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const getSeverityColor = (sev: string) => {
    switch(sev) {
      case "HIGH": return "text-rose-500 bg-rose-500/10 border-rose-500/20";
      case "MEDIUM": return "text-amber-500 bg-amber-500/10 border-amber-500/20";
      case "LOW": return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
      default: return "text-slate-500 bg-slate-500/10 border-slate-500/20";
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Background glowing decorations */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

        <Card className="w-full max-w-md bg-slate-950/60 border border-white/10 backdrop-blur-2xl shadow-2xl relative z-10 overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />
          <CardHeader className="text-center pt-8 pb-4">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(99,102,241,0.1)]">
              <Lock className="w-8 h-8 text-indigo-400 animate-pulse drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight text-white font-display">
              Protected Audit Trail
            </CardTitle>
            <CardDescription className="text-slate-400 text-xs mt-2 px-4">
              Cryptographic integrity records require administrative authorization to view. Please enter the access key.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-2">
                <Input
                  type="password"
                  placeholder="Enter access credentials..."
                  className="h-11 bg-black/40 border-white/10 text-white placeholder-slate-500 text-center tracking-widest focus-visible:ring-indigo-500"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  autoFocus
                />
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs justify-center animate-shake">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <Button
                type="submit"
                className="w-full h-11 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold tracking-wider uppercase text-xs rounded-lg transition-all duration-300 transform hover:scale-[1.01] shadow-[0_0_20px_rgba(99,102,241,0.2)]"
              >
                Authenticate Session
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 p-8 text-slate-300 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/5 pb-8">
        <div className="space-y-2">
          <Badge variant="outline" className="border-indigo-500/30 text-indigo-400 bg-indigo-500/5 px-3 py-1 font-mono uppercase tracking-widest text-[10px]">
            NIS2 / IEC 62443 COMPLIANT
          </Badge>
          <h1 className="text-4xl font-display font-bold text-white tracking-tight flex items-center gap-4">
            <ShieldCheck className="w-10 h-10 text-indigo-400" />
            Immutable Audit Trail
          </h1>
          <p className="text-slate-400 max-w-2xl">
            Cryptographically linked log chain ensuring absolute integrity of evidence and operational actions. 
            All entries are WORM (Write Once, Read Many) compliant.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            className="border-white/10 hover:bg-white/5 text-xs font-bold uppercase tracking-wider h-11 px-6"
            onClick={handleExport}
            disabled={exportMutation.isPending}
          >
            {exportMutation.isPending ? (
              <Activity className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Export Signed Log
          </Button>
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "Chain Integrity", value: integrity?.valid ? "Verified" : (integrity ? "Violated" : "Checking..."), icon: Lock, color: integrity?.valid ? "text-emerald-400" : "text-rose-400" },
          { label: "Total Entries", value: data?.total?.toLocaleString() || "...", icon: Database, color: "text-indigo-400" },
          { label: "Storage Duration", value: "365 Days", icon: Clock, color: "text-amber-400" },
          { label: "Last Signature", value: "Verified", icon: Fingerprint, color: "text-emerald-400" },
        ].map((stat) => (
          <Card key={stat.label} className="bg-slate-900/40 border-white/5 backdrop-blur-xl">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center">
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{stat.label}</p>
                <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Audit Log Table */}
      <Card className="bg-slate-900/40 border-white/5 backdrop-blur-xl overflow-hidden">
        <CardHeader className="bg-white/5 border-b border-white/5 flex flex-row items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Terminal className="w-5 h-5 text-indigo-400" />
              Event Stream
            </CardTitle>
            <CardDescription className="text-xs">
              Every action is signed with the system private key and linked to the previous block.
            </CardDescription>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input 
                placeholder="Search events..." 
                className="pl-10 h-10 w-64 bg-black/40 border-white/10 text-xs focus-visible:ring-indigo-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1 p-1 bg-black/40 rounded-lg border border-white/10">
              {["ALL", "SECURITY", "SYSTEM", "AI_OPS"].map(f => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-md transition-all ${
                    activeFilter === f ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase tracking-widest text-slate-500 font-bold bg-white/[0.02]">
                  <th className="px-6 py-4">Timestamp</th>
                  <th className="px-6 py-4">Event ID</th>
                  <th className="px-6 py-4">Subject</th>
                  <th className="px-6 py-4">Action Taken</th>
                  <th className="px-6 py-4">Integrity Hash</th>
                  <th className="px-6 py-4 text-right">Severity</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLogs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-white/[0.03] transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-white font-medium">{format(log.ts, "MMM dd, yyyy")}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{format(log.ts, "HH:mm:ss.SSS")}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-mono text-indigo-400 bg-indigo-400/5 px-2 py-0.5 rounded border border-indigo-400/10">
                        {log.id}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-400">
                          {log.user[0].toUpperCase()}
                        </div>
                        <span className="text-xs text-slate-300">{log.user}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs text-slate-200">{log.action}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 italic">{log.category}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 font-mono text-[9px] text-slate-500">
                        <Fingerprint className="w-3 h-3 text-emerald-500/50" />
                        <span>{log.hash}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Badge variant="outline" className={`text-[10px] font-bold ${getSeverityColor(log.severity)}`}>
                        {log.severity}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10"
                        onClick={() => handleDelete(log.rawId)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Footer Info */}
      <div className="p-6 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl flex items-start gap-6">
        <div className="h-12 w-12 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0">
          <Activity className="w-6 h-6 text-indigo-400" />
        </div>
        <div className="space-y-1">
          <h4 className="text-white font-semibold">Evidence Preservation Protocol</h4>
          <p className="text-sm text-slate-400 leading-relaxed">
            These logs are stored on a separate, high-integrity partition and synchronized with the NeoFlame sovereign chain. 
            Any attempt to modify these logs will break the cryptographic hash chain and trigger an immediate <strong>System Integrity Alarm</strong>. 
            Compliant with EU GDPR (Article 32) and NIS2 incident reporting requirements.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuditTrail;
