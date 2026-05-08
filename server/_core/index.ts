import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { logger } from "../logger";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { initializeScheduledJobs, cleanupScheduledJobs } from "../scheduledJobs";
import { sdk } from "./sdk";
import * as db from "../db";
import * as openclaw from "../openclawService";

import { registerIngestionRoutes } from "../ingestionRoutes";
import { initWebSocketServer } from "../wsProgress";
import { ENV } from "./env";
import { neoRouter } from "../neoRoutes";

function isPortAvailable(port: number, host: string): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, host, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000, host: string = "localhost"): Promise<number> {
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

async function startServer() {
  if (ENV.isProduction && !ENV.oAuthServerUrl && !ENV.allowInsecureNoAuth) {
    throw new Error(
      "Refusing to start in production without OAUTH_SERVER_URL. Set OAUTH_SERVER_URL, or explicitly set ALLOW_INSECURE_NOAUTH=1 (Tailscale-only/lab mode)."
    );
  }

  const app = express();
  
  // Security Hardening
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === "production"
        ? {
            useDefaults: true,
            directives: {
              "default-src": ["'self'"],
              "base-uri": ["'self'"],
              "object-src": ["'none'"],
              "frame-ancestors": ["'none'"],
              "img-src": ["'self'", "data:"],
              "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
              "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              "script-src": ["'self'"],
              "connect-src": ["'self'"],
              "upgrade-insecure-requests": [],
            },
          }
        : false,
    })
  );
  app.set("trust proxy", ENV.trustProxy);
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (!ENV.isProduction) return callback(null, true);
      if (ENV.corsAllowlist.length === 0) return callback(null, false);
      return callback(null, ENV.corsAllowlist.includes(origin));
    },
    credentials: true,
  }));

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
  const apiMax = Number(process.env.RATE_LIMIT_API_MAX ?? 300);
  const publicWindowMs = Number(process.env.RATE_LIMIT_PUBLIC_WINDOW_MS ?? 60 * 1000);
  const publicMax = Number(process.env.RATE_LIMIT_PUBLIC_MAX ?? 60);

  const apiLimiter = rateLimit({
    windowMs: Number.isFinite(apiWindowMs) ? apiWindowMs : 15 * 60 * 1000,
    limit: Number.isFinite(apiMax) ? apiMax : 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !ENV.isProduction,
    handler: (req, res) => {
      if (req.baseUrl === "/api/trpc") {
        const isBatch = String(req.query?.batch ?? "") === "1";
        const message = "Too many requests from this IP, please try again after 15 minutes";
        const path = typeof req.path === "string" ? req.path.replace(/^\//, "") : undefined;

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

        res.status(429).json(isBatch ? Array.from({ length: callCount }, () => errorPayload) : errorPayload);
        return;
      }

      res.status(429).json({ error: "Too many requests from this IP, please try again after 15 minutes" });
    },
  });

  const publicLimiter = rateLimit({
    windowMs: Number.isFinite(publicWindowMs) ? publicWindowMs : 60 * 1000,
    limit: Number.isFinite(publicMax) ? publicMax : 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: "Too many requests from this IP, please try again later",
      });
    },
  });

  app.use("/api/trpc", apiLimiter);
  app.use("/api/ingest", apiLimiter);
  app.use("/api/oauth", apiLimiter);
  app.use("/api/openClaw", apiLimiter);
  app.use("/api/neo", apiLimiter);
  app.use("/health", publicLimiter);
  app.use("/metrics", publicLimiter);

  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // OAuth callback under /api/oauth/callback
  if (ENV.oAuthServerUrl) {
    registerOAuthRoutes(app);
  } else {
    logger.info("[OAuth] Routes disabled (no OAUTH_SERVER_URL)");
  }
  // Data Ingestion Hub — file upload endpoint
  registerIngestionRoutes(app);
  // Neo Bot Integration API
  app.use("/api/neo", neoRouter);
  logger.info("[Neo] Bot integration API mounted at /api/neo");
  app.post("/api/openClaw/analyze", async (req, res) => {
    const requireAuth = async () => {
      if (!ENV.oAuthServerUrl) {
        await db.upsertUser({
          openId: "local-dev-user",
          name: "Local Developer",
          email: "dev@localhost",
          loginMethod: "local",
          role: "admin",
          lastSignedIn: new Date(),
        });
        const localUser = await db.getUserByOpenId("local-dev-user");
        return localUser?.id ?? 1;
      }

      try {
        const user = await sdk.authenticateRequest(req);
        return user?.id ?? null;
      } catch {
        return null;
      }
    };

    const userId = await requireAuth();
    if (!userId) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const incidentId = typeof req.body?.incidentId === "number" ? req.body.incidentId : undefined;
    const providedHash = typeof req.body?.pcapHash === "string" ? req.body.pcapHash.trim() : "";

    const pcapHash = await (async () => {
      if (providedHash) return providedHash;
      if (!incidentId) return "";
      const incident = await db.getIncidentById(incidentId);
      return typeof (incident as any)?.pcapHash === "string" ? ((incident as any).pcapHash as string) : "";
    })();

    if (!pcapHash) {
      res.status(400).json({ error: "pcapHash missing (provide pcapHash or incidentId with pcapHash)" });
      return;
    }

    const trimmedPcapHash = String(pcapHash).trim();
    if (!trimmedPcapHash || trimmedPcapHash.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(trimmedPcapHash)) {
      res.status(400).json({ error: "Invalid pcapHash" });
      return;
    }

    try {
      const analysis = await openclaw.analyzePcapHash(trimmedPcapHash);
      res.json({ success: true, incidentId: incidentId ?? null, pcapHash: trimmedPcapHash, analysis });
    } catch (err: any) {
      res.status(500).json({ error: err?.message ?? "OpenClaw analysis failed" });
    }
  });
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
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error(err.message, { stack: err.stack });
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: process.env.NODE_ENV === "production" ? "Internal Server Error" : err.message,
  });
});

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
    timestamp: new Date()
  });
});

  const preferredPort = ENV.preferredPort;
  const port = ENV.isProduction
    ? await findAvailablePort(preferredPort, normalizeHostForPortCheck(ENV.host))
    : preferredPort;

  if (ENV.isProduction && port !== preferredPort) {
    logger.info(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  // development mode uses Vite, production mode uses static files
  // Set SKIP_VITE_MIDDLEWARE=1 to run as API-only (pair with standalone `vite` on :5173)
  if (process.env.NODE_ENV === "development" && process.env.SKIP_VITE_MIDDLEWARE !== "1") {
    await setupVite(app, server, port, "localhost");
  } else if (process.env.NODE_ENV !== "development") {
    serveStatic(app);
  } else {
    logger.info("[Dev] SKIP_VITE_MIDDLEWARE=1 — running as API-only. Start Vite separately with: npm run dev:ui");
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
    });
  } else {
    server.listen(port, ENV.host, () => {
      logger.info(`Server running on http://${ENV.host}:${port}/`);
    
      // Initialize scheduled jobs after server starts
      initializeScheduledJobs();
    });
  }
  
  // Cleanup on server shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, cleaning up...');
    cleanupScheduledJobs();
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });
  
  process.on('SIGINT', () => {
    logger.info('SIGINT received, cleaning up...');
    cleanupScheduledJobs();
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });
}

startServer().catch((err) => logger.error("Server failed to start:", err));
