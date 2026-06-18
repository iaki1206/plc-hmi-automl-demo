/**
 * Data Ingestion Hub — Express routes for file upload and parsing
 * POST /api/ingest/upload  — upload a PCAP, CSV, or JSON file
 * GET  /api/ingest/status/:id — poll parsing status
 */

import { type Express, Request, Response } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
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

// ─── Multer configuration — disk storage for large files ──────────────
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Helper function for filename sanitization:
function sanitizeFilename(name: string): string {
  // Strip everything except alphanumerics and hyphens/underscores
  const baseName = name.replace(/[^\x00-\x7F]/g, "").replace(/['"\\/ \[\]\{\}\(\);\*?\t\n\r\v\|]+/g, "-");
  const extMatch = baseName.match(/\.(pcap|pcapng|csv|json|ipynb|pdf)$/i);

  if (!extMatch) {
    // If extension was stripped due to sanitization, add a safe default
    return crypto.randomUUID() + ".bin";
  }

  const safe = baseName.slice(0, extMatch.index!).replace(/^-+|-+$/g, "") || "file";
  return safe + extMatch[0].toLowerCase();
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const sanitizedName = sanitizeFilename(file.originalname);
      const safeExtension = path.extname(sanitizedName).toLowerCase();
      // Generate a crypto-safe random base instead of using timestamp+rand which can be guessed
      const randomPart = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      cb(null, `${randomPart}${safeExtension}`);
    },
  }),
  limits: { fileSize: 2000 * 1024 * 1024 }, // 2000 MB (2GB)
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".pcap", ".pcapng", ".csv", ".json", ".ipynb", ".pdf"].includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Unsupported file type: ${ext}. Only PCAP/PCAPNG/CSV/JSON/IPYNB/PDF are accepted.`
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
  filePath: string;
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
      filePath: job.filePath,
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
  } finally {
    fs.promises.unlink(job.filePath).catch(() => {});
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

      const { originalname, path: filePath, size } = req.file;

      const realPath = fs.realpathSync(filePath);
      if (!realPath.startsWith(path.resolve(uploadDir))) {
        res.status(403).json({ error: "Security violation — file resolved outside upload directory." });
        return;
      }

      const ext = path.extname(originalname).toLowerCase().replace(".", "");
      // .ipynb is a JSON superset — treat as json for parsing purposes
      const fileType = (
        ext === "pcapng" ? "pcap" : ext === "ipynb" ? "json" : ext
      ) as "pcap" | "csv" | "json" | "pdf";
      // For huge files, only hash the first 1MB to avoid memory limits
      const fd = await fs.promises.open(filePath, "r");
      const hashBuffer = Buffer.alloc(1024 * 1024);
      const { bytesRead } = await fd.read(hashBuffer, 0, 1024 * 1024, 0);
      await fd.close();
      const fileHash = crypto.createHash("sha256").update(hashBuffer.slice(0, bytesRead)).digest("hex");

      const drizzleDb = await getDb();
      if (!drizzleDb) {
        res.status(500).json({ error: "Database unavailable." });
        return;
      }

      try {
        // Upload raw file to S3 for archival (only if < 50MB to save memory/bandwidth)
        let s3Key: string | undefined;
        let s3Url: string | undefined;
        
        if (size <= 50 * 1024 * 1024) {
          try {
            const suffix = Date.now().toString(36);
            s3Key = `ingestion/${userId}-${suffix}-${originalname}`;
            const fileBuffer = await fs.promises.readFile(filePath);
            const stored = await storagePut(
              s3Key,
              fileBuffer,
              req.file.mimetype || "application/octet-stream"
            );
            s3Url = stored.url;
          } catch (s3Err) {
            logger.warn(
              "[Ingestion] S3 upload failed, continuing without archival:",
              s3Err
            );
          }
        } else {
          logger.info(`[Ingestion] Skipping S3 archival for large file (${(size/1024/1024).toFixed(1)}MB)`);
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
            filePath,
            fileType,
            filename: originalname,
          });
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
