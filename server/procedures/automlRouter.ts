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

export const automlInlineRouter = router({
    getSessions: protectedProcedure.query(async () => {
      return await db.getAllAutomlSessions();
    }),

    getSession: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getAutomlSessionById(input.id);
      }),

    getActiveSession: protectedProcedure.query(async () => {
      return await db.getActiveAutomlSession();
    }),

    createSession: protectedProcedure
      .input(
        z.object({
          sessionName: z.string(),
          moduleType: z.enum(["TRK25", "VoltRuptor", "Combined"]),
          algorithm: z.enum([
            "Random Forest",
            "Isolation Forest",
            "One-Class SVM",
            "XGBoost",
            "LSTM",
            "Autoencoder",
            "Ensemble",
          ]),
          experimentId: z.string().optional(),
          runId: z.string().optional(),
          runName: z.string().optional(),
          datasetId: z.number().optional(),
          datasetName: z.string().optional(),
          datasetHash: z.string().optional(),
          codeVersion: z.string().optional(),
          configJson: z.string().optional(),
          notes: z.string().optional(),
          tags: z.string().optional(),
          learningRate: z.number().optional(),
          epochs: z.number().optional(),
          batchSize: z.number().optional(),
          trainTestSplit: z.number().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return await db.createAutomlSession({
          ...input,
          dataOrigin: "live",
          status: "Initializing",
          trainedBy: ctx.user.id,
          startedAt: new Date(),
        });
      }),

    updateSession: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          status: z
            .enum([
              "Initializing",
              "Collecting",
              "Training",
              "Validating",
              "Completed",
              "Failed",
            ])
            .optional(),
          totalSamples: z.number().optional(),
          normalSamples: z.number().optional(),
          anomalySamples: z.number().optional(),
          accuracy: z.number().optional(),
          precision: z.number().optional(),
          recall: z.number().optional(),
          f1Score: z.number().optional(),
          rocAuc: z.number().optional(),
          falsePositiveRate: z.number().optional(),
          currentEpoch: z.number().optional(),
          trainingLoss: z.number().optional(),
          validationLoss: z.number().optional(),
          trainingDuration: z.number().optional(),
          metricsJson: z.string().optional(),
          artifactsJson: z.string().optional(),
          notes: z.string().optional(),
          tags: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        if (data.status === "Completed" || data.status === "Failed") {
          (data as any).completedAt = new Date();
        }
        await db.updateAutomlSession(id, data);
        return { success: true };
      }),
  });
