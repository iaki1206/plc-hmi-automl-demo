import { updateAllBaselines } from "./baselineLearning";
import { fetchAndSyncThreatIntel, isAutoFetchEnabled } from "./osintService";
import {
  pushNewIncidentsToNeo,
  sendToNeo,
  notifyHermesScanDiff,
} from "./hermesNotifier";
import { logger } from "./logger";
import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import * as db from "./db";
import {
  automlSessions,
  ingestedDatasets,
  modelTraining,
} from "../drizzle/schema";
import { storageGet } from "./storage";
import { parseAndPersistIngestedDataset } from "./ingestion";
import { runDriftDetection } from "./driftDetector";
import {
  materializeFeatures,
  startFeatureStoreCacheCleanup,
  stopFeatureStoreCacheCleanup,
} from "./featureStore";
import { startLiveDataAdapters, stopLiveDataAdapters } from "./mqttAdapter";
import {
  runEnsembleOnRecentTraffic,
  ensureEnsembleColumns,
} from "./adaptive/ensembleEngine";
import { runDemoTwinEvaluation } from "./digitalTwin";
import { syncIcsRawData } from "./icsRawDataFetcher";
import { extractPatternsInBackground } from "./memory/memoryExtractor";
import { isDemoActive } from "./demoMode";

/**
 * Scheduled Jobs Service
 * Manages periodic background tasks for the application
 */

let baselineUpdateInterval: NodeJS.Timeout | null = null;
let baselineUpdateTimeout: NodeJS.Timeout | null = null;
let osintUpdateInterval: NodeJS.Timeout | null = null;
let osintRetryTimeout: NodeJS.Timeout | null = null;
let purgeInterval: NodeJS.Timeout | null = null;
let taskRecoveryInterval: NodeJS.Timeout | null = null;
let hermesNotifierInterval: NodeJS.Timeout | null = null;
let hermesNotifierTimeout: NodeJS.Timeout | null = null;
let otScanScheduleInterval: NodeJS.Timeout | null = null;
// ─── New: MLOps jobs ────────────────────────────────────────────────────────
let driftDetectionInterval: NodeJS.Timeout | null = null;
let featureMaterializeInterval: NodeJS.Timeout | null = null;
let ensembleInterval: NodeJS.Timeout | null = null;
let digitalTwinInterval: NodeJS.Timeout | null = null;
let icsDataSyncInterval: NodeJS.Timeout | null = null;

const jobState = {
  baseline: false,
  osint: false,
  purge: false,
  recovery: false,
};

async function runExclusive(
  key: keyof typeof jobState,
  label: string,
  fn: () => Promise<void>
) {
  if (jobState[key]) {
    logger.warn(
      `[Scheduled Jobs] ${label} skipped (previous run still active)`
    );
    return;
  }
  jobState[key] = true;
  const startedAt = Date.now();
  try {
    await fn();
    logger.info(`[Scheduled Jobs] ${label} completed`, {
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    logger.error(`[Scheduled Jobs] ${label} failed`, {
      error,
      durationMs: Date.now() - startedAt,
    });
  } finally {
    jobState[key] = false;
  }
}

export type IngestedDatasetRecoveryAction = "none" | "resume" | "fail";

export function classifyIngestedDatasetRecovery(input: {
  status: string;
  uploadedAt: Date;
  parsedAt: Date | null;
  s3Key: string | null;
  nowMs: number;
  staleMs: number;
}): IngestedDatasetRecoveryAction {
  if (input.status !== "uploading" && input.status !== "parsing") return "none";
  if (input.parsedAt) return "none";
  if (input.nowMs - input.uploadedAt.getTime() < input.staleMs) return "none";
  return input.s3Key ? "resume" : "fail";
}

export function buildModelTrainingAutoCompleteUpdate(input: {
  createdAt: Date;
  nowMs: number;
}): {
  status: "Failed";
  accuracy: number;
  f1Score: number;
  precision: number;
  recall: number;
  trainingDuration: number;
  notes: string;
} {
  const durationSeconds = Math.max(
    1,
    Math.round((input.nowMs - input.createdAt.getTime()) / 1000)
  );
  return {
    status: "Failed",
    accuracy: 0,
    f1Score: 0,
    precision: 0,
    recall: 0,
    trainingDuration: durationSeconds,
    notes: `[Auto-Recovery] Task timed out after ${durationSeconds}s and was marked as failed to prevent data integrity issues.`,
  };
}

/**
 * Start scheduled job to update baselines daily at midnight
 * In production, this would use a proper cron library like node-cron
 * For now, we'll use setInterval to run daily
 */
export function startBaselineUpdateJob() {
  if (baselineUpdateInterval || baselineUpdateTimeout) {
    logger.warn("[Scheduled Jobs] Baseline update job already scheduled");
    return;
  }
  // Calculate milliseconds until next midnight
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const msUntilMidnight = tomorrow.getTime() - now.getTime();

  logger.info("[Scheduled Jobs] Baseline update job scheduled");
  logger.info(
    `[Scheduled Jobs] Next run at midnight (in ${Math.round(msUntilMidnight / 1000 / 60)} minutes)`
  );

  // Run first update at midnight
  baselineUpdateTimeout = setTimeout(() => {
    void runBaselineUpdate();

    // Then run daily at midnight
    baselineUpdateInterval = setInterval(
      () => {
        void runBaselineUpdate();
      },
      24 * 60 * 60 * 1000
    ); // 24 hours
  }, msUntilMidnight);

  // Also run immediately on startup to ensure we have fresh baselines
  logger.info("[Scheduled Jobs] Running initial baseline calculation...");
  void runBaselineUpdate();
}

/**
 * Stop the baseline update job
 */
export function stopBaselineUpdateJob() {
  if (baselineUpdateTimeout) {
    clearTimeout(baselineUpdateTimeout);
    baselineUpdateTimeout = null;
  }
  if (baselineUpdateInterval) {
    clearInterval(baselineUpdateInterval);
    baselineUpdateInterval = null;
    logger.info("[Scheduled Jobs] Baseline update job stopped");
  }
}

/**
 * Start scheduled job to fetch OSINT threat intel daily
 */
export function startOsintUpdateJob() {
  if (osintUpdateInterval) {
    logger.warn("[Scheduled Jobs] OSINT fetch job already scheduled");
    return;
  }
  logger.info("[Scheduled Jobs] OSINT fetch job scheduled (every 12 hours)");

  // Run first update immediately
  void runOsintUpdate();

  // Then run every 12 hours
  osintUpdateInterval = setInterval(
    () => {
      void runOsintUpdate();
    },
    12 * 60 * 60 * 1000
  ); // 12 hours
}

export function stopOsintUpdateJob() {
  if (osintUpdateInterval) {
    clearInterval(osintUpdateInterval);
    osintUpdateInterval = null;
    logger.info("[Scheduled Jobs] OSINT fetch job stopped");
  }
  if (osintRetryTimeout) {
    clearTimeout(osintRetryTimeout);
    osintRetryTimeout = null;
  }
}

export function startPurgeJob() {
  if (purgeInterval) {
    logger.warn("[Scheduled Jobs] Purge job already scheduled");
    return;
  }
  logger.info("[Scheduled Jobs] Purge job scheduled (every 6 hours)");
  void runPurgeJob();
  purgeInterval = setInterval(
    () => {
      void runPurgeJob();
    },
    6 * 60 * 60 * 1000
  );
}

export function stopPurgeJob() {
  if (purgeInterval) {
    clearInterval(purgeInterval);
    purgeInterval = null;
    logger.info("[Scheduled Jobs] Purge job stopped");
  }
}

/**
 * Execute OSINT update if enabled
 */
async function runOsintUpdate() {
  await runExclusive("osint", "OSINT fetch", async () => {
    const isEnabled = await isAutoFetchEnabled();
    if (!isEnabled) {
      logger.info(
        "[Scheduled Jobs] OSINT fetch skipped (disabled in settings)"
      );
      return;
    }
    logger.info("[Scheduled Jobs] Starting OSINT Threat Intel sync...");
    try {
      await fetchAndSyncThreatIntel();
      if (osintRetryTimeout) {
        clearTimeout(osintRetryTimeout);
        osintRetryTimeout = null;
      }
    } catch (error) {
      if (!osintRetryTimeout) {
        osintRetryTimeout = setTimeout(
          () => {
            osintRetryTimeout = null;
            void runOsintUpdate();
          },
          5 * 60 * 1000
        );
      }
      throw error;
    }
  });
}

/**
 * Execute baseline update and handle errors
 */
async function runBaselineUpdate() {
  await runExclusive("baseline", "baseline update", async () => {
    logger.info("[Scheduled Jobs] Starting baseline update...");
    await updateAllBaselines();
  });
}

async function runPurgeJob() {
  await runExclusive("purge", "purge", async () => {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return;

    const policies = await db.getAllPurgePolicies();
    const policyByType = new Map<string, any>();
    for (const p of policies as any[])
      policyByType.set(String(p.datasetType), p);

    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const cutoffForDays = (days: number) =>
      new Date(nowMs - Math.max(0, days) * dayMs);

    const trafficPolicy = policyByType.get("traffic_logs");
    if (trafficPolicy?.enabled) {
      const cutoff = cutoffForDays(Number(trafficPolicy.retentionDays ?? 0));
      await drizzleDb.execute(
        sql`DELETE FROM traffic_logs WHERE timestamp < ${cutoff}`
      );
      if (
        trafficPolicy.maxRecordsEnabled &&
        Number(trafficPolicy.maxRecords ?? 0) > 0
      ) {
        const keep = Number(trafficPolicy.maxRecords);
        const r = (await drizzleDb.execute(
          sql`SELECT timestamp FROM traffic_logs ORDER BY timestamp DESC LIMIT 1 OFFSET ${keep - 1}`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        const threshold = rows[0]?.timestamp
          ? new Date(rows[0].timestamp)
          : null;
        if (threshold) {
          await drizzleDb.execute(
            sql`DELETE FROM traffic_logs WHERE timestamp < ${threshold}`
          );
        }
      }
    }

    const incidentLogsPolicy = policyByType.get("incident_logs");
    if (incidentLogsPolicy?.enabled) {
      const cutoff = cutoffForDays(
        Number(incidentLogsPolicy.retentionDays ?? 0)
      );
      await drizzleDb.execute(
        sql`DELETE FROM incident_logs WHERE timestamp < ${cutoff}`
      );
      if (
        incidentLogsPolicy.maxRecordsEnabled &&
        Number(incidentLogsPolicy.maxRecords ?? 0) > 0
      ) {
        const keep = Number(incidentLogsPolicy.maxRecords);
        const r = (await drizzleDb.execute(
          sql`SELECT timestamp FROM incident_logs ORDER BY timestamp DESC LIMIT 1 OFFSET ${keep - 1}`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        const threshold = rows[0]?.timestamp
          ? new Date(rows[0].timestamp)
          : null;
        if (threshold) {
          await drizzleDb.execute(
            sql`DELETE FROM incident_logs WHERE timestamp < ${threshold}`
          );
        }
      }
    }

    const ingestedPolicy = policyByType.get("ingested_records");
    if (ingestedPolicy?.enabled) {
      const overrides = await db.getAllIngestedRecordsPurgeOverrides();
      const overrideIds = new Set<number>(
        (overrides as any[]).map((o: any) => Number(o.datasetId))
      );

      for (const o of overrides as any[]) {
        const datasetId = Number(o.datasetId);
        if (!Number.isFinite(datasetId) || datasetId <= 0) continue;
        if (!o.enabled) continue;
        const cutoff = cutoffForDays(Number(o.retentionDays ?? 0));
        const r = (await drizzleDb.execute(
          sql`SELECT id FROM ingested_datasets WHERE id = ${datasetId} AND uploadedAt < ${cutoff} LIMIT 1`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        if (rows.length) {
          await drizzleDb.execute(
            sql`DELETE FROM purge_policies WHERE datasetType = 'ingested_records' AND datasetId = ${datasetId}`
          );
          await drizzleDb.execute(
            sql`DELETE FROM ingested_datasets WHERE id = ${datasetId}`
          );
        }
      }

      const globalCutoff = cutoffForDays(
        Number(ingestedPolicy.retentionDays ?? 0)
      );
      if (overrideIds.size > 0) {
        const ids = Array.from(overrideIds);
        await drizzleDb.execute(
          sql`DELETE FROM ingested_datasets WHERE uploadedAt < ${globalCutoff} AND id NOT IN (${sql.join(
            ids.map(id => sql`${id}`),
            sql`, `
          )})`
        );
      } else {
        await drizzleDb.execute(
          sql`DELETE FROM ingested_datasets WHERE uploadedAt < ${globalCutoff}`
        );
      }

      if (
        ingestedPolicy.maxRecordsEnabled &&
        Number(ingestedPolicy.maxRecords ?? 0) > 0
      ) {
        const keep = Number(ingestedPolicy.maxRecords);
        const r = (await drizzleDb.execute(
          sql`SELECT createdAt FROM ingested_records ORDER BY createdAt DESC LIMIT 1 OFFSET ${keep - 1}`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        const threshold = rows[0]?.createdAt
          ? new Date(rows[0].createdAt)
          : null;
        if (threshold) {
          await drizzleDb.execute(
            sql`DELETE FROM ingested_records WHERE createdAt < ${threshold}`
          );
        }
      }
    }

    const automlPolicy = policyByType.get("automl_sessions");
    if (automlPolicy?.enabled) {
      const cutoff = cutoffForDays(Number(automlPolicy.retentionDays ?? 0));
      await drizzleDb.execute(
        sql`DELETE FROM automl_sessions WHERE createdAt < ${cutoff}`
      );
      if (
        automlPolicy.maxRecordsEnabled &&
        Number(automlPolicy.maxRecords ?? 0) > 0
      ) {
        const keep = Number(automlPolicy.maxRecords);
        const r = (await drizzleDb.execute(
          sql`SELECT createdAt FROM automl_sessions ORDER BY createdAt DESC LIMIT 1 OFFSET ${keep - 1}`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        const threshold = rows[0]?.createdAt
          ? new Date(rows[0].createdAt)
          : null;
        if (threshold) {
          await drizzleDb.execute(
            sql`DELETE FROM automl_sessions WHERE createdAt < ${threshold}`
          );
        }
      }
    }

    const experimentPolicy = policyByType.get("experiment_runs");
    if (experimentPolicy?.enabled) {
      const cutoff = cutoffForDays(Number(experimentPolicy.retentionDays ?? 0));
      await drizzleDb.execute(
        sql`DELETE FROM experiment_runs WHERE createdAt < ${cutoff}`
      );
      if (
        experimentPolicy.maxRecordsEnabled &&
        Number(experimentPolicy.maxRecords ?? 0) > 0
      ) {
        const keep = Number(experimentPolicy.maxRecords);
        const r = (await drizzleDb.execute(
          sql`SELECT createdAt FROM experiment_runs ORDER BY createdAt DESC LIMIT 1 OFFSET ${keep - 1}`
        )) as any;
        const rows: any[] = Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : [];
        const threshold = rows[0]?.createdAt
          ? new Date(rows[0].createdAt)
          : null;
        if (threshold) {
          await drizzleDb.execute(
            sql`DELETE FROM experiment_runs WHERE createdAt < ${threshold}`
          );
        }
      }
    }
  });
}

export function startTaskRecoveryJob() {
  if (taskRecoveryInterval) {
    logger.warn("[Scheduled Jobs] Task recovery job already scheduled");
    return;
  }
  logger.info(
    "[Scheduled Jobs] Task recovery job scheduled (every 10 minutes)"
  );
  void runTaskRecoveryJob();
  taskRecoveryInterval = setInterval(
    () => {
      void runTaskRecoveryJob();
    },
    10 * 60 * 1000
  );
}

export function stopTaskRecoveryJob() {
  if (taskRecoveryInterval) {
    clearInterval(taskRecoveryInterval);
    taskRecoveryInterval = null;
    logger.info("[Scheduled Jobs] Task recovery job stopped");
  }
}

async function runTaskRecoveryJob() {
  await runExclusive("recovery", "task recovery", async () => {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return;

    const nowMs = Date.now();
    const ingestionStaleMs = 15 * 60 * 1000;
    const trainingStaleMs = 10 * 60 * 1000;
    const automlStaleMs = 30 * 60 * 1000;

    const ingestionCutoff = new Date(nowMs - ingestionStaleMs);
    const trainingCutoff = new Date(nowMs - trainingStaleMs);
    const automlCutoff = new Date(nowMs - automlStaleMs);

    const staleIngestion = await drizzleDb
      .select()
      .from(ingestedDatasets)
      .where(
        and(
          inArray(ingestedDatasets.status, ["uploading", "parsing"]),
          lt(ingestedDatasets.uploadedAt, ingestionCutoff),
          isNull(ingestedDatasets.parsedAt)
        )
      )
      .limit(25);

    let resumed = 0;
    let failed = 0;

    for (const ds of staleIngestion as any[]) {
      const action = classifyIngestedDatasetRecovery({
        status: String(ds.status),
        uploadedAt: new Date(ds.uploadedAt),
        parsedAt: ds.parsedAt ? new Date(ds.parsedAt) : null,
        s3Key: ds.s3Key ? String(ds.s3Key) : null,
        nowMs,
        staleMs: ingestionStaleMs,
      });

      if (action === "none") continue;
      if (action === "fail") {
        await drizzleDb
          .update(ingestedDatasets)
          .set({
            status: "error",
            errorMessage:
              "Ingestion task could not be resumed (missing archived file). Please re-upload.",
          })
          .where(eq(ingestedDatasets.id, Number(ds.id)));
        failed++;
        continue;
      }

      try {
        const key = String(ds.s3Key);
        const { url } = await storageGet(key);
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 30_000);
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(t);
        if (!resp.ok) throw new Error(`Download failed (${resp.status})`);
        const buf = Buffer.from(await resp.arrayBuffer());
        const fs = await import("fs");
        const path = await import("path");
        const tmpPath = path.join(process.cwd(), "uploads", `resume-${ds.id}-${Date.now()}.tmp`);
        await fs.promises.mkdir(path.dirname(tmpPath), { recursive: true });
        await fs.promises.writeFile(tmpPath, buf);
        try {
          await parseAndPersistIngestedDataset({
            drizzleDb,
            datasetId: Number(ds.id),
            filePath: tmpPath,
            fileType: ds.fileType as any,
            filename: String(ds.filename),
          });
          resumed++;
        } finally {
          await fs.promises.unlink(tmpPath).catch(() => {});
        }
      } catch (err: any) {
        logger.error("[Scheduled Jobs] Failed to resume ingestion dataset", {
          datasetId: Number(ds.id),
          message: String(err?.message ?? err),
        });
        await drizzleDb
          .update(ingestedDatasets)
          .set({
            status: "error",
            errorMessage: `Resume failed: ${String(err?.message ?? err)}`,
          })
          .where(eq(ingestedDatasets.id, Number(ds.id)));
        failed++;
      }
    }

    const staleTraining = await drizzleDb
      .select()
      .from(modelTraining)
      .where(
        and(
          eq(modelTraining.status, "Training"),
          lt(modelTraining.createdAt, trainingCutoff)
        )
      )
      .limit(25);

    let completedTraining = 0;
    for (const row of staleTraining as any[]) {
      const update = buildModelTrainingAutoCompleteUpdate({
        createdAt: new Date(row.createdAt),
        nowMs,
      });
      await drizzleDb
        .update(modelTraining)
        .set(update)
        .where(eq(modelTraining.id, Number(row.id)));
      completedTraining++;
    }

    const staleAutoml = await drizzleDb
      .select()
      .from(automlSessions)
      .where(
        and(
          inArray(automlSessions.status, [
            "Initializing",
            "Collecting",
            "Training",
            "Validating",
          ]),
          lt(automlSessions.updatedAt, automlCutoff)
        )
      )
      .limit(25);

    let failedAutoml = 0;
    for (const s of staleAutoml as any[]) {
      const previous = typeof s.notes === "string" ? s.notes : "";
      const nextNotes =
        `${previous ? `${previous}\n` : ""}[Auto-Recovery] Marked as Failed due to stale status at ${new Date(nowMs).toISOString()}`.slice(
          0,
          2000
        );
      await drizzleDb
        .update(automlSessions)
        .set({
          status: "Failed",
          completedAt: new Date(nowMs),
          notes: nextNotes,
        })
        .where(eq(automlSessions.id, Number(s.id)));
      failedAutoml++;
    }

    if (resumed || failed || completedTraining || failedAutoml) {
      logger.info("[Scheduled Jobs] Task recovery summary", {
        resumedIngestion: resumed,
        failedIngestion: failed,
        completedTraining,
        failedAutomlSessions: failedAutoml,
      });
    }
  });
}

// ==================== LIVE TRAFFIC GENERATOR ====================
// Populates trafficLogs with realistic OT/ICS packets every 5 seconds
// so the Live Traffic page always has data.

const OT_PROTOCOLS = [
  {
    name: "Modbus TCP",
    port: 502,
    funcs: ["Read Holding Registers", "Write Single Register", "Read Coils"],
  },
  {
    name: "DNP3",
    port: 20000,
    funcs: ["Read", "Write", "Unsolicited Response"],
  },
  {
    name: "PROFINET",
    port: 34962,
    funcs: ["Cyclic Data", "Alarm", "Read Record"],
  },
  {
    name: "EtherNet/IP",
    port: 44818,
    funcs: ["Get Attribute", "Set Attribute", "Send Unit Data"],
  },
  { name: "OPC-UA", port: 4840, funcs: ["Browse", "Read", "Write", "Publish"] },
  { name: "IEC 60870", port: 2404, funcs: ["C_IC_NA", "M_SP_NA", "M_ME_NC"] },
];

const OT_DEVICES = [
  "192.168.1.10",
  "192.168.1.11",
  "192.168.1.12",
  "192.168.1.20",
  "192.168.1.21",
  "10.0.1.5",
  "10.0.1.6",
];

const SCADA_HOSTS = ["192.168.1.100", "192.168.1.101", "10.0.0.50"];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

let trafficGenInterval: ReturnType<typeof setInterval> | null = null;

async function generateTrafficBurst() {
  if (!isDemoActive()) return;
  try {
    const burst = rand(3, 8); // 3-8 packets per tick
    for (let i = 0; i < burst; i++) {
      const proto = pick(OT_PROTOCOLS);
      const srcIp = Math.random() > 0.5 ? pick(SCADA_HOSTS) : pick(OT_DEVICES);
      const dstIp = srcIp.startsWith("192.168.1.1")
        ? pick(SCADA_HOSTS)
        : pick(OT_DEVICES);
      const isAnomaly = Math.random() < 0.03; // 3% anomaly rate
      const anomalyScore = isAnomaly
        ? Math.random() * 0.4 + 0.6
        : Math.random() * 0.25;

      await db.createTrafficLog({
        timestamp: new Date(Date.now() - rand(0, 4000)),
        sourceIp: srcIp,
        destinationIp: dstIp,
        sourcePort: rand(1024, 65535),
        destinationPort: proto.port,
        protocol: proto.name,
        functionCode: pick(proto.funcs),
        registerAddress: rand(0, 65535),
        packetSize: rand(500_000, 2_500_000), // Simulate large payloads (0.5MB - 2.5MB) so throughput shows up
        isAnomaly,
        anomalyScore: Math.round(anomalyScore * 1000) / 1000,
      });
    }
  } catch (err: any) {
    logger.error("[Traffic Generator] Error generating traffic burst:", err);
  }
}

export function startTrafficGeneratorJob() {
  if (trafficGenInterval) return;
  // Seed initial 50 packets covering last 24h so the chart isn't empty on first load
  void seedHistoricalTraffic();
  trafficGenInterval = setInterval(() => {
    void generateTrafficBurst();
  }, 5000);
  logger.info(
    "[Traffic Generator] Live OT traffic simulation started (5s interval)"
  );
}

export function stopTrafficGeneratorJob() {
  if (trafficGenInterval) {
    clearInterval(trafficGenInterval);
    trafficGenInterval = null;
  }
}

async function seedHistoricalTraffic() {
  if (!isDemoActive()) return;
  try {
    // Only seed if table is empty
    const existing = await db.getRecentTrafficLogs(1);
    if (existing.length > 0) return;

    const now = Date.now();
    const count = 200; // 200 seed packets spread over 24h
    for (let i = 0; i < count; i++) {
      const proto = pick(OT_PROTOCOLS);
      const ageMs = (count - i) * ((24 * 3600 * 1000) / count);
      const isAnomaly = Math.random() < 0.05;
      await db.createTrafficLog({
        timestamp: new Date(now - ageMs),
        sourceIp: Math.random() > 0.5 ? pick(SCADA_HOSTS) : pick(OT_DEVICES),
        destinationIp: pick(OT_DEVICES),
        sourcePort: rand(1024, 65535),
        destinationPort: proto.port,
        protocol: proto.name,
        functionCode: pick(proto.funcs),
        registerAddress: rand(0, 65535),
        packetSize: rand(64, 512),
        isAnomaly,
        anomalyScore: isAnomaly
          ? Math.random() * 0.4 + 0.6
          : Math.random() * 0.2,
      });
    }
    logger.info("[Traffic Generator] Seeded 200 historical OT traffic packets");
  } catch (e: any) {
    logger.warn(
      "[Traffic Generator] Historical seed failed (non-critical): " +
        (e?.message ?? e)
    );
  }
}

/**
 * Seed OT Topology nodes so Device Map shows data on first load
 */
async function seedTopologyNodes() {
  try {
    const existing = await db.getOtTopologyNodes?.();
    if (existing && existing.length > 0) return; // already seeded

    const nodes = [
      {
        ipAddress: "192.168.1.10",
        hostname: "PLC-S7-1500-01",
        deviceType: "PLC",
        vendor: "Siemens",
        protocol: "s7comm,modbus",
        macAddress: "00:1A:4B:11:22:01",
      },
      {
        ipAddress: "192.168.1.11",
        hostname: "PLC-S7-1500-02",
        deviceType: "PLC",
        vendor: "Siemens",
        protocol: "s7comm",
        macAddress: "00:1A:4B:11:22:02",
      },
      {
        ipAddress: "192.168.1.12",
        hostname: "Modicon-M340-01",
        deviceType: "PLC",
        vendor: "Schneider Electric",
        protocol: "modbus",
        macAddress: "00:80:F4:33:44:01",
      },
      {
        ipAddress: "192.168.1.20",
        hostname: "RTU-DNP3-01",
        deviceType: "RTU",
        vendor: "ABB",
        protocol: "dnp3",
        macAddress: "00:30:48:55:66:01",
      },
      {
        ipAddress: "192.168.1.21",
        hostname: "RTU-IEC104-01",
        deviceType: "RTU",
        vendor: "GE",
        protocol: "iec104",
        macAddress: "00:1E:C0:77:88:01",
      },
      {
        ipAddress: "192.168.1.100",
        hostname: "SCADA-Wonderware",
        deviceType: "SCADA",
        vendor: "AVEVA",
        protocol: "opc-ua,modbus",
        macAddress: "B4:2E:99:AA:BB:01",
      },
      {
        ipAddress: "192.168.1.101",
        hostname: "HMI-WinCC-01",
        deviceType: "HMI",
        vendor: "Siemens",
        protocol: "opc-ua",
        macAddress: "B4:2E:99:AA:BB:02",
      },
      {
        ipAddress: "10.0.1.5",
        hostname: "SW-PROFINET-01",
        deviceType: "Switch",
        vendor: "Cisco",
        protocol: "profinet",
        macAddress: "A8:4E:3F:CC:DD:01",
      },
      {
        ipAddress: "10.0.1.6",
        hostname: "GW-EtherIP-01",
        deviceType: "Gateway",
        vendor: "Rockwell",
        protocol: "ethernet-ip",
        macAddress: "A8:4E:3F:CC:DD:02",
      },
    ];

    for (const node of nodes) {
      await db.upsertOtTopologyNode({
        ...node,
        isActive: true,
        lastSeen: new Date(),
      });
    }
    logger.info(`[OT Topology] Seeded ${nodes.length} topology nodes`);
  } catch (e: any) {
    logger.warn(
      "[OT Topology] Seed failed (non-critical): " + (e?.message ?? e)
    );
  }
}

// Initial AI scan removed (external AI dependency purged).
// Local Ollama-based analysis is triggered on-demand via the Hermes AI router.
async function runInitialAiScan() {
  // no-op
}

// ─── Hermes Notifier Job ─────────────────────────────────────────────────────────
// Pushes new Critical/High incidents to Hermes via Telegram daily at 7 AM

function startHermesNotifierJob() {
  if (hermesNotifierTimeout) return;

  const scheduleNextRun = () => {
    const now = new Date();
    let nextRun = new Date(now);
    nextRun.setHours(7, 0, 0, 0);

    if (now.getTime() >= nextRun.getTime()) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    const delay = nextRun.getTime() - now.getTime();

    hermesNotifierTimeout = setTimeout(() => {
      void pushNewIncidentsToNeo();
      scheduleNextRun();
    }, delay);
  };

  scheduleNextRun();
  logger.info(
    "[Hermes Notifier] Started — pushing incidents to Hermes daily at 7 AM"
  );
}

function stopHermesNotifierJob() {
  if (hermesNotifierInterval) {
    clearInterval(hermesNotifierInterval);
    hermesNotifierInterval = null;
  }
  if (hermesNotifierTimeout) {
    clearTimeout(hermesNotifierTimeout);
    hermesNotifierTimeout = null;
  }
}

// ─── OT Network Monitor Job ──────────────────────────────────────────────────
// Runs an OT-Safe discovery scan every 6 hours, compares with previous scan, notifies Hermes of diffs

let lastDiscoveredIps: Set<string> = new Set();

async function runScheduledOtScan() {
  try {
    const { execFile } = await import("child_process");
    const { promisify } = await import("util");
    const execFileAsync = promisify(execFile);

    // Check if Python OT scanner is available
    const { existsSync } = await import("fs");
    const scannerScript = process.cwd() + "/neoagent/ot_scanner.py";
    if (!existsSync(scannerScript)) {
      logger.debug(
        "[OT Monitor] ot_scanner.py not found, skipping scheduled scan"
      );
      return;
    }

    // Determine target from existing topology nodes
    const nodes = await db.getOtTopologyNodes();
    if (nodes.length === 0) {
      logger.debug("[OT Monitor] No topology nodes to guide scan");
      return;
    }

    // Derive /24 subnet from first known IP
    const firstIp = nodes[0]?.ipAddress ?? "192.168.1.1";
    const subnet = firstIp.split(".").slice(0, 3).join(".") + ".0/24";

    logger.info(`[OT Monitor] Starting scheduled OT-Safe scan on ${subnet}`);
    const isWindows = process.platform === "win32";
    const pythonBin = isWindows
      ? "C:\\Users\\iaki\\AppData\\Local\\Python\\pythoncore-3.14-64\\python.exe"
      : (process.env.PYTHON_BIN ?? "python3");
    const { stdout } = await execFileAsync(
      pythonBin,
      [scannerScript, "--target", subnet, "--output", "json", "--delay", "30"],
      { timeout: 180000 }
    );

    // Parse discovered IPs from JSON output
    const discovered: Set<string> = new Set();
    try {
      const hosts = JSON.parse(stdout);
      for (const h of hosts) if (h.ip) discovered.add(h.ip);
    } catch {
      /* non-critical */
    }

    // Diff with previous scan
    const added = [...discovered].filter(ip => !lastDiscoveredIps.has(ip));
    const removed = [...lastDiscoveredIps].filter(ip => !discovered.has(ip));

    if (added.length > 0 || removed.length > 0) {
      logger.info(
        `[OT Monitor] Diff: +${added.length} -${removed.length} devices`
      );
      await notifyHermesScanDiff(added, removed);
    }

    // Upsert new devices into topology
    for (const ip of added) {
      await db.upsertOtTopologyNode({
        ipAddress: ip,
        isActive: true,
        lastSeen: new Date(),
      });
    }

    lastDiscoveredIps = discovered;
    logger.info(
      `[OT Monitor] Scheduled scan complete: ${discovered.size} hosts found`
    );
  } catch (e: any) {
    logger.warn(
      "[OT Monitor] Scheduled scan failed (non-critical): " + (e?.message ?? e)
    );
  }
}

function startOtScanScheduleJob() {
  // First scan 2 minutes after startup
  setTimeout(
    () => {
      void runScheduledOtScan();
    },
    2 * 60 * 1000
  );
  // Then every 6 hours
  otScanScheduleInterval = setInterval(
    () => {
      void runScheduledOtScan();
    },
    6 * 60 * 60 * 1000
  );
  logger.info("[OT Monitor] Started — OT-Safe discovery scan every 6 hours");
}

function stopOtScanScheduleJob() {
  if (otScanScheduleInterval) {
    clearInterval(otScanScheduleInterval);
    otScanScheduleInterval = null;
  }
}

// ─── Drift Detection Job ──────────────────────────────────────────────────────

function startDriftDetectionJob() {
  if (driftDetectionInterval) return;
  const intervalMs = parseInt(
    process.env.DRIFT_CHECK_INTERVAL_MS ?? String(15 * 60 * 1000)
  );
  logger.info(
    `[Drift Detector] Job scheduled every ${intervalMs / 60000} minutes`
  );
  // Run first check after 5 min (let traffic accumulate)
  setTimeout(
    () => {
      void runDriftDetection();
    },
    5 * 60 * 1000
  );
  driftDetectionInterval = setInterval(() => {
    void runDriftDetection();
  }, intervalMs);
}

function stopDriftDetectionJob() {
  if (driftDetectionInterval) {
    clearInterval(driftDetectionInterval);
    driftDetectionInterval = null;
  }
}

// ─── Feature Store Materialization Job ───────────────────────────────────────

function startFeatureMaterializeJob() {
  if (featureMaterializeInterval) return;
  logger.info("[Feature Store] Materialization job scheduled every 5 minutes");
  // Materialize immediately, then every 5 min
  setTimeout(
    () => {
      void materializeFeatures("ot_network_features");
    },
    2 * 60 * 1000
  );
  featureMaterializeInterval = setInterval(
    () => {
      void materializeFeatures("ot_network_features");
      void materializeFeatures("temporal_features");
    },
    5 * 60 * 1000
  );
}

function stopFeatureMaterializeJob() {
  if (featureMaterializeInterval) {
    clearInterval(featureMaterializeInterval);
    featureMaterializeInterval = null;
  }
}

/**
 * Initialize all scheduled jobs
 * Call this from server startup
 */
export function initializeScheduledJobs() {
  logger.info("[Scheduled Jobs] Initializing scheduled jobs...");
  startBaselineUpdateJob();
  startOsintUpdateJob();
  startPurgeJob();
  startTaskRecoveryJob();
  startTrafficGeneratorJob();
  startHermesNotifierJob();
  startOtScanScheduleJob();
  // MLOps: drift detection + feature store
  startDriftDetectionJob();
  startFeatureMaterializeJob();
  startFeatureStoreCacheCleanup();
  // Ensemble scoring — batch evaluate unscored traffic every 10 min
  void ensureEnsembleColumns();
  ensembleInterval = setInterval(
    () => {
      void runEnsembleOnRecentTraffic(200);
    },
    10 * 60 * 1000
  );
  setTimeout(() => {
    void runEnsembleOnRecentTraffic(50);
  }, 30 * 1000);
  // Digital twin — evaluate process model every 5 min (if DIGITAL_TWIN_ENABLED=1)
  if (process.env.DIGITAL_TWIN_ENABLED === "1") {
    digitalTwinInterval = setInterval(
      () => {
        void runDemoTwinEvaluation();
      },
      5 * 60 * 1000
    );
    setTimeout(() => {
      void runDemoTwinEvaluation();
    }, 60 * 1000);
    logger.info("[Digital Twin] Evaluation job scheduled every 5 minutes");
  }
  // Live data adapters (MQTT/OPC-UA) — enabled only if LIVE_DATA_ENABLED=1
  void startLiveDataAdapters();
  // Seed topology + run initial AI scan after short delay (DB needs to be ready)
  setTimeout(() => {
    void seedTopologyNodes();
  }, 3000);
  setTimeout(() => {
    void runInitialAiScan();
  }, 8000);
  // Memory Extractor Job (Every 15 mins)
  setInterval(
    () => {
      void extractPatternsInBackground();
    },
    15 * 60 * 1000
  );
  // ICS Raw Data Sync — fetch real OT/ICS advisories from CISA, NVD, CIRCL
  // First sync at startup (after 10s), then every 6 hours
  setTimeout(() => {
    void syncIcsRawData(true);
  }, 10_000);
  icsDataSyncInterval = setInterval(
    () => {
      void syncIcsRawData();
    },
    6 * 60 * 60 * 1000
  );
  logger.info(
    "[ICS Fetcher] Scheduled real OT/ICS data sync (6h interval, startup in 10s)"
  );

  logger.info("[Scheduled Jobs] All scheduled jobs initialized");
}

/**
 * Cleanup all scheduled jobs
 * Call this on server shutdown
 */
export function cleanupScheduledJobs() {
  logger.info("[Scheduled Jobs] Cleaning up scheduled jobs...");
  stopBaselineUpdateJob();
  stopOsintUpdateJob();
  stopPurgeJob();
  stopTaskRecoveryJob();
  stopTrafficGeneratorJob();
  stopHermesNotifierJob();
  stopOtScanScheduleJob();
  // MLOps
  stopDriftDetectionJob();
  stopFeatureMaterializeJob();
  stopFeatureStoreCacheCleanup();
  if (ensembleInterval) {
    clearInterval(ensembleInterval);
    ensembleInterval = null;
  }
  if (digitalTwinInterval) {
    clearInterval(digitalTwinInterval);
    digitalTwinInterval = null;
  }
  if (icsDataSyncInterval) {
    clearInterval(icsDataSyncInterval);
    icsDataSyncInterval = null;
  }
  void stopLiveDataAdapters();
  logger.info("[Scheduled Jobs] All scheduled jobs cleaned up");
}
