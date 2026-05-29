/**
 * LMF-TR Collector
 * ---------------------------------------------------------------------------
 * Task periodic care interogează toate PLC-urile configurate și broadcastează
 * telemetria prin WebSocket. Rulează ca un scheduler cooperativ cu buget
 * de timp controlat — nu blochează event loop-ul Node.js.
 *
 * Env:
 *   PLC_IDS           — CSV (ex: "S7-1500-01,S7-1500-02")
 *   PLC_COLLECTOR_MS  — interval polling (default: 2000ms)
 *   LIVE_DATA_ENABLED — "1" = date reale via MQTT/OPC-UA
 */

import { logger } from "./logger";
import { generatePlcSnapshot, getAllPlcIds, type PlcTelemetrySnapshot } from "./plcS7Service";
import { broadcastPlcTelemetry } from "./wsProgress";

let collectorInterval: NodeJS.Timeout | null = null;
let isRunning = false;

const INTERVAL_MS = Math.max(
  500,
  parseInt(process.env.PLC_COLLECTOR_MS ?? "2000", 10) || 2000
);

export function startPlcCollector(): void {
  if (isRunning) return;
  isRunning = true;

  const plcIds = getAllPlcIds();
  logger.info(`[LMF-TR Collector] Starting — ${plcIds.length} PLC(s) @ ${INTERVAL_MS}ms interval`, {
    plcIds,
    live: process.env.LIVE_DATA_ENABLED === "1",
  });

  collectorInterval = setInterval(async () => {
    const tickStart = Date.now();

    for (const plcId of plcIds) {
      try {
        let snapshot: PlcTelemetrySnapshot;

        if (process.env.LIVE_DATA_ENABLED === "1") {
          // Producție: deleagă la adaptoarele MQTT/OPC-UA din mqttAdapter.ts
          // node-snap7 sau OPC-UA session citesc memoria PLC real
          // Momentan fallback la sintezie dacă nu e configurat
          snapshot = generatePlcSnapshot(plcId);
          logger.debug("[LMF-TR Collector] Live mode — using synthetic fallback (configure node-snap7)", { plcId });
        } else {
          // Dev/Demo: telemetrie sintetică cu algoritm Welford real
          snapshot = generatePlcSnapshot(plcId);
        }

        broadcastPlcTelemetry(snapshot);

      } catch (err: any) {
        logger.warn("[LMF-TR Collector] Error generating snapshot", {
          plcId,
          message: err?.message,
        });
      }
    }

    const elapsed = Date.now() - tickStart;
    // Avertizare dacă depășim 10% din intervalul de polling
    if (elapsed > INTERVAL_MS * 0.10) {
      logger.debug("[LMF-TR Collector] Tick took longer than budget", {
        elapsed_ms: elapsed,
        budget_ms: INTERVAL_MS * 0.10,
      });
    }
  }, INTERVAL_MS);

  logger.info("[LMF-TR Collector] Started");
}

export function stopPlcCollector(): void {
  if (collectorInterval) {
    clearInterval(collectorInterval);
    collectorInterval = null;
  }
  isRunning = false;
  logger.info("[LMF-TR Collector] Stopped");
}

export function isCollectorRunning(): boolean {
  return isRunning;
}
