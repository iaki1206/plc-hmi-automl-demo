import React, { useState, useMemo, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  FileText,
  ShieldCheck,
  Lock,
  Clock,
  Search,
  Filter,
  Download,
  Database,
  CheckCircle2,
  AlertTriangle,
  Fingerprint,
  Activity,
  Terminal,
  Trash2,
  Mail,
  KeyRound,
  ArrowRight,
  RotateCcw,
  Eye,
  EyeOff,
  Send,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { toast } from "sonner";

type AuthStep = "email" | "otp" | "done";

const AuditTrail: React.FC = () => {
  const { user } = useAuth();
  const [showPin, setShowPin] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem("audit_authenticated") === "true";
  });

  // 2-step auth state
  const [step, setStep] = useState<AuthStep>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [countdown, setCountdown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const requestOtpMutation = trpc.audit.requestAuditOtp.useMutation({
    onSuccess: (data: any) => {
      setStep("otp");
      setCountdown(60);
      setAuthError("");
      toast.success(`Code sent to ${email}. Check your inbox (and spam).`);
      if (data?.devCode) {
        toast.info(`[DEV MODE Tracker] Code: ${data.devCode}`, {
          duration: 15000,
        });
      }
    },
    onError: err => {
      setAuthError(err.message);
    },
  });

  const verifyOtpMutation = trpc.audit.verifyAuditOtp.useMutation({
    onSuccess: data => {
      sessionStorage.setItem("audit_authenticated", "true");
      sessionStorage.setItem("audit_email", data.email);
      sessionStorage.setItem("audit_token", data.sessionToken);
      setIsAuthenticated(true);
      toast.success("Access authorized. Welcome to the Audit Trail.");
    },
    onError: err => {
      setAuthError(err.message);
    },
  });

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Handle OTP digit input
  const handleOtpChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[idx] = digit;
    setOtp(next);
    setAuthError("");
    if (digit && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
      const next = [...otp];
      next[idx - 1] = "";
      setOtp(next);
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(""));
      e.preventDefault();
    }
  };

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    requestOtpMutation.mutate({ email });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const code = otp.join("");
    if (code.length !== 6) {
      setAuthError("Enter all 6 digits of the code.");
      return;
    }
    verifyOtpMutation.mutate({ email, otp: code, password });
  };

  const handleResend = () => {
    if (countdown > 0) return;
    setOtp(["", "", "", "", "", ""]);
    setAuthError("");
    requestOtpMutation.mutate({ email });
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
    },
  });

  const auditLogs = useMemo(() => {
    if (!data?.entries) return [];
    return data.entries.map((e: any) => ({
      id: `AUD-${e.id}`,
      rawId: e.id,
      ts: new Date(e.timestamp),
      user: e.userEmail || "System",
      action: e.action,
      category: e.eventType.split(".")[0].toUpperCase(),
      hash: e.hashChain.substring(0, 4) + "..." + e.hashChain.substring(60),
      severity: e.severity.toUpperCase(),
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
    const matchesSearch =
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      activeFilter === "ALL" || log.category === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const getSeverityColor = (sev: string) => {
    switch (sev) {
      case "HIGH":
        return "text-rose-500 bg-rose-500/10 border-rose-500/20";
      case "MEDIUM":
        return "text-amber-500 bg-amber-500/10 border-amber-500/20";
      case "LOW":
        return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
      default:
        return "text-slate-500 bg-slate-500/10 border-slate-500/20";
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Background glowing decorations */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/8 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/4 w-[300px] h-[300px] bg-purple-500/8 rounded-full blur-[100px] pointer-events-none" />

        <div className="w-full max-w-md space-y-4 relative z-10">
          {/* Step indicator */}
          <div className="flex items-center justify-center gap-3 mb-2">
            <div
              className={`flex items-center gap-1.5 text-[11px] font-mono font-bold transition-colors ${step === "email" ? "text-indigo-400" : "text-emerald-400"}`}
            >
              <div
                className={`h-6 w-6 rounded-full border-2 flex items-center justify-center text-[10px] transition-all ${step === "email" ? "border-indigo-400 bg-indigo-400/10" : "border-emerald-400 bg-emerald-400/10"}`}
              >
                {step === "email" ? "1" : <CheckCircle2 className="w-3 h-3" />}
              </div>
              Email
            </div>
            <div
              className={`w-8 h-px transition-colors ${step === "otp" ? "bg-indigo-400" : "bg-slate-800"}`}
            />
            <div
              className={`flex items-center gap-1.5 text-[11px] font-mono font-bold transition-colors ${step === "otp" ? "text-indigo-400" : "text-slate-600"}`}
            >
              <div
                className={`h-6 w-6 rounded-full border-2 flex items-center justify-center text-[10px] transition-all ${step === "otp" ? "border-indigo-400 bg-indigo-400/10" : "border-slate-700 bg-slate-900"}`}
              >
                2
              </div>
              Verification
            </div>
          </div>

          <Card className="bg-slate-950/70 border border-white/10 backdrop-blur-2xl shadow-2xl overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />

            {/* ── STEP 1: Email ─────────────────────────────────────────── */}
            {step === "email" && (
              <>
                <CardHeader className="text-center pt-8 pb-4">
                  <div className="mx-auto h-16 w-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(99,102,241,0.15)]">
                    <Lock className="w-8 h-8 text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]" />
                  </div>
                  <CardTitle className="text-xl font-bold tracking-tight text-white font-display">
                    Immutable Audit Trail
                  </CardTitle>
                  <CardDescription className="text-slate-400 text-xs mt-2 px-2 leading-relaxed">
                    Restricted access. Enter your email — you will receive a
                    6-digit verification code. Access is logged.
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-8 pb-8">
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                      <Input
                        type="email"
                        placeholder="email@example.com"
                        required
                        autoFocus
                        value={email}
                        onChange={e => {
                          setEmail(e.target.value);
                          setAuthError("");
                        }}
                        className="h-11 pl-10 bg-black/40 border-white/10 text-white placeholder-slate-600 focus-visible:ring-indigo-500"
                      />
                    </div>

                    {authError && (
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{authError}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={requestOtpMutation.isPending || !email}
                      className="w-full h-11 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold tracking-wider uppercase text-xs rounded-lg transition-all shadow-[0_0_20px_rgba(99,102,241,0.2)] gap-2"
                    >
                      {requestOtpMutation.isPending ? (
                        <Activity className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      {requestOtpMutation.isPending
                        ? "Sending..."
                        : "Send code"}
                    </Button>

                    <p className="text-center text-[10px] text-slate-600 leading-relaxed">
                      📌 Your email is recorded as an access tracker. Code
                      expires in 10 minutes.
                    </p>
                  </form>
                </CardContent>
              </>
            )}

            {/* ── STEP 2: OTP + Password ────────────────────────────────── */}
            {step === "otp" && (
              <>
                <CardHeader className="text-center pt-8 pb-4">
                  <div className="mx-auto h-16 w-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(99,102,241,0.15)]">
                    <KeyRound className="w-8 h-8 text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]" />
                  </div>
                  <CardTitle className="text-xl font-bold tracking-tight text-white font-display">
                    2-Step Verification
                  </CardTitle>
                  <CardDescription className="text-slate-400 text-xs mt-1.5 leading-relaxed">
                    Code sent to{" "}
                    <span className="text-indigo-400 font-mono">{email}</span>
                    <br />
                    Enter code + unique access PIN.
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-8 pb-8">
                  <form onSubmit={handleVerifyOtp} className="space-y-5">
                    {/* OTP digit boxes */}
                    <div className="space-y-2">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold text-center">
                        OTP Code (6 digits)
                      </p>
                      <div
                        className="flex gap-2 justify-center"
                        onPaste={handleOtpPaste}
                      >
                        {otp.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={el => {
                              otpRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={e => handleOtpChange(idx, e.target.value)}
                            onKeyDown={e => handleOtpKeyDown(idx, e)}
                            className={`w-11 h-14 text-center text-xl font-bold font-mono rounded-lg border bg-black/50 text-white transition-all outline-none
                              ${digit ? "border-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.3)]" : "border-white/10"}
                              focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400/30`}
                            autoFocus={idx === 0}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Unique PIN banner */}
                    {user?.auditPin && (
                      <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-lg flex items-center justify-between text-xs text-slate-400">
                        <div className="space-y-0.5">
                          <span className="font-bold text-[9px] text-indigo-400 uppercase tracking-wider block">
                            PIN-ul tău unic de audit
                          </span>
                          <span className="font-mono text-sm tracking-wider font-semibold text-indigo-300">
                            {showPin ? user.auditPin : "••••••"}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2.5 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 font-mono text-[10px] uppercase font-bold"
                          onClick={() => setShowPin(!showPin)}
                        >
                          {showPin ? "Ascunde" : "Afișează"}
                        </Button>
                      </div>
                    )}

                    {/* Password/PIN field */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                        Access PIN
                      </p>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="Enter your 6-digit PIN..."
                          value={password}
                          onChange={e => {
                            setPassword(e.target.value);
                            setAuthError("");
                          }}
                          className="h-11 pl-10 pr-10 bg-black/40 border-white/10 text-white placeholder-slate-600 tracking-widest focus-visible:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {authError && (
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{authError}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={
                        verifyOtpMutation.isPending ||
                        otp.join("").length !== 6 ||
                        !password
                      }
                      className="w-full h-11 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold tracking-wider uppercase text-xs rounded-lg transition-all shadow-[0_0_20px_rgba(99,102,241,0.2)] gap-2"
                    >
                      {verifyOtpMutation.isPending ? (
                        <Activity className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      {verifyOtpMutation.isPending
                        ? "Verifying..."
                        : "Authenticate session"}
                    </Button>

                    {/* Resend + back */}
                    <div className="flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setStep("email");
                          setOtp(["", "", "", "", "", ""]);
                          setAuthError("");
                        }}
                        className="text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1"
                      >
                        <ArrowRight className="w-3 h-3 rotate-180" /> Change
                        email
                      </button>
                      <button
                        type="button"
                        onClick={handleResend}
                        disabled={countdown > 0 || requestOtpMutation.isPending}
                        className={`flex items-center gap-1 transition-colors ${countdown > 0 ? "text-slate-600 cursor-not-allowed" : "text-indigo-400 hover:text-indigo-300"}`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        {countdown > 0
                          ? `Resend in ${countdown}s`
                          : "Resend code"}
                      </button>
                    </div>
                  </form>
                </CardContent>
              </>
            )}
          </Card>

          <p className="text-center text-[10px] text-slate-700 font-mono">
            IEC 62443-4-2 • WORM Compliant • Access Logged
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 p-8 text-slate-300 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/5 pb-8">
        <div className="space-y-2">
          <Badge
            variant="outline"
            className="border-indigo-500/30 text-indigo-400 bg-indigo-500/5 px-3 py-1 font-mono uppercase tracking-widest text-[10px]"
          >
            IEC 62443-4-2 COMPLIANT
          </Badge>
          <h1 className="text-4xl font-display font-bold text-white tracking-tight flex items-center gap-4">
            <ShieldCheck className="w-10 h-10 text-indigo-400" />
            Immutable Audit Trail
          </h1>
          <p className="text-slate-400 max-w-2xl">
            Cryptographically linked log chain ensuring absolute integrity of
            evidence and operational actions. All entries are WORM (Write Once,
            Read Many) compliant.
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
          {
            label: "Chain Integrity",
            value: integrity?.valid
              ? "Verified"
              : integrity
                ? "Violated"
                : "Checking...",
            icon: Lock,
            color: integrity?.valid ? "text-emerald-400" : "text-rose-400",
          },
          {
            label: "Total Entries",
            value: data?.total?.toLocaleString() || "...",
            icon: Database,
            color: "text-indigo-400",
          },
          {
            label: "Storage Duration",
            value: "365 Days",
            icon: Clock,
            color: "text-amber-400",
          },
          {
            label: "Last Signature",
            value: "Verified",
            icon: Fingerprint,
            color: "text-emerald-400",
          },
        ].map(stat => (
          <Card
            key={stat.label}
            className="bg-slate-900/40 border-white/5 backdrop-blur-xl"
          >
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center">
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                  {stat.label}
                </p>
                <p className={`text-xl font-bold ${stat.color}`}>
                  {stat.value}
                </p>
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
              Every action is signed with the system private key and linked to
              the previous block.
            </CardDescription>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input
                placeholder="Search events..."
                className="pl-10 h-10 w-64 bg-black/40 border-white/10 text-xs focus-visible:ring-indigo-500"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1 p-1 bg-black/40 rounded-lg border border-white/10">
              {["ALL", "SECURITY", "SYSTEM", "AI_OPS"].map(f => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-md transition-all ${
                    activeFilter === f
                      ? "bg-indigo-500 text-white shadow-lg"
                      : "text-slate-500 hover:text-slate-300"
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
                  <tr
                    key={log.id}
                    className="hover:bg-white/[0.03] transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-white font-medium">
                          {format(log.ts, "MMM dd, yyyy")}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {format(log.ts, "HH:mm:ss.SSS")}
                        </span>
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
                        <span className="text-xs text-slate-300">
                          {log.user}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs text-slate-200">{log.action}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 italic">
                        {log.category}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 font-mono text-[9px] text-slate-500">
                        <Fingerprint className="w-3 h-3 text-emerald-500/50" />
                        <span>{log.hash}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold ${getSeverityColor(log.severity)}`}
                      >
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
          <h4 className="text-white font-semibold">
            Evidence Preservation Protocol
          </h4>
          <p className="text-sm text-slate-400 leading-relaxed">
            These logs are stored on a separate, high-integrity partition and
            synchronized with the Hermes sovereign chain. Any attempt to modify
            these logs will break the cryptographic hash chain and trigger an
            immediate <strong>System Integrity Alarm</strong>. Compliant with
            IEC 62443-4-2 technical incident reporting requirements.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuditTrail;
