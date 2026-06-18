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

export const correlationInlineRouter = router({
    // Get protocol correlation matrix
    matrix: protectedProcedure
      .input(z.object({ hoursBack: z.number().default(24) }))
      .query(async ({ input }) => {
        return await correlation.getCorrelationMatrix(input.hoursBack);
      }),

    // Get protocol correlation results
    correlations: protectedProcedure
      .input(z.object({ hoursBack: z.number().default(24) }))
      .query(async ({ input }) => {
        return await correlation.calculateProtocolCorrelations(input.hoursBack);
      }),

    // Detect coordinated attacks
    coordinatedAttacks: protectedProcedure
      .input(
        z.object({
          correlationThreshold: z.number().default(0.7),
          hoursBack: z.number().default(24),
        })
      )
      .query(async ({ input }) => {
        return await correlation.detectCoordinatedAttacks(
          input.correlationThreshold,
          input.hoursBack
        );
      }),

    // Trigger real OT/ICS data sync from CISA, NVD, CIRCL
    syncIcsData: protectedProcedure
      .input(z.object({ force: z.boolean().default(true) }))
      .mutation(async ({ input }) => {
        const { syncIcsRawData } = await import("../icsRawDataFetcher");
        return await syncIcsRawData(input.force);
      }),
  });
