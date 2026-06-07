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

    const isSwatReady = fs.existsSync(path.join(datasetDir, "swat-mini.csv"));
    const isIotReady = fs.existsSync(path.join(datasetDir, "iot-mini.csv"));

    return [
      {
        id: "swat-mini",
        name: "SWaT Water Treatment",
        description:
          "A 10MB subset of Singapore Water Trust datasets, tailored for 1GB VPS limits.",
        size: "10.2 MB",
        tags: ["ICS", "Water", "A1-Attack"],
        status: isSwatReady ? "Ready" : "Condensing (Cloud)",
      },
      {
        id: "iot-mini",
        name: "IoT Network Botnet",
        description: "A 5MB sample of Mirai/Bashlite IoT traffic.",
        size: "5.1 MB",
        tags: ["IoT", "Mirai"],
        status: isIotReady ? "Ready" : "Condensing (Cloud)",
      },
    ];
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
