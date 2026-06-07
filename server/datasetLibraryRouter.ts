import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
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
      },
      Blaq_0: {
        name: "Blaq Botnet",
        desc: "IoT malware network traffic captures",
        tags: ["IoT", "Malware"],
      },
      CISS: {
        name: "CISS Power Grid",
        desc: "SCADA Power Grid testbed data",
        tags: ["ICS", "Power"],
      },
      EPIC: {
        name: "EPIC Power Generation",
        desc: "Electric Power Generation Dataset",
        tags: ["ICS", "Power"],
      },
      IoT: {
        name: "IoT Network Captures",
        desc: "General IoT Network Traffic",
        tags: ["IoT", "Network"],
      },
      Swat: {
        name: "SWaT Water Treatment",
        desc: "Singapore Water Trust dataset (Full)",
        tags: ["ICS", "Water"],
      },
      WADI: {
        name: "WADI Water Distribution",
        desc: "Water Distribution (WADI) dataset",
        tags: ["ICS", "Water"],
      },
    };

    const datasets = [];

    // Check actual folders
    const items = fs.readdirSync(datasetDir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory() && metadataMap[item.name]) {
        datasets.push({
          id: item.name,
          name: metadataMap[item.name].name,
          description: metadataMap[item.name].desc,
          size: "Available Locally",
          tags: metadataMap[item.name].tags,
          status: "Ready",
        });
      }
    }

    // Add mini fallbacks if the user is on VPS without the heavy folders
    if (!datasets.find(d => d.id === "Swat")) {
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

    if (!datasets.find(d => d.id === "IoT")) {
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

    return datasets;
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
        await execPromise(`python ${scriptPath} ${input.id}`);
        return { success: true };
      } catch (e) {
        throw new Error("Download failed: " + String(e));
      }
    }),
});
