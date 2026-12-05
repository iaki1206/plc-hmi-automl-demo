import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  float,
  bigint,
  json,
  uniqueIndex,
  index,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** NeoFlame OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  auditPin: varchar("auditPin", { length: 6 }),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * System Settings (Key-Value store for global configs like ENSEMBLE_THRESHOLD)
 */
export const systemSettings = mysqlTable("system_settings", {
  key: varchar("key", { length: 128 }).primaryKey(),
  value: text("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  updatedBy: int("updatedBy").references(() => users.id),
});

/**
 * Audit Trail (dummy table to fix drizzle-kit push rename prompt)
 */
export const auditTrail = mysqlTable("audit_trail", {
  id: int("id").autoincrement().primaryKey(),
  action: varchar("action", { length: 255 }),
});

/**
 * Device-level Threshold Overrides for Ensemble Engine
 */
export const deviceThresholdOverrides = mysqlTable(
  "device_threshold_overrides",
  {
    deviceId: varchar("deviceId", { length: 64 }).primaryKey(), // e.g. "S7-1500-01"
    threshold: float("threshold").notNull(), // 0.0 - 1.0
    reason: text("reason"),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    updatedBy: int("updatedBy").references(() => users.id),
  }
);

/**
 * Asset Inventory - Tracks all OT/ICS devices in the network
 */
export const assets = mysqlTable("assets", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  type: mysqlEnum("type", [
    "PLC",
    "HMI",
    "SCADA",
    "RTU",
    "IED",
    "Switch",
    "Router",
    "Firewall",
    "Gateway",
  ]).notNull(),
  manufacturer: varchar("manufacturer", { length: 255 }),
  model: varchar("model", { length: 255 }),
  firmwareVersion: varchar("firmwareVersion", { length: 100 }),
  ipAddress: varchar("ipAddress", { length: 45 }).notNull(), // IPv4 or IPv6
  macAddress: varchar("macAddress", { length: 17 }),
  port: int("port"),
  protocol: varchar("protocol", { length: 50 }), // Modbus TCP, PROFINET, EtherNet/IP, etc.
  location: varchar("location", { length: 255 }),
  securityZone: varchar("securityZone", { length: 100 }), // IEC 62443 Zone
  conduit: varchar("conduit", { length: 100 }), // IEC 62443 Conduit
  status: mysqlEnum("status", ["Online", "Offline", "Maintenance", "Unknown"])
    .default("Unknown")
    .notNull(),
  criticality: mysqlEnum("criticality", ["Low", "Medium", "High", "Critical"])
    .default("Medium")
    .notNull(),
  lastSeen: timestamp("lastSeen"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  createdBy: int("createdBy").references(() => users.id),
});

export type Asset = typeof assets.$inferSelect;
export type InsertAsset = typeof assets.$inferInsert;

/**
 * Security Incidents - Stores detected threats and anomalies
 */
export const incidents = mysqlTable("incidents", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  type: mysqlEnum("type", [
    "Unauthorized Access",
    "DoS Attack",
    "MITM Attack",
    "Malicious Code",
    "Configuration Error",
    "Anomaly",
    "Policy Violation",
    "Other",
  ]).notNull(),
  severity: mysqlEnum("severity", [
    "Low",
    "Medium",
    "High",
    "Critical",
  ]).notNull(),
  status: mysqlEnum("status", [
    "Open",
    "Investigating",
    "Mitigated",
    "Resolved",
    "False Positive",
  ])
    .default("Open")
    .notNull(),
  sourceIp: varchar("sourceIp", { length: 45 }),
  targetIp: varchar("targetIp", { length: 45 }),
  targetAssetId: int("targetAssetId").references(() => assets.id),
  detectionMethod: varchar("detectionMethod", { length: 100 }), // AutoML, Rule-based, Manual
  pcapHash: varchar("pcapHash", { length: 128 }),
  confidence: float("confidence"), // ML confidence score (0-1)
  affectedProtocol: varchar("affectedProtocol", { length: 50 }),
  packetCount: int("packetCount"),
  cpuPeak: float("cpuPeak"),
  latencyMs: float("latencyMs"),
  detectedAt: timestamp("detectedAt").notNull(),
  resolvedAt: timestamp("resolvedAt"),
  assignedTo: int("assignedTo").references(() => users.id),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Incident = typeof incidents.$inferSelect;
export type InsertIncident = typeof incidents.$inferInsert;

/**
 * Incident Logs - Detailed timeline of incident events
 */
export const incidentLogs = mysqlTable("incident_logs", {
  id: int("id").autoincrement().primaryKey(),
  incidentId: int("incidentId")
    .notNull()
    .references(() => incidents.id, { onDelete: "cascade" }),
  timestamp: timestamp("timestamp").notNull(),
  logType: mysqlEnum("logType", [
    "info",
    "warning",
    "error",
    "success",
  ]).notNull(),
  message: text("message").notNull(),
  userId: int("userId").references(() => users.id), // Who performed the action
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type IncidentLog = typeof incidentLogs.$inferSelect;
export type InsertIncidentLog = typeof incidentLogs.$inferInsert;

/**
 * Threat Intelligence (OSINT) - Fetched advisories from external trusted sources
 */
export const threatIntelligence = mysqlTable("threat_intelligence", {
  id: int("id").autoincrement().primaryKey(),
  source: varchar("source", { length: 100 }).notNull(), // e.g., 'CISA ICS-CERT', 'NVD'
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description").notNull(),
  cveId: varchar("cveId", { length: 50 }),
  severity: mysqlEnum("severity", [
    "Low",
    "Medium",
    "High",
    "Critical",
    "Unknown",
  ])
    .default("Unknown")
    .notNull(),
  publishedAt: timestamp("publishedAt").notNull(),
  url: varchar("url", { length: 500 }),
  isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ThreatIntelligence = typeof threatIntelligence.$inferSelect;
export type InsertThreatIntelligence = typeof threatIntelligence.$inferInsert;

/**
 * Network Traffic Logs - Stores packet capture data for forensics
 */
export const trafficLogs = mysqlTable(
  "traffic_logs",
  {
    id: int("id").autoincrement().primaryKey(),
    timestamp: timestamp("timestamp").notNull(),
    sourceIp: varchar("sourceIp", { length: 45 }).notNull(),
    destinationIp: varchar("destinationIp", { length: 45 }).notNull(),
    sourcePort: int("sourcePort"),
    destinationPort: int("destinationPort"),
    protocol: varchar("protocol", { length: 50 }).notNull(),
    source: varchar("source", { length: 20 }).default("unknown").notNull(),
    functionCode: varchar("functionCode", { length: 100 }), // ICS function code name
    registerAddress: int("registerAddress"),
    packetSize: int("packetSize"),
    isAnomaly: boolean("isAnomaly").default(false).notNull(),
    anomalyScore: float("anomalyScore"),
    relatedIncidentId: int("relatedIncidentId").references(() => incidents.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => ({
    idx_traffic_timestamp: uniqueIndex("traffic_logs_timestamp_idx").on(
      t.timestamp,
      t.id
    ),
    idx_traffic_ips: index("traffic_logs_ips_idx").on(
      t.sourceIp,
      t.destinationIp,
      t.timestamp
    ),
    idx_traffic_anomaly: index("traffic_logs_anomaly_idx").on(
      t.isAnomaly,
      t.timestamp
    ),
  })
);

export type TrafficLog = typeof trafficLogs.$inferSelect;
export type InsertTrafficLog = typeof trafficLogs.$inferInsert;

/**
 * AutoML Model Training History
 */
export const modelTraining = mysqlTable("model_training", {
  id: int("id").autoincrement().primaryKey(),
  modelName: varchar("modelName", { length: 255 }).notNull(),
  version: varchar("version", { length: 50 }).notNull(),
  algorithm: varchar("algorithm", { length: 100 }).notNull(), // XGBoost, Isolation Forest, etc.
  accuracy: float("accuracy"),
  precision: float("precision"),
  recall: float("recall"),
  f1Score: float("f1Score"),
  trainingDuration: int("trainingDuration"), // seconds
  datasetSize: int("datasetSize"),
  status: mysqlEnum("status", ["Training", "Completed", "Failed"]).notNull(),
  trainedBy: int("trainedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ModelTraining = typeof modelTraining.$inferSelect;
export type InsertModelTraining = typeof modelTraining.$inferInsert;

/**
 * System Configuration - Stores application settings
 */
export const systemConfig = mysqlTable("system_config", {
  id: int("id").autoincrement().primaryKey(),
  configKey: varchar("configKey", { length: 255 }).notNull().unique(),
  configValue: text("configValue").notNull(),
  description: text("description"),
  updatedBy: int("updatedBy").references(() => users.id),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SystemConfig = typeof systemConfig.$inferSelect;
export type InsertSystemConfig = typeof systemConfig.$inferInsert;

/**
 * TRK25 Module - Traffic Recognition & Tracking with 25 key features
 * Stores extracted features from network traffic for ML analysis
 */
export const trk25Features = mysqlTable(
  "trk25_features",
  {
    id: int("id").autoincrement().primaryKey(),
    sessionId: varchar("sessionId", { length: 64 }).notNull(),
    timestamp: timestamp("timestamp").notNull(),
    // Network Layer Features (1-10)
    srcIp: varchar("srcIp", { length: 45 }).notNull(),
    dstIp: varchar("dstIp", { length: 45 }).notNull(),
    srcPort: int("srcPort"),
    dstPort: int("dstPort"),
    protocol: varchar("protocol", { length: 20 }).notNull(),
    packetLength: int("packetLength").notNull(),
    ttl: int("ttl"),
    tcpFlags: varchar("tcpFlags", { length: 20 }),
    windowSize: int("windowSize"),
    seqDelta: bigint("seqDelta", { mode: "number" }),
    // Flow Features (11-18)
    ackDelta: bigint("ackDelta", { mode: "number" }),
    interArrivalTime: float("interArrivalTime"),
    packetRate: float("packetRate"),
    byteRate: float("byteRate"),
    connectionDuration: float("connectionDuration"),
    payloadEntropy: float("payloadEntropy"),
    functionCode: int("functionCode"),
    registerAddress: int("registerAddress"),
    // Statistical Features (19-25)
    registerValue: int("registerValue"),
    requestResponseRatio: float("requestResponseRatio"),
    uniqueDestinations: int("uniqueDestinations"),
    uniqueSources: int("uniqueSources"),
    multicastRatio: float("multicastRatio"),
    broadcastRatio: float("broadcastRatio"),
    anomalyScore: float("anomalyScore"),
    // Classification
    isAnomaly: boolean("isAnomaly").default(false).notNull(),
    anomalyType: varchar("anomalyType", { length: 100 }),
    confidence: float("confidence"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => ({
    idx_trk25_time: uniqueIndex("trk25_time_idx").on(t.timestamp, t.id),
    idx_trk25_session: uniqueIndex("trk25_session_idx").on(
      t.sessionId,
      t.timestamp
    ),
  })
);

export type Trk25Feature = typeof trk25Features.$inferSelect;
export type InsertTrk25Feature = typeof trk25Features.$inferInsert;

/**
 * VoltRuptor Module - Power/Control Attack Detection
 * Monitors SCADA/PLC control commands for voltage manipulation attacks
 */
export const voltRuptorEvents = mysqlTable("voltruptor_events", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 64 }).notNull(),
  timestamp: timestamp("timestamp").notNull(),
  // Target Information
  targetAssetId: int("targetAssetId").references(() => assets.id),
  targetIp: varchar("targetIp", { length: 45 }).notNull(),
  targetProtocol: varchar("targetProtocol", { length: 50 }).notNull(),
  // Command Analysis
  commandType: mysqlEnum("commandType", [
    "Read Coil",
    "Read Register",
    "Write Coil",
    "Write Register",
    "Write Multiple",
    "Diagnostic",
    "Emergency Stop",
    "Restart",
    "Unknown",
  ]).notNull(),
  functionCode: int("functionCode"),
  registerAddress: int("registerAddress"),
  previousValue: float("previousValue"),
  newValue: float("newValue"),
  valueChangeRate: float("valueChangeRate"),
  // Attack Detection
  attackType: mysqlEnum("attackType", [
    "Voltage Manipulation",
    "Setpoint Tampering",
    "Command Injection",
    "Response Spoofing",
    "Emergency Stop Abuse",
    "Register Overflow",
    "Timing Attack",
    "Replay Attack",
    "None",
  ])
    .default("None")
    .notNull(),
  riskLevel: mysqlEnum("riskLevel", ["Low", "Medium", "High", "Critical"])
    .default("Low")
    .notNull(),
  confidence: float("confidence"),
  // Response
  blocked: boolean("blocked").default(false).notNull(),
  alertGenerated: boolean("alertGenerated").default(false).notNull(),
  incidentId: int("incidentId").references(() => incidents.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type VoltRuptorEvent = typeof voltRuptorEvents.$inferSelect;
export type InsertVoltRuptorEvent = typeof voltRuptorEvents.$inferInsert;

/**
 * AutoML Training Sessions - Tracks TRK25/VoltRuptor model training
 */
export const automlSessions = mysqlTable("automl_sessions", {
  id: int("id").autoincrement().primaryKey(),
  sessionName: varchar("sessionName", { length: 255 }).notNull(),
  moduleType: mysqlEnum("moduleType", [
    "TRK25",
    "VoltRuptor",
    "Combined",
  ]).notNull(),
  algorithm: mysqlEnum("algorithm", [
    "Random Forest",
    "Isolation Forest",
    "One-Class SVM",
    "XGBoost",
    "LSTM",
    "Autoencoder",
    "Ensemble",
  ]).notNull(),
  status: mysqlEnum("status", [
    "Initializing",
    "Collecting",
    "Training",
    "Validating",
    "Completed",
    "Failed",
  ])
    .default("Initializing")
    .notNull(),
  dataOrigin: mysqlEnum("dataOrigin", ["lab", "live"])
    .default("live")
    .notNull(),
  experimentId: varchar("experimentId", { length: 96 }),
  runId: varchar("runId", { length: 96 }),
  runName: varchar("runName", { length: 255 }),
  // Training Configuration
  learningRate: float("learningRate"),
  epochs: int("epochs"),
  batchSize: int("batchSize"),
  trainTestSplit: float("trainTestSplit"),
  // Dataset Info
  datasetId: int("datasetId").references(() => datasets.id),
  datasetName: varchar("datasetName", { length: 255 }),
  datasetHash: varchar("datasetHash", { length: 128 }),
  totalSamples: int("totalSamples").default(0),
  normalSamples: int("normalSamples").default(0),
  anomalySamples: int("anomalySamples").default(0),
  // Performance Metrics
  accuracy: float("accuracy"),
  precision: float("precision"),
  recall: float("recall"),
  f1Score: float("f1Score"),
  rocAuc: float("rocAuc"),
  falsePositiveRate: float("falsePositiveRate"),
  metricsJson: text("metricsJson"),
  // Training Progress
  currentEpoch: int("currentEpoch").default(0),
  trainingLoss: float("trainingLoss"),
  validationLoss: float("validationLoss"),
  trainingDuration: int("trainingDuration"), // seconds
  codeVersion: varchar("codeVersion", { length: 64 }),
  configJson: text("configJson"),
  artifactsJson: text("artifactsJson"),
  notes: text("notes"),
  tags: text("tags"),
  // Metadata
  trainedBy: int("trainedBy").references(() => users.id),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AutomlSession = typeof automlSessions.$inferSelect;
export type InsertAutomlSession = typeof automlSessions.$inferInsert;

export const experiments = mysqlTable("experiments", {
  id: int("id").autoincrement().primaryKey(),
  experimentId: varchar("experimentId", { length: 96 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Experiment = typeof experiments.$inferSelect;
export type InsertExperiment = typeof experiments.$inferInsert;

export const experimentRuns = mysqlTable("experiment_runs", {
  id: int("id").autoincrement().primaryKey(),
  experimentDbId: int("experimentDbId")
    .notNull()
    .references(() => experiments.id, { onDelete: "cascade" }),
  sourceType: varchar("sourceType", { length: 50 }).notNull(),
  automlSessionId: int("automlSessionId").references(() => automlSessions.id),
  ingestedDatasetId: int("ingestedDatasetId").references(
    () => ingestedDatasets.id
  ),
  runId: varchar("runId", { length: 96 }),
  runName: varchar("runName", { length: 255 }),
  moduleType: mysqlEnum("moduleType", ["TRK25", "VoltRuptor", "Combined"]),
  algorithm: varchar("algorithm", { length: 128 }),
  datasetName: varchar("datasetName", { length: 255 }),
  datasetHash: varchar("datasetHash", { length: 128 }),
  totalSamples: int("totalSamples").default(0),
  normalSamples: int("normalSamples").default(0),
  anomalySamples: int("anomalySamples").default(0),
  accuracy: float("accuracy"),
  precision: float("precision"),
  recall: float("recall"),
  f1Score: float("f1Score"),
  rocAuc: float("rocAuc"),
  falsePositiveRate: float("falsePositiveRate"),
  metricsJson: text("metricsJson"),
  configJson: text("configJson"),
  artifactsJson: text("artifactsJson"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ExperimentRun = typeof experimentRuns.$inferSelect;
export type InsertExperimentRun = typeof experimentRuns.$inferInsert;
/**
 * Baseline Metrics - Historical normal behavior patterns for comparison
 * Stores aggregated metrics over time windows for baseline comparison
 */
export const baselineMetrics = mysqlTable("baseline_metrics", {
  id: int("id").autoincrement().primaryKey(),
  metricName: varchar("metricName", { length: 255 }).notNull(), // e.g., "Payload Entropy", "Anomaly Score"
  protocol: varchar("protocol", { length: 50 }), // Protocol-specific baseline: Modbus, DNP3, PROFINET, UDP, ICMP, ARP (null = all protocols)
  // Aggregated Values from 7-day rolling average
  avgValue: float("avgValue").notNull(),
  minValue: float("minValue").notNull(),
  maxValue: float("maxValue").notNull(),
  stdDev: float("stdDev").notNull(),
  // Calculation Metadata
  sampleCount: int("sampleCount").default(0).notNull(),
  periodDays: int("periodDays").default(7).notNull(), // Rolling window size in days
  calculatedAt: timestamp("calculatedAt").notNull(), // When this baseline was calculated
  // Additional Context
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type BaselineMetric = typeof baselineMetrics.$inferSelect;
export type InsertBaselineMetric = typeof baselineMetrics.$inferInsert;

/**
 * Threshold Settings - Custom alert thresholds for TRK25 and VoltRuptor
 * Allows users to configure sensitivity levels for each detection module
 */
export const thresholdSettings = mysqlTable("threshold_settings", {
  id: int("id").autoincrement().primaryKey(),
  moduleType: mysqlEnum("moduleType", [
    "TRK25",
    "VoltRuptor",
    "Protocol",
  ]).notNull(),
  featureName: varchar("featureName", { length: 255 }).notNull(), // e.g., "Payload Entropy", "Voltage Manipulation"
  // Threshold Values
  warningThreshold: float("warningThreshold"),
  criticalThreshold: float("criticalThreshold"),
  // Sensitivity Configuration
  sensitivity: mysqlEnum("sensitivity", ["Low", "Medium", "High", "Custom"])
    .default("Medium")
    .notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  // Alert Configuration
  generateAlert: boolean("generateAlert").default(true).notNull(),
  alertPriority: mysqlEnum("alertPriority", [
    "Low",
    "Medium",
    "High",
    "Critical",
  ])
    .default("Medium")
    .notNull(),
  // Metadata
  description: text("description"),
  lastModifiedBy: int("lastModifiedBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ThresholdSetting = typeof thresholdSettings.$inferSelect;
export type InsertThresholdSetting = typeof thresholdSettings.$inferInsert;

export const purgePolicies = mysqlTable(
  "purge_policies",
  {
    id: int("id").autoincrement().primaryKey(),
    datasetType: mysqlEnum("datasetType", [
      "traffic_logs",
      "incident_logs",
      "ingested_records",
      "automl_sessions",
      "experiment_runs",
    ]).notNull(),
    datasetId: int("datasetId").default(0).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    retentionDays: int("retentionDays").default(30).notNull(),
    maxRecordsEnabled: boolean("maxRecordsEnabled").default(false).notNull(),
    maxRecords: int("maxRecords").default(0).notNull(),
    updatedBy: int("updatedBy").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => ({
    datasetTypeDatasetIdUnique: uniqueIndex(
      "purge_policies_datasetType_datasetId_unique"
    ).on(t.datasetType, t.datasetId),
  })
);

export type PurgePolicy = typeof purgePolicies.$inferSelect;
export type InsertPurgePolicy = typeof purgePolicies.$inferInsert;

/**
 * Datasets - Stores uploaded NSL-KDD and CICIDS2017 datasets for system validation
 */
export const datasets = mysqlTable("datasets", {
  id: int("id").autoincrement().primaryKey(),
  datasetType: varchar("datasetType", { length: 50 }).notNull(), // 'nsl-kdd' or 'cicids2017'
  filename: varchar("filename", { length: 255 }).notNull(),
  totalSamples: int("totalSamples").notNull(),
  normalSamples: int("normalSamples").notNull(),
  attackSamples: int("attackSamples").notNull(),
  classDistribution: text("classDistribution"), // JSON string of class counts
  features: text("features"), // JSON string of TRK25-mapped features
  labels: text("labels"), // JSON string of binary labels
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  uploadedBy: int("uploadedBy").references(() => users.id),
});

export type Dataset = typeof datasets.$inferSelect;
export type InsertDataset = typeof datasets.$inferInsert;

/**
 * HAI Dataset Metadata - Stores info about uploaded HAI 21.03 ICS security dataset files
 */
export const haiDatasets = mysqlTable("hai_datasets", {
  id: int("id").autoincrement().primaryKey(),
  filename: varchar("filename", { length: 255 }).notNull(),
  fileType: mysqlEnum("fileType", ["train", "test"]).notNull(),
  version: varchar("version", { length: 50 }).default("21.03").notNull(),
  totalRows: int("totalRows").notNull(),
  normalRows: int("normalRows").notNull(),
  attackRows: int("attackRows").notNull(),
  attackCount: int("attackCount").default(0).notNull(),
  startTime: timestamp("startTime"),
  endTime: timestamp("endTime"),
  sensorCount: int("sensorCount").default(79).notNull(),
  processes: varchar("processes", { length: 100 })
    .default("P1,P2,P3,P4")
    .notNull(),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  uploadedBy: int("uploadedBy").references(() => users.id),
});

export type HaiDataset = typeof haiDatasets.$inferSelect;
export type InsertHaiDataset = typeof haiDatasets.$inferInsert;

/**
 * HAI Attack Events - Individual attack windows detected in HAI dataset
 */
export const haiAttackEvents = mysqlTable("hai_attack_events", {
  id: int("id").autoincrement().primaryKey(),
  datasetId: int("datasetId")
    .notNull()
    .references(() => haiDatasets.id, { onDelete: "cascade" }),
  attackIndex: int("attackIndex").notNull(), // 1-based attack number within file
  startTime: timestamp("startTime").notNull(),
  endTime: timestamp("endTime").notNull(),
  durationSeconds: int("durationSeconds").notNull(),
  affectedProcess: varchar("affectedProcess", { length: 20 }).notNull(), // P1, P2, P3, P1+P2, etc.
  attackP1: boolean("attackP1").default(false).notNull(),
  attackP2: boolean("attackP2").default(false).notNull(),
  attackP3: boolean("attackP3").default(false).notNull(),
  severity: mysqlEnum("severity", ["Low", "Medium", "High", "Critical"])
    .default("High")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type HaiAttackEvent = typeof haiAttackEvents.$inferSelect;
export type InsertHaiAttackEvent = typeof haiAttackEvents.$inferInsert;

/**
 * HAI Sensor Readings - Sampled sensor data for visualisation (1-per-minute sample)
 */
export const haiSensorReadings = mysqlTable("hai_sensor_readings", {
  id: int("id").autoincrement().primaryKey(),
  datasetId: int("datasetId")
    .notNull()
    .references(() => haiDatasets.id, { onDelete: "cascade" }),
  timestamp: timestamp("timestamp").notNull(),
  // Key sensors from each process
  p1Pressure: float("p1Pressure"), // P1_PIT01 - Boiler pressure
  p1Temperature: float("p1Temperature"), // P1_TIT01 - Boiler temperature
  p1FlowRate: float("p1FlowRate"), // P1_FT01 - Boiler flow
  p2Rpm: float("p2Rpm"), // P2_CO_rpm - Turbine RPM
  p2Vibration: float("p2Vibration"), // P2_VT01 - Turbine vibration
  p3Level: float("p3Level"), // P3_LIT01 - Water level
  p3Flow: float("p3Flow"), // P3_FIT01 - Water flow
  p4HilLoad: float("p4HilLoad"), // P4_HT_LD - HIL load
  p4StLoad: float("p4StLoad"), // P4_ST_LD - Steam turbine load
  // Attack labels
  isAttack: boolean("isAttack").default(false).notNull(),
  attackP1: boolean("attackP1").default(false).notNull(),
  attackP2: boolean("attackP2").default(false).notNull(),
  attackP3: boolean("attackP3").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type HaiSensorReading = typeof haiSensorReadings.$inferSelect;
export type InsertHaiSensorReading = typeof haiSensorReadings.$inferInsert;

/**
 * Data Ingestion Hub — Uploaded dataset registry
 * Tracks every file uploaded via the Data Ingestion Hub (PCAP, CSV, JSON).
 */
export const ingestedDatasets = mysqlTable("ingested_datasets", {
  id: int("id").autoincrement().primaryKey(),
  filename: varchar("filename", { length: 255 }).notNull(),
  fileType: mysqlEnum("fileType", ["pcap", "csv", "json", "pdf"]).notNull(),
  fileSizeBytes: int("fileSizeBytes").notNull(),
  fileHash: varchar("fileHash", { length: 128 }),
  s3Key: varchar("s3Key", { length: 512 }), // S3 storage key for the raw file
  s3Url: varchar("s3Url", { length: 1024 }), // Public URL
  status: mysqlEnum("status", [
    "uploading",
    "parsing",
    "ready",
    "training",
    "error",
  ])
    .default("uploading")
    .notNull(),
  errorMessage: text("errorMessage"),
  totalRows: int("totalRows").default(0).notNull(),
  attackRows: int("attackRows").default(0).notNull(),
  normalRows: int("normalRows").default(0).notNull(),
  protocols: varchar("protocols", { length: 512 }), // comma-separated list
  sourceIps: varchar("sourceIps", { length: 1024 }),
  destIps: varchar("destIps", { length: 1024 }),
  captureStart: timestamp("captureStart"),
  captureEnd: timestamp("captureEnd"),
  // Sync flags — which modules have consumed this dataset
  syncedToTraffic: boolean("syncedToTraffic").default(false).notNull(),
  syncedToBaseline: boolean("syncedToBaseline").default(false).notNull(),
  syncedToIncidents: boolean("syncedToIncidents").default(false).notNull(),
  syncedToAutoml: boolean("syncedToAutoml").default(false).notNull(),
  uploadedBy: int("uploadedBy").references(() => users.id),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  parsedAt: timestamp("parsedAt"),
});

export type IngestedDataset = typeof ingestedDatasets.$inferSelect;
export type InsertIngestedDataset = typeof ingestedDatasets.$inferInsert;

/**
 * Research Notes (ClipPaper) - Stores research snippets and observations
 */
export const researchNotes = mysqlTable("research_notes", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  sourceType: mysqlEnum("sourceType", [
    "log",
    "alert",
    "analysis",
    "manual",
    "attack",
  ]).notNull(),
  sourceId: varchar("sourceId", { length: 255 }), // Reference ID to the original source
  metadata: json("metadata"), // Additional context (e.g., raw log data, protocol info)
  tags: varchar("tags", { length: 512 }), // Comma-separated tags
  isPinned: boolean("isPinned").default(false).notNull(),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ResearchNote = typeof researchNotes.$inferSelect;
export type InsertResearchNote = typeof researchNotes.$inferInsert;

/**
 * Data Ingestion Hub — Parsed network records
 * Each row is one parsed network flow/frame extracted from an uploaded file.
 * Columns map to the TRK25 feature framework used by the AutoML pipeline.
 */
export const ingestedRecords = mysqlTable("ingested_records", {
  id: int("id").autoincrement().primaryKey(),
  datasetId: int("datasetId")
    .notNull()
    .references(() => ingestedDatasets.id, { onDelete: "cascade" }),
  // Packet metadata
  timestamp: timestamp("timestamp"),
  srcIp: varchar("srcIp", { length: 45 }),
  dstIp: varchar("dstIp", { length: 45 }),
  srcPort: int("srcPort"),
  dstPort: int("dstPort"),
  protocol: varchar("protocol", { length: 50 }),
  frameLength: int("frameLength"),
  // TRK25 extracted features
  payloadEntropy: float("payloadEntropy"),
  packetRate: float("packetRate"),
  byteRate: float("byteRate"),
  iatMean: float("iatMean"), // inter-arrival time mean
  iatStd: float("iatStd"), // inter-arrival time std dev
  burstRate: float("burstRate"),
  modbusFunc: int("modbusFunc"), // Modbus function code (if applicable)
  modbusRegister: int("modbusRegister"),
  anomalyScore: float("anomalyScore"),
  // Ground-truth label (if present in source file)
  isAttack: boolean("isAttack").default(false).notNull(),
  attackType: varchar("attackType", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type IngestedRecord = typeof ingestedRecords.$inferSelect;
export type InsertIngestedRecord = typeof ingestedRecords.$inferInsert;

/**
 * AutoML Training Provenance
 * Records exactly which datasets (HAI files + ingested files) were used in each training run.
 */
export const trainingProvenance = mysqlTable("training_provenance", {
  id: int("id").autoincrement().primaryKey(),
  // Link to a model_training run (nullable — may be created before training completes)
  modelTrainingId: int("modelTrainingId"),
  // Source type: "hai" = HAI 21.03 file, "ingested" = user-uploaded file
  sourceType: mysqlEnum("sourceType", ["hai", "ingested"]).notNull(),
  // Human-readable label (e.g. "HAI 21.03 — train1.csv" or "my-capture.pcap")
  sourceLabel: varchar("sourceLabel", { length: 255 }).notNull(),
  // Number of records contributed from this source
  rowCount: int("rowCount").notNull().default(0),
  // Number of attack records from this source
  attackRows: int("attackRows").notNull().default(0),
  // Reference to ingested_datasets.id (only for sourceType="ingested")
  ingestedDatasetId: int("ingestedDatasetId"),
  trainedAt: timestamp("trainedAt").defaultNow().notNull(),
});
export type TrainingProvenance = typeof trainingProvenance.$inferSelect;
export type InsertTrainingProvenance = typeof trainingProvenance.$inferInsert;

/**
 * OT Probe Readings - Telemetrie de la micro-agentii inoculati in reteaua OT
 */
export const otProbeReadings = mysqlTable(
  "ot_probe_readings",
  {
    id: int("id").autoincrement().primaryKey(),
    probeId: varchar("probeId", { length: 128 }).notNull(),
    probeVersion: varchar("probeVersion", { length: 32 }),
    device: varchar("device", { length: 255 }).notNull(),
    register: varchar("register", { length: 64 }),
    value: float("value"),
    protocol: varchar("protocol", { length: 50 }),
    quality: varchar("quality", { length: 32 }),
    arpTable: json("arpTable"),
    listeningPorts: json("listeningPorts"),
    localAnomalyFlag: boolean("localAnomalyFlag").default(false).notNull(),
    localAnomalyScore: float("localAnomalyScore"),
    collectedAt: timestamp("collectedAt").notNull(),
    receivedAt: timestamp("receivedAt").defaultNow().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => ({
    idx_probe_time: uniqueIndex("ot_probe_time_idx").on(t.collectedAt, t.id),
    idx_probe_device: uniqueIndex("ot_probe_device_idx").on(
      t.device,
      t.collectedAt
    ),
  })
);
export type OtProbeReading = typeof otProbeReadings.$inferSelect;
export type InsertOtProbeReading = typeof otProbeReadings.$inferInsert;

/**
 * OT Topology Nodes - Harta retelei OT descoperita prin probe-uri
 */
export const otTopologyNodes = mysqlTable("ot_topology_nodes", {
  id: int("id").autoincrement().primaryKey(),
  ipAddress: varchar("ipAddress", { length: 45 }).notNull(),
  macAddress: varchar("macAddress", { length: 17 }),
  hostname: varchar("hostname", { length: 255 }),
  deviceType: varchar("deviceType", { length: 100 }),
  vendor: varchar("vendor", { length: 255 }),
  protocol: varchar("protocol", { length: 100 }),
  isAuthorized: boolean("isAuthorized").default(false).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  firstSeen: timestamp("firstSeen").defaultNow().notNull(),
  lastSeen: timestamp("lastSeen").defaultNow().notNull(),
  securityZone: varchar("securityZone", { length: 100 }),
  conduit: varchar("conduit", { length: 100 }),
  riskScore: float("riskScore").default(0),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type OtTopologyNode = typeof otTopologyNodes.$inferSelect;
export type InsertOtTopologyNode = typeof otTopologyNodes.$inferInsert;

/**
 * Compliance Reports - Stores periodic compliance assessments (IEC 62443, NIS2, etc.)
 */
export const complianceReports = mysqlTable(
  "compliance_reports",
  {
    id: int("id").autoincrement().primaryKey(),
    standard: varchar("standard", { length: 50 }).notNull(), // IEC62443, NIS2, NIST_CSF
    overallScore: int("overallScore").notNull(),
    tier: varchar("tier", { length: 50 }),
    controlsJson: text("controlsJson"), // Detailed results of individual checks
    summary: text("summary"),
    generatedAt: timestamp("generatedAt").defaultNow().notNull(),
  },
  t => ({
    idx_standard_ts: uniqueIndex("compliance_standard_ts_idx").on(
      t.standard,
      t.generatedAt
    ),
  })
);

export type ComplianceReport = typeof complianceReports.$inferSelect;
export type InsertComplianceReport = typeof complianceReports.$inferInsert;
// ── OT Scanner DB Schema Tables (from drizzle/schema.ts) ──

// Add these tables to your drizzle/schema.ts and run pnpm db:push

export const scanSessions = mysqlTable("scan_sessions", {
  id: int("id").primaryKey().autoincrement(),
  cidr: varchar("cidr", { length: 64 }).notNull(), // e.g. "192.168.1.0/24"
  portProfile: varchar("portProfile", { length: 32 }).notNull(), // "OT" | "IT" | "Full"
  status: mysqlEnum("status", ["running", "completed", "failed"])
    .default("running")
    .notNull(),
  deviceCount: int("deviceCount").default(0).notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  finishedAt: timestamp("finishedAt"),
  errorMessage: text("errorMessage"),
  createdBy: int("createdBy").references(() => users.id),
});

export const scannedDevices = mysqlTable("scanned_devices", {
  id: int("id").primaryKey().autoincrement(),
  scanSessionId: int("scanSessionId")
    .notNull()
    .references(() => scanSessions.id),
  ipAddress: varchar("ipAddress", { length: 45 }).notNull(),
  macAddress: varchar("macAddress", { length: 17 }),
  hostname: varchar("hostname", { length: 255 }),
  osName: varchar("osName", { length: 255 }),
  osAccuracy: int("osAccuracy"), // 0-100%
  vendor: varchar("vendor", { length: 255 }), // from MAC OUI
  firmware: varchar("firmware", { length: 255 }), // from banner grab
  openPorts: json("openPorts"), // [{port, protocol, service, version}]
  deviceType: varchar("deviceType", { length: 64 }), // PLC, HMI, Switch, etc. (inferred)
  zone: mysqlEnum("zone", ["IT", "OT", "DMZ", "Unknown"])
    .default("Unknown")
    .notNull(),
  firstSeen: timestamp("firstSeen").defaultNow().notNull(),
  lastSeen: timestamp("lastSeen").defaultNow().notNull(),
  seenCount: int("seenCount").default(1).notNull(), // how many scans this device appeared in
  notes: text("notes"),
});

export const safeScanSessions = mysqlTable("safe_scan_sessions", {
  id: int("id").primaryKey().autoincrement(),
  target: varchar("target", { length: 64 }).notNull(),
  method: varchar("method", { length: 32 }).notNull(),
  intensity: varchar("intensity", { length: 16 }).notNull(),
  delayMs: int("delayMs").default(300).notNull(),
  totalHosts: int("totalHosts").default(0).notNull(),
  reachableHosts: int("reachableHosts").default(0).notNull(),
  arpEntryCount: int("arpEntryCount").default(0).notNull(),
  tracerouteHopCount: int("tracerouteHopCount").default(0).notNull(),
  durationMs: int("durationMs").default(0).notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  finishedAt: timestamp("finishedAt"),
  createdBy: int("createdBy").references(() => users.id),
});

export const safeScanDevices = mysqlTable("safe_scan_devices", {
  id: int("id").primaryKey().autoincrement(),
  sessionId: int("sessionId")
    .notNull()
    .references(() => safeScanSessions.id),
  ip: varchar("ip", { length: 45 }).notNull(),
  hostname: varchar("hostname", { length: 255 }),
  mac: varchar("mac", { length: 17 }),
  reachable: boolean("reachable").default(false).notNull(),
  rttMs: int("rttMs"),
  netbiosName: varchar("netbiosName", { length: 64 }),
  ttl: int("ttl"),
  method: varchar("method", { length: 32 }).notNull(),
  riskScore: mysqlEnum("riskScore", ["Low", "Medium", "High", "Critical"])
    .default("Low")
    .notNull(),
  riskReason: text("riskReason"),
  discoveredAt: timestamp("discoveredAt").defaultNow().notNull(),
});

// ==================== ML EXPERIMENTS (NEW) ====================
export const mlExperiments = mysqlTable("ml_experiments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  datasetTag: varchar("datasetTag", { length: 128 }),
  notes: text("notes"),
  configSnapshot: json("configSnapshot"),
  status: mysqlEnum("status", ["active", "completed", "archived"])
    .default("active")
    .notNull(),
  runCount: int("runCount").default(0).notNull(),
  bestF1: float("bestF1"),
  bestAuc: float("bestAuc"),
  bestAccuracy: float("bestAccuracy"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MlExperiment = typeof mlExperiments.$inferSelect;
export type InsertMlExperiment = typeof mlExperiments.$inferInsert;

export const mlExperimentRuns = mysqlTable("ml_experiment_runs", {
  id: int("id").autoincrement().primaryKey(),
  experimentId: int("experimentId")
    .notNull()
    .references(() => mlExperiments.id, { onDelete: "cascade" }),
  runNumber: int("runNumber").notNull(),
  algorithm: varchar("algorithm", { length: 128 }).notNull(),
  hyperparams: json("hyperparams"),
  dataSources: json("dataSources"),
  tp: int("tp"),
  fp: int("fp"),
  tn: int("tn"),
  fn: int("fn"),
  accuracy: float("accuracy"),
  precision: float("precision"),
  recall: float("recall"),
  f1Score: float("f1Score"),
  rocAuc: float("rocAuc"),
  falsePositiveRate: float("falsePositiveRate"),
  durationSeconds: int("durationSeconds"),
  featureImportance: json("featureImportance"),
  notes: text("notes"),
  sessionId: int("sessionId"),
  status: mysqlEnum("status", ["running", "completed", "failed"])
    .default("running")
    .notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type MlExperimentRun = typeof mlExperimentRuns.$inferSelect;
export type InsertMlExperimentRun = typeof mlExperimentRuns.$inferInsert;

// ==================== HERMES MEMORY SYSTEM ====================
export const hermesSessions = mysqlTable("hermes_sessions", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 128 }).notNull().unique(),
  topic: varchar("topic", { length: 255 }),
  summary: text("summary"),
  messageCount: int("messageCount").default(0).notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  lastUpdatedAt: timestamp("lastUpdatedAt")
    .defaultNow()
    .onUpdateNow()
    .notNull(),
});

export type HermesSession = typeof hermesSessions.$inferSelect;
export type InsertHermesSession = typeof hermesSessions.$inferInsert;

export const hermesFacts = mysqlTable("hermes_facts", {
  id: int("id").autoincrement().primaryKey(),
  entityName: varchar("entityName", { length: 128 }).notNull(),
  factText: text("factText").notNull(),
  trustScore: float("trustScore").default(0.5).notNull(), // 0 to 1
  sourceType: varchar("sourceType", { length: 64 }), // e.g. "chat", "traffic_pattern"
  sourceReference: varchar("sourceReference", { length: 128 }), // e.g. sessionId or incidentId
  extractedAt: timestamp("extractedAt").defaultNow().notNull(),
  lastAccessedAt: timestamp("lastAccessedAt").defaultNow().notNull(),
});

export type HermesFact = typeof hermesFacts.$inferSelect;
export type InsertHermesFact = typeof hermesFacts.$inferInsert;

// ============================================================================
// RFC-001: NeoFlame Intent Architecture (NIA) — Database Tables
// Sprint 1 — Phase 4 (DB Schema)
// ============================================================================

/**
 * intent_logs — every intent generated by any module engine.
 * Retention: 90 days hot (this table), 2 years cold (archived to S3).
 */
export const intentLogs = mysqlTable(
  "intent_logs",
  {
    id: int("id").autoincrement().primaryKey(),

    /** Which NIA module produced this intent. */
    module: mysqlEnum("module", [
      "traffic",
      "asset",
      "user",
      "model",
      "safety",
    ]).notNull(),

    /** Classified intent label (module-specific string). */
    intent: varchar("intent", { length: 64 }).notNull(),

    /** 0.0 – 1.0 confidence score. */
    confidence: float("confidence").notNull(),

    /** JSON array of EvidenceItem objects. */
    evidence: json("evidence").notNull(),

    /** Human-readable 1–3 sentence explanation. */
    explanation: text("explanation").notNull(),

    /** Computation tier: rule | ml | hybrid | manual. */
    tier: mysqlEnum("tier", ["rule", "ml", "hybrid", "manual"]).notNull(),

    /** Semver of the intent engine (e.g. "1.0.0"). */
    engineVersion: varchar("engineVersion", { length: 32 }).notNull(),

    /** Denormalized context snapshot — JSON object. */
    contextSnapshot: json("contextSnapshot"),

    /** Unix ms timestamp of when the intent was generated. */
    intentTimestamp: bigint("intentTimestamp", { mode: "number" }).notNull(),

    /** UUID from the intent object itself (for cross-referencing). */
    intentId: varchar("intentId", { length: 36 }).notNull(),

    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => ({
    idx_intent_logs_module:    index("intent_logs_module_idx").on(t.module, t.createdAt),
    idx_intent_logs_intent:    index("intent_logs_intent_idx").on(t.intent, t.createdAt),
    idx_intent_logs_timestamp: index("intent_logs_ts_idx").on(t.intentTimestamp),
  })
);

export type IntentLog = typeof intentLogs.$inferSelect;
export type InsertIntentLog = typeof intentLogs.$inferInsert;

/**
 * unified_intents — output of the Unified Context Engine (UCE).
 * One row per UCE analysis window.
 */
export const unifiedIntents = mysqlTable(
  "unified_intents",
  {
    id: int("id").autoincrement().primaryKey(),

    /** UUID of this unified intent (matches UnifiedIntent.id). */
    unifiedIntentId: varchar("unifiedIntentId", { length: 36 }).notNull(),

    /** Window start — Unix ms. */
    windowStartMs: bigint("windowStartMs", { mode: "number" }).notNull(),

    /** Window end — Unix ms. */
    windowEndMs: bigint("windowEndMs", { mode: "number" }).notNull(),

    /** JSON object: Partial<Record<IntentModule, BaseIntent>>. */
    intents: json("intents").notNull(),

    /** JSON array of IntentCorrelation objects. */
    correlations: json("correlations").notNull(),

    /** Weighted composite risk score. 0.0 – 1.0. */
    unifiedRiskScore: float("unifiedRiskScore").notNull(),

    /** Overall severity label. */
    unifiedIntent: mysqlEnum("unifiedIntent", [
      "BENIGN",
      "SUSPICIOUS",
      "MALICIOUS",
      "CRITICAL",
    ]).notNull(),

    /** JSON array of RecommendedAction objects. */
    recommendedActions: json("recommendedActions"),

    /** Pre-built Hermes LLM prompt (ready to send). */
    hermesPrompt: text("hermesPrompt"),

    /** 2–3 sentence plain-language operator summary. */
    operatorSummary: text("operatorSummary"),

    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => ({
    idx_unified_risk:   index("unified_intents_risk_idx").on(t.unifiedRiskScore),
    idx_unified_window: index("unified_intents_window_idx").on(t.windowStartMs, t.windowEndMs),
    idx_unified_label:  index("unified_intents_label_idx").on(t.unifiedIntent, t.createdAt),
  })
);

export type UnifiedIntentRow = typeof unifiedIntents.$inferSelect;
export type InsertUnifiedIntentRow = typeof unifiedIntents.$inferInsert;

/**
 * intent_correlations — individual correlation edges between module intents.
 * Child rows of unified_intents (many correlations per unified intent).
 */
export const intentCorrelations = mysqlTable(
  "intent_correlations",
  {
    id: int("id").autoincrement().primaryKey(),

    /** FK to unified_intents.unifiedIntentId. */
    unifiedIntentId: varchar("unifiedIntentId", { length: 36 }).notNull(),

    /** Correlation type. */
    type: mysqlEnum("type", [
      "TEMPORAL",
      "CAUSAL",
      "TOPOLOGICAL",
      "SEMANTIC",
    ]).notNull(),

    /** Correlation strength. 0.0 – 1.0. */
    score: float("score").notNull(),

    /** Human-readable explanation of why these intents correlate. */
    explanation: text("explanation").notNull(),

    /** JSON array of IntentModule strings e.g. ["traffic","safety"]. */
    involvedModules: json("involvedModules").notNull(),

    /** Gap in ms between the two intents (set for TEMPORAL only). */
    temporalGapMs: int("temporalGapMs"),

    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => ({
    idx_corr_unified: index("intent_corr_unified_idx").on(t.unifiedIntentId),
    idx_corr_type:    index("intent_corr_type_idx").on(t.type, t.score),
  })
);

export type IntentCorrelationRow = typeof intentCorrelations.$inferSelect;
export type InsertIntentCorrelationRow = typeof intentCorrelations.$inferInsert;

/** On-premise NeoFlame Beacons that execute explicitly requested OT scans. */
export const beaconAgents = mysqlTable(
  "beacon_agents",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    name: varchar("name", { length: 128 }).notNull(),
    site: varchar("site", { length: 128 }).notNull(),
    status: mysqlEnum("status", ["pending", "active", "revoked"])
      .default("pending")
      .notNull(),
    enrollmentTokenHash: varchar("enrollmentTokenHash", { length: 64 }),
    enrollmentExpiresAt: timestamp("enrollmentExpiresAt"),
    tokenHash: varchar("tokenHash", { length: 64 }),
    hostname: varchar("hostname", { length: 255 }),
    platform: varchar("platform", { length: 64 }),
    version: varchar("version", { length: 32 }),
    nmapAvailable: boolean("nmapAvailable").default(false).notNull(),
    lastSeenAt: timestamp("lastSeenAt"),
    createdBy: int("createdBy").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => ({
    idx_beacon_status: index("beacon_agents_status_idx").on(t.status),
    idx_beacon_seen: index("beacon_agents_last_seen_idx").on(t.lastSeenAt),
  })
);

export type BeaconAgent = typeof beaconAgents.$inferSelect;

/** Durable scan queue and results, scoped to one registered Beacon. */
export const beaconScanJobs = mysqlTable(
  "beacon_scan_jobs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    beaconId: varchar("beaconId", { length: 36 })
      .notNull()
      .references(() => beaconAgents.id),
    targetIp: varchar("targetIp", { length: 45 }).notNull(),
    profile: varchar("profile", { length: 32 }).default("ot-basic").notNull(),
    status: mysqlEnum("status", ["queued", "running", "completed", "failed", "cancelled"])
      .default("queued")
      .notNull(),
    resultJson: text("resultJson"),
    errorMessage: text("errorMessage"),
    requestedBy: int("requestedBy").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    startedAt: timestamp("startedAt"),
    finishedAt: timestamp("finishedAt"),
  },
  t => ({
    idx_beacon_job_queue: index("beacon_scan_jobs_queue_idx").on(t.beaconId, t.status, t.createdAt),
  })
);

export type BeaconScanJob = typeof beaconScanJobs.$inferSelect;
