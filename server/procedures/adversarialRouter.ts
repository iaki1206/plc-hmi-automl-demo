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

  // Simulate an attack profile and save to the dataset library
  simulateThreatProfile: protectedProcedure
    .input(
      z.object({
        profileId: z.enum(["sandworm", "xenotime", "stuxnet", "dragos"]),
      })
    )
    .mutation(async ({ input }) => {
      // 1. Fetch latest dataset
      const latest = await dataset.getLatestDataset();
      if (!latest) {
        throw new Error("No dataset available to run simulation. Please ingest a dataset first.");
      }

      // 2. Map profile to attack types
      let attackType: "fgsm" | "pgd" = "fgsm";
      let epsilon = 0.1;
      let numIter = 10;
      
      switch (input.profileId) {
        case "sandworm":
          attackType = "fgsm";
          epsilon = 0.15;
          break;
        case "xenotime":
          attackType = "pgd";
          epsilon = 0.2;
          numIter = 20;
          break;
        case "stuxnet":
          attackType = "pgd";
          epsilon = 0.05; // subtle but stealthy
          numIter = 40;
          break;
        case "dragos":
          attackType = "fgsm";
          epsilon = 0.3; // aggressive
          break;
      }

      // 3. Generate adversarial data
      const adversarialData = await adversarial.buildAdversarialDataFromDataset(
        latest.features,
        latest.labels,
        1000, 
        200
      );

      const request = {
        X_train: adversarialData.X_train,
        y_train: adversarialData.y_train,
        X_test: adversarialData.X_test,
        y_test: adversarialData.y_test,
        attack_type: attackType,
        epsilon,
        num_iter: numIter,
      };

      const result = await adversarial.generateAdversarialExamples(request);
      
      // 4. Save the X_adv (perturbed test data) as a new dataset
      const savedResult = await dataset.saveSimulatedDataset(
        result.X_adv,
        adversarialData.y_test,
        input.profileId
      );

      return {
        success: true,
        profileId: input.profileId,
        datasetId: savedResult.datasetId,
        message: `Generated ${savedResult.samplesProcessed} perturbed samples via ${attackType.toUpperCase()} attack.`,
      };
    }),
});
