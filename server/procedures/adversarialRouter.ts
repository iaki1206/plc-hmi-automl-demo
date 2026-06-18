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

export const adversarialInlineRouter = router({
    // Generate adversarial examples
    generateAttack: protectedProcedure
      .input(
        z.object({
          attack_type: z.enum(["fgsm", "pgd"]),
          epsilon: z.number().min(0).max(1),
          alpha: z.number().optional(),
          num_iter: z.number().optional(),
          use_sample_data: z.boolean().optional(),
        })
      )
      .mutation(async ({ input }) => {
        // Generate or use provided dataset
        const resolvedData = input.use_sample_data
          ? adversarial.generateSampleAdversarialData(500, 100)
          : await (async () => {
              const latest = await dataset.getLatestDataset();
              if (!latest) {
                throw new Error(
                  "No dataset uploaded. Upload a dataset or set use_sample_data=true."
                );
              }
              return adversarial.buildAdversarialDataFromDataset(
                latest.features,
                latest.labels,
                500,
                100
              );
            })();

        const request = {
          X_train: resolvedData.X_train,
          y_train: resolvedData.y_train,
          X_test: resolvedData.X_test,
          y_test: resolvedData.y_test,
          attack_type: input.attack_type,
          epsilon: input.epsilon,
          alpha: input.alpha,
          num_iter: input.num_iter,
        };

        return await adversarial.generateAdversarialExamples(request);
      }),

    // Get sample data for testing
    getSampleData: protectedProcedure.query(() => {
      return adversarial.generateSampleAdversarialData(100, 20);
    }),
  });
