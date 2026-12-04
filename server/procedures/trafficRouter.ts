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
import { getSensorConnectionStatus } from "../sensorTelemetry";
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

export const trafficInlineRouter = router({
    sensorStatus: publicProcedure.query(() => getSensorConnectionStatus()),
    sensorRecent: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).default(50) }))
      .query(async ({ input }) => db.getRecentSensorTrafficLogs(input.limit)),
    recent: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getRecentTrafficLogs(input.limit);
      }),

    anomalous: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getAnomalousTraffic(input.limit);
      }),

    create: protectedProcedure
      .input(
        z.object({
          timestamp: z.date(),
          sourceIp: z.string(),
          destinationIp: z.string(),
          sourcePort: z.number().optional(),
          destinationPort: z.number().optional(),
          protocol: z.string(),
          functionCode: z.string().optional(),
          registerAddress: z.number().optional(),
          packetSize: z.number().optional(),
          isAnomaly: z.boolean().optional(),
          anomalyScore: z.number().optional(),
          relatedIncidentId: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        await db.createTrafficLog(input);
        return { success: true };
      }),
  });
