import * as db from "./db";
import { systemConfig } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { logger, logICSEvent } from "./logger";
import axios from "axios";
import { nanoid } from "nanoid";

/**
 * SentinelGuard AI Security Analysis Service
 *
 * Priority chain:
 *   1. Ollama (local) — default, air-gapped, zero-latency. Recommended for production OT.
 *   2. OpenClaw (external) — cloud-based, lab/demo only. NOT recommended for production.
 *   3. Simulation — hardcoded ICS-specific results when no AI backend is available.
 *
 * In production (NODE_ENV=production), enabling OpenClaw triggers a security warning
 * because it sends OT telemetry to an external endpoint, violating air-gap requirements.
 */

export interface SecurityAnalysisResult {
  riskScore: number; // 0-100
  threatLevel: "Low" | "Medium" | "High" | "Critical";
  summary: string;
  recommendations: string[];
  detectedPatterns: string[];
  timestamp: Date;
  engine?: "ollama" | "external" | "simulated";
}

export interface OpenClawAuditEntry {
  id: string;
  type: "analyzeLogs" | "correlateThreats" | "orchestrate";
  engine: "ollama" | "external" | "simulated";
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

// ─── Ollama Local AI ──────────────────────────────────────────────────────────
function getOllamaBaseUrl(): string {
  return (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/+$/, "");
}

function getOllamaModel(): string {
  return process.env.OLLAMA_MODEL ?? "phi4";
}

function isOllamaEnabled(): boolean {
  const raw = (process.env.OLLAMA_ENABLED ?? "true").trim().toLowerCase();
  return raw === "1" || raw === "true";
}

async function callOllama(prompt: string): Promise<string> {
  const url = `${getOllamaBaseUrl()}/api/generate`;
  const resp = await axios.post(url, {
    model: getOllamaModel(),
    prompt,
    stream: false,
    options: { temperature: 0.3, num_predict: 512 },
  }, { timeout: 30000 });
  return typeof resp.data?.response === "string" ? resp.data.response : JSON.stringify(resp.data);
}

function buildIcsAnalysisPrompt(logs: any[]): string {
  const sample = logs.slice(0, 10).map((l: any) => {
    const parts = [
      l.protocol && `protocol=${l.protocol}`,
      l.sourceIp && `src=${l.sourceIp}`,
      l.destinationIp && `dst=${l.destinationIp}`,
      l.functionCode && `fc=${l.functionCode}`,
      l.anomalyScore != null && `score=${l.anomalyScore}`,
      l.isAnomaly && "ANOMALY",
    ].filter(Boolean).join(", ");
    return `  - ${parts}`;
  }).join("\n");
  return `You are an ICS/OT cybersecurity analyst. Analyze these ${logs.length} traffic logs and provide a JSON response with: riskScore (0-100), threatLevel (Low/Medium/High/Critical), summary (1 sentence), recommendations (array of 3 strings), detectedPatterns (array of strings).\n\nSample logs:\n${sample}\n\nRespond ONLY with valid JSON.`;
}

function parseOllamaSecurityResponse(raw: string): SecurityAnalysisResult | null {
  try {
    // Extract JSON from markdown code blocks if present
    const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) ?? raw.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? (jsonMatch[1] ?? jsonMatch[0]) : raw;
    const parsed = JSON.parse(jsonStr.trim());
    if (typeof parsed.riskScore !== "number") return null;
    return {
      riskScore: Math.max(0, Math.min(100, parsed.riskScore)),
      threatLevel: normalizeThreatLevel(parsed.threatLevel),
      summary: String(parsed.summary ?? "Ollama analysis completed."),
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.map(String) : [],
      detectedPatterns: Array.isArray(parsed.detectedPatterns) ? parsed.detectedPatterns.map(String) : [],
      timestamp: new Date(),
      engine: "ollama" as const,
    };
  } catch {
    return null;
  }
}

// ─── OpenClaw External AI (lab/demo only) ─────────────────────────────────────
async function isOpenClawEnabled() {
  const configValue = await db.getConfigValue("openclaw_enabled");
  const raw = (configValue ?? process.env.OPENCLAW_ENABLED)?.trim();
  const enabled = raw === "1" || raw === "true" || raw === "TRUE";
  if (enabled && process.env.NODE_ENV === "production") {
    logger.warn(
      "[AI Service] ⚠️  OpenClaw is ENABLED in production. This sends OT telemetry to an external cloud endpoint, " +
      "violating air-gap and IEC 62443 network segmentation requirements. Use Ollama (local) instead for production OT environments."
    );
  }
  return enabled;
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
  let engine: "ollama" | "external" | "simulated" = "simulated";

  // ── Priority 1: Ollama (local, air-gapped) ─────────────────────────────────
  if (isOllamaEnabled()) {
    try {
      const prompt = buildIcsAnalysisPrompt(logs);
      const rawResponse = await callOllama(prompt);
      const parsed = parseOllamaSecurityResponse(rawResponse);
      if (parsed) {
        engine = "ollama";
        await appendAuditEntry({
          id: nanoid(),
          type: "analyzeLogs",
          engine,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startedAt,
          input: { logsCount: Array.isArray(logs) ? logs.length : 0 },
          output: { riskScore: parsed.riskScore, threatLevel: parsed.threatLevel, summary: parsed.summary },
        });
        logger.info(`[AI Service] Ollama (${getOllamaModel()}) analysis completed in ${Date.now() - startedAt}ms`);
        return parsed;
      }
      logger.warn("[AI Service] Ollama returned unparseable response; trying next engine");
    } catch (err) {
      logger.warn("[AI Service] Ollama unreachable; trying next engine", { message: String(err) });
    }
  }

  // ── Priority 2: OpenClaw (external, lab/demo only) ─────────────────────────
  const openClawEnabled = await isOpenClawEnabled();
  if (openClawEnabled) {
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
      logger.warn("[AI Service] OpenClaw external analyzeLogs failed; falling back to simulation", { message: String(err) });
    }
  }

  // ── Priority 3: Simulation fallback ────────────────────────────────────────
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
 * Correlates OSINT threat intel with local system status.
 * Priority: Ollama → OpenClaw → Simulation
 */
export async function correlateThreatIntel(intel: any[], systemStatus: any): Promise<any> {
  logICSEvent("THREAT_CORRELATION", "Correlating external threat intelligence with internal system status...");
  const startedAt = Date.now();
  let engine: "ollama" | "external" | "simulated" = "simulated";

  // Priority 1: Ollama local
  if (isOllamaEnabled()) {
    try {
      const prompt = `You are an ICS/OT security analyst. Given ${intel.length} threat intelligence items and current system status, determine: is our OT environment targeted? Respond with JSON: {isTargeted: boolean, matchingAssets: string[], matchedCves: string[], recommendation: string}.\n\nThreat Intel: ${JSON.stringify(intel.slice(0, 5))}\nSystem Status: ${JSON.stringify(systemStatus)}\n\nRespond ONLY with valid JSON.`;
      const raw = await callOllama(prompt);
      const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) ?? raw.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] ?? jsonMatch[0]) : raw;
      const parsed = JSON.parse(jsonStr.trim());
      engine = "ollama";
      await appendAuditEntry({
        id: nanoid(), type: "correlateThreats", engine,
        timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
        input: { intelCount: intel.length }, output: {},
      });
      return { ...parsed, engine };
    } catch (err) {
      logger.warn("[AI Service] Ollama correlateThreats failed; trying next engine", { message: String(err) });
    }
  }

  // Priority 2: OpenClaw
  const enabled = await isOpenClawEnabled();
  if (enabled) {
    try {
      const raw = await callOpenClaw<any>("/correlateThreats", { intel, systemStatus });
      engine = "external";
      await appendAuditEntry({
        id: nanoid(), type: "correlateThreats", engine,
        timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
        input: { intelCount: Array.isArray(intel) ? intel.length : 0 }, output: {},
      });
      return { ...raw, engine };
    } catch (err) {
      logger.warn("[AI Service] OpenClaw correlateThreats failed; falling back to simulation", { message: String(err) });
    }
  }

  // Priority 3: Simulation
  const simulated = {
    isTargeted: true,
    matchingAssets: ["PLC-01", "HMI-02"],
    matchedCves: ["CVE-2024-31086"],
    recommendation: "Apply emergency patch to Siemens RUGGEDCOM devices.",
    engine,
  };

  await appendAuditEntry({
    id: nanoid(), type: "correlateThreats", engine,
    timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
    input: { intelCount: Array.isArray(intel) ? intel.length : 0 }, output: {},
  });

  return simulated;
}

export async function analyzePcapHash(pcapHash: string): Promise<SecurityAnalysisResult & { pcapHash: string }> {
  validatePcapHash(pcapHash);
  logICSEvent("PCAP_ANALYSIS", `Analyzing PCAP hash ${pcapHash} via AI engine...`);
  const startedAt = Date.now();
  let engine: "ollama" | "external" | "simulated" = "simulated";

  // Priority 1: Ollama local
  if (isOllamaEnabled()) {
    try {
      const prompt = `You are an ICS/OT cybersecurity analyst. Analyze PCAP hash "${pcapHash}" for industrial protocol anomalies. Provide JSON: {riskScore: 0-100, threatLevel: "Low"/"Medium"/"High"/"Critical", summary: string, recommendations: string[], detectedPatterns: string[]}. Respond ONLY with valid JSON.`;
      const rawResponse = await callOllama(prompt);
      const parsed = parseOllamaSecurityResponse(rawResponse);
      if (parsed) {
        engine = "ollama";
        const result = { ...parsed, engine, pcapHash };
        await appendAuditEntry({
          id: nanoid(), type: "orchestrate", engine,
          timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
          input: {}, output: { riskScore: result.riskScore, threatLevel: result.threatLevel, summary: result.summary },
        });
        return result;
      }
    } catch (err) {
      logger.warn("[AI Service] Ollama analyzePcap failed; trying next engine", { message: String(err) });
    }
  }

  // Priority 2: OpenClaw
  const enabled = await isOpenClawEnabled();
  if (enabled) {
    try {
      const raw = await callOpenClaw<any>("/analyzePcap", { pcapHash });
      const normalized = normalizeSecurityAnalysis(raw);
      engine = "external";
      const result = { ...normalized, engine, pcapHash };
      await appendAuditEntry({
        id: nanoid(), type: "orchestrate", engine,
        timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
        input: {}, output: { riskScore: result.riskScore, threatLevel: result.threatLevel, summary: result.summary },
      });
      return result;
    } catch (err) {
      logger.warn("[AI Service] OpenClaw analyzePcap failed; falling back to simulation", { message: String(err) });
    }
  }

  // Priority 3: Simulation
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
    id: nanoid(), type: "orchestrate", engine,
    timestamp: new Date().toISOString(), durationMs: Date.now() - startedAt,
    input: {}, output: { riskScore: simulated.riskScore, threatLevel: simulated.threatLevel, summary: simulated.summary },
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
