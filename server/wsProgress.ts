/**
 * WebSocket Progress Server
 * Broadcasts real-time parsing/training progress to connected clients.
 * Clients subscribe by sending { type: "subscribe", datasetId: number }
 *
 * Canale disponibile:
 *   /ws/progress   — progres ingestie/parsare (per dataset)
 *   /api/ws        — dashboard (active threats count)
 *   /api/ws/plc    — LMF-TR telemetrie PLC în timp real
 */
import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { logger } from "./logger";
import type { OtTelemetrySnapshot } from "./plcS7Service";

interface ProgressMessage {
  type: "progress" | "status" | "complete" | "error";
  datasetId: number;
  progress?: number; // 0-100
  message?: string;
  rowsParsed?: number;
  totalRows?: number;
  status?: string;
}

// Map of datasetId → Set of connected WebSocket clients
const subscribers = new Map<number, Set<WebSocket>>();
const dashboardSubscribers = new Set<WebSocket>();
const plcSubscribers = new Set<WebSocket>(); // LMF-TR telemetrie PLC

let wss: WebSocketServer | null = null;

export function initWebSocketServer(httpServer: Server) {
  if (wss) return;
  wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const validPaths = ["/ws/progress", "/api/ws", "/api/ws/plc"];
      if (!validPaths.includes(url.pathname)) {
        return;
      }
      wss!.handleUpgrade(req, socket, head, ws => {
        wss!.emit("connection", ws, req);
      });
    } catch {
      return;
    }
  });

  wss.on("connection", (ws, req) => {
    let path = "";
    try {
      const url = new URL(req?.url ?? "/", "http://localhost");
      path = url.pathname;
    } catch {
      path = "";
    }

    if (path === "/api/ws") {
      dashboardSubscribers.add(ws);
      try {
        ws.send(JSON.stringify({ type: "connected", channel: "dashboard" }));
      } catch {}
      ws.on("close", () => dashboardSubscribers.delete(ws));
      ws.on("error", () => {
        /* ignore */
      });
      return;
    }

    // ─── Canal LMF-TR PLC Telemetry ─────────────────────────────────────────
    if (path === "/api/ws/plc") {
      if (plcSubscribers.size >= 100) {
        try {
          ws.close(1008, "Too many PLC subscribers");
        } catch {
          /* ignore */
        }
        return;
      }
      plcSubscribers.add(ws);
      try {
        ws.send(
          JSON.stringify({
            type: "connected",
            channel: "plc",
            module: "LMF-TR-v2",
          })
        );
      } catch {
        /* ignore */
      }
      ws.on("message", raw => {
        // Canal bidirecțional: acceptă SafetyCommands de la frontend
        try {
          const msg = JSON.parse(toUtf8String(raw));
          if (
            msg?.type === "safety_command" &&
            typeof msg.plc_id === "string"
          ) {
            // Import dinamic pentru a evita circular dependency
            import("./plcS7Service")
              .then(({ executeSafetyCommand }) => {
                const ok = executeSafetyCommand(msg.plc_id, msg.command);
                try {
                  ws.send(
                    JSON.stringify({
                      type: "command_ack",
                      plc_id: msg.plc_id,
                      command: msg.command,
                      success: ok,
                    })
                  );
                } catch {
                  /* ignore */
                }
              })
              .catch(() => {
                /* ignore */
              });
          }
        } catch {
          /* ignore malformed */
        }
      });
      ws.on("close", () => plcSubscribers.delete(ws));
      ws.on("error", () => {
        /* ignore */
      });
      return;
    }

    let subscribedDatasetId = -1;

    ws.on("message", raw => {
      try {
        const messageSize = getRawDataSize(raw);
        if (messageSize > 4096) {
          ws.close(1009, "Message too big");
          return;
        }

        const msg = JSON.parse(toUtf8String(raw));
        if (
          msg?.type === "subscribe" &&
          Number.isSafeInteger(msg.datasetId) &&
          msg.datasetId >= 0
        ) {
          const nextDatasetId = msg.datasetId as number;
          if (
            subscribedDatasetId >= 0 &&
            subscribedDatasetId !== nextDatasetId
          ) {
            subscribers.get(subscribedDatasetId)?.delete(ws);
            if (subscribers.get(subscribedDatasetId)?.size === 0) {
              subscribers.delete(subscribedDatasetId);
            }
          }

          subscribedDatasetId = nextDatasetId;
          if (!subscribers.has(subscribedDatasetId))
            subscribers.set(subscribedDatasetId, new Set());
          const set = subscribers.get(subscribedDatasetId)!;
          if (set.size >= 200) {
            ws.close(1008, "Too many subscribers");
            return;
          }
          set.add(ws);
          // Acknowledge subscription
          ws.send(
            JSON.stringify({
              type: "subscribed",
              datasetId: subscribedDatasetId,
            })
          );
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on("close", () => {
      if (subscribedDatasetId >= 0) {
        subscribers.get(subscribedDatasetId)?.delete(ws);
        if (subscribers.get(subscribedDatasetId)?.size === 0) {
          subscribers.delete(subscribedDatasetId);
        }
      }
    });

    ws.on("error", () => {
      // Silently handle errors
    });
  });

  logger.info(
    "[WS] WebSocket server initialised at /ws/progress, /api/ws, /api/ws/plc"
  );
}

function getRawDataSize(raw: unknown): number {
  if (typeof raw === "string") return Buffer.byteLength(raw, "utf8");
  if (Buffer.isBuffer(raw)) return raw.length;
  if (raw instanceof ArrayBuffer) return raw.byteLength;
  if (Array.isArray(raw)) {
    return raw.reduce(
      (sum: number, chunk: unknown) => sum + getRawDataSize(chunk),
      0
    );
  }
  return 0;
}

function toUtf8String(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (raw instanceof ArrayBuffer) return Buffer.from(raw).toString("utf8");
  if (Array.isArray(raw)) {
    const chunks = raw.map(c =>
      Buffer.isBuffer(c)
        ? c
        : c instanceof ArrayBuffer
          ? Buffer.from(c)
          : Buffer.from(String(c))
    );
    return Buffer.concat(chunks).toString("utf8");
  }
  return String(raw ?? "");
}

/**
 * Broadcast a progress update to all clients watching a specific dataset.
 */
export function broadcastProgress(msg: ProgressMessage) {
  const clients = subscribers.get(msg.datasetId);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify(msg);
  for (const client of Array.from(clients)) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

export function broadcastActiveThreats(activeThreats: number) {
  if (dashboardSubscribers.size === 0) return;
  const payload = JSON.stringify({
    type: "activeThreats",
    activeThreats: Math.max(0, Number(activeThreats) || 0),
  });
  for (const client of Array.from(dashboardSubscribers)) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

export function broadcastDashboardStats(stats: any) {
  if (dashboardSubscribers.size === 0) return;
  const payload = JSON.stringify({ type: "dashboardStats", stats });
  for (const client of Array.from(dashboardSubscribers)) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// Background loop to push real-time dashboard updates
setInterval(async () => {
  if (dashboardSubscribers.size === 0) return;
  try {
    // Dynamic import to avoid circular dependency issues
    const { getDashboardStats } = await import("./db");
    const stats = await getDashboardStats();
    broadcastDashboardStats(stats);
  } catch (error) {
    logger.error(`[WS] Failed to broadcast dashboard stats: ${error}`);
  }
}, 1000);

/**
 * Broadcastează un snapshot LMF-TR la toți clienții conectați pe /api/ws/plc.
 */
export function broadcastPlcTelemetry(snapshot: OtTelemetrySnapshot) {
  if (plcSubscribers.size === 0) return;
  const payload = JSON.stringify({ type: "plc_telemetry", data: snapshot });
  for (const client of Array.from(plcSubscribers)) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(payload);
      } catch {
        /* ignore */
      }
    }
  }
}

/**
 * Returnează numărul de clienți conectați pe fiecare canal WS (pentru diagnostice).
 */
export function getWsSubscriberCounts() {
  return {
    progress: Array.from(subscribers.values()).reduce(
      (s, set) => s + set.size,
      0
    ),
    dashboard: dashboardSubscribers.size,
    plc: plcSubscribers.size,
  };
}
