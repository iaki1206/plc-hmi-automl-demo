import React from "react";
import { Server, Cpu, Radio, Network, Shield, HelpCircle, Router } from "lucide-react";

interface AssetNode {
  id: number;
  name: string;
  type: string;
  ipAddress: string;
  status: string;
  criticality?: string;
}

const getIcon = (type: string) => {
  const cls = "w-6 h-6";
  switch (type) {
    case "SCADA":   return <Server className={cls} />;
    case "PLC":     return <Cpu className={cls} />;
    case "RTU":     return <Radio className={cls} />;
    case "HMI":     return <Cpu className={cls} />;
    case "IED":     return <Radio className={cls} />;
    case "Switch":  return <Network className={cls} />;
    case "Router":  return <Router className={cls} />;
    case "Gateway": return <Network className={cls} />;
    case "Firewall":return <Shield className={cls} />;
    default:        return <HelpCircle className={cls} />;
  }
};

const statusDot: Record<string, string> = {
  Online:      "bg-emerald-500",
  Offline:     "bg-red-500",
  Maintenance: "bg-amber-500",
  Unknown:     "bg-slate-500",
};

const Node: React.FC<{ asset: AssetNode }> = ({ asset }) => {
  const dot = statusDot[asset.status] ?? "bg-slate-500";
  const isOffline = asset.status === "Offline";
  const isMaint   = asset.status === "Maintenance";

  return (
    <div className="flex flex-col items-center gap-2 group">
      {/* Circle icon */}
      <div
        className={`
          relative w-14 h-14 rounded-full flex items-center justify-center
          border-2 transition-all duration-200 group-hover:scale-110
          ${isOffline ? "border-red-500/60 bg-red-500/10 text-red-400"
          : isMaint   ? "border-amber-500/60 bg-amber-500/10 text-amber-400"
          :              "border-primary/50 bg-primary/10 text-primary"}
        `}
      >
        {getIcon(asset.type)}
        {/* Status dot */}
        <span
          className={`absolute top-0.5 right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${dot} ${asset.status === "Online" ? "animate-pulse" : ""}`}
        />
      </div>
      {/* Label */}
      <div className="text-center">
        <p className="text-[11px] font-semibold text-slate-200 leading-tight max-w-[100px] truncate" title={asset.name}>
          {asset.name}
        </p>
        <p className="text-[9px] font-mono text-slate-500 mt-0.5">{asset.ipAddress}</p>
      </div>
    </div>
  );
};

interface PurdueLevelProps {
  label: string;
  assets: AssetNode[];
  emptyLabel: string;
}

const LEVEL_STYLES: Record<string, { border: string; text: string; bg: string }> = {
  dmz:         { border: "border-amber-500/40",  text: "text-amber-400",  bg: "bg-amber-500/5"  },
  supervisory: { border: "border-indigo-500/40", text: "text-indigo-400", bg: "bg-indigo-500/5" },
  control:     { border: "border-emerald-500/40",text: "text-emerald-400",bg: "bg-emerald-500/5"},
  field:       { border: "border-cyan-500/40",   text: "text-cyan-400",   bg: "bg-cyan-500/5"   },
};

const PurdueZone: React.FC<PurdueLevelProps & { styleKey: string }> = ({
  label, assets, emptyLabel, styleKey,
}) => {
  const s = LEVEL_STYLES[styleKey];
  return (
    <div className={`rounded-xl border border-dashed ${s.border} ${s.bg} p-4`}>
      <p className={`text-xs font-bold mb-4 ${s.text}`}>{label}</p>
      {assets.length > 0 ? (
        <div className="flex flex-wrap gap-6 justify-center sm:justify-start px-2">
          {assets.map(a => <Node key={a.id} asset={a} />)}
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

  const dmz         = safe.filter(a => a.type === "Firewall" || a.type === "Gateway" || a.location?.includes("DMZ"));
  const supervisory = safe.filter(a => (a.type === "SCADA" || a.type === "HMI") && !dmz.includes(a));
  const control     = safe.filter(a => (a.type === "PLC" || a.type === "RTU" || a.type === "IED") && !dmz.includes(a));
  const network     = safe.filter(a => (a.type === "Switch" || a.type === "Router") && !dmz.includes(a) && !supervisory.includes(a) && !control.includes(a));
  const field       = safe.filter(a => !dmz.includes(a) && !supervisory.includes(a) && !control.includes(a) && !network.includes(a));

  return (
    <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-4">
      <PurdueZone
        label="Level 3 — Operations / DMZ"
        styleKey="dmz"
        assets={dmz}
        emptyLabel="No DMZ assets detected"
      />

      {/* Connector */}
      <div className="flex justify-center">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 2 — Supervisory Control"
        styleKey="supervisory"
        assets={supervisory}
        emptyLabel="No Supervisory assets detected"
      />

      <div className="flex justify-center">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 1 — Basic Control"
        styleKey="control"
        assets={[...control, ...network]}
        emptyLabel="No Control assets detected"
      />

      <div className="flex justify-center">
        <div className="w-px h-5 border-l border-dashed border-slate-700" />
      </div>

      <PurdueZone
        label="Level 0 — Field Devices"
        styleKey="field"
        assets={field}
        emptyLabel="No Field Devices detected"
      />

      {/* Legend */}
      <div className="pt-4 border-t border-slate-800 flex flex-wrap justify-between items-center text-[10px] text-slate-500 gap-2">
        <div className="flex gap-4">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" />Online</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-500" />Offline</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" />Maintenance</span>
        </div>
        <span>Purdue Enterprise Reference Architecture (PERA) Mapping</span>
      </div>
    </div>
  );
}
