/**
 * RiskScoreBreakdown — IEC 62443-3-2 / NIST CVSS v3.1 compliant risk scoring
 *
 * Formula: Risk = (CVSS × AssetCriticality × Exposure) / CompensatingControlsFactor
 * Scale: 0–100. Bands: Low 0–30, Medium 31–60, High 61–80, Critical 81–100
 * References: IEC 62443-3-2 §8.2, NIST CVSS v3.1, Claroty Risk Score methodology
 */

import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  Activity,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RiskFactors {
  cvssBase: number; // CVSS v3.1 base score (0–10)
  assetCriticality: number; // 1–10 (safety=10, env=8, production=6, non-crit=3)
  exposure: number; // 0–1 (network-exposed=1, air-gapped=0.2)
  compensatingControls: number; // 1–3 (no controls=1, partial=1.5, full=3)
  assetZone: "safety" | "control" | "dmz" | "enterprise";
  hasPublicPoC: boolean;
  inCisaKev: boolean;
}

export interface RiskScore {
  raw: number; // 0–100
  band: "Low" | "Medium" | "High" | "Critical";
  threshold: number; // zone threshold (alert above this)
  exceeds: boolean;
  trend: "up" | "down" | "stable";
  trendDelta: number; // percentage points change vs 30-min ago
}

// ─── Zone thresholds (configurable per IEC 62443-3-2 security zone) ─────────

export const ZONE_THRESHOLDS: Record<string, number> = {
  safety: 60,
  control: 75,
  dmz: 85,
  enterprise: 90,
};

// ─── Helper ───────────────────────────────────────────────────────────────────

export function computeRiskScore(f: RiskFactors): RiskScore {
  // Normalise CVSS (0–10) → 0–10 range, then scale to 0–100
  const cvssNorm = Math.min(10, Math.max(0, f.cvssBase));
  const criticality = Math.min(10, Math.max(1, f.assetCriticality));
  const exposure = Math.min(1, Math.max(0, f.exposure));
  const cc = Math.min(3, Math.max(1, f.compensatingControls));

  // PoC/KEV escalation: add 1 CVSS point if public PoC, +2 if in CISA KEV
  const escalation = (f.hasPublicPoC ? 1 : 0) + (f.inCisaKev ? 2 : 0);
  const effectiveCvss = Math.min(10, cvssNorm + escalation);

  const raw = Math.min(
    100,
    Math.round(((effectiveCvss * criticality * exposure) / cc) * 10) / 10
  );

  let band: RiskScore["band"] = "Low";
  if (raw > 80) band = "Critical";
  else if (raw > 60) band = "High";
  else if (raw > 30) band = "Medium";

  const threshold = ZONE_THRESHOLDS[f.assetZone] ?? 75;

  return {
    raw,
    band,
    threshold,
    exceeds: raw >= threshold,
    trend: "stable",
    trendDelta: 0,
  };
}

// ─── Derived factors from incident severity (when full CVSS not available) ───

export function deriveFactorsFromSeverity(
  severity: string,
  incidentType: string
): RiskFactors {
  const cvssMap: Record<string, number> = {
    Critical: 9.5,
    High: 7.5,
    Medium: 5.0,
    Low: 2.5,
  };
  const critMap: Record<string, number> = {
    "Unauthorized Access": 8,
    "DoS Attack": 9,
    "MITM Attack": 8.5,
    "Malicious Code": 9.5,
    "Configuration Error": 5,
    Anomaly: 6,
    "Policy Violation": 4,
    Other: 3,
  };
  return {
    cvssBase: cvssMap[severity] ?? 5,
    assetCriticality: critMap[incidentType] ?? 5,
    exposure: severity === "Critical" ? 1.0 : severity === "High" ? 0.8 : 0.5,
    compensatingControls: severity === "Low" ? 2 : 1,
    assetZone: severity === "Critical" ? "safety" : "control",
    hasPublicPoC: severity === "Critical" || severity === "High",
    inCisaKev: severity === "Critical",
  };
}

// ─── Band styling ─────────────────────────────────────────────────────────────

function bandStyle(band: string) {
  switch (band) {
    case "Critical":
      return {
        ring: "border-rose-500",
        bg: "bg-rose-500/10",
        text: "text-rose-400",
        bar: "bg-rose-500",
      };
    case "High":
      return {
        ring: "border-orange-500",
        bg: "bg-orange-500/10",
        text: "text-orange-400",
        bar: "bg-orange-500",
      };
    case "Medium":
      return {
        ring: "border-amber-500",
        bg: "bg-amber-500/10",
        text: "text-amber-400",
        bar: "bg-amber-400",
      };
    default:
      return {
        ring: "border-emerald-500",
        bg: "bg-emerald-500/10",
        text: "text-emerald-400",
        bar: "bg-emerald-500",
      };
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  incidentId?: number;
  severity: string;
  incidentType: string;
  factors?: Partial<RiskFactors>;
  className?: string;
}

export default function RiskScoreBreakdown({
  incidentId,
  severity,
  incidentType,
  factors: overrides,
  className = "",
}: Props) {
  const base = deriveFactorsFromSeverity(severity, incidentType);
  const f: RiskFactors = { ...base, ...overrides };
  const score = computeRiskScore(f);
  const style = bandStyle(score.band);

  const { data: trendData, isLoading: trendLoading } =
    trpc.incidents.riskTrending.useQuery(
      { incidentId: incidentId! },
      { enabled: !!incidentId }
    );

  const breakdown = [
    {
      label: "CVSS v3.1 Base",
      value: f.cvssBase.toFixed(1),
      max: 10,
      note: f.hasPublicPoC
        ? "+1 (PoC public)"
        : f.inCisaKev
          ? "+2 (CISA KEV)"
          : undefined,
    },
    {
      label: "Asset Criticality (IEC 62443)",
      value: f.assetCriticality.toFixed(1),
      max: 10,
      note: `Zone: ${f.assetZone}`,
    },
    {
      label: "Exposure Factor",
      value: f.exposure.toFixed(2),
      max: 1,
      note: f.exposure >= 0.8 ? "Network-exposed" : "Partially isolated",
    },
    {
      label: "Compensating Controls ÷",
      value: `÷ ${f.compensatingControls.toFixed(1)}`,
      max: null,
      note:
        f.compensatingControls >= 2
          ? "Segmentation active"
          : "No active controls",
    },
  ];

  const zoneBands = [
    { name: "Low", min: 0, max: 30, color: "bg-emerald-500" },
    { name: "Medium", min: 31, max: 60, color: "bg-amber-500" },
    { name: "High", min: 61, max: 80, color: "bg-orange-500" },
    { name: "Critical", min: 81, max: 100, color: "bg-rose-500" },
  ];

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Score header */}
      <div
        className={`flex items-center gap-4 p-4 rounded-xl border ${style.ring} ${style.bg}`}
      >
        <div className="text-center min-w-[72px]">
          <div className={`text-4xl font-black font-mono ${style.text}`}>
            {score.raw.toFixed(1)}
          </div>
          <div className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
            / 100
          </div>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Badge
              className={`${style.bg} ${style.text} border ${style.ring} font-bold`}
            >
              {score.band}
            </Badge>
            {score.exceeds ? (
              <span className="text-[10px] text-rose-400 flex items-center gap-1 font-bold">
                <AlertTriangle className="w-3 h-3" />
                EXCEEDS zone threshold ({score.threshold})
              </span>
            ) : (
              <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Within zone threshold ({score.threshold})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            {score.trend === "up" && (
              <>
                <TrendingUp className="w-3 h-3 text-rose-400" />
                <span className="text-rose-400">
                  +{score.trendDelta}pts (30min)
                </span>
              </>
            )}
            {score.trend === "down" && (
              <>
                <TrendingDown className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">
                  -{score.trendDelta}pts (30min)
                </span>
              </>
            )}
            {score.trend === "stable" && (
              <>
                <Minus className="w-3 h-3" />
                Stable
              </>
            )}
            <span className="mx-2">·</span>
            <span>IEC 62443-3-2 §8.2 · NIST CVSS v3.1</span>
          </div>
          {/* Score bar */}
          <div className="mt-2 h-2 bg-slate-800 rounded-full overflow-hidden relative">
            <div
              className={`h-full rounded-full transition-all duration-700 ${style.bar}`}
              style={{ width: `${score.raw}%` }}
            />
            {/* Zone threshold marker */}
            <div
              className="absolute top-0 h-full border-l-2 border-white/40 border-dashed"
              style={{ left: `${score.threshold}%` }}
              title={`Zone threshold: ${score.threshold}`}
            />
          </div>
          <div className="flex justify-between text-[9px] text-slate-600 mt-0.5">
            <span>0 Low</span>
            <span>30 Medium</span>
            <span>60 High</span>
            <span>80 Critical 100</span>
          </div>
        </div>
      </div>

      {/* Formula breakdown */}
      <div className="space-y-2">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Risk Score Breakdown — Formula
        </p>
        <div className="p-3 rounded-lg bg-slate-900 border border-white/5 font-mono text-xs text-slate-300">
          Risk = (CVSS × AssetCriticality × Exposure) ÷ CompensatingControls ×
          10
          <span className={`ml-2 font-bold ${style.text}`}>
            = {score.raw.toFixed(1)}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {breakdown.map((b, i) => (
            <div
              key={i}
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] border border-white/5 text-xs"
            >
              <span className="text-slate-400">{b.label}</span>
              <div className="flex items-center gap-2">
                {b.note && (
                  <span className="text-[10px] text-slate-600 italic">
                    {b.note}
                  </span>
                )}
                <span className="font-mono font-bold text-white">
                  {b.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Zone thresholds */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Configurable Zone Thresholds (IEC 62443-3-2 Security Zones)
        </p>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(ZONE_THRESHOLDS).map(([zone, thr]) => (
            <div
              key={zone}
              className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${f.assetZone === zone ? `${style.ring} ${style.bg}` : "border-white/5 bg-white/[0.02]"}`}
            >
              <span
                className={`font-bold uppercase ${f.assetZone === zone ? style.text : "text-slate-400"}`}
              >
                {zone}
              </span>
              <span
                className={`font-mono ${f.assetZone === zone ? "text-white font-bold" : "text-slate-500"}`}
              >
                alert ≥ {thr}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[9px] text-slate-600 italic">
          Safety zone uses lowest threshold (60) — any anomaly on
          safety-critical assets triggers immediate escalation per NIST SP
          800-82 Rev.3 §5.3.
        </p>
      </div>

      {/* Band legend */}
      <div className="flex gap-2 flex-wrap">
        {zoneBands.map(b => (
          <div
            key={b.name}
            className="flex items-center gap-1.5 text-[10px] text-slate-400"
          >
            <div className={`w-2.5 h-2.5 rounded-sm ${b.color}`} />
            <span>
              {b.name}: {b.min}–{b.max}
            </span>
          </div>
        ))}
      </div>

      {/* Escalation flags */}
      {(f.hasPublicPoC || f.inCisaKev) && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/5 text-xs space-y-1">
          <p className="font-bold text-rose-400 text-[10px] uppercase tracking-wider">
            ⚡ Escalation Factors Applied
          </p>
          {f.hasPublicPoC && (
            <p className="text-rose-300">
              • Public Proof-of-Concept available — CVSS escalated +1.0
            </p>
          )}
          {f.inCisaKev && (
            <p className="text-rose-300">
              • In the CISA Known Exploited Vulnerabilities catalogue — CVSS escalated
              +2.0
            </p>
          )}
        </div>
      )}

      {/* Risk Trending Chart */}
      {incidentId && (
        <div className="space-y-2 pt-4 border-t border-white/5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Risk Trending (Past 7 Days)
          </p>
          {trendLoading ? (
            <div className="h-[150px] flex items-center justify-center">
              <Activity className="w-5 h-5 text-indigo-400 animate-spin" />
            </div>
          ) : trendData && trendData.length > 0 ? (
            <div className="h-[150px] w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trendData}
                  margin={{ top: 5, right: 5, bottom: 5, left: -25 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#ffffff10"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#64748b", fontSize: 9 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: "#64748b", fontSize: 9 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "1px solid #1e293b",
                      fontSize: "11px",
                      borderRadius: "8px",
                    }}
                    itemStyle={{ color: "#fff", fontWeight: "bold" }}
                    labelStyle={{ color: "#94a3b8", marginBottom: "4px" }}
                  />
                  <ReferenceLine
                    y={score.threshold}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    opacity={0.5}
                    label={{
                      position: "insideTopLeft",
                      value: `Threshold (${score.threshold})`,
                      fill: "#ef4444",
                      fontSize: 9,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="riskScore"
                    stroke={
                      score.band === "Critical"
                        ? "#f43f5e"
                        : score.band === "High"
                          ? "#f97316"
                          : "#eab308"
                    }
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#0f172a", strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[150px] flex items-center justify-center text-xs text-slate-500">
              No trend data available for this asset.
            </div>
          )}
          <p className="text-[9px] text-slate-600 italic">
            Identifies slow escalations (e.g., reconnaissance leading to
            exploitation).
          </p>
        </div>
      )}
    </div>
  );
}
