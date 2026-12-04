import { Router, Request, Response } from "express";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import * as db from "./db";
import { logger } from "./logger";

const packetSchema = z
  .object({
    timestamp: z.string().datetime({ offset: true }),
    sourceIp: z.union([z.ipv4(), z.ipv6()]),
    destinationIp: z.union([z.ipv4(), z.ipv6()]),
    sourcePort: z.number().int().min(0).max(65535).nullable().optional(),
    destinationPort: z.number().int().min(0).max(65535).nullable().optional(),
    protocol: z.string().trim().min(1).max(20),
    packetSize: z.number().int().min(0).max(65535).nullable().optional(),
  })
  .strict();

export const sensorPacketBatchSchema = z
  .object({
    probeId: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/),
    packets: z.array(packetSchema).min(1).max(200),
  })
  .strict();
const heartbeatSchema = z
  .object({
    probeId: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/),
  })
  .strict();

type ProbeState = { lastSeenAt: number; packetTimes: number[] };
const probes = new Map<string, ProbeState>();
const ONLINE_WINDOW_MS = 30_000;
const RATE_WINDOW_MS = 60_000;

function safeKeyMatch(provided: string | undefined, expected: string) {
  if (!provided) return false;
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return (
    providedBytes.length === expectedBytes.length &&
    timingSafeEqual(providedBytes, expectedBytes)
  );
}

function hasValidSensorKey(req: Request) {
  const expectedKey = process.env.NEOFLAME_SENSOR_API_KEY;
  const authorization = req.header("authorization") ?? "";
  const providedKey = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : undefined;
  return expectedKey ? safeKeyMatch(providedKey, expectedKey) : null;
}

function recordProbe(probeId: string, packetCount: number) {
  const now = Date.now();
  for (const [id, probe] of probes) {
    if (now - probe.lastSeenAt > 10 * 60_000) probes.delete(id);
  }
  if (!probes.has(probeId) && probes.size >= 1000) {
    const oldest = Array.from(probes.entries()).sort(
      (a, b) => a[1].lastSeenAt - b[1].lastSeenAt
    )[0];
    if (oldest) probes.delete(oldest[0]);
  }
  const previous = probes.get(probeId) ?? { lastSeenAt: now, packetTimes: [] };
  previous.lastSeenAt = now;
  if (packetCount > 0) previous.packetTimes.push(...Array(packetCount).fill(now));
  if (previous.packetTimes.length > 10_000) {
    previous.packetTimes = previous.packetTimes.slice(-10_000);
  }
  previous.packetTimes = previous.packetTimes.filter(
    timestamp => now - timestamp <= RATE_WINDOW_MS
  );
  probes.set(probeId, previous);
}

export function getSensorConnectionStatus(now = Date.now()) {
  let connectedProbes = 0;
  let packetsLastMinute = 0;
  for (const probe of probes.values()) {
    if (now - probe.lastSeenAt <= ONLINE_WINDOW_MS) connectedProbes++;
    probe.packetTimes = probe.packetTimes.filter(t => now - t <= RATE_WINDOW_MS);
    packetsLastMinute += probe.packetTimes.length;
  }
  return {
    configured: Boolean(process.env.NEOFLAME_SENSOR_API_KEY),
    connected: connectedProbes > 0,
    connectedProbes,
    packetsLastMinute,
    lastSeenAt:
      probes.size > 0
        ? new Date(Math.max(...Array.from(probes.values(), p => p.lastSeenAt))).toISOString()
        : null,
  };
}

export const sensorTelemetryRouter = Router();

// Aggregate only; this public status response contains no probe IDs or packet data.
sensorTelemetryRouter.get("/status", (_req: Request, res: Response) => {
  res.json(getSensorConnectionStatus());
});

sensorTelemetryRouter.post("/heartbeat", (req: Request, res: Response) => {
  const validKey = hasValidSensorKey(req);
  if (validKey === null) {
    res.status(503).json({ ok: false, error: "Sensor ingestion is not configured on this server" });
    return;
  }
  if (!validKey) {
    res.status(401).json({ ok: false, error: "Unauthorised sensor" });
    return;
  }
  const parsed = heartbeatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Invalid sensor heartbeat" });
    return;
  }
  recordProbe(parsed.data.probeId, 0);
  res.json({ ok: true });
});

sensorTelemetryRouter.post("/packets", async (req: Request, res: Response) => {
  const validKey = hasValidSensorKey(req);
  if (validKey === null) {
    res.status(503).json({
      ok: false,
      error: "Sensor ingestion is not configured on this server",
    });
    return;
  }
  if (!validKey) {
    res.status(401).json({ ok: false, error: "Unauthorised sensor" });
    return;
  }

  const parsed = sensorPacketBatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Invalid packet batch",
      details: parsed.error.issues.map(issue => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  const packets = parsed.data.packets;
  const now = Date.now();
  if (
    packets.some(packet => {
      const timestamp = Date.parse(packet.timestamp);
      return !Number.isFinite(timestamp) || timestamp > now + 5 * 60_000;
    })
  ) {
    res.status(400).json({
      ok: false,
      error: "Packet timestamps must be valid and no more than five minutes in the future",
    });
    return;
  }

  try {
    await db.createTrafficLogsBatch(
      packets.map(packet => ({
        timestamp: new Date(packet.timestamp),
        sourceIp: packet.sourceIp,
        destinationIp: packet.destinationIp,
        sourcePort: packet.sourcePort ?? null,
        destinationPort: packet.destinationPort ?? null,
        protocol: packet.protocol.toUpperCase(),
        packetSize: packet.packetSize ?? null,
        source: "sensor",
        isAnomaly: false,
        anomalyScore: null,
      }))
    );

    recordProbe(parsed.data.probeId, packets.length);

    res.json({ ok: true, accepted: packets.length });
  } catch (error) {
    logger.error("[Sensor] Packet batch could not be stored", {
      error: error instanceof Error ? error.message : String(error),
    });
    res.status(503).json({ ok: false, error: "Packet storage is unavailable" });
  }
});
