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

export const datasetImporterInlineRouter = router({
    listDatasets: protectedProcedure.query(async () => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return [];
      try {
        const { ingestedDatasets } = await import("../../drizzle/schema");
        const { desc } = await import("drizzle-orm");
        return await drizzleDb
          .select()
          .from(ingestedDatasets)
          .orderBy(desc(ingestedDatasets.uploadedAt))
          .limit(20);
      } catch (err) {
        return [];
      }
    }),

    getRecords: protectedProcedure
      .input(
        z.object({
          datasetId: z.number().optional(),
          limit: z.number().default(20),
          offset: z.number().default(0),
          attackOnly: z.boolean().optional(),
        })
      )
      .query(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) return { rows: [], total: 0 };
        try {
          const { ingestedRecords } = await import("../../drizzle/schema");
          const { eq, and, desc } = await import("drizzle-orm");
          const conditions = [];
          if (input.datasetId)
            conditions.push(eq(ingestedRecords.datasetId, input.datasetId));
          if (input.attackOnly)
            conditions.push(eq(ingestedRecords.isAttack, true));
          const where = conditions.length > 0 ? and(...conditions) : undefined;
          const rows = await drizzleDb
            .select()
            .from(ingestedRecords)
            .where(where)
            .orderBy(desc(ingestedRecords.timestamp))
            .limit(input.limit)
            .offset(input.offset);
          return { rows, total: rows.length };
        } catch (err) {
          return { rows: [], total: 0 };
        }
      }),

    stats: protectedProcedure.query(async () => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb)
        return { totalDatasets: 0, totalRows: 0, totalAttackRows: 0 };
      try {
        const [result] = (await drizzleDb.execute(
          sql`SELECT COUNT(*) as totalDatasets, COALESCE(SUM(totalRows),0) as totalRows, COALESCE(SUM(attackRows),0) as totalAttackRows FROM ingested_datasets WHERE status='ready'`
        )) as any;
        const row = Array.isArray(result) ? result[0] : result;
        return {
          totalDatasets: Number(row?.totalDatasets ?? 0),
          totalRows: Number(row?.totalRows ?? 0),
          totalAttackRows: Number(row?.totalAttackRows ?? 0),
        };
      } catch (err) {
        return { totalDatasets: 0, totalRows: 0, totalAttackRows: 0 };
      }
    }),
  });
