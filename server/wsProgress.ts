/**
 * WebSocket Progress Server
 * Broadcasts real-time parsing/training progress to connected clients.
 * Clients subscribe by sending { type: "subscribe", datasetId: number }
 */
import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";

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

let wss: WebSocketServer | null = null;

export function initWebSocketServer(httpServer: Server) {
  wss = new WebSocketServer({ server: httpServer, path: "/ws/progress" });

  wss.on("connection", (ws) => {
    let subscribedDatasetId = -1;

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "subscribe" && typeof msg.datasetId === "number") {
          subscribedDatasetId = msg.datasetId;
          if (!subscribers.has(subscribedDatasetId)) {
            subscribers.set(subscribedDatasetId, new Set());
          }
          subscribers.get(subscribedDatasetId)!.add(ws);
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

  console.log("[WS] Progress WebSocket server initialised at /ws/progress");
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
