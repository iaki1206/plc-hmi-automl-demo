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

export const modelsInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await db.getAllModelTraining();
    }),

    create: protectedProcedure
      .input(
        z.object({
          modelName: z.string(),
          version: z.string(),
          algorithm: z.string(),
          accuracy: z.number().optional(),
          precision: z.number().optional(),
          recall: z.number().optional(),
          f1Score: z.number().optional(),
          trainingDuration: z.number().optional(),
          datasetSize: z.number().optional(),
          status: z.enum(["Training", "Completed", "Failed"]),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return await db.createModelTraining({
          ...input,
          trainedBy: ctx.user.id,
        });
      }),

    updateStatus: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          status: z.enum(["Training", "Completed", "Failed"]),
          accuracy: z.number().optional(),
          precision: z.number().optional(),
          recall: z.number().optional(),
          f1Score: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await db.updateModelTraining(id, data);
        return { success: true };
      }),
  });
