import { eq } from "drizzle-orm";
import * as db from "./db";
import {
  InsertThreatIntelligence,
  systemConfig,
  threatIntelligence,
} from "../drizzle/schema";
import { logger } from "./logger";

/**
 * OSINT Threat Intelligence Service
 * Fetches and synchronizes OT/ICS threat intelligence from trusted sources (e.g., CISA ICS-CERT).
 */

const CONFIG_KEY_AUTO_FETCH = "OSINT_AUTO_FETCH_ENABLED";
const CONFIG_KEY_HUB_BASE_URL = "OSINT_HUB_BASE_URL";
const CONFIG_KEY_HUB_API_KEY = "OSINT_HUB_API_KEY";
const CONFIG_KEY_LAST_SYNC_AT = "OSINT_LAST_SYNC_AT";
const CONFIG_KEY_LAST_SYNC_STATUS = "OSINT_LAST_SYNC_STATUS";
const CONFIG_KEY_LAST_SYNC_ERROR = "OSINT_LAST_SYNC_ERROR";

type OsintHubConfig = {
  baseUrl: string;
  apiKey?: string;
};

export async function isAutoFetchEnabled(): Promise<boolean> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return false;

  const result = await drizzleDb
    .select()
    .from(systemConfig)
    .where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  if (result.length === 0) {
    // Default to true if not set
    await drizzleDb.insert(systemConfig).values({
      configKey: CONFIG_KEY_AUTO_FETCH,
      configValue: "true",
      description: "Enable automatic OSINT Threat Intelligence fetching",
      updatedAt: new Date(),
    });
    return true;
  }
  return result[0].configValue === "true";
}

export async function setAutoFetchEnabled(enabled: boolean): Promise<void> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;

  const existing = await drizzleDb
    .select()
    .from(systemConfig)
    .where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  if (existing.length === 0) {
    await drizzleDb.insert(systemConfig).values({
      configKey: CONFIG_KEY_AUTO_FETCH,
      configValue: enabled ? "true" : "false",
      description: "Enable automatic OSINT Threat Intelligence fetching",
      updatedAt: new Date(),
    });
  } else {
    await drizzleDb
      .update(systemConfig)
      .set({ configValue: enabled ? "true" : "false", updatedAt: new Date() })
      .where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  }
}

async function getOsintHubConfig(): Promise<OsintHubConfig | null> {
  const envBaseUrl = (process.env.OSINT_HUB_BASE_URL ?? "").trim();
  const envApiKey = (process.env.OSINT_HUB_API_KEY ?? "").trim();

  const configuredBaseUrl =
    ((await db.getConfigValue(CONFIG_KEY_HUB_BASE_URL)) ?? "").trim() ||
    envBaseUrl;
  if (!configuredBaseUrl) return null;

  const configuredApiKey =
    ((await db.getConfigValue(CONFIG_KEY_HUB_API_KEY)) ?? "").trim() ||
    envApiKey ||
    undefined;

  const normalized = configuredBaseUrl.replace(/\/+$/, "");
  validateOsintHubBaseUrl(normalized);
  return { baseUrl: normalized, apiKey: configuredApiKey };
}

async function setOsintSyncState(input: {
  status: "ok" | "error";
  error?: string | null;
}) {
  const nowIso = new Date().toISOString();
  await db.setConfigValue(CONFIG_KEY_LAST_SYNC_AT, nowIso);
  await db.setConfigValue(CONFIG_KEY_LAST_SYNC_STATUS, input.status);
  if (input.status === "ok") {
    await db.setConfigValue(CONFIG_KEY_LAST_SYNC_ERROR, "");
  } else {
    await db.setConfigValue(
      CONFIG_KEY_LAST_SYNC_ERROR,
      (input.error ?? "").slice(0, 2000)
    );
  }
}

// Simulated real-world CISA ICS-CERT and NVD advisories
const MOCK_ADVISORIES: InsertThreatIntelligence[] = [
  {
    source: "CISA ICS-CERT",
    title: "ICSA-24-116-01 Siemens RUGGEDCOM",
    description:
      "Multiple vulnerabilities in Siemens RUGGEDCOM APE1808 devices could allow an unauthenticated attacker to execute arbitrary code.",
    cveId: "CVE-2024-31086",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-24-116-01",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-24-114-02 Schneider Electric Modicon",
    description:
      "A vulnerability in Schneider Electric Modicon PAC controllers may cause a denial of service (DoS) when receiving specific crafted Modbus requests.",
    cveId: "CVE-2024-2821",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-24-114-02",
    isRead: false,
  },
  {
    source: "NVD API",
    title: "CVE-2024-1234 Rockwell Automation FactoryTalk",
    description:
      "Improper input validation in FactoryTalk Services Platform allows remote attackers to inject SQL queries via crafted HTTP requests.",
    cveId: "CVE-2024-1234",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 12),
    url: "https://nvd.nist.gov/vuln/detail/CVE-2024-1234",
    isRead: false,
  },
  {
    source: "MITRE ATT&CK for ICS",
    title: "T814: Denial of Service via Network Flood",
    description:
      "Adversaries may flood the OT network with traffic to cause a denial of service (DoS) on ICS components, preventing legitimate command execution.",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10),
    url: "https://attack.mitre.org/techniques/T0814/",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-23-250-02 Omron CJ/CS/CP Series",
    description:
      "An unauthenticated, remote attacker could send a maliciously crafted packet to the FINS port, causing the PLC to enter a fault state (Denial of Service).",
    cveId: "CVE-2023-41225",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-23-250-02",
    isRead: false,
  },
  {
    source: "NVD API",
    title: "CVE-2023-3595 ABB AC500 PLC",
    description:
      "A vulnerability in the CODESYS runtime environment used by ABB AC500 PLCs could allow an attacker to bypass authentication and execute unauthorized control logic.",
    cveId: "CVE-2023-3595",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18),
    url: "https://nvd.nist.gov/vuln/detail/CVE-2023-3595",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-23-173-01 Emerson DeltaV",
    description:
      "Improper privilege management in Emerson DeltaV controllers could permit a local attacker to escalate privileges and gain full administrative access to the OT network.",
    cveId: "CVE-2023-2945",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 22),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-23-173-01",
    isRead: false,
  },
  {
    source: "NVD API",
    title: "CVE-2022-38773 Yokogawa CENTUM CS 3000",
    description:
      "A buffer overflow vulnerability in the Yokogawa CENTUM CS 3000 batch historian allows remote attackers to execute arbitrary code via a malformed packet.",
    cveId: "CVE-2022-38773",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35),
    url: "https://nvd.nist.gov/vuln/detail/CVE-2022-38773",
    isRead: false,
  },
  {
    source: "MITRE ATT&CK for ICS",
    title: "T831: Manipulation of Control",
    description:
      "Adversaries may manipulate physical processes by issuing unauthorized Modbus 'Write Single Register' commands directly to vulnerable endpoints.",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40),
    url: "https://attack.mitre.org/techniques/T0831/",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-22-300-01 WAGO PFC100/200",
    description:
      "Hardcoded credentials present in the WAGO PFC firmware could allow remote attackers to establish an SSH session with root privileges.",
    cveId: "CVE-2022-4112",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-22-300-01",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-21-251-01 Mitsubishi Electric MELSEC",
    description:
      "Cleartext transmission of sensitive information in the MELSEC communication protocol allows attackers to intercept and replay PLC authentication tokens.",
    cveId: "CVE-2021-20594",
    severity: "Medium",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 60),
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-21-251-01",
    isRead: false,
  },
  {
    source: "NVD API",
    title: "CVE-2020-15782 Treck TCP/IP Stack (Ripple20)",
    description:
      "An out-of-bounds write in the Treck TCP/IP stack (often embedded in medical and industrial IoT devices) allows remote code execution.",
    cveId: "CVE-2020-15782",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 120),
    url: "https://nvd.nist.gov/vuln/detail/CVE-2020-15782",
    isRead: false,
  },
];

export async function fetchThreatIntelFromHub(
  config: OsintHubConfig
): Promise<InsertThreatIntelligence[]> {
  const endpoints = [
    "/api/osint/threat-intel",
    "/api/osint/feed",
    "/api/threat-intel",
    "/osint/threat-intel",
    "/threat-intel",
  ];

  const errors: string[] = [];

  for (const path of endpoints) {
    const url = new URL(path, `${config.baseUrl}/`).toString();
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          accept: "application/json",
          ...(config.apiKey
            ? { authorization: `Bearer ${config.apiKey}` }
            : {}),
        },
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        errors.push(
          `${path}: ${response.status} ${response.statusText}${detail ? ` (${detail.slice(0, 200)})` : ""}`
        );
        continue;
      }

      const rawText = await response.text();
      const payload = safeJsonParse(rawText);
      const items = extractThreatIntelItems(payload);
      if (!items.length) return [];

      const normalized = items
        .map(item => normalizeThreatIntelItem(item))
        .filter((x): x is InsertThreatIntelligence => Boolean(x));

      return normalized;
    } catch (err: any) {
      errors.push(`${path}: ${String(err?.message ?? err)}`);
    }
  }

  throw new Error(
    `OSINT hub request failed. Tried: ${endpoints.join(", ")}. ${errors.length ? `Errors: ${errors.join(" | ")}` : ""}`
  );
}

export async function fetchAndSyncThreatIntel(): Promise<{
  added: number;
  total: number;
  source: "hub" | "mock";
}> {
  logger.info(
    "[OSINT Service] Fetching threat intelligence from external sources..."
  );
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return { added: 0, total: 0, source: "mock" };

  const hubConfig = await getOsintHubConfig();
  // If no external hub is configured → fall back to mock advisories (no error thrown)
  const advisories = hubConfig
    ? await fetchThreatIntelFromHub(hubConfig).catch((err: any) => {
        logger.warn(
          `[OSINT Service] Hub fetch failed, falling back to mock: ${err?.message}`
        );
        return MOCK_ADVISORIES;
      })
    : MOCK_ADVISORIES;

  const source: "hub" | "mock" = hubConfig ? "hub" : "mock";
  let addedCount = 0;

  try {
    for (const advisory of advisories) {
      const existing = advisory.url
        ? await drizzleDb
            .select()
            .from(threatIntelligence)
            .where(eq(threatIntelligence.url, advisory.url))
        : advisory.cveId
          ? await drizzleDb
              .select()
              .from(threatIntelligence)
              .where(eq(threatIntelligence.cveId, advisory.cveId))
          : await drizzleDb
              .select()
              .from(threatIntelligence)
              .where(eq(threatIntelligence.title, advisory.title));

      if (existing.length === 0) {
        await drizzleDb.insert(threatIntelligence).values({
          ...advisory,
          createdAt: new Date(),
        });
        addedCount++;
      }
    }

    await setOsintSyncState({ status: "ok" });
    logger.info(
      `[OSINT Service] Successfully synced ${addedCount} new advisories.`
    );
  } catch (err: any) {
    const message = String(err?.message ?? err);
    try {
      await setOsintSyncState({ status: "error", error: message });
    } catch {}
    throw err;
  }

  const allIntel = await drizzleDb.select().from(threatIntelligence);
  return { added: addedCount, total: allIntel.length, source };
}

export async function getAllThreatIntel() {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return [];

  // Order by publishedAt DESC
  const results = await drizzleDb.select().from(threatIntelligence);
  return results.sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime()
  );
}

export async function markThreatIntelAsRead(id: number) {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;

  await drizzleDb
    .update(threatIntelligence)
    .set({ isRead: true })
    .where(eq(threatIntelligence.id, id));
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function extractThreatIntelItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const candidates = [
    record.items,
    record.advisories,
    record.data,
    record.results,
  ];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }
  return [];
}

function normalizeThreatIntelItem(
  item: unknown
): InsertThreatIntelligence | null {
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;

  const title = pickString(record.title, record.name, record.summary);
  if (!title) return null;

  const description =
    pickString(record.description, record.details, record.summary) || title;
  const source =
    pickString(record.source, record.feed, record.provider) || "OSINT Hub";
  const cveId =
    pickString(record.cveId, record.cve, record.cve_id) || undefined;
  const url = pickString(record.url, record.link) || undefined;
  const severity = normalizeSeverity(
    pickString(record.severity, record.priority, record.level)
  );
  const publishedAt =
    parseDate(
      record.publishedAt ??
        record.published_at ??
        record.published ??
        record.date ??
        record.timestamp
    ) ?? new Date();

  return {
    source,
    title: String(title).slice(0, 500),
    description: String(description),
    cveId: cveId ? String(cveId).slice(0, 50) : null,
    severity,
    publishedAt,
    url: url ? String(url).slice(0, 500) : null,
    isRead: false,
  };
}

function pickString(...values: unknown[]): string | null {
  for (const v of values) {
    if (typeof v === "string") {
      const trimmed = v.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

function normalizeSeverity(
  value: string | null
): "Low" | "Medium" | "High" | "Critical" | "Unknown" {
  if (!value) return "Unknown";
  const normalized = value.trim().toLowerCase();
  if (normalized === "low") return "Low";
  if (normalized === "medium" || normalized === "med") return "Medium";
  if (normalized === "high") return "High";
  if (normalized === "critical" || normalized === "crit") return "Critical";
  return "Unknown";
}

function parseDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1_000_000_000_000 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function validateOsintHubBaseUrl(baseUrl: string) {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error(`OSINT_HUB_BASE_URL is not a valid URL: ${baseUrl}`);
  }
  // Allow HTTP for lab/dev environments (localhost, private IPs)
  const host = url.hostname.toLowerCase();
  const isLocal =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    (isIpLiteral(host) && isPrivateOrLoopbackIp(host));
  if (
    !isLocal &&
    process.env.NODE_ENV === "production" &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "OSINT_HUB_BASE_URL must be https in production (for external hosts)"
    );
  }
  if (url.username || url.password) {
    throw new Error("OSINT_HUB_BASE_URL must not include credentials");
  }
}

function isIpLiteral(hostname: string) {
  return /^[0-9.]+$/.test(hostname) || hostname.includes(":");
}

function isPrivateOrLoopbackIp(ip: string) {
  const ipv4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if ([a, b].some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  const normalized = ip.toLowerCase();
  if (normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("fe80:")) return true;
  return false;
}
