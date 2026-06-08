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

      // 1. Ask Hermes to generate the Python script
      const prompt = `You are Hermes, an expert in ICS/OT anomaly detection.
Write a Python script that trains an IsolationForest model on a dataset.
The dataset is located remotely at: ${remoteUrl}

Requirements for the Python script:
1. Try to download and stream the CSV using pandas: \`pd.read_csv("${remoteUrl}")\`.
2. Assume the dataset has numerical features and might have a label column like 'Normal/Attack' or 'Label' or 'Class' (drop it for training the Isolation Forest).
3. If \`pandas\` or \`scikit-learn\` or \`joblib\` are missing, use a try-except block to install them via \`subprocess.call(['pip', 'install', 'pandas', 'scikit-learn', 'joblib'])\` at the very beginning of the script.
4. Train an IsolationForest model.
5. Save the trained model to "scripts/${datasetName}_model.joblib".
6. Print out "TRAINING_COMPLETE" at the end of the script so we know it succeeded.

ONLY return the valid Python code. Do not wrap it in markdown blockquotes like \`\`\`python. Just the pure code.`;

      let generatedCode = "";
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

        if (!ollamaRes.ok) {
          throw new Error("Ollama generation failed");
        }

        const data = await ollamaRes.json();
        generatedCode = data.response
          .replace(/```python\n?/g, "")
          .replace(/```\n?/g, "")
          .trim();
        logger.info("[AutoML] Successfully generated Python code via Hermes.");
      } catch (err) {
        logger.error(`[AutoML] Hermes code generation error: ${err}`);
        throw new Error("Failed to generate code via Hermes");
      }

      // 2. Save the generated script
      const scriptsDir = path.join(process.cwd(), "scripts");
      if (!fs.existsSync(scriptsDir)) {
        fs.mkdirSync(scriptsDir, { recursive: true });
      }

      const scriptPath = path.join(scriptsDir, `automl_${datasetName}.py`);
      fs.writeFileSync(scriptPath, generatedCode, "utf8");

      // 3. Execute the script asynchronously
      // We don't await the full training here to avoid blocking the HTTP request for 10 minutes.
      // We start the process and return immediately.

      const child = spawn("python", [scriptPath], {
        cwd: process.cwd(),
        detached: true,
        stdio: "ignore", // Ignore stdout/err to let it run in background safely
      });

      child.on("error", (err) => {
        logger.error(`[AutoML] Failed to spawn python process: ${err.message}. Trying python3...`);
        // Fallback to python3
        const child3 = spawn("python3", [scriptPath], {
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
        message: `Agentic training started for ${datasetName}`,
        scriptPath: scriptPath,
        codePreview: generatedCode.substring(0, 300) + "...",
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
