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
  Upload,
  Shield,
  Crosshair,
  Database,
  HardDriveUpload,
  ChevronDown,
  ChevronRight,
  Cpu,
  Globe
} from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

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

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [uptime, setUptime] = useState(() => Date.now() - APP_START_TIME);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    "Dashboards": true,
    "Security Ops": true
  });

  const toggleGroup = (title: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [title]: !prev[title]
    }));
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
      setUptime(Date.now() - APP_START_TIME);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const navGroups = [
    {
      title: "Dashboards",
      icon: LayoutDashboard,
      items: [
        { href: "/", icon: LayoutDashboard, label: "Command Center" },
        { href: "/baseline-analytics", icon: TrendingUp, label: "Baseline Analytics" },
        { href: "/performance", icon: BarChart3, label: "Performance Metrics" },
      ]
    },
    {
      title: "Security Ops",
      icon: ShieldAlert,
      items: [
        { href: "/incidents", icon: AlertTriangle, label: "Incidents" },
        { href: "/traffic", icon: Activity, label: "Live Traffic" },
        { href: "/threat-intel", icon: Globe, label: "Threat Intelligence" },
        { href: "/reports", icon: FileText, label: "Forensic Reports" },
      ]
    },
    {
      title: "Asset Management",
      icon: Package,
      items: [
        { href: "/assets", icon: Package, label: "Asset Inventory" },
      ]
    },
    {
      title: "AI & Pipelines",
      icon: Brain,
      items: [
        { href: "/automl", icon: Server, label: "AutoML Pipeline" },
        { href: "/explainability", icon: Brain, label: "Explainable AI" },
        { href: "/adversarial", icon: Shield, label: "Adversarial Robustness" },
        { href: "/edge-optimization", icon: Cpu, label: "Edge Optimization" },
      ]
    },
    {
      title: "Simulations",
      icon: Crosshair,
      items: [
        { href: "/attacks", icon: ShieldAlert, label: "Attack Simulation" },
        { href: "/attack-taxonomy", icon: Crosshair, label: "Attack Taxonomy" },
      ]
    },
    {
      title: "Datasets",
      icon: Database,
      items: [
        { href: "/dataset-loader", icon: Upload, label: "Dataset Loader" },
        { href: "/data-ingestion", icon: HardDriveUpload, label: "Data Ingestion Hub" },
        { href: "/hai-dataset", icon: Database, label: "HAI Dataset" },
      ]
    },
    {
      title: "System",
      icon: SettingsIcon,
      items: [
        { href: "/comparative-report", icon: FileText, label: "Comparative Report" },
        { href: "/settings", icon: SettingsIcon, label: "Settings" },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden font-sans">
      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <ShieldAlert className="h-6 w-6" />
            <span className="font-display font-bold text-xl tracking-wider">SENTINEL<span className="text-foreground">GUARD</span></span>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            className="ml-auto lg:hidden" 
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 space-y-1 overflow-y-auto pb-24 h-[calc(100vh-4rem)]">
          <div className="px-2 py-2 text-xs font-mono text-muted-foreground uppercase tracking-widest">System Modules</div>
          {navGroups.map((group) => {
            const isExpanded = expandedGroups[group.title];
            const hasActiveChild = group.items.some(item => location === item.href);
            
            return (
              <div key={group.title} className="mb-2">
                <button
                  onClick={() => toggleGroup(group.title)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 group",
                    hasActiveChild && !isExpanded
                      ? "text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <group.icon className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                    {group.title}
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                
                {isExpanded && (
                  <div className="ml-4 mt-1 pl-2 border-l border-border space-y-1">
                    {group.items.map((item) => {
                      const isActive = location === item.href;
                      return (
                        <Link key={item.href} href={item.href}>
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
                            {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3 px-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold font-mono text-xs border border-primary/30">
              AD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">Admin User</p>
              <p className="text-xs text-muted-foreground truncate font-mono">SEC-LEVEL-5</p>
            </div>
            <SettingsIcon className="h-4 w-4 text-muted-foreground hover:text-foreground cursor-pointer" />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-40">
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
              UPTIME: {formatUptime(uptime)}
              <span className="mx-2 text-border">|</span>
              <span className="text-primary font-mono">{currentTime.toLocaleTimeString()}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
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
          
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
