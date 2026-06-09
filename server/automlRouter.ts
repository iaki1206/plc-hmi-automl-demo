import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { ENV } from "./_core/env";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import util from "util";
import { exec } from "child_process";
import { logger } from "./logger";

const execPromise = util.promisify(exec);

// Mapping of dataset names to their default remote URL paths
const DATASET_URL_MAP: Record<string, string> = {
  BATADAL: "Batadal/BATADAL_dataset04.csv", // A generic path, Hermes will adjust if needed
  SWaT: "Swat/SWaT_Dataset_Normal_v1.csv",
  WADI: "WADI/WADI_14days.csv",
  CISS: "CISS/CISS_dataset.csv",
  EPIC: "EPIC/EPIC_dataset.csv",
  IoT: "IoT/IoT_Network.csv",
  Blaq_0: "Blaq_0/Blaq_0.csv",
};

export const automlRouter = router({
  trainDataset: protectedProcedure
    .input(
      z.object({
        datasetName: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const { datasetName } = input;
      const tailscaleIp = "100.103.7.46:8080";
      const datasetPath =
        DATASET_URL_MAP[datasetName] || `${datasetName}/${datasetName}.csv`;
      const remoteUrl = `http://${tailscaleIp}/Resurse_10GB_Cloud/${datasetPath}`;

      logger.info(
        `[AutoML] Initiating training for ${datasetName}. Remote URL: ${remoteUrl}`
      );

      // 1. Ask Hermes to generate hyperparameters
      const prompt = `You are Hermes, an expert in ICS/OT anomaly detection.
We are training a Random Forest + Isolation Forest ensemble on the ${datasetName} dataset.
Based on your knowledge of the ${datasetName} ICS dataset, suggest the optimal hyperparameters.

Output ONLY a raw JSON object with the following schema, no markdown blocks, no explanations:
{
  "n_estimators": <int, e.g. 100>,
  "max_depth": <int, e.g. 10>,
  "contamination": <string, e.g. "auto" or a float like "0.05">
}
`;

      let n_estimators = 100;
      let max_depth = 10;
      let contamination = "auto";
      let codePreview = "";

      try {
        const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: ENV.hermesModel,
            prompt: prompt,
            stream: false,
            keep_alive: "24h"
          }),
        });

        if (!ollamaRes.ok) throw new Error("Ollama generation failed");

        const data = await ollamaRes.json();
        const cleaned = data.response.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        codePreview = cleaned;
        const params = JSON.parse(cleaned);
        
        n_estimators = params.n_estimators || 100;
        max_depth = params.max_depth || 10;
        contamination = params.contamination || "auto";
        
        logger.info(`[AutoML] Hermes suggested params: n=${n_estimators}, depth=${max_depth}, cont=${contamination}`);
      } catch (err) {
        logger.error(`[AutoML] Hermes hyperparameter generation failed, using defaults: ${err}`);
        codePreview = JSON.stringify({ n_estimators, max_depth, contamination });
      }

      const scriptsDir = path.join(process.cwd(), "scripts");
      const scriptPath = path.join(scriptsDir, `train-hai-model.py`);
      const outputPath = path.join(process.cwd(), "datasets", `${datasetName}_metrics.json`);

      // Try local path first
      let localCsv = path.join(process.cwd(), "datasets", datasetName, "data.csv");
      if (!fs.existsSync(localCsv)) {
          // If the user uploaded them manually to /datasets/Swat/SWaT_Dataset_Normal_v1.csv
          localCsv = path.join(process.cwd(), "datasets", datasetName, `${datasetName}.csv`);
      }
      
      const csvArg = fs.existsSync(localCsv) ? localCsv : remoteUrl;

      // 3. Execute the vectorized Python pipeline asynchronously
      const child = spawn("python", [
          scriptPath, 
          "--csv", csvArg, 
          "--output", outputPath,
          "--n_estimators", n_estimators.toString(),
          "--max_depth", max_depth.toString(),
          "--contamination", contamination.toString()
      ], {
        cwd: process.cwd(),
        detached: true,
        stdio: "ignore", 
      });

      child.on("error", (err) => {
        logger.error(`[AutoML] Failed to spawn python process: ${err.message}. Trying python3...`);
        const child3 = spawn("python3", [
            scriptPath, 
            "--csv", csvArg, 
            "--output", outputPath,
            "--n_estimators", n_estimators.toString(),
            "--max_depth", max_depth.toString(),
            "--contamination", contamination.toString()
        ], {
          cwd: process.cwd(),
          detached: true,
          stdio: "ignore",
        });
        child3.on("error", (err3) => {
           logger.error(`[AutoML] Failed to spawn python3 process: ${err3.message}`);
        });
        child3.unref();
      });

      child.unref();

      return {
        success: true,
        message: `Optimized Agentic training started for ${datasetName}`,
        scriptPath: scriptPath,
        codePreview: codePreview,
      };
    }),

  quantizeEdge: protectedProcedure
    .input(
      z.object({
        modelPath: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const scriptPath = path.join(
        process.cwd(),
        "neoagent",
        "quantize_model.py"
      );
      try {
        const { stdout } = await execPromise(
          `python ${scriptPath} ${input.modelPath || ""}`
        );
        return JSON.parse(stdout.trim());
      } catch (err: any) {
        logger.error("[Edge Quantize] Failed:", err);
        throw new Error("Quantization failed: " + err.message);
      }
    }),
});
