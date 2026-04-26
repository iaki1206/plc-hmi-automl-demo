import * as db from "./db";
import { systemConfig } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { logger, logICSEvent } from "./logger";
import axios from "axios";
import { nanoid } from "nanoid";

/**
 * OpenClaw AI Security Integration Service
 * 
 * Provides AI-driven security analysis for ICS systems using the OpenClaw framework.
 * Focuses on anomaly detection, threat pattern recognition, and automated response suggestions.
 */

// Placeholder for OpenClaw client
// Since we just installed it, we'll initialize it here if needed
// const openclaw = require('openclaw');

export interface SecurityAnalysisResult {
  riskScore: number; // 0-100
  threatLevel: "Low" | "Medium" | "High" | "Critical";
  summary: string;
  recommendations: string[];
  detectedPatterns: string[];
  timestamp: Date;
  engine?: "external" | "simulated";
}

export interface OpenClawAuditEntry {
  id: string;
  type: "analyzeLogs" | "correlateThreats" | "orchestrate";
  engine: "external" | "simulated";
  timestamp: string;
  durationMs: number;
  input: {
    logsCount?: number;
    intelCount?: number;
  };
  output: {
    riskScore?: number;
    threatLevel?: "Low" | "Medium" | "High" | "Critical";
    summary?: string;
  };
}

const OPENCLAW_AUDIT_KEY = "openclaw_audit_log";

async function isOpenClawEnabled() {
  const configValue = await db.getConfigValue("openclaw_enabled");
  const raw = (configValue ?? process.env.OPENCLAW_ENABLED)?.trim();
  return raw === "1" || raw === "true" || raw === "TRUE";
}

async function getOpenClawBaseUrl() {
  const configValue = await db.getConfigValue("openclaw_base_url");
  const raw = (configValue ?? process.env.OPENCLAW_BASE_URL)?.trim();
  if (!raw) return "";
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

async function getOpenClawTimeoutMs() {
  const configValue = await db.getConfigValue("openclaw_timeout_ms");
  const raw = (configValue ?? process.env.OPENCLAW_TIMEOUT_MS)?.trim();
  const n = raw ? Number(raw) : 8000;
  return Number.isFinite(n) && n > 0 ? n : 8000;
}

async function appendAuditEntry(entry: OpenClawAuditEntry) {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;

  const existing = await drizzleDb
    .select()
    .from(systemConfig)
    .where(eq(systemConfig.configKey, OPENCLAW_AUDIT_KEY))
    .limit(1);

  const parsed = (() => {
    const current = existing.length ? existing[0] : null;
    if (!current) return [] as OpenClawAuditEntry[];
    try {
      const arr = JSON.parse(current.configValue) as OpenClawAuditEntry[];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  })();

  const next = [entry, ...parsed].slice(0, 100);
  const payload = JSON.stringify(next);

  if (!existing.length) {
    await drizzleDb.insert(systemConfig).values({
      configKey: OPENCLAW_AUDIT_KEY,
      configValue: payload,
      updatedAt: new Date(),
    });
    return;
  }

  await drizzleDb
    .update(systemConfig)
    .set({ configValue: payload, updatedAt: new Date() })
    .where(eq(systemConfig.configKey, OPENCLAW_AUDIT_KEY));
}

export async function getOpenClawAuditLog(limit: number = 50): Promise<OpenClawAuditEntry[]> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return [];
  const existing = await drizzleDb
    .select()
    .from(systemConfig)
    .where(eq(systemConfig.configKey, OPENCLAW_AUDIT_KEY))
    .limit(1);
  if (!existing.length) return [];
  try {
    const arr = JSON.parse(existing[0]!.configValue) as OpenClawAuditEntry[];
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, Math.max(0, Math.min(100, limit)));
  } catch {
    return [];
  }
}

function normalizeThreatLevel(value: unknown): SecurityAnalysisResult["threatLevel"] {
  if (value === "Low" || value === "Medium" || value === "High" || value === "Critical") return value;
  return "Medium";
}

function normalizeSecurityAnalysis(value: any): SecurityAnalysisResult {
  const riskScore = Number(value?.riskScore);
  if (!Number.isFinite(riskScore)) throw new Error("OpenClaw response missing riskScore");
  const threatLevel = normalizeThreatLevel(value?.threatLevel);
  const summary = typeof value?.summary === "string" ? value.summary : "OpenClaw analysis completed.";
  const recommendations = Array.isArray(value?.recommendations) ? value.recommendations.map(String) : [];
  const detectedPatterns = Array.isArray(value?.detectedPatterns) ? value.detectedPatterns.map(String) : [];
  const timestamp = value?.timestamp ? new Date(value.timestamp) : new Date();
  return { riskScore, threatLevel, summary, recommendations, detectedPatterns, timestamp };
}

function validateOpenClawPath(pathname: string) {
  if (typeof pathname !== "string") throw new Error("Invalid OpenClaw path");
  if (!pathname.startsWith("/")) throw new Error("Invalid OpenClaw path");
  if (pathname.includes("..")) throw new Error("Invalid OpenClaw path");
  if (!/^\/[A-Za-z0-9/_-]{1,128}$/.test(pathname)) throw new Error("Invalid OpenClaw path");
}

function validateOpenClawBaseUrl(baseUrl: string) {
  const url = new URL(baseUrl);
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && url.protocol !== "https:") {
    throw new Error("OPENCLAW_BASE_URL must be https in production");
  }
  if (url.username || url.password) {
    throw new Error("OPENCLAW_BASE_URL must not include credentials");
  }

  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("OPENCLAW_BASE_URL must not point to localhost");
  }
  if (isIpLiteral(host) && isPrivateOrLoopbackIp(host)) {
    throw new Error("OPENCLAW_BASE_URL must not point to a private IP");
  }
}

function isIpLiteral(hostname: string) {
  return /^[0-9.]+$/.test(hostname) || hostname.includes(":");
}

function isPrivateOrLoopbackIp(ip: string) {
  const ipv4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if ([a, b].some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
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

function validatePcapHash(value: string) {
  if (typeof value !== "string") throw new Error("Invalid pcapHash");
  const trimmed = value.trim();
  if (!trimmed) throw new Error("Invalid pcapHash");
  if (trimmed.length > 128) throw new Error("Invalid pcapHash");
  if (!/^[A-Za-z0-9._:-]+$/.test(trimmed)) throw new Error("Invalid pcapHash");
}

async function callOpenClaw<T>(path: string, payload: unknown): Promise<T> {
  const baseUrl = await getOpenClawBaseUrl();
  if (!baseUrl) throw new Error("OPENCLAW_BASE_URL is not set");
  validateOpenClawBaseUrl(baseUrl);
  const pathname = path.startsWith("/") ? path : `/${path}`;
  validateOpenClawPath(pathname);
  const url = new URL(pathname, `${baseUrl}/`).toString();
  const timeout = await getOpenClawTimeoutMs();
  const apiKey = (await db.getConfigValue("openclaw_api_key"))?.trim() ?? process.env.OPENCLAW_API_KEY?.trim();

  const resp = await axios.post(url, payload, {
    timeout,
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    validateStatus: (s) => s >= 200 && s < 300,
  });

  return resp.data as T;
}

/**
 * Analyzes a batch of system logs for ICS-specific threats.
 */
export async function analyzeSystemLogs(logs: any[]): Promise<SecurityAnalysisResult> {
  logICSEvent("LOG_ANALYSIS", `Analyzing ${logs.length} system logs for ICS threats...`);
  const startedAt = Date.now();
  let engine: "external" | "simulated" = "simulated";

  const enabled = await isOpenClawEnabled();
  if (enabled) {
    try {
      const raw = await callOpenClaw<any>("/analyzeLogs", { logs });
      const normalized = normalizeSecurityAnalysis(raw);
      engine = "external";
      const result = { ...normalized, engine };
      await appendAuditEntry({
        id: nanoid(),
        type: "analyzeLogs",
        engine,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        input: { logsCount: Array.isArray(logs) ? logs.length : 0 },
        output: { riskScore: result.riskScore, threatLevel: result.threatLevel, summary: result.summary },
      });
      return result;
    } catch (err) {
      logger.warn("[OpenClaw Service] External analyzeLogs failed; falling back to simulation", { message: String(err) });
    }
  }

  const simulated: SecurityAnalysisResult = {
    riskScore: 75,
    threatLevel: "High",
    summary: "Detected unusual polling patterns on Modbus TCP port 502, consistent with ICS reconnaissance behavior.",
    recommendations: [
      "Isolate the affected HMI workstation",
      "Verify integrity of PLC logic on Station 3",
      "Enable deep packet inspection for Modbus traffic",
    ],
    detectedPatterns: [
      "Rapid register polling",
      "Unauthorized WriteMultipleRegisters request",
      "Protocol-agnostic anomaly (TRK25 mapping)",
    ],
    timestamp: new Date(),
    engine,
  };

  await appendAuditEntry({
    id: nanoid(),
    type: "analyzeLogs",
    engine,
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    input: { logsCount: Array.isArray(logs) ? logs.length : 0 },
    output: { riskScore: simulated.riskScore, threatLevel: simulated.threatLevel, summary: simulated.summary },
  });

  return simulated;
}

/**
 * Uses OpenClaw to correlate OSINT threat intel with local system status.
 */
export async function correlateThreatIntel(intel: any[], systemStatus: any): Promise<any> {
  logICSEvent("THREAT_CORRELATION", "Correlating external threat intelligence with internal system status...");
  const startedAt = Date.now();
  let engine: "external" | "simulated" = "simulated";

  const enabled = await isOpenClawEnabled();
  if (enabled) {
    try {
      const raw = await callOpenClaw<any>("/correlateThreats", { intel, systemStatus });
      engine = "external";
      await appendAuditEntry({
        id: nanoid(),
        type: "correlateThreats",
        engine,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        input: { intelCount: Array.isArray(intel) ? intel.length : 0 },
        output: {},
      });
      return { ...raw, engine };
    } catch (err) {
      logger.warn("[OpenClaw Service] External correlateThreats failed; falling back to simulation", { message: String(err) });
    }
  }

  const simulated = {
    isTargeted: true,
    matchingAssets: ["PLC-01", "HMI-02"],
    matchedCves: ["CVE-2024-31086"],
    recommendation: "Apply emergency patch to Siemens RUGGEDCOM devices.",
    engine,
  };

  await appendAuditEntry({
    id: nanoid(),
    type: "correlateThreats",
    engine,
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    input: { intelCount: Array.isArray(intel) ? intel.length : 0 },
    output: {},
  });

  return simulated;
}

export async function analyzePcapHash(pcapHash: string): Promise<SecurityAnalysisResult & { pcapHash: string }> {
  validatePcapHash(pcapHash);
  logICSEvent("PCAP_ANALYSIS", `Analyzing PCAP hash ${pcapHash} via OpenClaw...`);
  const startedAt = Date.now();
  let engine: "external" | "simulated" = "simulated";

  const enabled = await isOpenClawEnabled();
  if (enabled) {
    try {
      const raw = await callOpenClaw<any>("/analyzePcap", { pcapHash });
      const normalized = normalizeSecurityAnalysis(raw);
      engine = "external";
      const result = { ...normalized, engine, pcapHash };
      await appendAuditEntry({
        id: nanoid(),
        type: "orchestrate",
        engine,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        input: {},
        output: { riskScore: result.riskScore, threatLevel: result.threatLevel, summary: result.summary },
      });
      return result;
    } catch (err) {
      logger.warn("[OpenClaw Service] External analyzePcap failed; falling back to simulation", { message: String(err) });
    }
  }

  const simulated: SecurityAnalysisResult & { pcapHash: string } = {
    pcapHash,
    riskScore: 62,
    threatLevel: "Medium",
    summary: "PCAP hash correlated with elevated Modbus function-code volatility and anomalous timing signatures.",
    recommendations: [
      "Validate PLC ladder logic integrity against a known-good baseline",
      "Inspect Modbus write operations (0x10) and confirm authorized source hosts",
      "Increase capture depth for affected subnet to confirm persistence",
    ],
    detectedPatterns: [
      "Burst write activity (0x10)",
      "IAT variance spike",
      "Recon-like polling cadence",
    ],
    timestamp: new Date(),
    engine,
  };

  await appendAuditEntry({
    id: nanoid(),
    type: "orchestrate",
    engine,
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    input: {},
    output: { riskScore: simulated.riskScore, threatLevel: simulated.threatLevel, summary: simulated.summary },
  });

  return simulated;
}

/**
 * Initialize OpenClaw configuration if not already set.
 */
export async function ensureOpenClawConfig(): Promise<void> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;
  
  logger.info("[OpenClaw Service] Ensuring AI configuration is present...");
  const existingConfig = await drizzleDb.select().from(systemConfig).where(eq(systemConfig.configKey, "openclaw_initialized")).limit(1);
  
  if (existingConfig.length === 0) {
    logger.info("[OpenClaw Service] Initializing OpenClaw default settings...");
    await drizzleDb.insert(systemConfig).values({
      configKey: "openclaw_initialized",
      configValue: "true",
      updatedAt: new Date()
    });
  }

  const existingAudit = await drizzleDb.select().from(systemConfig).where(eq(systemConfig.configKey, OPENCLAW_AUDIT_KEY)).limit(1);
  if (existingAudit.length === 0) {
    await drizzleDb.insert(systemConfig).values({
      configKey: OPENCLAW_AUDIT_KEY,
      configValue: "[]",
      updatedAt: new Date(),
    });
  }
}
