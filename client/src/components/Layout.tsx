import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Activity, 
  ShieldAlert, 
  BarChart3, 
  Settings as SettingsIcon, 
  Server,
  Menu,
  X,
  FileText,
  Package,
  AlertTriangle,
  TrendingUp,
  Brain,
  MessageSquare,
  Upload,
  Shield,
  Crosshair,
  Database,
  HardDriveUpload,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Layers,
  FlaskConical,
  Network,
  Radio,
  Fingerprint,
  Copy,
  Globe,
  GitBranch,
  BookOpen,
  User,
  LogOut,
  Scale,
  Radar,
  Bell
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";

// App start time — fixed when the module first loads
const APP_START_TIME = Date.now();

function formatUptime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m`;
  return `${String(hours).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m ${String(seconds).padStart(2,'0')}s`;
}

type NavItem = {
  href: string;
  icon: any;
  label: string;
  badge?: string;
};

type NavGroup = {
  title: string;
  icon: any;
  items: NavItem[];
  borderAccent?: string; // Tailwind class for the expanded children border-l color
  dotAccent?: string;   // Tailwind class for the colored dot in the group header
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [uptime, setUptime] = useState(() => Date.now() - APP_START_TIME);
  const devFeaturesEnabled = import.meta.env.DEV || import.meta.env.VITE_DEV_FEATURES === "1";
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const { data: stats } = trpc.dashboard.stats.useQuery(undefined, { enabled: location !== "/login" });
  const utils = trpc.useUtils();
  const logoutMutation = trpc.auth.logout.useMutation();
  const [activeThreatsLive, setActiveThreatsLive] = useState<number | null>(null);
  const activeThreats = activeThreatsLive ?? stats?.activeIncidents ?? 0;

  const toggleGroup = (title: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [title]: !prev[title]
    }));
  };
  
  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      window.location.href = "/login";
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
      const baseTime = stats?.serverStartTime || APP_START_TIME;
      setUptime(Date.now() - baseTime);
    }, 1000);
    return () => clearInterval(timer);
  }, [stats?.serverStartTime]);

  useEffect(() => {
    if (location === "/login") return;
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = `${protocol}://${window.location.host}/api/ws`;

    let ws: WebSocket | null = null;
    let stopped = false;
    let attempt = 0;
    let reconnectTimer: number | null = null;

    const scheduleReconnect = () => {
      if (stopped) return;
      if (reconnectTimer != null) return;
      const base = 500;
      const max = 15000;
      const delay = Math.min(max, base * 2 ** Math.min(attempt, 6));
      const jitter = Math.floor(Math.random() * 250);
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay + jitter);
      attempt += 1;
    };

    const connect = () => {
      if (stopped) return;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg?.type === "activeThreats" && typeof msg.activeThreats === "number") {
            setActiveThreatsLive(msg.activeThreats);
            void utils.dashboard.stats.invalidate();
            void utils.incidents.list.invalidate();
          }
        } catch {
        }
      };

      ws.onerror = () => {
        try {
          ws?.close();
        } catch {
        }
      };

      ws.onclose = () => {
        ws = null;
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      stopped = true;
      if (reconnectTimer != null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      try {
        ws?.close();
      } catch {
      }
      ws = null;
    };
  }, [utils, location]);

  const navGroups: NavGroup[] = useMemo(() => {
    return [
      // ── 0 · RESEARCH & ACADEMIA (grup academic separat) ─────────────────
      {
        title: "RESEARCH & ACADEMIA",
        icon: FlaskConical,
        borderAccent: "border-rose-500/20",
        dotAccent: "bg-rose-400",
        items: [
          { href: "/research", icon: BookOpen, label: "Paper & Benchmarks", badge: "NEW" },
          { href: "/whitepaper", icon: FileText, label: "Technical Whitepaper" },
          { href: "/about", icon: User, label: "About The Author" },
          { href: "/blog", icon: FileText, label: "Development Blog" },
        ],
      },

      // ── MONITORING & TOPOLOGY ────────────────────────────────────
      {
        title: "MONITORING & TOPOLOGY",
        icon: LayoutDashboard,
        borderAccent: "border-emerald-500/40",
        dotAccent: "bg-emerald-400",
        items: [
          { href: "/", icon: LayoutDashboard, label: "Dashboard" },
          { href: "/traffic", icon: Activity, label: "Live Traffic" },
          { href: "/astraea-dpi", icon: Fingerprint, label: "Astraea DPI Engine", badge: "DPI" },
          { href: "/process-safety", icon: Activity, label: "Process Safety", badge: "HAZOP" },
          { href: "/assets", icon: Package, label: "Asset Inventory" },
          { href: "/ot-topology", icon: Network, label: "OT Topology & Discovery" },
          { href: "/threat-intel", icon: Radio, label: "Threat Intel" },
        ],
      },

      // ── INTELLIGENCE & AutoML ───────────────────────────────────────
      {
        title: "INTELLIGENCE & AutoML",
        icon: Brain,
        borderAccent: "border-indigo-500/40",
        dotAccent: "bg-indigo-400",
        items: [
          { href: "/features", icon: Layers, label: "Platform Features" },
          { href: "/automl", icon: Server, label: "AutoML Engine", badge: "SHAP" },
          { href: "/experiments", icon: FlaskConical, label: "ML Research", badge: "AI" },
          { href: "/performance", icon: BarChart3, label: "Performance Metrics" },
          { href: "/evaluation", icon: Layers, label: "Model Evaluation", badge: "SHAP" },
          { href: "/baseline-analytics", icon: TrendingUp, label: "Baseline Analytics" },
          { href: "/hai-dataset", icon: Database, label: "HAI 21.03 Dataset" },
          { href: "/data-ingestion", icon: HardDriveUpload, label: "Data Ingestion" },
          { href: "/dataset-loader", icon: Upload, label: "Dataset Loader" },
        ],
      },

      // ── THREATS & SOAR ─────────────────────────────────────────────
      {
        title: "THREATS & SOAR",
        icon: ShieldAlert,
        borderAccent: "border-rose-500/40",
        dotAccent: "bg-rose-500",
        items: [
          { href: "/incidents", icon: AlertTriangle, label: "Incidents", badge: activeThreats > 0 ? String(activeThreats) : undefined },
          { href: "/cross-protocol", icon: Network, label: "Cross-Protocol Correlation", badge: "APT" },
          { href: "/digital-twin", icon: Copy, label: "Digital Twin Sandbox", badge: "SAFE" },
          { href: "/attacks", icon: Crosshair, label: "Attack Simulation" },
          { href: "/adversarial", icon: Shield, label: "Adversarial Robustness" },
          { href: "/attack-taxonomy", icon: Crosshair, label: "Attack Taxonomy" },
          { href: "/mitre", icon: ShieldAlert, label: "MITRE ATT&CK Mapping" },
          { href: "/zero-trust", icon: Shield, label: "Zero Trust Policy" },
          { href: "/autonomous-hardening", icon: Shield, label: "Autonomous Hardening" },
          { href: "/edge-optimization", icon: Radio, label: "Edge Agents" },
        ],
      },

      // ── GOVERNANCE & ECOSYSTEM ──────────────────────────────────────
      {
        title: "GOVERNANCE & ECOSYSTEM",
        icon: Scale,
        borderAccent: "border-amber-500/40",
        dotAccent: "bg-amber-400",
        items: [
          { href: "/compliance", icon: Shield, label: "Compliance Monitor" },
          { href: "/reports", icon: FileText, label: "Forensic Reports" },
          { href: "/audit", icon: FileText, label: "Secure Audit Trail" },
          { href: "/comparative-report", icon: FileText, label: "Comparative Methodology" },
          { href: "/architecture", icon: Server, label: "Architecture & Deploy" },
          { href: "/product", icon: GitBranch, label: "Product & Roadmap" },
          { href: "/ecosystem", icon: Globe, label: "Developer & Community" },
          { href: "/runbooks", icon: FileText, label: "SOAR Runbooks" },
        ],
      },
    ];
  }, [activeThreats, devFeaturesEnabled]);

  useEffect(() => {
    if (Object.keys(expandedGroups).length) return;
    const next: Record<string, boolean> = {};
    for (const g of navGroups) next[g.title] = true;
    setExpandedGroups(next);
  }, [expandedGroups, navGroups]);

  useEffect(() => {
    const activeGroupTitle = navGroups.find(group => group.items.some(item => location === item.href))?.title;
    if (!activeGroupTitle) return;

    setExpandedGroups(prev => (prev[activeGroupTitle] ? prev : { ...prev, [activeGroupTitle]: true }));
  }, [location, navGroups]);

  if (location === "/login") {
    return <div className="min-h-screen bg-background">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden font-sans">
      {/* Sidebar */}
      <aside 
        data-app-sidebar
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto flex flex-col",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="px-4 py-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg border border-border bg-background/60 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5 text-foreground" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-display font-bold tracking-wider text-foreground">NEOFLAME</div>
              <div className="text-[10px] text-muted-foreground font-mono truncate">ICS Security Research</div>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            className="ml-auto lg:hidden -mt-9" 
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="px-4 py-3 border-b border-border">
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
            <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300">ALL SYSTEMS OPERATIONAL</div>
          </div>
        </div>

        <div className="p-4 space-y-1 overflow-y-auto flex-1">
          {navGroups.map((group) => {
            const isExpanded = expandedGroups[group.title];
            const hasActiveChild = group.items.some(item => location === item.href);
            
            return (
              <div key={group.title} className="mb-2">
                <button
                  onClick={() => toggleGroup(group.title)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-mono uppercase tracking-widest transition-all duration-200 group",
                    hasActiveChild && !isExpanded
                      ? "text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    {group.dotAccent && (
                      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", group.dotAccent)} />
                    )}
                    <group.icon className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                    {group.title}
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </button>
                
                {isExpanded && (
                  <div className={cn("ml-4 mt-1 pl-2 border-l space-y-1", group.borderAccent ?? "border-border")}>
                    {group.items.map((item) => {
                      const isActive = location === item.href;
                      const key = `${item.href}-${item.label}`;
                      const content = (
                        <div 
                          className={cn(
                            "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group",
                            isActive 
                              ? "bg-primary/10 text-primary" 
                              : "text-muted-foreground hover:text-foreground hover:bg-muted"
                          )}
                        >
                          <item.icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                          {item.label}
                          {item.badge && (
                            <span
                              className={cn(
                                "ml-auto text-[9px] font-mono px-1.5 py-0 leading-5 rounded-sm border",
                                // Threat count badge — remains prominent
                                !isNaN(Number(item.badge)) && Number(item.badge) > 0
                                  ? "bg-destructive/15 text-destructive border-destructive/30 animate-pulse"
                                  // All other badges — unified minimal style
                                  : "bg-white/5 text-white/35 border-white/10"
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isActive && (
                            <div className={cn("w-1.5 h-1.5 rounded-full bg-primary animate-pulse", item.badge ? "" : "ml-auto")} />
                          )}
                        </div>
                      );

                      return (
                        <Link key={key} href={item.href}>
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-border bg-card/50 backdrop-blur-sm">
          <Link href="/settings">
            <div
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group",
                location === "/settings"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <SettingsIcon className={cn("h-4 w-4", location === "/settings" ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
              Settings
            </div>
          </Link>

          <div
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2 mt-1 rounded-md text-sm font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all duration-200 cursor-pointer group"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* GLOBAL RESEARCH BANNER - Only show on Research & Academia pages */}
        {(location === "/research" || location === "/whitepaper" || location === "/about" || location.startsWith("/blog")) && (
          <div className="w-full bg-gradient-to-r from-slate-900 to-slate-800 border-b border-rose-500/30 py-2 px-4 text-center text-xs flex flex-wrap justify-center items-center gap-2 z-50 shadow-md">
            <span className="text-rose-400 font-bold flex items-center gap-2"><FlaskConical className="w-3 h-3" /> Master's Research Project in OT Cybersecurity</span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <Link href="/research" className="text-rose-400 hover:text-white transition-colors underline decoration-rose-500/30 underline-offset-2">Read the Paper</Link>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <a href="https://github.com/iaki1206/plc-hmi-automl-demo" target="_blank" rel="noreferrer" className="text-rose-400 hover:text-white transition-colors underline decoration-rose-500/30 underline-offset-2">View Code</a>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <Link href="/about" className="text-rose-400 hover:text-white transition-colors underline decoration-rose-500/30 underline-offset-2">About the Researcher</Link>
          </div>
        )}
        
        {/* Header */}
        <header data-app-header className="h-16 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              className="lg:hidden" 
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              SYSTEM STATUS: ONLINE
              <span className="mx-2 text-border">|</span>
              <span title="UI metrics and traffic are simulated for demonstration. Core machine learning and algorithms are real." className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wider cursor-help">
                Simulation Mode
              </span>
              <span className="mx-2 text-border">|</span>
              UPTIME: {formatUptime(uptime)}
              <span className="mx-2 text-border">|</span>
              <span className="text-primary font-mono">{currentTime.toLocaleTimeString()}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Notifications & Chat */}
            <div className="flex items-center gap-1.5 mr-2">
              <Button variant="ghost" size="icon" className="relative hover:bg-muted text-muted-foreground hover:text-foreground">
                <Bell className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              </Button>
              <Button variant="ghost" size="icon" className="relative hover:bg-muted text-muted-foreground hover:text-foreground" onClick={() => window.dispatchEvent(new CustomEvent('toggle-neo-chat'))}>
                <MessageSquare className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              </Button>
            </div>

            <div className="hidden md:block text-right">
              <p className="text-xs text-muted-foreground font-mono">CURRENT TARGET</p>
              <p className="text-sm font-bold text-primary font-display">SIEMENS S7-1500</p>
            </div>
            <div className="h-8 w-px bg-border mx-2 hidden md:block"></div>
            <Button variant="outline" size="sm" className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive">
              EMERGENCY STOP
            </Button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-background/50 relative">
          {/* Grid background effect */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-10 opacity-20 pointer-events-none"></div>
          
          <div className="max-w-7xl mx-auto space-y-6 flex-1 min-h-[calc(100vh-200px)]">
            {children}
          </div>

          {/* GLOBAL FOOTER - Only show on Research & Academia pages */}
          {(location === "/research" || location === "/whitepaper" || location === "/about" || location.startsWith("/blog")) && (
            <footer className="mt-20 border-t border-white/5 bg-slate-950/50 pt-12 pb-8 px-6 lg:px-12 w-full max-w-7xl mx-auto relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                <div>
                  <h4 className="text-rose-400 font-bold text-lg mb-4 flex items-center gap-2">🔥 NeoFlame</h4>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    Master's Research Project in OT Cybersecurity.<br/><br/>
                    Building open tools for industrial security. From research to production.
                  </p>
                </div>
                
                <div>
                  <h4 className="text-white font-bold text-sm mb-4">🔬 Research</h4>
                  <ul className="space-y-2 text-sm">
                    <li><a href="/research#paper" className="text-slate-400 hover:text-white transition-colors">Paper & Abstract</a></li>
                    <li><a href="https://github.com/iaki1206/plc-hmi-automl-demo" className="text-slate-400 hover:text-white transition-colors">GitHub Repository</a></li>
                    <li><a href="/research#datasets" className="text-slate-400 hover:text-white transition-colors">Datasets</a></li>
                    <li><a href="/research#benchmarks" className="text-slate-400 hover:text-white transition-colors">Benchmarks</a></li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-white font-bold text-sm mb-4">🚀 Product</h4>
                  <ul className="space-y-2 text-sm">
                    <li><a href="/product#features" className="text-slate-400 hover:text-white transition-colors">Features Overview</a></li>
                    <li><a href="/product#roadmap" className="text-slate-400 hover:text-white transition-colors">Product Roadmap</a></li>
                    <li><a href="/product#pilot" className="text-slate-400 hover:text-white transition-colors">Pilot Program</a></li>
                    <li><a href="/documentation" className="text-slate-400 hover:text-white transition-colors">Documentation</a></li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-white font-bold text-sm mb-4">👤 Connect</h4>
                  <ul className="space-y-2 text-sm">
                    <li><Link href="/about" className="text-slate-400 hover:text-white transition-colors">About Cristian Iacob</Link></li>
                    <li><a href="https://www.linkedin.com/in/cristianiacob/" target="_blank" rel="noreferrer" className="text-slate-400 hover:text-white transition-colors">LinkedIn</a></li>
                    <li><a href="https://github.com/iaki1206" target="_blank" rel="noreferrer" className="text-slate-400 hover:text-white transition-colors">GitHub</a></li>
                    <li><a href="mailto:cristian.iacob@neoflame.tech" className="text-slate-400 hover:text-white transition-colors">Email</a></li>
                  </ul>
                </div>
              </div>
              
              <div className="mt-12 pt-6 border-t border-white/5 text-center text-xs text-slate-500">
                <p>
                  © 2026 NeoFlame — Research Project by Cristian Iacob | 
                  <Link href="/research" className="hover:text-slate-300 ml-2">Research</Link> • 
                  <Link href="/product" className="hover:text-slate-300 mx-1">Product</Link> • 
                  <Link href="/ecosystem" className="hover:text-slate-300 mx-1">Docs</Link> • 
                  <Link href="/about" className="hover:text-slate-300 mx-1">About</Link>
                </p>
              </div>
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}
