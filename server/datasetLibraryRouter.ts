import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { indexDatasetMetadata } from "./memory/qdrantClient";
import { z } from "zod";
import { exec } from "child_process";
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
        defaultSize: "4.5 MB",
      },
      Blaq_0: {
        name: "Blaq Botnet",
        desc: "IoT malware network traffic captures",
        tags: ["IoT", "Malware"],
        defaultSize: "104 MB",
      },
      CISS: {
        name: "CISS Power Grid",
        desc: "SCADA Power Grid testbed data",
        tags: ["ICS", "Power"],
        defaultSize: "1.2 GB",
      },
      EPIC: {
        name: "EPIC Power Generation",
        desc: "Electric Power Generation Dataset",
        tags: ["ICS", "Power"],
        defaultSize: "259 MB",
      },
      IoT: {
        name: "IoT Network Captures",
        desc: "General IoT Network Traffic",
        tags: ["IoT", "Network"],
        defaultSize: "3.3 GB",
      },
      Swat: {
        name: "SWaT Water Treatment",
        desc: "Singapore Water Trust dataset (Full)",
        tags: ["ICS", "Water"],
        defaultSize: "7.9 GB",
      },
      WADI: {
        name: "WADI Water Distribution",
        desc: "Water Distribution (WADI) dataset",
        tags: ["ICS", "Water"],
        defaultSize: "1.7 GB",
      },
    };

    const datasets = [];

    // Always push the main datasets
    for (const key of Object.keys(metadataMap)) {
      const isLocal = fs.existsSync(path.join(datasetDir, key));
      datasets.push({
        id: key,
        name: metadataMap[key].name,
        description: metadataMap[key].desc,
        size: isLocal ? "Available Locally" : metadataMap[key].defaultSize,
        tags: metadataMap[key].tags,
        status: isLocal ? "Local" : "Condensing (Cloud)",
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
              existing.status = "Local";
              existing.size = (row as any).totalRows + " rows (DB)";
            } else {
              datasets.push({
                id: filename,
                name: filename,
                description: "Ingested from Docker Importer",
                size: (row as any).totalRows + " rows (DB)",
                tags: ["ICS", "Ingested"],
                status: "Local",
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
        status: isSwatReady ? "Local" : "Condensing (Cloud)",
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
        status: isIotReady ? "Local" : "Condensing (Cloud)",
      });
    }

    return datasets;
  }),

  indexLibrary: protectedProcedure.mutation(async () => {
    const metadataMap: Record<string, any> = {
      Batadal: { name: "BATADAL Water System", desc: "Cyber-Physical Water Distribution Dataset", tags: ["ICS", "Water"] },
      Blaq_0: { name: "Blaq Botnet", desc: "IoT malware network traffic captures", tags: ["IoT", "Malware"] },
      CISS: { name: "CISS Power Grid", desc: "SCADA Power Grid testbed data", tags: ["ICS", "Power"] },
      EPIC: { name: "EPIC Power Generation", desc: "Electric Power Generation Dataset", tags: ["ICS", "Power"] },
      IoT: { name: "IoT Network Captures", desc: "General IoT Network Traffic", tags: ["IoT", "Network"] },
      Swat: { name: "SWaT Water Treatment", desc: "Singapore Water Trust dataset (Full)", tags: ["ICS", "Water"] },
      WADI: { name: "WADI Water Distribution", desc: "Water Distribution (WADI) dataset", tags: ["ICS", "Water"] },
    };
    
    let count = 0;
    for (const [id, ds] of Object.entries(metadataMap)) {
      const text = `Dataset: ${ds.name}\nDescription: ${ds.desc}\nTags: ${ds.tags.join(", ")}`;
      await indexDatasetMetadata(id, text, ds);
      count++;
    }
    return { success: true, indexed: count };
  }),

  download: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => {
      try {
        const datasetDir = path.join(process.cwd(), "datasets");
        if (!fs.existsSync(datasetDir)) {
          fs.mkdirSync(datasetDir, { recursive: true });
        }

        // Simulate initial download delay
        await new Promise(resolve => setTimeout(resolve, 1500));

        if (input.id === "swat-mini") {
          fs.writeFileSync(path.join(datasetDir, "swat-mini.csv"), "hostinger mock data");
        } else if (input.id === "iot-mini") {
          fs.writeFileSync(path.join(datasetDir, "iot-mini.csv"), "hostinger mock data");
        } else {
          const targetDir = path.join(datasetDir, input.id);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
            fs.writeFileSync(path.join(targetDir, "data.csv"), "hostinger mock data");
          }
        }

        return { success: true };
      } catch (e) {
        console.error("[Download] rsync failed:", e);
        throw new Error("Download failed");
      }
    }),

  deleteDataset: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const { id } = input;

      // 1. Delete from local filesystem if it exists
      const targetDir = path.join(process.cwd(), "datasets", id);
      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      
      // Also handle mini-files
      const miniFile = path.join(process.cwd(), "datasets", `${id}.csv`);
      if (fs.existsSync(miniFile)) {
        fs.unlinkSync(miniFile);
      }

      // 2. Delete from database if it's an ingested dataset
      try {
        const { getDb } = await import("./db");
        const { sql } = await import("drizzle-orm");
        const db = await getDb();
        if (db) {
          await db.execute(
            sql`DELETE FROM ingested_datasets WHERE filename = ${id}`
          );
        }
      } catch (err) {
        console.error("Failed to delete dataset from DB:", err);
      }

      return { success: true };
    }),
});
