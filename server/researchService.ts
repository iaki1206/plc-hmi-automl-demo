import * as db from "./db";
import { researchNotes, InsertResearchNote } from "../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { logger } from "./logger";

/**
 * Research Service (ClipPaper)
 *
 * Manages research notes, clipped snippets, and observations for ICS security analysts.
 * Allows users to "clip" findings into a persistent research notebook.
 */

export async function createNote(note: InsertResearchNote) {
  try {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) throw new Error("Database not available");

    logger.info(`[Research Service] Creating new research note: ${note.title}`);
    return await drizzleDb.insert(researchNotes).values({
      ...note,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } catch (err: any) {
    logger.error("[Research Service] createNote error:", err);
    throw err;
  }
}

export async function getNotes(userId?: number) {
  try {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return [];

    let query = drizzleDb
      .select()
      .from(researchNotes)
      .orderBy(desc(researchNotes.isPinned), desc(researchNotes.createdAt));

    if (userId) {
      // In a real multi-tenant app, we'd filter by userId
      // query = query.where(eq(researchNotes.createdBy, userId));
    }

    return await query;
  } catch (err: any) {
    logger.error("[Research Service] getNotes error:", err);
    return [];
  }
}

export async function deleteNote(id: number) {
  try {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return;

    logger.info(`[Research Service] Deleting research note ID: ${id}`);
    await drizzleDb.delete(researchNotes).where(eq(researchNotes.id, id));
  } catch (err: any) {
    logger.error("[Research Service] deleteNote error:", err);
    throw err;
  }
}

export async function togglePin(id: number, isPinned: boolean) {
  try {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return;

    await drizzleDb
      .update(researchNotes)
      .set({ isPinned, updatedAt: new Date() })
      .where(eq(researchNotes.id, id));
  } catch (err: any) {
    logger.error("[Research Service] togglePin error:", err);
    throw err;
  }
}
