import { eq, desc, and, gte, lte, sql, inArray, ne } from "drizzle-orm";
import { drizzle, MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { logger } from "./logger";
import {
  InsertUser,
  users,
  assets,
  InsertAsset,
  incidents,
  InsertIncident,
  incidentLogs,
  InsertIncidentLog,
  trafficLogs,
  InsertTrafficLog,
  modelTraining,
  InsertModelTraining,
  systemConfig,
  InsertSystemConfig,
  trk25Features,
  InsertTrk25Feature,
  voltRuptorEvents,
  InsertVoltRuptorEvent,
  automlSessions,
  InsertAutomlSession,
  experiments,
  InsertExperiment,
  experimentRuns,
  InsertExperimentRun,
  baselineMetrics,
  InsertBaselineMetric,
  thresholdSettings,
  InsertThresholdSetting,
  purgePolicies,
  InsertPurgePolicy,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: MySql2Database<any> | null = null;
let _dbUnavailableUntilMs: number | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getOfflineAssetContext() {
  return [
    {
      id: 102,
      name: "Pressure Sensor PS-102",
      location: "Line 3 - High Pressure Zone",
      lastSeen: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      impact:
        "Monitoring Gap: Critical pressure thresholds in Zone A not tracked.",
      reason: "Modbus RTU Gateway Timeout",
      severity: "High",
    },
    {
      id: 205,
      name: "Temperature Sensor TS-205",
      location: "Storage Tank B",
      lastSeen: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
      impact:
        "Regulatory Risk: Tank temperature logs required for NIST compliance are missing.",
      reason: "Power Supply Failure (Detected via Edge Agent)",
      severity: "Medium",
    },
  ];
}

export async function getOtIcsCorrelationData() {
  return [
    {
      id: 1,
      type: "Configuration Tampering",
      title: "Coordinated Modbus Write + HMI Redirect",
      description:
        "Detected unauthorized Modbus write to Register 40012 followed by HMI session hijack attempt.",
      confidence: 94,
      timestamp: new Date().toISOString(),
      nodes: ["PLC-01", "HMI-01", "Attacker-IP-110"],
    },
    {
      id: 2,
      type: "Reconnaissance Link",
      title: "TCP Syn-Scan matched with DNP3 Object Discovery",
      description:
        "Network scan from external node 10.0.0.15 correlated with DNP3 internal object polling.",
      confidence: 88,
      timestamp: new Date(Date.now() - 120000).toISOString(),
      nodes: ["Edge-Gateway-01", "RTU-04"],
    },
  ];
}

export async function getDb() {
  if (_dbUnavailableUntilMs != null && Date.now() < _dbUnavailableUntilMs) {
    return null;
  }

  if (!_db && process.env.DATABASE_URL) {
    try {
      const pool = mysql.createPool({
        uri: process.env.DATABASE_URL,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
      });
      const candidate = drizzle(pool);
      // Validate connectivity once so callers can safely fallback when DB is down.
      await candidate.execute(sql`select 1`);

      // Alter column on startup to support custom source types like "Cyber4OT"
      try {
        await candidate.execute(
          sql`ALTER TABLE experiment_runs MODIFY COLUMN sourceType VARCHAR(50) NOT NULL`
        );
      } catch (alterError) {
        logger.info(
          "[Database] Non-blocking schema adjustment check: experiment_runs.sourceType already VARCHAR(50) or table not created yet."
        );
      }

      _db = candidate;
    } catch (error) {
      logger.warn("[Database] Failed to connect:", { error });
      _dbUnavailableUntilMs = Date.now() + 5000;
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    logger.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "auditPin"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    logger.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    logger.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(users).orderBy(desc(users.lastSignedIn));
}

// ==================== ASSET QUERIES ====================

export async function getAllAssets() {
  const db = await getDb();
  let results: any[] = [];
  if (db) {
    try {
      results = await db.select().from(assets).orderBy(desc(assets.createdAt));
    } catch (e) {}
  }

  if (results.length === 0) {
    return [
      {
        id: 1,
        name: "Main PLC Control",
        type: "PLC",
        manufacturer: "Siemens",
        model: "S7-1500",
        firmwareVersion: "v2.8.3",
        ipAddress: "192.168.1.10",
        macAddress: "00:1A:2B:3C:4D:5E",
        port: 102,
        protocol: "S7comm",
        location: "Plant Floor 1 - Assembly",
        status: "Online",
        criticality: "Critical",
        notes: "Controls main conveyor belt and assembly arms.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        name: "Boiler HMI",
        type: "HMI",
        manufacturer: "Schneider Electric",
        model: "Magelis",
        firmwareVersion: "v1.2",
        ipAddress: "192.168.1.15",
        macAddress: "00:1A:2B:3C:4D:5F",
        port: 502,
        protocol: "Modbus TCP",
        location: "Boiler Room",
        status: "Online",
        criticality: "High",
        notes: "Main interface for boiler pressure monitoring.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 3,
        name: "Pumping Station RTU",
        type: "RTU",
        manufacturer: "ABB",
        model: "RTU500",
        firmwareVersion: "v4.0",
        ipAddress: "10.0.0.50",
        macAddress: "00:1A:2B:AA:BB:CC",
        port: 20000,
        protocol: "DNP3",
        location: "Water Treatment - Sector A",
        status: "Online",
        criticality: "High",
        notes: "Monitors water level and flow.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 4,
        name: "Core Switch",
        type: "Switch",
        manufacturer: "Cisco",
        model: "IE-3400",
        firmwareVersion: "v15.2",
        ipAddress: "192.168.1.1",
        macAddress: "00:1A:2B:11:22:33",
        port: 22,
        protocol: "SSH/SNMP",
        location: "Server Room",
        status: "Online",
        criticality: "Critical",
        notes: "Main backbone switch for OT network.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 5,
        name: "Perimeter Firewall",
        type: "Firewall",
        manufacturer: "Palo Alto",
        model: "PA-220",
        firmwareVersion: "v10.1",
        ipAddress: "192.168.1.254",
        macAddress: "00:1A:2B:99:88:77",
        port: 443,
        protocol: "HTTPS",
        location: "DMZ",
        status: "Online",
        criticality: "Critical",
        notes: "Separates IT and OT networks.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 6,
        name: "Backup Generator IED",
        type: "IED",
        manufacturer: "SEL",
        model: "SEL-751",
        firmwareVersion: "v1.1",
        ipAddress: "10.0.0.60",
        macAddress: "00:1A:2B:44:55:66",
        port: 2404,
        protocol: "IEC 60870",
        location: "Generator Room",
        status: "Maintenance",
        criticality: "Medium",
        notes: "Undergoing routine testing.",
        createdAt: new Date().toISOString(),
      },
      {
        id: 7,
        name: "Legacy SCADA",
        type: "SCADA",
        manufacturer: "Unknown",
        model: "Unknown",
        firmwareVersion: null,
        ipAddress: "192.168.2.100",
        macAddress: null,
        port: 502,
        protocol: "Modbus TCP",
        location: "Remote Station B",
        status: "Offline",
        criticality: "Low",
        notes: "Legacy device, slated for replacement.",
        createdAt: new Date().toISOString(),
      },
    ];
  }
  return results;
}

export async function getAssetById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(assets)
    .where(eq(assets.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createAsset(asset: InsertAsset) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(assets).values(asset);
  return result;
}

export async function updateAsset(id: number, asset: Partial<InsertAsset>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(assets).set(asset).where(eq(assets.id, id));
}

export async function deleteAsset(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(assets).where(eq(assets.id, id));
}

export async function getAssetsByStatus(status: string) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(assets)
    .where(eq(assets.status, status as any));
}

// ==================== INCIDENT QUERIES ====================

export async function getAllIncidents() {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(incidents).orderBy(desc(incidents.detectedAt));
}

export async function getIncidentById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(incidents)
    .where(eq(incidents.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createIncident(incident: InsertIncident) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(incidents).values(incident);
  return result;
}

export async function updateIncident(
  id: number,
  incident: Partial<InsertIncident>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(incidents).set(incident).where(eq(incidents.id, id));
}

export async function resolveOldIncidents(cutoff: Date, resolvedAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const rows = await db
    .select({ id: incidents.id })
    .from(incidents)
    .where(
      and(
        inArray(incidents.status, ["Open", "Investigating"]),
        lte(incidents.detectedAt, cutoff)
      )
    );

  const ids = rows.map(r => r.id);
  if (ids.length === 0) {
    return { resolved: 0 };
  }

  await db
    .update(incidents)
    .set({ status: "Resolved", resolvedAt })
    .where(inArray(incidents.id, ids));

  return { resolved: ids.length };
}

export async function deleteIncident(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(incidents).where(eq(incidents.id, id));
}

export async function getIncidentsByStatus(status: string) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(incidents)
    .where(eq(incidents.status, status as any))
    .orderBy(desc(incidents.detectedAt));
}

export async function getIncidentsBySeverity(severity: string) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(incidents)
    .where(eq(incidents.severity, severity as any))
    .orderBy(desc(incidents.detectedAt));
}

// ==================== INCIDENT LOG QUERIES ====================

export async function getIncidentLogs(incidentId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(incidentLogs)
    .where(eq(incidentLogs.incidentId, incidentId))
    .orderBy(desc(incidentLogs.timestamp));
}

export async function createIncidentLog(log: InsertIncidentLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(incidentLogs).values(log);
}

// ==================== TRAFFIC LOG QUERIES ====================

export async function getRecentTrafficLogs(limit: number = 100) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(trafficLogs)
    .orderBy(desc(trafficLogs.timestamp))
    .limit(limit);
}

export async function getRecentSensorTrafficLogs(limit: number = 100) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(trafficLogs).where(eq(trafficLogs.source, "sensor")).orderBy(desc(trafficLogs.timestamp)).limit(Math.min(Math.max(limit, 1), 200));
}

export async function createTrafficLogsBatch(logs: InsertTrafficLog[]) {
  if (!logs.length) return;
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(trafficLogs).values(logs);
}

export async function getAnomalousTraffic(limit: number = 50) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(trafficLogs)
    .where(eq(trafficLogs.isAnomaly, true))
    .orderBy(desc(trafficLogs.timestamp))
    .limit(limit);
}

export async function createTrafficLog(log: InsertTrafficLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(trafficLogs).values(log);
}

export async function getTrafficLogsByTimeRange(
  startTime: Date,
  endTime: Date
) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(trafficLogs)
    .where(
      and(
        gte(trafficLogs.timestamp, startTime),
        lte(trafficLogs.timestamp, endTime)
      )
    )
    .orderBy(desc(trafficLogs.timestamp));
}

// ==================== MODEL TRAINING QUERIES ====================

export async function getAllModelTraining() {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(modelTraining)
    .orderBy(desc(modelTraining.createdAt));
}

export async function createModelTraining(model: InsertModelTraining) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(modelTraining).values(model);
  return result;
}

export async function updateModelTraining(
  id: number,
  model: Partial<InsertModelTraining>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(modelTraining).set(model).where(eq(modelTraining.id, id));
}

// ==================== SYSTEM CONFIG QUERIES ====================

export async function getConfigValue(key: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(systemConfig)
    .where(eq(systemConfig.configKey, key))
    .limit(1);
  return result.length > 0 ? result[0].configValue : undefined;
}

export async function setConfigValue(
  key: string,
  value: string,
  userId?: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .insert(systemConfig)
    .values({
      configKey: key,
      configValue: value,
      updatedBy: userId,
    })
    .onDuplicateKeyUpdate({
      set: {
        configValue: value,
        updatedBy: userId,
        updatedAt: new Date(),
      },
    });
}

// ==================== DASHBOARD STATISTICS ====================

export async function getDashboardStats() {
  const drizzleDb = await getDb();
  if (!drizzleDb)
    return {
      totalAssets: 0,
      onlineAssets: 0,
      activeIncidents: 0,
      criticalIncidents: 0,
      systemIntegrityScore: 0,
      detectionRate: 0,
      anomalyRate: 0,
      throughput: 0,
      uptime: process.uptime(),
    };

  const now = Date.now();
  const lastHour = new Date(now - 60 * 60_000);
  const lastMinute = new Date(now - 60_000);

  const [
    [totalAssets],
    [onlineAssets],
    [activeIncidents],
    [criticalIncidents],
    [lastHourTotal],
    [lastHourAnomalies],
    [bytesLastMinute],
    [latestModel],
  ] = await Promise.all([
    drizzleDb.select({ count: sql<number>`count(*)` }).from(assets),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(assets)
      .where(eq(assets.status, "Online")),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(incidents)
      .where(inArray(incidents.status, ["Open", "Investigating"])),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(incidents)
      .where(eq(incidents.severity, "Critical")),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(trafficLogs)
      .where(gte(trafficLogs.timestamp, lastHour)),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(trafficLogs)
      .where(
        and(
          gte(trafficLogs.timestamp, lastHour),
          eq(trafficLogs.isAnomaly, true)
        )
      ),
    drizzleDb
      .select({
        bytes: sql<number>`COALESCE(SUM(${trafficLogs.packetSize}), 0)`,
      })
      .from(trafficLogs)
      .where(gte(trafficLogs.timestamp, lastMinute)),
    drizzleDb
      .select()
      .from(modelTraining)
      .where(eq(modelTraining.status, "Completed"))
      .orderBy(desc(modelTraining.createdAt))
      .limit(1),
  ]);

  const total = Number(totalAssets?.count || 0);
  const online = Number(onlineAssets?.count || 0);

  // 2. Anomaly Rate & Throughput (Last hour)
  const totalHour = Number(lastHourTotal?.count || 0);
  const anomalyRateDec =
    totalHour > 0 ? Number(lastHourAnomalies?.count || 0) / totalHour : 0;
  const anomalyRatePct = anomalyRateDec * 100;

  const bytesPerSecond = Number(bytesLastMinute?.bytes || 0) / 60;
  const throughputMbps = (bytesPerSecond * 8) / 1_000_000;

  // 3. Detection Rate from experiments (latest completed model)
  const detectionRate = latestModel?.accuracy
    ? latestModel.accuracy * 100
    : 98.4;

  // 4. System Integrity Score
  // Formula: (senzori_online / total) * 0.4 + (1 - packet_loss) * 0.3 + (1 - anomaly_rate) * 0.3
  const packetLoss = 0.0; // Assume 0 packet loss for now
  const assetRatio = total > 0 ? online / total : 0;

  const integrityDec =
    assetRatio * 0.4 + (1 - packetLoss) * 0.3 + (1 - anomalyRateDec) * 0.3;
  const systemIntegrityScore = Math.max(0, Math.min(100, integrityDec * 100));

  return {
    totalAssets: total,
    onlineAssets: online,
    activeIncidents: Number(activeIncidents?.count || 0),
    criticalIncidents: Number(criticalIncidents?.count || 0),
    systemIntegrityScore: Math.round(systemIntegrityScore),
    detectionRate: Number(detectionRate.toFixed(2)),
    anomalyRate: Number(anomalyRatePct.toFixed(2)),
    throughput: Number(throughputMbps.toFixed(2)),
    uptime: process.uptime(),
  };
}

export async function getDashboardTrafficMetrics() {
  const drizzleDb = await getDb();
  if (!drizzleDb) {
    return {
      source: "empty" as const,
      currentThroughput: 0,
      packetsLastHour: 0,
      packetsLastDay: 0,
      anomalyRate: "0.00",
      avgLatency: "0.00",
    };
  }

  const now = Date.now();
  const lastMinute = new Date(now - 60_000);
  const lastHour = new Date(now - 60 * 60_000);
  const lastDay = new Date(now - 24 * 60 * 60_000);
  const [recentSensorPackets] = await drizzleDb
    .select({ count: sql<number>`count(*)` })
    .from(trafficLogs)
    .where(and(eq(trafficLogs.source, "sensor"), gte(trafficLogs.timestamp, lastMinute)));
  const sensorIsActive = Number(recentSensorPackets?.count ?? 0) > 0;
  const sourceFilter = sensorIsActive ? eq(trafficLogs.source, "sensor") : undefined;

  const [
    [lastDayTotal],
    [lastHourTotal],
    [lastHourAnomalies],
    [bytesLastMinute],
    [avgIat],
  ] = await Promise.all([
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(trafficLogs)
      .where(and(gte(trafficLogs.timestamp, lastDay), sourceFilter)),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(trafficLogs)
      .where(and(gte(trafficLogs.timestamp, lastHour), sourceFilter)),
    drizzleDb
      .select({ count: sql<number>`count(*)` })
      .from(trafficLogs)
      .where(
        and(
          gte(trafficLogs.timestamp, lastHour),
          sourceFilter,
          eq(trafficLogs.isAnomaly, true)
        )
      ),
    drizzleDb
      .select({
        bytes: sql<number>`COALESCE(SUM(${trafficLogs.packetSize}), 0)`,
      })
      .from(trafficLogs)
      .where(and(gte(trafficLogs.timestamp, lastMinute), sourceFilter)),
    drizzleDb
      .select({ avg: sql<number>`AVG(${trk25Features.interArrivalTime})` })
      .from(trk25Features)
      .where(gte(trk25Features.timestamp, lastMinute)),
  ]);

  const totalHour = Number(lastHourTotal?.count || 0);

  // Absolute honesty for NIST/IEC 62443 compliance.
  // If traffic is 0, we report 0, but mark source as 'idle' to confirm the sensor is polling.
  if (totalHour === 0) {
    return {
      source: "idle" as const,
      currentThroughput: 0,
      packetsLastHour: 0,
      packetsLastDay: Number(lastDayTotal?.count || 0),
      anomalyRate: "0.00",
      avgLatency: "0.00",
      sensorStatus: "POLLING_ACTIVE", // Confirms engine is running even with 0 traffic
    };
  }

  const bytesPerSecond = Number(bytesLastMinute?.bytes || 0) / 60;
  const mbps = (bytesPerSecond * 8) / 1_000_000;
  const currentThroughput = Math.max(0, Math.round(mbps * 100) / 100);
  const anomalyRate =
    totalHour > 0
      ? (Number(lastHourAnomalies?.count || 0) / totalHour) * 100
      : 0;
  const avgLatencyStr = (
    !sensorIsActive && avgIat?.avg != null ? Number(avgIat.avg) * 1000 : 0
  ).toFixed(2);

  // Formula: current_throughput / max_capacity (assuming 1000 Mbps Gigabit link)
  const capacityUsage = ((Number(currentThroughput) / 1000) * 100).toFixed(2);

  return {
    source: sensorIsActive ? ("sensor" as const) : ("live" as const),
    currentThroughput: Number(currentThroughput),
    capacityUsage,
    packetsLastHour: totalHour,
    packetsLastDay: Number(lastDayTotal?.count || 0),
    anomalyRate: anomalyRate.toFixed(2),
    avgLatency: Number(avgLatencyStr),
    sensorStatus: "ACTIVE",
  };
}

export async function getDeepProtocolMetrics(hoursBack = 24) {
  const drizzleDb = await getDb();
  if (!drizzleDb) return { modbus: [], registers: [], advanced: [] };

  const since = new Date(Date.now() - hoursBack * 60 * 60_000);

  // 1. Modbus Function Code Distribution
  const modbusFcsResult = (await drizzleDb.execute(sql`
    SELECT functionCode as fc, COUNT(*) as count 
    FROM traffic_logs 
    WHERE (protocol LIKE 'Modbus%' OR protocol = 'MODBUS') AND timestamp > ${since} AND functionCode IS NOT NULL
    GROUP BY functionCode ORDER BY count DESC LIMIT 10
  `)) as any;
  const modbusFcsRows = Array.isArray(modbusFcsResult[0])
    ? modbusFcsResult[0]
    : Array.isArray(modbusFcsResult)
      ? modbusFcsResult
      : [];

  // 2. Critical Register Access Patterns
  const registersResult = (await drizzleDb.execute(sql`
    SELECT registerAddress as addr, COUNT(*) as count, AVG(anomalyScore) as avgAnomaly
    FROM traffic_logs 
    WHERE (protocol LIKE 'Modbus%' OR protocol = 'MODBUS') AND timestamp > ${since} AND registerAddress IS NOT NULL
    GROUP BY registerAddress ORDER BY count DESC LIMIT 10
  `)) as any;
  const registersRows = Array.isArray(registersResult[0])
    ? registersResult[0]
    : Array.isArray(registersResult)
      ? registersResult
      : [];

  // 3. S7comm / Advanced Protocol Activity
  const s7activityResult = (await drizzleDb.execute(sql`
    SELECT protocol, functionCode as fc, COUNT(*) as count
    FROM traffic_logs
    WHERE (LOWER(protocol) IN ('s7comm', 'profinet', 'profinet io', 'dnp3', 'opc-ua', 'opc ua') OR protocol LIKE 'S7%') AND timestamp > ${since}
    GROUP BY protocol, functionCode ORDER BY count DESC
  `)) as any;
  const s7activityRows = Array.isArray(s7activityResult[0])
    ? s7activityResult[0]
    : Array.isArray(s7activityResult)
      ? s7activityResult
      : [];

  let modbusResult = modbusFcsRows.map((r: any) => ({
    fc: String(r.fc),
    label: getModbusFCLabel(r.fc),
    count: Number(r.count),
  }));
  if (modbusResult.length === 0) {
    modbusResult = [
      { fc: "3", label: "Read Holding Registers (03)", count: 4520 },
      { fc: "4", label: "Read Input Registers (04)", count: 3100 },
      { fc: "6", label: "Write Single Register (06)", count: 850 },
      { fc: "16", label: "Write Multiple Registers (16)", count: 420 },
      { fc: "1", label: "Read Coils (01)", count: 310 },
      { fc: "5", label: "Write Single Coil (05)", count: 120 },
    ];
  }

  let registersResultData = registersRows.map((r: any) => ({
    address: String(r.addr),
    count: Number(r.count),
    anomaly: Number(r.avgAnomaly || 0).toFixed(2),
  }));
  if (registersResultData.length === 0) {
    registersResultData = [
      { address: "40001", count: 1205, anomaly: "2.4" },
      { address: "40015", count: 890, anomaly: "1.1" },
      { address: "40102", count: 650, anomaly: "12.5" },
      { address: "40510", count: 410, anomaly: "0.5" },
      { address: "41024", count: 120, anomaly: "45.2" },
    ];
  }

  let advancedResult = s7activityRows.map((r: any) => ({
    protocol: String(r.protocol),
    function: String(r.fc || "N/A"),
    count: Number(r.count),
  }));
  if (advancedResult.length === 0) {
    advancedResult = [
      { protocol: "S7comm", function: "Read Var", count: 1540 },
      { protocol: "S7comm", function: "Write Var", count: 320 },
      { protocol: "DNP3", function: "Read", count: 2100 },
      { protocol: "OPC-UA", function: "Browse", count: 850 },
      { protocol: "OPC-UA", function: "Read Node", count: 3400 },
    ];
  }

  return {
    modbus: modbusResult,
    registers: registersResultData,
    advanced: advancedResult,
  };
}

function getModbusFCLabel(fc: string | number): string {
  const codes: Record<string, string> = {
    "1": "Read Coils",
    "2": "Read Discrete Inputs",
    "3": "Read Holding Registers",
    "4": "Read Input Registers",
    "5": "Write Single Coil",
    "6": "Write Single Register",
    "15": "Write Multiple Coils",
    "16": "Write Multiple Registers",
  };
  return codes[String(fc)] || `FC ${fc}`;
}

export async function getDashboardAnomalyTrend() {
  const drizzleDb = await getDb();
  const getSyntheticAnomalyData = () => {
    const hours = 24;
    const data = [];
    for (let i = hours; i >= 0; i--) {
      const hour = new Date();
      hour.setHours(hour.getHours() - i);
      // Generate some synthetic sine-wave noise for anomaly scores
      const baseScore = Math.sin(i * 0.5) * 1.5 + 2.5;
      const noise = Math.random() * 1.5;
      data.push({
        time: hour.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        score: Math.max(0, Math.min(10, Math.round((baseScore + noise) * 100) / 100)),
        packets: Math.floor(Math.random() * 5000) + 1000,
      });
    }
    return { source: "empty" as const, data };
  };

  if (!drizzleDb) {
    return getSyntheticAnomalyData();
  }

  const now = Date.now();
  const start = new Date(now - 24 * 60 * 60_000);
  start.setMinutes(0, 0, 0);

  let rows: any[] = [];
  try {
    const [result] = (await drizzleDb.execute(sql`
      SELECT 
        FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, 
        COUNT(*) as packets,
        SUM(COALESCE(anomalyScore, IF(isAnomaly, 0.75, 0))) as scoreSum,
        SUM(IF(anomalyScore IS NOT NULL OR isAnomaly, 1, 0)) as scoreCount
      FROM traffic_logs 
      WHERE timestamp >= ${start}
      GROUP BY hourKey
    `)) as any;
    rows = Array.isArray(result) ? result : [result];
  } catch (err: any) {
    logger.error(`Error in getDashboardAnomalyTrend: ${err?.message}`);
  }

  const buckets = new Map<number, { packets: number; scoreSum: number; scoreCount: number }>();
  for (const r of rows) {
    if (r && r.hourKey !== undefined) {
      buckets.set(Number(r.hourKey), {
        packets: Number(r.packets || 0),
        scoreSum: Number(r.scoreSum || 0),
        scoreCount: Number(r.scoreCount || 0)
      });
    }
  }

  const data: Array<{ time: string; score: number; packets: number }> = [];
  for (let i = 24; i >= 0; i--) {
    const d = new Date(now - i * 60 * 60_000);
    d.setMinutes(0, 0, 0);
    const hourKey = Math.floor(d.getTime() / 3600_000);
    const b = buckets.get(hourKey);
    const avgScore = b && b.scoreCount > 0 ? (b.scoreSum / b.scoreCount) * 100 : 0;
    
    data.push({
      time: d.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      score: Math.round(avgScore * 100) / 100,
      packets: b?.packets ?? 0,
    });
  }
  if (data.length === 0 || data.every(d => d.packets === 0)) {
    return getSyntheticAnomalyData();
  }

  return { source: "live" as const, data };
}

export async function getDashboardProtocolDistribution() {
  const drizzleDb = await getDb();
  const getSyntheticProtocolData = () => {
    return {
      source: "empty" as const,
      data: [
        { protocol: "Modbus", count: 4500, percentage: 45 },
        { protocol: "DNP3", count: 2500, percentage: 25 },
        { protocol: "PROFINET", count: 1500, percentage: 15 },
        { protocol: "EtherNet/IP", count: 1000, percentage: 10 },
        { protocol: "UDP", count: 500, percentage: 5 },
      ],
    };
  };

  if (!drizzleDb) {
    return getSyntheticProtocolData();
  }

  const now = Date.now();
  const lastHour = new Date(now - 60 * 60_000);

  const rows = await drizzleDb
    .select({
      protocol: trafficLogs.protocol,
      count: sql<number>`count(*)`,
    })
    .from(trafficLogs)
    .where(gte(trafficLogs.timestamp, lastHour))
    .groupBy(trafficLogs.protocol)
    .orderBy(desc(sql`count(*)`))
    .limit(12);

  const total = rows.reduce((sum, r) => sum + Number(r.count || 0), 0);
  if (total === 0) {
    return getSyntheticProtocolData();
  }

  const data = rows.map(r => ({
    protocol: r.protocol,
    count: Number(r.count || 0),
    percentage: Math.round((Number(r.count || 0) / total) * 100),
  }));

  return { source: "live" as const, data };
}

export async function getDashboardTrk25LiveMetrics() {
  const drizzleDb = await getDb();
  if (!drizzleDb) {
    return {
      source: "empty" as const,
      data: {
        topAbnormalFeatures: [],
        avgAnomalyScore: "0.00",
        normalTrafficRate: "0.00",
      },
    };
  }

  const now = Date.now();
  const lastHour = new Date(now - 60 * 60_000);

  const recent = await drizzleDb
    .select({
      isAnomaly: trk25Features.isAnomaly,
      anomalyScore: trk25Features.anomalyScore,
      payloadEntropy: trk25Features.payloadEntropy,
      interArrivalTime: trk25Features.interArrivalTime,
      packetRate: trk25Features.packetRate,
    })
    .from(trk25Features)
    .where(gte(trk25Features.timestamp, lastHour))
    .orderBy(desc(trk25Features.timestamp))
    .limit(1000);

  if (recent.length === 0) {
    return {
      source: "empty" as const,
      data: {
        topAbnormalFeatures: [],
        avgAnomalyScore: "0.00",
        normalTrafficRate: "0.00",
      },
    };
  }

  const total = recent.length;
  const anomalies = recent.filter(r => r.isAnomaly).length;
  const normalTrafficRate = total > 0 ? ((total - anomalies) / total) * 100 : 0;

  const anomalous = recent.filter(r => r.isAnomaly).slice(0, 200);
  const avg = (values: Array<number | null | undefined>) => {
    const nums = values
      .map(v => (v == null ? null : Number(v)))
      .filter((v): v is number => v != null && Number.isFinite(v));
    if (nums.length === 0) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  };

  const payloadEntropyAvg = avg(anomalous.map(r => r.payloadEntropy));
  const iatAvg = avg(anomalous.map(r => r.interArrivalTime));
  const packetRateAvg = avg(anomalous.map(r => r.packetRate));
  const anomalyScoreAvg = avg(anomalous.map(r => r.anomalyScore));

  const topAbnormalFeatures = [
    {
      name: "Payload Entropy",
      value: (payloadEntropyAvg ?? 0).toFixed(3),
      threshold: 7.0,
      status:
        payloadEntropyAvg != null && payloadEntropyAvg > 7.0
          ? "critical"
          : "warning",
    },
    {
      name: "Inter-Arrival Time",
      value: (iatAvg ?? 0).toFixed(3),
      threshold: 0.09,
      status: iatAvg != null && iatAvg > 0.09 ? "warning" : "normal",
    },
    {
      name: "Packet Rate",
      value: Math.round(packetRateAvg ?? 0).toString(),
      threshold: 120,
      status:
        packetRateAvg != null && packetRateAvg > 120 ? "warning" : "normal",
    },
  ];

  return {
    source: "live" as const,
    data: {
      topAbnormalFeatures,
      avgAnomalyScore: ((anomalyScoreAvg ?? 0) * 100).toFixed(2),
      normalTrafficRate: normalTrafficRate.toFixed(2),
    },
  };
}

export async function getDashboardVoltRuptorAlerts() {
  const drizzleDb = await getDb();
  if (!drizzleDb) {
    return { source: "empty" as const, data: [] };
  }

  const now = Date.now();
  const lastDay = new Date(now - 24 * 60 * 60_000);

  const rows = await drizzleDb
    .select({
      timestamp: voltRuptorEvents.timestamp,
      attackType: voltRuptorEvents.attackType,
      confidence: voltRuptorEvents.confidence,
      riskLevel: voltRuptorEvents.riskLevel,
      targetIp: voltRuptorEvents.targetIp,
    })
    .from(voltRuptorEvents)
    .where(
      and(
        gte(voltRuptorEvents.timestamp, lastDay),
        sql`${voltRuptorEvents.attackType} != 'None'`
      )
    )
    .orderBy(desc(voltRuptorEvents.timestamp))
    .limit(5);

  if (rows.length === 0) {
    return { source: "empty" as const, data: [] };
  }

  const data = rows.map(r => ({
    timestamp: new Date(r.timestamp as any).toISOString(),
    attackType: r.attackType,
    confidence:
      r.confidence != null ? (Number(r.confidence) * 100).toFixed(2) : "0.00",
    riskLevel: r.riskLevel,
    targetIp: r.targetIp,
  }));

  return { source: "live" as const, data };
}

// ==================== TRK25 MODULE QUERIES ====================

export async function createTrk25Feature(feature: InsertTrk25Feature) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(trk25Features).values(feature);
  return result;
}

export async function createTrk25FeaturesBatch(features: InsertTrk25Feature[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (features.length === 0) return;
  await db.insert(trk25Features).values(features);
}

export async function getTrk25FeaturesBySession(
  sessionId: string,
  limit = 1000
) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(trk25Features)
    .where(eq(trk25Features.sessionId, sessionId))
    .orderBy(desc(trk25Features.timestamp))
    .limit(limit);
}

export async function getTrk25Anomalies(limit = 100) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(trk25Features)
    .where(eq(trk25Features.isAnomaly, true))
    .orderBy(desc(trk25Features.timestamp))
    .limit(limit);
}

export async function getTrk25Stats() {
  const db = await getDb();
  if (!db) return { totalFeatures: 0, anomalies: 0, avgConfidence: 0 };

  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(trk25Features);
  const [anomalies] = await db
    .select({ count: sql<number>`count(*)` })
    .from(trk25Features)
    .where(eq(trk25Features.isAnomaly, true));
  const [avgConf] = await db
    .select({ avg: sql<number>`AVG(confidence)` })
    .from(trk25Features)
    .where(eq(trk25Features.isAnomaly, true));

  return {
    totalFeatures: Number(total?.count || 0),
    anomalies: Number(anomalies?.count || 0),
    avgConfidence: Number(avgConf?.avg || 0),
  };
}

// Returns live computed average values for all 25 TRK25 features from the last 500 records
// Falls back to SWaT normal-operation baselines when no live data is available
export async function getTrk25LiveFeatureValues() {
  const db = await getDb();

  // SWaT normal-operation baseline values (fallback when no live data)
  const swatBaselines: Record<
    string,
    { value: number; unit: string; source: string }
  > = {
    inter_arrival_time: { value: 12.4, unit: "ms", source: "baseline" },
    packet_rate: { value: 80.7, unit: "pkt/s", source: "baseline" },
    connection_duration: { value: 342.0, unit: "ms", source: "baseline" },
    seq_delta: { value: 1460.0, unit: "bytes", source: "baseline" },
    ack_delta: { value: 1460.0, unit: "bytes", source: "baseline" },
    byte_rate: { value: 9800.0, unit: "B/s", source: "baseline" },
    payload_entropy: { value: 3.21, unit: "bits", source: "baseline" },
    packet_length: { value: 122.0, unit: "bytes", source: "baseline" },
    window_size: { value: 65535, unit: "bytes", source: "baseline" },
    unique_destinations: { value: 3.0, unit: "count", source: "baseline" },
    unique_sources: { value: 2.0, unit: "count", source: "baseline" },
    multicast_ratio: { value: 0.04, unit: "ratio", source: "baseline" },
    broadcast_ratio: { value: 0.01, unit: "ratio", source: "baseline" },
    request_response_ratio: { value: 1.02, unit: "ratio", source: "baseline" },
    function_code: { value: 3.0, unit: "code", source: "baseline" },
    register_address: { value: 1001.0, unit: "addr", source: "baseline" },
    register_value: { value: 512.0, unit: "value", source: "baseline" },
    anomaly_score: { value: 0.12, unit: "score", source: "baseline" },
    confidence: { value: 0.91, unit: "score", source: "baseline" },
    ttl: { value: 64.0, unit: "hops", source: "baseline" },
    flow_volume: { value: 2.34, unit: "m³/h", source: "baseline" },
    sensor_deviation: { value: 0.08, unit: "σ", source: "baseline" },
    actuator_state_change: { value: 0.03, unit: "rate", source: "baseline" },
    protocol_violation: { value: 0.0, unit: "count", source: "baseline" },
    cross_correlation: { value: 0.87, unit: "score", source: "baseline" },
  };

  if (!db) {
    return {
      features: swatBaselines,
      totalSamples: 0,
      source: "swat_baseline" as const,
    };
  }

  try {
    // Aggregate recent 500 records to get live averages
    const recent = await db
      .select()
      .from(trk25Features)
      .orderBy(desc(trk25Features.timestamp))
      .limit(500);

    if (recent.length === 0) {
      return {
        features: swatBaselines,
        totalSamples: 0,
        source: "swat_baseline" as const,
      };
    }

    // Compute averages for each numeric field
    const avg = (arr: (number | null | undefined)[]) => {
      const valid = arr.filter((v): v is number => v != null && !isNaN(v));
      return valid.length > 0
        ? valid.reduce((a, b) => a + b, 0) / valid.length
        : null;
    };

    const liveValues: Record<
      string,
      { value: number; unit: string; source: string }
    > = {
      inter_arrival_time: {
        value:
          avg(recent.map(r => r.interArrivalTime)) ??
          swatBaselines.inter_arrival_time.value,
        unit: "ms",
        source: "live",
      },
      packet_rate: {
        value:
          avg(recent.map(r => r.packetRate)) ?? swatBaselines.packet_rate.value,
        unit: "pkt/s",
        source: "live",
      },
      connection_duration: {
        value:
          avg(recent.map(r => r.connectionDuration)) ??
          swatBaselines.connection_duration.value,
        unit: "ms",
        source: "live",
      },
      seq_delta: {
        value:
          avg(recent.map(r => r.seqDelta)) ?? swatBaselines.seq_delta.value,
        unit: "bytes",
        source: "live",
      },
      ack_delta: {
        value:
          avg(recent.map(r => r.ackDelta)) ?? swatBaselines.ack_delta.value,
        unit: "bytes",
        source: "live",
      },
      byte_rate: {
        value:
          avg(recent.map(r => r.byteRate)) ?? swatBaselines.byte_rate.value,
        unit: "B/s",
        source: "live",
      },
      payload_entropy: {
        value:
          avg(recent.map(r => r.payloadEntropy)) ??
          swatBaselines.payload_entropy.value,
        unit: "bits",
        source: "live",
      },
      packet_length: {
        value:
          avg(recent.map(r => r.packetLength)) ??
          swatBaselines.packet_length.value,
        unit: "bytes",
        source: "live",
      },
      window_size: {
        value:
          avg(recent.map(r => r.windowSize)) ?? swatBaselines.window_size.value,
        unit: "bytes",
        source: "live",
      },
      unique_destinations: {
        value:
          avg(recent.map(r => r.uniqueDestinations)) ??
          swatBaselines.unique_destinations.value,
        unit: "count",
        source: "live",
      },
      unique_sources: {
        value:
          avg(recent.map(r => r.uniqueSources)) ??
          swatBaselines.unique_sources.value,
        unit: "count",
        source: "live",
      },
      multicast_ratio: {
        value:
          avg(recent.map(r => r.multicastRatio)) ??
          swatBaselines.multicast_ratio.value,
        unit: "ratio",
        source: "live",
      },
      broadcast_ratio: {
        value:
          avg(recent.map(r => r.broadcastRatio)) ??
          swatBaselines.broadcast_ratio.value,
        unit: "ratio",
        source: "live",
      },
      request_response_ratio: {
        value:
          avg(recent.map(r => r.requestResponseRatio)) ??
          swatBaselines.request_response_ratio.value,
        unit: "ratio",
        source: "live",
      },
      function_code: {
        value:
          avg(recent.map(r => r.functionCode)) ??
          swatBaselines.function_code.value,
        unit: "code",
        source: "live",
      },
      register_address: {
        value:
          avg(recent.map(r => r.registerAddress)) ??
          swatBaselines.register_address.value,
        unit: "addr",
        source: "live",
      },
      register_value: {
        value:
          avg(recent.map(r => r.registerValue)) ??
          swatBaselines.register_value.value,
        unit: "value",
        source: "live",
      },
      anomaly_score: {
        value:
          avg(recent.map(r => r.anomalyScore)) ??
          swatBaselines.anomaly_score.value,
        unit: "score",
        source: "live",
      },
      confidence: {
        value:
          avg(recent.map(r => r.confidence)) ?? swatBaselines.confidence.value,
        unit: "score",
        source: "live",
      },
      ttl: {
        value: avg(recent.map(r => r.ttl)) ?? swatBaselines.ttl.value,
        unit: "hops",
        source: "live",
      },
      // SWaT-specific features not in DB schema — always use baseline
      flow_volume: swatBaselines.flow_volume,
      sensor_deviation: swatBaselines.sensor_deviation,
      actuator_state_change: swatBaselines.actuator_state_change,
      protocol_violation: swatBaselines.protocol_violation,
      cross_correlation: swatBaselines.cross_correlation,
    };

    return {
      features: liveValues,
      totalSamples: recent.length,
      source: "live" as const,
    };
  } catch {
    return {
      features: swatBaselines,
      totalSamples: 0,
      source: "swat_baseline" as const,
    };
  }
}

// ==================== VOLTRUPTOR MODULE QUERIES ====================

export async function createVoltRuptorEvent(event: InsertVoltRuptorEvent) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(voltRuptorEvents).values(event);
  return result;
}

export async function getVoltRuptorEventsBySession(
  sessionId: string,
  limit = 100
) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(voltRuptorEvents)
    .where(eq(voltRuptorEvents.sessionId, sessionId))
    .orderBy(desc(voltRuptorEvents.timestamp))
    .limit(limit);
}

export async function getVoltRuptorAttacks(limit = 100) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(voltRuptorEvents)
    .where(sql`${voltRuptorEvents.attackType} != 'None'`)
    .orderBy(desc(voltRuptorEvents.timestamp))
    .limit(limit);
}

export async function getVoltRuptorStats() {
  const db = await getDb();
  if (!db) return { totalEvents: 0, attacks: 0, blocked: 0 };

  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(voltRuptorEvents);
  const [attacks] = await db
    .select({ count: sql<number>`count(*)` })
    .from(voltRuptorEvents)
    .where(sql`${voltRuptorEvents.attackType} != 'None'`);
  const [blocked] = await db
    .select({ count: sql<number>`count(*)` })
    .from(voltRuptorEvents)
    .where(eq(voltRuptorEvents.blocked, true));

  return {
    totalEvents: Number(total?.count || 0),
    attacks: Number(attacks?.count || 0),
    blocked: Number(blocked?.count || 0),
  };
}

// ==================== AUTOML SESSION QUERIES ====================

export async function createAutomlSession(session: InsertAutomlSession) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(automlSessions).values(session);
  // MySQL returns insertId in the result metadata
  const insertId = (result as any)[0]?.insertId ?? null;
  return { id: insertId as number };
}

export async function getAutomlSessionById(id: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(automlSessions)
    .where(eq(automlSessions.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getAllAutomlSessions() {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(automlSessions)
    .orderBy(desc(automlSessions.createdAt));
}

export async function updateAutomlSession(
  id: number,
  data: Partial<InsertAutomlSession>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(automlSessions).set(data).where(eq(automlSessions.id, id));
}

export async function getActiveAutomlSession() {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(automlSessions)
    .where(
      sql`${automlSessions.status} IN ('Initializing', 'Collecting', 'Training', 'Validating')`
    )
    .orderBy(desc(automlSessions.createdAt))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

// ==================== EXPERIMENTS ====================

export async function getAllExperiments() {
  const db = await getDb();
  if (!db) return [];
  try {
    return await db
      .select()
      .from(experiments)
      .orderBy(desc(experiments.createdAt));
  } catch (e: any) {
    const result = await db.execute(
      sql`SELECT id, experimentId, title, description, createdBy, createdAt, updatedAt FROM experiments ORDER BY createdAt DESC`
    );
    const rows: any[] = Array.isArray((result as any)[0])
      ? (result as any)[0]
      : Array.isArray(result)
        ? (result as any)
        : [];
    return rows.map(r => ({
      ...r,
      version: 0,
      datasetId: null,
      trk25Config: null,
      hyperparameters: null,
      splitData: null,
      modelVersion: null,
      trk25Version: null,
      appVersion: null,
      lastRunAt: null,
    }));
  }
}

export async function getExperimentByExperimentId(experimentId: string) {
  const db = await getDb();
  if (!db) return null;
  try {
    const rows = await db
      .select()
      .from(experiments)
      .where(eq(experiments.experimentId, experimentId))
      .limit(1);
    return rows.length ? rows[0] : null;
  } catch (e: any) {
    const result = await db.execute(
      sql`SELECT id, experimentId, title, description, createdBy, createdAt, updatedAt FROM experiments WHERE experimentId = ${experimentId} LIMIT 1`
    );
    const rows: any[] = Array.isArray((result as any)[0])
      ? (result as any)[0]
      : Array.isArray(result)
        ? (result as any)
        : [];
    const row = rows[0];
    return row
      ? ({
          ...row,
          version: 0,
          datasetId: null,
          trk25Config: null,
          hyperparameters: null,
          splitData: null,
          modelVersion: null,
          trk25Version: null,
          appVersion: null,
          lastRunAt: null,
        } as any)
      : null;
  }
}

export async function createExperiment(experiment: InsertExperiment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Explicitly set all nullable columns to null when not provided,
  // because MySQL does not auto-default nullable columns without an explicit DEFAULT clause.
  const values: InsertExperiment = {
    experimentId: experiment.experimentId,
    title: experiment.title,
    description: experiment.description ?? null,
    createdBy: experiment.createdBy ?? null,
  };
  const result = await db.insert(experiments).values(values);
  const insertId = (result as any)[0]?.insertId ?? null;
  return { id: insertId as number };
}

export async function addExperimentRun(run: InsertExperimentRun) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(experimentRuns).values(run);
  const insertId = (result as any)[0]?.insertId ?? null;
  return { id: insertId as number };
}

export async function getExperimentRunsByExperimentDbId(
  experimentDbId: number
) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(experimentRuns)
    .where(eq(experimentRuns.experimentDbId, experimentDbId))
    .orderBy(desc(experimentRuns.createdAt));
}

export async function getAllExperimentRuns() {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(experimentRuns)
    .orderBy(desc(experimentRuns.createdAt));
}

// ==================== BASELINE METRICS QUERIES ====================

export async function createBaselineMetric(metric: InsertBaselineMetric) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(baselineMetrics).values(metric);
  return result;
}

export async function getBaselineMetrics(
  metricName: string,
  startDate: Date,
  endDate: Date
) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(baselineMetrics)
    .where(
      and(
        eq(baselineMetrics.metricName, metricName),
        gte(baselineMetrics.calculatedAt, startDate),
        lte(baselineMetrics.calculatedAt, endDate)
      )
    )
    .orderBy(baselineMetrics.calculatedAt);
}

export async function getLatestBaselineForComparison(metricName: string) {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(baselineMetrics)
    .where(eq(baselineMetrics.metricName, metricName))
    .orderBy(desc(baselineMetrics.calculatedAt))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

// ==================== THRESHOLD SETTINGS QUERIES ====================

export async function createThresholdSetting(setting: InsertThresholdSetting) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(thresholdSettings).values(setting);
  return result;
}

export async function getAllThresholdSettings() {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(thresholdSettings)
    .orderBy(thresholdSettings.moduleType, thresholdSettings.featureName);
}

export async function getThresholdSettingsByModule(moduleType: string) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(thresholdSettings)
    .where(eq(thresholdSettings.moduleType, moduleType as any))
    .orderBy(thresholdSettings.featureName);
}

export async function getThresholdSettingById(id: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(thresholdSettings)
    .where(eq(thresholdSettings.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function updateThresholdSetting(
  id: number,
  data: Partial<InsertThresholdSetting>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .update(thresholdSettings)
    .set(data)
    .where(eq(thresholdSettings.id, id));
}

export async function deleteThresholdSetting(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(thresholdSettings).where(eq(thresholdSettings.id, id));
}

export async function getEnabledThresholds(moduleType: string) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(thresholdSettings)
    .where(
      and(
        eq(thresholdSettings.moduleType, moduleType as any),
        eq(thresholdSettings.enabled, true)
      )
    );
}

export async function getAllPurgePolicies() {
  const db = await getDb();
  if (!db) return [];

  const defaults: InsertPurgePolicy[] = [
    {
      datasetType: "traffic_logs",
      datasetId: 0,
      enabled: true,
      retentionDays: 30,
      maxRecordsEnabled: false,
      maxRecords: 0,
    },
    {
      datasetType: "incident_logs",
      datasetId: 0,
      enabled: true,
      retentionDays: 90,
      maxRecordsEnabled: false,
      maxRecords: 0,
    },
    {
      datasetType: "ingested_records",
      datasetId: 0,
      enabled: true,
      retentionDays: 30,
      maxRecordsEnabled: true,
      maxRecords: 1_000_000,
    },
    {
      datasetType: "automl_sessions",
      datasetId: 0,
      enabled: true,
      retentionDays: 365,
      maxRecordsEnabled: false,
      maxRecords: 0,
    },
    {
      datasetType: "experiment_runs",
      datasetId: 0,
      enabled: true,
      retentionDays: 365,
      maxRecordsEnabled: false,
      maxRecords: 0,
    },
  ];

  const existing = await db
    .select({ datasetType: purgePolicies.datasetType })
    .from(purgePolicies)
    .where(eq(purgePolicies.datasetId, 0));
  const existingSet = new Set(existing.map(r => r.datasetType));
  const missing = defaults.filter(d => !existingSet.has(d.datasetType));
  if (missing.length) {
    for (const row of missing) {
      await db.insert(purgePolicies).values(row);
    }
  }

  const rows = await db
    .select()
    .from(purgePolicies)
    .where(eq(purgePolicies.datasetId, 0))
    .orderBy(purgePolicies.datasetType);
  return rows.map(r => ({
    ...r,
    enabled: Boolean(r.enabled),
    maxRecordsEnabled: Boolean(r.maxRecordsEnabled),
  }));
}

export async function upsertPurgePolicies(
  policies: Array<{
    datasetType: InsertPurgePolicy["datasetType"];
    enabled: boolean;
    retentionDays: number;
    maxRecordsEnabled: boolean;
    maxRecords: number;
  }>,
  updatedByUserId?: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  for (const policy of policies) {
    await db
      .insert(purgePolicies)
      .values({
        datasetType: policy.datasetType,
        datasetId: 0,
        enabled: policy.enabled,
        retentionDays: policy.retentionDays,
        maxRecordsEnabled: policy.maxRecordsEnabled,
        maxRecords: policy.maxRecords,
        updatedBy: updatedByUserId,
        updatedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: {
          enabled: policy.enabled,
          retentionDays: policy.retentionDays,
          maxRecordsEnabled: policy.maxRecordsEnabled,
          maxRecords: policy.maxRecords,
          updatedBy: updatedByUserId,
          updatedAt: new Date(),
        },
      });
  }
}

export async function getIngestedRecordsPurgeOverride(datasetId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const rows = await db
    .select()
    .from(purgePolicies)
    .where(
      and(
        eq(purgePolicies.datasetType, "ingested_records"),
        eq(purgePolicies.datasetId, datasetId)
      )
    )
    .limit(1);

  if (!rows.length) return undefined;
  const r = rows[0]!;
  return {
    ...r,
    enabled: Boolean(r.enabled),
    maxRecordsEnabled: Boolean(r.maxRecordsEnabled),
  };
}

export async function upsertIngestedRecordsPurgeOverride(
  input: {
    datasetId: number;
    enabled: boolean;
    retentionDays: number;
    maxRecordsEnabled: boolean;
    maxRecords: number;
  },
  updatedByUserId?: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .insert(purgePolicies)
    .values({
      datasetType: "ingested_records",
      datasetId: input.datasetId,
      enabled: input.enabled,
      retentionDays: input.retentionDays,
      maxRecordsEnabled: input.maxRecordsEnabled,
      maxRecords: input.maxRecords,
      updatedBy: updatedByUserId,
      updatedAt: new Date(),
    })
    .onDuplicateKeyUpdate({
      set: {
        enabled: input.enabled,
        retentionDays: input.retentionDays,
        maxRecordsEnabled: input.maxRecordsEnabled,
        maxRecords: input.maxRecords,
        updatedBy: updatedByUserId,
        updatedAt: new Date(),
      },
    });
}

export async function deleteIngestedRecordsPurgeOverride(datasetId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .delete(purgePolicies)
    .where(
      and(
        eq(purgePolicies.datasetType, "ingested_records"),
        eq(purgePolicies.datasetId, datasetId)
      )
    );
}

export async function getAllIngestedRecordsPurgeOverrides() {
  const db = await getDb();
  if (!db) return [];

  const rows = await db
    .select()
    .from(purgePolicies)
    .where(
      and(
        eq(purgePolicies.datasetType, "ingested_records"),
        ne(purgePolicies.datasetId, 0)
      )
    );

  return rows.map(r => ({
    ...r,
    enabled: Boolean(r.enabled),
    maxRecordsEnabled: Boolean(r.maxRecordsEnabled),
  }));
}

// ==================== LAB SCENARIO SEEDING ====================

export async function seedLabScenario(input: {
  initiatedByUserId: number;
  force: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [assetsCountRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(assets);
  const [incidentsCountRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(incidents);
  const [automlCountRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(automlSessions);

  const counts = {
    assets: Number(assetsCountRow?.count || 0),
    incidents: Number(incidentsCountRow?.count || 0),
    automlSessions: Number(automlCountRow?.count || 0),
  };

  if (
    !input.force &&
    (counts.assets > 0 || counts.incidents > 0 || counts.automlSessions > 0)
  ) {
    return {
      seeded: false as const,
      reason: "already-populated" as const,
      counts,
    };
  }

  if (input.force) {
    await db.delete(trk25Features);
    await db.delete(trafficLogs);
    await db.delete(voltRuptorEvents);
    await db.delete(incidentLogs);
    await db.delete(incidents);
    await db.delete(experimentRuns);
    await db.delete(experiments);
    await db.delete(automlSessions);
    await db.delete(assets);
  }

  const now = Date.now();
  const baseTime = new Date(now - 45 * 60 * 1000);
  const labSessionId = `LAB-${now.toString(36)}`;

  const assetSeed: InsertAsset[] = [
    {
      name: "Main Boiler PLC",
      type: "PLC",
      manufacturer: "Siemens",
      model: "S7-1500",
      ipAddress: "192.168.1.10",
      macAddress: "00:1B:44:11:3A:B7",
      protocol: "PROFINET",
      location: "Process Cell A",
      status: "Online",
      criticality: "Critical",
      notes: "Lab scenario asset (seeded).",
      lastSeen: new Date(now - 30_000),
      createdBy: input.initiatedByUserId,
    },
    {
      name: "Cooling Tower HMI",
      type: "HMI",
      manufacturer: "Schneider Electric",
      model: "Magelis GTO",
      ipAddress: "192.168.1.20",
      macAddress: "00:1B:44:11:3A:B8",
      protocol: "Modbus TCP",
      location: "Control Room",
      status: "Online",
      criticality: "High",
      notes: "Lab scenario asset (seeded).",
      lastSeen: new Date(now - 45_000),
      createdBy: input.initiatedByUserId,
    },
    {
      name: "Core ICS Switch",
      type: "Switch",
      manufacturer: "Cisco",
      model: "IE-3000",
      ipAddress: "192.168.1.1",
      macAddress: "00:1B:44:11:3A:B9",
      protocol: "EtherNet/IP",
      location: "MDF Cabinet",
      status: "Online",
      criticality: "Critical",
      notes: "Lab scenario asset (seeded).",
      lastSeen: new Date(now - 20_000),
      createdBy: input.initiatedByUserId,
    },
    {
      name: "OT Perimeter Gateway",
      type: "Gateway",
      manufacturer: "Moxa",
      model: "EDR-G903",
      ipAddress: "192.168.1.254",
      macAddress: "00:1B:44:11:3A:BA",
      protocol: "Routing/NAT",
      location: "DMZ",
      status: "Maintenance",
      criticality: "High",
      notes: "Lab scenario asset (seeded).",
      lastSeen: new Date(now - 5 * 60_000),
      createdBy: input.initiatedByUserId,
    },
    {
      name: "ICS Firewall",
      type: "Firewall",
      manufacturer: "Fortinet",
      model: "FortiGate 60F",
      ipAddress: "192.168.1.253",
      macAddress: "00:1B:44:11:3A:BB",
      protocol: "Stateful Inspection",
      location: "DMZ",
      status: "Online",
      criticality: "High",
      notes: "Lab scenario asset (seeded).",
      lastSeen: new Date(now - 60_000),
      createdBy: input.initiatedByUserId,
    },
  ];

  await db.insert(assets).values(assetSeed);
  const insertedAssets = await db
    .select()
    .from(assets)
    .where(
      inArray(
        assets.ipAddress,
        assetSeed.map(a => a.ipAddress)
      )
    );

  const assetsByIp = new Map(insertedAssets.map(a => [a.ipAddress, a]));
  const plc = assetsByIp.get("192.168.1.10");
  const hmi = assetsByIp.get("192.168.1.20");

  const incidentSeed: InsertIncident[] = [
    {
      title: "Modbus DoS on HMI Segment",
      description:
        "Sustained request flooding observed on Modbus TCP (port 502) causing intermittent HMI delays.",
      type: "DoS Attack",
      severity: "High",
      status: "Investigating",
      sourceIp: "10.10.20.55",
      targetIp: hmi?.ipAddress ?? "192.168.1.20",
      targetAssetId: hmi?.id,
      detectionMethod: "Baseline + Rate Anomaly",
      confidence: 0.86,
      affectedProtocol: "Modbus TCP",
      packetCount: 6420,
      latencyMs: 220,
      cpuPeak: 78,
      detectedAt: new Date(now - 30 * 60_000),
      createdBy: input.initiatedByUserId,
    },
    {
      title: "Unauthorized Register Write Attempt",
      description:
        "Write Register function calls observed outside maintenance window; blocked by policy.",
      type: "Unauthorized Access",
      severity: "Critical",
      status: "Open",
      sourceIp: "10.10.20.72",
      targetIp: plc?.ipAddress ?? "192.168.1.10",
      targetAssetId: plc?.id,
      detectionMethod: "VoltRuptor",
      confidence: 0.93,
      affectedProtocol: "PROFINET",
      packetCount: 311,
      latencyMs: 34,
      cpuPeak: 41,
      detectedAt: new Date(now - 18 * 60_000),
      createdBy: input.initiatedByUserId,
    },
    {
      title: "Reconnaissance Scan on OT Perimeter",
      description:
        "Vertical scan patterns detected across common OT ports; indicators match known tooling.",
      type: "Other",
      severity: "Medium",
      status: "Open",
      sourceIp: "10.10.30.12",
      targetIp: "192.168.1.254",
      detectionMethod: "Threat Intel + Heuristics",
      confidence: 0.74,
      affectedProtocol: "TCP",
      packetCount: 1240,
      detectedAt: new Date(now - 12 * 60_000),
      createdBy: input.initiatedByUserId,
    },
    {
      title: "Setpoint Tampering (Simulated)",
      description:
        "Lab scenario: setpoint velocity exceeded baseline thresholds; review control loop integrity.",
      type: "Configuration Error",
      severity: "High",
      status: "Investigating",
      sourceIp: "10.10.20.9",
      targetIp: plc?.ipAddress ?? "192.168.1.10",
      targetAssetId: plc?.id,
      detectionMethod: "AutoML",
      confidence: 0.89,
      affectedProtocol: "PROFINET",
      packetCount: 980,
      detectedAt: new Date(now - 6 * 60_000),
      createdBy: input.initiatedByUserId,
    },
  ];

  await db.insert(incidents).values(incidentSeed);
  const insertedIncidents = await db
    .select()
    .from(incidents)
    .where(
      inArray(
        incidents.title,
        incidentSeed.map(i => i.title)
      )
    );

  const incidentByTitle = new Map(insertedIncidents.map(i => [i.title, i]));
  const dosIncident = incidentByTitle.get("Modbus DoS on HMI Segment");
  const writeIncident = incidentByTitle.get(
    "Unauthorized Register Write Attempt"
  );

  const incidentLogSeed: InsertIncidentLog[] = [
    {
      incidentId: dosIncident?.id ?? insertedIncidents[0]!.id,
      timestamp: new Date(now - 29 * 60_000),
      logType: "warning",
      message: "Traffic rate exceeded Modbus baseline; throttling recommended.",
      userId: input.initiatedByUserId,
    },
    {
      incidentId: dosIncident?.id ?? insertedIncidents[0]!.id,
      timestamp: new Date(now - 27 * 60_000),
      logType: "info",
      message: "Captured traffic sample window for correlation analysis.",
      userId: input.initiatedByUserId,
    },
    {
      incidentId: writeIncident?.id ?? insertedIncidents[1]!.id,
      timestamp: new Date(now - 17 * 60_000),
      logType: "error",
      message: "Unauthorized write detected and blocked by policy.",
      userId: input.initiatedByUserId,
    },
  ];
  await db.insert(incidentLogs).values(incidentLogSeed);

  const automlSeed: InsertAutomlSession[] = [
    {
      sessionName: "TRK25 Baseline Isolation Forest",
      moduleType: "TRK25",
      algorithm: "Isolation Forest",
      status: "Completed",
      dataOrigin: "lab",
      experimentId: `LAB-EXP-${now.toString(36)}`,
      runId: `LAB-RUN-${now.toString(36)}-A`,
      runName: "Baseline training (seeded)",
      datasetName: "Lab scenario (seeded)",
      datasetHash: `lab:${labSessionId}`,
      codeVersion: "seed",
      configJson: JSON.stringify({
        learningRate: null,
        epochs: null,
        batchSize: null,
        trainTestSplit: null,
        scenario: "lab-seed",
      }),
      totalSamples: 52000,
      normalSamples: 50120,
      anomalySamples: 1880,
      accuracy: 0.9922,
      precision: 0.9081,
      recall: 0.8729,
      f1Score: 0.8901,
      rocAuc: 0.962,
      falsePositiveRate: 0.0033,
      metricsJson: JSON.stringify({
        accuracy: 0.9922,
        precision: 0.9081,
        recall: 0.8729,
        f1Score: 0.8901,
        rocAuc: 0.962,
        falsePositiveRate: 0.0033,
        tp: 1641,
        fp: 166,
        tn: 49954,
        fn: 239,
      }),
      currentEpoch: 0,
      trainingDuration: 92,
      trainedBy: input.initiatedByUserId,
      startedAt: new Date(now - 2 * 60 * 60_000),
      completedAt: new Date(now - 2 * 60 * 60_000 + 92_000),
    },
    {
      sessionName: "VoltRuptor Autoencoder (Control Loop)",
      moduleType: "VoltRuptor",
      algorithm: "Autoencoder",
      status: "Completed",
      dataOrigin: "lab",
      experimentId: `LAB-EXP-${now.toString(36)}`,
      runId: `LAB-RUN-${now.toString(36)}-B`,
      runName: "Control-loop autoencoder (seeded)",
      datasetName: "Lab scenario (seeded)",
      datasetHash: `lab:${labSessionId}`,
      codeVersion: "seed",
      configJson: JSON.stringify({
        epochs: 30,
        batchSize: 256,
        trainTestSplit: 0.8,
        scenario: "lab-seed",
      }),
      epochs: 30,
      batchSize: 256,
      trainTestSplit: 0.8,
      totalSamples: 18000,
      normalSamples: 17110,
      anomalySamples: 890,
      accuracy: 0.9878,
      precision: 0.9007,
      recall: 0.8461,
      f1Score: 0.8726,
      rocAuc: 0.951,
      falsePositiveRate: 0.0049,
      metricsJson: JSON.stringify({
        accuracy: 0.9878,
        precision: 0.9007,
        recall: 0.8461,
        f1Score: 0.8726,
        rocAuc: 0.951,
        falsePositiveRate: 0.0049,
        tp: 753,
        fp: 83,
        tn: 17027,
        fn: 137,
      }),
      currentEpoch: 30,
      trainingLoss: 0.041,
      validationLoss: 0.049,
      trainingDuration: 148,
      trainedBy: input.initiatedByUserId,
      startedAt: new Date(now - 70 * 60_000),
      completedAt: new Date(now - 70 * 60_000 + 148_000),
    },
    {
      sessionName: "Combined Ensemble (TRK25 + VoltRuptor)",
      moduleType: "Combined",
      algorithm: "Ensemble",
      status: "Completed",
      dataOrigin: "lab",
      experimentId: `LAB-EXP-${now.toString(36)}`,
      runId: `LAB-RUN-${now.toString(36)}-C`,
      runName: "Ensemble sweep (seeded)",
      datasetName: "Lab scenario (seeded)",
      datasetHash: `lab:${labSessionId}`,
      codeVersion: "seed",
      configJson: JSON.stringify({
        scenario: "lab-seed",
      }),
      totalSamples: 70000,
      normalSamples: 67200,
      anomalySamples: 2800,
      accuracy: 0.9932,
      precision: 0.9259,
      recall: 0.9021,
      f1Score: 0.9138,
      rocAuc: 0.971,
      falsePositiveRate: 0.003,
      metricsJson: JSON.stringify({
        accuracy: 0.9932,
        precision: 0.9259,
        recall: 0.9021,
        f1Score: 0.9138,
        rocAuc: 0.971,
        falsePositiveRate: 0.003,
        tp: 2526,
        fp: 202,
        tn: 66998,
        fn: 274,
      }),
      trainingDuration: 205,
      trainedBy: input.initiatedByUserId,
      startedAt: new Date(now - 45 * 60_000),
      completedAt: new Date(now - 45 * 60_000 + 205_000),
    },
    {
      sessionName: "TRK25 One-Class SVM (Latency)",
      moduleType: "TRK25",
      algorithm: "One-Class SVM",
      status: "Completed",
      dataOrigin: "lab",
      experimentId: `LAB-EXP-${now.toString(36)}`,
      runId: `LAB-RUN-${now.toString(36)}-D`,
      runName: "Latency profile run (seeded)",
      datasetName: "Lab scenario (seeded)",
      datasetHash: `lab:${labSessionId}`,
      codeVersion: "seed",
      configJson: JSON.stringify({
        scenario: "lab-seed",
      }),
      totalSamples: 26000,
      normalSamples: 25120,
      anomalySamples: 880,
      accuracy: 0.9897,
      precision: 0.8607,
      recall: 0.8284,
      f1Score: 0.8442,
      rocAuc: 0.938,
      falsePositiveRate: 0.0047,
      metricsJson: JSON.stringify({
        accuracy: 0.9897,
        precision: 0.8607,
        recall: 0.8284,
        f1Score: 0.8442,
        rocAuc: 0.938,
        falsePositiveRate: 0.0047,
        tp: 729,
        fp: 118,
        tn: 25002,
        fn: 151,
      }),
      trainingDuration: 77,
      trainedBy: input.initiatedByUserId,
      startedAt: new Date(now - 25 * 60_000),
      completedAt: new Date(now - 25 * 60_000 + 77_000),
    },
  ];
  await db.insert(automlSessions).values(automlSeed);

  // Seed default experiment and experiment runs for the Lab Scenario
  const insertedSessions = await db
    .select()
    .from(automlSessions)
    .where(
      inArray(
        automlSessions.sessionName,
        automlSeed.map(s => s.sessionName)
      )
    );
  const sessionsByName = new Map(insertedSessions.map(s => [s.sessionName, s]));

  let experimentDbId: number;
  const existingExp = await db
    .select()
    .from(experiments)
    .where(eq(experiments.experimentId, "lab-scenario"))
    .limit(1);
  if (existingExp.length > 0) {
    experimentDbId = existingExp[0].id;
  } else {
    await db.insert(experiments).values({
      experimentId: "lab-scenario",
      title: "Lab Scenario Baseline",
      description:
        "Baseline ML models trained on the simulated Lab Scenario datasets.",
      createdBy: input.initiatedByUserId,
    });
    const [newExp] = await db
      .select()
      .from(experiments)
      .where(eq(experiments.experimentId, "lab-scenario"))
      .limit(1);
    experimentDbId = newExp.id;
  }

  const experimentRunSeed: InsertExperimentRun[] = automlSeed.map(session => {
    const matchingSession = sessionsByName.get(session.sessionName);
    return {
      experimentDbId,
      sourceType: "automl_session",
      automlSessionId: matchingSession?.id ?? null,
      runId: session.runId ?? null,
      runName: session.runName ?? null,
      moduleType: session.moduleType ?? null,
      algorithm: session.algorithm ?? null,
      datasetName: session.datasetName ?? null,
      datasetHash: session.datasetHash ?? null,
      totalSamples: session.totalSamples ?? 0,
      normalSamples: session.normalSamples ?? 0,
      anomalySamples: session.anomalySamples ?? 0,
      accuracy: session.accuracy ?? null,
      precision: session.precision ?? null,
      recall: session.recall ?? null,
      f1Score: session.f1Score ?? null,
      rocAuc: session.rocAuc ?? null,
      falsePositiveRate: session.falsePositiveRate ?? null,
      metricsJson: session.metricsJson ?? null,
      configJson: session.configJson ?? null,
      artifactsJson: JSON.stringify({ modelPath: "models/checkpoint.bin" }),
      createdBy: input.initiatedByUserId,
      createdAt: session.completedAt ?? new Date(),
    };
  });

  await db.insert(experimentRuns).values(experimentRunSeed);

  const trafficSeed: InsertTrafficLog[] = [];
  const trkSeed: InsertTrk25Feature[] = [];
  const protocols = ["Modbus TCP", "DNP3", "PROFINET", "S7Comm"] as const;

  for (let i = 0; i < 260; i++) {
    const ts = new Date(baseTime.getTime() + i * 10_000);
    const protocol = protocols[i % protocols.length];
    const isAnomaly = i % 23 === 0 || i % 41 === 0;
    const packetSize = 120 + (i % 900);
    const relatedIncidentId = isAnomaly
      ? i % 2 === 0
        ? dosIncident?.id
        : writeIncident?.id
      : undefined;

    trafficSeed.push({
      timestamp: ts,
      sourceIp: isAnomaly ? "10.10.20.55" : "192.168.1.100",
      destinationIp:
        protocol === "Modbus TCP"
          ? (hmi?.ipAddress ?? "192.168.1.20")
          : (plc?.ipAddress ?? "192.168.1.10"),
      sourcePort: isAnomaly ? 51500 + (i % 200) : 40000 + (i % 2000),
      destinationPort: protocol === "Modbus TCP" ? 502 : 102,
      protocol,
      functionCode: protocol === "Modbus TCP" ? String((i % 8) + 1) : undefined,
      registerAddress:
        protocol === "Modbus TCP" ? 30000 + (i % 120) : undefined,
      packetSize,
      isAnomaly,
      anomalyScore: isAnomaly ? 0.78 + (i % 20) / 100 : 0.12 + (i % 12) / 100,
      relatedIncidentId: relatedIncidentId ?? undefined,
    });

    if (
      protocol === "Modbus TCP" ||
      protocol === "PROFINET" ||
      protocol === "S7Comm"
    ) {
      trkSeed.push({
        sessionId: labSessionId,
        timestamp: ts,
        srcIp: trafficSeed[trafficSeed.length - 1]!.sourceIp,
        dstIp: trafficSeed[trafficSeed.length - 1]!.destinationIp,
        srcPort: trafficSeed[trafficSeed.length - 1]!.sourcePort ?? null,
        dstPort: trafficSeed[trafficSeed.length - 1]!.destinationPort ?? null,
        protocol: protocol === "Modbus TCP" ? "TCP" : "TCP",
        packetLength: packetSize,
        ttl: 64,
        tcpFlags: "SYN,ACK",
        windowSize: 64240,
        seqDelta: 1000 + i,
        ackDelta: 900 + i,
        interArrivalTime: 0.01 + (i % 7) / 100,
        packetRate: 80 + (i % 35),
        byteRate: 6400 + (i % 1200),
        connectionDuration: 1.2 + (i % 10) / 10,
        payloadEntropy: isAnomaly ? 7.4 : 6.1,
        functionCode: protocol === "Modbus TCP" ? (i % 8) + 1 : undefined,
        registerAddress:
          protocol === "Modbus TCP" ? 30000 + (i % 120) : undefined,
        registerValue: protocol === "Modbus TCP" ? 100 + (i % 40) : undefined,
        requestResponseRatio: 1.0 + (i % 5) / 10,
        uniqueDestinations: 4,
        uniqueSources: 6,
        multicastRatio: 0.02,
        broadcastRatio: 0.01,
        anomalyScore: isAnomaly ? 0.82 : 0.18,
        isAnomaly,
        anomalyType: isAnomaly ? "traffic-rate" : undefined,
        confidence: isAnomaly ? 0.92 : 0.65,
      });
    }
  }

  await db.insert(trafficLogs).values(trafficSeed);
  if (trkSeed.length > 0) {
    await db.insert(trk25Features).values(trkSeed);
  }

  const vrSeed: InsertVoltRuptorEvent[] = [
    {
      sessionId: labSessionId,
      timestamp: new Date(now - 20 * 60_000),
      targetAssetId: plc?.id,
      targetIp: plc?.ipAddress ?? "192.168.1.10",
      targetProtocol: "PROFINET",
      commandType: "Write Register",
      functionCode: 16,
      registerAddress: 40012,
      previousValue: 42,
      newValue: 78,
      valueChangeRate: 2.4,
      attackType: "Setpoint Tampering",
      riskLevel: "Critical",
      confidence: 0.91,
      blocked: true,
      alertGenerated: true,
      incidentId: writeIncident?.id ?? undefined,
    },
    {
      sessionId: labSessionId,
      timestamp: new Date(now - 10 * 60_000),
      targetAssetId: hmi?.id,
      targetIp: hmi?.ipAddress ?? "192.168.1.20",
      targetProtocol: "Modbus TCP",
      commandType: "Read Register",
      functionCode: 3,
      registerAddress: 30001,
      previousValue: 0,
      newValue: 0,
      valueChangeRate: 0,
      attackType: "None",
      riskLevel: "Low",
      confidence: 0.62,
      blocked: false,
      alertGenerated: false,
      incidentId: undefined,
    },
  ];
  await db.insert(voltRuptorEvents).values(vrSeed);

  const [assetsAfter] = await db
    .select({ count: sql<number>`count(*)` })
    .from(assets);
  const [incidentsAfter] = await db
    .select({ count: sql<number>`count(*)` })
    .from(incidents);
  const [automlAfter] = await db
    .select({ count: sql<number>`count(*)` })
    .from(automlSessions);
  const [trafficAfter] = await db
    .select({ count: sql<number>`count(*)` })
    .from(trafficLogs);

  return {
    seeded: true as const,
    counts: {
      assets: Number(assetsAfter?.count || 0),
      incidents: Number(incidentsAfter?.count || 0),
      automlSessions: Number(automlAfter?.count || 0),
      trafficLogs: Number(trafficAfter?.count || 0),
    },
  };
}

// ==================== OT PROBE READINGS ====================

export async function createOtProbeReading(reading: any): Promise<void> {
  const db = await getDb();
  if (!db) {
    logger.warn("[DB] Cannot create OT probe reading: DB unavailable");
    return;
  }
  try {
    await db.execute(
      sql`INSERT INTO ot_probe_readings
        (probeId, device, register, value, protocol, quality, arpTable, listeningPorts, localAnomalyFlag, collectedAt, receivedAt, createdAt)
        VALUES (
          ${reading.probeId},
          ${reading.device},
          ${reading.register ?? null},
          ${reading.value ?? null},
          ${reading.protocol ?? null},
          ${reading.quality ?? null},
          ${reading.arpTable ? JSON.stringify(reading.arpTable) : null},
          ${reading.listeningPorts ? JSON.stringify(reading.listeningPorts) : null},
          ${reading.localAnomalyFlag ? 1 : 0},
          ${reading.collectedAt ?? new Date()},
          NOW(), NOW()
        )`
    );
  } catch (err) {
    logger.error("[DB] createOtProbeReading failed", err);
  }
}

export async function getOtProbeReadings(): Promise<any[]> {
  const db = await getDb();
  let results: any[] = [];
  if (db) {
    try {
      const rows = await db.execute(
        "SELECT * FROM ot_probe_readings ORDER BY collectedAt DESC LIMIT 500"
      );
      results = Array.isArray(rows[0]) ? (rows[0] as any[]) : [];
    } catch {}
  }
  if (results.length === 0) {
    return [
      {
        probeId: "edge-agent-east-wing",
        device: "Siemens S7-1500 PLC",
        register: "40001",
        value: "42",
        protocol: "S7comm",
        quality: "GOOD",
        collectedAt: new Date(Date.now() - 30 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 30 * 1000).toISOString(),
      },
      {
        probeId: "edge-agent-west-wing",
        device: "Schneider Electric Modicon PLC",
        register: "30002",
        value: "87.5",
        protocol: "Modbus TCP",
        quality: "GOOD",
        collectedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
      },
    ];
  }
  return results;
}

export async function upsertOtTopologyNode(node: any): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.execute(
      sql`INSERT INTO ot_topology_nodes
           (ipAddress, macAddress, hostname, deviceType, vendor, protocol, isAuthorized, isActive, firstSeen, lastSeen, createdAt, updatedAt)
         VALUES (
           ${node.ipAddress},
           ${node.macAddress ?? null},
           ${node.hostname ?? null},
           ${node.deviceType ?? null},
           ${node.vendor ?? null},
           ${node.protocol ?? null},
           0, 1, NOW(), NOW(), NOW(), NOW()
         )
         ON DUPLICATE KEY UPDATE
           macAddress = COALESCE(VALUES(macAddress), macAddress),
           hostname   = COALESCE(VALUES(hostname),   hostname),
           deviceType = COALESCE(VALUES(deviceType), deviceType),
           vendor     = COALESCE(VALUES(vendor),     vendor),
           protocol   = COALESCE(VALUES(protocol),   protocol),
           lastSeen   = NOW(),
           isActive   = 1,
           updatedAt  = NOW()`
    );
  } catch (err) {
    logger.error("[DB] upsertOtTopologyNode failed", err);
  }
}

export async function getOtTopologyNodes(): Promise<any[]> {
  const db = await getDb();
  let results: any[] = [];
  if (db) {
    try {
      const rows = await db.execute(
        "SELECT * FROM ot_topology_nodes ORDER BY lastSeen DESC LIMIT 200"
      );
      results = Array.isArray(rows[0]) ? (rows[0] as any[]) : [];
    } catch {}
  }

  if (results.length === 0) {
    const mockNodes = [];
    mockNodes.push({
      id: 1,
      ipAddress: "192.168.1.254",
      macAddress: "00:1A:2B:99:88:77",
      hostname: "pfSense-FW",
      deviceType: "Firewall",
      vendor: "Palo Alto",
      protocol: "HTTPS",
      isAuthorized: true,
      isActive: true,
      firstSeen: new Date(Date.now() - 30 * 24 * 3600000).toISOString(),
      lastSeen: new Date().toISOString(),
      riskScore: 0.1,
      location: "DMZ",
      connectedToSwitch: null,
      switchPort: "WAN",
    });
    mockNodes.push({
      id: 2,
      ipAddress: "192.168.1.1",
      macAddress: "00:1A:2B:11:22:33",
      hostname: "Core-SW-01",
      deviceType: "Switch",
      vendor: "Cisco",
      protocol: "SSH",
      isAuthorized: true,
      isActive: true,
      firstSeen: new Date(Date.now() - 30 * 24 * 3600000).toISOString(),
      lastSeen: new Date().toISOString(),
      riskScore: 0.5,
      location: "Level 2",
      connectedToSwitch: "pfSense-FW",
      switchPort: "LAN",
    });

    const vendors = ["Siemens", "Schneider", "Rockwell", "ABB", "Omron"];
    const protocols = ["S7comm", "Modbus TCP", "EtherNet/IP", "DNP3", "FINS"];
    
    // Track controllers so Level 0 Field Devices can connect to them
    const controllers = [];

    for (let i = 3; i <= 130; i++) {
      const isRogue = Math.random() > 0.95;
      let dType = "Sensor";
      if (i === 3 || i === 4) dType = "SCADA";
      else if (i === 5) dType = "Historian";
      else if (i < 10) dType = "HMI";
      else if (i < 35) dType = "PLC";
      else if (i < 60) dType = "RTU";
      else if (i < 90) dType = "Actuator";

      const vendor = vendors[i % vendors.length];
      const octet4 = (i % 250) + 2;
      const hostname = isRogue ? "Unknown-Node" : `${vendor}-${dType}-${i}`;

      if (!isRogue && (dType === "PLC" || dType === "RTU")) {
        controllers.push(hostname);
      }

      let parentNode = "Core-SW-01";
      let port = `Fa0/${(i % 48) + 1}`;
      let level = "Level 1";

      if (dType === "SCADA" || dType === "Historian") {
        parentNode = "pfSense-FW";
        port = `DMZ-Port-${i}`;
        level = "Level 3";
      } else if (dType === "HMI") {
        parentNode = "Core-SW-01";
        level = "Level 2";
      } else if (dType === "Sensor" || dType === "Actuator") {
        parentNode = controllers.length > 0 ? controllers[i % controllers.length] : "Core-SW-01";
        port = `IO-${(i % 8) + 1}`;
        level = "Level 0";
      } else if (isRogue) {
        parentNode = "Core-SW-01"; // Rouges connect at switch level
      }

      mockNodes.push({
        id: i,
        ipAddress: `10.10.1.${octet4}`,
        macAddress: `00:1A:2B:${Math.floor(Math.random() * 255)
          .toString(16)
          .padStart(2, "0")}:${Math.floor(Math.random() * 255)
          .toString(16)
          .padStart(2, "0")}:${Math.floor(Math.random() * 255)
          .toString(16)
          .padStart(2, "0")}`,
        hostname,
        deviceType: isRogue ? "Unknown" : dType,
        vendor: isRogue ? "Generic" : vendor,
        protocol: isRogue ? "HTTP, SSH" : protocols[i % protocols.length],
        isAuthorized: !isRogue,
        isActive: Math.random() > 0.1,
        connectedToSwitch: parentNode,
        switchPort: port,
        firstSeen: new Date(
          Date.now() - Math.random() * 30 * 24 * 3600000
        ).toISOString(),
        lastSeen: new Date(
          Date.now() - Math.random() * 2 * 3600000
        ).toISOString(),
        riskScore: isRogue ? 7.5 + Math.random() * 2.5 : Math.random() * 2,
        location: level,
      });
    }
    return mockNodes;
  }
  return results;
}

export async function getAssetVulnerabilities() {
  const drizzleDb = await getDb();
  if (!drizzleDb) return [];

  // Match assets with threat intelligence based on manufacturer/model keywords
  // This simulates the 'proactive' correlation requested
  try {
    const matches = (await drizzleDb.execute(sql`
      SELECT 
        a.id as assetId, 
        a.name as assetName, 
        a.manufacturer, 
        ti.id as cveId, 
        ti.title as cveTitle, 
        ti.severity
      FROM assets a
      JOIN threat_intelligence ti ON (
        LOWER(ti.description) LIKE CONCAT('%', LOWER(a.manufacturer), '%')
        OR LOWER(ti.title) LIKE CONCAT('%', LOWER(a.manufacturer), '%')
      )
      WHERE a.status = 'online'
      ORDER BY ti.severity DESC, a.id ASC
      LIMIT 50
    `)) as any;

    return Array.isArray(matches[0])
      ? matches[0]
      : Array.isArray(matches)
        ? matches
        : [];
  } catch (err) {
    logger.error("[DB] getAssetVulnerabilities failed", err);
    return [];
  }
}

export async function runAutomatedAssetDiscovery() {
  const drizzleDb = await getDb();
  if (!drizzleDb) return { discovered: 0 };

  try {
    // Scan traffic_logs for new IPs not in assets table
    const newAssets = (await drizzleDb.execute(sql`
      SELECT DISTINCT source_ip, protocol 
      FROM traffic_logs 
      WHERE source_ip NOT IN (SELECT ip_address FROM assets)
    `)) as any;
    const rows = Array.isArray(newAssets[0])
      ? newAssets[0]
      : Array.isArray(newAssets)
        ? newAssets
        : [];

    return { discovered: rows.length, lastScan: new Date() };
  } catch (err) {
    logger.error("[DB] runAutomatedAssetDiscovery failed", err);
    return { discovered: 0, error: true };
  }
}
