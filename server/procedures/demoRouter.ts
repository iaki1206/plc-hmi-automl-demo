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

export const demoInlineRouter = router({
    // Load lab scenario â€” seed demo incidents and traffic for Reports/DataIngestion pages
    loadLabScenario: protectedProcedure.mutation(async ({ ctx }) => {
      // Seed a few demo incidents if none exist
      const existing = await db.getAllIncidents();
      const existingTitles = new Set(existing.map((i: any) => i.title));
      let seeded = 0;
      
      const scenarios = [
        {
          title: "Modbus Write Coil â€” Unauthorized Command",
          type: "MITM Attack" as const,
          severity: "High" as const,
          sourceIp: "192.168.1.101",
          targetIp: "10.0.0.50",
          affectedProtocol: "Modbus TCP",
        },
        {
          title: "DNP3 Replay Attack â€” Device Spoofing",
          type: "Unauthorized Access" as const,
          severity: "Critical" as const,
          sourceIp: "192.168.1.55",
          targetIp: "10.0.0.10",
          affectedProtocol: "DNP3",
        },
        {
          title: "EtherNet/IP Scan â€” Port Sweep Detected",
          type: "Anomaly" as const,
          severity: "Medium" as const,
          sourceIp: "192.168.2.20",
          targetIp: "10.0.0.100",
          affectedProtocol: "EtherNet/IP",
        },
      ];
      
      for (const s of scenarios) {
        if (!existingTitles.has(s.title)) {
          const insertResult = await db.createIncident({
            ...s,
            description: `Lab scenario: ${s.title}`,
            detectionMethod: "AutoML-Ensemble",
            confidence: 92,
            detectedAt: new Date(),
            createdBy: ctx.user.id,
          });
          
          const incidentId = Number((insertResult as any)?.[0]?.insertId ?? 0);
          if (incidentId) {
            const drizzleDb = await db.getDb();
            const { incidents } = await import("../../drizzle/schema");
            const { eq } = await import("drizzle-orm");
            await drizzleDb?.update(incidents)
              .set({ researchNote: "Demo lab scenario generated for forensic review." } as any)
              .where(eq(incidents.id, incidentId));
          }
          seeded++;
        }
      }
      
      return {
        seeded,
        message: `Lab scenario loaded â€” ${seeded} demo incident(s) created.`,
      };
    }),

    startDemoMode: protectedProcedure.mutation(async ({ ctx }) => {
      return await startDemoMode(ctx.user.id);
    }),

    stopDemoMode: protectedProcedure.mutation(async () => {
      return await stopDemoMode();
    }),

    isDemoModeActive: protectedProcedure.query(async () => {
      return { active: isDemoActive() };
    }),
  });
