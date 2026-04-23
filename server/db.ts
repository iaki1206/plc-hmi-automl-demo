import { eq, desc, and, gte, lte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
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
  baselineMetrics,
  InsertBaselineMetric,
  thresholdSettings,
  InsertThresholdSetting
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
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
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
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
      values.role = 'admin';
      updateSet.role = 'admin';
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
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ==================== ASSET QUERIES ====================

export async function getAllAssets() {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(assets).orderBy(desc(assets.createdAt));
}

export async function getAssetById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(assets).where(eq(assets.id, id)).limit(1);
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
  
  return await db.select().from(assets).where(eq(assets.status, status as any));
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
  
  const result = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createIncident(incident: InsertIncident) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(incidents).values(incident);
  return result;
}

export async function updateIncident(id: number, incident: Partial<InsertIncident>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(incidents).set(incident).where(eq(incidents.id, id));
}

export async function deleteIncident(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(incidents).where(eq(incidents.id, id));
}

export async function getIncidentsByStatus(status: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(incidents).where(eq(incidents.status, status as any)).orderBy(desc(incidents.detectedAt));
}

export async function getIncidentsBySeverity(severity: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(incidents).where(eq(incidents.severity, severity as any)).orderBy(desc(incidents.detectedAt));
}

// ==================== INCIDENT LOG QUERIES ====================

export async function getIncidentLogs(incidentId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(incidentLogs).where(eq(incidentLogs.incidentId, incidentId)).orderBy(desc(incidentLogs.timestamp));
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
  
  return await db.select().from(trafficLogs).orderBy(desc(trafficLogs.timestamp)).limit(limit);
}

export async function getAnomalousTraffic(limit: number = 50) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trafficLogs).where(eq(trafficLogs.isAnomaly, true)).orderBy(desc(trafficLogs.timestamp)).limit(limit);
}

export async function createTrafficLog(log: InsertTrafficLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(trafficLogs).values(log);
}

export async function getTrafficLogsByTimeRange(startTime: Date, endTime: Date) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trafficLogs)
    .where(and(
      gte(trafficLogs.timestamp, startTime),
      lte(trafficLogs.timestamp, endTime)
    ))
    .orderBy(desc(trafficLogs.timestamp));
}

// ==================== MODEL TRAINING QUERIES ====================

export async function getAllModelTraining() {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(modelTraining).orderBy(desc(modelTraining.createdAt));
}

export async function createModelTraining(model: InsertModelTraining) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(modelTraining).values(model);
  return result;
}

export async function updateModelTraining(id: number, model: Partial<InsertModelTraining>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(modelTraining).set(model).where(eq(modelTraining.id, id));
}

// ==================== SYSTEM CONFIG QUERIES ====================

export async function getConfigValue(key: string) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(systemConfig).where(eq(systemConfig.configKey, key)).limit(1);
  return result.length > 0 ? result[0].configValue : undefined;
}

export async function setConfigValue(key: string, value: string, userId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(systemConfig).values({
    configKey: key,
    configValue: value,
    updatedBy: userId,
  }).onDuplicateKeyUpdate({
    set: {
      configValue: value,
      updatedBy: userId,
      updatedAt: new Date(),
    }
  });
}

// ==================== DASHBOARD STATISTICS ====================

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return {
    totalAssets: 0,
    onlineAssets: 0,
    activeIncidents: 0,
    criticalIncidents: 0,
  };
  
  const [totalAssets] = await db.select({ count: sql<number>`count(*)` }).from(assets);
  const [onlineAssets] = await db.select({ count: sql<number>`count(*)` }).from(assets).where(eq(assets.status, "Online"));
  const [activeIncidents] = await db.select({ count: sql<number>`count(*)` }).from(incidents).where(eq(incidents.status, "Open"));
  const [criticalIncidents] = await db.select({ count: sql<number>`count(*)` }).from(incidents).where(eq(incidents.severity, "Critical"));
  
  return {
    totalAssets: Number(totalAssets?.count || 0),
    onlineAssets: Number(onlineAssets?.count || 0),
    activeIncidents: Number(activeIncidents?.count || 0),
    criticalIncidents: Number(criticalIncidents?.count || 0),
  };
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

export async function getTrk25FeaturesBySession(sessionId: string, limit = 1000) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trk25Features)
    .where(eq(trk25Features.sessionId, sessionId))
    .orderBy(desc(trk25Features.timestamp))
    .limit(limit);
}

export async function getTrk25Anomalies(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trk25Features)
    .where(eq(trk25Features.isAnomaly, true))
    .orderBy(desc(trk25Features.timestamp))
    .limit(limit);
}

export async function getTrk25Stats() {
  const db = await getDb();
  if (!db) return { totalFeatures: 0, anomalies: 0, avgConfidence: 0 };
  
  const [total] = await db.select({ count: sql<number>`count(*)` }).from(trk25Features);
  const [anomalies] = await db.select({ count: sql<number>`count(*)` }).from(trk25Features).where(eq(trk25Features.isAnomaly, true));
  const [avgConf] = await db.select({ avg: sql<number>`AVG(confidence)` }).from(trk25Features).where(eq(trk25Features.isAnomaly, true));
  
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
  const swatBaselines: Record<string, { value: number; unit: string; source: string }> = {
    inter_arrival_time:    { value: 12.4,   unit: 'ms',    source: 'baseline' },
    packet_rate:           { value: 80.7,   unit: 'pkt/s', source: 'baseline' },
    connection_duration:   { value: 342.0,  unit: 'ms',    source: 'baseline' },
    seq_delta:             { value: 1460.0, unit: 'bytes', source: 'baseline' },
    ack_delta:             { value: 1460.0, unit: 'bytes', source: 'baseline' },
    byte_rate:             { value: 9800.0, unit: 'B/s',   source: 'baseline' },
    payload_entropy:       { value: 3.21,   unit: 'bits',  source: 'baseline' },
    packet_length:         { value: 122.0,  unit: 'bytes', source: 'baseline' },
    window_size:           { value: 65535,  unit: 'bytes', source: 'baseline' },
    unique_destinations:   { value: 3.0,    unit: 'count', source: 'baseline' },
    unique_sources:        { value: 2.0,    unit: 'count', source: 'baseline' },
    multicast_ratio:       { value: 0.04,   unit: 'ratio', source: 'baseline' },
    broadcast_ratio:       { value: 0.01,   unit: 'ratio', source: 'baseline' },
    request_response_ratio:{ value: 1.02,   unit: 'ratio', source: 'baseline' },
    function_code:         { value: 3.0,    unit: 'code',  source: 'baseline' },
    register_address:      { value: 1001.0, unit: 'addr',  source: 'baseline' },
    register_value:        { value: 512.0,  unit: 'value', source: 'baseline' },
    anomaly_score:         { value: 0.12,   unit: 'score', source: 'baseline' },
    confidence:            { value: 0.91,   unit: 'score', source: 'baseline' },
    ttl:                   { value: 64.0,   unit: 'hops',  source: 'baseline' },
    flow_volume:           { value: 2.34,   unit: 'm³/h',  source: 'baseline' },
    sensor_deviation:      { value: 0.08,   unit: 'σ',     source: 'baseline' },
    actuator_state_change: { value: 0.03,   unit: 'rate',  source: 'baseline' },
    protocol_violation:    { value: 0.0,    unit: 'count', source: 'baseline' },
    cross_correlation:     { value: 0.87,   unit: 'score', source: 'baseline' },
  };

  if (!db) {
    return { features: swatBaselines, totalSamples: 0, source: 'swat_baseline' as const };
  }

  try {
    // Aggregate recent 500 records to get live averages
    const recent = await db.select().from(trk25Features)
      .orderBy(desc(trk25Features.timestamp))
      .limit(500);

    if (recent.length === 0) {
      return { features: swatBaselines, totalSamples: 0, source: 'swat_baseline' as const };
    }

    // Compute averages for each numeric field
    const avg = (arr: (number | null | undefined)[]) => {
      const valid = arr.filter((v): v is number => v != null && !isNaN(v));
      return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
    };

    const liveValues: Record<string, { value: number; unit: string; source: string }> = {
      inter_arrival_time:    { value: avg(recent.map(r => r.interArrivalTime)) ?? swatBaselines.inter_arrival_time.value,    unit: 'ms',    source: 'live' },
      packet_rate:           { value: avg(recent.map(r => r.packetRate))       ?? swatBaselines.packet_rate.value,           unit: 'pkt/s', source: 'live' },
      connection_duration:   { value: avg(recent.map(r => r.connectionDuration)) ?? swatBaselines.connection_duration.value, unit: 'ms',    source: 'live' },
      seq_delta:             { value: avg(recent.map(r => r.seqDelta))         ?? swatBaselines.seq_delta.value,             unit: 'bytes', source: 'live' },
      ack_delta:             { value: avg(recent.map(r => r.ackDelta))         ?? swatBaselines.ack_delta.value,             unit: 'bytes', source: 'live' },
      byte_rate:             { value: avg(recent.map(r => r.byteRate))         ?? swatBaselines.byte_rate.value,             unit: 'B/s',   source: 'live' },
      payload_entropy:       { value: avg(recent.map(r => r.payloadEntropy))   ?? swatBaselines.payload_entropy.value,       unit: 'bits',  source: 'live' },
      packet_length:         { value: avg(recent.map(r => r.packetLength))     ?? swatBaselines.packet_length.value,         unit: 'bytes', source: 'live' },
      window_size:           { value: avg(recent.map(r => r.windowSize))       ?? swatBaselines.window_size.value,           unit: 'bytes', source: 'live' },
      unique_destinations:   { value: avg(recent.map(r => r.uniqueDestinations)) ?? swatBaselines.unique_destinations.value, unit: 'count', source: 'live' },
      unique_sources:        { value: avg(recent.map(r => r.uniqueSources))    ?? swatBaselines.unique_sources.value,        unit: 'count', source: 'live' },
      multicast_ratio:       { value: avg(recent.map(r => r.multicastRatio))   ?? swatBaselines.multicast_ratio.value,       unit: 'ratio', source: 'live' },
      broadcast_ratio:       { value: avg(recent.map(r => r.broadcastRatio))   ?? swatBaselines.broadcast_ratio.value,       unit: 'ratio', source: 'live' },
      request_response_ratio:{ value: avg(recent.map(r => r.requestResponseRatio)) ?? swatBaselines.request_response_ratio.value, unit: 'ratio', source: 'live' },
      function_code:         { value: avg(recent.map(r => r.functionCode))     ?? swatBaselines.function_code.value,         unit: 'code',  source: 'live' },
      register_address:      { value: avg(recent.map(r => r.registerAddress))  ?? swatBaselines.register_address.value,      unit: 'addr',  source: 'live' },
      register_value:        { value: avg(recent.map(r => r.registerValue))    ?? swatBaselines.register_value.value,        unit: 'value', source: 'live' },
      anomaly_score:         { value: avg(recent.map(r => r.anomalyScore))     ?? swatBaselines.anomaly_score.value,         unit: 'score', source: 'live' },
      confidence:            { value: avg(recent.map(r => r.confidence))       ?? swatBaselines.confidence.value,            unit: 'score', source: 'live' },
      ttl:                   { value: avg(recent.map(r => r.ttl))              ?? swatBaselines.ttl.value,                   unit: 'hops',  source: 'live' },
      // SWaT-specific features not in DB schema — always use baseline
      flow_volume:           swatBaselines.flow_volume,
      sensor_deviation:      swatBaselines.sensor_deviation,
      actuator_state_change: swatBaselines.actuator_state_change,
      protocol_violation:    swatBaselines.protocol_violation,
      cross_correlation:     swatBaselines.cross_correlation,
    };

    return { features: liveValues, totalSamples: recent.length, source: 'live' as const };
  } catch {
    return { features: swatBaselines, totalSamples: 0, source: 'swat_baseline' as const };
  }
}

// ==================== VOLTRUPTOR MODULE QUERIES ====================

export async function createVoltRuptorEvent(event: InsertVoltRuptorEvent) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(voltRuptorEvents).values(event);
  return result;
}

export async function getVoltRuptorEventsBySession(sessionId: string, limit = 100) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(voltRuptorEvents)
    .where(eq(voltRuptorEvents.sessionId, sessionId))
    .orderBy(desc(voltRuptorEvents.timestamp))
    .limit(limit);
}

export async function getVoltRuptorAttacks(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(voltRuptorEvents)
    .where(sql`${voltRuptorEvents.attackType} != 'None'`)
    .orderBy(desc(voltRuptorEvents.timestamp))
    .limit(limit);
}

export async function getVoltRuptorStats() {
  const db = await getDb();
  if (!db) return { totalEvents: 0, attacks: 0, blocked: 0 };
  
  const [total] = await db.select({ count: sql<number>`count(*)` }).from(voltRuptorEvents);
  const [attacks] = await db.select({ count: sql<number>`count(*)` }).from(voltRuptorEvents).where(sql`${voltRuptorEvents.attackType} != 'None'`);
  const [blocked] = await db.select({ count: sql<number>`count(*)` }).from(voltRuptorEvents).where(eq(voltRuptorEvents.blocked, true));
  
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
  
  const result = await db.select().from(automlSessions).where(eq(automlSessions.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getAllAutomlSessions() {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(automlSessions).orderBy(desc(automlSessions.createdAt));
}

export async function updateAutomlSession(id: number, data: Partial<InsertAutomlSession>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(automlSessions).set(data).where(eq(automlSessions.id, id));
}

export async function getActiveAutomlSession() {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select().from(automlSessions)
    .where(sql`${automlSessions.status} IN ('Initializing', 'Collecting', 'Training', 'Validating')`)
    .orderBy(desc(automlSessions.createdAt))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

// ==================== BASELINE METRICS QUERIES ====================

export async function createBaselineMetric(metric: InsertBaselineMetric) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(baselineMetrics).values(metric);
  return result;
}

export async function getBaselineMetrics(metricName: string, startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(baselineMetrics)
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
  
  const result = await db.select().from(baselineMetrics)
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
  
  return await db.select().from(thresholdSettings).orderBy(thresholdSettings.moduleType, thresholdSettings.featureName);
}

export async function getThresholdSettingsByModule(moduleType: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(thresholdSettings)
    .where(eq(thresholdSettings.moduleType, moduleType as any))
    .orderBy(thresholdSettings.featureName);
}

export async function getThresholdSettingById(id: number) {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select().from(thresholdSettings).where(eq(thresholdSettings.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function updateThresholdSetting(id: number, data: Partial<InsertThresholdSetting>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(thresholdSettings).set(data).where(eq(thresholdSettings.id, id));
}

export async function deleteThresholdSetting(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(thresholdSettings).where(eq(thresholdSettings.id, id));
}

export async function getEnabledThresholds(moduleType: string) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(thresholdSettings)
    .where(
      and(
        eq(thresholdSettings.moduleType, moduleType as any),
        eq(thresholdSettings.enabled, true)
      )
    );
}
