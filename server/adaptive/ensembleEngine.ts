/**
 * Ensemble Multi-Model Engine — #18
 * Parallel detectors: Isolation Forest (unsupervised) + Time-series rules +
 * ICS Signature rules (YARA-like). Consensus via weighted voting / stacking.
 *
 * Env:
 *   ENSEMBLE_IF_WEIGHT      — Isolation Forest weight (default: 0.35)
 *   ENSEMBLE_TS_WEIGHT      — Time-series anomaly weight (default: 0.40)
 *   ENSEMBLE_SIG_WEIGHT     — Signature rules weight (default: 0.25)
 *   ENSEMBLE_THRESHOLD      — Score threshold to flag anomaly (default: 0.60)
 */

import { logger } from "../logger";
import { getDb } from "../db";
import { sql } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface FeatureVec {
  packetSize: number;
  packetRate1m: number;
  uniqueDests1m: number;
  anomalyScoreAvg5m: number;
  anomalyScoreMax5m: number;
  isBusinessHours: number;
  hourOfDay: number;
  zscoreVs24h: number;
  protocol: string;
  functionCode: string;
}

export interface DetectorResult {
  detector: "isolation_forest" | "time_series" | "signature";
  score: number;        // 0-1 (1 = anomalous)
  triggered: boolean;
  reason: string;
  confidence: number;   // 0-1
}

export interface EnsembleResult {
  finalScore: number;
  isAnomaly: boolean;
  detectors: DetectorResult[];
  votingMethod: "weighted" | "consensus";
  dominantDetector: string;
  explanation: string;
  layer: "adaptive";
}

// ─── ICS Signature Rules (YARA-like) ─────────────────────────────────────────
interface SigRule { id: string; name: string; score: number; match: (f: FeatureVec) => boolean }

const ICS_SIGNATURES: SigRule[] = [
  { id: "SIG-001", name: "Modbus FC08 Diagnostics",          score: 0.90, match: f => f.functionCode.includes("FC08") || f.functionCode.toLowerCase().includes("diagnostic") },
  { id: "SIG-002", name: "OPC-UA Mass Write Burst",          score: 0.85, match: f => f.protocol.includes("OPC") && f.packetRate1m > 150 },
  { id: "SIG-003", name: "DNP3 Unsolicited Flood",           score: 0.88, match: f => f.protocol.includes("DNP3") && f.packetRate1m > 100 },
  { id: "SIG-004", name: "Abnormal Off-Hours Activity",      score: 0.65, match: f => f.isBusinessHours === 0 && (f.hourOfDay < 5 || f.hourOfDay > 22) && f.packetRate1m > 30 },
  { id: "SIG-005", name: "Port Scan / Reconnaissance",       score: 0.80, match: f => f.uniqueDests1m > 10 && f.packetSize < 80 },
  { id: "SIG-006", name: "Large Packet Anomaly",             score: 0.70, match: f => f.packetSize > 1400 && f.protocol.toLowerCase().includes("modbus") },
  { id: "SIG-007", name: "High Z-Score vs Baseline",         score: 0.75, match: f => f.zscoreVs24h > 4.0 },
  { id: "SIG-008", name: "S7Comm Mass Coil Read",            score: 0.82, match: f => f.protocol.toLowerCase().includes("s7") && f.packetRate1m > 80 && f.uniqueDests1m > 3 },
];

function runSignatureDetector(f: FeatureVec): DetectorResult {
  const matched = ICS_SIGNATURES.filter(r => r.match(f));
  if (matched.length === 0) {
    return { detector: "signature", score: 0.02, triggered: false, reason: "No signatures matched", confidence: 0.95 };
  }
  const maxScore = Math.max(...matched.map(r => r.score));
  const combinedScore = Math.min(1, matched.reduce((acc, r) => acc + r.score * 0.5, 0));
  return {
    detector: "signature",
    score: Math.min(1, (maxScore + combinedScore) / 2),
    triggered: maxScore >= 0.70,
    reason: matched.map(r => `[${r.id}] ${r.name}`).join("; "),
    confidence: 0.92,
  };
}

// ─── Isolation Forest (statistical approximation) ────────────────────────────
// True Isolation Forest requires a trained model (Python sklearn).
// This implements a statistical approximation using z-score contamination.
function runIsolationForest(f: FeatureVec, stats: { mean: number; std: number } = { mean: 0.05, std: 0.08 }): DetectorResult {
  // Mahalanobis-like distance from normal distribution
  const features = [
    normalizeFeature(f.packetSize, 64, 200),
    normalizeFeature(f.packetRate1m, 5, 50),
    normalizeFeature(f.uniqueDests1m, 1, 3),
    normalizeFeature(f.anomalyScoreAvg5m, 0.02, 0.08),
    Math.abs(f.zscoreVs24h) / 5,
  ];

  const avgDeviation = features.reduce((a, b) => a + b, 0) / features.length;
  const isolationScore = Math.min(1, Math.max(0, avgDeviation));

  return {
    detector: "isolation_forest",
    score: isolationScore,
    triggered: isolationScore > 0.60,
    reason: `Isolation score: ${(isolationScore * 100).toFixed(1)}%. Outlier features: ${features.filter(v => v > 0.6).length}/${features.length}`,
    confidence: 0.78,
  };
}

function normalizeFeature(value: number, mean: number, std: number): number {
  const z = Math.abs((value - mean) / Math.max(std, 0.001));
  return Math.min(1, z / 4); // cap at 4σ
}

// ─── Time-Series Anomaly Detector ────────────────────────────────────────────
// LSTM/Transformer proxy: uses rolling window statistics.
// In production, replace body with call to Python inference service.
function runTimeSeriesDetector(f: FeatureVec, recentScores: number[] = []): DetectorResult {
  if (recentScores.length < 3) {
    return { detector: "time_series", score: f.anomalyScoreAvg5m, triggered: f.anomalyScoreAvg5m > 0.5, reason: "Insufficient history for time-series", confidence: 0.40 };
  }

  const mean = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
  const variance = recentScores.reduce((a, b) => a + (b - mean) ** 2, 0) / recentScores.length;
  const std = Math.sqrt(variance);

  // Current score vs rolling baseline
  const current = f.anomalyScoreMax5m;
  const zScore = std > 0 ? (current - mean) / std : 0;
  const tsScore = Math.min(1, Math.max(0, zScore / 3));

  // Trend: increasing for 3+ consecutive points?
  const increasing = recentScores.slice(-3).every((v, i, arr) => i === 0 || v >= arr[i - 1]);

  return {
    detector: "time_series",
    score: increasing ? Math.min(1, tsScore * 1.2) : tsScore,
    triggered: tsScore > 0.55 || (increasing && current > 0.4),
    reason: `Z-score vs 5min baseline: ${zScore.toFixed(2)}σ. Trend: ${increasing ? "⬆ Rising" : "Stable"}`,
    confidence: Math.min(0.92, 0.5 + recentScores.length * 0.02),
  };
}

// ─── Ensemble Voting ──────────────────────────────────────────────────────────
export function runEnsemble(
  features: FeatureVec,
  recentScores: number[] = [],
  method: "weighted" | "consensus" = "weighted"
): EnsembleResult {
  const IF_W   = parseFloat(process.env.ENSEMBLE_IF_WEIGHT  ?? "0.35");
  const TS_W   = parseFloat(process.env.ENSEMBLE_TS_WEIGHT  ?? "0.40");
  const SIG_W  = parseFloat(process.env.ENSEMBLE_SIG_WEIGHT ?? "0.25");
  const THRESH = parseFloat(process.env.ENSEMBLE_THRESHOLD  ?? "0.60");

  const detectors: DetectorResult[] = [
    runIsolationForest(features),
    runTimeSeriesDetector(features, recentScores),
    runSignatureDetector(features),
  ];

  let finalScore: number;
  if (method === "weighted") {
    const weights = [IF_W, TS_W, SIG_W];
    finalScore = detectors.reduce((acc, d, i) => acc + d.score * weights[i], 0);
  } else {
    // Consensus: majority vote (at least 2/3) or high-confidence signature
    const triggered = detectors.filter(d => d.triggered);
    const hasCriticalSignature = detectors[2].score > 0.85;
    
    finalScore = (triggered.length >= 2 || hasCriticalSignature)
      ? Math.max(...detectors.map(d => d.score))
      : detectors.reduce((a, d) => a + d.score, 0) / detectors.length * 0.5;
  }

  finalScore = Math.min(1, Math.max(0, finalScore));
  const dominant = detectors.reduce((a, b) => a.score > b.score ? a : b);

  const triggered = detectors.filter(d => d.triggered);
  let explanation = triggered.length === 0
    ? "All detectors report normal behavior."
    : `${triggered.length}/3 detectors flagged anomaly. `;
    
  explanation += detectors.map(d => `${d.detector.replace('_', ' ')}: ${(d.score * 100).toFixed(0)}%`).join(" | ");
  explanation += `. Primary: ${dominant.reason}`;

  return {
    finalScore,
    isAnomaly: finalScore >= THRESH,
    detectors,
    votingMethod: method,
    dominantDetector: dominant.detector,
    explanation,
    layer: "adaptive",
  };
}

// ─── Batch evaluation (for scheduled jobs) ───────────────────────────────────
export async function runEnsembleOnRecentTraffic(limitRows = 100): Promise<{ processed: number; anomalies: number }> {
  const db = await getDb();
  if (!db) return { processed: 0, anomalies: 0 };

  const result = await db.execute(sql`
    SELECT id, packet_size, protocol, function_code,
           anomaly_score, is_anomaly, timestamp
    FROM traffic_logs
    WHERE ensemble_score IS NULL
    ORDER BY timestamp DESC
    LIMIT ${limitRows}
  `).catch(() => null) as any;

  if (!result) return { processed: 0, anomalies: 0 };
  const rows: any[] = Array.isArray(result[0]) ? result[0] : (Array.isArray(result) ? result : []);

  let anomalies = 0;
  for (const row of rows) {
    const f: FeatureVec = {
      packetSize:        Number(row.packet_size ?? 64),
      packetRate1m:      20,
      uniqueDests1m:     1,
      anomalyScoreAvg5m: Number(row.anomaly_score ?? 0),
      anomalyScoreMax5m: Number(row.anomaly_score ?? 0),
      isBusinessHours:   1,
      hourOfDay:         new Date(row.timestamp).getHours(),
      zscoreVs24h:       0,
      protocol:          String(row.protocol ?? ""),
      functionCode:      String(row.function_code ?? ""),
    };
    const ensemble = runEnsemble(f);
    if (ensemble.isAnomaly) anomalies++;

    await db.execute(sql`
      UPDATE traffic_logs
      SET ensemble_score = ${ensemble.finalScore},
          ensemble_result = ${JSON.stringify({ dominant: ensemble.dominantDetector, detectors: ensemble.detectors.map(d => ({ d: d.detector, s: d.score, t: d.triggered })) })}
      WHERE id = ${Number(row.id)}
    `).catch(() => null);
  }

  logger.info("[Ensemble] Batch evaluation complete", { processed: rows.length, anomalies });
  return { processed: rows.length, anomalies };
}

// ─── DB column migration (add ensemble_score if missing) ──────────────────────
export async function ensureEnsembleColumns(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.execute(sql`ALTER TABLE traffic_logs ADD COLUMN IF NOT EXISTS ensemble_score FLOAT`).catch(() => null);
  await db.execute(sql`ALTER TABLE traffic_logs ADD COLUMN IF NOT EXISTS ensemble_result JSON`).catch(() => null);
}
