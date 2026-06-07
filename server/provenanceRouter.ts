import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";

export const provenanceRouter = router({
  // Get all provenance records, optionally filtered by modelTrainingId
  list: protectedProcedure
    .input(z.object({ modelTrainingId: z.number().optional() }).optional())
    .query(async ({ input }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return [];
      const where = input?.modelTrainingId
        ? `WHERE modelTrainingId = ${input.modelTrainingId}`
        : "";
      const result = (await drizzleDb.execute(
        `SELECT * FROM training_provenance ${where} ORDER BY trainedAt DESC LIMIT 200`
      )) as any;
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
    // Get most recent training run
    const runResult = (await drizzleDb.execute(
      "SELECT * FROM model_training ORDER BY createdAt DESC LIMIT 1"
    )) as any;
    const runs: any[] = Array.isArray(runResult[0])
      ? runResult[0]
      : Array.isArray(runResult)
        ? runResult
        : [];
    if (!runs.length) return null;
    const run = runs[0];

    // Get provenance for this run
    const provResult = (await drizzleDb.execute(
      `SELECT * FROM training_provenance WHERE modelTrainingId = ${run.id} ORDER BY sourceType ASC`
    )) as any;
    const provRows: any[] = Array.isArray(provResult[0])
      ? provResult[0]
      : Array.isArray(provResult)
        ? provResult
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
      ingestedSources: provRows.filter((r: any) => r.sourceType === "ingested"),
    };
  }),
});
