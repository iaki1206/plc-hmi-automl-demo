import { getDb } from "../db";
import { trafficLogs, incidents, hermesFacts } from "../../drizzle/schema";
import { desc, gt } from "drizzle-orm";
import { saveMemoryFact } from "./qdrantClient";
import { ENV } from "../_core/env";

/**
 * Runs periodically to scan the latest traffic logs and incidents
 * Uses Ollama to extract actionable facts/patterns and stores them.
 */
export async function extractPatternsInBackground() {
  console.log("[MemoryExtractor] Starting background pattern extraction...");

  try {
    const db = await getDb();
    if (!db) {
      console.log("[MemoryExtractor] Database not available.");
      return;
    }

    // 1. Fetch recent anomalies from traffic logs (last 50 anomalies)
    const recentAnomalies = await db
      .select()
      .from(trafficLogs)
      .where(gt(trafficLogs.anomalyScore, 0.7))
      .orderBy(desc(trafficLogs.timestamp))
      .limit(50);

    // 2. Fetch recent incidents
    const recentIncidents = await db
      .select()
      .from(incidents)
      .orderBy(desc(incidents.createdAt))
      .limit(5);

    if (recentAnomalies.length === 0 && recentIncidents.length === 0) {
      console.log(
        "[MemoryExtractor] No recent events to extract patterns from."
      );
      return;
    }

    // Build a summary prompt for Ollama
    const prompt = `
You are Hermes, an expert ICS security analyst. Analyze the following recent OT network anomalies and security incidents.
Extract 1-3 concise, factual patterns or behaviors observed in the data. Do not write a narrative.
Format each fact on a new line starting with "FACT:".

Recent Incidents:
${recentIncidents.map((i: any) => `- ${i.title} (Severity: ${i.severity}): ${i.description}`).join("\n")}

Recent Anomalies:
${recentAnomalies.map((a: any) => `- IP ${a.sourceIp} to ${a.destinationIp} Protocol: ${a.protocol} AnomalyScore: ${a.anomalyScore}`).join("\n")}
    `;

    const response = await fetch(`${ENV.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel,
        prompt: prompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to contact Ollama: ${response.statusText}`);
    }

    const result = await response.json();
    const responseText = result.response;

    // Parse facts
    const lines = responseText.split("\n");
    for (const line of lines) {
      if (line.trim().startsWith("FACT:")) {
        const factText = line.replace("FACT:", "").trim();

        // Save to Qdrant
        const vectorId = await saveMemoryFact(factText, {
          source: "background_pattern",
        });

        // Save to SQL Database
        await db.insert(hermesFacts).values({
          entityName: "OT Network Pattern",
          factText: factText,
          trustScore: 0.8, // Automated high trust
          sourceType: "traffic_pattern",
          sourceReference: vectorId || "unknown",
        });

        console.log(
          `[MemoryExtractor] Extracted and saved pattern: ${factText}`
        );
      }
    }
  } catch (err) {
    console.error("[MemoryExtractor] Extraction failed:", err);
  }
}
