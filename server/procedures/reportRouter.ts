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

export const reportInlineRouter = router({
    // Generate comparative analysis report
    generateReport: protectedProcedure
      .input(
        z.object({
          use_sample_data: z.boolean().optional(),
        })
      )
      .mutation(async ({ input }) => {
        // Use sample data for demonstration
        const reportData = reportGen.generateSampleReportData();
        const markdownContent = reportGen.generateMarkdownReport(reportData);
        const csvContent = reportGen.generateCSVReport(reportData);

        return {
          markdown: markdownContent,
          csv: csvContent,
          data: reportData,
          generated_at: new Date().toISOString(),
        };
      }),

    // Get sample report data
    getSampleData: protectedProcedure.query(() => {
      return reportGen.generateSampleReportData();
    }),
  });
