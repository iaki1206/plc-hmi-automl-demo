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

export const voltRuptorInlineRouter = router({
    getEvents: protectedProcedure
      .input(z.object({ sessionId: z.string(), limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getVoltRuptorEventsBySession(
          input.sessionId,
          input.limit
        );
      }),

    getAttacks: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getVoltRuptorAttacks(input.limit);
      }),

    getStats: protectedProcedure.query(async () => {
      return await db.getVoltRuptorStats();
    }),

    createEvent: protectedProcedure
      .input(
        z.object({
          sessionId: z.string(),
          timestamp: z.date(),
          targetAssetId: z.number().optional(),
          targetIp: z.string(),
          targetProtocol: z.string(),
          commandType: z.enum([
            "Read Coil",
            "Read Register",
            "Write Coil",
            "Write Register",
            "Write Multiple",
            "Diagnostic",
            "Emergency Stop",
            "Restart",
            "Unknown",
          ]),
          functionCode: z.number().optional(),
          registerAddress: z.number().optional(),
          previousValue: z.number().optional(),
          newValue: z.number().optional(),
          valueChangeRate: z.number().optional(),
          attackType: z
            .enum([
              "Voltage Manipulation",
              "Setpoint Tampering",
              "Command Injection",
              "Response Spoofing",
              "Emergency Stop Abuse",
              "Register Overflow",
              "Timing Attack",
              "Replay Attack",
              "None",
            ])
            .optional(),
          riskLevel: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
          confidence: z.number().optional(),
          blocked: z.boolean().optional(),
          alertGenerated: z.boolean().optional(),
          incidentId: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        return await db.createVoltRuptorEvent(input);
      }),
  });
