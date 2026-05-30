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
  User, Code, Book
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
      content: "Hello! I am **Hermes**, the AI Copilot of the NeoFlame platform. I monitor all alerts in the industrial network in real-time, generate reasoning traces for every detected anomaly, and propose response actions. How can I help you?",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      reasoning: "Agent initialization. Loading backend skills (IEC 62443, NIS2, NIST, ISO). Analyzing system state."
    }
  ]);
  const [input, setInput] = useState("");
  const [showReasoning, setShowReasoning] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"chat" | "state" | "skills">("chat");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // tRPC Hooks
  const chatMutation = trpc.hermes.chat.useMutation();
  const { data: skills } = trpc.hermes.getSkills.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const { data: systemState, refetch: refetchState } = trpc.hermes.getSystemState.useQuery(undefined, {
    refetchInterval: activeTab === "state" ? 2000 : false,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || chatMutation.isPending) return;

    const userMessage: Message = {
      role: "user",
      content: input,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");

    try {
      const response = await chatMutation.mutateAsync({
        message: userMessage.content,
        history: messages.map(m => ({ role: m.role, content: m.content })),
      });

      setMessages(prev => [...prev, {
        role: "assistant",
        content: response.content,
        timestamp: response.timestamp,
        reasoning: response.reasoning,
        toolsUsed: response.toolsUsed,
      }]);
      
      // Auto-refresh state inspector if active
      if (activeTab === "state") {
        refetchState();
      }
    } catch (err: any) {
      toast.error("Hermes Agent Error", { description: err.message });
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "I encountered a communication error with the core engine.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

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
              <Badge variant="outline" className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30">
                Agentic OT Defense
              </Badge>
            </h1>
            <p className="text-muted-foreground mt-1">
              Autonomous Intelligence & Control Systems Inspector
            </p>
          </div>
        </div>

        <div className="flex bg-slate-900/50 p-1 rounded-lg border border-white/5">
          <Button variant={activeTab === "chat" ? "secondary" : "ghost"} size="sm" onClick={() => setActiveTab("chat")} className={activeTab === "chat" ? "bg-slate-800" : ""}>
            <MessageSquare className="w-4 h-4 mr-2" /> Live Chat
          </Button>
          <Button variant={activeTab === "state" ? "secondary" : "ghost"} size="sm" onClick={() => setActiveTab("state")} className={activeTab === "state" ? "bg-slate-800" : ""}>
            <Code className="w-4 h-4 mr-2" /> Hermes State Inspector
          </Button>
          <Button variant={activeTab === "skills" ? "secondary" : "ghost"} size="sm" onClick={() => setActiveTab("skills")} className={activeTab === "skills" ? "bg-slate-800" : ""}>
            <Sparkles className="w-4 h-4 mr-2" /> Skill Registry
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === "chat" && (
          <Card className="h-full flex flex-col bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader className="py-4 border-b border-white/5 shrink-0">
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-indigo-400">
                  <Activity className="w-4 h-4" /> Real-time Interaction
                </CardTitle>
                <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2 animate-pulse"></span>
                  Model Online
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-slate-800 text-slate-400" : "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"}`}>
                    {msg.role === "user" ? <User className="w-4 h-4" /> : <Brain className="w-4 h-4" />}
                  </div>
                  
                  <div className={`max-w-[80%] space-y-2 ${msg.role === "user" ? "items-end" : "items-start"}`}>
                    <div className={`p-4 rounded-2xl text-sm ${msg.role === "user" ? "bg-indigo-600 text-white rounded-tr-none" : "bg-slate-800/80 text-slate-200 rounded-tl-none border border-white/5"}`}>
                      {msg.content}
                    </div>
                    
                    <div className={`flex items-center gap-3 text-xs text-slate-500 px-1 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                      <span>{msg.timestamp}</span>
                      
                      {msg.reasoning && (
                        <button 
                          onClick={() => setShowReasoning(showReasoning === idx ? null : idx)}
                          className="flex items-center gap-1 hover:text-indigo-400 transition-colors"
                        >
                          <Brain className="w-3 h-3" />
                          {showReasoning === idx ? "Hide Reasoning" : "View Reasoning"}
                        </button>
                      )}
                    </div>

                    {showReasoning === idx && msg.reasoning && (
                      <div className="mt-2 p-3 bg-slate-900/80 rounded-lg border border-indigo-500/20 text-xs text-indigo-200/80 font-mono animate-in slide-in-from-top-2">
                        <div className="flex items-center gap-2 mb-2 text-indigo-400 border-b border-indigo-500/20 pb-2">
                          <Brain className="w-3 h-3" /> Chain of Thought Trace
                        </div>
                        {msg.reasoning}
                        
                        {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                          <div className="mt-3 space-y-1">
                            <span className="text-slate-500">Executed Tools:</span>
                            {msg.toolsUsed.map((t, i) => (
                              <div key={i} className="flex items-center gap-2 text-emerald-400">
                                <ChevronRight className="w-3 h-3" /> {t}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {chatMutation.isPending && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="p-4 rounded-2xl text-sm bg-slate-800/50 text-slate-400 rounded-tl-none border border-white/5 flex items-center gap-2">
                    <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                    <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </CardContent>
            
            <div className="p-4 bg-slate-900/60 border-t border-white/5 shrink-0">
              <div className="relative">
                <Textarea 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask Hermes to investigate an anomaly, block a port, or generate a compliance report..."
                  className="min-h-[60px] pr-12 resize-none bg-slate-950/50 border-white/10 focus-visible:ring-indigo-500/50"
                  disabled={chatMutation.isPending}
                />
                <Button 
                  size="icon" 
                  className="absolute right-2 bottom-2 bg-indigo-600 hover:bg-indigo-700 h-8 w-8"
                  onClick={handleSend}
                  disabled={!input.trim() || chatMutation.isPending}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>Try: "Isolate port 502", "What is the system state?", "Are there any attacks?"</span>
                <span>Press Enter to send</span>
              </div>
            </div>
          </Card>
        )}

        {activeTab === "state" && (
          <Card className="h-full bg-slate-950 border-white/5 flex flex-col">
            <CardHeader className="border-b border-white/5 shrink-0">
              <div className="flex justify-between items-center">
                <CardTitle className="flex items-center gap-2 text-indigo-400 text-base">
                  <Code className="w-4 h-4" /> Hermes System State Inspector
                </CardTitle>
                <Button variant="outline" size="sm" onClick={() => refetchState()} className="border-white/10">
                  <Activity className="w-4 h-4 mr-2" /> Refresh
                </Button>
              </div>
              <CardDescription>Live JSON memory representation of the ICS environment from the agent's perspective.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-auto">
              <pre className="p-6 text-sm font-mono text-emerald-400 bg-transparent m-0">
                {systemState ? JSON.stringify(systemState, null, 2) : "Loading state..."}
              </pre>
            </CardContent>
          </Card>
        )}

        {activeTab === "skills" && (
          <div className="h-full overflow-y-auto pr-2 pb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {skills?.map((skill: any) => (
                <Card key={skill.id} className="bg-slate-900/40 border-white/5 backdrop-blur-md hover:border-indigo-500/30 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 border border-white/5">
                        <SkillIcon type={skill.icon} />
                      </div>
                      <Badge variant="outline" className={skill.status === 'active' ? 'border-emerald-500/30 text-emerald-400' : 'border-slate-700 text-slate-500'}>
                        {skill.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-base mt-3 font-mono">{skill.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{skill.description}</p>
                    <div className="mt-4 flex items-center justify-between text-xs font-mono text-slate-500 pt-4 border-t border-white/5">
                      <span>Executions</span>
                      <span className="text-indigo-400">{skill.triggerCount}</span>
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
