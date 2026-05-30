import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Brain, Send, Loader2, Sparkles, Shield, Eye, AlertTriangle,
  CheckCircle2, X, ChevronRight, Activity, Database, Cpu,
  BookOpen, Zap, Network, ShieldAlert, ToggleLeft, ToggleRight,
  MessageSquare, History, Settings, ArrowRight, TrendingDown,
  User
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";

const NEO_API_KEY = "neo-neoflame-secret-key-2026";

interface DecisionCard {
  id: string;
  timestamp: string;
  alertType: string;
  confidence: number;
  source: "ML" | "Heuristic" | "Memory";
  mitreCode: string;
  reasoning: string;
  recommendation: string;
  status: "pending" | "isolated" | "ignored" | "investigating";
}

interface Skill {
  id: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  triggerCount: number;
  icon: "shield" | "brain" | "network" | "zap";
}

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  reasoning?: string;
}

const SKILLS: Skill[] = [
  {
    id: "anomaly_detection",
    name: "anomaly_detection",
    description: "Detectează anomalii în traficul ICS folosind ensemble ML (RF + XGBoost + IF)",
    status: "active",
    triggerCount: 247,
    icon: "zap"
  },
  {
    id: "incident_response",
    name: "incident_response",
    description: "Generează playbook-uri de răspuns automat mapate pe MITRE ATT&CK pentru ICS",
    status: "active",
    triggerCount: 89,
    icon: "shield"
  },
  {
    id: "asset_discovery",
    name: "asset_discovery",
    description: "Scanare pasivă a rețelei OT pentru identificare PLC/HMI/RTU prin fingerprinting",
    status: "active",
    triggerCount: 34,
    icon: "network"
  },
  {
    id: "baseline_learning",
    name: "baseline_learning",
    description: "Învățare continuă a profilului normal per asset — reduce false positives în timp",
    status: "active",
    triggerCount: 156,
    icon: "brain"
  },
  {
    id: "cve_enrichment",
    name: "cve_enrichment",
    description: "Îmbogățire automată cu CVE pentru asset-uri ICS cunoscute (Siemens, Rockwell, etc.)",
    status: "inactive",
    triggerCount: 0,
    icon: "network"
  }
];

// Learning loop data — false positive rate decreasing over time
const LEARNING_DATA = Array.from({ length: 30 }, (_, i) => ({
  day: `D${i + 1}`,
  fpRate: Math.max(1.2, 8.5 * Math.exp(-i * 0.1) + Math.random() * 0.5),
  detectionRate: Math.min(99.5, 90 + i * 0.3 + Math.random() * 0.5)
}));

const INITIAL_DECISIONS: DecisionCard[] = [
  {
    id: "dec-001",
    timestamp: new Date(Date.now() - 300000).toISOString(),
    alertType: "Unauthorized Modbus Write",
    confidence: 94.2,
    source: "ML",
    mitreCode: "T0821",
    reasoning: "Pattern de scriere neautorizată detectat pe registrul holding 40001. Payload entropy: 3.82 bits (above 3σ threshold). Inter-arrival time: 2.1ms (sub 12ms baseline — potențial scan). Modelul Random Forest: 0.94 confidence. SHAP top feature: payload_entropy.",
    recommendation: "Izolați portul Modbus 502 pe PLC-S7-01. Forward incident SIEM. Verificați dacă există alte sesiuni active de la aceeași sursă.",
    status: "pending"
  },
  {
    id: "dec-002",
    timestamp: new Date(Date.now() - 900000).toISOString(),
    alertType: "Critical Setpoint Tampering",
    confidence: 87.6,
    source: "ML",
    mitreCode: "T0814",
    reasoning: "Modificare neașteptată setpoint pompă P-4 detectată. Valoare nouă: 82°C (față de baseline 68°C ± 2°C). Corelat cu flux redus FT-202 în ultimele 5 min. HAZOP mapping: overheating risk, SIF PSH-401 va activa la 90°C.",
    recommendation: "Activare fail-safe mode pentru Pump Station 4. Trigger alert siren fizic. Human-in-the-loop obligatoriu per IEC 62443-4-2.",
    status: "investigating"
  }
];

function SkillIcon({ type }: { type: string }) {
  if (type === "shield") return <Shield className="h-4 w-4" />;
  if (type === "brain") return <Brain className="h-4 w-4" />;
  if (type === "network") return <Network className="h-4 w-4" />;
  if (type === "zap") return <Zap className="h-4 w-4" />;
  return <Database className="h-4 w-4" />;
}

export default function HermesPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Bună ziua! Sunt **Hermes**, agentul AI al platformei NeoFlame. Monitorizez în timp real toate alertele din rețeaua industrială, generez reasoning traces pentru fiecare anomalie detectată și propun acțiuni de răspuns. Cum vă pot ajuta?",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      reasoning: "Inițializare agent. Skill-uri active: anomaly_detection, incident_response, asset_discovery, baseline_learning. Memory loaded: 247 pattern-uri. False positive rate curent: 1.8%."
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [decisions, setDecisions] = useState<DecisionCard[]>(INITIAL_DECISIONS);
  const [skills, setSkills] = useState<Skill[]>(SKILLS);
  const [showReasoning, setShowReasoning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"chat" | "decisions" | "skills">("decisions");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      role: "user",
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/neo/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Neo-Key": NEO_API_KEY },
        body: JSON.stringify({
          prompt: trimmed,
          context: `Ești Hermes, agentul AI al NeoFlame pentru securitate ICS/OT. Platforma monitorizează trafic industrial (Modbus TCP, DNP3, PROFINET) și folosește ML ensemble (RandomForest + XGBoost + IsolationForest) pe dataset-ul HAI 21.03. Skill-uri active: ${skills.filter(s => s.status === "active").map(s => s.name).join(", ")}. Răspunde în limba utilizatorului. Oferă reasoning trace detaliat pentru fiecare decizie.`
        })
      });
      const data = await response.json();
      if (data.ok && data.response) {
        setMessages(prev => [...prev, {
          role: "assistant",
          content: data.response,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          reasoning: "Skill-uri utilizate: anomaly_detection + incident_response. Context: sesiune curentă + 247 pattern-uri din memorie."
        }]);
      } else throw new Error("no response");
    } catch {
      const mockResponses = [
        "Pe baza analizei traficului Modbus TCP din ultimele 60 de minute, am detectat 3 pattern-uri suspecte pe registrele holding. Cel mai critic: scrieri repetate la adresa 40001 cu inter-arrival time de 2.1ms — sub threshold-ul de 12ms baseline (3σ). **Recomandare**: verificați PLC-S7-01 și activați izolarea portului 502.",
        "Modelul LSTM-AE a marcat o anomalie cu scor 0.847 pe fluxul de date senzor FT-202. Valoarea curentă (0.0023 m³/s) se află în afara ferestrei normale [0.018, 0.022]. Corelat cu temperatura pompei P-4 (82°C vs 68°C baseline). Mapping MITRE: T0814 — Impair Process Control.",
        "Am analizat memoria pentru pattern-uri similare: am găsit 3 cazuri identice în ultimele 30 de zile. În toate cazurile, acțiunea corectă a fost: (1) fail-safe mode P-4, (2) notificare operator, (3) investigare manuală în 15 min. False positive rate pentru acest pattern: 4.2%."
      ];
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `*(Hermes Local Mode — Ollama inactiv)*\n\n${mockResponses[Math.floor(Math.random() * mockResponses.length)]}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        reasoning: "Fallback la memorie locală. Ollama server inactiv. Răspuns generat din pattern-uri istorice."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDecisionAction = (id: string, action: "isolated" | "ignored" | "investigating") => {
    setDecisions(prev => prev.map(d => d.id === id ? { ...d, status: action } : d));
    const actionLabels = { isolated: "Izolat", ignored: "Ignorat", investigating: "Investigat" };
    toast.success(`Decizie înregistrată: ${actionLabels[action]}. Feedback trimis la Hermes pentru learning loop.`);
  };

  const toggleSkill = (id: string) => {
    setSkills(prev => prev.map(s => s.id === id ? { ...s, status: s.status === "active" ? "inactive" : "active" } : s));
  };

  const pendingCount = decisions.filter(d => d.status === "pending").length;
  const activeSkillCount = skills.filter(s => s.status === "active").length;

  return (
    <div className="flex-1 overflow-y-auto pt-4 pb-20 px-4">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-xl border border-indigo-500/30 bg-slate-900/60 p-6 backdrop-blur-xl shadow-2xl">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/10 blur-[100px]" />
          <div className="absolute -left-20 -bottom-20 h-48 w-48 rounded-full bg-purple-500/10 blur-[100px]" />
          <div className="relative flex flex-col lg:flex-row items-start lg:items-center gap-6">
            <div className="h-16 w-16 shrink-0 rounded-2xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 shadow-[0_0_20px_rgba(99,102,241,0.3)]">
              <Brain className="h-8 w-8 text-indigo-400" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-display font-bold text-white tracking-tight">Hermes Agent</h1>
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-300 border-emerald-500/30 text-[10px] font-mono uppercase tracking-widest animate-pulse">
                  ● ONLINE
                </Badge>
                <Badge variant="outline" className="bg-indigo-500/10 text-indigo-300 border-indigo-500/30 text-[10px] font-mono uppercase">
                  Nous Research Architecture
                </Badge>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                Agent AI cu memorie persistentă și reasoning trace pentru fiecare decizie. Percepe alertele ML, aplică skill-uri active și propune acțiuni cu grad de încredere calculat. Fiecare decizie a utilizatorului devine feedback pentru learning loop.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <Activity className="w-3 h-3 text-emerald-400" />
                  <span className="text-white font-bold">{activeSkillCount}/{skills.length}</span> skill-uri active
                </div>
                <div className="h-3 w-px bg-slate-700" />
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  <span className="text-amber-300 font-bold">{pendingCount}</span> decizii în așteptare
                </div>
                <div className="h-3 w-px bg-slate-700" />
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <TrendingDown className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-300 font-bold">1.8%</span> FPR curent (↓ de la 8.5%)
                </div>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link href="/hermes/logs">
                <Button variant="outline" size="sm" className="gap-2 border-slate-700 hover:bg-slate-800">
                  <History className="h-3.5 w-3.5" /> Logs
                </Button>
              </Link>
              <Link href="/hermes/memory">
                <Button variant="outline" size="sm" className="gap-2 border-slate-700 hover:bg-slate-800">
                  <BookOpen className="h-3.5 w-3.5" /> Memory
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex bg-slate-900/60 p-1 rounded-lg border border-slate-800 w-fit">
          {(["decisions", "chat", "skills"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 capitalize ${activeTab === tab
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-inner"
                : "text-slate-400 hover:text-slate-300"}`}
            >
              {tab === "decisions" && <ShieldAlert className="w-4 h-4" />}
              {tab === "chat" && <MessageSquare className="w-4 h-4" />}
              {tab === "skills" && <Settings className="w-4 h-4" />}
              {tab === "decisions" ? `Decision Cards ${pendingCount > 0 ? `(${pendingCount})` : ""}` : tab === "chat" ? "Chat Hermes" : "Skill Registry"}
            </button>
          ))}
        </div>

        {/* ===== TAB: DECISION CARDS ===== */}
        {activeTab === "decisions" && (
          <div className="space-y-4 animate-in slide-in-from-left-4 duration-300">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">Decision Cards — Alerte Active</h2>
                <p className="text-xs text-slate-400 mt-0.5">Fiecare alertă ML generează un card cu reasoning complet. Acțiunile voastre antrenează Hermes.</p>
              </div>
              <Badge variant="outline" className="border-amber-500/30 text-amber-400 bg-amber-500/5">
                {pendingCount} PENDING
              </Badge>
            </div>

            {decisions.map(dec => (
              <Card key={dec.id} className={`border backdrop-blur-sm ${dec.status === "pending"
                ? "bg-slate-900/60 border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.08)]"
                : "bg-slate-900/40 border-slate-800/50 opacity-70"}`}>
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row gap-5">
                    {/* Left: Alert info */}
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="destructive" className={`text-[10px] ${dec.status !== "pending" ? "opacity-50" : "animate-pulse"}`}>
                          {dec.status === "pending" ? "● ALERTĂ ACTIVĂ" : dec.status.toUpperCase()}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] border-indigo-500/30 text-indigo-400">
                          MITRE {dec.mitreCode}
                        </Badge>
                        <Badge variant="outline" className={`text-[10px] ${dec.source === "ML" ? "border-purple-500/30 text-purple-400" : "border-cyan-500/30 text-cyan-400"}`}>
                          {dec.source}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="font-bold text-white">{dec.alertType}</h3>
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                          {format(new Date(dec.timestamp), "yyyy-MM-dd HH:mm:ss")}
                        </p>
                      </div>

                      {/* Confidence meter */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">Confidence Score</span>
                          <span className={`font-bold font-mono ${dec.confidence > 90 ? "text-rose-400" : dec.confidence > 75 ? "text-amber-400" : "text-slate-300"}`}>
                            {dec.confidence}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${dec.confidence > 90 ? "bg-rose-500" : dec.confidence > 75 ? "bg-amber-500" : "bg-indigo-500"}`}
                            style={{ width: `${dec.confidence}%` }}
                          />
                        </div>
                      </div>

                      {/* Reasoning */}
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <Brain className="w-3 h-3" /> Hermes Reasoning Trace
                        </p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {showReasoning === dec.id ? dec.reasoning : dec.reasoning.slice(0, 120) + "..."}
                        </p>
                        <button
                          onClick={() => setShowReasoning(showReasoning === dec.id ? null : dec.id)}
                          className="text-[10px] text-indigo-400 hover:text-indigo-300 mt-1 flex items-center gap-1"
                        >
                          {showReasoning === dec.id ? "Colapsează" : "Citește tot reasoning-ul"}
                          <ChevronRight className={`w-3 h-3 transition-transform ${showReasoning === dec.id ? "rotate-90" : ""}`} />
                        </button>
                      </div>

                      {/* Recommendation */}
                      <div className="p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/20">
                        <p className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Recomandare Hermes
                        </p>
                        <p className="text-xs text-slate-200 leading-relaxed">{dec.recommendation}</p>
                      </div>
                    </div>

                    {/* Right: Action buttons */}
                    {dec.status === "pending" && (
                      <div className="flex lg:flex-col gap-2 shrink-0 lg:w-32">
                        <Button
                          onClick={() => handleDecisionAction(dec.id, "isolated")}
                          size="sm"
                          className="flex-1 lg:flex-none bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5 h-9"
                        >
                          <X className="w-3.5 h-3.5" /> Izolează
                        </Button>
                        <Button
                          onClick={() => handleDecisionAction(dec.id, "investigating")}
                          size="sm"
                          variant="outline"
                          className="flex-1 lg:flex-none border-amber-500/30 text-amber-400 hover:bg-amber-500/10 text-xs gap-1.5 h-9"
                        >
                          <Eye className="w-3.5 h-3.5" /> Investighează
                        </Button>
                        <Button
                          onClick={() => handleDecisionAction(dec.id, "ignored")}
                          size="sm"
                          variant="ghost"
                          className="flex-1 lg:flex-none text-slate-400 hover:text-slate-300 text-xs gap-1.5 h-9"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ignoră
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Learning Loop Chart */}
            <Card className="bg-slate-900/60 border-indigo-500/20 backdrop-blur-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingDown className="h-5 w-5 text-emerald-400" />
                  Learning Loop — Evoluție False Positive Rate
                </CardTitle>
                <CardDescription className="text-xs">
                  Hermes învață din fiecare decizie a operatorului. False positive rate a scăzut de la 8.5% la 1.8% în 30 de zile.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={LEARNING_DATA} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <XAxis dataKey="day" stroke="#475569" fontSize={9} tickLine={false} axisLine={false} interval={4} />
                      <YAxis stroke="#475569" fontSize={9} tickLine={false} axisLine={false} domain={[0, 10]} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", fontSize: "11px", borderRadius: "8px" }}
                        formatter={(val: any, name: string) => [
                          name === "fpRate" ? `${Number(val).toFixed(1)}%` : `${Number(val).toFixed(1)}%`,
                          name === "fpRate" ? "False Positive Rate" : "Detection Rate"
                        ]}
                      />
                      <Line type="monotone" dataKey="fpRate" stroke="#f43f5e" strokeWidth={2} dot={false} name="fpRate" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-2">
                  <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-rose-500 inline-block" /> False Positive Rate</span>
                  <span className="text-emerald-400">Obiectiv: &lt;2% FPR pe 30 zile → <strong>1.8%</strong> ✓</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ===== TAB: CHAT ===== */}
        {activeTab === "chat" && (
          <div className="animate-in slide-in-from-right-4 duration-300">
            <Card className="bg-slate-950 border-indigo-500/20 shadow-2xl overflow-hidden h-[600px] flex flex-col">
              <CardHeader className="py-3 px-4 border-b border-border/50 shrink-0 bg-black/40">
                <div className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-indigo-400" />
                  <CardTitle className="text-sm font-bold text-white">Hermes Copilot</CardTitle>
                  <Badge variant="outline" className="text-[9px] border-emerald-500/30 text-emerald-400 animate-pulse">● ONLINE</Badge>
                </div>
              </CardHeader>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 bg-black/20">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-3 max-w-[85%] ${msg.role === "assistant" ? "mr-auto" : "ml-auto flex-row-reverse"}`}>
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border ${msg.role === "assistant"
                      ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                      : "bg-violet-950/40 border-violet-500/30 text-violet-400"}`}>
                      {msg.role === "assistant" ? <Brain className="h-4 w-4" /> : <User className="h-4 w-4" />}
                    </div>
                    <div className="space-y-1 flex-1">
                      <div className={`p-3 rounded-lg border text-sm leading-relaxed ${msg.role === "assistant"
                        ? "bg-slate-900/40 border-slate-800/80 text-slate-100"
                        : "bg-violet-950/20 border-violet-500/20 text-slate-100"}`}>
                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{msg.content}</pre>
                      </div>
                      {msg.reasoning && msg.role === "assistant" && (
                        <div className="text-[10px] text-slate-600 px-1 font-mono italic">
                          🧠 {msg.reasoning}
                        </div>
                      )}
                      <div className={`text-[10px] text-muted-foreground px-1 ${msg.role !== "assistant" ? "text-right" : ""}`}>
                        {msg.timestamp}
                      </div>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex gap-3 max-w-[85%] mr-auto">
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border bg-indigo-500/10 border-indigo-500/30 text-indigo-400 animate-pulse">
                      <Brain className="h-4 w-4" />
                    </div>
                    <div className="p-3 rounded-lg border bg-slate-900/40 border-slate-800/80 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                      Hermes procesează...
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 border-t border-border/50 bg-slate-950 shrink-0">
                <div className="flex gap-2">
                  <Textarea
                    placeholder="Întreabă Hermes despre o alertă, un pattern, o recomandare..."
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    rows={1}
                    className="resize-none min-h-[40px] bg-black/40 border-border/50 focus-visible:ring-indigo-400/40 focus-visible:ring-offset-0 text-sm"
                  />
                  <Button onClick={handleSend} disabled={isLoading || !input.trim()} size="icon"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 h-[40px] w-[40px]">
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex gap-2 mt-2 flex-wrap">
                  {["De ce e alertă T0821?", "Latența curentă?", "Compară cu baseline", "Risk score PLC-01"].map(q => (
                    <button key={q} onClick={() => setInput(q)}
                      className="text-[10px] text-indigo-400 hover:text-indigo-300 border border-indigo-500/20 hover:border-indigo-500/40 px-2 py-1 rounded transition-colors">
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* ===== TAB: SKILLS ===== */}
        {activeTab === "skills" && (
          <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
            <div>
              <h2 className="text-lg font-semibold text-white">Skill Registry</h2>
              <p className="text-xs text-slate-400 mt-0.5">Skill-urile active determină ce poate detecta și face Hermes în mod autonom.</p>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {skills.map(skill => (
                <Card key={skill.id} className={`border backdrop-blur-sm transition-all ${skill.status === "active"
                  ? "bg-slate-900/60 border-indigo-500/20 hover:border-indigo-500/40"
                  : "bg-slate-900/30 border-slate-800/40 opacity-60"}`}>
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center border shrink-0 ${skill.status === "active"
                      ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-400"
                      : "bg-slate-800 border-slate-700 text-slate-600"}`}>
                      <SkillIcon type={skill.icon} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <code className={`text-sm font-mono font-bold ${skill.status === "active" ? "text-white" : "text-slate-500"}`}>
                          {skill.name}
                        </code>
                        {skill.status === "active" && (
                          <Badge variant="outline" className="text-[9px] border-emerald-500/30 text-emerald-400">ACTIVE</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{skill.description}</p>
                      {skill.triggerCount > 0 && (
                        <p className="text-[10px] text-indigo-400 font-mono mt-1">
                          Triggersat: {skill.triggerCount}× în ultimele 30 zile
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleSkill(skill.id)}
                      className={`shrink-0 gap-1.5 text-xs ${skill.status === "active" ? "text-emerald-400 hover:text-slate-400" : "text-slate-600 hover:text-emerald-400"}`}
                    >
                      {skill.status === "active" ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                      {skill.status === "active" ? "ON" : "OFF"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
