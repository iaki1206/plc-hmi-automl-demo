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

export const experimentsInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await db.getAllExperiments();
    }),

    listRuns: protectedProcedure
      .input(z.object({ experimentId: z.string() }))
      .query(async ({ input }) => {
        const experiment = await db.getExperimentByExperimentId(
          input.experimentId
        );
        if (!experiment) return [];
        return await db.getExperimentRunsByExperimentDbId(experiment.id);
      }),

    listAllRuns: protectedProcedure.query(async () => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return [];
      const result = (await drizzleDb.execute(
        `SELECT r.*, e.experimentId as experimentId, e.title as experimentTitle
         FROM experiment_runs r
         JOIN experiments e ON e.id = r.experimentDbId
         ORDER BY r.createdAt DESC
         LIMIT 500`
      )) as any;
      const rows: any[] = Array.isArray(result[0])
        ? result[0]
        : Array.isArray(result)
          ? result
          : [];
      return rows;
    }),

    addRun: protectedProcedure
      .input(
        z.object({
          experimentId: z.string(),
          experimentTitle: z.string().optional(),
          experimentDescription: z.string().optional(),
          sourceType: z.string(),
          automlSessionId: z.number().optional(),
          ingestedDatasetId: z.number().optional(),
          runId: z.string().optional(),
          runName: z.string().optional(),
          moduleType: z.enum(["TRK25", "VoltRuptor", "Combined"]).optional(),
          algorithm: z.string().optional(),
          datasetName: z.string().optional(),
          datasetHash: z.string().optional(),
          totalSamples: z.number().optional(),
          normalSamples: z.number().optional(),
          anomalySamples: z.number().optional(),
          accuracy: z.number().optional(),
          precision: z.number().optional(),
          recall: z.number().optional(),
          f1Score: z.number().optional(),
          rocAuc: z.number().optional(),
          falsePositiveRate: z.number().optional(),
          metricsJson: z.string().optional(),
          configJson: z.string().optional(),
          artifactsJson: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) throw new Error("Database unavailable");

        let experiment = await db.getExperimentByExperimentId(
          input.experimentId
        );
        if (!experiment) {
          const created = await db.createExperiment({
            experimentId: input.experimentId,
            title: input.experimentTitle ?? input.experimentId,
            description: input.experimentDescription ?? null,
            createdBy: ctx.user.id,
          });
          experiment = await db.getExperimentByExperimentId(input.experimentId);
          if (!experiment) {
            return {
              experimentDbId: created.id,
              runDbId: null as number | null,
              created: false,
            };
          }
        }

        if (input.sourceType === "automl_session" && input.automlSessionId) {
          const existing = (await drizzleDb.execute(
            sql`SELECT id FROM experiment_runs WHERE experimentDbId = ${experiment.id} AND automlSessionId = ${input.automlSessionId} LIMIT 1`
          )) as any;
          const existingRows: any[] = Array.isArray(existing[0])
            ? existing[0]
            : Array.isArray(existing)
              ? existing
              : [];
          if (existingRows.length) {
            return {
              experimentDbId: experiment.id,
              runDbId: existingRows[0].id as number,
              created: false,
            };
          }
        }

        if (
          input.sourceType === "ingested_dataset" &&
          input.ingestedDatasetId
        ) {
          const existing = (await drizzleDb.execute(
            sql`SELECT id FROM experiment_runs WHERE experimentDbId = ${experiment.id} AND ingestedDatasetId = ${input.ingestedDatasetId} LIMIT 1`
          )) as any;
          const existingRows: any[] = Array.isArray(existing[0])
            ? existing[0]
            : Array.isArray(existing)
              ? existing
              : [];
          if (existingRows.length) {
            return {
              experimentDbId: experiment.id,
              runDbId: existingRows[0].id as number,
              created: false,
            };
          }
        }

        const createdRun = await db.addExperimentRun({
          experimentDbId: experiment.id,
          sourceType: input.sourceType,
          automlSessionId: input.automlSessionId ?? null,
          ingestedDatasetId: input.ingestedDatasetId ?? null,
          runId: input.runId ?? null,
          runName: input.runName ?? null,
          moduleType: input.moduleType ?? null,
          algorithm: input.algorithm ?? null,
          datasetName: input.datasetName ?? null,
          datasetHash: input.datasetHash ?? null,
          totalSamples: input.totalSamples ?? 0,
          normalSamples: input.normalSamples ?? 0,
          anomalySamples: input.anomalySamples ?? 0,
          accuracy: input.accuracy ?? null,
          precision: input.precision ?? null,
          recall: input.recall ?? null,
          f1Score: input.f1Score ?? null,
          rocAuc: input.rocAuc ?? null,
          falsePositiveRate: input.falsePositiveRate ?? null,
          metricsJson: input.metricsJson ?? null,
          configJson: input.configJson ?? null,
          artifactsJson: input.artifactsJson ?? null,
          createdBy: ctx.user.id,
        });

        try {
          await drizzleDb.execute(
            sql`UPDATE experiments SET version = version + 1 WHERE id = ${experiment.id}`
          );
        } catch {}

        return {
          experimentDbId: experiment.id,
          runDbId: createdRun.id,
          created: true,
        };
      }),

    // Create a new named experiment (used by DataIngestion.tsx and Experiments.tsx)
    create: protectedProcedure
      .input(
        z.object({
          name: z.string(),
          description: z.string().optional(),
          datasetTag: z.string().optional(),
          notes: z.string().optional(),
          configSnapshot: z.record(z.string(), z.unknown()).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const experimentId =
          input.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || `exp-${Date.now()}`;
        let existing = await db.getExperimentByExperimentId(experimentId);
        if (!existing) {
          await db.createExperiment({
            experimentId,
            title: input.name,
            description: input.description ?? input.notes ?? null,
            createdBy: ctx.user.id,
          });
          existing = await db.getExperimentByExperimentId(experimentId);
        }
        if (!existing)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create experiment",
          });
        return { id: existing.id, experimentId, name: input.name };
      }),

    // Get a single experiment by DB id
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "DB unavailable",
          });
        const result = (await drizzleDb.execute(
          sql`SELECT * FROM experiments WHERE id = ${input.id} LIMIT 1`
        )) as any;
        const rows: any[] = Array.isArray(result[0])
          ? result[0]
          : Array.isArray(result)
            ? result
            : [];
        if (!rows.length)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Experiment not found",
          });
        return rows[0];
      }),

    // Delete an experiment and its runs
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "DB unavailable",
          });
        await drizzleDb.execute(
          sql`DELETE FROM experiment_runs WHERE experimentDbId = ${input.id}`
        );
        await drizzleDb.execute(
          sql`DELETE FROM experiments WHERE id = ${input.id}`
        );
        return { success: true };
      }),

    // Seed HAI 21.03 baseline experiment
    seedHaiExperiment: protectedProcedure.mutation(async ({ ctx }) => {
      const experimentId = "hai-21-03-baseline";
      let existing = await db.getExperimentByExperimentId(experimentId);
      if (!existing) {
        await db.createExperiment({
          experimentId,
          title: "HAI 21.03 â€” Baseline",
          description: "Reference experiment using the HAI 21.03 ICS dataset",
          createdBy: ctx.user.id,
        });
        existing = await db.getExperimentByExperimentId(experimentId);
      }
      if (!existing)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to seed HAI experiment",
        });
      const runCheck = await db.getExperimentRunsByExperimentDbId(existing.id);
      if (runCheck.length === 0) {
        await db.addExperimentRun({
          experimentDbId: existing.id,
          sourceType: "hai",
          runName: "HAI 21.03 â€” Random Forest",
          moduleType: "TRK25",
          algorithm: "Random Forest",
          datasetName: "HAI 21.03",
          totalSamples: 47580,
          normalSamples: 41358,
          anomalySamples: 6222,
          accuracy: 0.9948,
          precision: 0.8182,
          recall: 0.9,
          f1Score: 0.8571,
          rocAuc: 0.9453,
          falsePositiveRate: 0.0012,
          createdBy: ctx.user.id,
        });
      }
      return { seeded: true, experimentId };
    }),

    // Export experiment manifest as JSON
    exportManifest: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb)
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "DB unavailable",
          });
        const expResult = (await drizzleDb.execute(
          sql`SELECT * FROM experiments WHERE id = ${input.id} LIMIT 1`
        )) as any;
        const expRows: any[] = Array.isArray(expResult[0])
          ? expResult[0]
          : Array.isArray(expResult)
            ? expResult
            : [];
        if (!expRows.length)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Experiment not found",
          });
        const exp = expRows[0];
        const runsResult = (await drizzleDb.execute(
          sql`SELECT * FROM experiment_runs WHERE experimentDbId = ${input.id} ORDER BY createdAt ASC`
        )) as any;
        const runs: any[] = Array.isArray(runsResult[0])
          ? runsResult[0]
          : Array.isArray(runsResult)
            ? runsResult
            : [];
        const manifest = {
          experiment: exp,
          runs,
          exportedAt: new Date().toISOString(),
          version: "1.0",
        };
        return {
          manifest: JSON.stringify(manifest, null, 2),
          filename: `experiment-${input.id}-manifest.json`,
        };
      }),
  });
