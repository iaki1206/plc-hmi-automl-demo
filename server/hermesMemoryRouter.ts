import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { searchMemory, searchDatasets } from "./memory/qdrantClient";
import { ENV } from "./_core/env";
import { logger } from "./logger";

export const hermesMemoryRouter = router({
  chatWithMemory: protectedProcedure
    .input(
      z.object({
        message: z.string(),
        history: z
          .array(z.object({ role: z.string(), content: z.string() }))
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const msg = input.message;

        // 1. Retrieve Semantic Context from Qdrant
        const searchResults = await searchMemory(msg, 3);
        const datasetResults = await searchDatasets(msg, 2);
        
        const contextFacts = searchResults
          .map((r: any) => `- ${r.payload?.text || ""}`)
          .join("\n");
          
        const datasetFacts = datasetResults
          .map((r: any) => `- Dataset: ${r.payload?.datasetId}\n  Info: ${r.payload?.text || ""}`)
          .join("\n");

        const allContext = [
          contextFacts ? `Memory Facts:\n${contextFacts}` : "",
          datasetFacts ? `Available ICS Datasets:\n${datasetFacts}` : ""
        ].filter(Boolean).join("\n\n");

        let response = "";
        let reasoning = "";
        const toolsUsed = ["searchMemory", "searchDatasets"];

        // 2. Query Ollama with Context
        if (allContext.trim().length > 0) {
          reasoning = `Found ${searchResults.length} memory facts and ${datasetResults.length} dataset records in Qdrant. Injecting context into LLM prompt.`;

          const prompt = `
You are Hermes, an autonomous AI Agent managing OT/ICS environments.
You must use the following Context (extracted from past network patterns, incidents, and available datasets) to inform your response.
If the context facts are irrelevant, ignore them and answer based on your general knowledge.

Context:
${allContext}

User Message:
${msg}
          `;

          const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: ENV.hermesModel,
              prompt: prompt,
              stream: false,
            }),
          });

          if (ollamaRes.ok) {
            const result = await ollamaRes.json();
            response = result.response;
          } else {
            response =
              "Error: I encountered an issue while communicating with my LLM core. Using static fallback.";
            reasoning = "Ollama communication failed.";
          }
        } else {
          reasoning =
            "No relevant past facts found in Memory. Replying based on generic heuristics.";
          // Fallback simple echo since we don't have memory for this
          response =
            "I have checked my memory banks, but I could not find any historical context related to your request. What else can I help you with?";
        }

        return {
          role: "assistant",
          content: response,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          reasoning,
          toolsUsed,
        };
      } catch (e: any) {
        logger.error("[HermesMemory] Error processing chat:", e);
        return {
          role: "assistant",
          content: "A critical error occurred while accessing Memory OS.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          reasoning: e.message || "Unknown error",
          toolsUsed: [],
        };
      }
    }),
});
