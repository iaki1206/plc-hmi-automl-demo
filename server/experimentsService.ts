import { eq, desc } from "drizzle-orm";
import { getDb } from "./db";
import {
  experiments,
  InsertExperiment,
  experimentRuns,
  automlSessions,
} from "../drizzle/schema";

export async function getAllExperiments() {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(experiments)
    .orderBy(desc(experiments.createdAt));
}

export async function getExperimentById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const res = await db
    .select()
    .from(experiments)
    .where(eq(experiments.id, id))
    .limit(1);
  return res.length > 0 ? res[0] : null;
}

export async function createExperiment(data: InsertExperiment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(experiments).values(data);
  return result;
}

export async function getExperimentRuns(experimentDbId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(experimentRuns)
    .where(eq(experimentRuns.experimentDbId, experimentDbId))
    .orderBy(desc(experimentRuns.createdAt));
}

export async function getExperimentSessions(experimentId: string) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(automlSessions)
    .where(eq(automlSessions.experimentId, experimentId))
    .orderBy(desc(automlSessions.createdAt));
}
