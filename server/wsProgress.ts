/**
 * WebSocket Progress Server
 * Broadcasts real-time parsing/training progress to connected clients.
 * Clients subscribe by sending { type: "subscribe", datasetId: number }
 */
import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { logger } from "./logger";

interface ProgressMessage {
  type: "progress" | "status" | "complete" | "error";
  datasetId: number;
  progress?: number;       // 0-100
  message?: string;
  rowsParsed?: number;
  totalRows?: number;
  status?: string;
}

// Map of datasetId → Set of connected WebSocket clients
const subscribers = new Map<number, Set<WebSocket>>();
const dashboardSubscribers = new Set<WebSocket>();

let wss: WebSocketServer | null = null;

export function initWebSocketServer(httpServer: Server) {
  if (wss) return;
  wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.pathname !== "/ws/progress" && url.pathname !== "/api/ws") {
        return;
      }
      wss!.handleUpgrade(req, socket, head, (ws) => {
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
      } catch {
      }

      ws.on("close", () => {
        dashboardSubscribers.delete(ws);
      });

      ws.on("error", () => {
      });

      return;
    }

    let subscribedDatasetId = -1;

    ws.on("message", (raw) => {
      try {
        const messageSize = getRawDataSize(raw);
        if (messageSize > 4096) {
          ws.close(1009, "Message too big");
          return;
        }

        const msg = JSON.parse(toUtf8String(raw));
        if (msg?.type === "subscribe" && Number.isSafeInteger(msg.datasetId) && msg.datasetId >= 0) {
          const nextDatasetId = msg.datasetId as number;
          if (subscribedDatasetId >= 0 && subscribedDatasetId !== nextDatasetId) {
            subscribers.get(subscribedDatasetId)?.delete(ws);
            if (subscribers.get(subscribedDatasetId)?.size === 0) {
              subscribers.delete(subscribedDatasetId);
            }
          }

          subscribedDatasetId = nextDatasetId;
          if (!subscribers.has(subscribedDatasetId)) subscribers.set(subscribedDatasetId, new Set());
          const set = subscribers.get(subscribedDatasetId)!;
          if (set.size >= 200) {
            ws.close(1008, "Too many subscribers");
            return;
          }
          set.add(ws);
          // Acknowledge subscription
          ws.send(JSON.stringify({ type: "subscribed", datasetId: subscribedDatasetId }));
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

  logger.info("[WS] WebSocket server initialised at /ws/progress and /api/ws");
}

function getRawDataSize(raw: unknown): number {
  if (typeof raw === "string") return Buffer.byteLength(raw, "utf8");
  if (Buffer.isBuffer(raw)) return raw.length;
  if (raw instanceof ArrayBuffer) return raw.byteLength;
  if (Array.isArray(raw)) {
    return raw.reduce((sum: number, chunk: unknown) => sum + getRawDataSize(chunk), 0);
  }
  return 0;
}

function toUtf8String(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (raw instanceof ArrayBuffer) return Buffer.from(raw).toString("utf8");
  if (Array.isArray(raw)) {
    const chunks = raw.map((c) =>
      Buffer.isBuffer(c) ? c : c instanceof ArrayBuffer ? Buffer.from(c) : Buffer.from(String(c))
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
  const payload = JSON.stringify({ type: "activeThreats", activeThreats: Math.max(0, Number(activeThreats) || 0) });
  for (const client of Array.from(dashboardSubscribers)) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
