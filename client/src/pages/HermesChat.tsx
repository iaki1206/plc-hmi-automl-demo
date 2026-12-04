import { useState, useRef, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Send,
  Sparkles,
  Brain,
  User,
  Trash2,
  Loader2,
  ShieldAlert,
  MessageSquare,
  ArrowRight,
  Terminal,
  X,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const HERMES_API_KEY = "hermes-hermes-secret-key-2026";

const getPageContext = () => {
  const path = window.location.pathname;
  let pageDesc = "";
  if (path === "/")
    pageDesc =
      "Dashboard Overview page showing system health, active incidents count, online assets, and anomaly rate trends.";
  else if (path.startsWith("/experiments"))
    pageDesc =
      "AutoML Experiments page where the user compares ML runs (using metrics like F1, Precision, Recall, eTaP, eTaR, and eTaF1) and runs sweeps.";
  else if (path.startsWith("/assets"))
    pageDesc =
      "Asset Inventory page listing PLC, HMI, SCADA, RTU, Switch, and IED devices discovered on the network.";
  else if (path.startsWith("/incidents"))
    pageDesc =
      "Security Incidents page showing active alerts (like Modbus write anomalies or DNP3 intrusions).";
  else if (path.startsWith("/topology"))
    pageDesc =
      "OT Network Topology Map page where discovered nodes and communication flows are shown visually.";
  else if (path.startsWith("/traffic"))
    pageDesc =
      "Network Traffic Analyser page displaying real-time packets, protocols, and raw hex payloads.";
  else if (path.startsWith("/compliance"))
    pageDesc =
      "Compliance & Standards page (IEC 62443-4-2 technical assessment).";
  else if (path.startsWith("/digital-twin"))
    pageDesc = "Process Digital Twin / SWaT simulator page.";
  else if (path.startsWith("/edge"))
    pageDesc =
      "Edge Deployment page which exports optimised models (INT8 quantisation) to edge probes.";
  else pageDesc = `the page at path '${path}'`;

  return `The user is currently viewing the ${pageDesc}.`;
};

export default function HermesChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello, I'm Hermes Copilot. How can I assist you today?",
      timestamp: new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Listen to toggle event from Layout header
  useEffect(() => {
    const handleToggle = () => setIsOpen(prev => !prev);
    window.addEventListener("toggle-hermes-chat", handleToggle);
    return () => window.removeEventListener("toggle-hermes-chat", handleToggle);
  }, []);

  const handleSend = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    // Add user message
    const userMsg: Message = {
      role: "user",
      content: trimmed,
      timestamp: new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/hermes/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hermes-Key": HERMES_API_KEY,
        },
        body: JSON.stringify({
          prompt: trimmed,
          context: `${getPageContext()} The platform targets anomaly detection in ICS/OT network traffic using TRK25 features and a soft-voting ensemble (RandomForest, XGBoost, IsolationForest) evaluated on the HAI 21.03 dataset. Respond in English.`,
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch (e) {
        throw new Error("Failed to parse JSON");
      }

      if (data.ok && data.response) {
        const assistantMsg: Message = {
          role: "assistant",
          content: data.response,
          timestamp: new Date().toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setMessages(prev => [...prev, assistantMsg]);
      } else {
        throw new Error(data.error || "Model response empty or invalid");
      }
    } catch (error: any) {
      console.warn(
        "Falling back to mocked response because API failed:",
        error.message
      );
      // Fallback mock response so the button "works"
      const mockResponses = [
        "Modbus TCP lacks built-in encryption and authentication, which makes it highly vulnerable to command injection and unauthorized register writes. Deep packet inspection (DPI) via Astraea is recommended to monitor Level 1/2 traffic.",
        "IEC 62443 establishes zones and conduits to segment the network, isolating critical control loops (like PLCs) from general enterprise traffic to prevent lateral movement during a security breach.",
        "The TRK25 module monitors 25 key packet features (such as inter-arrival times, sequence deltas, and payload entropy) to detect protocol drift and identify malicious traffic anomalies.",
        "To view active alerts, access the 'Security Incidents' page. Real-time monitoring detects unauthorized setpoint modifications or flooding on industrial ports (e.g., Modbus 502, DNP3 20000).",
      ];
      const randomResponse =
        mockResponses[Math.floor(Math.random() * mockResponses.length)];

      const assistantMsg: Message = {
        role: "assistant",
        content: `(Local/demo response — Ollama server is not active)\n\n${randomResponse}`,
        timestamp: new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages(prev => [...prev, assistantMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const clearChat = () => {
    if (confirm("Are you sure you want to clear the conversation history?")) {
      setMessages([
        {
          role: "assistant",
          content: "Conversation history cleared. How can I help you?",
          timestamp: new Date().toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
      toast.info("Conversation cleared");
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <Card className="w-[450px] h-[600px] max-h-[80vh] flex flex-col bg-slate-950 border-primary/30 shadow-2xl overflow-hidden mb-4 rounded-xl">
          <CardHeader className="py-3 px-4 border-b border-border/50 shrink-0 flex flex-row justify-between items-center bg-black/40">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1.5">
                Hermes Copilot
              </CardTitle>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={clearChat}
                className="h-8 w-8 text-muted-foreground hover:text-red-400"
                title="Clear Chat"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                title="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 bg-black/20">
            {messages.map((msg, i) => {
              const isAssistant = msg.role === "assistant";
              return (
                <div
                  key={i}
                  className={`flex gap-3 max-w-[85%] ${isAssistant ? "mr-auto" : "ml-auto flex-row-reverse"}`}
                >
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border ${
                      isAssistant
                        ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                        : "bg-violet-950/40 border-violet-500/30 text-violet-400"
                    }`}
                  >
                    {isAssistant ? (
                      <Brain className="h-4 w-4" />
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div
                      className={`p-3 rounded-lg border text-sm leading-relaxed ${
                        isAssistant
                          ? "bg-slate-900/40 border-slate-800/80 text-slate-100"
                          : "bg-violet-950/20 border-violet-500/20 text-slate-100"
                      }`}
                    >
                      <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                        {msg.content}
                      </pre>
                    </div>
                    <div
                      className={`text-[10px] text-muted-foreground px-1 ${!isAssistant && "text-right"}`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border bg-indigo-500/10 border-indigo-500/30 text-indigo-400 animate-pulse">
                  <Brain className="h-4 w-4" />
                </div>
                <div className="p-3 rounded-lg border bg-slate-900/40 border-slate-800/80 text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                  Hermes is processing context...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </CardContent>

          <div className="p-3 border-t border-border/50 bg-slate-950 shrink-0 space-y-3">
            {/* Quick Links to Hermes Capabilities */}
            <div className="flex flex-wrap gap-2 pt-1 pb-2">
              <a
                href="/hermes"
                className="text-[10px] flex items-center gap-1 font-mono text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-1 rounded transition-colors border border-indigo-500/20"
              >
                <ShieldAlert className="h-3 w-3" /> Learning Loop
              </a>
              <a
                href="/hermes"
                className="text-[10px] flex items-center gap-1 font-mono text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-1 rounded transition-colors border border-emerald-500/20"
              >
                <Sparkles className="h-3 w-3" /> /skills
              </a>
              <a
                href="/hermes/memory"
                className="text-[10px] flex items-center gap-1 font-mono text-purple-400 bg-purple-500/10 hover:bg-purple-500/20 px-2 py-1 rounded transition-colors border border-purple-500/20"
              >
                <Brain className="h-3 w-3" /> /memory
              </a>
              <a
                href="/hermes/logs"
                className="text-[10px] flex items-center gap-1 font-mono text-slate-400 bg-slate-500/10 hover:bg-slate-500/20 px-2 py-1 rounded transition-colors border border-slate-500/20"
              >
                <Terminal className="h-3 w-3" /> /logs
              </a>
            </div>

            <div className="flex gap-2">
              <Textarea
                placeholder="Ask Hermes about anomalies, context, or skill execution..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                className="resize-none min-h-[40px] bg-black/40 border-border/50 focus-visible:ring-indigo-500/40 focus-visible:ring-offset-0 text-sm"
              />
              <Button
                onClick={() => handleSend(input)}
                disabled={isLoading || !input.trim()}
                size="icon"
                className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 h-[40px] w-[40px]"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <div className="text-center">
              <span className="text-[10px] text-muted-foreground font-mono">
                Hermes Autonomous ICS Agent (Nous Research Architecture)
              </span>
            </div>
          </div>
        </Card>
      )}

      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="h-14 w-14 rounded-full shadow-2xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center relative group"
          title="Open Hermes Copilot"
        >
          <MessageCircle className="h-6 w-6" />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-sky-500"></span>
          </span>
        </Button>
      )}
    </div>
  );
}
