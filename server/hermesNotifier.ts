/**
 * hermesNotifier.ts
 * Sends critical notifications to Hermes via Telegram Bot API.
 * Hermes receives alerts and processes them with Ollama.
 *
 * Config (env vars or Settings from UI):
 *   HERMES_TELEGRAM_BOT_TOKEN  — Telegram bot token
 *   HERMES_TELEGRAM_CHAT_ID    — chat_id where Hermes listens
 *
 * Also exports: visitorTrackingMiddleware — attach to Express for real-time
 * visitor alerts with GeoIP + Ollama AI explanation of each request.
 */

import { logger } from "./logger";
import * as db from "./db";
import { ENV } from "./_core/env";
import type { Request, Response, NextFunction } from "express";

const BOT_TOKEN = process.env.HERMES_TELEGRAM_BOT_TOKEN ?? "";
const CHAT_ID = process.env.HERMES_TELEGRAM_CHAT_ID ?? "";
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
 * Sends a plain text message to Hermes on Telegram.
 */
export async function sendToNeo(text: string): Promise<boolean> {
  if (!BOT_TOKEN || !CHAT_ID) {
    logger.debug(
      "[HermesNotifier] Telegram not configured (set HERMES_TELEGRAM_BOT_TOKEN + HERMES_TELEGRAM_CHAT_ID)"
    );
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
    const data = (await res.json()) as any;
    if (!data.ok) {
      logger.warn("[HermesNotifier] Telegram API error", {
        description: data.description,
      });
      return false;
    }
    return true;
  } catch (e: any) {
    logger.warn("[HermesNotifier] sendToNeo failed", { message: e?.message });
    return false;
  }
}

/**
 * Notifies Hermes about a critical/high incident.
 * With deduplication — does not spam the same incident.
 */
export async function notifyHermesAboutIncident(incident: {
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

  const msg =
    `${emoji} <b>Hermes Alert — ${severity}</b>\n\n` +
    `<b>${title}</b>${srcStr}${dstStr}${typeStr}\n\n` +
    `<i>${new Date().toLocaleTimeString("en-GB")}</i>`;

  await sendToNeo(msg);
  logger.info(`[HermesNotifier] Sent ${severity} incident to Hermes: ${title}`);
}

/**
 * Notifies Hermes about a newly discovered device in the network.
 */
export async function notifyHermesNewDevice(
  ip: string,
  mac: string,
  probeId: string
): Promise<void> {
  const deduKey = `new_device|${ip}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const msg =
    `🔍 <b>New OT Device Detected</b>\n\n` +
    `IP: <code>${ip}</code>\nMAC: <code>${mac}</code>\n` +
    `Probe: ${probeId}\n\n` +
    `<i>Auto-added to Asset Inventory for review.</i>`;

  await sendToNeo(msg);
  logger.info(`[HermesNotifier] Sent new device alert to Hermes: ${ip}`);
}

/**
 * Notifies Hermes about an OT network topology change (discovery scan diff).
 */
export async function notifyHermesScanDiff(
  added: string[],
  removed: string[]
): Promise<void> {
  if (added.length === 0 && removed.length === 0) return;

  const deduKey = `scan_diff|${added.join(",")}|${removed.join(",")}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const addedStr = added.length ? `\n➕ New: ${added.join(", ")}` : "";
  const removedStr = removed.length ? `\n➖ Gone: ${removed.join(", ")}` : "";

  const msg =
    `📡 <b>OT Network Diff</b>${addedStr}${removedStr}\n\n` +
    `<i>Investigate unauthorized topology changes.</i>`;

  await sendToNeo(msg);
}

/**
 * Periodic scan of new incidents and push to Hermes.
 * Called from scheduledJobs.ts every 5 minutes.
 */
export async function pushNewIncidentsToNeo(): Promise<void> {
  try {
    const incidents = await db.getAllIncidents();
    const recentCritical = incidents.filter(
      (i: any) =>
        ["Critical", "High"].includes(i.severity) &&
        i.status === "Open" &&
        i.detectedAt &&
        Date.now() - new Date(i.detectedAt).getTime() < 6 * 60 * 1000 // last 6 min
    );

    for (const inc of recentCritical) {
      await notifyHermesAboutIncident(inc);
    }
  } catch (e: any) {
    logger.debug("[HermesNotifier] pushNewIncidentsToNeo error", {
      message: e?.message,
    });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Visitor Tracking Middleware ───────────────────────────────────────────────
// Detects real visitors on Hermes and sends a Telegram alert including:
//  - IP + GeoIP (country, city, ISP)
//  - Page/endpoint accessed + HTTP method
//  - AI (Ollama) explanation of the request
//  - User-Agent (browser/bot detection)
// ══════════════════════════════════════════════════════════════════════════════

// Per-IP deduplication: avoids spamming when the same IP makes multiple requests
const visitorDedup = new Map<string, number>();
const VISITOR_DEDUP_MS = 10 * 60 * 1000; // 10 minutes per IP

// Paths to ignore (internal noise / static assets / bots)
const IGNORED_PATHS = [
  "/health",
  "/metrics",
  "/favicon.ico",
  "/robots.txt",
  "/api/hermes/status", // own monitoring bot
];
const IGNORED_PATH_PREFIXES = [
  "/assets/",
  "/@",
  "/node_modules/",
  "/__vite",
  "/vite",
  "/.well-known",
];

// Known bot User-Agents (lowercase match)
const BOT_UA_PATTERNS = [
  "googlebot",
  "bingbot",
  "slurp",
  "duckduckbot",
  "baiduspider",
  "yandexbot",
  "facebookexternalhit",
  "twitterbot",
  "linkedinbot",
  "whatsapp",
  "applebot",
  "semrushbot",
  "ahrefsbot",
  "mj12bot",
  "dotbot",
  "python-requests",
  "go-http-client",
  "curl/",
  "wget/",
  "neosentinel-monitor", // own monitoring bot
];

/** Returns the real visitor IP (supports Nginx/Cloudflare proxy) */
function getRealIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    return forwarded.split(",")[0]?.trim() ?? req.ip ?? "unknown";
  }
  const cfIp = req.headers["cf-connecting-ip"];
  if (typeof cfIp === "string") return cfIp.trim();
  return req.ip ?? "unknown";
}

/** Returns true if the IP is local/private (no alerts for internal traffic) */
function isPrivateIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1" ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.3") ||
    ip === "unknown"
  );
}

/** GeoIP lookup using ip-api.com (free, no API key required) */
async function geoLookup(ip: string): Promise<{
  country: string;
  city: string;
  isp: string;
  org: string;
  lat: number;
  lon: number;
}> {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=country,city,isp,org,lat,lon,status`,
      {
        signal: ctrl.signal,
      }
    );
    const data = (await res.json()) as any;
    if (data.status === "success") {
      return {
        country: data.country ?? "?",
        city: data.city ?? "?",
        isp: data.isp ?? "?",
        org: data.org ?? "?",
        lat: data.lat ?? 0,
        lon: data.lon ?? 0,
      };
    }
  } catch {
    /* non-critical */
  }
  return { country: "?", city: "?", isp: "?", org: "?", lat: 0, lon: 0 };
}

/** Explains the HTTP request using Ollama (brief, in English) */
async function explainRequestWithOllama(
  method: string,
  path: string,
  query: string,
  ua: string
): Promise<string> {
  const ollamaUrl = ENV.ollamaBaseUrl;
  const model = ENV.hermesModel;

  const prompt = [
    `A visitor accessed the Hermes ICS Security platform.`,
    `HTTP request: ${method} ${path}${query ? "?" + query : ""}`,
    `User-Agent: ${ua.slice(0, 150)}`,
    ``,
    `In 1-2 short sentences in English:`,
    `(1) What is this visitor trying to do on the platform?`,
    `(2) Is this normal or suspicious behaviour?`,
    `Be concise. Do not use markdown.`,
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
          {
            role: "system",
            content:
              "You are an expert in web and OT/ICS security. Give short, concise answers in English.",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });

    if (!res.ok) return "(Ollama unavailable)";
    const json = (await res.json()) as any;
    const reply = (json?.message?.content ?? "").trim().replace(/\n+/g, " ");
    return reply.slice(0, 300) || "(no explanation)";
  } catch {
    return "(Ollama timeout)";
  }
}

/**
 * Express middleware — mount BEFORE tRPC and other routers.
 * Detects real visitors, performs GeoIP + Ollama analysis and sends
 * a Telegram alert with full details.
 *
 * Usage in server/_core/index.ts:
 *   import { visitorTrackingMiddleware } from "../hermesNotifier";
 *   app.use(visitorTrackingMiddleware);
 */
export function visitorTrackingMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  next(); // never block the request

  // Process async AFTER next() — visitor does not feel any latency
  (async () => {
    try {
      // ── 1. Fast filters ───────────────────────────────────────────────────
      const path = req.path ?? "/";
      const method = req.method?.toUpperCase() ?? "GET";

      // Ignore system paths
      if (IGNORED_PATHS.includes(path)) return;
      if (IGNORED_PATH_PREFIXES.some(p => path.startsWith(p))) return;

      // Ignore static file extensions
      if (
        /\.(js|css|png|jpg|svg|ico|woff2?|ttf|map|json|txt|xml|webp)$/i.test(
          path
        )
      )
        return;

      const ua = String(req.headers["user-agent"] ?? "").toLowerCase();
      const uaRaw = String(req.headers["user-agent"] ?? "(unknown)");

      // Ignore known bots
      if (BOT_UA_PATTERNS.some(b => ua.includes(b))) return;

      const ip = getRealIp(req);

      // Ignore internal/private traffic
      if (isPrivateIp(ip)) return;

      // ── 2. Per-IP deduplication (10 min) ─────────────────────────────────
      const now = Date.now();
      const lastSeen = visitorDedup.get(ip) ?? 0;
      const isReturn = now - lastSeen < VISITOR_DEDUP_MS;
      visitorDedup.set(ip, now);

      // Prune map if it grows too large
      if (visitorDedup.size > 1000) {
        const cutoff = now - VISITOR_DEDUP_MS * 3;
        for (const [k, v] of visitorDedup.entries()) {
          if (v < cutoff) visitorDedup.delete(k);
        }
      }

      // ── 3. GeoIP lookup ───────────────────────────────────────────────────
      const geo = await geoLookup(ip);
      const locationStr =
        geo.country !== "?"
          ? `${geo.city}, ${geo.country} (${geo.isp})`
          : "Unknown location";

      // ── 4. Explain request with Ollama (async, non-blocking) ─────────────
      const queryStr = new URLSearchParams(
        req.query as Record<string, string>
      ).toString();
      const explanation = await explainRequestWithOllama(
        method,
        path,
        queryStr,
        uaRaw
      );

      // ── 5. Build and send Telegram alert ───────────────────────────────────
      const visitEmoji = isReturn ? "🔄" : "👁️";
      const methodEmoji: Record<string, string> = {
        GET: "🔍",
        POST: "📤",
        PUT: "✏️",
        DELETE: "🗑️",
        PATCH: "🔧",
      };
      const mEmoji = methodEmoji[method] ?? "📡";

      const fullPath = queryStr ? `${path}?${queryStr.slice(0, 100)}` : path;

      const msg = [
        `${visitEmoji} <b>${isReturn ? "Returning" : "New"} visitor on Hermes</b>`,
        ``,
        `🌍 <b>IP:</b> <code>${ip}</code>`,
        `📍 <b>Location:</b> ${locationStr}`,
        ``,
        `${mEmoji} <b>Request:</b> <code>${method} ${fullPath.slice(0, 120)}</code>`,
        `🖥️ <b>Browser/Agent:</b> <code>${uaRaw.slice(0, 100)}</code>`,
        ``,
        `🤖 <b>Hermes Analysis:</b>`,
        explanation,
        ``,
        `<i>${new Date().toLocaleString("en-GB")}</i>`,
      ].join("\n");

      await sendToNeo(msg);

      logger.info(
        `[HermesNotifier] Visitor alert sent: ${ip} → ${method} ${path} (${geo.country})`
      );
    } catch (e: any) {
      logger.debug("[HermesNotifier] visitorTrackingMiddleware error", {
        message: e?.message,
      });
    }
  })();
}
