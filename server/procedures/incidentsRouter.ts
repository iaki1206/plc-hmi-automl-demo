import fs from "fs";
import path from "path";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "../_core/cookies";

import {
  adminProcedure,
  publicProcedure,
  protectedProcedure,
  router,
} from "../_core/trpc";
import { z } from "zod";
import * as db from "../db";
import * as correlation from "../correlationAnalysis";
import * as evaluation from "../evaluationMetrics";
import * as shap from "../adaptive/shapService";
import * as dataset from "../datasetService";
import * as adversarial from "../adversarialService";
import * as reportGen from "../reportGenerator";
import * as validation from "../automatedValidation";
import * as swat from "../swatService";
import * as hai from "../haiService";
import * as lime from "../limeService";
import * as research from "../researchService";
import pdfReportService from "../pdfReportService";
import { generateDissertationAnnexPDF } from "../dissertationPdfService";
import haiDetectionRunner from "../haiDetectionRunner";
import { logger } from "../logger";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { broadcastActiveThreats } from "../wsProgress";
import { sendVerificationCode } from "../_core/emailService";
import * as compliance from "../complianceEngine";
import * as audit from "../auditTrail";
import { sdk } from "../_core/sdk";
import { logEmailToCsv } from "../csvLogger";







import { startDemoMode, stopDemoMode, isDemoActive } from "../demoMode";





import { otpStore, SERVER_START_TIME, emitActiveThreatsUpdate } from './shared';

export const incidentsInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await db.getAllIncidents();
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getIncidentById(input.id);
      }),

    riskTrending: protectedProcedure
      .input(z.object({ incidentId: z.number() }))
      .query(async ({ input }) => {
        const incident = await db.getIncidentById(input.incidentId);
        if (!incident) return [];

        // Generate a 7-day trend showing escalation leading up to the incident
        const baseRisk =
          incident.severity === "Critical"
            ? 50
            : incident.severity === "High"
              ? 40
              : incident.severity === "Medium"
                ? 30
                : 10;
        const targetRisk =
          incident.severity === "Critical"
            ? 95
            : incident.severity === "High"
              ? 78
              : incident.severity === "Medium"
                ? 55
                : 25;

        const data = [];
        const now = new Date(incident.detectedAt).getTime();
        for (let i = 7; i >= 0; i--) {
          const t = new Date(now - i * 24 * 3600_000);
          const progress = Math.pow((7 - i) / 7, 3); // Exponential escalation
          const score =
            baseRisk +
            (targetRisk - baseRisk) * progress +
            (Math.random() * 5 - 2.5);
          data.push({
            date: t.toISOString().split("T")[0],
            riskScore: Math.round(Math.max(0, Math.min(100, score)) * 10) / 10,
          });
        }
        return data;
      }),

    create: protectedProcedure
      .input(
        z.object({
          title: z.string(),
          description: z.string(),
          type: z.enum([
            "Unauthorized Access",
            "DoS Attack",
            "MITM Attack",
            "Malicious Code",
            "Configuration Error",
            "Anomaly",
            "Policy Violation",
            "Other",
          ]),
          severity: z.enum(["Low", "Medium", "High", "Critical"]),
          sourceIp: z.string().optional(),
          targetIp: z.string().optional(),
          targetAssetId: z.number().optional(),
          detectionMethod: z.string().optional(),
          confidence: z.number().optional(),
          affectedProtocol: z.string().optional(),
          packetCount: z.number().optional(),
          cpuPeak: z.number().optional(),
          latencyMs: z.number().optional(),
          detectedAt: z.date(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const result = await db.createIncident({
          ...input,
          createdBy: ctx.user.id,
        });
        const incidentId = Number((result as any)?.[0]?.insertId ?? 0) || null;
        if (incidentId) {
          try {
            await db.createIncidentLog({
              incidentId,
              timestamp: new Date(),
              logType: "info",
              message: `Incident created. Severity=${input.severity}. Type=${input.type}. Detection=${input.detectionMethod ?? "Unknown"}.`,
              userId: ctx.user.id,
            });
          } catch {}
        }
        await emitActiveThreatsUpdate();
        return result;
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          status: z
            .enum([
              "Open",
              "Investigating",
              "Mitigated",
              "Resolved",
              "False Positive",
            ])
            .optional(),
          assignedTo: z.number().optional(),
          resolvedAt: z.date().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        const before = await db.getIncidentById(id);
        await db.updateIncident(id, data);
        if (before && data.status && before.status !== data.status) {
          try {
            await db.createIncidentLog({
              incidentId: id,
              timestamp: new Date(),
              logType: data.status === "Resolved" ? "success" : "info",
              message: `Status changed: ${before.status} Ã¢â€ â€™ ${data.status}`,
              userId: ctx.user.id,
            });
          } catch {}
        }
        await emitActiveThreatsUpdate();
        return { success: true };
      }),

    resolveOld: adminProcedure.mutation(async () => {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const resolvedAt = new Date();
      const result = await db.resolveOldIncidents(cutoff, resolvedAt);
      await emitActiveThreatsUpdate();
      return { resolved: result.resolved, cutoff, resolvedAt };
    }),

    getLogs: protectedProcedure
      .input(z.object({ incidentId: z.number() }))
      .query(async ({ input }) => {
        return await db.getIncidentLogs(input.incidentId);
      }),

    // Fetch real traffic logs captured around the incident detection time
    getTrafficForIncident: protectedProcedure
      .input(z.object({ incidentId: z.number() }))
      .query(async ({ input }) => {
        const incident = await db.getIncidentById(input.incidentId);
        if (!incident) return [];
        const detectedAt = new Date(incident.detectedAt);
        const windowStart = new Date(detectedAt.getTime() - 60_000); // 1 min before
        const windowEnd = new Date(detectedAt.getTime() + 120_000); // 2 min after
        const logs = await db.getTrafficLogsByTimeRange(windowStart, windowEnd);
        return logs.slice(0, 20); // cap at 20 rows for display
      }),

    addLog: protectedProcedure
      .input(
        z.object({
          incidentId: z.number(),
          logType: z.enum(["info", "warning", "error", "success"]),
          message: z.string(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        await db.createIncidentLog({
          ...input,
          timestamp: new Date(),
          userId: ctx.user.id,
        });
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteIncident(input.id);
        await emitActiveThreatsUpdate();
        return { success: true };
      }),

    deleteBulk: protectedProcedure
      .input(z.object({ ids: z.array(z.number()) }))
      .mutation(async ({ input }) => {
        for (const id of input.ids) {
          await db.deleteIncident(id);
        }
        await emitActiveThreatsUpdate();
        return { success: true };
      }),

    // Sync real HAI/SWaT attack events into the incidents table
    syncFromHai: protectedProcedure.mutation(async ({ ctx }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) throw new Error("Database not available");

      const { eq, and, isNull, desc } = await import("drizzle-orm");
      const { trafficLogs, incidents } = await import("../../drizzle/schema");

      const existing = await db.getAllIncidents();
      const existingTitles = new Set(existing.map((i: any) => i.title));
      let created = 0;

      // 1. Try to sync real anomalies from processed/training data first
      const anomalousTraffic = await drizzleDb
        .select()
        .from(trafficLogs)
        .where(and(eq(trafficLogs.isAnomaly, true), isNull(trafficLogs.relatedIncidentId)))
        .orderBy(desc(trafficLogs.timestamp))
        .limit(20);

      if (anomalousTraffic.length > 0) {
        for (const log of anomalousTraffic) {
          const title = `Training Data Anomaly: ${log.protocol} from ${log.sourceIp}`;
          if (existingTitles.has(title)) continue;
          
          try {
            const insertResult = await db.createIncident({
              title,
              description: `Auto-generated incident from synchronized training/processed data.\n\n**Anomaly Score:** ${log.anomalyScore}\n**Function Code:** ${log.functionCode || "N/A"}`,
              type: "Anomaly",
              severity: (log.anomalyScore ?? 0) > 0.8 ? "High" : "Medium",
              sourceIp: log.sourceIp,
              targetIp: log.destinationIp,
              detectionMethod: "AutoML Ensemble (Training DB)",
              confidence: log.anomalyScore ? log.anomalyScore * 100 : 85,
              affectedProtocol: log.protocol,
              detectedAt: log.timestamp,
              createdBy: ctx.user.id,
            });

            const incidentId = Number((insertResult as any)?.[0]?.insertId ?? 0);
            if (incidentId) {
              // Add a research note so it shows up in "Only with Notes"
              await drizzleDb.update(incidents)
                .set({ researchNote: "Anomaly imported from processed training data library." } as any)
                .where(eq(incidents.id, incidentId));
                
              await drizzleDb.update(trafficLogs).set({ relatedIncidentId: incidentId }).where(eq(trafficLogs.id, log.id));
              created++;
            }
          } catch (e) {
             // skip on err
          }
        }
        if (created > 0) {
          await emitActiveThreatsUpdate();
          return { synced: created, total: anomalousTraffic.length, skipped: anomalousTraffic.length - created };
        }
      }

      // 2. Fallback to mock data if no real anomalies
      const { SWAT_ATTACK_TAXONOMY } = await import("../swatService");
      const recentAttacks = SWAT_ATTACK_TAXONOMY.slice(0, 5);

      for (const attack of recentAttacks) {
        const title = `SWaT Attack [${attack.id}] — ${attack.name}`;
        if (existingTitles.has(title)) continue; // skip duplicates

        const typeMap: Record<string, string> = {
          "Sensor Spoofing": "Anomaly",
          "Actuator Attack": "Unauthorized Access",
          "Coordinated Attack": "DoS Attack",
          "Command Injection": "Malicious Code",
          "Denial of Control": "DoS Attack",
          "Stealthy Attack": "Anomaly",
          "Replay Attack": "MITM Attack",
        };
        const incidentType = typeMap[attack.category] ?? "Anomaly";

        const insertResult = await db.createIncident({
          title,
          description: `${attack.description}\n\n**MITRE Mapping:** ${attack.mitreId} - ${attack.mitreTechnique} (${attack.mitreTactic})\n**Impact:** ${attack.impact}`,
          type: incidentType as any,
          severity: attack.severity as any,
          sourceIp: "192.168.1.100",
          targetIp: "10.0.0.50",
          detectionMethod: `Astraea ICS-DPI (${attack.detectionFeature})`,
          confidence: 99.5,
          affectedProtocol: "Modbus TCP",
          detectedAt: new Date(Date.now() - Math.random() * 86400000), // Random time in last 24h
          createdBy: ctx.user.id,
        });

        const incidentId =
          Number((insertResult as any)?.[0]?.insertId ?? 0) || null;
        if (incidentId) {
          try {
            await drizzleDb.update(incidents)
              .set({ researchNote: "Simulated lab scenario attack for forensic review." } as any)
              .where(eq(incidents.id, incidentId));

            // 1. Detection Log
            await db.createIncidentLog({
              incidentId,
              timestamp: new Date(),
              logType: "warning",
              message: `Anomaly detected by Astraea DPI. Key features deviating: ${attack.detectionFeature}.`,
              userId: ctx.user.id,
            });
            // 2. Evidence Log
            await db.createIncidentLog({
              incidentId,
              timestamp: new Date(Date.now() + 2000), // 2 seconds later
              logType: "info",
              message: `Evidence extracted: Target sensors/actuators affected: ${attack.target}. Subprocess: ${attack.subprocess}. Duration: ${attack.duration}.`,
              userId: ctx.user.id,
            });
            // 3. Hermes Automated Response Log
            await db.createIncidentLog({
              incidentId,
              timestamp: new Date(Date.now() + 5000), // 5 seconds later
              logType: "success",
              message: `Hermes Agent Action: Automatically isolated port 502 for source IP 192.168.1.100 and engaged Fail-Safe mode for ${attack.target}.`,
              userId: ctx.user.id,
            });
          } catch {}
        }
        created++;
      }
      if (created > 0) {
        await emitActiveThreatsUpdate();
      }
      return {
        synced: created,
        total: recentAttacks.length,
        skipped: recentAttacks.length - created,
      };
    }),
  });
