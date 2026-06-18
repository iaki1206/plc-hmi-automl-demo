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

export const thresholdsInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await db.getAllThresholdSettings();
    }),

    getByModule: protectedProcedure
      .input(z.object({ moduleType: z.enum(["TRK25", "VoltRuptor"]) }))
      .query(async ({ input }) => {
        return await db.getThresholdSettingsByModule(input.moduleType);
      }),

    create: protectedProcedure
      .input(
        z.object({
          moduleType: z.enum(["TRK25", "VoltRuptor", "Protocol"]),
          featureName: z.string(),
          warningThreshold: z.number().optional(),
          criticalThreshold: z.number().optional(),
          sensitivity: z.enum(["Low", "Medium", "High", "Custom"]).optional(),
          enabled: z.boolean().optional(),
          generateAlert: z.boolean().optional(),
          alertPriority: z
            .enum(["Low", "Medium", "High", "Critical"])
            .optional(),
          description: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return await db.createThresholdSetting({
          ...input,
          lastModifiedBy: ctx.user.id,
        });
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          warningThreshold: z.number().optional(),
          criticalThreshold: z.number().optional(),
          sensitivity: z.enum(["Low", "Medium", "High", "Custom"]).optional(),
          enabled: z.boolean().optional(),
          generateAlert: z.boolean().optional(),
          alertPriority: z
            .enum(["Low", "Medium", "High", "Critical"])
            .optional(),
          description: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        await db.updateThresholdSetting(id, {
          ...data,
          lastModifiedBy: ctx.user.id,
        });
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteThresholdSetting(input.id);
        return { success: true };
      }),
  });
