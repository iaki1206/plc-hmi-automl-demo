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
  Terminal
} from "lucide-react";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  {
    label: "Atacuri Modbus 502",
    prompt: "Ce tipuri de atacuri cibernetice pot viza portul 502 (Modbus TCP) și cum le detectăm?",
  },
  {
    label: "Concept Model Drift",
    prompt: "Explică conceptul de model drift în contextul algoritmilor de machine learning pentru detecția anomaliilor industriale.",
  },
  {
    label: "Regulă Suricata Siemens",
    prompt: "Sugerează o regulă de detecție Suricata/Snort pentru a bloca scrierile neautorizate (Function Code 6 sau 16) către un PLC Siemens S7-1500.",
  },
  {
    label: "Monitorizare HAZOP",
    prompt: "Cum funcționează monitorizarea bazată pe reguli de siguranță fizică (Process Safety / HAZOP) în NeoFlame?",
  }
];

const NEO_API_KEY = "neo-neoflame-secret-key-2026";

export default function NeoChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Salut! Sunt Neo, asistentul tău local de securitate industrială (OT/ICS). Rulând pe modelul Hermes 3, te pot ajuta cu analiza anomaliilor, reguli de detecție, securizarea protocoalelor (Modbus, DNP3, OPC-UA) sau interpretarea datelor din platforma NeoFlame. Cu ce începem?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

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
          context: "Utilizatorul folosește interfața grafică NeoFlame, secțiunea Neo Copilot Chat. Echipamentul țintă curent configurat în sistem este Siemens S7-1500.",
        }),
      });

      const data = await response.json();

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
      toast.error("Eroare comunicare asistent", { description: error.message });
      const errorMsg: Message = {
        role: "assistant",
        content: `Ne pare rău, a apărut o eroare la conectarea cu modelul local Hermes. Asigură-te că serviciul Ollama rulează pe portul 11434 și că modelul 'hermes3:8b' este descărcat.\n\nDetalii eroare: ${error.message}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, errorMsg]);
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
    if (confirm("Sigur dorești să ștergi istoricul conversației?")) {
      setMessages([
        {
          role: "assistant",
          content: "Conversație resetată. Cu ce te pot ajuta în continuare?",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
      toast.info("Istoric conversație șters");
    }
  };

  return (
    <div className="space-y-6 p-6 h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight flex items-center gap-2">
            <Brain className="h-8 w-8 text-primary" /> Neo Copilot Chat
          </h1>
          <p className="text-muted-foreground mt-1">Discută liber cu asistentul local de securitate industrială bazat pe modelul Hermes 3</p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={clearChat}
          className="border-red-500/20 text-red-400 hover:bg-red-500/10 hover:border-red-500/40 gap-1.5"
        >
          <Trash2 className="h-4 w-4" /> Șterge Chat
        </Button>
      </div>

      {/* Main Area */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Chat window */}
        <Card className="lg:col-span-3 bg-black/40 border-primary/20 flex flex-col min-h-0">
          <CardHeader className="pb-3 border-b border-border/50 shrink-0 flex flex-row justify-between items-center">
            <div>
              <CardTitle className="text-sm font-mono text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-primary" /> Active Session
              </CardTitle>
            </div>
            <Badge variant="outline" className="bg-violet-500/10 text-violet-400 border-violet-500/30 font-mono text-[10px] gap-1 shrink-0">
              <Sparkles className="h-3 w-3" /> HERMES 3 (8B)
            </Badge>
          </CardHeader>
          
          {/* Scrollable messages container */}
          <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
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
                  Neo se gândește...
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </CardContent>

          {/* Form container */}
          <div className="p-4 border-t border-border/50 bg-slate-950/30 shrink-0 space-y-3">
            {messages.length === 1 && (
              <div className="hidden sm:block">
                <p className="text-xs font-mono text-muted-foreground mb-2 uppercase tracking-wider">Sugestii de întrebări:</p>
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_PROMPTS.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(item.prompt)}
                      className="text-left p-2 rounded-lg border border-border/40 bg-card/40 hover:border-violet-500/40 hover:bg-violet-500/5 text-xs text-muted-foreground hover:text-foreground transition-all duration-200 flex items-center justify-between group"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="h-3 w-3 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Textarea
                placeholder="Întreabă-l pe Neo ceva legat de securitatea industrială, vulnerabilități, protocoale..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                className="resize-none min-h-0 bg-black/40 border-border/50 focus-visible:ring-primary/40 focus-visible:ring-offset-0"
              />
              <Button 
                onClick={() => handleSend(input)} 
                disabled={isLoading || !input.trim()}
                className="h-auto px-4 shrink-0 gap-1.5"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Trimite
              </Button>
            </div>
          </div>
        </Card>

        {/* Sidebar Info/Documentation card */}
        <div className="space-y-6">
          <Card className="bg-card/50 border-border/40">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-400" /> Security Copilot Info
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4 text-xs leading-relaxed text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground mb-1">Informații contextuale</p>
                <p>NeoPrime utilizează datele de bază din sistem (cum ar fi configurația modelului curent, starea PLC-urilor active și evenimentele de trafic) pentru a oferi răspunsuri personalizate pe baza contextului local.</p>
              </div>
              <div>
                <p className="font-semibold text-foreground mb-1">Modelul Hermes 3 (8B)</p>
                <p>Un model local specializat, ideal pentru sarcini de raționament, analiză de protocoale și logică de decizie. Rularea locală pe Ollama protejează datele de senzori sensibile ale infrastructurii industriale.</p>
              </div>
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-slate-300">
                <p className="font-mono text-[10px] text-primary uppercase font-bold mb-1">ICS/OT Expert Prompting</p>
                <p>Îi poți cere reguli Snort, explicarea atacurilor (e.g. Modbus function code abuse), sau comenzi CLI pentru depanarea agenților locali.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
