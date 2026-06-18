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

export const provenanceInlineRouter = router({
    // Get all provenance records, optionally filtered by modelTrainingId
    list: protectedProcedure
      .input(z.object({ modelTrainingId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) return [];
        const result = input?.modelTrainingId
          ? await drizzleDb.execute(
              sql`SELECT * FROM training_provenance WHERE modelTrainingId = ${input.modelTrainingId} ORDER BY trainedAt DESC LIMIT 200`
            )
          : await drizzleDb.execute(
              sql`SELECT * FROM training_provenance ORDER BY trainedAt DESC LIMIT 200`
            );
        const rows: any[] = Array.isArray(result[0])
          ? result[0]
          : Array.isArray(result)
            ? result
            : [];
        return rows;
      }),

    // Get the latest training run summary (most recent modelTrainingId)
    latestSummary: protectedProcedure.query(async () => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return null;
      try {
        const runResult = await drizzleDb.execute(
          sql`SELECT * FROM model_training ORDER BY startedAt DESC LIMIT 1`
        );
        const runs: any[] = Array.isArray((runResult as any)[0])
          ? (runResult as any)[0]
          : Array.isArray(runResult)
            ? (runResult as any)
            : [];
        if (!runs.length) return null;
        const run = runs[0];

        const provResult = await drizzleDb.execute(
          sql`SELECT * FROM training_provenance WHERE modelTrainingId = ${run.id} ORDER BY sourceType ASC`
        );
        const provRows: any[] = Array.isArray((provResult as any)[0])
          ? (provResult as any)[0]
          : Array.isArray(provResult)
            ? (provResult as any)
            : [];

        const totalRows = provRows.reduce(
          (s: number, r: any) => s + (r.rowCount ?? 0),
          0
        );
        const totalAttacks = provRows.reduce(
          (s: number, r: any) => s + (r.attackRows ?? 0),
          0
        );

        return {
          run,
          sources: provRows,
          totalRows,
          totalAttacks,
          haiSources: provRows.filter((r: any) => r.sourceType === "hai"),
          ingestedSources: provRows.filter(
            (r: any) => r.sourceType === "ingested"
          ),
        };
      } catch {
        return null;
      }
    }),
  });
