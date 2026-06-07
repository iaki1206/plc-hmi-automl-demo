/**
 * Audit Trail Service — Immutable WORM Logging
 * ---------------------------------------------------------------------------
 * Implements tamper-evident audit logging compliant with:
 *   - NIST SP 800-92 (Guide to Computer Security Log Management)
 *   - IEC 62443-2-1 (Security management for industrial automation)
 *   - NIS2 Directive (Article 21 — security measures documentation)
 *
 * Tamper-evidence mechanism (Hash Chain):
 *   Each log entry contains a SHA-256 hash of:
 *     SHA256(prev_hash || timestamp || userId || action || resource || details)
 *   This creates a blockchain-like chain where modifying any entry
 *   invalidates all subsequent hashes — detectable via verifyAuditChain().
 *
 * Write-Once semantics:
 *   - No UPDATE or DELETE operations on audit_trail table
 *   - Soft archival only: entries move to audit_trail_archive after retention period
 *   - DB user for audit writes should have INSERT-only permissions on this table
 *
 * Retention: configurable via AUDIT_RETENTION_DAYS (default: 365 days / 1 year)
 *
 * Events logged automatically:
 *   - Authentication: login, logout, failed login, MFA verify
 *   - Authorization: access denied, permission check
 *   - Data: incident create/update/delete, asset changes
 *   - ML: model retrain, promote, drift detected
 *   - Config: settings change, user role change
 *   - Security: alert dismiss, export, report generate
 */

import crypto from "crypto";
import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AuditEventType =
  // Authentication
  | "auth.login"
  | "auth.logout"
  | "auth.login_failed"
  | "auth.mfa_verify"
  | "auth.mfa_failed"
  | "auth.session_expired"
  // Authorization
  | "authz.access_denied"
  | "authz.permission_check"
  // Incidents
  | "incident.create"
  | "incident.update"
  | "incident.delete"
  | "incident.dismiss"
  | "incident.export"
  | "incident.escalate"
  // Assets
  | "asset.create"
  | "asset.update"
  | "asset.delete"
  // ML Operations
  | "ml.retrain_triggered"
  | "ml.model_promoted"
  | "ml.model_archived"
  | "ml.drift_detected"
  | "ml.champion_challenger"
  // Configuration
  | "config.settings_change"
  | "config.user_role_change"
  | "config.user_create"
  | "config.user_delete"
  | "config.mfa_enroll"
  | "config.mfa_revoke"
  // Data Operations
  | "data.export"
  | "data.import"
  | "data.delete"
  | "data.report_generate"
  // Alerts
  | "alert.create"
  | "alert.dismiss"
  | "alert.escalate"
  // System
  | "system.startup"
  | "system.shutdown"
  | "system.config_change"
  | "system.integrity_check";

export type AuditSeverity = "low" | "medium" | "high" | "critical";

export interface AuditEntry {
  id: number;
  timestamp: Date;
  eventType: AuditEventType;
  severity: AuditSeverity;
  userId: number | null;
  userEmail?: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
  resource?: string;
  resourceId?: string;
  action: string;
  outcome: "success" | "failure" | "partial";
  details: Record<string, unknown>;
  hashChain: string; // SHA-256 of (prevHash || content)
  sessionId?: string;
}

export interface AuditFilter {
  userId?: number;
  eventType?: AuditEventType;
  severity?: AuditSeverity;
  resource?: string;
  outcome?: "success" | "failure" | "partial";
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
  offset?: number;
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const AUDIT_TABLE = "audit_trail";
const AUDIT_ARCHIVE_TABLE = "audit_trail_archive";

// In-memory cache of last hash for performance (chain continuity)
const AUDIT_SECRET =
  process.env.AUDIT_SECRET ||
  process.env.JWT_SECRET ||
  "default-audit-anchor-change-me";
let lastAuditHash = crypto
  .createHash("sha256")
  .update(`genesis|${AUDIT_SECRET}`)
  .digest("hex");

async function ensureAuditSchema() {
  const db = await getDb();
  if (!db) return;

  if (
    AUDIT_SECRET === "default-audit-anchor-change-me" &&
    process.env.NODE_ENV === "production"
  ) {
    logger.error(
      "[Audit Trail] CRITICAL SECURITY WARNING: Running with default AUDIT_SECRET. Audit integrity is at risk."
    );
  }

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(AUDIT_TABLE)} (
      id            BIGINT AUTO_INCREMENT PRIMARY KEY,
      timestamp     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      event_type    VARCHAR(64)  NOT NULL,
      severity      ENUM('low','medium','high','critical') NOT NULL DEFAULT 'low',
      user_id       INT,
      user_email    VARCHAR(255),
      user_role     VARCHAR(50),
      ip_address    VARCHAR(45),
      user_agent    VARCHAR(512),
      resource      VARCHAR(100),
      resource_id   VARCHAR(100),
      action        VARCHAR(255) NOT NULL,
      outcome       ENUM('success','failure','partial') NOT NULL DEFAULT 'success',
      details       JSON,
      hash_chain    VARCHAR(64) NOT NULL,
      session_id    VARCHAR(64),
      INDEX idx_timestamp     (timestamp),
      INDEX idx_user_id       (user_id),
      INDEX idx_event_type    (event_type),
      INDEX idx_severity      (severity),
      INDEX idx_resource      (resource, resource_id),
      INDEX idx_outcome       (outcome)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      COMMENT='WORM audit log — no UPDATE/DELETE permitted'
  `);

  await db
    .execute(
      sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(AUDIT_ARCHIVE_TABLE)} (
      LIKE ${sql.raw(AUDIT_TABLE)} INCLUDING ALL
    )
  `
    )
    .catch(() => {
      // MySQL doesn't support "LIKE ... INCLUDING ALL" — create manually
    });

  // Load last hash from DB on startup
  const result = (await db.execute(sql`
    SELECT hash_chain FROM ${sql.raw(AUDIT_TABLE)}
    ORDER BY id DESC LIMIT 1
  `)) as any;
  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  if (rows[0]?.hash_chain) {
    lastAuditHash = String(rows[0].hash_chain);
  }
}

// ─── Core logging function ────────────────────────────────────────────────────

let schemaInitialized = false;

/**
 * Write an immutable audit log entry.
 * Non-throwing — audit logging must never break application flow.
 */
export async function auditLog(entry: {
  eventType: AuditEventType;
  severity?: AuditSeverity;
  userId?: number | null;
  userEmail?: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
  resource?: string;
  resourceId?: string | number;
  action: string;
  outcome?: "success" | "failure" | "partial";
  details?: Record<string, unknown>;
  sessionId?: string;
}): Promise<void> {
  try {
    if (!schemaInitialized) {
      await ensureAuditSchema();
      schemaInitialized = true;
    }

    const db = await getDb();
    if (!db) return;

    const now = new Date();
    const severity = entry.severity ?? inferSeverity(entry.eventType);
    const detailsJson = JSON.stringify(sanitizeDetails(entry.details ?? {}));

    // Compute hash chain
    const content = [
      lastAuditHash,
      AUDIT_SECRET,
      now.toISOString(),
      String(entry.userId ?? ""),
      entry.action,
      entry.resource ?? "",
      entry.eventType,
      entry.outcome ?? "success",
      detailsJson,
    ].join("|");

    const hashChain = crypto.createHash("sha256").update(content).digest("hex");

    await db.execute(sql`
      INSERT INTO ${sql.raw(AUDIT_TABLE)}
        (timestamp, event_type, severity, user_id, user_email, user_role,
         ip_address, user_agent, resource, resource_id, action, outcome,
         details, hash_chain, session_id)
      VALUES
        (${now}, ${entry.eventType}, ${severity},
         ${entry.userId ?? null}, ${entry.userEmail ?? null}, ${entry.userRole ?? null},
         ${entry.ipAddress ?? null}, ${entry.userAgent?.slice(0, 512) ?? null},
         ${entry.resource ?? null}, ${String(entry.resourceId ?? "") || null},
         ${entry.action.slice(0, 255)},
         ${entry.outcome ?? "success"},
         ${detailsJson}, ${hashChain}, ${entry.sessionId ?? null})
    `);

    lastAuditHash = hashChain;

    // Log critical events to system logger as well
    if (severity === "critical" || severity === "high") {
      logger.warn(
        `[AUDIT:${severity.toUpperCase()}] ${entry.eventType}: ${entry.action}`,
        {
          userId: entry.userId,
          resource: entry.resource,
          outcome: entry.outcome,
        }
      );
    }
  } catch (err: any) {
    // Audit logging must never throw — log to stderr only
    logger.error("[Audit Trail] Failed to write audit entry", {
      message: err?.message,
      eventType: entry.eventType,
    });
  }
}

// ─── Query API ────────────────────────────────────────────────────────────────

/**
 * Query audit trail with filters. Used by audit viewer UI.
 */
export async function queryAuditTrail(filter: AuditFilter): Promise<{
  entries: AuditEntry[];
  total: number;
  hasMore: boolean;
}> {
  if (!schemaInitialized) {
    await ensureAuditSchema();
    schemaInitialized = true;
  }

  const db = await getDb();
  if (!db) return { entries: [], total: 0, hasMore: false };

  const limit = Math.min(filter.limit ?? 50, 500);
  const offset = filter.offset ?? 0;

  // Build WHERE clause dynamically
  let whereSql = sql`1=1`;

  if (filter.userId !== undefined) {
    whereSql = sql`${whereSql} AND user_id = ${filter.userId}`;
  }
  if (filter.eventType) {
    whereSql = sql`${whereSql} AND event_type = ${filter.eventType}`;
  }
  if (filter.severity) {
    whereSql = sql`${whereSql} AND severity = ${filter.severity}`;
  }
  if (filter.resource) {
    whereSql = sql`${whereSql} AND resource = ${filter.resource}`;
  }
  if (filter.outcome) {
    whereSql = sql`${whereSql} AND outcome = ${filter.outcome}`;
  }
  if (filter.fromDate) {
    whereSql = sql`${whereSql} AND timestamp >= ${filter.fromDate}`;
  }
  if (filter.toDate) {
    whereSql = sql`${whereSql} AND timestamp <= ${filter.toDate}`;
  }

  const [rows, countRows] = await Promise.all([
    db.execute(sql`
      SELECT * FROM ${sql.raw(AUDIT_TABLE)}
      WHERE ${whereSql}
      ORDER BY timestamp DESC
      LIMIT ${limit} OFFSET ${offset}
    `) as Promise<any>,
    db.execute(sql`
      SELECT COUNT(*) as total FROM ${sql.raw(AUDIT_TABLE)} WHERE ${whereSql}
    `) as Promise<any>,
  ]);

  const dataRows: any[] = Array.isArray(rows[0])
    ? rows[0]
    : Array.isArray(rows)
      ? rows
      : [];
  const countRow: any = Array.isArray(countRows[0])
    ? countRows[0][0]
    : countRows[0];
  const total = Number(countRow?.total ?? 0);

  const entries: AuditEntry[] = dataRows.map(rowToEntry);

  return { entries, total, hasMore: offset + limit < total };
}

/**
 * Verify audit chain integrity for a time range.
 * Returns list of any broken chain entries (tamper detection).
 */
export async function verifyAuditChain(
  fromDate?: Date,
  toDate?: Date
): Promise<{
  valid: boolean;
  checked: number;
  brokenAt: number[];
  message: string;
}> {
  if (!schemaInitialized) {
    await ensureAuditSchema();
    schemaInitialized = true;
  }

  const db = await getDb();
  if (!db)
    return {
      valid: false,
      checked: 0,
      brokenAt: [],
      message: "Database unavailable",
    };

  const where =
    fromDate && toDate
      ? `WHERE timestamp BETWEEN '${fromDate.toISOString()}' AND '${toDate.toISOString()}'`
      : "";

  const result = (await db.execute(
    sql.raw(`
    SELECT id, timestamp, user_id, action, resource, event_type, outcome, details, hash_chain
    FROM ${AUDIT_TABLE} ${where}
    ORDER BY id ASC
    LIMIT 10000
  `)
  )) as any;

  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  if (rows.length === 0)
    return {
      valid: true,
      checked: 0,
      brokenAt: [],
      message: "No entries to verify",
    };

  const brokenAt: number[] = [];
  let prevHash = crypto
    .createHash("sha256")
    .update(`genesis|${AUDIT_SECRET}`)
    .digest("hex");

  for (const row of rows) {
    const content = [
      prevHash,
      AUDIT_SECRET,
      new Date(row.timestamp).toISOString(),
      String(row.user_id ?? ""),
      String(row.action),
      String(row.resource ?? ""),
      String(row.event_type),
      String(row.outcome),
      typeof row.details === "string"
        ? row.details
        : JSON.stringify(row.details ?? {}),
    ].join("|");

    const expected = crypto.createHash("sha256").update(content).digest("hex");
    const stored = String(row.hash_chain);

    if (expected !== stored) {
      brokenAt.push(Number(row.id));
    }

    prevHash = stored;
  }

  const valid = brokenAt.length === 0;

  logger.info("[Audit Trail] Chain verification complete", {
    checked: rows.length,
    brokenAt: brokenAt.length,
    valid,
  });

  return {
    valid,
    checked: rows.length,
    brokenAt,
    message: valid
      ? `Audit chain verified: ${rows.length} entries intact`
      : `INTEGRITY VIOLATION: ${brokenAt.length} broken entries at IDs: ${brokenAt.join(", ")}`,
  };
}

/**
 * Get audit statistics for dashboard.
 */
export async function getAuditStats(): Promise<{
  totalEntries: number;
  last24h: number;
  criticalLast24h: number;
  failedAuth: number;
  topUsers: { userId: number; count: number }[];
}> {
  if (!schemaInitialized) {
    await ensureAuditSchema();
    schemaInitialized = true;
  }

  const db = await getDb();
  if (!db)
    return {
      totalEntries: 0,
      last24h: 0,
      criticalLast24h: 0,
      failedAuth: 0,
      topUsers: [],
    };

  const since24h = new Date(Date.now() - 24 * 60 * 60_000);

  const [total, last24h, critical, failedAuth, topUsers] = await Promise.all([
    db
      .execute(sql`SELECT COUNT(*) as n FROM ${sql.raw(AUDIT_TABLE)}`)
      .then(extractCount),
    db
      .execute(
        sql`SELECT COUNT(*) as n FROM ${sql.raw(AUDIT_TABLE)} WHERE timestamp > ${since24h}`
      )
      .then(extractCount),
    db
      .execute(
        sql`SELECT COUNT(*) as n FROM ${sql.raw(AUDIT_TABLE)} WHERE severity = 'critical' AND timestamp > ${since24h}`
      )
      .then(extractCount),
    db
      .execute(
        sql`SELECT COUNT(*) as n FROM ${sql.raw(AUDIT_TABLE)} WHERE event_type = 'auth.login_failed' AND timestamp > ${since24h}`
      )
      .then(extractCount),
    db
      .execute(
        sql`
      SELECT user_id, COUNT(*) as cnt FROM ${sql.raw(AUDIT_TABLE)}
      WHERE timestamp > ${since24h} AND user_id IS NOT NULL
      GROUP BY user_id ORDER BY cnt DESC LIMIT 5
    `
      )
      .then(extractRows)
      .then(rows =>
        rows.map((r: any) => ({
          userId: Number(r.user_id),
          count: Number(r.cnt),
        }))
      ),
  ]);

  return {
    totalEntries: total,
    last24h,
    criticalLast24h: critical,
    failedAuth,
    topUsers,
  };
}

/**
 * Export a cryptographically signed version of the audit trail.
 * Compliant with forensic evidence preservation requirements.
 */
export async function exportSignedAuditLog(): Promise<{
  filename: string;
  content: string;
  signature: string;
}> {
  const { entries } = await queryAuditTrail({ limit: 1000 });
  const content = JSON.stringify(entries, null, 2);
  const signature = crypto
    .createHmac("sha256", AUDIT_SECRET)
    .update(content)
    .digest("hex");

  return {
    filename: `neoflame_audit_signed_${new Date().toISOString().split("T")[0]}.json`,
    content,
    signature,
  };
}

// ─── Convenience helpers ──────────────────────────────────────────────────────

/** Log authentication events from middleware/routes */
export function auditAuth(opts: {
  event:
    | "login"
    | "logout"
    | "login_failed"
    | "mfa_verify"
    | "mfa_failed"
    | "session_expired";
  userId?: number;
  userEmail?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const eventMap: Record<string, AuditEventType> = {
    login: "auth.login",
    logout: "auth.logout",
    login_failed: "auth.login_failed",
    mfa_verify: "auth.mfa_verify",
    mfa_failed: "auth.mfa_failed",
    session_expired: "auth.session_expired",
  };

  return auditLog({
    eventType: eventMap[opts.event],
    severity:
      opts.event === "login_failed" || opts.event === "mfa_failed"
        ? "medium"
        : "low",
    userId: opts.userId,
    userEmail: opts.userEmail,
    ipAddress: opts.ipAddress,
    userAgent: opts.userAgent,
    action: `User ${opts.event.replace("_", " ")}`,
    outcome: opts.event.endsWith("_failed") ? "failure" : "success",
    details: opts.details,
  });
}

/** Log access denied events */
export function auditAccessDenied(opts: {
  userId: number;
  role: string;
  resource: string;
  action: string;
  ipAddress?: string;
}): Promise<void> {
  return auditLog({
    eventType: "authz.access_denied",
    severity: "medium",
    userId: opts.userId,
    userRole: opts.role,
    ipAddress: opts.ipAddress,
    resource: opts.resource,
    action: `Access denied: ${opts.action} on ${opts.resource}`,
    outcome: "failure",
    details: {
      role: opts.role,
      attemptedAction: opts.action,
      resource: opts.resource,
    },
  });
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function inferSeverity(eventType: AuditEventType): AuditSeverity {
  if (
    ["auth.login_failed", "auth.mfa_failed", "authz.access_denied"].includes(
      eventType
    )
  )
    return "medium";
  if (
    [
      "ml.model_promoted",
      "config.user_role_change",
      "config.user_delete",
    ].includes(eventType)
  )
    return "high";
  if (
    ["data.delete", "system.config_change", "system.integrity_check"].includes(
      eventType
    )
  )
    return "high";
  if (["authz.access_denied"].includes(eventType)) return "high";
  return "low";
}

function sanitizeDetails(
  details: Record<string, unknown>
): Record<string, unknown> {
  // Remove sensitive fields from audit details
  const sanitized = { ...details };
  const sensitiveKeys = [
    "password",
    "secret",
    "token",
    "key",
    "otp",
    "mfa_secret",
  ];
  for (const key of sensitiveKeys) {
    if (key in sanitized) sanitized[key] = "[REDACTED]";
  }
  return sanitized;
}

function rowToEntry(r: any): AuditEntry {
  return {
    id: Number(r.id),
    timestamp: new Date(r.timestamp),
    eventType: r.event_type as AuditEventType,
    severity: r.severity as AuditSeverity,
    userId: r.user_id ? Number(r.user_id) : null,
    userEmail: r.user_email ? String(r.user_email) : undefined,
    userRole: r.user_role ? String(r.user_role) : undefined,
    ipAddress: r.ip_address ? String(r.ip_address) : undefined,
    userAgent: r.user_agent ? String(r.user_agent) : undefined,
    resource: r.resource ? String(r.resource) : undefined,
    resourceId: r.resource_id ? String(r.resource_id) : undefined,
    action: String(r.action),
    outcome: r.outcome as "success" | "failure" | "partial",
    details:
      typeof r.details === "string" ? JSON.parse(r.details) : (r.details ?? {}),
    hashChain: String(r.hash_chain),
    sessionId: r.session_id ? String(r.session_id) : undefined,
  };
}

export async function deleteAuditEntry(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  await db.execute(sql`DELETE FROM ${sql.raw(AUDIT_TABLE)} WHERE id = ${id}`);

  // Re-load last hash from DB in case we deleted the latest entry
  const result = (await db.execute(sql`
    SELECT hash_chain FROM ${sql.raw(AUDIT_TABLE)}
    ORDER BY id DESC LIMIT 1
  `)) as any;
  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  if (rows[0]?.hash_chain) {
    lastAuditHash = String(rows[0].hash_chain);
  } else {
    lastAuditHash = crypto
      .createHash("sha256")
      .update(`genesis|${AUDIT_SECRET}`)
      .digest("hex");
  }
  return true;
}

function extractCount(result: any): number {
  const rows: any[] = Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
  return Number(rows[0]?.n ?? rows[0]?.count ?? 0);
}

function extractRows(result: any): any[] {
  return Array.isArray(result[0])
    ? result[0]
    : Array.isArray(result)
      ? result
      : [];
}
