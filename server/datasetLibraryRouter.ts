import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { exec, spawn } from "child_process";
import util from "util";
import path from "path";
import fs from "fs";

const execPromise = util.promisify(exec);

export const datasetLibraryRouter = router({
  listAvailable: publicProcedure.query(async () => {
    const datasetDir = path.join(process.cwd(), "datasets");
    if (!fs.existsSync(datasetDir))
      fs.mkdirSync(datasetDir, { recursive: true });

    const metadataMap: Record<string, any> = {
      Batadal: {
        name: "BATADAL Water System",
        desc: "Cyber-Physical Water Distribution Dataset",
        tags: ["ICS", "Water"],
        defaultSize: "5.2 GB",
      },
      Blaq_0: {
        name: "Blaq Botnet",
        desc: "IoT malware network traffic captures",
        tags: ["IoT", "Malware"],
        defaultSize: "2.1 GB",
      },
      CISS: {
        name: "CISS Power Grid",
        desc: "SCADA Power Grid testbed data",
        tags: ["ICS", "Power"],
        defaultSize: "1.5 GB",
      },
      EPIC: {
        name: "EPIC Power Generation",
        desc: "Electric Power Generation Dataset",
        tags: ["ICS", "Power"],
        defaultSize: "3.8 GB",
      },
      IoT: {
        name: "IoT Network Captures",
        desc: "General IoT Network Traffic",
        tags: ["IoT", "Network"],
        defaultSize: "8.4 GB",
      },
      Swat: {
        name: "SWaT Water Treatment",
        desc: "Singapore Water Trust dataset (Full)",
        tags: ["ICS", "Water"],
        defaultSize: "14 GB",
      },
      WADI: {
        name: "WADI Water Distribution",
        desc: "Water Distribution (WADI) dataset",
        tags: ["ICS", "Water"],
        defaultSize: "10 GB",
      },
    };

    const datasets = [];

    // Always push the main datasets
    for (const key of Object.keys(metadataMap)) {
      const isLocal = fs.existsSync(path.join(datasetDir, key)) || fs.existsSync(path.join(datasetDir, `${key}.csv`));
      datasets.push({
        id: key,
        name: metadataMap[key].name,
        description: metadataMap[key].desc,
        size: isLocal ? "Available Locally" : metadataMap[key].defaultSize,
        tags: metadataMap[key].tags,
        status: isLocal ? "Ready" : "Condensing (Cloud)",
      });
    }

    // Check MySQL for actually ingested datasets (e.g. from Docker)
    try {
      const { getDb } = await import("./db");
      const { sql } = await import("drizzle-orm");
      const db = await getDb();
      if (db) {
        const [rows] = await db.execute(
          sql`SELECT filename, status, totalRows FROM ingested_datasets`
        );
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const filename = (row as any).filename;
            const existing = datasets.find((d) => filename.includes(d.id));
            if (existing) {
              existing.status = "Ready";
              existing.size = (row as any).totalRows + " rows (DB)";
            } else {
              datasets.push({
                id: filename,
                name: filename,
                description: "Ingested from Docker Importer",
                size: (row as any).totalRows + " rows (DB)",
                tags: ["ICS", "Ingested"],
                status: "Ready",
              });
            }
          }
        }
      }
    } catch (err) {
      // Ignore if table doesn't exist
    }

    // Add mini fallbacks if the user is on VPS without the heavy folders
    if (!fs.existsSync(path.join(datasetDir, "Swat"))) {
      const isSwatReady = fs.existsSync(path.join(datasetDir, "swat-mini.csv"));
      datasets.push({
        id: "swat-mini",
        name: "SWaT Water Treatment (Mini)",
        description:
          "A 10MB subset of Singapore Water Trust datasets, tailored for 1GB VPS limits.",
        size: "10.2 MB",
        tags: ["ICS", "Water", "A1-Attack"],
        status: isSwatReady ? "Ready" : "Condensing (Cloud)",
      });
    }

    if (!fs.existsSync(path.join(datasetDir, "IoT"))) {
      const isIotReady = fs.existsSync(path.join(datasetDir, "iot-mini.csv"));
      datasets.push({
        id: "iot-mini",
        name: "IoT Network Botnet (Mini)",
        description: "A 5MB sample of Mirai/Bashlite IoT traffic.",
        size: "5.1 MB",
        tags: ["IoT", "Mirai"],
        status: isIotReady ? "Ready" : "Condensing (Cloud)",
      });
    }

    return datasets.filter(d => d.status !== "Condensing (Cloud)");
  }),

  download: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => {
      const scriptPath = path.join(
        process.cwd(),
        "neoagent",
        "dataset_downloader.py"
      );
      try {
        const pythonCmd = process.platform === "win32" ? "python" : "python3";
        const child = spawn(pythonCmd, [scriptPath, input.id], {
          detached: true,
          stdio: "ignore",
        });
        child.unref();
        return { success: true };
      } catch (e) {
        throw new Error("Download failed: " + String(e));
      }
    }),

  getDownloadProgress: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input }) => {
      const progressPath = path.join(process.cwd(), "datasets", `${input.id}_progress.json`);
      if (fs.existsSync(progressPath)) {
        try {
          const content = fs.readFileSync(progressPath, "utf-8");
          const data = JSON.parse(content);
          if (data.status === "done" || data.progress === 100) {
            try {
              fs.unlinkSync(progressPath);
            } catch (e) {}
            return { progress: 100, status: "Ready" };
          }
          return { progress: data.progress || 0, status: data.status || "downloading" };
        } catch (e) {
          return { progress: 0, status: "unknown" };
        }
      }
      return { progress: -1, status: "not_started" };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => {
      try {
        const { getDb } = await import("./db");
        const { ingestedDatasets } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (db) {
          await db.delete(ingestedDatasets).where(eq(ingestedDatasets.filename, input.id));
        }
      } catch (err) {
        console.error("Failed to delete from DB", err);
      }

      try {
        const datasetPath = path.join(process.cwd(), "datasets", input.id);
        if (fs.existsSync(datasetPath)) {
          if (fs.statSync(datasetPath).isDirectory()) {
            fs.rmSync(datasetPath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(datasetPath);
          }
        }
      } catch (err) {
        console.error("Failed to delete local dataset file", err);
      }

      return { success: true };
    }),
});
