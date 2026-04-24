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

import { registerIngestionRoutes } from "../ingestionRoutes";
import { initWebSocketServer } from "../wsProgress";
import { ENV } from "./env";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  
  // Security Hardening
  app.use(helmet({
    contentSecurityPolicy: process.env.NODE_ENV === "production" ? undefined : false, // Disable CSP in dev to allow Vite HMR
  }));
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
  
  // Rate Limiting: 100 requests per 15 minutes
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: "Too many requests from this IP, please try again after 15 minutes"
  });
  
  // Apply rate limiter to all /api routes
  app.use("/api", limiter);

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
  // Basic metrics for production monitoring
  res.json({
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
    cpuUsage: process.cpuUsage(),
    timestamp: new Date()
  });
});

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = ENV.preferredPort;
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    logger.info(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, ENV.host, () => {
    logger.info(`Server running on http://${ENV.host}:${port}/`);
    
    // Initialize scheduled jobs after server starts
    initializeScheduledJobs();
  });
  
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
