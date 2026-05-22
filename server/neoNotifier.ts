/**
 * neoNotifier.ts
 * Sends critical notifications to Neo via Telegram Bot API.
 * Neo receives alerts and processes them with Ollama.
 *
 * Config (env vars or Settings from UI):
 *   NEO_TELEGRAM_BOT_TOKEN  — Telegram bot token
 *   NEO_TELEGRAM_CHAT_ID    — chat_id where Neo listens
 *
 * Also exports: visitorTrackingMiddleware — attach to Express for real-time
 * visitor alerts with GeoIP + Ollama AI explanation of each request.
 */

import { logger } from "./logger";
import * as db from "./db";
import type { Request, Response, NextFunction } from "express";


const BOT_TOKEN  = process.env.NEO_TELEGRAM_BOT_TOKEN  ?? "";
const CHAT_ID    = process.env.NEO_TELEGRAM_CHAT_ID    ?? "";
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

// Deduplication: do not send the same title more than once every 30 minutes
const recentlySent = new Map<string, number>();
const DEDUP_MS = 30 * 60 * 1000;

function isRecent(key: string): boolean {
  const last = recentlySent.get(key);
  return !!last && Date.now() - last < DEDUP_MS;
}

function markSent(key: string) {
  recentlySent.set(key, Date.now());
  // Cleanup old entries
  if (recentlySent.size > 200) {
    const cutoff = Date.now() - DEDUP_MS * 2;
    for (const [k, v] of recentlySent.entries()) {
      if (v < cutoff) recentlySent.delete(k);
    }
  }
}

/**
 * Sends a plain text message to Neo on Telegram.
 */
export async function sendToNeo(text: string): Promise<boolean> {
  if (!BOT_TOKEN || !CHAT_ID) {
    logger.debug("[NeoNotifier] Telegram not configured (set NEO_TELEGRAM_BOT_TOKEN + NEO_TELEGRAM_CHAT_ID)");
    return false;
  }

  try {
    const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: "HTML",
      }),
    });
    const data = await res.json() as any;
    if (!data.ok) {
      logger.warn("[NeoNotifier] Telegram API error", { description: data.description });
      return false;
    }
    return true;
  } catch (e: any) {
    logger.warn("[NeoNotifier] sendToNeo failed", { message: e?.message });
    return false;
  }
}

/**
 * Notifies Neo about a critical/high incident.
 * With deduplication — does not spam the same incident.
 */
export async function notifyNeoAboutIncident(incident: {
  id?: number;
  title: string;
  severity: string;
  sourceIp?: string | null;
  targetIp?: string | null;
  type?: string;
}): Promise<void> {
  const { title, severity, sourceIp, targetIp, type } = incident;

  // Filter only Critical and High severity
  if (!["Critical", "High"].includes(severity)) return;

  const deduKey = `${title}|${sourceIp}|${targetIp}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const emoji = severity === "Critical" ? "🚨" : "⚠️";
  const srcStr = sourceIp ? `\nSrc: <code>${sourceIp}</code>` : "";
  const dstStr = targetIp ? `\nDst: <code>${targetIp}</code>` : "";
  const typeStr = type ? `\nType: ${type}` : "";

  const msg = `${emoji} <b>NeoFlame Alert — ${severity}</b>\n\n` +
              `<b>${title}</b>${srcStr}${dstStr}${typeStr}\n\n` +
              `<i>${new Date().toLocaleTimeString("en-GB")}</i>`;

  await sendToNeo(msg);
  logger.info(`[NeoNotifier] Sent ${severity} incident to Neo: ${title}`);
}

/**
 * Notifies Neo about a newly discovered device in the network.
 */
export async function notifyNeoNewDevice(ip: string, mac: string, probeId: string): Promise<void> {
  const deduKey = `new_device|${ip}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const msg = `🔍 <b>New OT Device Detected</b>\n\n` +
              `IP: <code>${ip}</code>\nMAC: <code>${mac}</code>\n` +
              `Probe: ${probeId}\n\n` +
              `<i>Auto-added to Asset Inventory for review.</i>`;

  await sendToNeo(msg);
  logger.info(`[NeoNotifier] Sent new device alert to Neo: ${ip}`);
}

/**
 * Notifies Neo about an OT network topology change (discovery scan diff).
 */
export async function notifyNeoScanDiff(added: string[], removed: string[]): Promise<void> {
  if (added.length === 0 && removed.length === 0) return;

  const deduKey = `scan_diff|${added.join(",")}|${removed.join(",")}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const addedStr  = added.length  ? `\n➕ New: ${added.join(", ")}`   : "";
  const removedStr = removed.length ? `\n➖ Gone: ${removed.join(", ")}` : "";

  const msg = `📡 <b>OT Network Diff</b>${addedStr}${removedStr}\n\n` +
              `<i>Investigate unauthorized topology changes.</i>`;

  await sendToNeo(msg);
}

/**
 * Periodic scan of new incidents and push to Neo.
 * Called from scheduledJobs.ts every 5 minutes.
 */
export async function pushNewIncidentsToNeo(): Promise<void> {
  try {
    const incidents = await db.getAllIncidents();
    const recentCritical = incidents.filter((i: any) =>
      ["Critical", "High"].includes(i.severity) &&
      i.status === "Open" &&
      i.detectedAt && (Date.now() - new Date(i.detectedAt).getTime()) < 6 * 60 * 1000 // last 6 min
    );

    for (const inc of recentCritical) {
      await notifyNeoAboutIncident(inc);
    }
  } catch (e: any) {
    logger.debug("[NeoNotifier] pushNewIncidentsToNeo error", { message: e?.message });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Visitor Tracking Middleware ───────────────────────────────────────────────
// Detectează vizitatori reali pe NeoFlame și trimite alertă Telegram cu:
//  - IP + GeoIP (țară, oraș, ISP)
//  - Ce pagină/endpoint a accesat + metoda HTTP
//  - Explicație AI (Ollama) a cererii
//  - User-Agent (browser/bot detection)
// ══════════════════════════════════════════════════════════════════════════════

// Deduplicare per IP: nu spamăm dacă același IP face mai multe cereri
const visitorDedup = new Map<string, number>();
const VISITOR_DEDUP_MS = 10 * 60 * 1000; // 10 minute per IP

// Căi care se ignoră (zgomot intern / assets / boti)
const IGNORED_PATHS = [
  "/health", "/metrics", "/favicon.ico", "/robots.txt",
  "/api/neo/status",                     // propriul bot care monitorizează
];
const IGNORED_PATH_PREFIXES = [
  "/assets/", "/@", "/node_modules/",
  "/__vite", "/vite", "/.well-known",
];

// User-Agents considerate bot-uri cunoscute (lowercase match)
const BOT_UA_PATTERNS = [
  "googlebot", "bingbot", "slurp", "duckduckbot", "baiduspider",
  "yandexbot", "facebookexternalhit", "twitterbot", "linkedinbot",
  "whatsapp", "applebot", "semrushbot", "ahrefsbot", "mj12bot",
  "dotbot", "python-requests", "go-http-client", "curl/", "wget/",
  "neosentinel-monitor",                  // propriul bot
];

/** Returnează IP-ul real al vizitatorului (suport Nginx/Cloudflare proxy) */
function getRealIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    return forwarded.split(",")[0]?.trim() ?? req.ip ?? "unknown";
  }
  const cfIp = req.headers["cf-connecting-ip"];
  if (typeof cfIp === "string") return cfIp.trim();
  return req.ip ?? "unknown";
}

/** Verifică dacă IP-ul este local/privat (nu alertăm pentru trafic intern) */
function isPrivateIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1" ||
    ip.startsWith("192.168.") || ip.startsWith("10.") ||
    ip.startsWith("172.16.") || ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") || ip.startsWith("172.19.") ||
    ip.startsWith("172.2")   || ip.startsWith("172.3") ||
    ip === "unknown"
  );
}

/** GeoIP lookup folosind ip-api.com (gratuit, fără cheie) */
async function geoLookup(ip: string): Promise<{
  country: string; city: string; isp: string; org: string; lat: number; lon: number;
}> {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=country,city,isp,org,lat,lon,status`, {
      signal: ctrl.signal,
    });
    const data = await res.json() as any;
    if (data.status === "success") {
      return {
        country: data.country ?? "?",
        city:    data.city    ?? "?",
        isp:     data.isp     ?? "?",
        org:     data.org     ?? "?",
        lat:     data.lat     ?? 0,
        lon:     data.lon     ?? 0,
      };
    }
  } catch { /* non-critical */ }
  return { country: "?", city: "?", isp: "?", org: "?", lat: 0, lon: 0 };
}

/** Explică cererea HTTP cu Ollama (scurt, în română) */
async function explainRequestWithOllama(
  method: string, path: string, query: string, ua: string
): Promise<string> {
  const ollamaUrl = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
  const model     = process.env.NEO_MODEL       ?? "qwen3.5:9b";

  const prompt = [
    `Un vizitator a accesat platforma NeoFlame ICS Security.`,
    `Cerere HTTP: ${method} ${path}${query ? "?" + query : ""}`,
    `User-Agent: ${ua.slice(0, 150)}`,
    ``,
    `Explică în 1-2 propoziții scurte în română:`,
    `(1) Ce vrea să facă acest vizitator pe platformă?`,
    `(2) Este un comportament normal sau suspect?`,
    `Fii concis. Nu folosi markdown.`,
  ].join("\n");

  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 20_000);

    const res = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "Ești un expert în securitate web și OT/ICS. Răspunsuri scurte, în română." },
          { role: "user",   content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });

    if (!res.ok) return "(Ollama indisponibil)";
    const json = await res.json() as any;
    const reply = (json?.message?.content ?? "").trim().replace(/\n+/g, " ");
    return reply.slice(0, 300) || "(fără explicație)";
  } catch {
    return "(Ollama timeout)";
  }
}

/**
 * Express middleware — montează-l ÎNAINTE de tRPC și routere.
 * Detectează vizitatori reali, face GeoIP + analiză Ollama și trimite
 * alertă Telegram cu toate detaliile.
 *
 * Utilizare în server/_core/index.ts:
 *   import { visitorTrackingMiddleware } from "../neoNotifier";
 *   app.use(visitorTrackingMiddleware);
 */
export function visitorTrackingMiddleware(req: Request, res: Response, next: NextFunction): void {
  next(); // nu blocăm request-ul niciodată

  // Procesăm async DUPĂ ce am dat next() — vizitator nu simte latența
  (async () => {
    try {
      // ── 1. Filtre rapide ──────────────────────────────────────────────────
      const path  = req.path ?? "/";
      const method = req.method?.toUpperCase() ?? "GET";

      // Ignoră căi de sistem
      if (IGNORED_PATHS.includes(path)) return;
      if (IGNORED_PATH_PREFIXES.some(p => path.startsWith(p))) return;

      // Ignoră extensii statice
      if (/\.(js|css|png|jpg|svg|ico|woff2?|ttf|map|json|txt|xml|webp)$/i.test(path)) return;

      const ua  = String(req.headers["user-agent"] ?? "").toLowerCase();
      const uaRaw = String(req.headers["user-agent"] ?? "(necunoscut)");

      // Ignoră bot-uri cunoscute
      if (BOT_UA_PATTERNS.some(b => ua.includes(b))) return;

      const ip = getRealIp(req);

      // Ignoră trafic intern/privat
      if (isPrivateIp(ip)) return;

      // ── 2. Deduplicare per IP (10 min) ───────────────────────────────────
      const now = Date.now();
      const lastSeen = visitorDedup.get(ip) ?? 0;
      const isReturn = now - lastSeen < VISITOR_DEDUP_MS;
      visitorDedup.set(ip, now);

      // Cleanup map dacă crește prea mult
      if (visitorDedup.size > 1000) {
        const cutoff = now - VISITOR_DEDUP_MS * 3;
        for (const [k, v] of visitorDedup.entries()) {
          if (v < cutoff) visitorDedup.delete(k);
        }
      }

      // ── 3. GeoIP lookup ───────────────────────────────────────────────────
      const geo = await geoLookup(ip);
      const locationStr = geo.country !== "?"
        ? `${geo.city}, ${geo.country} (${geo.isp})`
        : "Locație necunoscută";

      // ── 4. Explică cererea cu Ollama (async, non-blocking) ────────────────
      const queryStr = new URLSearchParams(req.query as Record<string, string>).toString();
      const explanation = await explainRequestWithOllama(method, path, queryStr, uaRaw);

      // ── 5. Construiește și trimite alerta Telegram ────────────────────────
      const visitEmoji = isReturn ? "🔄" : "👁️";
      const methodEmoji: Record<string, string> = {
        GET: "🔍", POST: "📤", PUT: "✏️", DELETE: "🗑️", PATCH: "🔧"
      };
      const mEmoji = methodEmoji[method] ?? "📡";

      const fullPath = queryStr ? `${path}?${queryStr.slice(0, 100)}` : path;

      const msg = [
        `${visitEmoji} <b>Vizitator ${isReturn ? "(revenire)" : "nou"} pe NeoFlame</b>`,
        ``,
        `🌍 <b>IP:</b> <code>${ip}</code>`,
        `📍 <b>Locație:</b> ${locationStr}`,
        ``,
        `${mEmoji} <b>Cerere:</b> <code>${method} ${fullPath.slice(0, 120)}</code>`,
        `🖥️ <b>Browser/Agent:</b> <code>${uaRaw.slice(0, 100)}</code>`,
        ``,
        `🤖 <b>Analiza Neo:</b>`,
        explanation,
        ``,
        `<i>${new Date().toLocaleString("ro-RO")}</i>`,
      ].join("\n");

      await sendToNeo(msg);

      logger.info(`[NeoNotifier] Visitor alert sent: ${ip} → ${method} ${path} (${geo.country})`);

    } catch (e: any) {
      logger.debug("[NeoNotifier] visitorTrackingMiddleware error", { message: e?.message });
    }
  })();
}
