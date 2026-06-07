import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Server,
  Cpu,
  Radio,
  Network,
  Shield,
  HelpCircle,
  Router,
  X,
  Activity,
  Link as LinkIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface AssetNode {
  id: number;
  name: string;
  type: string;
  ipAddress: string;
  status: string;
  criticality?: string;
  macAddress?: string;
  firmwareVersion?: string;
  protocol?: string;
  location?: string;
}

const getIcon = (type: string) => {
  const cls = "w-6 h-6";
  switch (type) {
    case "SCADA":
      return <Server className={cls} />;
    case "PLC":
      return <Cpu className={cls} />;
    case "RTU":
      return <Radio className={cls} />;
    case "HMI":
      return <Cpu className={cls} />;
    case "IED":
      return <Radio className={cls} />;
    case "Switch":
      return <Network className={cls} />;
    case "Router":
      return <Router className={cls} />;
    case "Gateway":
      return <Network className={cls} />;
    case "Firewall":
      return <Shield className={cls} />;
    default:
      return <HelpCircle className={cls} />;
  }
};

const statusDot: Record<string, string> = {
  Online: "bg-emerald-500",
  Offline: "bg-red-500",
  Maintenance: "bg-amber-500",
  Unknown: "bg-slate-500",
};

const Node: React.FC<{
  asset: AssetNode;
  isSelected: boolean;
  isTarget: boolean;
  onClick: (asset: AssetNode) => void;
  setRef: (id: number, el: HTMLDivElement | null) => void;
}> = ({ asset, isSelected, isTarget, onClick, setRef }) => {
  const dot = statusDot[asset.status] ?? "bg-slate-500";
  const isOffline = asset.status === "Offline";
  const isMaint = asset.status === "Maintenance";

  return (
    <div
      ref={el => setRef(asset.id, el)}
      onClick={() => onClick(asset)}
      className={`flex flex-col items-center gap-2 group cursor-pointer transition-all duration-300 ${isSelected ? "scale-110 z-10" : isTarget ? "scale-105 z-10" : "opacity-80 hover:opacity-100"}`}
    >
      {/* Circle icon */}
      <div
        className={`
          relative w-14 h-14 rounded-full flex items-center justify-center
          border-2 transition-all duration-200 
          ${
            isOffline
              ? "border-red-500/60 bg-red-500/10 text-red-400"
              : isMaint
                ? "border-amber-500/60 bg-amber-500/10 text-amber-400"
                : "border-primary/50 bg-primary/10 text-primary"
          }
          ${isSelected ? "ring-4 ring-primary/30 shadow-[0_0_20px_rgba(59,130,246,0.5)]" : ""}
          ${isTarget ? "ring-2 ring-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.3)]" : ""}
        `}
      >
        {getIcon(asset.type)}
        {/* Status dot */}
        <span
          className={`absolute top-0.5 right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${dot} ${asset.status === "Online" ? "animate-pulse" : ""}`}
        />
      </div>
      {/* Label */}
      <div className="text-center bg-slate-950/80 px-2 py-1 rounded-md backdrop-blur-sm">
        <p
          className={`text-[11px] font-semibold leading-tight max-w-[100px] truncate ${isSelected ? "text-primary" : isTarget ? "text-emerald-400" : "text-slate-200"}`}
          title={asset.name}
        >
          {asset.name}
        </p>
        <p className="text-[9px] font-mono text-slate-500 mt-0.5">
          {asset.ipAddress}
        </p>
      </div>
    </div>
  );
};

interface PurdueLevelProps {
  label: string;
  assets: AssetNode[];
  emptyLabel: string;
  selectedAsset: AssetNode | null;
  targetIds: number[];
  onNodeClick: (asset: AssetNode) => void;
  setNodeRef: (id: number, el: HTMLDivElement | null) => void;
}

const LEVEL_STYLES: Record<
  string,
  { border: string; text: string; bg: string }
> = {
  dmz: {
    border: "border-amber-500/40",
    text: "text-amber-400",
    bg: "bg-amber-500/5",
  },
  supervisory: {
    border: "border-indigo-500/40",
    text: "text-indigo-400",
    bg: "bg-indigo-500/5",
  },
  control: {
    border: "border-emerald-500/40",
    text: "text-emerald-400",
    bg: "bg-emerald-500/5",
  },
  field: {
    border: "border-cyan-500/40",
    text: "text-cyan-400",
    bg: "bg-cyan-500/5",
  },
};

const PurdueZone: React.FC<PurdueLevelProps & { styleKey: string }> = ({
  label,
  assets,
  emptyLabel,
  styleKey,
  selectedAsset,
  targetIds,
  onNodeClick,
  setNodeRef,
}) => {
  const s = LEVEL_STYLES[styleKey];
  return (
    <div
      className={`rounded-xl border border-dashed ${s.border} ${s.bg} p-4 relative z-10`}
    >
      <p className={`text-xs font-bold mb-4 ${s.text}`}>{label}</p>
      {assets.length > 0 ? (
        <div className="flex flex-wrap gap-8 justify-center sm:justify-start px-2">
          {assets.map(a => (
            <Node
              key={a.id}
              asset={a}
              isSelected={selectedAsset?.id === a.id}
              isTarget={targetIds.includes(a.id)}
              onClick={onNodeClick}
              setRef={setNodeRef}
            />
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-center h-12">
          <p className="text-xs text-slate-600 italic">{emptyLabel}</p>
        </div>
      )}
    </div>
  );
};

interface AssetTopologyProps {
  assets: any[];
}

export default function AssetTopology({ assets }: AssetTopologyProps) {
  const safe = Array.isArray(assets) ? assets : [];

  const dmz = safe.filter(
    a =>
      a.type === "Firewall" ||
      a.type === "Gateway" ||
      a.location?.includes("DMZ")
  );
  const supervisory = safe.filter(
    a => (a.type === "SCADA" || a.type === "HMI") && !dmz.includes(a)
  );
  const control = safe.filter(
    a =>
      (a.type === "PLC" || a.type === "RTU" || a.type === "IED") &&
      !dmz.includes(a)
  );
  const network = safe.filter(
    a =>
      (a.type === "Switch" || a.type === "Router") &&
      !dmz.includes(a) &&
      !supervisory.includes(a) &&
      !control.includes(a)
  );
  const field = safe.filter(
    a =>
      !dmz.includes(a) &&
      !supervisory.includes(a) &&
      !control.includes(a) &&
      !network.includes(a)
  );

  const [selectedAsset, setSelectedAsset] = useState<AssetNode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [lines, setLines] = useState<
    { x1: number; y1: number; x2: number; y2: number }[]
  >([]);

  // Generate random stable connections for demo purposes
  const mockConnections = useMemo(() => {
    const connections: Record<number, number[]> = {};
    safe.forEach(asset => {
      // Pick 1-3 random targets to connect to
      const targetCount = Math.floor(Math.random() * 3) + 1;
      const targets = [];
      for (let i = 0; i < targetCount; i++) {
        const randomTarget = safe[Math.floor(Math.random() * safe.length)];
        if (randomTarget.id !== asset.id) {
          targets.push(randomTarget.id);
        }
      }
      connections[asset.id] = [...new Set(targets)];
    });
    return connections;
  }, [safe]);

  const targetIdsStr = selectedAsset
    ? JSON.stringify(mockConnections[selectedAsset.id] || [])
    : "[]";
  const targetIds = useMemo(
    () => JSON.parse(targetIdsStr) as number[],
    [targetIdsStr]
  );

  const updateLines = () => {
    if (!selectedAsset || !containerRef.current) {
      setLines([]);
      return;
    }
    const containerRect = containerRef.current.getBoundingClientRect();
    const sourceEl = nodeRefs.current[selectedAsset.id];

    if (!sourceEl) return;
    const sourceRect = sourceEl.getBoundingClientRect();
    const x1 = sourceRect.left - containerRect.left + sourceRect.width / 2;
    const y1 = sourceRect.top - containerRect.top + sourceRect.height / 2;

    const newLines = targetIds
      .map(tid => {
        const targetEl = nodeRefs.current[tid];
        if (!targetEl) return null;
        const targetRect = targetEl.getBoundingClientRect();
        const x2 = targetRect.left - containerRect.left + targetRect.width / 2;
        const y2 = targetRect.top - containerRect.top + targetRect.height / 2;
        return { x1, y1, x2, y2 };
      })
      .filter(Boolean) as any[];

    setLines(newLines);
  };

  useEffect(() => {
    updateLines();
    window.addEventListener("resize", updateLines);
    return () => window.removeEventListener("resize", updateLines);
  }, [selectedAsset, targetIds]);

  const getPurdueLevelText = (type: string) => {
    if (dmz.find(a => a.type === type)) return "Level 3 — DMZ";
    if (supervisory.find(a => a.type === type)) return "Level 2 — Supervisory";
    if (control.find(a => a.type === type)) return "Level 1 — Control";
    return "Level 0 — Field Device";
  };

  const getOsForType = (type: string) => {
    if (type === "PLC" || type === "RTU") return "VxWorks / Embedded";
    if (type === "HMI" || type === "SCADA") return "Windows 10 IoT";
    if (type === "Firewall" || type === "Switch") return "Linux / Custom OS";
    return "Unknown OS";
  };

  return (
    <div
      ref={containerRef}
      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-4 relative overflow-hidden"
    >
      {/* SVG Overlay for Connection Lines */}
      {selectedAsset && lines.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
          <defs>
            <linearGradient id="line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(59,130,246, 0.8)" />
              <stop offset="100%" stopColor="rgba(16,185,129, 0.8)" />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="2" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {lines.map((pos, i) => (
            <g key={i}>
              <line
                x1={pos.x1}
                y1={pos.y1}
                x2={pos.x2}
                y2={pos.y2}
                stroke="url(#line-grad)"
                strokeWidth="2"
                strokeDasharray="4 4"
                className="animate-[dash_1s_linear_infinite]"
                filter="url(#glow)"
              />
              <circle cx={pos.x2} cy={pos.y2} r="3" fill="#10b981" />
            </g>
          ))}
        </svg>
      )}

      <style
        dangerouslySetInnerHTML={{
          __html: `
        @keyframes dash {
          to { stroke-dashoffset: -8; }
        }
      `,
        }}
      />

      <PurdueZone
        label="Level 3 — Operations / DMZ"
        styleKey="dmz"
        assets={dmz}
        emptyLabel="No DMZ assets detected"
        selectedAsset={selectedAsset}
        targetIds={targetIds}
        onNodeClick={setSelectedAsset}
        setNodeRef={(id, el) => {
          nodeRefs.current[id] = el;
        }}
      />

      {/* Connector */}
      <div className="flex justify-center relative z-10">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 2 — Supervisory Control"
        styleKey="supervisory"
        assets={supervisory}
        emptyLabel="No Supervisory assets detected"
        selectedAsset={selectedAsset}
        targetIds={targetIds}
        onNodeClick={setSelectedAsset}
        setNodeRef={(id, el) => {
          nodeRefs.current[id] = el;
        }}
      />

      <div className="flex justify-center relative z-10">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 1 — Basic Control"
        styleKey="control"
        assets={[...control, ...network]}
        emptyLabel="No Control assets detected"
        selectedAsset={selectedAsset}
        targetIds={targetIds}
        onNodeClick={setSelectedAsset}
        setNodeRef={(id, el) => {
          nodeRefs.current[id] = el;
        }}
      />

      <div className="flex justify-center relative z-10">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 0 — Field Devices"
        styleKey="field"
        assets={field}
        emptyLabel="No Field Devices detected"
        selectedAsset={selectedAsset}
        targetIds={targetIds}
        onNodeClick={setSelectedAsset}
        setNodeRef={(id, el) => {
          nodeRefs.current[id] = el;
        }}
      />

      {/* Legend */}
      <div className="pt-4 border-t border-slate-800 flex flex-wrap justify-between items-center text-[10px] text-slate-500 gap-2 relative z-10">
        <div className="flex gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Online
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-500" />
            Offline
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Maintenance
          </span>
        </div>
        <span>Purdue Enterprise Reference Architecture (PERA) Mapping</span>
      </div>

      {/* Asset Details Dialog */}
      <Dialog
        open={!!selectedAsset}
        onOpenChange={open => !open && setSelectedAsset(null)}
      >
        <DialogContent className="max-w-md bg-slate-900/95 backdrop-blur-xl border-primary/30">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 border border-primary/20 text-primary">
                {selectedAsset && getIcon(selectedAsset.type)}
              </div>
              <div>
                <DialogTitle className="text-xl">
                  {selectedAsset?.name}
                </DialogTitle>
                <DialogDescription className="font-mono text-xs">
                  {selectedAsset?.ipAddress}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedAsset && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    Hostname
                  </span>
                  <p className="font-medium text-slate-200">
                    {selectedAsset.name}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    MAC Address
                  </span>
                  <p className="font-mono text-slate-300">
                    {selectedAsset.macAddress || "00:1A:2B:3C:4D:5E"}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    Operating System
                  </span>
                  <p className="font-medium text-slate-200">
                    {getOsForType(selectedAsset.type)}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    Firmware
                  </span>
                  <p className="font-mono text-slate-300">
                    {selectedAsset.firmwareVersion || "v2.0.4-stable"}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    Purdue Level
                  </span>
                  <p className="font-medium text-slate-200">
                    {getPurdueLevelText(selectedAsset.type)}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest">
                    Protocols
                  </span>
                  <p className="font-medium text-slate-200">
                    <Badge
                      variant="outline"
                      className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
                    >
                      {selectedAsset.protocol || "Modbus TCP"}
                    </Badge>
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <span className="text-xs text-muted-foreground uppercase tracking-widest flex items-center gap-1.5 mb-2">
                  <LinkIcon className="w-3 h-3" /> Active Connections
                </span>
                {targetIds.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {targetIds.map(tid => {
                      const tgt = safe.find(a => a.id === tid);
                      return tgt ? (
                        <Badge
                          key={tid}
                          variant="outline"
                          className="font-mono text-[10px] bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        >
                          {tgt.ipAddress} ({tgt.name})
                        </Badge>
                      ) : null;
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No active external connections detected.
                  </p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
