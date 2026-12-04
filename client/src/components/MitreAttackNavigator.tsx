import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Info, Shield, Target } from "lucide-react";

// MITRE ATT&CK for ICS (Subset for demo purposes)
const ICS_TACTICS = [
  {
    id: "TA0108",
    name: "Initial Access",
    techniques: [
      { id: "T0812", name: "Drive-by Compromise", status: "undetected" },
      {
        id: "T0817",
        name: "Exploit Public-Facing Application",
        status: "detected",
        intel: "VOLTZYTE uses CVE-2023-XXXX against Modicon PLCs",
      },
      {
        id: "T0866",
        name: "Exploitation of Remote Services",
        status: "detected",
      },
      { id: "T0886", name: "Remote Services", status: "in-development" },
    ],
  },
  {
    id: "TA0111",
    name: "Execution",
    techniques: [
      { id: "T0807", name: "Command-Line Interface", status: "detected" },
      { id: "T0823", name: "Execution through API", status: "detected" },
      { id: "T0853", name: "Scripting", status: "in-development" },
    ],
  },
  {
    id: "TA0109",
    name: "Persistence",
    techniques: [
      { id: "T0839", name: "Module Firmware", status: "undetected" },
      { id: "T0889", name: "Modify Program", status: "detected" },
      { id: "T0861", name: "Project File Infection", status: "detected" },
    ],
  },
  {
    id: "TA0106",
    name: "Lateral Movement",
    techniques: [
      {
        id: "T0866",
        name: "Exploitation of Remote Services",
        status: "detected",
      },
      { id: "T0886", name: "Remote Services", status: "detected" },
      { id: "T0812", name: "Default Credentials", status: "in-development" },
    ],
  },
  {
    id: "TA0104",
    name: "Impact",
    techniques: [
      {
        id: "T0814",
        name: "Denial of Service",
        status: "detected",
        intel: "Common in Mirai variants targeting IoT/ICS",
      },
      {
        id: "T0831",
        name: "Manipulation of Control",
        status: "detected",
        intel: "PIPEDREAM manipulation of OPC-UA",
      },
      { id: "T0826", name: "Loss of Availability", status: "detected" },
      { id: "T0855", name: "Unauthorized Command Message", status: "detected" },
    ],
  },
];

export default function MitreAttackNavigator() {
  const [selectedTechnique, setSelectedTechnique] = useState<any>(null);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "detected":
        return "bg-emerald-500/20 border-emerald-500/50 text-emerald-100 hover:bg-emerald-500/30";
      case "in-development":
        return "bg-amber-500/20 border-amber-500/50 text-amber-100 hover:bg-amber-500/30";
      case "undetected":
        return "bg-rose-500/20 border-rose-500/50 text-rose-100 hover:bg-rose-500/30";
      default:
        return "bg-slate-800 border-slate-700";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-400" />
            ATT&CK Navigator Layer (ICS v14.0)
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Visual coverage of Hermes detection capabilities against MITRE
            ATT&CK for ICS.
          </p>
        </div>
        <div className="flex gap-4 text-xs font-medium">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-emerald-500/50 border border-emerald-500" />{" "}
            Detected
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-amber-500/50 border border-amber-500" />{" "}
            In Development
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-rose-500/50 border border-rose-500" />{" "}
            Undetected (Roadmap)
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {ICS_TACTICS.map(tactic => (
            <div key={tactic.id} className="w-48 flex-shrink-0 space-y-2">
              <div className="bg-slate-900 border border-slate-800 p-2 text-center rounded-md border-t-2 border-t-indigo-500 shadow-sm">
                <div className="text-[10px] text-slate-500 font-mono">
                  {tactic.id}
                </div>
                <div className="font-bold text-sm text-slate-200">
                  {tactic.name}
                </div>
              </div>
              <div className="space-y-1.5">
                {tactic.techniques.map(tech => (
                  <button
                    key={tech.id}
                    onClick={() =>
                      setSelectedTechnique({ ...tech, tactic: tactic.name })
                    }
                    className={`w-full text-left p-2 rounded-md border text-xs transition-all ${getStatusColor(tech.status)} ${selectedTechnique?.id === tech.id ? "ring-2 ring-white/50" : ""}`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-mono text-[9px] opacity-70">
                        {tech.id}
                      </span>
                      {tech.intel && <Info className="w-3 h-3 opacity-70" />}
                    </div>
                    <div className="font-medium leading-tight">{tech.name}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedTechnique && (
        <div className="bg-slate-900/50 border border-indigo-500/30 rounded-xl p-5 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] bg-slate-800 text-slate-300"
                >
                  {selectedTechnique.id}
                </Badge>
                <Badge
                  className={
                    selectedTechnique.status === "detected"
                      ? "bg-emerald-500/20 text-emerald-400"
                      : selectedTechnique.status === "in-development"
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-rose-500/20 text-rose-400"
                  }
                >
                  {selectedTechnique.status.replace("-", " ").toUpperCase()}
                </Badge>
              </div>
              <h3 className="text-xl font-bold text-white">
                {selectedTechnique.name}
              </h3>
              <p className="text-sm text-slate-400">
                Tactic: {selectedTechnique.tactic}
              </p>
            </div>
            <a
              href={`https://attack.mitre.org/techniques/${selectedTechnique.id}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-slate-800 hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-400 transition-colors flex items-center gap-2 text-xs font-medium"
            >
              View on MITRE <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                Description
              </h4>
              <p className="text-sm text-slate-300 leading-relaxed">
                Adversaries may use {selectedTechnique.name.toLowerCase()} to
                achieve {selectedTechnique.tactic.toLowerCase()} in an ICS
                environment. This technique is often utilised after initial
                compromise to manipulate process controls or gain further access
                to the operational network.
              </p>
            </div>

            {selectedTechnique.intel && (
              <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-lg">
                <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Shield className="w-3 h-3" /> Threat Intelligence Context
                </h4>
                <p className="text-sm text-indigo-100">
                  {selectedTechnique.intel}
                </p>
              </div>
            )}

            {!selectedTechnique.intel && (
              <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                  Recommended Mitigation
                </h4>
                <p className="text-sm text-slate-300">
                  Implement network segmentation (M0830) and restrict lateral
                  movement between IT and OT zones. Deploy Astraea DPI for
                  continuous monitoring of anomalous command messages.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
