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

export const evaluationInlineRouter = router({
    // Get binary classification metrics
    binaryMetrics: protectedProcedure
      .input(
        z.object({
          yTrue: z.array(z.number()),
          yPred: z.array(z.number()),
        })
      )
      .query(async ({ input }) => {
        return evaluation.calculateBinaryMetrics(input.yTrue, input.yPred);
      }),

    // Get multi-class metrics
    multiClassMetrics: protectedProcedure
      .input(
        z.object({
          yTrue: z.array(z.number()),
          yPred: z.array(z.number()),
          numClasses: z.number(),
        })
      )
      .query(async ({ input }) => {
        return evaluation.calculateMultiClassMetrics(
          input.yTrue,
          input.yPred,
          input.numClasses
        );
      }),

    // Get confusion matrix
    confusionMatrix: protectedProcedure
      .input(
        z.object({
          yTrue: z.array(z.number()),
          yPred: z.array(z.number()),
          labels: z.array(z.string()),
        })
      )
      .query(async ({ input }) => {
        return evaluation.calculateConfusionMatrix(
          input.yTrue,
          input.yPred,
          input.labels
        );
      }),

    // Get ROC curve for binary classification
    rocCurve: protectedProcedure
      .input(
        z.object({
          yTrue: z.array(z.number()),
          yScore: z.array(z.number()),
        })
      )
      .query(async ({ input }) => {
        return evaluation.calculateROCCurve(input.yTrue, input.yScore);
      }),

    // Get multi-class ROC curves
    multiClassROC: protectedProcedure
      .input(
        z.object({
          yTrue: z.array(z.number()),
          yScore: z.array(z.array(z.number())),
          labels: z.array(z.string()),
        })
      )
      .query(async ({ input }) => {
        return evaluation.calculateMultiClassROC(
          input.yTrue,
          input.yScore,
          input.labels
        );
      }),

    // Generate sample evaluation data for demonstration
    sampleData: protectedProcedure
      .input(
        z.object({
          dataset: z
            .enum(["kddcup99", "nsl-kdd", "cicids2017", "swat", "hai"])
            .default("kddcup99"),
          numSamples: z.number().default(2000),
        })
      )
      .query(async ({ input }) => {
        return evaluation.generateDatasetSampleData(
          input.dataset,
          input.numSamples
        );
      }),
  });
