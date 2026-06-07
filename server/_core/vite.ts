import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import path from "path";
import { logger } from "../logger";

export async function setupVite(
  app: Express,
  server: Server,
  hmrClientPort: number,
  hmrHost: string
) {
  const [{ createServer: createViteServer }, { default: viteConfigExport }] =
    await Promise.all([import("vite"), import("../../vite.config")]);

  const resolvedViteConfig =
    typeof viteConfigExport === "function"
      ? await viteConfigExport({ command: "serve", mode: "development" })
      : viteConfigExport;

  const disableHmr =
    process.env.DISABLE_VITE_HMR === "1" ||
    process.env.NEOFLAME_DEBUG_COLLECTOR === "1";

  const serverOptions = {
    middlewareMode: true,
    host: hmrHost,
    port: hmrClientPort,
    hmr: disableHmr
      ? false
      : {
          server,
          host: hmrHost,
          port: hmrClientPort,
          clientPort: hmrClientPort,
        },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...resolvedViteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  if (!disableHmr) {
    vite.ws.listen();
  }

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    logger.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
