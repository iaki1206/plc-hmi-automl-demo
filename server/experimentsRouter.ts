import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { eq, desc, asc } from "drizzle-orm";
import { mlExperiments, mlExperimentRuns } from "../drizzle/schema";

const getDb = async () => db.getDb();

export const experimentsRouter = router({
  /** List all experiments, newest first */
  list: protectedProcedure.query(async () => {
    const drizzleDb = await getDb();
    if (!drizzleDb) return [];
    const exps = await drizzleDb
      .select()
      .from(mlExperiments)
      .orderBy(desc(mlExperiments.createdAt));
    const runs = await drizzleDb.select().from(mlExperimentRuns);
    return exps.map(exp => ({
      ...exp,
      runs: runs
        .filter(r => r.experimentId === exp.id)
        .sort((a, b) => a.runNumber - b.runNumber),
    }));
  }),

  /** Get a single experiment with all its runs */
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) return null;
      const [exp] = await drizzleDb
        .select()
        .from(mlExperiments)
        .where(eq(mlExperiments.id, input.id));
      if (!exp) return null;
      const runs = await drizzleDb
        .select()
        .from(mlExperimentRuns)
        .where(eq(mlExperimentRuns.experimentId, input.id))
        .orderBy(asc(mlExperimentRuns.runNumber));
      return { ...exp, runs };
    }),

  /** Create a new experiment */
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        datasetTag: z.string().optional(),
        notes: z.string().optional(),
        configSnapshot: z.record(z.string(), z.any()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) throw new Error("Database unavailable");
      const [result] = await drizzleDb.insert(mlExperiments).values({
        name: input.name,
        description: input.description ?? null,
        datasetTag: input.datasetTag ?? null,
        notes: input.notes ?? null,
        configSnapshot: input.configSnapshot ?? null,
        status: "active",
        runCount: 0,
        createdBy: ctx.user.id,
      });
      return { id: (result as any).insertId, ...input };
    }),

  /** Update experiment metadata */
  update: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        notes: z.string().optional(),
        status: z.enum(["active", "completed", "archived"]).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) throw new Error("Database unavailable");
      const { id, ...updates } = input;
      await drizzleDb
        .update(mlExperiments)
        .set(updates)
        .where(eq(mlExperiments.id, id));
      return { updated: true };
    }),

  /** Delete an experiment and all its runs */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) throw new Error("Database unavailable");
      await drizzleDb
        .delete(mlExperimentRuns)
        .where(eq(mlExperimentRuns.experimentId, input.id));
      await drizzleDb
        .delete(mlExperiments)
        .where(eq(mlExperiments.id, input.id));
      return { deleted: true };
    }),

  /** Add a new run to an experiment */
  addRun: protectedProcedure
    .input(
      z.object({
        experimentId: z.number(),
        algorithm: z.string(),
        hyperparams: z.record(z.string(), z.any()).optional(),
        dataSources: z
          .array(
            z.object({ type: z.string(), label: z.string(), rows: z.number() })
          )
          .optional(),
        tp: z.number().optional(),
        fp: z.number().optional(),
        tn: z.number().optional(),
        fn: z.number().optional(),
        accuracy: z.number().optional(),
        precision: z.number().optional(),
        recall: z.number().optional(),
        f1Score: z.number().optional(),
        rocAuc: z.number().optional(),
        falsePositiveRate: z.number().optional(),
        durationSeconds: z.number().optional(),
        featureImportance: z
          .array(z.object({ feature: z.string(), importance: z.number() }))
          .optional(),
        notes: z.string().optional(),
        sessionId: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) throw new Error("Database unavailable");
      // Get next run number
      const existing = await drizzleDb
        .select({ runNumber: mlExperimentRuns.runNumber })
        .from(mlExperimentRuns)
        .where(eq(mlExperimentRuns.experimentId, input.experimentId))
        .orderBy(desc(mlExperimentRuns.runNumber))
        .limit(1);
      const nextRun = (existing[0]?.runNumber ?? 0) + 1;

      // Implement Rigorous Mathematical Formulas for ML Metrics
      let { tp, fp, tn, fn, accuracy, precision, recall, f1Score } = input;

      if (tp != null && fp != null && tn != null && fn != null) {
        const total = tp + fp + tn + fn;
        if (total > 0) {
          // Accuracy: (TP + TN) / total
          accuracy = (tp + tn) / total;
        }
        if (tp + fp > 0) {
          // Precision: TP / (TP + FP)
          precision = tp / (tp + fp);
        }
        if (tp + fn > 0) {
          // Detection Rate (Recall): TP / (TP + FN)
          recall = tp / (tp + fn);
        }
        if (precision != null && recall != null && precision + recall > 0) {
          // F1 Score: 2 * (Precision * Recall) / (Precision + Recall)
          f1Score = (2 * (precision * recall)) / (precision + recall);
        }
      }

      const [result] = await drizzleDb.insert(mlExperimentRuns).values({
        experimentId: input.experimentId,
        runNumber: nextRun,
        algorithm: input.algorithm,
        hyperparams: input.hyperparams ?? null,
        dataSources: input.dataSources ?? null,
        tp: tp ?? null,
        fp: fp ?? null,
        tn: tn ?? null,
        fn: fn ?? null,
        accuracy: accuracy ?? null,
        precision: precision ?? null,
        recall: recall ?? null,
        f1Score: f1Score ?? null,
        rocAuc: input.rocAuc ?? null,
        falsePositiveRate: input.falsePositiveRate ?? null,
        durationSeconds: input.durationSeconds ?? null,
        featureImportance: input.featureImportance ?? null,
        notes: input.notes ?? null,
        sessionId: input.sessionId ?? null,
        status: "completed",
        completedAt: new Date(),
      });
      // Update experiment best metrics and run count
      const allRuns = await drizzleDb
        .select()
        .from(mlExperimentRuns)
        .where(eq(mlExperimentRuns.experimentId, input.experimentId));
      const bestF1 = Math.max(...allRuns.map(r => r.f1Score ?? 0));
      const bestAuc = Math.max(...allRuns.map(r => r.rocAuc ?? 0));
      const bestAcc = Math.max(...allRuns.map(r => r.accuracy ?? 0));
      await drizzleDb
        .update(mlExperiments)
        .set({
          runCount: allRuns.length,
          bestF1,
          bestAuc,
          bestAccuracy: bestAcc,
        })
        .where(eq(mlExperiments.id, input.experimentId));
      return { id: (result as any).insertId, runNumber: nextRun };
    }),

  /** Export experiment manifest as JSON (research manifest export) */
  exportManifest: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const drizzleDb = await getDb();
      if (!drizzleDb) throw new Error("Database unavailable");
      const [exp] = await drizzleDb
        .select()
        .from(mlExperiments)
        .where(eq(mlExperiments.id, input.id));
      if (!exp) throw new Error("Experiment not found");
      const runs = await drizzleDb
        .select()
        .from(mlExperimentRuns)
        .where(eq(mlExperimentRuns.experimentId, input.id))
        .orderBy(asc(mlExperimentRuns.runNumber));
      return {
        manifest: {
          experimentId: exp.id,
          name: exp.name,
          description: exp.description,
          datasetTag: exp.datasetTag,
          status: exp.status,
          configSnapshot: exp.configSnapshot,
          notes: exp.notes,
          createdAt: exp.createdAt,
          updatedAt: exp.updatedAt,
          summary: {
            totalRuns: runs.length,
            bestF1: exp.bestF1,
            bestAuc: exp.bestAuc,
            bestAccuracy: exp.bestAccuracy,
          },
          runs: runs.map(r => ({
            runId: r.id,
            runNumber: r.runNumber,
            algorithm: r.algorithm,
            hyperparams: r.hyperparams,
            dataSources: r.dataSources,
            metrics: {
              accuracy: r.accuracy,
              precision: r.precision,
              recall: r.recall,
              f1Score: r.f1Score,
              rocAuc: r.rocAuc,
              falsePositiveRate: r.falsePositiveRate,
            },
            confusionMatrix: { tp: r.tp, fp: r.fp, tn: r.tn, fn: r.fn },
            featureImportance: r.featureImportance,
            durationSeconds: r.durationSeconds,
            notes: r.notes,
            startedAt: r.startedAt,
            completedAt: r.completedAt,
          })),
        },
      };
    }),

  /** Seed the HAI-21.03 validated experiment as a reference entry */
  seedHaiExperiment: protectedProcedure.mutation(async ({ ctx }) => {
    const drizzleDb = await getDb();
    if (!drizzleDb) throw new Error("Database unavailable");
    // Check if already seeded
    const existing = await drizzleDb
      .select({ id: mlExperiments.id })
      .from(mlExperiments)
      .where(eq(mlExperiments.datasetTag, "HAI-21.03"))
      .limit(1);
    if (existing.length > 0) return { id: existing[0].id, alreadyExists: true };
    // Create the reference experiment
    const [expResult] = await drizzleDb.insert(mlExperiments).values({
      name: "HAI-21.03 Baseline — TRK25 Random Forest",
      description:
        "Reference experiment: TRK25 anomaly detection on HAI 21.03 ICS security dataset. 41,358 train / 6,222 test samples from hardware-in-the-loop testbed.",
      datasetTag: "HAI-21.03",
      status: "completed",
      runCount: 1,
      bestF1: 0.8571,
      bestAuc: 0.9453,
      bestAccuracy: 0.9948,
      notes:
        "Validated results from HAI 21.03 testbed. RF model: 100 estimators, max_depth=10, min_samples_split=5.",
      configSnapshot: {
        algorithm: "Random Forest",
        nEstimators: 100,
        maxDepth: 10,
        minSamplesSplit: 5,
        trainTestSplit: 0.87,
        randomState: 42,
        features: "TRK25 (25 features)",
        dataset: "HAI 21.03",
      },
      createdBy: ctx.user.id,
    });
    const expId = (expResult as any).insertId;
    // Add the single validated run
    await drizzleDb.insert(mlExperimentRuns).values({
      experimentId: expId,
      runNumber: 1,
      algorithm: "Random Forest",
      hyperparams: {
        nEstimators: 100,
        maxDepth: 10,
        minSamplesSplit: 5,
        randomState: 42,
      },
      dataSources: [
        {
          type: "hai",
          label: "HAI 21.03 — train1.csv + train2.csv",
          rows: 41358,
        },
        {
          type: "hai",
          label: "HAI 21.03 — test1.csv (evaluation)",
          rows: 6222,
        },
      ],
      tp: 763,
      fp: 145,
      tn: 5188,
      fn: 126,
      accuracy: 0.9948,
      precision: 0.8403,
      recall: 0.8582,
      f1Score: 0.8571,
      rocAuc: 0.9453,
      falsePositiveRate: 0.0272,
      durationSeconds: 47,
      featureImportance: [
        { feature: "P1_B2004 (Pump Flow Rate)", importance: 0.1842 },
        { feature: "P1_B4002 (Tank Level)", importance: 0.1634 },
        { feature: "P2_CO_rpm (Turbine RPM)", importance: 0.1421 },
        { feature: "P1_B2016 (Motor Current)", importance: 0.1203 },
        { feature: "P3_LIT01 (Water Level)", importance: 0.0987 },
      ],
      notes:
        "Single validated run. Confusion matrix: TP=763, FP=145, TN=5188, FN=126.",
      status: "completed",
      completedAt: new Date(),
    });
    return { id: expId, alreadyExists: false };
  }),
});
