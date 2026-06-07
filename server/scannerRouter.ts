import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { isNmapAvailable, runNmapScan, PortProfile } from "./nmapScanner";
import {
  runSafeScan,
  SafeScanMethod,
  ScanIntensity,
  expandTargets,
} from "./otSafeScanner";
import { scoreDevice } from "./otRiskScoring";
import {
  runOtNetworkScan,
  getScanStatus,
  getLastScanResult,
  getLastScanAt,
  type DiscoveredOtDevice,
} from "./otLiveScanner";
import { TRPCError } from "@trpc/server";
import { eq, desc, asc } from "drizzle-orm";
import {
  scanSessions,
  scannedDevices,
  safeScanSessions,
  safeScanDevices,
} from "../drizzle/schema";

const getDb = async () => db.getDb();
const NMAP_UNAVAILABLE_MSG = "nmap is not available.";

export const scannerRouter = router({
  /** Check if nmap is available on the host machine */
  checkNmapAvailable: publicProcedure.query(() => {
    const available = isNmapAvailable();
    return {
      available,
      message: available
        ? "nmap is available. Active scanning is enabled."
        : NMAP_UNAVAILABLE_MSG,
    };
  }),

  /** Check if Safe Mode system commands (ping, arp, traceroute) are available */
  checkSafeCommands: publicProcedure.query(() => {
    const { execSync } =
      require("child_process") as typeof import("child_process");
    const check = (cmd: string): boolean => {
      try {
        execSync(cmd, { stdio: "ignore", timeout: 2000 });
        return true;
      } catch {
        return false;
      }
    };
    const pingOk =
      check("ping -c 1 -W 1 127.0.0.1") || check("ping -n 1 127.0.0.1");
    const arpOk = check("arp -a") || check("arp -n");
    const tracerouteOk =
      check("traceroute --version") ||
      check("tracert /?") ||
      check("traceroute -m 1 127.0.0.1");
    const allAvailable = pingOk && arpOk;
    return {
      pingAvailable: pingOk,
      arpAvailable: arpOk,
      tracerouteAvailable: tracerouteOk,
      allAvailable,
      message: allAvailable
        ? "Safe Mode commands (ping, arp) are available."
        : `Some Safe Mode commands are unavailable in this environment: ${
            !pingOk ? "ping " : ""
          }${!arpOk ? "arp " : ""}${
            !tracerouteOk ? "traceroute" : ""
          }. Passive scanning may be limited. Run the application locally for full Safe Mode support.`,
    };
  }),

  /** Start a new nmap scan session */
  startScan: protectedProcedure
    .input(
      z.object({
        cidr: z.string().min(7).max(64),
        portProfile: z.enum(["OT", "IT", "Full"]),
        timeoutSeconds: z.number().min(10).max(300).default(120),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database not available",
        });
      // Create scan session record
      const [session] = await drizzleDb.insert(scanSessions).values({
        cidr: input.cidr,
        portProfile: input.portProfile,
        status: "running",
        deviceCount: 0,
        createdBy: ctx.user.id,
      });
      const sessionId = (session as unknown as { insertId: number }).insertId;

      // Run nmap asynchronously (fire-and-forget, client polls for results)
      setImmediate(async () => {
        const bgDb = await getDb();
        if (!bgDb) return;
        try {
          const devices = await runNmapScan(
            input.cidr,
            input.portProfile as PortProfile,
            input.timeoutSeconds
          );
          for (const dev of devices) {
            const existing = await bgDb
              .select()
              .from(scannedDevices)
              .where(eq(scannedDevices.ipAddress, dev.ipAddress))
              .limit(1);
            if (existing.length > 0) {
              await bgDb
                .update(scannedDevices)
                .set({
                  lastSeen: new Date(),
                  seenCount: existing[0].seenCount + 1,
                  macAddress: dev.macAddress ?? existing[0].macAddress,
                  hostname: dev.hostname ?? existing[0].hostname,
                  osName: dev.osName ?? existing[0].osName,
                  osAccuracy: dev.osAccuracy ?? existing[0].osAccuracy,
                  vendor: dev.vendor ?? existing[0].vendor,
                  firmware: dev.firmware ?? existing[0].firmware,
                  openPorts: dev.openPorts,
                  deviceType: dev.deviceType,
                  zone: dev.zone,
                  scanSessionId: sessionId,
                })
                .where(eq(scannedDevices.ipAddress, dev.ipAddress));
            } else {
              await bgDb.insert(scannedDevices).values({
                scanSessionId: sessionId,
                ipAddress: dev.ipAddress,
                macAddress: dev.macAddress,
                hostname: dev.hostname,
                osName: dev.osName,
                osAccuracy: dev.osAccuracy,
                vendor: dev.vendor,
                firmware: dev.firmware,
                openPorts: dev.openPorts,
                deviceType: dev.deviceType,
                zone: dev.zone,
              });
            }
          }
          await bgDb
            .update(scanSessions)
            .set({
              status: "completed",
              deviceCount: devices.length,
              finishedAt: new Date(),
            })
            .where(eq(scanSessions.id, sessionId));
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          await bgDb
            .update(scanSessions)
            .set({
              status: "failed",
              errorMessage: msg,
              finishedAt: new Date(),
            })
            .where(eq(scanSessions.id, sessionId));
        }
      });

      return { sessionId };
    }),

  /** Poll scan session status */
  getSession: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) return null;
      const rows = await drizzleDb
        .select()
        .from(scanSessions)
        .where(eq(scanSessions.id, input.sessionId))
        .limit(1);
      return rows[0] ?? null;
    }),

  /** List all scan sessions */
  listSessions: protectedProcedure.query(async () => {
    const drizzleDb = await getDb();
    if (!drizzleDb) return [];
    return drizzleDb
      .select()
      .from(scanSessions)
      .orderBy(desc(scanSessions.startedAt))
      .limit(20);
  }),

  /** Get all devices from a specific scan session */
  getDevices: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) return [];
      return drizzleDb
        .select()
        .from(scannedDevices)
        .where(eq(scannedDevices.scanSessionId, input.sessionId))
        .orderBy(asc(scannedDevices.ipAddress));
    }),

  /** Get all unique devices ever seen (with first/last seen) */
  getAllDevices: protectedProcedure.query(async () => {
    const drizzleDb = await getDb();
    if (!drizzleDb) return [];
    return drizzleDb
      .select()
      .from(scannedDevices)
      .orderBy(desc(scannedDevices.lastSeen));
  }),

  // ── OT Safe Scan (passive, non-intrusive) ──────────────────────────────
  /** Run an OT-safe passive scan (ping/ARP/DNS/NetBIOS/traceroute) and persist results */
  startSafeScan: protectedProcedure
    .input(
      z.object({
        target: z.string().min(7).max(64),
        method: z.enum([
          "ping_sweep",
          "arp_table",
          "traceroute",
          "netbios",
          "dns_reverse",
          "combined",
        ]),
        delayMs: z.number().min(100).max(2000).default(300),
        maxConcurrent: z.number().min(1).max(5).default(2),
        intensity: z.enum(["minimal", "low", "medium"]).default("low"),
        timeoutMs: z.number().min(500).max(5000).default(1000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const drizzleDb = await getDb();
      const hostCount = expandTargets(input.target).length;
      const result = await runSafeScan({
        target: input.target,
        method: input.method as SafeScanMethod,
        delayMs: input.delayMs,
        maxConcurrent: input.maxConcurrent,
        intensity: input.intensity as ScanIntensity,
        timeoutMs: input.timeoutMs,
      });
      const durationMs =
        result.finishedAt.getTime() - result.startedAt.getTime();

      // ── Score each device with OT Risk Engine ──────────────────────────
      const scoredDevices = result.devices.map(dev => {
        const risk = scoreDevice({
          ip: dev.ip,
          ttl: dev.ttl,
          mac: dev.mac,
          hostname: dev.hostname,
          netbiosName: dev.netbiosName,
        });
        return {
          ...dev,
          riskScore: risk.score,
          riskReason: risk.reasons.join("; "),
        };
      });

      // ── Persist session to DB ──────────────────────────────────────────
      try {
        const [sessionRow] = await drizzleDb!.insert(safeScanSessions).values({
          target: input.target,
          method: input.method,
          intensity: input.intensity,
          delayMs: input.delayMs,
          totalHosts: hostCount,
          reachableHosts: result.reachableHosts,
          arpEntryCount: result.arpEntries.length,
          tracerouteHopCount: result.tracerouteHops.length,
          durationMs,
          startedAt: result.startedAt,
          finishedAt: result.finishedAt,
          createdBy: ctx.user.id,
        });
        const sessionId = (sessionRow as any).insertId as number;
        if (scoredDevices.length > 0) {
          await drizzleDb!.insert(safeScanDevices).values(
            scoredDevices.map(dev => ({
              sessionId,
              ip: dev.ip,
              hostname: dev.hostname ?? null,
              mac: dev.mac ?? null,
              reachable: dev.reachable,
              rttMs: dev.rttMs ?? null,
              netbiosName: dev.netbiosName ?? null,
              ttl: dev.ttl ?? null,
              method: dev.method,
              riskScore: dev.riskScore as
                | "Low"
                | "Medium"
                | "High"
                | "Critical",
              riskReason: dev.riskReason ?? null,
              discoveredAt: dev.discoveredAt,
            }))
          );
        }
      } catch (dbErr) {
        console.error("[SafeScan] DB persist error:", dbErr);
      }

      return {
        devices: scoredDevices,
        arpEntries: result.arpEntries,
        tracerouteHops: result.tracerouteHops,
        log: result.log,
        startedAt: result.startedAt,
        finishedAt: result.finishedAt,
        method: result.method,
        target: result.target,
        totalHosts: hostCount,
        reachableHosts: result.reachableHosts,
        durationMs,
      };
    }),

  /** Preview how many hosts a target expands to (no scanning) */
  previewTarget: protectedProcedure
    .input(z.object({ target: z.string().min(7).max(64) }))
    .query(({ input }) => {
      try {
        const hosts = expandTargets(input.target);
        return {
          count: hosts.length,
          first: hosts[0] ?? null,
          last: hosts[hosts.length - 1] ?? null,
          valid: true,
        };
      } catch {
        return { count: 0, first: null, last: null, valid: false };
      }
    }),

  /** List past Safe Scan sessions (most recent first) */
  listSafeScanSessions: protectedProcedure
    .input(
      z.object({ limit: z.number().min(1).max(100).default(20) }).optional()
    )
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      return drizzleDb!
        .select()
        .from(safeScanSessions)
        .orderBy(desc(safeScanSessions.startedAt))
        .limit(input?.limit ?? 20);
    }),

  /** Get devices for a specific Safe Scan session */
  getSafeScanDevices: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      return drizzleDb!
        .select()
        .from(safeScanDevices)
        .where(eq(safeScanDevices.sessionId, input.sessionId))
        .orderBy(asc(safeScanDevices.ip));
    }),

  // ── OT Live Scanner (Integrated Fingerprinting & Risk Scoring) ─────────
  /** Trigger a full OT live scan (passive + active + fingerprinting) */
  startOtLiveScan: protectedProcedure
    .input(z.object({ subnet: z.string().optional() }).optional())
    .mutation(async ({ input }) => {
      if (getScanStatus() === "running") {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A scan is already running",
        });
      }

      // Rulăm în background, UI va primi evenimente prin WebSocket
      setImmediate(() => {
        runOtNetworkScan(input?.subnet).catch(err =>
          console.error("[OT Live Scanner] Error:", err)
        );
      });

      return { message: "OT Live Scan started", status: "running" };
    }),

  /** Get the latest results from the OT Live Scanner */
  getOtLiveScanResult: protectedProcedure.query(() => {
    return {
      status: getScanStatus(),
      lastScanAt: getLastScanAt(),
      devices: getLastScanResult(),
    };
  }),
});
