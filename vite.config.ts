import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";

// =============================================================================
// NeoFlame Debug Collector - Vite Plugin
// Writes browser logs directly to files, trimmed when exceeding size limit
// =============================================================================

const PROJECT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(PROJECT_ROOT, ".neoflame-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB per log file
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6); // Trim to 60% to avoid constant re-trimming

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }

    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;

    // Keep newest lines (from end) that fit within 60% of maxSize
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }

    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    /* ignore trim errors */
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;

  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);

  // Format entries with timestamps
  const lines = entries.map(entry => {
    const ts = new Date().toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });

  // Append to log file
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");

  // Trim if exceeds max size
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

/**
 * Vite plugin to collect browser debug logs
 * - POST /__neo_flame__/logs: Browser sends logs, written directly to files
 * - Files: browserConsole.log, networkRequests.log, sessionReplay.log
 * - Auto-trimmed when exceeding 1MB (keeps newest entries)
 */
function vitePluginNeoFlameDebugCollector(): Plugin {
  return {
    name: "neoflame-debug-collector",
    apply: "serve",

    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__neo_flame__/debug-collector.js",
              defer: true,
            },
            injectTo: "head",
          },
        ],
      };
    },

    configureServer(server: ViteDevServer) {
      // POST /__neo_flame__/logs: Browser sends logs (written directly to files)
      server.middlewares.use("/__neo_flame__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }

        const handlePayload = (payload: any) => {
          // Write logs directly to files
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };

        const reqBody = (req as { body?: unknown }).body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }

        let body = "";
        req.on("data", chunk => {
          body += chunk.toString();
        });

        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

// ─── OpenAPI dev middleware plugin ────────────────────────────────────────────
function vitePluginOpenApi(): Plugin {
  return {
    name: "sentinelguard-openapi",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      // Serve OpenAPI JSON spec at /api/openapi.json
      server.middlewares.use("/api/openapi.json", async (_req, res) => {
        try {
          let spec = {
            openapi: "3.0.3",
            info: { title: "SentinelGuard API", version: "2.0.0" },
            paths: {},
          };
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          });
          res.end(JSON.stringify(spec, null, 2));
        } catch {
          res.writeHead(500);
          res.end("{}");
        }
      });

      // Serve Swagger UI at /api/docs
      server.middlewares.use("/api/docs", (_req, res) => {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SentinelGuard API — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css">
  <style>body{margin:0;background:#0a0f1e}.swagger-ui .topbar{background:linear-gradient(135deg,#1e293b,#0f172a)}</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url:'/api/openapi.json', dom_id:'#swagger-ui',
      presets:[SwaggerUIBundle.presets.apis,SwaggerUIBundle.SwaggerUIStandalonePreset],
      layout:'BaseLayout', deepLinking:true, tryItOutEnabled:true,
      syntaxHighlight:{activate:true,theme:'monokai'},
      defaultModelsExpandDepth:2, displayRequestDuration:true,
    });
  </script>
</body>
</html>`);
      });
    },
  };
}

export default defineConfig(async ({ command }) => {
  const enableDebugCollector =
    command === "serve" && process.env.NEOFLAME_DEBUG_COLLECTOR === "1";

  const plugins: any[] = [react(), tailwindcss(), vitePluginOpenApi()];

  if (enableDebugCollector) {
    plugins.push(vitePluginNeoFlameDebugCollector());
  }

  if (command === "serve") {
    try {
      const { jsxLocPlugin } = await import("@builder.io/vite-plugin-jsx-loc");
      plugins.splice(2, 0, jsxLocPlugin());
    } catch {
      // ignore
    }
  }

  return {
    plugins,
    resolve: {
      alias: {
        "@": path.resolve(PROJECT_ROOT, "client", "src"),
        "@shared": path.resolve(PROJECT_ROOT, "shared"),
        "@assets": path.resolve(PROJECT_ROOT, "attached_assets"),
      },
    },
    envDir: path.resolve(PROJECT_ROOT),
    root: path.resolve(PROJECT_ROOT, "client"),
    publicDir: path.resolve(PROJECT_ROOT, "client", "public"),
    build: {
      outDir: path.resolve(PROJECT_ROOT, "dist/public"),
      emptyOutDir: true,
    },
    server: {
      host: true,
      port: 5173,
      allowedHosts: [
        ".neoflamepre.computer",
        ".neoflame.computer",
        ".neoflame-asia.computer",
        ".neoflamecomputer.ai",
        ".neoflamevm.computer",
        "localhost",
        "127.0.0.1",
      ],
      proxy: {
        // Forward all API & WebSocket calls to the Express backend
        "/api": {
          target: "http://localhost:3000",
          changeOrigin: true,
          ws: true,
        },
        "/health": { target: "http://localhost:3000", changeOrigin: true },
        "/metrics": { target: "http://localhost:3000", changeOrigin: true },
        "/ws": { target: "ws://localhost:3000", changeOrigin: true, ws: true },
      },
      fs: {
        strict: true,
        deny: ["**/.*"],
      },
    },
  };
});
