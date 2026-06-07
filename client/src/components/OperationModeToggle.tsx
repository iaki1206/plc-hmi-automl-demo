import { useOperationMode, OperationMode } from "@/hooks/useOperationMode";
import { PlayCircle, Database, Server } from "lucide-react";
import { cn } from "@/lib/utils";

export function OperationModeToggle() {
  const { mode, setMode } = useOperationMode();

  const modes: {
    id: OperationMode;
    label: string;
    icon: any;
    color: string;
    bg: string;
  }[] = [
    {
      id: "live",
      label: "LIVE MODE",
      icon: PlayCircle,
      color: "text-rose-400",
      bg: "bg-rose-500/20 border-rose-500/30",
    },
    {
      id: "hai",
      label: "SIM: HAI",
      icon: Database,
      color: "text-amber-400",
      bg: "bg-amber-500/20 border-amber-500/30",
    },
    {
      id: "swat",
      label: "SIM: SWaT",
      icon: Server,
      color: "text-emerald-400",
      bg: "bg-emerald-500/20 border-emerald-500/30",
    },
  ];

  return (
    <div
      className="flex bg-slate-900/60 p-1 rounded-lg border border-slate-800"
      title="Select operation mode (affects data ingestion and live assets)"
    >
      {modes.map(m => {
        const isActive = mode === m.id;
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all duration-300 flex items-center gap-1.5 border",
              isActive
                ? `${m.bg} ${m.color} shadow-[0_0_10px_rgba(0,0,0,0.5)]`
                : "border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/50"
            )}
          >
            <Icon className={cn("w-3 h-3", isActive && "animate-pulse")} />
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}
