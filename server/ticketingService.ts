/**
 * Ticketing Service — #26
 * Auto-create tickets in Jira / ServiceNow with full artefacts.
 *
 * Env:
 *   JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY
 *   SNOW_BASE_URL, SNOW_USER, SNOW_PASS, SNOW_TABLE (default: incident)
 */

import { logger } from "./logger";
import { auditLog } from "./auditTrail";

export interface TicketPayload {
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  assetIp?: string;
  assetId?: string;
  attackType?: string;
  anomalyScore?: number;
  timestamp: Date;
  incidentId?: number;
  trafficLogId?: number;
  pcapReference?: string;
  mitreTechniques?: string[];
  soarRunId?: string;
}

export interface TicketResult {
  system: "jira" | "servicenow";
  success: boolean;
  ticketId?: string;
  ticketUrl?: string;
  error?: string;
}

// ─── Jira ─────────────────────────────────────────────────────────────────────
export async function createJiraTicket(
  payload: TicketPayload
): Promise<TicketResult> {
  const system = "jira" as const;
  const baseUrl = process.env.JIRA_BASE_URL;
  const email = process.env.JIRA_USER_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  const projectKey = process.env.JIRA_PROJECT_KEY ?? "SOC";

  if (!baseUrl || !email || !token) {
    return {
      system,
      success: false,
      error: "JIRA_BASE_URL/USER_EMAIL/API_TOKEN not configured",
    };
  }

  const priorityMap = {
    critical: "Highest",
    high: "High",
    medium: "Medium",
    low: "Low",
  };
  const labelsMap = {
    critical: ["P1", "ICS-CRITICAL"],
    high: ["P2", "ICS"],
    medium: ["P3"],
    low: ["P4"],
  };

  const description = buildJiraDescription(payload);
  const body = {
    fields: {
      project: { key: projectKey },
      summary: `[SentinelGuard] ${payload.severity.toUpperCase()}: ${payload.title}`,
      description: {
        type: "doc",
        version: 1,
        content: [
          { type: "paragraph", content: [{ type: "text", text: description }] },
        ],
      },
      issuetype: { name: "Bug" },
      priority: { name: priorityMap[payload.severity] },
      labels: labelsMap[payload.severity],
      customfield_10016: payload.anomalyScore
        ? Math.round(payload.anomalyScore * 10)
        : undefined, // Story points = score
    },
  };

  try {
    const resp = await fetch(`${baseUrl}/rest/api/3/issue`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      return {
        system,
        success: false,
        error: `HTTP ${resp.status}: ${text.slice(0, 200)}`,
      };
    }

    const data = (await resp.json()) as {
      id: string;
      key: string;
      self: string;
    };
    const ticketUrl = `${baseUrl}/browse/${data.key}`;

    logger.info("[Ticketing] Jira ticket created", {
      ticketId: data.key,
      url: ticketUrl,
    });
    await auditLog({
      eventType: "incident.create",
      severity: "medium",
      action: `Jira ticket created: ${data.key} for ${payload.title}`,
      resource: "incidents",
      resourceId: payload.incidentId,
      outcome: "success",
      details: { ticketId: data.key, url: ticketUrl, system: "jira" },
    });

    return { system, success: true, ticketId: data.key, ticketUrl };
  } catch (err: any) {
    return { system, success: false, error: err?.message };
  }
}

// ─── ServiceNow ───────────────────────────────────────────────────────────────
export async function createServiceNowTicket(
  payload: TicketPayload
): Promise<TicketResult> {
  const system = "servicenow" as const;
  const baseUrl = process.env.SNOW_BASE_URL;
  const user = process.env.SNOW_USER;
  const pass = process.env.SNOW_PASS;
  const table = process.env.SNOW_TABLE ?? "incident";

  if (!baseUrl || !user || !pass) {
    return {
      system,
      success: false,
      error: "SNOW_BASE_URL/USER/PASS not configured",
    };
  }

  const urgencyMap = { critical: "1", high: "2", medium: "3", low: "4" };
  const impactMap = { critical: "1", high: "2", medium: "3", low: "4" };

  const body = {
    short_description: `[SentinelGuard] ${payload.title}`,
    description: buildSnowDescription(payload),
    category: "Security",
    subcategory: "ICS/OT Security",
    urgency: urgencyMap[payload.severity],
    impact: impactMap[payload.severity],
    caller_id: "sentinelguard",
    assignment_group: process.env.SNOW_ASSIGNMENT_GROUP ?? "SOC",
    cmdb_ci: payload.assetId ?? payload.assetIp ?? "",
    work_notes: `Auto-created by SentinelGuard SOAR. Anomaly score: ${payload.anomalyScore ? (payload.anomalyScore * 100).toFixed(1) + "%" : "N/A"}. MITRE: ${payload.mitreTechniques?.join(", ") ?? "N/A"}`,
  };

  try {
    const resp = await fetch(`${baseUrl}/api/now/table/${table}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      return {
        system,
        success: false,
        error: `HTTP ${resp.status}: ${text.slice(0, 200)}`,
      };
    }

    const data = (await resp.json()) as {
      result: { sys_id: string; number: string };
    };
    const ticketId = data.result.number;
    const ticketUrl = `${baseUrl}/nav_to.do?uri=${table}.do?sys_id=${data.result.sys_id}`;

    logger.info("[Ticketing] ServiceNow ticket created", {
      ticketId,
      url: ticketUrl,
    });
    await auditLog({
      eventType: "incident.create",
      severity: "medium",
      action: `ServiceNow ticket created: ${ticketId} for ${payload.title}`,
      resource: "incidents",
      resourceId: payload.incidentId,
      outcome: "success",
      details: { ticketId, url: ticketUrl, system: "servicenow" },
    });

    return { system, success: true, ticketId, ticketUrl };
  } catch (err: any) {
    return { system, success: false, error: err?.message };
  }
}

// ─── Auto-dispatch to all configured systems ──────────────────────────────────
export async function autoCreateTickets(
  payload: TicketPayload
): Promise<TicketResult[]> {
  const results: TicketResult[] = [];
  if (process.env.JIRA_BASE_URL) results.push(await createJiraTicket(payload));
  if (process.env.SNOW_BASE_URL)
    results.push(await createServiceNowTicket(payload));
  if (results.length === 0) {
    logger.debug(
      "[Ticketing] No ticketing systems configured (JIRA_BASE_URL / SNOW_BASE_URL)"
    );
  }
  return results;
}

// ─── Description builders ──────────────────────────────────────────────────────
function buildJiraDescription(p: TicketPayload): string {
  return [
    `*SentinelGuard Automated Incident Report*`,
    ``,
    `*Severity:* ${p.severity.toUpperCase()}`,
    `*Asset:* ${p.assetIp ?? p.assetId ?? "Unknown"}`,
    `*Attack Type:* ${p.attackType ?? "Anomaly"}`,
    `*Anomaly Score:* ${p.anomalyScore ? (p.anomalyScore * 100).toFixed(1) + "%" : "N/A"}`,
    `*Timestamp:* ${p.timestamp.toISOString()}`,
    `*MITRE ATT&CK:* ${p.mitreTechniques?.join(", ") ?? "N/A"}`,
    p.soarRunId ? `*SOAR Run:* ${p.soarRunId}` : "",
    ``,
    `*Description:*`,
    p.description,
    ``,
    `*Actions Required:*`,
    `1. Review traffic logs in SentinelGuard`,
    `2. Verify SOAR containment actions`,
    `3. Confirm or dismiss as false positive`,
    `4. Update this ticket with investigation findings`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildSnowDescription(p: TicketPayload): string {
  return [
    "SentinelGuard Automated Incident Report",
    "",
    `Severity: ${p.severity.toUpperCase()}`,
    `Asset: ${p.assetIp ?? p.assetId ?? "Unknown"}`,
    `Attack Type: ${p.attackType ?? "Anomaly"}`,
    `Anomaly Score: ${p.anomalyScore ? (p.anomalyScore * 100).toFixed(1) + "%" : "N/A"}`,
    `Timestamp: ${p.timestamp.toISOString()}`,
    `MITRE ATT&CK: ${p.mitreTechniques?.join(", ") ?? "N/A"}`,
    p.soarRunId ? `SOAR Run ID: ${p.soarRunId}` : "",
    "",
    "Description:",
    p.description,
  ]
    .filter(Boolean)
    .join("\n");
}
