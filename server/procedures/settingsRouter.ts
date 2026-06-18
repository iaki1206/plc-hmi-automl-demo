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

export const settingsInlineRouter = router({
    purgePolicies: router({
      list: protectedProcedure.query(async () => {
        return await db.getAllPurgePolicies();
      }),

      updateMany: adminProcedure
        .input(
          z.object({
            policies: z.array(
              z.object({
                datasetType: z.enum([
                  "traffic_logs",
                  "incident_logs",
                  "ingested_records",
                  "automl_sessions",
                  "experiment_runs",
                ]),
                enabled: z.boolean(),
                retentionDays: z.number().int().min(0).max(3650),
                maxRecordsEnabled: z.boolean(),
                maxRecords: z.number().int().min(0).max(50_000_000),
              })
            ),
          })
        )
        .mutation(async ({ input, ctx }) => {
          await db.upsertPurgePolicies(input.policies, ctx.user.id);
          return { success: true };
        }),

      listIngestedOverrides: protectedProcedure.query(async () => {
        return await db.getAllIngestedRecordsPurgeOverrides();
      }),

      upsertIngestedOverride: adminProcedure
        .input(
          z.object({
            datasetId: z.number().int().positive(),
            enabled: z.boolean(),
            retentionDays: z.number().int().min(0).max(3650),
            maxRecordsEnabled: z.boolean(),
            maxRecords: z.number().int().min(0).max(50_000_000),
          })
        )
        .mutation(async ({ input, ctx }) => {
          await db.upsertIngestedRecordsPurgeOverride(input, ctx.user.id);
          return { success: true };
        }),

      deleteIngestedOverride: adminProcedure
        .input(z.object({ datasetId: z.number().int().positive() }))
        .mutation(async ({ input }) => {
          await db.deleteIngestedRecordsPurgeOverride(input.datasetId);
          return { success: true };
        }),
    }),
  });
