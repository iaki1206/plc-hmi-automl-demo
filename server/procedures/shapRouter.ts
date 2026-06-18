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

export const shapInlineRouter = router({
    // Calculate SHAP values for feature importance
    calculateValues: protectedProcedure
      .input(
        z.object({
          X_train: z.array(z.array(z.number())),
          y_train: z.array(z.number()),
          X_explain: z.array(z.array(z.number())),
          feature_names: z.array(z.string()),
        })
      )
      .mutation(async ({ input }) => {
        return await shap.calculateSHAPValues(input);
      }),

    // Generate sample TRK25 data for SHAP demonstration
    sampleData: protectedProcedure
      .input(
        z.object({
          numSamples: z.number().default(500),
        })
      )
      .query(({ input }) => {
        const { X_train, y_train } = shap.generateSampleTRK25Data(
          input.numSamples
        );
        const feature_names = shap.getTRK25FeatureNames();
        return { X_train, y_train, feature_names };
      }),

    // Get TRK25 feature names
    featureNames: protectedProcedure.query(() => {
      return shap.getTRK25FeatureNames();
    }),
  });
