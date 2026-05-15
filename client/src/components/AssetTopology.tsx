import React from "react";
import { Server, Cpu, Radio, Network, Shield, ArrowRight } from "lucide-react";

interface NodeProps {
  id: string;
  name: string;
  type: string;
  ip: string;
  status: string;
}

const Node: React.FC<NodeProps> = ({ id, name, type, ip, status }) => {
  const getIcon = () => {
    switch(type) {
      case 'SCADA': return <Server className="w-5 h-5 text-indigo-400" />;
      case 'PLC': return <Cpu className="w-5 h-5 text-emerald-400" />;
      case 'HMI': return <Radio className="w-5 h-5 text-orange-400" />;
      case 'Switch': return <Network className="w-5 h-5 text-blue-400" />;
      case 'Firewall': return <Shield className="w-5 h-5 text-rose-400" />;
      default: return <Server className="w-5 h-5 text-slate-400" />;
    }
  };

  const getBorder = () => {
    if (status === "Offline") return "border-rose-500/50 bg-rose-500/10";
    if (status === "Maintenance") return "border-amber-500/50 bg-amber-500/10";
    return "border-slate-700 bg-slate-800/50";
  };

  return (
    <div className={`p-3 rounded-lg border flex flex-col items-center justify-center text-center gap-1 w-32 relative z-10 transition-transform hover:scale-105 ${getBorder()}`}>
      <div className="absolute -top-1 -right-1 flex h-3 w-3">
        {status === 'Online' && (
          <>
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
          </>
        )}
      </div>
      {getIcon()}
      <span className="text-xs font-bold text-white mt-1 w-full truncate" title={name}>{name}</span>
      <span className="text-[9px] font-mono text-slate-400">{ip}</span>
    </div>
  );
};

interface AssetTopologyProps {
  assets: any[];
}

export default function AssetTopology({ assets }: AssetTopologyProps) {
  const safeAssets = Array.isArray(assets) ? assets : [];
  
  const dmzAssets = safeAssets.filter(a => a.type === 'Firewall' || a.type === 'Gateway' || a.location?.includes('DMZ'));
  const supervisoryAssets = safeAssets.filter(a => a.type === 'SCADA' && !dmzAssets.includes(a));
  const controlAssets = safeAssets.filter(a => (a.type === 'PLC' || a.type === 'RTU') && !dmzAssets.includes(a));
  const fieldAssets = safeAssets.filter(a => (a.type === 'HMI' || a.type === 'IED') && !dmzAssets.includes(a));

  return (
    <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-6 overflow-x-auto relative">
      <div className="min-w-[800px] pl-12 flex flex-col gap-12 relative">
        
        {/* Connection Lines (Background) */}
        <div className="absolute inset-0 pointer-events-none z-0">
          <svg className="w-full h-full stroke-slate-700" strokeWidth="1.5" strokeDasharray="4 4" fill="none">
             {/* Simple straight lines mapping down the center. For a real layout we'd calculate coordinates. */}
             <line x1="50%" y1="10%" x2="50%" y2="90%" opacity="0.3" />
          </svg>
        </div>

        {/* Level 3: DMZ / Enterprise */}
        <div className="relative">
          <div className="absolute left-0 -top-2 px-2 py-1 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-bold uppercase rounded transform -rotate-90 origin-bottom-left">
            Level 3.5 (DMZ)
          </div>
          <div className="flex justify-center gap-6">
            {dmzAssets.length > 0 ? dmzAssets.map(a => <Node key={a.id} {...a} />) : <div className="text-xs text-slate-500 py-4 italic">No DMZ Assets detected</div>}
          </div>
        </div>

        {/* Level 2: Supervisory */}
        <div className="relative">
          <div className="absolute left-0 -top-2 px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase rounded transform -rotate-90 origin-bottom-left">
            Level 2 (Supervisory)
          </div>
          <div className="flex justify-center gap-6">
            {supervisoryAssets.length > 0 ? supervisoryAssets.map(a => <Node key={a.id} {...a} />) : <div className="text-xs text-slate-500 py-4 italic">No Supervisory Assets detected</div>}
          </div>
        </div>

        {/* Level 1: Control */}
        <div className="relative">
          <div className="absolute left-0 -top-2 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase rounded transform -rotate-90 origin-bottom-left">
            Level 1 (Control)
          </div>
          <div className="flex justify-center gap-6">
            {controlAssets.length > 0 ? controlAssets.map(a => <Node key={a.id} {...a} />) : <div className="text-xs text-slate-500 py-4 italic">No Control Assets detected</div>}
          </div>
        </div>

        {/* Level 0: Field */}
        <div className="relative">
          <div className="absolute left-0 -top-2 px-2 py-1 bg-orange-500/10 border border-orange-500/20 text-orange-400 text-[10px] font-bold uppercase rounded transform -rotate-90 origin-bottom-left">
            Level 0 (Field)
          </div>
          <div className="flex justify-center gap-6">
            {fieldAssets.length > 0 ? fieldAssets.map(a => <Node key={a.id} {...a} />) : <div className="text-xs text-slate-500 py-4 italic">No Field Assets detected</div>}
          </div>
        </div>
        
      </div>

      <div className="mt-8 pt-4 border-t border-slate-800 flex justify-between items-center text-[10px] text-slate-500">
        <div className="flex gap-4">
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /> Online</span>
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-slate-500" /> Offline</span>
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-500" /> Maintenance</span>
        </div>
        <div>Purdue Enterprise Reference Architecture (PERA) Mapping</div>
      </div>
    </div>
  );
}
