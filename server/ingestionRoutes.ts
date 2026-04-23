/**
 * Data Ingestion Hub — Express routes for file upload and parsing
 * POST /api/ingest/upload  — upload a PCAP, CSV, or JSON file
 * GET  /api/ingest/status/:id — poll parsing status
 */

import { type Express, Request, Response } from "express";
import multer from "multer";
import path from "path";
import { getDb } from "./db";
import { ingestedDatasets } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { parseCSV, parseJSON, parsePCAP, insertRecordsBatch } from "./ingestion";
import { storagePut } from "./storage";
import { sdk } from "./_core/sdk";
import { broadcastProgress } from "./wsProgress";

// ─── Multer configuration — memory storage (max 50 MB) ───────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".pcap", ".pcapng", ".csv", ".json"].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Only PCAP, CSV, and JSON are accepted."));
    }
  },
});

// ─── Auth middleware ──────────────────────────────────────────────────────────
async function requireAuth(req: Request, res: Response): Promise<number | null> {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return null; }
    return user.id;
  } catch {
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

// ─── Background parser ────────────────────────────────────────────────────────
async function runParser(datasetId: number, buffer: Buffer, fileType: "pcap" | "csv" | "json", filename: string) {
  const drizzleDb = await getDb();
  if (!drizzleDb) return;

  try {
    // Mark as parsing
    await drizzleDb.update(ingestedDatasets)
      .set({ status: "parsing" })
      .where(eq(ingestedDatasets.id, datasetId));
    broadcastProgress({ type: "progress", datasetId, progress: 5, message: "Parsing started…", status: "parsing" });

    let result: Awaited<ReturnType<typeof parseCSV>>;
    if (fileType === "csv") {
      broadcastProgress({ type: "progress", datasetId, progress: 20, message: "Reading CSV columns…", status: "parsing" });
      result = await parseCSV(buffer.toString("utf-8"), datasetId);
    } else if (fileType === "json") {
      broadcastProgress({ type: "progress", datasetId, progress: 20, message: "Parsing JSON structure…", status: "parsing" });
      result = await parseJSON(buffer.toString("utf-8"), datasetId);
    } else {
      broadcastProgress({ type: "progress", datasetId, progress: 20, message: "Decoding PCAP frames…", status: "parsing" });
      result = await parsePCAP(buffer, datasetId);
    }

    const { records, attackCount, normalCount, protocols, ips } = result;
    broadcastProgress({ type: "progress", datasetId, progress: 60, message: `Extracted ${records.length.toLocaleString()} records. Inserting into database…`, rowsParsed: records.length, status: "parsing" });

    // Insert records in batches
    if (records.length > 0) {
      await insertRecordsBatch(records, drizzleDb);
    }
    broadcastProgress({ type: "progress", datasetId, progress: 90, message: "Finalising metadata…", rowsParsed: records.length, status: "parsing" });

    // Determine capture time range
    const timestamps = records
      .map(r => r.timestamp as Date | null)
      .filter((t): t is Date => t instanceof Date && !isNaN(t.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());

    // Update dataset metadata
    await drizzleDb.update(ingestedDatasets).set({
      status: "ready",
      totalRows: records.length,
      attackRows: attackCount,
      normalRows: normalCount,
      protocols: Array.from(protocols).slice(0, 10).join(", "),
      sourceIps: Array.from(ips).slice(0, 20).join(", "),
      captureStart: timestamps[0] ?? null,
      captureEnd: timestamps[timestamps.length - 1] ?? null,
      parsedAt: new Date(),
    }).where(eq(ingestedDatasets.id, datasetId));

    console.log(`[Ingestion] Dataset ${datasetId} (${filename}) parsed: ${records.length} records, ${attackCount} attacks`);
    broadcastProgress({ type: "complete", datasetId, progress: 100, message: `Done! ${records.length.toLocaleString()} records parsed (${attackCount} attacks detected).`, rowsParsed: records.length, totalRows: records.length, status: "ready" });
  } catch (err: any) {
    console.error(`[Ingestion] Dataset ${datasetId} parse error:`, err.message);
    await drizzleDb.update(ingestedDatasets).set({
      status: "error",
      errorMessage: err.message ?? "Unknown parse error",
    }).where(eq(ingestedDatasets.id, datasetId));
    broadcastProgress({ type: "error", datasetId, progress: 0, message: `Parse failed: ${err.message ?? 'Unknown error'}`, status: "error" });
  }
}

// ─── Route registration ───────────────────────────────────────────────────────
export function registerIngestionRoutes(app: Express) {
  // POST /api/ingest/upload
  app.post("/api/ingest/upload", upload.single("file"), async (req: Request, res: Response) => {
    const userId = await requireAuth(req, res);
    if (userId === null) return;

    if (!req.file) {
      res.status(400).json({ error: "No file provided." });
      return;
    }

    const { originalname, buffer, size } = req.file;
    const ext = path.extname(originalname).toLowerCase().replace(".", "");
    const fileType = (ext === "pcapng" ? "pcap" : ext) as "pcap" | "csv" | "json";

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
        const stored = await storagePut(s3Key, buffer, req.file.mimetype || "application/octet-stream");
        s3Url = stored.url;
      } catch (s3Err) {
        console.warn("[Ingestion] S3 upload failed, continuing without archival:", s3Err);
      }

      // Create dataset record
      const [insertResult] = await drizzleDb.insert(ingestedDatasets).values({
        filename: originalname,
        fileType,
        fileSizeBytes: size,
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

      // Parse in background (non-blocking)
      setImmediate(() => runParser(datasetId, buffer, fileType, originalname));

      res.json({ success: true, datasetId, message: `File "${originalname}" uploaded. Parsing in progress...` });
    } catch (err: any) {
      console.error("[Ingestion] Upload error:", err);
      res.status(500).json({ error: err.message ?? "Upload failed." });
    }
  });

  // GET /api/ingest/status/:id
  app.get("/api/ingest/status/:id", async (req: Request, res: Response) => {
    const userId = await requireAuth(req, res);
    if (userId === null) return;

    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid dataset ID." }); return; }

    const drizzleDb = await getDb();
    if (!drizzleDb) { res.status(500).json({ error: "Database unavailable." }); return; }

    const rows = await drizzleDb.select().from(ingestedDatasets).where(eq(ingestedDatasets.id, id)).limit(1);
    if (!rows.length) { res.status(404).json({ error: "Dataset not found." }); return; }
    res.json(rows[0]);
  });
}
