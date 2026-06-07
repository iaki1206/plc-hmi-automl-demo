/**
 * Model Registry Service — MLflow-compatible
 * ---------------------------------------------------------------------------
 * Provides model versioning, experiment tracking, lineage, and promotion
 * workflow (Staging → Production) similar to MLflow's Model Registry.
 *
 * Features:
 *   - Unique model ID + semantic versioning per experiment
 *   - Full parameter / metric / artifact lineage stored in DB
 *   - Champion/Challenger comparison: new model vs. current production
 *   - Stage lifecycle: None → Staging → Production → Archived
 *   - REST-compatible via tRPC (see routers.ts integration point)
 *
 * Storage backend: MySQL (existing Drizzle ORM) + optional S3 for artifacts
 */

import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";
import crypto from "crypto";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ModelStage = "None" | "Staging" | "Production" | "Archived";

export interface ModelVersion {
  id: number;
  modelName: string;
  version: string; // semver: "1.0.0", "1.1.0", etc.
  stage: ModelStage;
  algorithm: string;
  runId: string; // unique experiment run ID (UUID)
  datasetHash: string; // SHA-256 of training dataset
  params: Record<string, unknown>;
  metrics: {
    accuracy?: number;
    f1Score?: number;
    precision?: number;
    recall?: number;
    auc?: number;
    trainingDurationMs?: number;
    datasetSize?: number;
  };
  artifactPath?: string; // S3 path to serialized model
  description?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: number;
}

export interface ExperimentRun {
  runId: string;
  modelName: string;
  status: "Running" | "Finished" | "Failed" | "Killed";
  startTime: Date;
  endTime?: Date;
  params: Record<string, unknown>;
  metrics: Record<string, number>;
  tags: Record<string, string>;
  artifactUris: string[];
}

export interface ChampionChallengerResult {
  champion: ModelVersion | null;
  challenger: ModelVersion | null;
  winner: "champion" | "challenger" | "tie";
  deltaF1: number;
  deltaAuc: number;
  recommendation: string;
  promoted: boolean;
}

// ─── Registry ────────────────────────────────────────────────────────────────

const REGISTRY_TABLE = "model_registry";
const EXPERIMENT_RUNS_TABLE = "experiment_runs";

async function ensureRegistrySchema() {
  const drizzleDb = await getDb();
  if (!drizzleDb) throw new Error("Database unavailable");

  await drizzleDb.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(REGISTRY_TABLE)} (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      model_name    VARCHAR(255) NOT NULL,
      version       VARCHAR(50)  NOT NULL,
      stage         ENUM('None','Staging','Production','Archived') NOT NULL DEFAULT 'None',
      algorithm     VARCHAR(100) NOT NULL,
      run_id        VARCHAR(64)  NOT NULL UNIQUE,
      dataset_hash  VARCHAR(64)  NOT NULL,
      params        JSON,
      metrics       JSON,
      artifact_path VARCHAR(512),
      description   TEXT,
      tags          JSON,
      created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_by    INT          NOT NULL DEFAULT 1,
      INDEX idx_model_stage (model_name, stage),
      INDEX idx_run_id (run_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await drizzleDb.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(EXPERIMENT_RUNS_TABLE)} (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      run_id        VARCHAR(64)  NOT NULL UNIQUE,
      model_name    VARCHAR(255) NOT NULL,
      status        ENUM('Running','Finished','Failed','Killed') NOT NULL DEFAULT 'Running',
      start_time    DATETIME     NOT NULL,
      end_time      DATETIME,
      params        JSON,
      metrics       JSON,
      tags          JSON,
      artifact_uris JSON,
      created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_run_status (model_name, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Register a new model version after training completes.
 */
export async function registerModelVersion(input: {
  modelName: string;
  algorithm: string;
  datasetHash: string;
  params?: Record<string, unknown>;
  metrics?: ModelVersion["metrics"];
  artifactPath?: string;
  description?: string;
  tags?: string[];
  createdBy?: number;
}): Promise<ModelVersion> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) throw new Error("Database unavailable");

  // Determine next version number
  const existing = (await drizzleDb.execute(sql`
    SELECT version FROM ${sql.raw(REGISTRY_TABLE)}
    WHERE model_name = ${input.modelName}
    ORDER BY created_at DESC
    LIMIT 1
  `)) as any;
  const rows: any[] = Array.isArray(existing[0])
    ? existing[0]
    : Array.isArray(existing)
      ? existing
      : [];
  const lastVersion = rows[0]?.version ?? "0.0.0";
  const nextVersion = incrementSemver(lastVersion);

  const runId = crypto.randomUUID().replace(/-/g, "").slice(0, 32);
  const paramsJson = JSON.stringify(input.params ?? {});
  const metricsJson = JSON.stringify(input.metrics ?? {});
  const tagsJson = JSON.stringify(input.tags ?? []);

  await drizzleDb.execute(sql`
    INSERT INTO ${sql.raw(REGISTRY_TABLE)}
      (model_name, version, stage, algorithm, run_id, dataset_hash, params, metrics, artifact_path, description, tags, created_by)
    VALUES
      (${input.modelName}, ${nextVersion}, 'None', ${input.algorithm}, ${runId},
       ${input.datasetHash}, ${paramsJson}, ${metricsJson},
       ${input.artifactPath ?? null}, ${input.description ?? null},
       ${tagsJson}, ${input.createdBy ?? 1})
  `);

  logger.info("[Model Registry] Registered new version", {
    modelName: input.modelName,
    version: nextVersion,
    runId,
    algorithm: input.algorithm,
  });

  return getModelVersion(input.modelName, nextVersion) as Promise<ModelVersion>;
}

/**
 * Promote a model version to a target stage.
 * Automatically archives any existing Production model if promoting to Production.
 */
export async function transitionModelStage(
  modelName: string,
  version: string,
  stage: ModelStage
): Promise<void> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) throw new Error("Database unavailable");

  if (stage === "Production") {
    // Archive existing production model
    await drizzleDb.execute(sql`
      UPDATE ${sql.raw(REGISTRY_TABLE)}
      SET stage = 'Archived'
      WHERE model_name = ${modelName} AND stage = 'Production'
    `);
  }

  await drizzleDb.execute(sql`
    UPDATE ${sql.raw(REGISTRY_TABLE)}
    SET stage = ${stage}
    WHERE model_name = ${modelName} AND version = ${version}
  `);

  logger.info("[Model Registry] Stage transition", {
    modelName,
    version,
    stage,
  });
}

/**
 * Get current production model for inference.
 */
export async function getProductionModel(
  modelName: string
): Promise<ModelVersion | null> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) return null;

  const result = (await drizzleDb.execute(sql`
    SELECT * FROM ${sql.raw(REGISTRY_TABLE)}
    WHERE model_name = ${modelName} AND stage = 'Production'
    ORDER BY updated_at DESC LIMIT 1
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return rows[0] ? rowToModelVersion(rows[0]) : null;
}

/**
 * Get a specific model version.
 */
export async function getModelVersion(
  modelName: string,
  version: string
): Promise<ModelVersion | null> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) return null;

  const result = (await drizzleDb.execute(sql`
    SELECT * FROM ${sql.raw(REGISTRY_TABLE)}
    WHERE model_name = ${modelName} AND version = ${version}
    LIMIT 1
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return rows[0] ? rowToModelVersion(rows[0]) : null;
}

/**
 * List all versions for a model, newest first.
 */
export async function listModelVersions(
  modelName: string
): Promise<ModelVersion[]> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) return [];

  const result = (await drizzleDb.execute(sql`
    SELECT * FROM ${sql.raw(REGISTRY_TABLE)}
    WHERE model_name = ${modelName}
    ORDER BY created_at DESC
    LIMIT 50
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return rows.map(rowToModelVersion);
}

/**
 * List all registered model names.
 */
export async function listRegisteredModels(): Promise<string[]> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) return [];

  const result = (await drizzleDb.execute(sql`
    SELECT DISTINCT model_name FROM ${sql.raw(REGISTRY_TABLE)} ORDER BY model_name
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return rows.map(r => String(r.model_name));
}

// ─── Champion/Challenger ─────────────────────────────────────────────────────

/**
 * Compare a challenger model against the current production champion.
 * Auto-promotes challenger if it wins on F1 + AUC with a minimum threshold.
 *
 * Promotion criteria (configurable via env):
 *   MODEL_PROMOTION_MIN_F1_GAIN   — minimum F1 delta to promote (default: 0.005 = +0.5%)
 *   MODEL_PROMOTION_MIN_AUC_GAIN  — minimum AUC delta to promote (default: 0.002)
 *   MODEL_PROMOTION_AUTO          — "1" to auto-promote, "0" to require manual (default: "0")
 */
export async function runChampionChallenger(
  modelName: string,
  challengerVersion: string
): Promise<ChampionChallengerResult> {
  const minF1Gain = parseFloat(
    process.env.MODEL_PROMOTION_MIN_F1_GAIN ?? "0.005"
  );
  const minAucGain = parseFloat(
    process.env.MODEL_PROMOTION_MIN_AUC_GAIN ?? "0.002"
  );
  const autoPromote = process.env.MODEL_PROMOTION_AUTO === "1";

  const champion = await getProductionModel(modelName);
  const challenger = await getModelVersion(modelName, challengerVersion);

  if (!challenger) {
    throw new Error(
      `Challenger version ${challengerVersion} not found for model ${modelName}`
    );
  }

  const champF1 = champion?.metrics?.f1Score ?? 0;
  const challF1 = challenger.metrics?.f1Score ?? 0;
  const champAuc = champion?.metrics?.auc ?? 0;
  const challAuc = challenger.metrics?.auc ?? 0;

  const deltaF1 = challF1 - champF1;
  const deltaAuc = challAuc - champAuc;

  let winner: "champion" | "challenger" | "tie";
  let recommendation: string;
  let promoted = false;

  if (deltaF1 >= minF1Gain && deltaAuc >= minAucGain) {
    winner = "challenger";
    recommendation = `Challenger wins: F1 +${(deltaF1 * 100).toFixed(2)}%, AUC +${(deltaAuc * 100).toFixed(2)}%. ${autoPromote ? "Auto-promoted to Production." : "Promote manually via Model Registry."}`;
    if (autoPromote) {
      await transitionModelStage(modelName, challengerVersion, "Production");
      promoted = true;
    } else {
      await transitionModelStage(modelName, challengerVersion, "Staging");
    }
  } else if (deltaF1 <= -0.01 || deltaAuc <= -0.005) {
    winner = "champion";
    recommendation = `Champion retained: Challenger is worse by F1 ${(deltaF1 * 100).toFixed(2)}%, AUC ${(deltaAuc * 100).toFixed(2)}%. Challenger archived.`;
    await transitionModelStage(modelName, challengerVersion, "Archived");
  } else {
    winner = "tie";
    recommendation = `No significant difference (F1 Δ=${(deltaF1 * 100).toFixed(2)}%, AUC Δ=${(deltaAuc * 100).toFixed(2)}%). Challenger moved to Staging for further evaluation.`;
    await transitionModelStage(modelName, challengerVersion, "Staging");
  }

  logger.info("[Model Registry] Champion/Challenger result", {
    modelName,
    champion: champion?.version ?? "none",
    challenger: challengerVersion,
    winner,
    deltaF1,
    deltaAuc,
    promoted,
  });

  return {
    champion,
    challenger,
    winner,
    deltaF1,
    deltaAuc,
    recommendation,
    promoted,
  };
}

// ─── Experiment Tracking ──────────────────────────────────────────────────────

export async function startExperimentRun(input: {
  modelName: string;
  params?: Record<string, unknown>;
  tags?: Record<string, string>;
}): Promise<string> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) throw new Error("Database unavailable");

  const runId = crypto.randomUUID().replace(/-/g, "").slice(0, 32);

  await drizzleDb.execute(sql`
    INSERT INTO ${sql.raw(EXPERIMENT_RUNS_TABLE)}
      (run_id, model_name, status, start_time, params, tags)
    VALUES
      (${runId}, ${input.modelName}, 'Running', NOW(),
       ${JSON.stringify(input.params ?? {})},
       ${JSON.stringify(input.tags ?? {})})
  `);

  logger.info("[Model Registry] Experiment run started", {
    runId,
    modelName: input.modelName,
  });
  return runId;
}

export async function finishExperimentRun(
  runId: string,
  metrics: Record<string, number>,
  artifactUris: string[] = [],
  status: "Finished" | "Failed" | "Killed" = "Finished"
): Promise<void> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) throw new Error("Database unavailable");

  await drizzleDb.execute(sql`
    UPDATE ${sql.raw(EXPERIMENT_RUNS_TABLE)}
    SET status = ${status}, end_time = NOW(),
        metrics = ${JSON.stringify(metrics)},
        artifact_uris = ${JSON.stringify(artifactUris)}
    WHERE run_id = ${runId}
  `);

  logger.info("[Model Registry] Experiment run finished", {
    runId,
    status,
    metrics,
  });
}

export async function listExperimentRuns(
  modelName: string,
  limit = 20
): Promise<ExperimentRun[]> {
  await ensureRegistrySchema();
  const drizzleDb = await getDb();
  if (!drizzleDb) return [];

  const result = (await drizzleDb.execute(sql`
    SELECT * FROM ${sql.raw(EXPERIMENT_RUNS_TABLE)}
    WHERE model_name = ${modelName}
    ORDER BY start_time DESC LIMIT ${limit}
  `)) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return rows.map(r => ({
    runId: String(r.run_id),
    modelName: String(r.model_name),
    status: r.status as ExperimentRun["status"],
    startTime: new Date(r.start_time),
    endTime: r.end_time ? new Date(r.end_time) : undefined,
    params: safeParseJson(r.params, {}),
    metrics: safeParseJson(r.metrics, {}),
    tags: safeParseJson(r.tags, {}),
    artifactUris: safeParseJson(r.artifact_uris, []),
  }));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function incrementSemver(version: string): string {
  const parts = version.split(".").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return "1.0.0";
  parts[2]++;
  if (parts[2] >= 100) {
    parts[2] = 0;
    parts[1]++;
  }
  if (parts[1] >= 100) {
    parts[1] = 0;
    parts[0]++;
  }
  return parts.join(".");
}

function safeParseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "object") return value as T;
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return fallback;
  }
}

function rowToModelVersion(r: any): ModelVersion {
  return {
    id: Number(r.id),
    modelName: String(r.model_name),
    version: String(r.version),
    stage: r.stage as ModelStage,
    algorithm: String(r.algorithm),
    runId: String(r.run_id),
    datasetHash: String(r.dataset_hash),
    params: safeParseJson(r.params, {}),
    metrics: safeParseJson(r.metrics, {}),
    artifactPath: r.artifact_path ? String(r.artifact_path) : undefined,
    description: r.description ? String(r.description) : undefined,
    tags: safeParseJson(r.tags, []),
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
    createdBy: Number(r.created_by),
  };
}
