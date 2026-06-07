/**
 * MQTT & OPC-UA Live Data Adapter
 * ---------------------------------------------------------------------------
 * Connects to MQTT brokers (Mosquitto, EMQX, HiveMQ) and OPC-UA servers
 * to ingest real PLC/HMI sensor data into the platform's traffic pipeline.
 *
 * Supported message formats:
 *   - Sparkplug B (MQTT primary format for ICS)
 *   - Generic JSON payload {"timestamp", "tag", "value", "quality"}
 *   - OPC-UA NodeChange events (via node-opcua)
 *
 * Environment variables:
 *   MQTT_BROKER_URL     — e.g. mqtt://192.168.1.200:1883  (optional)
 *   MQTT_USERNAME       — broker auth username            (optional)
 *   MQTT_PASSWORD       — broker auth password            (optional)
 *   MQTT_TOPICS         — comma-separated topic list      (default: spBv1.0/#)
 *   MQTT_CLIENT_ID      — unique client ID                (default: sentinelguard-<pid>)
 *   MQTT_TLS_CA_PATH    — path to CA cert for TLS         (optional)
 *   OPCUA_ENDPOINT_URL  — e.g. opc.tcp://192.168.1.201:4840 (optional)
 *   OPCUA_NODE_IDS      — comma-separated NodeIds to monitor (optional)
 *   LIVE_DATA_ENABLED   — set to "1" to activate live ingest (default: "0")
 */

import { EventEmitter } from "events";
import { logger } from "./logger";
import * as db from "./db";
import { broadcastProgress } from "./wsProgress";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LiveDataPoint {
  timestamp: Date;
  sourceIp: string;
  destinationIp: string;
  sourcePort: number;
  destinationPort: number;
  protocol: string;
  functionCode: string;
  tag?: string;
  value?: number;
  quality?: "Good" | "Bad" | "Uncertain";
  packetSize: number;
  rawPayload?: string;
}

export type AdapterStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

interface AdapterStats {
  messagesReceived: number;
  messagesIngested: number;
  errorsCount: number;
  lastMessageAt: Date | null;
  connectedSince: Date | null;
  status: AdapterStatus;
}

// ─── Event Bus ────────────────────────────────────────────────────────────────

class LiveDataBus extends EventEmitter {
  private static instance: LiveDataBus;
  static getInstance() {
    if (!LiveDataBus.instance) LiveDataBus.instance = new LiveDataBus();
    return LiveDataBus.instance;
  }
}

export const liveDataBus = LiveDataBus.getInstance();

// ─── MQTT Adapter ────────────────────────────────────────────────────────────

const mqttStats: AdapterStats = {
  messagesReceived: 0,
  messagesIngested: 0,
  errorsCount: 0,
  lastMessageAt: null,
  connectedSince: null,
  status: "disconnected",
};

let mqttClient: any = null;
let mqttReconnectTimer: NodeJS.Timeout | null = null;
let mqttReconnectAttempts = 0;
const MQTT_MAX_RECONNECT_DELAY_MS = 30_000;

/**
 * Parse incoming MQTT message into a LiveDataPoint.
 * Supports Sparkplug B metric arrays and plain JSON.
 */
function parseMqttPayload(topic: string, payload: Buffer): LiveDataPoint[] {
  const points: LiveDataPoint[] = [];
  const now = new Date();

  try {
    const raw = payload.toString("utf8");
    const json = JSON.parse(raw);

    // Sparkplug B format: { timestamp, metrics: [{name, value, ...}] }
    if (Array.isArray(json.metrics)) {
      for (const m of json.metrics) {
        const val =
          typeof m.floatValue !== "undefined"
            ? m.floatValue
            : typeof m.doubleValue !== "undefined"
              ? m.doubleValue
              : typeof m.intValue !== "undefined"
                ? m.intValue
                : undefined;

        points.push({
          timestamp: m.timestamp ? new Date(m.timestamp) : now,
          sourceIp: extractIpFromTopic(topic) ?? "0.0.0.0",
          destinationIp: "192.168.1.100",
          sourcePort: 1883,
          destinationPort: 1883,
          protocol: "MQTT/SparkplugB",
          functionCode: "Publish",
          tag: String(m.name ?? ""),
          value: typeof val === "number" ? val : undefined,
          quality: m.isNull ? "Bad" : "Good",
          packetSize: payload.length,
          rawPayload: JSON.stringify(m),
        });
      }
    } else if (
      typeof json.value !== "undefined" ||
      typeof json.tag !== "undefined"
    ) {
      // Generic JSON format
      points.push({
        timestamp: json.timestamp ? new Date(json.timestamp) : now,
        sourceIp: extractIpFromTopic(topic) ?? "0.0.0.0",
        destinationIp: "192.168.1.100",
        sourcePort: 1883,
        destinationPort: 1883,
        protocol: "MQTT",
        functionCode: "Publish",
        tag: String(json.tag ?? topic),
        value:
          typeof json.value === "number" ? json.value : parseFloat(json.value),
        quality: json.quality ?? "Good",
        packetSize: payload.length,
        rawPayload: raw,
      });
    } else {
      // Unknown payload — record as raw
      points.push({
        timestamp: now,
        sourceIp: "0.0.0.0",
        destinationIp: "192.168.1.100",
        sourcePort: 1883,
        destinationPort: 1883,
        protocol: "MQTT",
        functionCode: topic,
        packetSize: payload.length,
        rawPayload: raw.slice(0, 512),
      });
    }
  } catch {
    // Binary payload — record size only
    points.push({
      timestamp: now,
      sourceIp: "0.0.0.0",
      destinationIp: "192.168.1.100",
      sourcePort: 1883,
      destinationPort: 1883,
      protocol: "MQTT",
      functionCode: topic,
      packetSize: payload.length,
    });
  }

  return points;
}

function extractIpFromTopic(topic: string): string | null {
  // spBv1.0/groupId/DDATA/edgeNodeId → try to extract node IP from DB lookup
  // Fallback: return null and let caller supply default
  const parts = topic.split("/");
  const ipLike = parts.find(p => /^\d+\.\d+\.\d+\.\d+$/.test(p));
  return ipLike ?? null;
}

async function persistDataPoint(point: LiveDataPoint) {
  try {
    await db.createTrafficLog({
      timestamp: point.timestamp,
      sourceIp: point.sourceIp,
      destinationIp: point.destinationIp,
      sourcePort: point.sourcePort,
      destinationPort: point.destinationPort,
      protocol: point.protocol,
      functionCode: point.functionCode,
      packetSize: point.packetSize,
      isAnomaly: false,
      anomalyScore: 0,
    });
    mqttStats.messagesIngested++;
  } catch (err: any) {
    mqttStats.errorsCount++;
    logger.warn("[MQTT Adapter] Failed to persist data point", {
      message: err?.message,
    });
  }
}

export async function startMqttAdapter(): Promise<void> {
  if (process.env.LIVE_DATA_ENABLED !== "1") {
    logger.info(
      "[MQTT Adapter] Disabled (LIVE_DATA_ENABLED != 1). Using synthetic data generator."
    );
    return;
  }

  const brokerUrl = process.env.MQTT_BROKER_URL;
  if (!brokerUrl) {
    logger.warn("[MQTT Adapter] MQTT_BROKER_URL not set. Adapter not started.");
    return;
  }

  // Dynamic import so mqtt is optional dependency — won't crash if not installed
  let mqtt: any;
  try {
    mqtt = await import("mqtt");
  } catch {
    logger.error(
      "[MQTT Adapter] 'mqtt' package not installed. Run: pnpm add mqtt"
    );
    return;
  }

  const topics = (
    process.env.MQTT_TOPICS ?? "spBv1.0/#,ot/sensors/#,plc/data/#"
  )
    .split(",")
    .map(t => t.trim());
  const clientId = process.env.MQTT_CLIENT_ID ?? `sentinelguard-${process.pid}`;

  const connectOptions: Record<string, any> = {
    clientId,
    clean: true,
    reconnectPeriod: 0, // we manage reconnect manually
    connectTimeout: 10_000,
  };

  if (process.env.MQTT_USERNAME)
    connectOptions.username = process.env.MQTT_USERNAME;
  if (process.env.MQTT_PASSWORD)
    connectOptions.password = process.env.MQTT_PASSWORD;

  if (process.env.MQTT_TLS_CA_PATH) {
    const fs = await import("fs");
    connectOptions.ca = fs.readFileSync(process.env.MQTT_TLS_CA_PATH);
    connectOptions.rejectUnauthorized = true;
  }

  const scheduleReconnect = () => {
    if (mqttReconnectTimer) return;
    const delay = Math.min(
      1000 * 2 ** mqttReconnectAttempts,
      MQTT_MAX_RECONNECT_DELAY_MS
    );
    mqttReconnectAttempts++;
    mqttStats.status = "disconnected";
    logger.info(
      `[MQTT Adapter] Reconnecting in ${delay / 1000}s (attempt ${mqttReconnectAttempts})`
    );
    mqttReconnectTimer = setTimeout(() => {
      mqttReconnectTimer = null;
      void startMqttAdapter();
    }, delay);
  };

  mqttStats.status = "connecting";
  logger.info(
    `[MQTT Adapter] Connecting to ${brokerUrl} | topics: ${topics.join(", ")}`
  );

  mqttClient = mqtt.connect(brokerUrl, connectOptions);

  mqttClient.on("connect", () => {
    mqttReconnectAttempts = 0;
    mqttStats.status = "connected";
    mqttStats.connectedSince = new Date();
    logger.info(`[MQTT Adapter] Connected to ${brokerUrl}`);
    mqttClient.subscribe(topics, { qos: 1 }, (err: any) => {
      if (err)
        logger.error("[MQTT Adapter] Subscribe failed", {
          message: err?.message,
        });
      else logger.info(`[MQTT Adapter] Subscribed to ${topics.length} topics`);
    });
    broadcastProgress({
      type: "progress",
      datasetId: -1,
      progress: 100,
      message: "MQTT adapter connected",
      status: "complete",
    });
  });

  mqttClient.on("message", (topic: string, payload: Buffer) => {
    mqttStats.messagesReceived++;
    mqttStats.lastMessageAt = new Date();
    const points = parseMqttPayload(topic, payload);
    for (const point of points) {
      liveDataBus.emit("datapoint", point);
      void persistDataPoint(point);
    }
  });

  mqttClient.on("error", (err: any) => {
    mqttStats.status = "error";
    mqttStats.errorsCount++;
    logger.error("[MQTT Adapter] Connection error", { message: err?.message });
  });

  mqttClient.on("close", () => {
    mqttStats.status = "disconnected";
    logger.warn("[MQTT Adapter] Connection closed");
    scheduleReconnect();
  });

  mqttClient.on("offline", () => {
    mqttStats.status = "disconnected";
    logger.warn("[MQTT Adapter] Client offline");
  });
}

export function stopMqttAdapter(): void {
  if (mqttReconnectTimer) {
    clearTimeout(mqttReconnectTimer);
    mqttReconnectTimer = null;
  }
  if (mqttClient) {
    try {
      mqttClient.end(true);
    } catch {
      /* ignore */
    }
    mqttClient = null;
  }
  mqttStats.status = "disconnected";
  logger.info("[MQTT Adapter] Stopped");
}

export function getMqttStats(): AdapterStats & { type: "mqtt" } {
  return { type: "mqtt", ...mqttStats };
}

// ─── OPC-UA Adapter ──────────────────────────────────────────────────────────

const opcuaStats: AdapterStats = {
  messagesReceived: 0,
  messagesIngested: 0,
  errorsCount: 0,
  lastMessageAt: null,
  connectedSince: null,
  status: "disconnected",
};

let opcuaSession: any = null;
let opcuaClient: any = null;
let opcuaSubscription: any = null;

export async function startOpcuaAdapter(): Promise<void> {
  if (process.env.LIVE_DATA_ENABLED !== "1") return;

  const endpointUrl = process.env.OPCUA_ENDPOINT_URL;
  if (!endpointUrl) {
    logger.info(
      "[OPC-UA Adapter] OPCUA_ENDPOINT_URL not set. Adapter not started."
    );
    return;
  }

  let opcua: any;
  try {
    opcua = await import("node-opcua");
  } catch {
    logger.error(
      "[OPC-UA Adapter] 'node-opcua' package not installed. Run: pnpm add node-opcua"
    );
    return;
  }

  const nodeIds = (process.env.OPCUA_NODE_IDS ?? "ns=2;i=2,ns=2;i=3,ns=2;i=4")
    .split(",")
    .map(n => n.trim());

  try {
    opcuaStats.status = "connecting";
    logger.info(`[OPC-UA Adapter] Connecting to ${endpointUrl}`);

    opcuaClient = opcua.OPCUAClient.create({
      endpointMustExist: false,
      connectionStrategy: {
        initialDelay: 1000,
        maxDelay: 30_000,
        maxRetry: 10,
      },
    });

    await opcuaClient.connect(endpointUrl);
    opcuaSession = await opcuaClient.createSession();
    opcuaStats.status = "connected";
    opcuaStats.connectedSince = new Date();
    logger.info(
      `[OPC-UA Adapter] Session established. Monitoring ${nodeIds.length} nodes.`
    );

    opcuaSubscription = await opcuaSession.createSubscription2({
      requestedPublishingInterval: 1000,
      requestedMaxKeepAliveCount: 20,
      maxNotificationsPerPublish: 100,
      publishingEnabled: true,
      priority: 10,
    });

    for (const nodeId of nodeIds) {
      const item = await opcuaSubscription.monitor(
        { nodeId, attributeId: opcua.AttributeIds.Value },
        { samplingInterval: 1000, discardOldest: true, queueSize: 10 },
        opcua.TimestampsToReturn.Both
      );

      item.on("changed", async (dataValue: any) => {
        opcuaStats.messagesReceived++;
        opcuaStats.lastMessageAt = new Date();

        const point: LiveDataPoint = {
          timestamp: dataValue.sourceTimestamp ?? new Date(),
          sourceIp: new URL(endpointUrl).hostname,
          destinationIp: "192.168.1.100",
          sourcePort: parseInt(new URL(endpointUrl).port ?? "4840"),
          destinationPort: 4840,
          protocol: "OPC-UA",
          functionCode: "NodeChange",
          tag: nodeId,
          value:
            typeof dataValue.value?.value === "number"
              ? dataValue.value.value
              : undefined,
          quality: dataValue.statusCode?.isGood()
            ? "Good"
            : dataValue.statusCode?.isUncertain()
              ? "Uncertain"
              : "Bad",
          packetSize: 64,
        };

        liveDataBus.emit("datapoint", point);
        await persistDataPoint(point);
        opcuaStats.messagesIngested++;
      });
    }
  } catch (err: any) {
    opcuaStats.status = "error";
    opcuaStats.errorsCount++;
    logger.error("[OPC-UA Adapter] Failed to connect", {
      message: err?.message,
    });
  }
}

export async function stopOpcuaAdapter(): Promise<void> {
  try {
    if (opcuaSubscription) {
      await opcuaSubscription.terminate();
      opcuaSubscription = null;
    }
    if (opcuaSession) {
      await opcuaSession.close();
      opcuaSession = null;
    }
    if (opcuaClient) {
      await opcuaClient.disconnect();
      opcuaClient = null;
    }
    opcuaStats.status = "disconnected";
    logger.info("[OPC-UA Adapter] Stopped");
  } catch (err: any) {
    logger.warn("[OPC-UA Adapter] Error during stop", {
      message: err?.message,
    });
  }
}

export function getOpcuaStats(): AdapterStats & { type: "opcua" } {
  return { type: "opcua", ...opcuaStats };
}

// ─── Unified start/stop ───────────────────────────────────────────────────────

export async function startLiveDataAdapters(): Promise<void> {
  await Promise.allSettled([startMqttAdapter(), startOpcuaAdapter()]);
}

export async function stopLiveDataAdapters(): Promise<void> {
  stopMqttAdapter();
  await stopOpcuaAdapter();
}

export function getLiveAdapterStats() {
  return {
    mqtt: getMqttStats(),
    opcua: getOpcuaStats(),
    liveEnabled: process.env.LIVE_DATA_ENABLED === "1",
  };
}
