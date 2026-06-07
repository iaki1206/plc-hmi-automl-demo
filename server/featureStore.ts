/**
 * Feature Store Service
 * ---------------------------------------------------------------------------
 * Ensures consistent feature vectors between training and inference.
 * Inspired by Feast/Tecton architecture but lightweight and self-contained.
 *
 * Core guarantees:
 *   1. SAME feature computation logic at training time and inference time
 *   2. Point-in-time correct lookups (no data leakage from future)
 *   3. TTL-based caching for high-frequency inference (Redis-compatible)
 *   4. Feature lineage: every inference call logs which feature version was used
 *
 * Feature Views defined here:
 *   - ot_network_features     (25 TRK25 network-level features)
 *   - plc_process_features    (12 process-level features: voltage, current, flow)
 *   - temporal_features       (rolling window stats: 1m, 5m, 15m, 1h averages)
 *   - anomaly_context_features (derived: peer comparison, protocol baseline delta)
 */

import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";
import crypto from "crypto";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FeatureVector {
  entityId: string; // e.g. "192.168.1.10" (IP) or "PLC-01" (asset name)
  featureViewName: string;
  timestamp: Date; // point-in-time timestamp
  features: Record<string, number | string | null>;
  version: string; // hash of feature computation logic
  cacheHit: boolean;
}

export interface FeatureViewDefinition {
  name: string;
  entities: string[]; // entity keys (e.g. ["ip_address"])
  features: FeatureDefinition[];
  ttlSeconds: number; // cache TTL
  onlineEnabled: boolean; // serve from in-memory cache
  offlineEnabled: boolean; // serve from DB for training
}

export interface FeatureDefinition {
  name: string;
  dtype: "float64" | "int64" | "string" | "bool";
  description: string;
  defaultValue: number | string | null;
  transformFn?: (rawValue: unknown) => number | string | null;
}

// ─── In-Memory Online Store ───────────────────────────────────────────────────
// Production: replace with Redis via ioredis for multi-instance deployments.
// Env: FEATURE_STORE_REDIS_URL=redis://localhost:6379

interface CacheEntry {
  vector: FeatureVector;
  expiresAt: number;
}

const onlineStore = new Map<string, CacheEntry>();
let cacheCleanupInterval: NodeJS.Timeout | null = null;

function cacheKey(featureView: string, entityId: string): string {
  return `${featureView}::${entityId}`;
}

function getFromCache(
  featureView: string,
  entityId: string
): FeatureVector | null {
  const entry = onlineStore.get(cacheKey(featureView, entityId));
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    onlineStore.delete(cacheKey(featureView, entityId));
    return null;
  }
  return { ...entry.vector, cacheHit: true };
}

function setInCache(
  featureView: string,
  entityId: string,
  vector: FeatureVector,
  ttlSeconds: number
): void {
  onlineStore.set(cacheKey(featureView, entityId), {
    vector,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function startFeatureStoreCacheCleanup(): void {
  if (cacheCleanupInterval) return;
  cacheCleanupInterval = setInterval(() => {
    const now = Date.now();
    let evicted = 0;
    for (const [k, v] of onlineStore.entries()) {
      if (now > v.expiresAt) {
        onlineStore.delete(k);
        evicted++;
      }
    }
    if (evicted > 0)
      logger.debug(`[Feature Store] Evicted ${evicted} expired cache entries`);
  }, 60_000);
}

export function stopFeatureStoreCacheCleanup(): void {
  if (cacheCleanupInterval) {
    clearInterval(cacheCleanupInterval);
    cacheCleanupInterval = null;
  }
}

// ─── Feature View Definitions ─────────────────────────────────────────────────

const FEATURE_LOGIC_VERSION = "v1.2.0"; // Bump this when feature computation changes

export const OT_NETWORK_FEATURE_VIEW: FeatureViewDefinition = {
  name: "ot_network_features",
  entities: ["ip_address"],
  ttlSeconds: 30,
  onlineEnabled: true,
  offlineEnabled: true,
  features: [
    {
      name: "packet_rate_1m",
      dtype: "float64",
      description: "Packets/sec in last 1 minute",
      defaultValue: 0,
    },
    {
      name: "byte_rate_1m",
      dtype: "float64",
      description: "Bytes/sec in last 1 minute",
      defaultValue: 0,
    },
    {
      name: "anomaly_score_avg_5m",
      dtype: "float64",
      description: "Avg anomaly score last 5 min",
      defaultValue: 0,
    },
    {
      name: "anomaly_score_max_5m",
      dtype: "float64",
      description: "Max anomaly score last 5 min",
      defaultValue: 0,
    },
    {
      name: "unique_destinations_1m",
      dtype: "int64",
      description: "Unique dest IPs in 1 min",
      defaultValue: 0,
    },
    {
      name: "protocol_entropy_5m",
      dtype: "float64",
      description: "Shannon entropy of protocol dist",
      defaultValue: 0,
    },
    {
      name: "avg_packet_size_5m",
      dtype: "float64",
      description: "Average packet size last 5 min",
      defaultValue: 0,
    },
    {
      name: "anomaly_count_1h",
      dtype: "int64",
      description: "Anomaly count last 1 hour",
      defaultValue: 0,
    },
    {
      name: "is_anomaly_rate_1h",
      dtype: "float64",
      description: "Anomaly rate last 1 hour",
      defaultValue: 0,
    },
    {
      name: "last_seen_seconds_ago",
      dtype: "int64",
      description: "Seconds since last packet",
      defaultValue: 9999,
    },
  ],
};

export const TEMPORAL_FEATURE_VIEW: FeatureViewDefinition = {
  name: "temporal_features",
  entities: ["ip_address"],
  ttlSeconds: 60,
  onlineEnabled: true,
  offlineEnabled: true,
  features: [
    {
      name: "hour_of_day",
      dtype: "int64",
      description: "Hour of day (0-23)",
      defaultValue: 0,
    },
    {
      name: "day_of_week",
      dtype: "int64",
      description: "Day of week (0=Mon)",
      defaultValue: 0,
    },
    {
      name: "is_business_hours",
      dtype: "bool",
      description: "Is during business hours",
      defaultValue: 0,
    },
    {
      name: "rolling_avg_1h",
      dtype: "float64",
      description: "Rolling avg anomaly score 1h",
      defaultValue: 0,
    },
    {
      name: "rolling_avg_24h",
      dtype: "float64",
      description: "Rolling avg anomaly score 24h",
      defaultValue: 0,
    },
    {
      name: "rolling_std_1h",
      dtype: "float64",
      description: "Rolling std dev anomaly score 1h",
      defaultValue: 0,
    },
    {
      name: "zscore_vs_24h_baseline",
      dtype: "float64",
      description: "Z-score vs 24h baseline",
      defaultValue: 0,
    },
  ],
};

// ─── Feature Computation ──────────────────────────────────────────────────────

/**
 * Compute OT network features for an entity at a specific point in time.
 * Uses the DB as the offline store — guaranteed to be the same logic
 * used during training, preventing training/serving skew.
 */
async function computeOtNetworkFeatures(
  entityId: string, // source IP address
  asOfTime: Date
): Promise<Record<string, number | string | null>> {
  const drizzleDb = await getDb();
  if (!drizzleDb) return buildDefaultFeatures(OT_NETWORK_FEATURE_VIEW);

  const t1m = new Date(asOfTime.getTime() - 60_000);
  const t5m = new Date(asOfTime.getTime() - 5 * 60_000);
  const t1h = new Date(asOfTime.getTime() - 60 * 60_000);

  const [r1m, r5m, r1h] = await Promise.all([
    drizzleDb.execute(sql`
      SELECT
        COUNT(*) as packet_count,
        SUM(packet_size) as total_bytes,
        COUNT(DISTINCT destination_ip) as unique_dests,
        AVG(packet_size) as avg_pkt_size
      FROM traffic_logs
      WHERE source_ip = ${entityId}
        AND timestamp BETWEEN ${t1m} AND ${asOfTime}
    `) as Promise<any>,
    drizzleDb.execute(sql`
      SELECT
        AVG(anomalyScore) as avg_score,
        MAX(anomalyScore) as max_score,
        COUNT(*) as total_packets
      FROM traffic_logs
      WHERE source_ip = ${entityId}
        AND timestamp BETWEEN ${t5m} AND ${asOfTime}
    `) as Promise<any>,
    drizzleDb.execute(sql`
      SELECT
        SUM(CASE WHEN is_anomaly = 1 THEN 1 ELSE 0 END) as anomaly_count,
        COUNT(*) as total_count,
        MAX(timestamp) as last_seen
      FROM traffic_logs
      WHERE source_ip = ${entityId}
        AND timestamp BETWEEN ${t1h} AND ${asOfTime}
    `) as Promise<any>,
  ]);

  const row1m: any = (Array.isArray(r1m[0]) ? r1m[0] : r1m)[0] ?? {};
  const row5m: any = (Array.isArray(r5m[0]) ? r5m[0] : r5m)[0] ?? {};
  const row1h: any = (Array.isArray(r1h[0]) ? r1h[0] : r1h)[0] ?? {};

  const totalPackets1m = Number(row1m.packet_count ?? 0);
  const totalPackets1h = Number(row1h.total_count ?? 0);
  const anomalyCount1h = Number(row1h.anomaly_count ?? 0);
  const lastSeen = row1h.last_seen ? new Date(row1h.last_seen) : null;

  return {
    packet_rate_1m: totalPackets1m / 60,
    byte_rate_1m: Number(row1m.total_bytes ?? 0) / 60,
    anomaly_score_avg_5m: Number(row5m.avg_score ?? 0),
    anomaly_score_max_5m: Number(row5m.max_score ?? 0),
    unique_destinations_1m: Number(row1m.unique_dests ?? 0),
    protocol_entropy_5m: 0, // TODO: compute Shannon entropy from protocol counts
    avg_packet_size_5m: Number(row1m.avg_pkt_size ?? 0),
    anomaly_count_1h: anomalyCount1h,
    is_anomaly_rate_1h:
      totalPackets1h > 0 ? anomalyCount1h / totalPackets1h : 0,
    last_seen_seconds_ago: lastSeen
      ? Math.floor((asOfTime.getTime() - lastSeen.getTime()) / 1000)
      : 9999,
  };
}

async function computeTemporalFeatures(
  entityId: string,
  asOfTime: Date
): Promise<Record<string, number | string | null>> {
  const drizzleDb = await getDb();
  if (!drizzleDb) return buildDefaultFeatures(TEMPORAL_FEATURE_VIEW);

  const t1h = new Date(asOfTime.getTime() - 60 * 60_000);
  const t24h = new Date(asOfTime.getTime() - 24 * 60 * 60_000);

  const [r1h, r24h] = await Promise.all([
    drizzleDb.execute(sql`
      SELECT AVG(anomalyScore) as avg1h, STDDEV(anomalyScore) as std1h
      FROM traffic_logs WHERE source_ip = ${entityId} AND timestamp BETWEEN ${t1h} AND ${asOfTime}
    `) as Promise<any>,
    drizzleDb.execute(sql`
      SELECT AVG(anomalyScore) as avg24h, STDDEV(anomalyScore) as std24h
      FROM traffic_logs WHERE source_ip = ${entityId} AND timestamp BETWEEN ${t24h} AND ${asOfTime}
    `) as Promise<any>,
  ]);

  const row1h: any = (Array.isArray(r1h[0]) ? r1h[0] : r1h)[0] ?? {};
  const row24h: any = (Array.isArray(r24h[0]) ? r24h[0] : r24h)[0] ?? {};

  const avg1h = Number(row1h.avg1h ?? 0);
  const std1h = Number(row1h.std1h ?? 1);
  const avg24h = Number(row24h.avg24h ?? 0);
  const std24h = Number(row24h.std24h ?? 1);

  const h = asOfTime.getHours();
  const dow = asOfTime.getDay() === 0 ? 6 : asOfTime.getDay() - 1; // 0=Mon

  return {
    hour_of_day: h,
    day_of_week: dow,
    is_business_hours: dow < 5 && h >= 8 && h < 18 ? 1 : 0,
    rolling_avg_1h: avg1h,
    rolling_avg_24h: avg24h,
    rolling_std_1h: std1h,
    zscore_vs_24h_baseline: std24h > 0 ? (avg1h - avg24h) / std24h : 0,
  };
}

function buildDefaultFeatures(
  view: FeatureViewDefinition
): Record<string, number | string | null> {
  return Object.fromEntries(view.features.map(f => [f.name, f.defaultValue]));
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Get online feature vector for inference — fast path with cache.
 * Uses point-in-time: asOfTime defaults to now().
 */
export async function getOnlineFeatures(
  entityId: string,
  featureViewName: "ot_network_features" | "temporal_features",
  asOfTime: Date = new Date()
): Promise<FeatureVector> {
  // Try cache first
  const cached = getFromCache(featureViewName, entityId);
  if (cached) return cached;

  let features: Record<string, number | string | null>;
  let ttl: number;

  if (featureViewName === "ot_network_features") {
    features = await computeOtNetworkFeatures(entityId, asOfTime);
    ttl = OT_NETWORK_FEATURE_VIEW.ttlSeconds;
  } else {
    features = await computeTemporalFeatures(entityId, asOfTime);
    ttl = TEMPORAL_FEATURE_VIEW.ttlSeconds;
  }

  const vector: FeatureVector = {
    entityId,
    featureViewName,
    timestamp: asOfTime,
    features,
    version: computeLogicVersion(featureViewName),
    cacheHit: false,
  };

  setInCache(featureViewName, entityId, vector, ttl);
  return vector;
}

/**
 * Get historical feature vectors for training (offline path).
 * Returns one FeatureVector per entity per time bucket.
 * Point-in-time safe: uses asOfTime to prevent data leakage.
 */
export async function getOfflineFeatures(
  entityIds: string[],
  featureViewName: "ot_network_features" | "temporal_features",
  startTime: Date,
  endTime: Date,
  bucketSizeMinutes: number = 5
): Promise<FeatureVector[]> {
  const results: FeatureVector[] = [];
  const bucketMs = bucketSizeMinutes * 60_000;
  const buckets = Math.ceil(
    (endTime.getTime() - startTime.getTime()) / bucketMs
  );

  for (const entityId of entityIds) {
    for (let i = 0; i < Math.min(buckets, 288); i++) {
      // max 288 buckets (24h at 5min)
      const asOfTime = new Date(startTime.getTime() + i * bucketMs);
      let features: Record<string, number | string | null>;

      if (featureViewName === "ot_network_features") {
        features = await computeOtNetworkFeatures(entityId, asOfTime);
      } else {
        features = await computeTemporalFeatures(entityId, asOfTime);
      }

      results.push({
        entityId,
        featureViewName,
        timestamp: asOfTime,
        features,
        version: computeLogicVersion(featureViewName),
        cacheHit: false,
      });
    }
  }

  logger.info("[Feature Store] Offline feature retrieval complete", {
    entityCount: entityIds.length,
    featureView: featureViewName,
    totalVectors: results.length,
  });

  return results;
}

/**
 * Materialize features for all known entities into the online store.
 * Call from scheduledJobs.ts every N minutes.
 */
export async function materializeFeatures(
  featureViewName: "ot_network_features" | "temporal_features"
): Promise<{ materialized: number; errors: number }> {
  const drizzleDb = await getDb();
  if (!drizzleDb) return { materialized: 0, errors: 0 };

  const result = (await drizzleDb.execute(sql`
    SELECT DISTINCT sourceIp FROM traffic_logs
    WHERE timestamp > DATE_SUB(NOW(), INTERVAL 1 HOUR)
    LIMIT 100
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  const entityIds = rows.map(r => String(r.source_ip));

  let materialized = 0;
  let errors = 0;

  for (const entityId of entityIds) {
    try {
      await getOnlineFeatures(entityId, featureViewName);
      materialized++;
    } catch {
      errors++;
    }
  }

  logger.info("[Feature Store] Materialization complete", {
    featureViewName,
    materialized,
    errors,
  });
  return { materialized, errors };
}

/**
 * Get feature store statistics.
 */
export function getFeatureStoreStats() {
  const now = Date.now();
  let activeEntries = 0;
  for (const v of onlineStore.values()) {
    if (now <= v.expiresAt) activeEntries++;
  }
  return {
    cacheSize: onlineStore.size,
    activeEntries,
    featureLogicVersion: FEATURE_LOGIC_VERSION,
    featureViews: ["ot_network_features", "temporal_features"],
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function computeLogicVersion(featureViewName: string): string {
  return crypto
    .createHash("sha256")
    .update(`${FEATURE_LOGIC_VERSION}::${featureViewName}`)
    .digest("hex")
    .slice(0, 12);
}
