import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { logger } from "../logger";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import {
  initializeScheduledJobs,
  cleanupScheduledJobs,
} from "../scheduledJobs";
import { sdk } from "./sdk";
import * as db from "../db";

import { registerIngestionRoutes } from "../ingestionRoutes";
import { initWebSocketServer } from "../wsProgress";
import { ENV } from "./env";
import { hermesRouter } from "../hermesRoutes";
import { visitorTrackingMiddleware } from "../hermesNotifier";
import { startPlcCollector, stopPlcCollector } from "../plcCollector";
import { bootstrapEnsembleCalibration } from "../adaptive/ensembleEngine";

process.on("uncaughtException", (err) => {
  logger.error("[UNCAUGHT EXCEPTION]", err);
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  logger.error("[UNHANDLED REJECTION]", reason);
});

function isPortAvailable(port: number, host: string): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, host, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(
  startPort: number = 3000,
  host: string = "localhost"
): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port, host)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

function normalizeHostForPortCheck(host: string) {
  const normalized = (host || "").trim().toLowerCase();
  if (normalized === "localhost") return "0.0.0.0";
  return host;
}

function shouldListenOnAllInterfaces(host: string) {
  const normalized = (host || "").trim().toLowerCase();
  return process.env.NODE_ENV === "development" && normalized === "localhost";
}

function getRequestOrigin(req: express.Request): string | null {
  const origin = req.headers.origin;
  return typeof origin === "string" && origin.length > 0 ? origin : null;
}

function getEffectiveProto(req: express.Request): "http" | "https" {
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (typeof forwardedProto === "string") {
    const first = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (first === "https") return "https";
  }
  return req.protocol === "https" ? "https" : "http";
}

function getSameOrigin(req: express.Request): string | null {
  const host = req.headers.host;
  if (typeof host !== "string" || host.length === 0) return null;
  const proto = getEffectiveProto(req);
  return `${proto}://${host}`;
}

import { sql } from "drizzle-orm";

async function startServer() {
  try {
    const drizzleDb = await db.getDb();
    if (drizzleDb) {
      await drizzleDb.execute(sql`
        CREATE TABLE IF NOT EXISTS \`device_threshold_overrides\` (
          \`deviceId\` varchar(64) PRIMARY KEY,
          \`threshold\` float NOT NULL,
          \`reason\` text,
          \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          \`updatedBy\` int
        );
      `);
      logger.info(
        "[DB] Checked/Created device_threshold_overrides table successfully."
      );
    }
  } catch (err) {
    logger.error("[DB] Failed to auto-migrate device_threshold_overrides", err);
  }

  if (ENV.isProduction && !ENV.oAuthServerUrl && !ENV.allowInsecureNoAuth) {
    throw new Error(
      "Refusing to start in production without OAUTH_SERVER_URL. Set OAUTH_SERVER_URL, or explicitly set ALLOW_INSECURE_NOAUTH=1 (Tailscale-only/lab mode)."
    );
  }

  const app = express();

  // Security Hardening
  app.use(
    helmet({
      contentSecurityPolicy:
        process.env.NODE_ENV === "production"
          ? {
              useDefaults: true,
              directives: {
                "default-src": ["'self'"],
                "base-uri": ["'self'"],
                "object-src": ["'none'"],
                "frame-ancestors": ["'none'"],
                "img-src": ["'self'", "data:"],
                "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
                "style-src": [
                  "'self'",
                  "'unsafe-inline'",
                  "https://fonts.googleapis.com",
                ],
                "script-src": ["'self'"],
                "connect-src": ["'self'", "ws:", "wss:"],
                "upgrade-insecure-requests": null,
              },
            }
          : false,
    })
  );
  app.set("trust proxy", ENV.trustProxy);
  app.use(
    cors({
      origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
        if (!origin) {
          return callback(new Error("Origin required"), false);
        }
        if (!ENV.isProduction) return callback(null, true);
        
        const allowlist = ENV.corsAllowlist || [];
        if (allowlist.length === 0) {
          return callback(null, false);
        }

        const allowed = new Set<string>(allowlist);
        if (!allowed.has(origin)) {
          logger.warn(`[CORS] Blocked request from forbidden origin: ${origin}`);
          return callback(null, false);
        }
        callback(null, true);
      },
      credentials: true,
    })
  );

  app.use((req, res, next) => {
    if (!ENV.isProduction) {
      next();
      return;
    }

    const method = req.method.toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      next();
      return;
    }

    const origin = getRequestOrigin(req);
    if (!origin) {
      next();
      return;
    }

    const allowed = new Set<string>(ENV.corsAllowlist);
    const sameOrigin = getSameOrigin(req);
    if (sameOrigin) allowed.add(sameOrigin);

    if (!allowed.has(origin)) {
      res.status(403).json({ error: "Forbidden origin" });
      return;
    }

    next();
  });

  const apiWindowMs = Number(process.env.RATE_LIMIT_API_WINDOW_MS ?? 15 * 60 * 1000);
  const apiMax = Number(process.env.RATE_LIMIT_API_MAX) || 300;
  const publicWindowMs = Number(
    process.env.RATE_LIMIT_PUBLIC_WINDOW_MS ?? 60 * 1000
  );
  const publicMax = Number(process.env.RATE_LIMIT_PUBLIC_MAX) || 60;

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => req.ip || (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || "unknown",
    skipFailedRequests: true,
  });

  const apiLimiter = rateLimit({
    windowMs: Number.isFinite(apiWindowMs) ? apiWindowMs : 15 * 60 * 1000,
    limit: Number.isFinite(apiMax) ? apiMax : 10000,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    validate: { trustProxy: false },
    skip: () => !ENV.isProduction,
    handler: (req, res) => {
      if (req.baseUrl === "/api/trpc") {
        const isBatch = String(req.query?.batch ?? "") === "1";
        const message =
          "Too many requests from this IP, please try again after 15 minutes";
        const path =
          typeof req.path === "string"
            ? req.path.replace(/^\//, "")
            : undefined;

        const callCount = (() => {
          if (!isBatch) return 1;
          const inputRaw = req.query?.input;
          if (typeof inputRaw !== "string") return 1;
          try {
            const parsed = JSON.parse(inputRaw) as Record<string, unknown>;
            const count = Object.keys(parsed).length;
            return Number.isFinite(count) && count > 0 ? count : 1;
          } catch {
            return 1;
          }
        })();

        const errorPayload = {
          error: {
            message,
            code: -32029,
            data: {
              code: "TOO_MANY_REQUESTS",
              httpStatus: 429,
              path,
            },
          },
        };

        res
          .status(429)
          .json(
            isBatch
              ? Array.from({ length: callCount }, () => errorPayload)
              : errorPayload
          );
        return;
      }

      res.status(429).json({
        error:
          "Too many requests from this IP, please try again after 15 minutes",
      });
    },
  });

  const publicLimiter = rateLimit({
    windowMs: Number.isFinite(publicWindowMs) ? publicWindowMs : 60 * 1000,
    limit: Number.isFinite(publicMax) ? publicMax : 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    validate: { trustProxy: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: "Too many requests from this IP, please try again later",
      });
    },
  });

  app.use("/api/trpc", apiLimiter);
  app.use("/api/ingest", apiLimiter);
  app.use("/api/oauth/callback", authLimiter);
  app.use("/api/oauth", apiLimiter);
  app.use("/api/hermes", apiLimiter);
  app.use("/health", publicLimiter);
  app.use("/metrics", publicLimiter);

  const server = createServer(app);
  // General API limits — 5MB max
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ limit: "8mb", extended: true }));
  // OAuth callback disabled
  logger.info("[Auth] Native Email verification system active");

  // Global Express auth middleware
  const PUBLIC_ROUTES = new Set([
    "/api/oauth/callback",
    "/api/test/cors" // allow for CORS testing explicitly if needed, but not typically public
  ]);

  app.use("/api", async (req, res, next) => {
    if (PUBLIC_ROUTES.has(req.path)) return next();
    if (req.path.startsWith("/oauth")) return next(); // some oauth routes

    let maybeSessionToken = null;
    const cookieHeader = req.headers.cookie;
    if (cookieHeader) {
      const parsed = require("cookie").parse(cookieHeader);
      maybeSessionToken = parsed["session"];
    }
    if (!maybeSessionToken) {
      const authHeader = req.headers["authorization"];
      if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
        maybeSessionToken = authHeader.substring(7);
      }
    }

    if (!maybeSessionToken) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const sessionPayload = await sdk.verifySession(maybeSessionToken);
    if (!sessionPayload) {
      res.status(403).json({ error: "Invalid or expired session token." });
      return;
    }

    (req as any)._authzUser = sessionPayload;
    next();
  });

  // Data Ingestion Hub — file upload endpoint
  registerIngestionRoutes(app);
  // Hermes Bot Integration API
  app.use("/api/hermes", hermesRouter);
  logger.info("[Hermes] Bot integration API mounted at /api/hermes");
  // Visitor Tracking — alerteaza Hermes pe Telegram cand cineva acceseaza platforma
  app.use(visitorTrackingMiddleware);
  logger.info("[Hermes] Visitor tracking middleware active");

  // WebSocket progress server for real-time parsing/training updates
  initWebSocketServer(server);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // Global Error Handler
  app.use(
    (
      err: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      logger.error(err.message, { stack: err.stack });
      const status = err.status || err.statusCode || 500;
      res.status(status).json({
        error:
          process.env.NODE_ENV === "production"
            ? "Internal Server Error"
            : err.message,
      });
    }
  );

  // Health Check and Monitoring Endpoints
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date(), version: "1.0.0" });
  });

  app.get("/metrics", (_req, res) => {
    if (ENV.isProduction) {
      res.status(404).end();
      return;
    }
    // Basic metrics for production monitoring
    res.json({
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      timestamp: new Date(),
    });
  });

  const preferredPort = ENV.preferredPort;
  const port = ENV.isProduction
    ? await findAvailablePort(
        preferredPort,
        normalizeHostForPortCheck(ENV.host)
      )
    : preferredPort;

  if (ENV.isProduction && port !== preferredPort) {
    logger.info(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  // development mode uses Vite, production mode uses static files
  // Set SKIP_VITE_MIDDLEWARE=1 to run as API-only (pair with standalone `vite` on :5173)
  if (
    process.env.NODE_ENV === "development" &&
    process.env.SKIP_VITE_MIDDLEWARE !== "1"
  ) {
    await setupVite(app, server, port, "localhost");
  } else if (process.env.NODE_ENV !== "development") {
    serveStatic(app);
  } else {
    logger.info(
      "[Dev] SKIP_VITE_MIDDLEWARE=1 — running as API-only. Start Vite separately with: npm run dev:ui"
    );
  }

  server.on("error", (err: any) => {
    if (err?.code === "EADDRINUSE") {
      logger.error(`Port ${port} is already in use`);
      process.exit(1);
    }
  });

  if (shouldListenOnAllInterfaces(ENV.host)) {
    server.listen(port, () => {
      logger.info(`Server running on http://localhost:${port}/`);

      // Initialize scheduled jobs after server starts
      initializeScheduledJobs();
      // LMF-TR: Start PLC telemetry collector
      startPlcCollector();
      // Calibrare praguri adaptive per echipament OT (LSTM F1 + IEC 62443)
      bootstrapEnsembleCalibration();
    });
  } else {
    server.listen(port, ENV.host, () => {
      logger.info(`Server running on http://${ENV.host}:${port}/`);

      // Initialize scheduled jobs after server starts
      initializeScheduledJobs();
      // LMF-TR: Start PLC telemetry collector
      startPlcCollector();
    });
  }

  // Cleanup on server shutdown
  process.on("SIGTERM", () => {
    logger.info("SIGTERM received, cleaning up...");
    cleanupScheduledJobs();
    stopPlcCollector();
    server.close(() => {
      logger.info("Server closed");
      process.exit(0);
    });
  });

  process.on("SIGINT", () => {
    logger.info("SIGINT received, cleaning up...");
    cleanupScheduledJobs();
    stopPlcCollector();
    server.close(() => {
      logger.info("Server closed");
      process.exit(0);
    });
  });
}

startServer().catch(err => logger.error("Server failed to start:", err));
