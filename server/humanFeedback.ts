/**
 * Human Feedback Loop — #22
 * False Positive / Confirm Attack buttons → label storage → retraining queue
 * Human-in-the-loop with analyst contribution tracking.
 *
 * Flow:
 *   1. Analyst clicks FP or TP on an incident/traffic log
 *   2. Label stored in human_labels table with analyst ID + timestamp
 *   3. Supervisor approves label (optional, controlled by FEEDBACK_REQUIRE_APPROVAL)
 *   4. Approved labels fed into next retraining cycle via getLabeledTrainingData()
 *   5. Analyst contribution stats tracked for gamification / accountability
 */

import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

// ─── Types ────────────────────────────────────────────────────────────────────
export type FeedbackLabel = "false_positive" | "true_positive" | "uncertain";
export type FeedbackStatus = "pending" | "approved" | "rejected";

export interface HumanFeedback {
  id: number;
  trafficLogId: number;
  analystId: number;
  analystName?: string;
  label: FeedbackLabel;
  status: FeedbackStatus;
  confidence: number; // 0-1 how confident the analyst is
  notes?: string;
  createdAt: Date;
  reviewedAt?: Date;
  reviewedBy?: number;
}

export interface AnalystStats {
  analystId: number;
  totalLabels: number;
  approved: number;
  rejected: number;
  accuracyRate: number;
  falsePositiveLabels: number;
  truePositiveLabels: number;
  lastLabelAt?: Date;
}

// ─── Schema ───────────────────────────────────────────────────────────────────
const FEEDBACK_TABLE = "human_labels";
const RETRAIN_QUEUE = "retrain_queue";

async function ensureSchema() {
  const db = await getDb();
  if (!db) return;

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(FEEDBACK_TABLE)} (
      id              INT AUTO_INCREMENT PRIMARY KEY,
      traffic_log_id  INT NOT NULL,
      analyst_id      INT NOT NULL,
      label           ENUM('false_positive','true_positive','uncertain') NOT NULL,
      status          ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      confidence      FLOAT NOT NULL DEFAULT 0.8,
      notes           TEXT,
      created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at     DATETIME,
      reviewed_by     INT,
      UNIQUE KEY uq_log_analyst (traffic_log_id, analyst_id),
      INDEX idx_status (status),
      INDEX idx_analyst (analyst_id),
      INDEX idx_log (traffic_log_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(RETRAIN_QUEUE)} (
      id              INT AUTO_INCREMENT PRIMARY KEY,
      traffic_log_id  INT NOT NULL,
      label           ENUM('false_positive','true_positive') NOT NULL,
      source          ENUM('human_feedback','drift_detection','scheduled') NOT NULL,
      analyst_id      INT,
      approved_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_in_run_id  VARCHAR(64),
      INDEX idx_unused (used_in_run_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

let schemaReady = false;
async function ready() {
  if (!schemaReady) {
    await ensureSchema();
    schemaReady = true;
  }
}

// ─── Submit feedback ──────────────────────────────────────────────────────────
export async function submitFeedback(input: {
  trafficLogId: number;
  analystId: number;
  label: FeedbackLabel;
  confidence?: number;
  notes?: string;
}): Promise<HumanFeedback> {
  try {
    await ready();
    const db = await getDb();
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "DB unavailable",
      });

    const requireApproval = process.env.FEEDBACK_REQUIRE_APPROVAL !== "0";
    const autoApprove = !requireApproval;

    await db.execute(sql`
      INSERT INTO ${sql.raw(FEEDBACK_TABLE)}
        (traffic_log_id, analyst_id, label, status, confidence, notes)
      VALUES
        (${input.trafficLogId}, ${input.analystId}, ${input.label},
         ${autoApprove ? "approved" : "pending"},
         ${input.confidence ?? 0.8}, ${input.notes ?? null})
      ON DUPLICATE KEY UPDATE
        label = ${input.label}, confidence = ${input.confidence ?? 0.8},
        notes = ${input.notes ?? null}, status = ${autoApprove ? "approved" : "pending"},
        created_at = NOW()
    `);

    // If auto-approved or label is definitive, add to retrain queue
    if (autoApprove && input.label !== "uncertain") {
      await db.execute(sql`
        INSERT IGNORE INTO ${sql.raw(RETRAIN_QUEUE)}
          (traffic_log_id, label, source, analyst_id)
        VALUES
          (${input.trafficLogId}, ${input.label}, 'human_feedback', ${input.analystId})
      `);
    }

    logger.info("[Human Feedback] Label submitted", {
      trafficLogId: input.trafficLogId,
      analystId: input.analystId,
      label: input.label,
      autoApproved: autoApprove,
    });

    const result = (await db.execute(sql`
      SELECT * FROM ${sql.raw(FEEDBACK_TABLE)}
      WHERE traffic_log_id = ${input.trafficLogId} AND analyst_id = ${input.analystId}
      LIMIT 1
    `)) as any;
    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rowToFeedback(rows[0]);
  } catch (err: any) {
    logger.error("[Human Feedback] submitFeedback error:", err);
    throw err;
  }
}

// ─── Review (supervisor approval) ────────────────────────────────────────────
export async function reviewFeedback(
  feedbackId: number,
  reviewerId: number,
  approve: boolean
): Promise<void> {
  try {
    await ready();
    const db = await getDb();
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "DB unavailable",
      });

    const status: FeedbackStatus = approve ? "approved" : "rejected";

    await db.execute(sql`
      UPDATE ${sql.raw(FEEDBACK_TABLE)}
      SET status = ${status}, reviewed_at = NOW(), reviewed_by = ${reviewerId}
      WHERE id = ${feedbackId}
    `);

    if (approve) {
      const r = (await db.execute(sql`
        SELECT traffic_log_id, label, analyst_id FROM ${sql.raw(FEEDBACK_TABLE)}
        WHERE id = ${feedbackId} AND label IN ('false_positive','true_positive')
      `)) as any;
      const rows: any[] = Array.isArray(r[0]) ? r[0] : Array.isArray(r) ? r : [];
      if (rows[0]) {
        await db.execute(sql`
          INSERT IGNORE INTO ${sql.raw(RETRAIN_QUEUE)}
            (traffic_log_id, label, source, analyst_id)
          VALUES
            (${rows[0].traffic_log_id}, ${rows[0].label}, 'human_feedback', ${rows[0].analyst_id})
        `);
      }
    }

    logger.info("[Human Feedback] Review complete", {
      feedbackId,
      reviewerId,
      approved: approve,
    });
  } catch (err: any) {
    logger.error("[Human Feedback] reviewFeedback error:", err);
    throw err;
  }
}

// ─── Get labeled training data (for retraining pipeline) ─────────────────────
export async function getLabeledTrainingData(
  sinceRunId?: string,
  limit = 500
): Promise<
  {
    trafficLogId: number;
    label: "false_positive" | "true_positive";
    analystId: number | null;
  }[]
> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return [];

    const result = (await db.execute(sql`
      SELECT traffic_log_id, label, analyst_id FROM ${sql.raw(RETRAIN_QUEUE)}
      WHERE used_in_run_id IS NULL
      ORDER BY approved_at ASC
      LIMIT ${limit}
    `)) as any;

    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rows.map(r => ({
      trafficLogId: Number(r.traffic_log_id),
      label: r.label as "false_positive" | "true_positive",
      analystId: r.analyst_id ? Number(r.analyst_id) : null,
    }));
  } catch (err: any) {
    logger.error("[Human Feedback] getLabeledTrainingData error:", err);
    throw err;
  }
}

export async function markTrainingDataUsed(runId: string): Promise<void> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`
      UPDATE ${sql.raw(RETRAIN_QUEUE)} SET used_in_run_id = ${runId}
      WHERE used_in_run_id IS NULL
    `);
  } catch (err: any) {
    logger.error("[Human Feedback] markTrainingDataUsed error:", err);
    throw err;
  }
}

// ─── Analyst stats ────────────────────────────────────────────────────────────
export async function getAnalystStats(
  analystId?: number
): Promise<AnalystStats[]> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return [];

    const result = (await db.execute(sql`
      SELECT
        analyst_id,
        COUNT(*) as total,
        SUM(status = 'approved') as approved,
        SUM(status = 'rejected') as rejected,
        SUM(label = 'false_positive') as fp_count,
        SUM(label = 'true_positive') as tp_count,
        MAX(created_at) as last_label
      FROM ${sql.raw(FEEDBACK_TABLE)}
      ${analystId ? sql`WHERE analyst_id = ${analystId}` : sql``}
      GROUP BY analyst_id
      ORDER BY approved DESC
      LIMIT 50
    `)) as any;

    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rows.map(r => ({
      analystId: Number(r.analyst_id),
      totalLabels: Number(r.total),
      approved: Number(r.approved),
      rejected: Number(r.rejected),
      accuracyRate:
        Number(r.total) > 0 ? Number(r.approved) / Number(r.total) : 0,
      falsePositiveLabels: Number(r.fp_count),
      truePositiveLabels: Number(r.tp_count),
      lastLabelAt: r.last_label ? new Date(r.last_label) : undefined,
    }));
  } catch (err: any) {
    logger.error("[Human Feedback] getAnalystStats error:", err);
    throw err;
  }
}

export async function getFeedbackForLog(
  trafficLogId: number
): Promise<HumanFeedback[]> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return [];

    const result = (await db.execute(sql`
      SELECT * FROM ${sql.raw(FEEDBACK_TABLE)}
      WHERE traffic_log_id = ${trafficLogId}
      ORDER BY created_at DESC
    `)) as any;

    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rows.map(rowToFeedback);
  } catch (err: any) {
    logger.error("[Human Feedback] getFeedbackForLog error:", err);
    throw err;
  }
}

export async function getPendingFeedback(limit = 50): Promise<HumanFeedback[]> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return [];

    const result = (await db.execute(sql`
      SELECT * FROM ${sql.raw(FEEDBACK_TABLE)}
      WHERE status = 'pending' ORDER BY created_at DESC LIMIT ${limit}
    `)) as any;

    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rows.map(rowToFeedback);
  } catch (err: any) {
    logger.error("[Human Feedback] getPendingFeedback error:", err);
    throw err;
  }
}

export async function getRetrainingQueueSize(): Promise<number> {
  try {
    await ready();
    const db = await getDb();
    if (!db) return 0;

    const result = (await db.execute(sql`
      SELECT COUNT(*) as n FROM ${sql.raw(RETRAIN_QUEUE)} WHERE used_in_run_id IS NULL
    `)) as any;
    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return Number(rows[0]?.n ?? 0);
  } catch (err: any) {
    logger.error("[Human Feedback] getRetrainingQueueSize error:", err);
    return 0;
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────
function rowToFeedback(r: any): HumanFeedback {
  return {
    id: Number(r.id),
    trafficLogId: Number(r.traffic_log_id),
    analystId: Number(r.analyst_id),
    label: r.label as FeedbackLabel,
    status: r.status as FeedbackStatus,
    confidence: Number(r.confidence ?? 0.8),
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: new Date(r.created_at),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at) : undefined,
    reviewedBy: r.reviewed_by ? Number(r.reviewed_by) : undefined,
  };
}
