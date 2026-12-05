import { Router, Request, Response } from "express";
import { randomBytes } from "crypto";
import { and, asc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import * as db from "./db";
import { beaconAgents, beaconScanJobs } from "../drizzle/schema";
import { beaconTokenDigest } from "./beaconRouter";

const beaconUuid = z.string().uuid();
const enrollSchema = z.object({
  beaconId: beaconUuid,
  enrollmentToken: z.string().regex(/^[a-f0-9]{64}$/i),
  hostname: z.string().trim().min(1).max(255),
  platform: z.string().trim().min(1).max(64),
  version: z.string().trim().min(1).max(32),
  nmapAvailable: z.boolean(),
}).strict();
const heartbeatSchema = z.object({
  hostname: z.string().trim().min(1).max(255),
  platform: z.string().trim().min(1).max(64),
  version: z.string().trim().min(1).max(32),
  nmapAvailable: z.boolean(),
}).strict();
const scanResultSchema = z.object({
  targetIp: z.string().trim().min(2).max(45),
  hostState: z.enum(["up", "down", "unknown"]),
  openPorts: z.array(z.object({
    port: z.number().int().min(1).max(65535),
    protocol: z.enum(["tcp", "udp"]),
    service: z.string().max(128).optional(),
    product: z.string().max(128).optional(),
    version: z.string().max(128).optional(),
  }).strict()).max(128),
  durationMs: z.number().int().min(0).max(120_000),
}).strict();

function bearerToken(req: Request): string | null {
  const value = req.header("authorization") ?? "";
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(value);
  return match?.[1] ?? null;
}

async function authenticateBeacon(req: Request) {
  const token = bearerToken(req);
  if (!token) return null;
  const database = await db.getDb();
  if (!database) return null;
  const [beacon] = await database.select().from(beaconAgents)
    .where(and(eq(beaconAgents.tokenHash, beaconTokenDigest(token)), eq(beaconAgents.status, "active")))
    .limit(1);
  return beacon ?? null;
}

function error(res: Response, status: number, message: string) {
  res.status(status).json({ ok: false, error: message });
}

export const beaconApiRouter = Router();
const asyncRoute = (handler: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: (error?: unknown) => void) => {
    void handler(req, res).catch(next);
  };

beaconApiRouter.post("/enroll", asyncRoute(async (req, res) => {
  const parsed = enrollSchema.safeParse(req.body);
  if (!parsed.success) return error(res, 400, "Invalid Beacon enrollment request");
  const database = await db.getDb();
  if (!database) return error(res, 503, "Database is unavailable");

  const { enrollmentToken, ...identity } = parsed.data;
  const enrollmentHash = beaconTokenDigest(enrollmentToken);
  const [beacon] = await database.select().from(beaconAgents).where(and(
    eq(beaconAgents.id, identity.beaconId),
    eq(beaconAgents.status, "pending"),
    eq(beaconAgents.enrollmentTokenHash, enrollmentHash),
    gt(beaconAgents.enrollmentExpiresAt, new Date())
  )).limit(1);
  if (!beacon) return error(res, 401, "Enrollment code is invalid, expired, or already used");
  const token = randomBytes(32).toString("hex");
  await database.update(beaconAgents).set({
    status: "active",
    enrollmentTokenHash: null,
    enrollmentExpiresAt: null,
    tokenHash: beaconTokenDigest(token),
    hostname: identity.hostname,
    platform: identity.platform,
    version: identity.version,
    nmapAvailable: identity.nmapAvailable,
    lastSeenAt: new Date(),
  }).where(and(eq(beaconAgents.id, beacon.id), eq(beaconAgents.status, "pending")));
  res.json({ ok: true, beaconId: beacon.id, token, pollIntervalSeconds: 5 });
}));

beaconApiRouter.post("/heartbeat", asyncRoute(async (req, res) => {
  const beacon = await authenticateBeacon(req);
  if (!beacon) return error(res, 401, "Unauthorised Beacon");
  const parsed = heartbeatSchema.safeParse(req.body);
  if (!parsed.success) return error(res, 400, "Invalid Beacon heartbeat");
  const database = await db.getDb();
  if (!database) return error(res, 503, "Database is unavailable");
  await database.update(beaconAgents).set({ ...parsed.data, lastSeenAt: new Date() })
    .where(and(eq(beaconAgents.id, beacon.id), eq(beaconAgents.status, "active")));
  res.json({ ok: true, serverTime: new Date().toISOString() });
}));

beaconApiRouter.get("/jobs/next", asyncRoute(async (req, res) => {
  const beacon = await authenticateBeacon(req);
  if (!beacon) return error(res, 401, "Unauthorised Beacon");
  const database = await db.getDb();
  if (!database) return error(res, 503, "Database is unavailable");
  const job = await database.transaction(async tx => {
    const [next] = await tx.select().from(beaconScanJobs).where(and(
      eq(beaconScanJobs.beaconId, beacon.id),
      eq(beaconScanJobs.status, "queued")
    )).orderBy(asc(beaconScanJobs.createdAt)).limit(1).for("update");
    if (!next) return null;
    await tx.update(beaconScanJobs).set({ status: "running", startedAt: new Date() })
      .where(and(eq(beaconScanJobs.id, next.id), eq(beaconScanJobs.status, "queued")));
    return next;
  });
  res.json({ ok: true, job: job ? { id: job.id, targetIp: job.targetIp, profile: job.profile } : null });
}));

beaconApiRouter.post("/jobs/:jobId/result", asyncRoute(async (req, res) => {
  const beacon = await authenticateBeacon(req);
  if (!beacon) return error(res, 401, "Unauthorised Beacon");
  if (!beaconUuid.safeParse(req.params.jobId).success) return error(res, 400, "Invalid scan job ID");
  const bodySchema = z.object({
    status: z.enum(["completed", "failed"]),
    result: scanResultSchema.optional(),
    error: z.string().max(500).optional(),
  }).strict();
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success || (parsed.data.status === "completed" && !parsed.data.result)) {
    return error(res, 400, "Invalid scan result");
  }
  const database = await db.getDb();
  if (!database) return error(res, 503, "Database is unavailable");
  const [job] = await database.select().from(beaconScanJobs).where(and(
    eq(beaconScanJobs.id, req.params.jobId),
    eq(beaconScanJobs.beaconId, beacon.id),
    eq(beaconScanJobs.status, "running")
  )).limit(1);
  if (!job) return error(res, 404, "Running scan job not found for this Beacon");
  if (parsed.data.result && parsed.data.result.targetIp !== job.targetIp) {
    return error(res, 400, "Scan result target does not match the assigned IP");
  }
  await database.update(beaconScanJobs).set({
    status: parsed.data.status,
    resultJson: parsed.data.result ? JSON.stringify(parsed.data.result) : null,
    errorMessage: parsed.data.status === "failed" ? (parsed.data.error ?? "Beacon scan failed") : null,
    finishedAt: new Date(),
  }).where(and(eq(beaconScanJobs.id, job.id), eq(beaconScanJobs.status, "running")));
  res.json({ ok: true });
}));
