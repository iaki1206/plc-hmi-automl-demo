import { getDb } from "./db";
import { baselineMetrics } from "../drizzle/schema";
import { sql, desc, eq, and } from "drizzle-orm";
import { logger } from "./logger";

/**
 * Baseline Learning Service
 *
 * Priority order for baseline sources (highest to lowest quality):
 *  1. trk25_features  — live scanned traffic (last 7 days)
 *  2. traffic_logs    — live anomaly scores  (last 7 days)
 *  3. ingested_records — training / uploaded datasets (only normal traffic, isAttack=false)
 *
 * For each metric+protocol combination the service tries source #1 first;
 * if 0 samples are found it falls back to source #3.
 * The stored baseline row carries a `notes` field that records which source was used.
 */

interface BaselineCalculation {
  metricName: string;
  protocol?: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  stdDev: number;
  sampleCount: number;
  notes?: string; // human-readable source label
}

// ── Column mappings ────────────────────────────────────────────────────────────

/** trk25_features columns for each UI metric name */
const TRK25_COL: Record<string, string> = {
  "Payload Entropy":   "payloadEntropy",
  "Inter-Arrival Time": "interArrivalTime",
  "Packet Rate":       "packetRate",
  "Byte Rate":         "byteRate",
  "TCP Window Size":   "windowSize",
  "Packet Length":     "packetLength",
};

/**
 * ingested_records columns for each UI metric name.
 * Note: iatMean maps to "Inter-Arrival Time"; windowSize not stored in ingested_records
 * (frameLength is used as a proxy for "Packet Length").
 */
const INGESTED_COL: Record<string, string> = {
  "Payload Entropy":   "payloadEntropy",
  "Inter-Arrival Time": "iatMean",
  "Packet Rate":       "packetRate",
  "Byte Rate":         "byteRate",
  // "TCP Window Size" — not captured in ingested_records, skip
  "Packet Length":     "frameLength",
  "Anomaly Score":     "anomalyScore",
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function parseRow(row: any): { avg: number; min: number; max: number; stdDev: number; count: number } {
  return {
    avg:    Number(row?.avgValue  ?? 0),
    min:    Number(row?.minValue  ?? 0),
    max:    Number(row?.maxValue  ?? 0),
    stdDev: Number(row?.stdDev    ?? 0),
    count:  Number(row?.sampleCount ?? 0),
  };
}

// ── Source 3: ingested_records (training data) ─────────────────────────────────

/**
 * Calculate baseline stats from ingested_records (uploaded / training datasets).
 * Uses only NORMAL traffic (isAttack = false) to establish the baseline.
 * @param column  Column name in ingested_records
 * @param protocol Optional protocol filter
 */
async function calcFromIngestedRecords(
  column: string,
  protocol?: string
): Promise<{ avg: number; min: number; max: number; stdDev: number; count: number } | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const protocolClause = protocol
      ? sql`AND protocol = ${protocol}`
      : sql``;

    const [rows] = (await db.execute(
      sql`
        SELECT
          AVG(${sql.raw(column)})    AS avgValue,
          MIN(${sql.raw(column)})    AS minValue,
          MAX(${sql.raw(column)})    AS maxValue,
          STDDEV(${sql.raw(column)}) AS stdDev,
          COUNT(*)                   AS sampleCount
        FROM ingested_records
        WHERE isAttack = 0
          AND ${sql.raw(column)} IS NOT NULL
          ${protocolClause}
      `
    )) as any;

    const row = Array.isArray(rows) ? rows[0] : rows;
    const stats = parseRow(row);
    return stats.count > 0 ? stats : null;
  } catch (err: any) {
    logger.warn(`[Baseline] ingested_records query failed for ${column}: ${err?.message}`);
    return null;
  }
}

// ── Source 1: trk25_features (live scanned traffic) ──────────────────────────

/**
 * Calculate 7-day TRK25 baselines from live traffic (trk25_features).
 * Falls back to ingested_records for any metric that has no live data.
 */
export async function calculateTRK25Baselines(
  protocol?: string
): Promise<BaselineCalculation[]> {
  const db = await getDb();
  if (!db) {
    logger.warn("[Baseline] DB unavailable, skipping TRK25 baseline calc");
    return [];
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const baselines: BaselineCalculation[] = [];

  for (const [metricName, column] of Object.entries(TRK25_COL)) {
    try {
      // --- Source 1: live trk25_features ---
      const protocolClause = protocol ? sql`AND protocol = ${protocol}` : sql``;

      const [rows] = (await db.execute(
        sql`
          SELECT
            AVG(${sql.raw(column)})    AS avgValue,
            MIN(${sql.raw(column)})    AS minValue,
            MAX(${sql.raw(column)})    AS maxValue,
            STDDEV(${sql.raw(column)}) AS stdDev,
            COUNT(*)                   AS sampleCount
          FROM trk25_features
          WHERE timestamp >= ${sevenDaysAgo}
            AND ${sql.raw(column)} IS NOT NULL
            ${protocolClause}
        `
      )) as any;

      const row = Array.isArray(rows) ? rows[0] : rows;
      const live = parseRow(row);

      if (live.count > 0) {
        baselines.push({
          metricName,
          protocol,
          avgValue:    live.avg,
          minValue:    live.min,
          maxValue:    live.max,
          stdDev:      live.stdDev,
          sampleCount: live.count,
          notes:       `source:trk25_features | period:7d`,
        });
        continue; // live data found — no need for fallback
      }

      logger.debug(
        `[Baseline] No live data for ${metricName}${protocol ? `/${protocol}` : ""} — trying training data`
      );

      // --- Source 3: ingested_records (training / uploaded datasets) ---
      const ingestedCol = INGESTED_COL[metricName];
      if (!ingestedCol) continue;

      const training = await calcFromIngestedRecords(
        ingestedCol,
        protocol
      );

      if (training && training.count > 0) {
        baselines.push({
          metricName,
          protocol,
          avgValue:    training.avg,
          minValue:    training.min,
          maxValue:    training.max,
          stdDev:      training.stdDev,
          sampleCount: training.count,
          notes:       `source:ingested_records (training) | filter:isAttack=0`,
        });
      } else {
        logger.debug(
          `[Baseline] No training data either for ${metricName}${protocol ? `/${protocol}` : ""} — skipping`
        );
      }
    } catch (err: any) {
      logger.error(
        `[Baseline] Error calculating baseline for ${metricName}: ${err?.message}`
      );
    }
  }

  return baselines;
}

// ── Source 1 + 3: Anomaly Score ───────────────────────────────────────────────

/**
 * Calculate Anomaly Score baseline.
 * Primary: traffic_logs; fallback: ingested_records (isAttack=false).
 */
export async function calculateAnomalyScoreBaseline(
  protocol?: string
): Promise<BaselineCalculation | null> {
  const db = await getDb();
  if (!db) {
    logger.warn("[Baseline] DB unavailable, skipping Anomaly Score baseline");
    return null;
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const protocolClause = protocol ? sql`AND protocol = ${protocol}` : sql``;

  // Source 1: traffic_logs
  try {
    const [rows] = (await db.execute(
      sql`
        SELECT
          AVG(anomalyScore)    AS avgValue,
          MIN(anomalyScore)    AS minValue,
          MAX(anomalyScore)    AS maxValue,
          STDDEV(anomalyScore) AS stdDev,
          COUNT(*)             AS sampleCount
        FROM traffic_logs
        WHERE timestamp >= ${sevenDaysAgo}
          AND anomalyScore IS NOT NULL
          ${protocolClause}
      `
    )) as any;

    const row = Array.isArray(rows) ? rows[0] : rows;
    const live = parseRow(row);

    if (live.count > 0) {
      return {
        metricName:  "Anomaly Score",
        protocol,
        avgValue:    live.avg,
        minValue:    live.min,
        maxValue:    live.max,
        stdDev:      live.stdDev,
        sampleCount: live.count,
        notes:       `source:traffic_logs | period:7d`,
      };
    }
  } catch (err: any) {
    logger.warn(`[Baseline] traffic_logs Anomaly Score query failed: ${err?.message}`);
  }

  logger.debug(
    `[Baseline] No live Anomaly Score data${protocol ? `/${protocol}` : ""} — trying training data`
  );

  // Source 3: ingested_records
  const training = await calcFromIngestedRecords("anomalyScore", protocol);
  if (training && training.count > 0) {
    return {
      metricName:  "Anomaly Score",
      protocol,
      avgValue:    training.avg,
      minValue:    training.min,
      maxValue:    training.max,
      stdDev:      training.stdDev,
      sampleCount: training.count,
      notes:       `source:ingested_records (training) | filter:isAttack=0`,
    };
  }

  return null;
}

// ── Storage ───────────────────────────────────────────────────────────────────

export async function storeBaselines(
  baselines: BaselineCalculation[]
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const timestamp = new Date();

  for (const baseline of baselines) {
    await db.insert(baselineMetrics).values({
      metricName:  baseline.metricName,
      protocol:    baseline.protocol || null,
      avgValue:    baseline.avgValue,
      minValue:    baseline.minValue,
      maxValue:    baseline.maxValue,
      stdDev:      baseline.stdDev,
      sampleCount: baseline.sampleCount,
      calculatedAt: timestamp,
      periodDays:  7,
      notes:       baseline.notes ?? null,
    });
  }
}

// ── Main orchestrator ─────────────────────────────────────────────────────────

/**
 * Calculate and store all 49 baselines (7 metrics × 7 protocols).
 * Called by scheduled job daily and on startup.
 *
 * For each cell:
 *  - tries live trk25_features / traffic_logs first (last 7 days)
 *  - falls back to ingested_records (training datasets, isAttack=false)
 *  - skips the cell if neither source has data
 */
export async function updateAllBaselines(): Promise<void> {
  logger.info("[Baseline Learning] Starting baseline calculation (live + training data)...");

  try {
    const protocols = ["Modbus", "DNP3", "PROFINET", "UDP", "ICMP", "ARP"];
    const allBaselines: BaselineCalculation[] = [];

    // Global baselines (all protocols combined)
    const globalTRK25   = await calculateTRK25Baselines();
    const globalAnomaly = await calculateAnomalyScoreBaseline();

    allBaselines.push(...globalTRK25);
    if (globalAnomaly) allBaselines.push(globalAnomaly);

    logger.info(`[Baseline Learning] ${allBaselines.length} global baselines calculated`);

    // Protocol-specific baselines
    for (const protocol of protocols) {
      const pTRK25   = await calculateTRK25Baselines(protocol);
      const pAnomaly = await calculateAnomalyScoreBaseline(protocol);
      allBaselines.push(...pTRK25);
      if (pAnomaly) allBaselines.push(pAnomaly);
      logger.info(
        `[Baseline Learning] ${pTRK25.length + (pAnomaly ? 1 : 0)} baselines for ${protocol}`
      );
    }

    if (allBaselines.length === 0) {
      logger.warn(
        "[Baseline Learning] No baselines computed — upload training data or generate live traffic first."
      );
      return;
    }

    await storeBaselines(allBaselines);
    logger.info(`[Baseline Learning] Stored ${allBaselines.length} baselines.`);

    // Mark training datasets that contributed as syncedToBaseline=true
    await markTrainingDatasetsSynced();
  } catch (error) {
    logger.error("[Baseline Learning] Error updating baselines:", error);
    throw error;
  }
}

/**
 * Mark all ingested_records datasets whose normal records were used for baseline
 * as syncedToBaseline = true, so the UI can show which datasets contributed.
 */
async function markTrainingDatasetsSynced(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    await db.execute(
      sql`
        UPDATE ingested_datasets
        SET syncedToBaseline = 1
        WHERE status = 'ready'
          AND normalRows > 0
          AND syncedToBaseline = 0
      `
    );
    logger.info("[Baseline Learning] Marked training datasets as syncedToBaseline=true");
  } catch (err: any) {
    logger.warn(`[Baseline Learning] Could not update syncedToBaseline: ${err?.message}`);
  }
}

// ── Read helpers ──────────────────────────────────────────────────────────────

export async function getLatestBaseline(metricName: string, protocol?: string) {
  const db = await getDb();
  if (!db) return null;

  const conditions = [eq(baselineMetrics.metricName, metricName)];
  if (protocol) conditions.push(eq(baselineMetrics.protocol, protocol));

  const result = await db
    .select()
    .from(baselineMetrics)
    .where(and(...conditions))
    .orderBy(desc(baselineMetrics.calculatedAt))
    .limit(1);

  return result[0] || null;
}

export async function getAllLatestBaselines() {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select()
    .from(baselineMetrics)
    .orderBy(desc(baselineMetrics.calculatedAt));

  const latestBaselines = new Map<string, typeof result[0]>();
  for (const baseline of result) {
    const key = `${baseline.metricName}::${baseline.protocol ?? "Global"}`;
    if (!latestBaselines.has(key)) {
      latestBaselines.set(key, baseline);
    }
  }

  return Array.from(latestBaselines.values());
}
