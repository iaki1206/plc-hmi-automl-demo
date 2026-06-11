/**
 * Data Ingestion Hub — Express routes for file upload and parsing
 * POST /api/ingest/upload  — upload a PCAP, CSV, or JSON file
 * GET  /api/ingest/status/:id — poll parsing status
 */

import { type Express, Request, Response } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import { getDb } from "./db";
import { ingestedDatasets } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { parseAndPersistIngestedDataset } from "./ingestion";
import { storagePut } from "./storage";
import { sdk } from "./_core/sdk";
import { broadcastProgress } from "./wsProgress";
import { logger } from "./logger";
import { ENV } from "./_core/env";
import { getUserByOpenId, upsertUser } from "./db";

// ─── Multer configuration — memory storage (max 200 MB per file) ──────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2000 * 1024 * 1024 }, // 2000 MB (2GB)
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".pcap", ".pcapng", ".csv", ".json", ".ipynb", ".pdf"].includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Unsupported file type. Only PCAP, PCAPNG, CSV, JSON, IPYNB, and PDF are accepted."
        )
      );
    }
  },
});

// ─── Auth middleware ──────────────────────────────────────────────────────────
async function requireAuth(
  req: Request,
  res: Response
): Promise<number | null> {
  if (!ENV.oAuthServerUrl) {
    await upsertUser({
      openId: "local-dev-user",
      name: "Local Developer",
      email: "dev@localhost",
      loginMethod: "local",
      role: "admin",
      lastSignedIn: new Date(),
    });

    const localUser = await getUserByOpenId("local-dev-user");
    return localUser?.id ?? 1;
  }

  try {
    const user = await sdk.authenticateRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return null;
    }
    return user.id;
  } catch {
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

type IngestionJob = {
  datasetId: number;
  buffer: Buffer;
  fileType: "pcap" | "csv" | "json" | "pdf";
  filename: string;
};

const ingestionQueue: IngestionJob[] = [];
let ingestionActive = 0;
const INGESTION_CONCURRENCY = Math.max(
  1,
  Math.min(4, Number(process.env.INGESTION_CONCURRENCY ?? 1))
);
const INGESTION_MAX_QUEUE = Math.max(
  10,
  Number(process.env.INGESTION_MAX_QUEUE ?? 100)
);

function enqueueIngestion(job: IngestionJob) {
  if (ingestionQueue.length >= INGESTION_MAX_QUEUE) {
    logger.warn("[Ingestion] Queue full, rejecting job", {
      datasetId: job.datasetId,
      queued: ingestionQueue.length,
    });
    broadcastProgress({
      type: "error",
      datasetId: job.datasetId,
      progress: 0,
      message: "Ingestion queue is full. Try again later.",
      status: "error",
    });
    return;
  }
  ingestionQueue.push(job);
  logger.info("[Ingestion] Job enqueued", {
    datasetId: job.datasetId,
    filename: job.filename,
    queued: ingestionQueue.length,
    concurrency: INGESTION_CONCURRENCY,
  });
  void drainIngestionQueue();
}

async function drainIngestionQueue() {
  while (ingestionActive < INGESTION_CONCURRENCY && ingestionQueue.length > 0) {
    const job = ingestionQueue.shift()!;
    ingestionActive++;
    void runIngestionJob(job).finally(() => {
      ingestionActive--;
      void drainIngestionQueue();
    });
  }
}

async function runIngestionJob(job: IngestionJob) {
  const drizzleDb = await getDb();
  if (!drizzleDb) {
    logger.error("[Ingestion] Database unavailable for job", {
      datasetId: job.datasetId,
    });
    return;
  }

  const startedAt = Date.now();
  logger.info("[Ingestion] Job started", {
    datasetId: job.datasetId,
    filename: job.filename,
  });
  try {
    await parseAndPersistIngestedDataset({
      drizzleDb,
      datasetId: job.datasetId,
      buffer: job.buffer,
      fileType: job.fileType,
      filename: job.filename,
      onProgress: ({
        datasetId,
        progress,
        message,
        status,
        rowsParsed,
        totalRows,
      }) => {
        broadcastProgress({
          type: "progress",
          datasetId,
          progress,
          message,
          status,
          rowsParsed,
          totalRows,
        });
      },
    });
    logger.info("[Ingestion] Job completed", {
      datasetId: job.datasetId,
      filename: job.filename,
      durationMs: Date.now() - startedAt,
    });
  } catch (err: any) {
    logger.error("[Ingestion] Job failed", {
      datasetId: job.datasetId,
      filename: job.filename,
      message: String(err?.message ?? err),
      durationMs: Date.now() - startedAt,
    });
  }
}

// ─── Route registration ───────────────────────────────────────────────────────
export function registerIngestionRoutes(app: Express) {
  // POST /api/ingest/upload
  app.post(
    "/api/ingest/upload",
    upload.single("file"),
    async (req: Request, res: Response) => {
      const userId = await requireAuth(req, res);
      if (userId === null) return;

      if (!req.file) {
        res.status(400).json({ error: "No file provided." });
        return;
      }

      const { originalname, buffer, size } = req.file;
      const ext = path.extname(originalname).toLowerCase().replace(".", "");
      // .ipynb is a JSON superset — treat as json for parsing purposes
      const fileType = (
        ext === "pcapng" ? "pcap" : ext === "ipynb" ? "json" : ext
      ) as "pcap" | "csv" | "json" | "pdf";
      const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");

      const drizzleDb = await getDb();
      if (!drizzleDb) {
        res.status(500).json({ error: "Database unavailable." });
        return;
      }

      try {
        // Upload raw file to S3 for archival
        let s3Key: string | undefined;
        let s3Url: string | undefined;
        try {
          const suffix = Date.now().toString(36);
          s3Key = `ingestion/${userId}-${suffix}-${originalname}`;
          const stored = await storagePut(
            s3Key,
            buffer,
            req.file.mimetype || "application/octet-stream"
          );
          s3Url = stored.url;
        } catch (s3Err) {
          logger.warn(
            "[Ingestion] S3 upload failed, continuing without archival:",
            s3Err
          );
        }

        // Create dataset record
        const [insertResult] = await drizzleDb.insert(ingestedDatasets).values({
          filename: originalname,
          fileType,
          fileSizeBytes: size,
          fileHash,
          s3Key: s3Key ?? null,
          s3Url: s3Url ?? null,
          status: "uploading",
          totalRows: 0,
          attackRows: 0,
          normalRows: 0,
          syncedToTraffic: false,
          syncedToBaseline: false,
          syncedToIncidents: false,
          syncedToAutoml: false,
          uploadedBy: userId,
          uploadedAt: new Date(),
        });

        const datasetId = (insertResult as any).insertId as number;

        res.json({
          success: true,
          datasetId,
          message: `File "${originalname}" uploaded. Parsing in progress...`,
        });

        // Parse in background after 500ms to ensure the HTTP response flushes
        // to the client before the heavy CPU parsing blocks the event loop.
        setTimeout(() => {
          enqueueIngestion({
            datasetId,
            buffer,
            fileType,
            filename: originalname,
          }).catch(err => console.error("Background ingestion error:", err));
        }, 500);
      } catch (err: any) {
        logger.error("[Ingestion] Upload error:", err);
        res.status(500).json({ error: err.message ?? "Upload failed." });
      }
    }
  );

  // GET /api/ingest/status/:id
  app.get("/api/ingest/status/:id", async (req: Request, res: Response) => {
    const userId = await requireAuth(req, res);
    if (userId === null) return;

    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid dataset ID." });
      return;
    }

    const drizzleDb = await getDb();
    if (!drizzleDb) {
      res.status(500).json({ error: "Database unavailable." });
      return;
    }

    const rows = await drizzleDb
      .select()
      .from(ingestedDatasets)
      .where(eq(ingestedDatasets.id, id))
      .limit(1);
    if (!rows.length) {
      res.status(404).json({ error: "Dataset not found." });
      return;
    }
    res.json(rows[0]);
  });
}
