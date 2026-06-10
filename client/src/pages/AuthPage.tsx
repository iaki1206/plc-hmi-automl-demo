import { useState } from "react";
import { useLocation } from "wouter";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  ShieldAlert,
  Mail,
  Key,
  Loader2,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");

  const sendCode = trpc.auth.sendCode.useMutation({
    onSuccess: () => {
      setStep("code");
      toast.success("Verification code sent", {
        description: "Please check your email inbox.",
      });
    },
    onError: error => {
      toast.error("Failed to send code", { description: error.message });
    },
  });

  const verifyCode = trpc.auth.verifyCode.useMutation({
    onSuccess: () => {
      toast.success("Login successful", {
        description: "Welcome back to Hermes Platform.",
      });
      window.location.href = "/";
    },
    onError: error => {
      toast.error("Verification failed", { description: error.message });
    },
  });

  const handleSendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    sendCode.mutate({ email });
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;
    verifyCode.mutate({ email, code });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black p-4">
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none"></div>

      <div className="w-full max-w-md relative group">
        {/* Glow effect */}
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>

        <Card className="relative bg-slate-950/80 backdrop-blur-xl border-slate-800 shadow-2xl">
          <CardHeader className="space-y-4 pb-8">
            <div className="flex justify-center">
              <div className="h-16 w-16 rounded-2xl bg-blue-600/10 flex items-center justify-center border border-blue-500/20 shadow-[0_0_15px_rgba(37,99,235,0.2)]">
                <ShieldAlert className="h-8 w-8 text-blue-500" />
              </div>
            </div>
            <div className="space-y-2 text-center">
              <CardTitle className="text-3xl font-display font-bold tracking-tight text-white">
                NeoFlame <span className="text-blue-500">1.0</span>
              </CardTitle>
              <CardDescription className="text-slate-400 text-sm">
                Secure industrial AutoML monitoring & forensic platform
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent>
            {step === "email" ? (
              <form
                onSubmit={handleSendCode}
                className="space-y-4 animate-in slide-in-from-right-4 duration-300"
              >
                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-slate-300 text-xs font-medium uppercase tracking-wider"
                  >
                    Email Address
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="name@company.com"
                      className="pl-10 bg-slate-900/50 border-slate-700 text-white placeholder:text-slate-600 focus:ring-blue-500 focus:border-blue-500 transition-all"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-6 rounded-xl transition-all shadow-[0_4px_14px_0_rgba(37,99,235,0.39)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.23)]"
                  disabled={sendCode.isPending}
                >
                  {sendCode.isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      Request Access Code
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <form
                onSubmit={handleVerifyCode}
                className="space-y-4 animate-in slide-in-from-right-4 duration-300"
              >
                <div className="space-y-2 text-center mb-6">
                  <p className="text-sm text-slate-400">
                    We've sent a 6-digit verification code to
                  </p>
                  <p className="text-sm font-medium text-blue-400">{email}</p>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="code"
                    className="text-slate-300 text-xs font-medium uppercase tracking-wider"
                  >
                    Verification Code
                  </Label>
                  <div className="relative">
                    <Key className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <Input
                      id="code"
                      type="text"
                      maxLength={6}
                      placeholder="000000"
                      className="pl-10 bg-slate-900/50 border-slate-700 text-white placeholder:text-slate-600 text-center text-2xl tracking-[0.5em] font-mono focus:ring-blue-500 focus:border-blue-500 transition-all"
                      value={code}
                      onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <Button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-6 rounded-xl transition-all shadow-[0_4px_14px_0_rgba(37,99,235,0.39)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.23)]"
                    disabled={verifyCode.isPending}
                  >
                    {verifyCode.isPending ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      "Verify & Enter Platform"
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="text-slate-500 hover:text-white hover:bg-white/5 transition-colors"
                    onClick={() => setStep("email")}
                    disabled={verifyCode.isPending}
                  >
                    Change email address
                  </Button>
                </div>
              </form>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-4 border-t border-slate-800 pt-6">
            <div className="flex items-center gap-2 text-[10px] text-slate-500 uppercase tracking-widest font-medium">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              Secure Sovereign Environment
            </div>
            <p className="text-[10px] text-slate-600 text-center max-w-[280px]">
              By continuing, you agree to the automated data collection for
              threat intelligence and forensics.
            </p>
          </CardFooter>
        </Card>

        {/* Decorative footer info */}
        <div className="mt-8 flex justify-center gap-8">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-600 uppercase tracking-tighter">
              Status
            </span>
            <span className="text-xs font-mono text-emerald-500 flex items-center gap-1">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              Live OT Monitor
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-600 uppercase tracking-tighter">
              Nodes
            </span>
            <span className="text-xs font-mono text-slate-400">
              12 Active PLC
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-600 uppercase tracking-tighter">
              Model
            </span>
            <span className="text-xs font-mono text-slate-400">TRK25-v2.1</span>
          </div>
        </div>
      </div>
    </div>
  );
}
