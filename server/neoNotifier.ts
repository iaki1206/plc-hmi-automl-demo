/**
 * neoNotifier.ts
 * Sends critical notifications to Neo via Telegram Bot API.
 * Neo receives alerts and processes them with Ollama.
 *
 * Config (env vars or Settings from UI):
 *   NEO_TELEGRAM_BOT_TOKEN  — Telegram bot token
 *   NEO_TELEGRAM_CHAT_ID    — chat_id where Neo listens
 */

import { logger } from "./logger";
import * as db from "./db";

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
 * Notifies Neo about a baseline change (NMAP scan diff).
 */
export async function notifyNeoScanDiff(added: string[], removed: string[]): Promise<void> {
  if (added.length === 0 && removed.length === 0) return;

  const deduKey = `scan_diff|${added.join(",")}|${removed.join(",")}`;
  if (isRecent(deduKey)) return;
  markSent(deduKey);

  const addedStr  = added.length  ? `\n➕ New: ${added.join(", ")}`   : "";
  const removedStr = removed.length ? `\n➖ Gone: ${removed.join(", ")}` : "";

  const msg = `📡 <b>NMAP Scan Diff</b>${addedStr}${removedStr}\n\n` +
              `<i>Investigate unauthorized changes.</i>`;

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
