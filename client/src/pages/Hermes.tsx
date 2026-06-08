import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Brain,
  Send,
  Loader2,
  Sparkles,
  Shield,
  Eye,
  AlertTriangle,
  CheckCircle2,
  X,
  ChevronRight,
  Activity,
  Database,
  Cpu,
  BookOpen,
  Zap,
  Network,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  MessageSquare,
  History,
  Settings,
  ArrowRight,
  TrendingDown,
  User,
  Code,
  Book,
  Link as LinkIcon,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  reasoning?: string;
  toolsUsed?: string[];
}

function SkillIcon({ type }: { type: string }) {
  if (type === "shield") return <Shield className="h-4 w-4" />;
  if (type === "brain") return <Brain className="h-4 w-4" />;
  if (type === "network") return <Network className="h-4 w-4" />;
  if (type === "zap") return <Zap className="h-4 w-4" />;
  if (type === "book") return <Book className="h-4 w-4" />;
  return <Database className="h-4 w-4" />;
}

export default function HermesPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I am **Hermes**, the AI Copilot of the Hermes platform. I monitor all alerts in the industrial network in real-time, generate reasoning traces for every detected anomaly, and propose response actions. How can I help you?",
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      reasoning:
        "Agent initialization. Loading backend skills (IEC 62443, NIS2, NIST, ISO). Analyzing system state.",
    },
  ]);
  const [activeTab, setActiveTab] = useState<"chat" | "skills" | "state">(
    "chat"
  );
  const [memoryOsMode, setMemoryOsMode] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // tRPC Hooks
  const { data: skills } = trpc.hermes.getSkills.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const { data: systemState, refetch: refetchState } =
    trpc.hermes.getSystemState.useQuery(undefined, {
      refetchInterval: activeTab === "state" ? 2000 : false,
    });

  const chatMutation = trpc.hermes.chat.useMutation();
  const chatMemoryMutation = trpc.hermesMemory.chatWithMemory.useMutation();

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      role: "user",
      content: inputValue,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");

    try {
      let res;
      if (memoryOsMode) {
        res = await chatMemoryMutation.mutateAsync({
          message: userMessage.content,
        });
      } else {
        res = await chatMutation.mutateAsync({ message: userMessage.content });
      }
      setMessages(prev => [...prev, res as Message]);
    } catch (e: any) {
      toast.error(e.message || "Failed to communicate with Hermes.");
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-500/10 rounded-xl border border-indigo-500/20">
            <Brain className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
              Hermes Copilot
              <Badge
                variant="outline"
                className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
              >
                Agentic OT Defence
              </Badge>
            </h1>
            <p className="text-muted-foreground mt-1">
              Autonomous Intelligence & Control Systems Inspector
            </p>
          </div>
        </div>

        <div className="flex bg-slate-900/50 p-1 rounded-lg border border-white/5 items-center">
          <Button
            variant={activeTab === "chat" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("chat")}
            className={activeTab === "chat" ? "bg-slate-800" : ""}
          >
            <MessageSquare className="w-4 h-4 mr-2" /> Chat
          </Button>
          <Button
            variant={activeTab === "skills" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("skills")}
            className={activeTab === "skills" ? "bg-slate-800" : ""}
          >
            <Sparkles className="w-4 h-4 mr-2" /> Skill Registry
          </Button>
          <Button
            variant={activeTab === "state" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("state")}
            className={activeTab === "state" ? "bg-slate-800" : ""}
          >
            <Code className="w-4 h-4 mr-2" /> Hermes State Inspector
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === "chat" && (
          <Card className="h-full bg-slate-900/40 border-white/5 flex flex-col backdrop-blur-md">
            <CardHeader className="border-b border-white/5 shrink-0 flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="w-5 h-5 text-indigo-400" />
                  Live Command & Control
                </CardTitle>
                <CardDescription>Interact with Hermes Copilot</CardDescription>
              </div>
              <div className="flex items-center gap-3 bg-slate-950 px-3 py-1.5 rounded-lg border border-white/10">
                {/* 
                  NOTE: DO NOT DELETE Memory-OS!
                  Nu o sterge si noteaza-o ca nici la cererea de stergere a fisierelor redundante sa nu fie starsa, 
                  laso in aplicatie dar total nefunctionala, consuma prea mult procesor si memorie de care nu dispun.
                */}
                <span className="text-xs font-semibold text-slate-500">
                  Memory OS Mode (Disabled)
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled
                  className="h-8 w-8 hover:bg-transparent opacity-50 cursor-not-allowed"
                >
                  <ToggleLeft className="w-6 h-6 text-slate-500" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col p-4 overflow-hidden gap-4">
              <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    {m.role === "assistant" && (
                      <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 shrink-0">
                        <Brain className="w-4 h-4 text-indigo-400" />
                      </div>
                    )}
                    <div
                      className={`flex flex-col max-w-[80%] ${m.role === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`p-3 rounded-2xl ${m.role === "user" ? "bg-indigo-500 text-white rounded-tr-sm" : "bg-slate-800 text-slate-200 rounded-tl-sm border border-white/5"}`}
                      >
                        {m.content}
                      </div>

                      {m.role === "assistant" && m.reasoning && (
                        <div className="mt-2 text-xs text-slate-400 bg-slate-950 p-2 rounded-lg border border-white/5 w-full">
                          <div className="flex items-center gap-1 mb-1 font-semibold text-indigo-300">
                            <Activity className="w-3 h-3" /> Agent Reasoning
                            Trace
                          </div>
                          {m.reasoning}
                          {m.toolsUsed && m.toolsUsed.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-white/5 flex gap-2 flex-wrap">
                              {m.toolsUsed.map(t => (
                                <Badge
                                  key={t}
                                  variant="outline"
                                  className="text-[10px] bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
                                >
                                  {t}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      <span className="text-[10px] text-slate-500 mt-1">
                        {m.timestamp}
                      </span>
                    </div>
                    {m.role === "user" && (
                      <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-slate-300" />
                      </div>
                    )}
                  </div>
                ))}
                {(chatMutation.isPending || chatMemoryMutation.isPending) && (
                  <div className="flex gap-3 justify-start">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 shrink-0">
                      <Brain className="w-4 h-4 text-indigo-400 animate-pulse" />
                    </div>
                    <div className="bg-slate-800 p-3 rounded-2xl rounded-tl-sm border border-white/5">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="pt-2">
                <div className="relative">
                  <Textarea
                    value={inputValue}
                    onChange={e => setInputValue(e.target.value)}
                    placeholder={
                      memoryOsMode
                        ? "Message Hermes (Memory OS active)..."
                        : "Message Hermes Copilot..."
                    }
                    className="min-h-[60px] max-h-[150px] pr-12 bg-slate-950 border-white/10 resize-none"
                    onKeyDown={e => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  <Button
                    size="icon"
                    className="absolute bottom-2 right-2 h-8 w-8 bg-indigo-500 hover:bg-indigo-600"
                    onClick={handleSendMessage}
                    disabled={
                      !inputValue.trim() ||
                      chatMutation.isPending ||
                      chatMemoryMutation.isPending
                    }
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {activeTab === "state" && (
          <Card className="h-full bg-slate-950 border-white/5 flex flex-col">
            <CardHeader className="border-b border-white/5 shrink-0">
              <div className="flex justify-between items-center">
                <CardTitle className="flex items-center gap-2 text-indigo-400 text-base">
                  <Code className="w-4 h-4" /> Hermes System State Inspector
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetchState()}
                  className="border-white/10"
                >
                  <Activity className="w-4 h-4 mr-2" /> Refresh
                </Button>
              </div>
              <CardDescription>
                Live JSON memory representation of the ICS environment from the
                agent's perspective.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-auto">
              <pre className="p-6 text-sm font-mono text-emerald-400 bg-transparent m-0">
                {systemState
                  ? JSON.stringify(systemState, null, 2)
                  : "Loading state..."}
              </pre>
            </CardContent>
          </Card>
        )}

        {activeTab === "skills" && (
          <div className="h-full overflow-y-auto pr-2 pb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {skills?.map((skill: any) => (
                <Card
                  key={skill.id}
                  className="bg-slate-900/40 border-white/5 backdrop-blur-md hover:border-indigo-500/30 transition-colors"
                >
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 border border-white/5">
                        <SkillIcon type={skill.icon} />
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          skill.status === "active"
                            ? "border-emerald-500/30 text-emerald-400"
                            : "border-slate-700 text-slate-500"
                        }
                      >
                        {skill.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-base mt-3 font-mono">
                      {skill.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {skill.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between text-xs font-mono text-slate-500 pt-4 border-t border-white/5">
                      <span>Executions</span>
                      <span className="text-indigo-400">
                        {skill.triggerCount}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {!skills && (
              <div className="flex justify-center p-12 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
