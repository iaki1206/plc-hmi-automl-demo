/**
 * Multi-Channel Alerting Service — #24
 * Channels: Email (SMTP), Slack, Microsoft Teams, PagerDuty, SIEM webhooks
 * Routing: by severity × role → channel matrix
 *
 * Env vars:
 *   ALERT_EMAIL_ENABLED=1          SMTP_HOST/PORT/USER/PASS/FROM/TO
 *   ALERT_SLACK_ENABLED=1          SLACK_WEBHOOK_URL, SLACK_CHANNEL
 *   ALERT_TEAMS_ENABLED=1          TEAMS_WEBHOOK_URL
 *   ALERT_PAGERDUTY_ENABLED=1      PAGERDUTY_ROUTING_KEY
 *   ALERT_SPLUNK_ENABLED=1         SPLUNK_HEC_URL, SPLUNK_HEC_TOKEN
 *   ALERT_SENTINEL_ENABLED=1       SENTINEL_WORKSPACE_ID, SENTINEL_SHARED_KEY
 *   ALERT_ELASTIC_ENABLED=1        ELASTIC_ENDPOINT, ELASTIC_API_KEY
 */

import { logger } from "./logger";
import { auditLog } from "./auditTrail";

// ─── Types ────────────────────────────────────────────────────────────────────
export type AlertSeverity = "critical" | "high" | "medium" | "low" | "info";
export type AlertChannel =
  | "email"
  | "slack"
  | "teams"
  | "pagerduty"
  | "splunk"
  | "sentinel"
  | "elastic"
  | "syslog";

export interface AlertPayload {
  id: string;
  title: string;
  severity: AlertSeverity;
  message: string;
  timestamp: Date;
  assetId?: string;
  assetIp?: string;
  attackType?: string;
  anomalyScore?: number;
  ensembleScore?: number;
  mitreTechniques?: string[];
  playbook?: string;
  incidentId?: number;
  trafficLogId?: number;
  enrichment?: Record<string, unknown>;
}

export interface AlertResult {
  channel: AlertChannel;
  success: boolean;
  error?: string;
  deliveredAt?: Date;
}

// ─── Routing matrix: severity → channels ─────────────────────────────────────
// Configurable via ALERT_ROUTING_JSON env, defaults below
const DEFAULT_ROUTING: Record<AlertSeverity, AlertChannel[]> = {
  critical: ["slack", "teams", "pagerduty", "email", "splunk", "sentinel"],
  high: ["slack", "teams", "email", "splunk"],
  medium: ["slack", "email"],
  low: ["slack"],
  info: [],
};

function getRoutingMatrix(): Record<AlertSeverity, AlertChannel[]> {
  try {
    if (process.env.ALERT_ROUTING_JSON)
      return JSON.parse(process.env.ALERT_ROUTING_JSON);
  } catch {
    /* use default */
  }
  return DEFAULT_ROUTING;
}

// ─── Channel implementations ──────────────────────────────────────────────────

async function sendSlack(alert: AlertPayload): Promise<AlertResult> {
  const channel: AlertChannel = "slack";
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl)
    return {
      channel,
      success: false,
      error: "SLACK_WEBHOOK_URL not configured",
    };

  const emoji = {
    critical: "🔴",
    high: "🟠",
    medium: "🟡",
    low: "🔵",
    info: "⚪",
  }[alert.severity];
  const color = {
    critical: "#FF0000",
    high: "#FF6600",
    medium: "#FFA500",
    low: "#3B82F6",
    info: "#6B7280",
  }[alert.severity];

  const body = {
    text: `${emoji} *SentinelGuard Alert:* ${alert.title}`,
    attachments: [
      {
        color,
        fields: [
          {
            title: "Severity",
            value: alert.severity.toUpperCase(),
            short: true,
          },
          {
            title: "Asset",
            value: alert.assetIp ?? alert.assetId ?? "Unknown",
            short: true,
          },
          { title: "Attack Type", value: alert.attackType ?? "—", short: true },
          {
            title: "Score",
            value: alert.anomalyScore
              ? `${(alert.anomalyScore * 100).toFixed(1)}%`
              : "—",
            short: true,
          },
          { title: "Details", value: alert.message, short: false },
          ...(alert.mitreTechniques?.length
            ? [
                {
                  title: "MITRE ATT&CK",
                  value: alert.mitreTechniques.join(", "),
                  short: false,
                },
              ]
            : []),
        ],
        footer: `SentinelGuard · ${alert.timestamp.toISOString()}`,
        ts: Math.floor(alert.timestamp.getTime() / 1000),
      },
    ],
    channel: process.env.SLACK_CHANNEL ?? "#ot-security-alerts",
  };

  try {
    const resp = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok)
      return { channel, success: false, error: `HTTP ${resp.status}` };
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

async function sendTeams(alert: AlertPayload): Promise<AlertResult> {
  const channel: AlertChannel = "teams";
  const webhookUrl = process.env.TEAMS_WEBHOOK_URL;
  if (!webhookUrl)
    return {
      channel,
      success: false,
      error: "TEAMS_WEBHOOK_URL not configured",
    };

  const themeColor = {
    critical: "FF0000",
    high: "FF6600",
    medium: "FFA500",
    low: "3B82F6",
    info: "6B7280",
  }[alert.severity];

  const body = {
    "@type": "MessageCard",
    "@context": "http://schema.org/extensions",
    themeColor,
    summary: `SentinelGuard: ${alert.title}`,
    sections: [
      {
        activityTitle: `⚠️ ${alert.severity.toUpperCase()}: ${alert.title}`,
        activitySubtitle: `Asset: ${alert.assetIp ?? alert.assetId ?? "Unknown"} | ${alert.timestamp.toLocaleString("en-GB")}`,
        facts: [
          { name: "Attack Type", value: alert.attackType ?? "—" },
          {
            name: "Anomaly Score",
            value: alert.anomalyScore
              ? `${(alert.anomalyScore * 100).toFixed(1)}%`
              : "—",
          },
          { name: "MITRE", value: alert.mitreTechniques?.join(", ") ?? "—" },
          { name: "Details", value: alert.message },
        ],
        markdown: true,
      },
    ],
    potentialAction: alert.incidentId
      ? [
          {
            "@type": "OpenUri",
            name: "View Incident",
            targets: [
              {
                os: "default",
                uri: `${process.env.APP_BASE_URL ?? "http://localhost"}/incidents`,
              },
            ],
          },
        ]
      : [],
  };

  try {
    const resp = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok)
      return { channel, success: false, error: `HTTP ${resp.status}` };
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

async function sendPagerDuty(alert: AlertPayload): Promise<AlertResult> {
  const channel: AlertChannel = "pagerduty";
  const routingKey = process.env.PAGERDUTY_ROUTING_KEY;
  if (!routingKey)
    return {
      channel,
      success: false,
      error: "PAGERDUTY_ROUTING_KEY not configured",
    };

  const severity = {
    critical: "critical",
    high: "error",
    medium: "warning",
    low: "info",
    info: "info",
  }[alert.severity];

  const body = {
    routing_key: routingKey,
    event_action: "trigger",
    payload: {
      summary: alert.title,
      severity,
      source: alert.assetIp ?? "SentinelGuard",
      timestamp: alert.timestamp.toISOString(),
      component: "OT Network",
      group: "ICS Security",
      class: alert.attackType ?? "anomaly",
      custom_details: {
        message: alert.message,
        anomaly_score: alert.anomalyScore,
        ensemble_score: alert.ensembleScore,
        asset_id: alert.assetId,
        mitre: alert.mitreTechniques,
        incident_id: alert.incidentId,
      },
    },
    dedup_key: alert.id,
  };

  try {
    const resp = await fetch("https://events.pagerduty.com/v2/enqueue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok)
      return { channel, success: false, error: `HTTP ${resp.status}` };
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

async function sendSplunkHEC(alert: AlertPayload): Promise<AlertResult> {
  const channel: AlertChannel = "splunk";
  const hecUrl = process.env.SPLUNK_HEC_URL;
  const hecToken = process.env.SPLUNK_HEC_TOKEN;
  if (!hecUrl || !hecToken)
    return {
      channel,
      success: false,
      error: "SPLUNK_HEC_URL/TOKEN not configured",
    };

  const body = {
    time: Math.floor(alert.timestamp.getTime() / 1000),
    source: "sentinelguard",
    sourcetype: "ot:alert",
    index: process.env.SPLUNK_INDEX ?? "ot_security",
    event: {
      alert_id: alert.id,
      title: alert.title,
      severity: alert.severity,
      message: alert.message,
      asset_ip: alert.assetIp,
      attack_type: alert.attackType,
      anomaly_score: alert.anomalyScore,
      ensemble_score: alert.ensembleScore,
      mitre_techniques: alert.mitreTechniques,
      incident_id: alert.incidentId,
    },
  };

  try {
    const resp = await fetch(hecUrl, {
      method: "POST",
      headers: {
        Authorization: `Splunk ${hecToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok)
      return { channel, success: false, error: `HTTP ${resp.status}` };
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

async function sendMicrosoftSentinel(
  alert: AlertPayload
): Promise<AlertResult> {
  const channel: AlertChannel = "sentinel";
  const workspaceId = process.env.SENTINEL_WORKSPACE_ID;
  const sharedKey = process.env.SENTINEL_SHARED_KEY;
  if (!workspaceId || !sharedKey)
    return {
      channel,
      success: false,
      error: "SENTINEL_WORKSPACE_ID/SHARED_KEY not configured",
    };

  // Microsoft Sentinel Data Collector API (Log Analytics)
  const { createHmac } = await import("crypto");
  const body = JSON.stringify([
    {
      AlertId: alert.id,
      Title: alert.title,
      Severity: alert.severity,
      Message: alert.message,
      AssetIp: alert.assetIp,
      AttackType: alert.attackType,
      AnomalyScore: alert.anomalyScore,
      MitreTechniques: alert.mitreTechniques?.join(","),
      TimeGenerated: alert.timestamp.toISOString(),
    },
  ]);

  const dateString = new Date().toUTCString();
  const contentLength = Buffer.byteLength(body, "utf8");
  const stringToSign = `POST\n${contentLength}\napplication/json\nx-ms-date:${dateString}\n/api/logs`;
  const signature = createHmac("sha256", Buffer.from(sharedKey, "base64"))
    .update(stringToSign, "utf-8")
    .digest("base64");
  const auth = `SharedKey ${workspaceId}:${signature}`;

  try {
    const resp = await fetch(
      `https://${workspaceId}.ods.opinsights.azure.com/api/logs?api-version=2016-04-01`,
      {
        method: "POST",
        headers: {
          Authorization: auth,
          "Content-Type": "application/json",
          "Log-Type": "SentinelGuardAlerts",
          "x-ms-date": dateString,
        },
        body,
        signal: AbortSignal.timeout(10000),
      }
    );
    if (resp.status !== 200)
      return { channel, success: false, error: `HTTP ${resp.status}` };
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

async function sendEmail(alert: AlertPayload): Promise<AlertResult> {
  const channel: AlertChannel = "email";
  // Lazy import nodemailer only if enabled
  const enabled = process.env.ALERT_EMAIL_ENABLED === "1";
  if (!enabled)
    return { channel, success: false, error: "ALERT_EMAIL_ENABLED != 1" };

  try {
    const nodemailer = await import("nodemailer").catch(() => null);
    if (!nodemailer)
      return { channel, success: false, error: "nodemailer not installed" };

    const transporter = nodemailer.default.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    const emoji = {
      critical: "🔴",
      high: "🟠",
      medium: "🟡",
      low: "🔵",
      info: "⚪",
    }[alert.severity];
    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? "sentinelguard@example.com",
      to: process.env.SMTP_TO ?? "soc@example.com",
      subject: `${emoji} [SentinelGuard] ${alert.severity.toUpperCase()}: ${alert.title}`,
      html: `
        <h2 style="color:#ef4444">${emoji} ${alert.title}</h2>
        <table border="1" cellpadding="8" style="border-collapse:collapse">
          <tr><th>Severity</th><td><b style="color:#ef4444">${alert.severity.toUpperCase()}</b></td></tr>
          <tr><th>Asset</th><td>${alert.assetIp ?? alert.assetId ?? "—"}</td></tr>
          <tr><th>Attack Type</th><td>${alert.attackType ?? "—"}</td></tr>
          <tr><th>Score</th><td>${alert.anomalyScore ? (alert.anomalyScore * 100).toFixed(1) + "%" : "—"}</td></tr>
          <tr><th>MITRE</th><td>${alert.mitreTechniques?.join(", ") ?? "—"}</td></tr>
          <tr><th>Message</th><td>${alert.message}</td></tr>
          <tr><th>Timestamp</th><td>${alert.timestamp.toISOString()}</td></tr>
        </table>
        <p><a href="${process.env.APP_BASE_URL ?? "http://localhost"}/incidents">View in SentinelGuard →</a></p>
      `,
    });
    return { channel, success: true, deliveredAt: new Date() };
  } catch (err: any) {
    return { channel, success: false, error: err?.message };
  }
}

// ─── Main dispatch ────────────────────────────────────────────────────────────
export async function dispatchAlert(
  alert: AlertPayload
): Promise<AlertResult[]> {
  const routing = getRoutingMatrix();
  const channels = routing[alert.severity] ?? [];

  // Filter by enabled env vars
  const enabled = channels.filter(ch => {
    if (ch === "email" && process.env.ALERT_EMAIL_ENABLED !== "1") return false;
    if (ch === "slack" && process.env.ALERT_SLACK_ENABLED !== "1") return false;
    if (ch === "teams" && process.env.ALERT_TEAMS_ENABLED !== "1") return false;
    if (ch === "pagerduty" && process.env.ALERT_PAGERDUTY_ENABLED !== "1")
      return false;
    if (ch === "splunk" && process.env.ALERT_SPLUNK_ENABLED !== "1")
      return false;
    if (ch === "sentinel" && process.env.ALERT_SENTINEL_ENABLED !== "1")
      return false;
    if (ch === "elastic" && process.env.ALERT_ELASTIC_ENABLED !== "1")
      return false;
    return true;
  });

  if (enabled.length === 0) {
    logger.debug("[Alerting] No channels enabled for severity", {
      severity: alert.severity,
      title: alert.title,
    });
    return [];
  }

  logger.info("[Alerting] Dispatching alert", {
    id: alert.id,
    severity: alert.severity,
    channels: enabled,
  });

  const results = await Promise.all(
    enabled.map(async (ch): Promise<AlertResult> => {
      switch (ch) {
        case "slack":
          return sendSlack(alert);
        case "teams":
          return sendTeams(alert);
        case "pagerduty":
          return sendPagerDuty(alert);
        case "splunk":
          return sendSplunkHEC(alert);
        case "sentinel":
          return sendMicrosoftSentinel(alert);
        case "email":
          return sendEmail(alert);
        default:
          return { channel: ch, success: false, error: "Not implemented" };
      }
    })
  );

  const failed = results.filter(r => !r.success);
  if (failed.length > 0) {
    logger.warn("[Alerting] Some channels failed", {
      failed: failed.map(f => `${f.channel}: ${f.error}`),
    });
  }

  await auditLog({
    eventType: "alert.create",
    severity:
      alert.severity === "critical"
        ? "critical"
        : alert.severity === "high"
          ? "high"
          : "medium",
    action: `Alert dispatched: ${alert.title}`,
    resource: "alerts",
    resourceId: alert.id,
    outcome: failed.length < results.length ? "success" : "failure",
    details: {
      channels: enabled,
      delivered: results.filter(r => r.success).map(r => r.channel),
      failed: failed.map(f => f.channel),
    },
  });

  return results;
}

/** Quick helpers for common alert scenarios */
export async function alertAnomalyDetected(opts: {
  assetIp: string;
  attackType: string;
  anomalyScore: number;
  trafficLogId?: number;
  mitreTechniques?: string[];
  message?: string;
}): Promise<void> {
  const severity: AlertSeverity =
    opts.anomalyScore >= 0.85
      ? "critical"
      : opts.anomalyScore >= 0.65
        ? "high"
        : "medium";
  await dispatchAlert({
    id: `anom-${Date.now()}`,
    title: `Anomaly Detected: ${opts.attackType} on ${opts.assetIp}`,
    severity,
    message:
      opts.message ??
      `Anomaly score ${(opts.anomalyScore * 100).toFixed(1)}% detected on ${opts.assetIp}. Attack type: ${opts.attackType}.`,
    timestamp: new Date(),
    assetIp: opts.assetIp,
    attackType: opts.attackType,
    anomalyScore: opts.anomalyScore,
    trafficLogId: opts.trafficLogId,
    mitreTechniques: opts.mitreTechniques,
  });
}
