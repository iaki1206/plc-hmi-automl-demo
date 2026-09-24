import React, { useState, useEffect } from "react";
import {
  Shield,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Cpu,
  Activity,
  ShieldAlert,
  Zap,
  Key,
} from "lucide-react";
import { format } from "date-fns";

export type IndicatorState =
  | "Active Evidence"
  | "Deviation Detected"
  | "Requires External Sensor";

export interface NativeTelemetryPayload {
  timestamp: string;
  memoryBlockIntegrity: {
    status: IndicatorState;
    hashMismatchCount: number;
  };
  cycleTimeDeviation: {
    status: IndicatorState;
    deviationMs: number;
  };
  isolatedLogExport: {
    status: IndicatorState;
    lastExportTimestamp: string;
  };
}

const generateMockTelemetry = (): NativeTelemetryPayload => ({
  timestamp: new Date().toISOString(),
  memoryBlockIntegrity: {
    status: Math.random() > 0.95 ? "Deviation Detected" : "Active Evidence",
    hashMismatchCount: 0,
  },
  cycleTimeDeviation: {
    status: Math.random() > 0.9 ? "Deviation Detected" : "Active Evidence",
    deviationMs: parseFloat((Math.random() * 2).toFixed(2)),
  },
  isolatedLogExport: {
    status: "Requires External Sensor",
    lastExportTimestamp: new Date(Date.now() - 3600000).toISOString(),
  },
});

const IndicatorBadge: React.FC<{ status: IndicatorState }> = ({ status }) => {
  switch (status) {
    case "Active Evidence":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    case "Deviation Detected":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.3)]">
          <ShieldAlert className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    case "Requires External Sensor":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-slate-400 bg-slate-800 border border-slate-700 rounded">
          <AlertCircle className="w-3.5 h-3.5" />
          {status}
        </span>
      );
  }
};

const CompliancePage: React.FC = () => {
  const [telemetry, setTelemetry] = useState<NativeTelemetryPayload | null>(
    null
  );

  // Simulated real-time PLC native module telemetry (interval-based)
  useEffect(() => {
    setTelemetry(generateMockTelemetry());

    const interval = setInterval(() => {
      setTelemetry(prev => {
        const next = generateMockTelemetry();
        // Keep Deviation Detected state stable for a bit to make it visible
        if (prev?.memoryBlockIntegrity.status === "Deviation Detected") {
          next.memoryBlockIntegrity.status = "Deviation Detected";
          next.memoryBlockIntegrity.hashMismatchCount =
            prev.memoryBlockIntegrity.hashMismatchCount + 1;
        }
        if (prev?.cycleTimeDeviation.status === "Deviation Detected") {
          next.cycleTimeDeviation.status = "Deviation Detected";
          next.cycleTimeDeviation.deviationMs = parseFloat(
            (prev.cycleTimeDeviation.deviationMs + Math.random()).toFixed(2)
          );
        }

        // Randomly clear deviations
        if (Math.random() > 0.9)
          next.memoryBlockIntegrity.status = "Active Evidence";
        if (next.cycleTimeDeviation.status === "Deviation Detected" && Math.random() > 0.8) {
          next.cycleTimeDeviation.status = "Active Evidence";
        }

        return next;
      });
    }, 1000); // 1s refresh for real-time effect

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Shield className="w-7 h-7 text-indigo-400" />
            IEC 62443-4-2 Technical Security Monitoring
          </h1>
          <p className="text-slate-400 mt-2 text-sm max-w-3xl leading-relaxed">
            Live evaluation of Component Requirements (CR) directly mapped to
            native processor telemetry. Commercial metrics, abstract policies,
            and aggregated scores are omitted to preserve evidence-based
            accuracy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-slate-900 rounded-md border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-2 shadow-inner">
            <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
            Live Telemetry Link Active
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* CR 3.4 */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden backdrop-blur-sm flex flex-col shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold text-indigo-400 tracking-widest uppercase mb-1">
                CR 3.4
              </div>
              <h3 className="font-semibold text-white">
                Software and Information Integrity
              </h3>
            </div>
            <Cpu className="w-5 h-5 text-slate-500" />
          </div>
          <div className="p-5 flex-1 flex flex-col gap-4">
            <div className="text-sm text-slate-400">
              Mapped Source:{" "}
              <span className="text-slate-300 font-mono text-[11px] ml-1 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">
                Memory Block Integrity
              </span>
            </div>

            <div className="mt-auto pt-4 border-t border-slate-800/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Current State
                </span>
                <IndicatorBadge
                  status={
                    telemetry?.memoryBlockIntegrity.status ||
                    "Requires External Sensor"
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#09090b] rounded-lg border border-slate-800 p-3 shadow-inner">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Hash Mismatches
                  </div>
                  <div className="text-sm font-mono text-white">
                    {telemetry?.memoryBlockIntegrity.hashMismatchCount ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Timestamp
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    {telemetry?.timestamp
                      ? format(new Date(telemetry.timestamp), "HH:mm:ss.SSS")
                      : "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CR 7.1 */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden backdrop-blur-sm flex flex-col shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold text-indigo-400 tracking-widest uppercase mb-1">
                CR 7.1
              </div>
              <h3 className="font-semibold text-white">
                Denial of Service Protection
              </h3>
            </div>
            <Activity className="w-5 h-5 text-slate-500" />
          </div>
          <div className="p-5 flex-1 flex flex-col gap-4">
            <div className="text-sm text-slate-400">
              Mapped Source:{" "}
              <span className="text-slate-300 font-mono text-[11px] ml-1 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">
                Cycle Time Deviation Monitor
              </span>
            </div>

            <div className="mt-auto pt-4 border-t border-slate-800/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Current State
                </span>
                <IndicatorBadge
                  status={
                    telemetry?.cycleTimeDeviation.status ||
                    "Requires External Sensor"
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#09090b] rounded-lg border border-slate-800 p-3 shadow-inner">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Deviation (ms)
                  </div>
                  <div
                    className={`text-sm font-mono ${telemetry?.cycleTimeDeviation.status === "Deviation Detected" ? "text-rose-400" : "text-amber-400"}`}
                  >
                    ± {telemetry?.cycleTimeDeviation.deviationMs ?? "0.00"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Threshold
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    &lt; 5.00 ms
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CR 3.9 */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden backdrop-blur-sm flex flex-col shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-900/90 flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold text-indigo-400 tracking-widest uppercase mb-1">
                CR 3.9
              </div>
              <h3 className="font-semibold text-white">
                Protection of Audit Information
              </h3>
            </div>
            <Key className="w-5 h-5 text-slate-500" />
          </div>
          <div className="p-5 flex-1 flex flex-col gap-4">
            <div className="text-sm text-slate-400">
              Mapped Source:{" "}
              <span className="text-slate-300 font-mono text-[11px] ml-1 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">
                Isolated Log Export
              </span>
            </div>

            <div className="mt-auto pt-4 border-t border-slate-800/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Current State
                </span>
                <IndicatorBadge
                  status={
                    telemetry?.isolatedLogExport.status ||
                    "Requires External Sensor"
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-2 bg-[#09090b] rounded-lg border border-slate-800 p-3 shadow-inner">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Last Hardware Export
                  </div>
                  <div className="text-sm font-mono text-slate-300">
                    {telemetry?.isolatedLogExport.lastExportTimestamp
                      ? format(
                          new Date(
                            telemetry.isolatedLogExport.lastExportTimestamp
                          ),
                          "yyyy-MM-dd HH:mm:ss"
                        )
                      : "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Raw Payload Debugger View */}
      <div className="mt-8 border border-slate-800 bg-[#09090b] rounded-xl overflow-hidden shadow-2xl">
        <div className="bg-slate-900 px-5 py-3 border-b border-slate-800 flex justify-between items-center">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            Raw Telemetry Payload Stream
          </span>
          <span className="flex items-center gap-2 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] text-emerald-400 font-mono font-semibold">
              CONNECTED
            </span>
          </span>
        </div>
        <div className="p-5 overflow-x-auto">
          <pre className="text-[11px] sm:text-xs font-mono text-indigo-300/90 leading-relaxed">
            {telemetry
              ? JSON.stringify(telemetry, null, 2)
              : "// Waiting for telemetry..."}
          </pre>
        </div>
      </div>
    </div>
  );
};

export default CompliancePage;
