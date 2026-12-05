import { createHash, randomBytes, randomUUID } from "crypto";
import { isIP } from "net";
import { and, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { beaconAgents, beaconScanJobs } from "../drizzle/schema";

const ONLINE_MS = 45_000;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
type BeaconScanResult = {
  targetIp: string;
  hostState: "up" | "down" | "unknown";
  openPorts: Array<{ port: number; protocol: "tcp" | "udp"; service?: string; product?: string; version?: string }>;
  durationMs: number;
};

function requireDb() {
  return db.getDb().then(database => {
    if (!database) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database is unavailable" });
    }
    return database;
  });
}

function isAllowedUnicastIp(value: string): boolean {
  const family = isIP(value);
  if (!family || value === "0.0.0.0" || value === "::" || value === "255.255.255.255") return false;
  if (family === 4) {
    const first = Number(value.split(".")[0]);
    if (first === 0 || first === 127 || first >= 224) return false;
  } else if (value.toLowerCase().startsWith("ff")) {
    return false;
  }
  return true;
}

export const beaconRouter = router({
  list: protectedProcedure.query(async () => {
    const database = await requireDb();
    const rows = await database.select({
      id: beaconAgents.id,
      name: beaconAgents.name,
      site: beaconAgents.site,
      status: beaconAgents.status,
      hostname: beaconAgents.hostname,
      platform: beaconAgents.platform,
      version: beaconAgents.version,
      nmapAvailable: beaconAgents.nmapAvailable,
      lastSeenAt: beaconAgents.lastSeenAt,
    }).from(beaconAgents).orderBy(desc(beaconAgents.createdAt)).limit(100);
    const now = Date.now();
    return rows.map(row => ({
      ...row,
      online: row.status === "active" && !!row.lastSeenAt && now - row.lastSeenAt.getTime() <= ONLINE_MS,
    }));
  }),

  createEnrollment: adminProcedure
    .input(z.object({ name: z.string().trim().min(1).max(128), site: z.string().trim().min(1).max(128) }))
    .mutation(async ({ input, ctx }) => {
      const database = await requireDb();
      const id = randomUUID();
      const enrollmentToken = randomBytes(32).toString("hex");
      await database.insert(beaconAgents).values({
        id,
        name: input.name,
        site: input.site,
        status: "pending",
        enrollmentTokenHash: digest(enrollmentToken),
        enrollmentExpiresAt: new Date(Date.now() + 15 * 60_000),
        createdBy: ctx.user.id,
      });
      return { beaconId: id, enrollmentToken, expiresInSeconds: 900 };
    }),

  revoke: adminProcedure
    .input(z.object({ beaconId: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const database = await requireDb();
      await database.update(beaconAgents).set({
        status: "revoked",
        tokenHash: null,
        enrollmentTokenHash: null,
        enrollmentExpiresAt: null,
      }).where(eq(beaconAgents.id, input.beaconId));
      return { ok: true };
    }),

  startIpScan: protectedProcedure
    .input(z.object({
      beaconId: z.string().uuid(),
      targetIp: z.string().trim().min(2).max(45),
      authorised: z.literal(true),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!isAllowedUnicastIp(input.targetIp)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Enter one valid unicast IPv4 or IPv6 address. CIDRs and hostnames are not accepted in this scan mode." });
      }
      const database = await requireDb();
      const [beacon] = await database.select().from(beaconAgents)
        .where(and(eq(beaconAgents.id, input.beaconId), eq(beaconAgents.status, "active")))
        .limit(1);
      if (!beacon || !beacon.lastSeenAt || Date.now() - beacon.lastSeenAt.getTime() > ONLINE_MS) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Select an online, enrolled Beacon." });
      }
      if (!beacon.nmapAvailable) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Nmap is not installed or was not detected on this Beacon." });
      }
      const id = randomUUID();
      await database.insert(beaconScanJobs).values({
        id,
        beaconId: input.beaconId,
        targetIp: input.targetIp,
        profile: "ot-basic",
        status: "queued",
        requestedBy: ctx.user.id,
      });
      return { jobId: id, status: "queued" as const };
    }),

  getScan: protectedProcedure
    .input(z.object({ jobId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const database = await requireDb();
      const ownerClause = ctx.user.role === "admin"
        ? undefined
        : eq(beaconScanJobs.requestedBy, ctx.user.id);
      const [job] = await database.select().from(beaconScanJobs).where(
        ownerClause
          ? and(eq(beaconScanJobs.id, input.jobId), ownerClause)
          : eq(beaconScanJobs.id, input.jobId)
      ).limit(1);
      if (!job) return null;
      let result: BeaconScanResult | null = null;
      if (job.resultJson) {
        try { result = JSON.parse(job.resultJson) as BeaconScanResult; } catch { result = null; }
      }
      return { ...job, resultJson: undefined, result };
    }),

  cancelScan: protectedProcedure
    .input(z.object({ jobId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      const database = await requireDb();
      const ownerClause = ctx.user.role === "admin"
        ? undefined
        : eq(beaconScanJobs.requestedBy, ctx.user.id);
      await database.update(beaconScanJobs).set({ status: "cancelled", finishedAt: new Date() })
        .where(ownerClause
          ? and(eq(beaconScanJobs.id, input.jobId), eq(beaconScanJobs.status, "queued"), ownerClause)
          : and(eq(beaconScanJobs.id, input.jobId), eq(beaconScanJobs.status, "queued")));
      return { ok: true };
    }),
});

export { digest as beaconTokenDigest, isAllowedUnicastIp };
