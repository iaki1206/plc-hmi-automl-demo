import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  MessageCircle
} from "lucide-react";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  {
    label: "Research Guide",
    prompt: "Cum creez un nou proiect de research pas cu pas în NeoFlame? Ce trebuie să fac pentru ingestie, scanare, învățare și export?",
  },
  {
    label: "OT Protocols",
    prompt: "Explain Modbus TCP vs DNP3 security weaknesses and how to secure them.",
  },
  {
    label: "IEC 62443",
    prompt: "What are the core principles of network segmentation and zone protection in IEC 62443?",
  },
  {
    label: "App State",
    prompt: "Care este starea curentă a aplicației? Avem alerte sau incidente active în acest moment?",
  }
];

const NEO_API_KEY = "neo-neoflame-secret-key-2026";

const getPageContext = () => {
  const path = window.location.pathname;
  let pageDesc = "";
  if (path === "/") pageDesc = "Dashboard Overview page showing system health, active incidents count, online assets, and anomaly rate trends.";
  else if (path.startsWith("/experiments")) pageDesc = "AutoML Experiments page where the user compares ML runs (using metrics like F1, Precision, Recall, eTaP, eTaR, and eTaF1) and runs sweeps.";
  else if (path.startsWith("/assets")) pageDesc = "Asset Inventory page listing PLC, HMI, SCADA, RTU, Switch, and IED devices discovered on the network.";
  else if (path.startsWith("/incidents")) pageDesc = "Security Incidents page showing active alerts (like Modbus write anomalies or DNP3 intrusions).";
  else if (path.startsWith("/topology")) pageDesc = "OT Network Topology Map page where discovered nodes and communication flows are shown visually.";
  else if (path.startsWith("/traffic")) pageDesc = "Network Traffic Analyzer page displaying real-time packets, protocols, and raw hex payloads.";
  else if (path.startsWith("/compliance")) pageDesc = "Compliance & Standards page (IEC 62443-4-2 technical assessment).";
  else if (path.startsWith("/digital-twin")) pageDesc = "Process Digital Twin / SWaT simulator page.";
  else if (path.startsWith("/edge")) pageDesc = "Edge Deployment page which exports optimized models (INT8 quantization) to edge probes.";
  else pageDesc = `the page at path '${path}'`;

  return `The user is currently viewing the ${pageDesc}.`;
};

export default function NeoChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! I'm Neo, your assistant for OT Cybersecurity, Industrial Networking, and Machine Learning. I monitor this application in real-time, so feel free to ask me about active security alerts, network assets, AutoML experiments, or any ICS security concepts. Cum te pot ajuta astăzi?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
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
    window.addEventListener('toggle-neo-chat', handleToggle);
    return () => window.removeEventListener('toggle-neo-chat', handleToggle);
  }, []);

  // Simulate automated suggestion
  useEffect(() => {
    const timer = setTimeout(() => {
      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: "💡 𝗔𝘂𝘁𝗼𝗺𝗮𝘁𝗲𝗱 𝗦𝘂𝗴𝗴𝗲𝘀𝘁𝗶𝗼𝗻: I noticed test1.csv has 885 attacks. I recommend running an automated sweep to mix it with your baseline HAI dataset. This could improve the F1 score.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
    }, 15000); // 15 seconds after load
    return () => clearTimeout(timer);
  }, []);

  const handleSend = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    // Add user message
    const userMsg: Message = {
      role: "user",
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/neo/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Neo-Key": NEO_API_KEY,
        },
        body: JSON.stringify({
          prompt: trimmed,
          context: `${getPageContext()} The platform targets anomaly detection in ICS/OT network traffic using TRK25 features and a soft-voting ensemble (RandomForest, XGBoost, IsolationForest) evaluated on the HAI 21.03 dataset. Respond in English or Romanian depending on the user's query language.`,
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
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages(prev => [...prev, assistantMsg]);
      } else {
        throw new Error(data.error || "Model response empty or invalid");
      }
    } catch (error: any) {
      console.warn("Falling back to mocked response because API failed:", error.message);
      // Fallback mock response so the button "works"
      const mockResponses = [
        "Modbus TCP lacks built-in encryption and authentication, which makes it highly vulnerable to command injection and unauthorized register writes. Deep packet inspection (DPI) via Astraea is recommended to monitor Level 1/2 traffic.",
        "IEC 62443 establishes zones and conduits to segment the network, isolating critical control loops (like PLCs) from general enterprise traffic to prevent lateral movement during a security breach.",
        "The TRK25 module monitors 25 key packet features (such as inter-arrival times, sequence deltas, and payload entropy) to detect protocol drift and identify malicious traffic anomalies.",
        "Pentru a vedea alertele active, accesează pagina 'Security Incidents'. Monitorizarea în timp real detectează modificările neautorizate de setpoint sau flooding-ul pe porturile industriale (e.g., Modbus 502, DNP3 20000)."
      ];
      const randomResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
      
      const assistantMsg: Message = {
        role: "assistant",
        content: `(Local/demo response — Ollama server is not active)\n\n${randomResponse}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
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
                Neo Copilot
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
                <div key={i} className={`flex gap-3 max-w-[85%] ${isAssistant ? "mr-auto" : "ml-auto flex-row-reverse"}`}>
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    isAssistant 
                      ? "bg-primary/10 border-primary/30 text-primary" 
                      : "bg-violet-950/40 border-violet-500/30 text-violet-400"
                  }`}>
                    {isAssistant ? <Brain className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </div>
                  
                  <div className="space-y-1">
                    <div className={`p-3 rounded-lg border text-sm leading-relaxed ${
                      isAssistant 
                        ? "bg-slate-900/40 border-slate-800/80 text-slate-100" 
                        : "bg-violet-950/20 border-violet-500/20 text-slate-100"
                    }`}>
                      <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{msg.content}</pre>
                    </div>
                    <div className={`text-[10px] text-muted-foreground px-1 ${!isAssistant && "text-right"}`}>
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })}
            
            {isLoading && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border bg-primary/10 border-primary/30 text-primary animate-pulse">
                  <Brain className="h-4 w-4" />
                </div>
                <div className="p-3 rounded-lg border bg-slate-900/40 border-slate-800/80 text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Neo is thinking...
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </CardContent>

          <div className="p-3 border-t border-border/50 bg-slate-950 shrink-0 space-y-3">
            {messages.length === 1 && (
              <div className="">
                <div className="grid grid-cols-1 gap-2">
                  {QUICK_PROMPTS.slice(0, 2).map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(item.prompt)}
                      className="text-left p-2 rounded-lg border border-border/40 bg-card/40 hover:border-violet-500/40 hover:bg-violet-500/5 text-[11px] text-muted-foreground hover:text-foreground transition-all duration-200 flex items-center justify-between group"
                    >
                      <span className="truncate">{item.label}</span>
                      <ArrowRight className="h-3 w-3 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Textarea
                placeholder="Ask Neo..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                className="resize-none min-h-[40px] bg-black/40 border-border/50 focus-visible:ring-primary/40 focus-visible:ring-offset-0 text-sm"
              />
              <Button 
                onClick={() => handleSend(input)} 
                disabled={isLoading || !input.trim()}
                size="icon"
                className="bg-blue-600 hover:bg-blue-700 text-white shrink-0 h-[40px] w-[40px]"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {!isOpen && (
        <Button 
          onClick={() => setIsOpen(true)}
          className="h-14 w-14 rounded-full shadow-2xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center relative group"
          title="Open Neo Copilot"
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
