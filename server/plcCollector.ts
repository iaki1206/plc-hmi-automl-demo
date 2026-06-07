/**
 * OT Collector — Vendor-Agnostic
 * ---------------------------------------------------------------------------
 * Task periodic care interogează toate dispozitivele OT configurate
 * (PLC, HMI, RTU, DCS — orice vendor) și broadcastează telemetria
 * prin WebSocket /api/ws/plc.
 *
 * Env:
 *   OT_DEVICES          — CSV device catalog (vezi otTelemetryService.ts)
 *   PLC_COLLECTOR_MS    — interval polling (default: 2000ms)
 *   LIVE_DATA_ENABLED   — "1" = date reale via MQTT/OPC-UA
 */

import { logger } from "./logger";
import { generateOtSnapshot, getConfiguredDevices } from "./plcS7Service";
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

  const devices = getConfiguredDevices();
  logger.info(
    `[OT Collector] Starting — ${devices.length} device(s) @ ${INTERVAL_MS}ms`,
    {
      devices: devices.map(d => `${d.vendor}/${d.deviceClass}:${d.deviceId}`),
      live: process.env.LIVE_DATA_ENABLED === "1",
    }
  );

  collectorInterval = setInterval(async () => {
    const tickStart = Date.now();

    for (const device of devices) {
      try {
        const snapshot = generateOtSnapshot(device);
        broadcastPlcTelemetry(snapshot as any);

        // Log evenimentele critice
        const critical = snapshot.security_events.filter(
          e => e.level === "CRITICAL"
        );
        if (critical.length > 0) {
          logger.warn("[OT Collector] Critical security event", {
            deviceId: device.deviceId,
            vendor: device.vendor,
            events: critical.map(e => e.code),
          });
        }
      } catch (err: any) {
        logger.warn("[OT Collector] Error generating snapshot", {
          deviceId: device.deviceId,
          vendor: device.vendor,
          message: err?.message,
        });
      }
    }

    const elapsed = Date.now() - tickStart;
    if (elapsed > INTERVAL_MS * 0.15) {
      logger.debug("[OT Collector] Tick exceeded time budget", {
        elapsed_ms: elapsed,
        budget_ms: Math.round(INTERVAL_MS * 0.15),
      });
    }
  }, INTERVAL_MS);

  logger.info("[OT Collector] Started");
}

export function stopPlcCollector(): void {
  if (collectorInterval) {
    clearInterval(collectorInterval);
    collectorInterval = null;
  }
  isRunning = false;
  logger.info("[OT Collector] Stopped");
}

export function isCollectorRunning(): boolean {
  return isRunning;
}
