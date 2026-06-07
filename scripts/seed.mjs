/**
 * NeoFlame — Database Seed Script
 * Run with: pnpm db:seed
 *
 * Populates the database with:
 *  - 5 AutoML training sessions (one per algorithm)
 *  - 15 VoltRuptor attack events (all 8 attack types, 4 severity levels)
 */

import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { config } from "dotenv";

config(); // load .env

const isProd = process.env.NODE_ENV === "production";
const demoSeedAllowed = process.env.DEMO_SEED_ALLOWED === "1";
const allowDbSeed = process.env.ALLOW_DB_SEED === "1";
const seedConfirm = process.env.SEED_CONFIRM === "YES";

if (isProd && !demoSeedAllowed) {
  console.error(
    "❌  Refusing to seed: NODE_ENV=production and DEMO_SEED_ALLOWED is not set to 1."
  );
  console.error(
    "    This is a safety guard to prevent accidental production seeding."
  );
  process.exit(1);
}

if (!allowDbSeed || !seedConfirm) {
  console.error(
    "❌  Refusing to seed: set ALLOW_DB_SEED=1 and SEED_CONFIRM=YES to proceed."
  );
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error(
    "❌  DATABASE_URL is not set. Copy .env.example to .env and fill in the value."
  );
  process.exit(1);
}

const connection = await mysql.createConnection(DATABASE_URL);
const db = drizzle(connection);

// ── Helpers ──────────────────────────────────────────────────────────────────
const now = new Date();
const daysAgo = n => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
const hoursAgo = n => new Date(now.getTime() - n * 60 * 60 * 1000);

// ── 1. AutoML Training Sessions ───────────────────────────────────────────────
console.log("🌱  Seeding AutoML training sessions...");

const sessions = [
  {
    sessionName: "TRK25-IsolationForest-v1",
    moduleType: "TRK25",
    algorithm: "Isolation Forest",
    status: "Completed",
    learningRate: 0.01,
    epochs: 50,
    batchSize: 64,
    trainTestSplit: 0.8,
    totalSamples: 946722,
    accuracy: 0.9421,
    precision: 0.9187,
    recall: 0.9634,
    f1Score: 0.9405,
    auc: 0.9712,
    trainingTime: 142,
    inferenceLatency: 4.2,
    falsePositiveRate: 0.0579,
    truePositiveRate: 0.9634,
    createdAt: daysAgo(6),
    completedAt: daysAgo(6),
    notes: "Baseline model — SWaT dataset, P1-P6 subprocesses",
    isIncremental: false,
    parentSessionId: null,
  },
  {
    sessionName: "TRK25-RandomForest-v1",
    moduleType: "TRK25",
    algorithm: "Random Forest",
    status: "Completed",
    learningRate: 0.05,
    epochs: 100,
    batchSize: 128,
    trainTestSplit: 0.8,
    totalSamples: 946722,
    accuracy: 0.9587,
    precision: 0.9401,
    recall: 0.9712,
    f1Score: 0.9554,
    auc: 0.9834,
    trainingTime: 198,
    inferenceLatency: 5.8,
    falsePositiveRate: 0.0413,
    truePositiveRate: 0.9712,
    createdAt: daysAgo(5),
    completedAt: daysAgo(5),
    notes: "Improved precision — 100 estimators, max_depth=15",
    isIncremental: false,
    parentSessionId: null,
  },
  {
    sessionName: "TRK25-XGBoost-v1",
    moduleType: "TRK25",
    algorithm: "XGBoost",
    status: "Completed",
    learningRate: 0.1,
    epochs: 200,
    batchSize: 256,
    trainTestSplit: 0.8,
    totalSamples: 946722,
    accuracy: 0.9712,
    precision: 0.9534,
    recall: 0.9841,
    f1Score: 0.9685,
    auc: 0.9901,
    trainingTime: 267,
    inferenceLatency: 3.1,
    falsePositiveRate: 0.0288,
    truePositiveRate: 0.9841,
    createdAt: daysAgo(4),
    completedAt: daysAgo(4),
    notes: "Best accuracy — gradient boosting with 200 trees",
    isIncremental: false,
    parentSessionId: null,
  },
  {
    sessionName: "TRK25-LSTM-v1",
    moduleType: "TRK25",
    algorithm: "LSTM",
    status: "Completed",
    learningRate: 0.001,
    epochs: 50,
    batchSize: 32,
    trainTestSplit: 0.8,
    totalSamples: 946722,
    accuracy: 0.9634,
    precision: 0.9478,
    recall: 0.9723,
    f1Score: 0.9599,
    auc: 0.9867,
    trainingTime: 512,
    inferenceLatency: 8.4,
    falsePositiveRate: 0.0366,
    truePositiveRate: 0.9723,
    createdAt: daysAgo(3),
    completedAt: daysAgo(3),
    notes: "Temporal sequence model — 2-layer LSTM, dropout=0.2",
    isIncremental: false,
    parentSessionId: null,
  },
  {
    sessionName: "TRK25-GradientBoosting-v1",
    moduleType: "Combined",
    algorithm: "Ensemble",
    status: "Completed",
    learningRate: 0.05,
    epochs: 150,
    batchSize: 128,
    trainTestSplit: 0.8,
    totalSamples: 946722,
    accuracy: 0.9756,
    precision: 0.9612,
    recall: 0.9878,
    f1Score: 0.9743,
    auc: 0.9934,
    trainingTime: 389,
    inferenceLatency: 6.2,
    falsePositiveRate: 0.0244,
    truePositiveRate: 0.9878,
    createdAt: daysAgo(1),
    completedAt: daysAgo(1),
    notes: "Ensemble model — best overall performance, selected for production",
    isIncremental: false,
    parentSessionId: null,
  },
];

for (const session of sessions) {
  await connection.execute(
    `INSERT IGNORE INTO automl_sessions 
      (sessionName, moduleType, algorithm, status, learningRate, epochs, batchSize, trainTestSplit,
       totalSamples, accuracy, \`precision\`, recall, f1Score, rocAuc, trainingDuration,
       falsePositiveRate, createdAt, completedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.sessionName,
      session.moduleType,
      session.algorithm,
      session.status,
      session.learningRate,
      session.epochs,
      session.batchSize,
      session.trainTestSplit,
      session.totalSamples,
      session.accuracy,
      session.precision,
      session.recall,
      session.f1Score,
      session.auc,
      session.trainingTime,
      session.falsePositiveRate,
      session.createdAt,
      session.completedAt,
    ]
  );
}
console.log(`   ✅  Inserted ${sessions.length} training sessions`);

// ── Seeding Experiments & Runs matching the sessions ─────────────────────────
console.log("🌱  Seeding experiments and experiment runs...");
await connection.execute(
  `INSERT IGNORE INTO experiments 
    (experimentId, title, description, createdAt, updatedAt)
   VALUES (?, ?, ?, ?, ?)`,
  [
    "swat-baseline",
    "SWaT Baseline Experiments",
    "Baseline ML experiments trained on the secure water treatment (SWaT) dataset.",
    now,
    now,
  ]
);

const [[experimentRow]] = await connection.execute(
  `SELECT id FROM experiments WHERE experimentId = ? LIMIT 1`,
  ["swat-baseline"]
);
const experimentDbId = experimentRow?.id;

const [sessionRows] = await connection.execute(
  `SELECT id, sessionName FROM automl_sessions`
);
const sessionNameToId = new Map(sessionRows.map(r => [r.sessionName, r.id]));

for (const session of sessions) {
  const sessionId = sessionNameToId.get(session.sessionName);
  if (!sessionId) continue;

  const [[existingRun]] = await connection.execute(
    `SELECT id FROM experiment_runs WHERE experimentDbId = ? AND automlSessionId = ? LIMIT 1`,
    [experimentDbId, sessionId]
  );

  if (!existingRun) {
    await connection.execute(
      `INSERT INTO experiment_runs
        (experimentDbId, sourceType, automlSessionId, runId, runName, moduleType, algorithm,
         totalSamples, accuracy, \`precision\`, recall, f1Score, rocAuc, falsePositiveRate,
         metricsJson, configJson, artifactsJson, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        experimentDbId,
        "automl_session",
        sessionId,
        `RUN-${session.sessionName}`,
        session.notes || "Seeded training run",
        session.moduleType,
        session.algorithm,
        session.totalSamples || 0,
        session.accuracy || null,
        session.precision || null,
        session.recall || null,
        session.f1Score || null,
        session.auc || null,
        session.falsePositiveRate || null,
        JSON.stringify({
          accuracy: session.accuracy,
          precision: session.precision,
          recall: session.recall,
          f1Score: session.f1Score,
          rocAuc: session.auc,
          falsePositiveRate: session.falsePositiveRate,
        }),
        JSON.stringify({
          learningRate: session.learningRate,
          epochs: session.epochs,
          batchSize: session.batchSize,
          trainTestSplit: session.trainTestSplit,
        }),
        JSON.stringify({ modelPath: "models/checkpoint.bin" }),
        session.createdAt || now,
      ]
    );
  }
}
console.log(
  `   ✅  Seeded experiments and runs matching the training sessions`
);

// ── 2. VoltRuptor Attack Events ───────────────────────────────────────────────
console.log("🌱  Seeding VoltRuptor attack events...");

const attackTypes = [
  "Replay Attack",
  "Command Injection",
  "Man-in-the-Middle",
  "Denial of Service",
  "False Data Injection",
  "Covert Channel",
  "Protocol Fuzzing",
  "Firmware Tampering",
];
const riskLevels = ["Critical", "High", "Medium", "Low"];
const protocols = ["Modbus", "DNP3", "PROFINET", "EtherNet/IP"];
const targetIps = ["192.168.1.10", "192.168.1.20", "192.168.1.30", "10.0.0.5"];

const events = [
  {
    attackType: "Setpoint Tampering",
    riskLevel: "Critical",
    protocol: "Modbus",
    targetIp: "192.168.1.10",
    confidence: 0.97,
    hoursBack: 168,
  },
  {
    attackType: "Command Injection",
    riskLevel: "Critical",
    protocol: "DNP3",
    targetIp: "192.168.1.20",
    confidence: 0.94,
    hoursBack: 144,
  },
  {
    attackType: "Replay Attack",
    riskLevel: "High",
    protocol: "Modbus",
    targetIp: "192.168.1.10",
    confidence: 0.88,
    hoursBack: 120,
  },
  {
    attackType: "Response Spoofing",
    riskLevel: "High",
    protocol: "PROFINET",
    targetIp: "192.168.1.30",
    confidence: 0.91,
    hoursBack: 96,
  },
  {
    attackType: "Emergency Stop Abuse",
    riskLevel: "Critical",
    protocol: "DNP3",
    targetIp: "10.0.0.5",
    confidence: 0.99,
    hoursBack: 72,
  },
  {
    attackType: "Register Overflow",
    riskLevel: "Medium",
    protocol: "Modbus",
    targetIp: "192.168.1.10",
    confidence: 0.76,
    hoursBack: 60,
  },
  {
    attackType: "Timing Attack",
    riskLevel: "High",
    protocol: "EtherNet/IP",
    targetIp: "192.168.1.30",
    confidence: 0.85,
    hoursBack: 48,
  },
  {
    attackType: "Voltage Manipulation",
    riskLevel: "Critical",
    protocol: "Modbus",
    targetIp: "192.168.1.20",
    confidence: 0.96,
    hoursBack: 36,
  },
  {
    attackType: "Setpoint Tampering",
    riskLevel: "High",
    protocol: "DNP3",
    targetIp: "10.0.0.5",
    confidence: 0.89,
    hoursBack: 30,
  },
  {
    attackType: "Replay Attack",
    riskLevel: "Medium",
    protocol: "PROFINET",
    targetIp: "192.168.1.30",
    confidence: 0.72,
    hoursBack: 24,
  },
  {
    attackType: "Command Injection",
    riskLevel: "Critical",
    protocol: "Modbus",
    targetIp: "192.168.1.10",
    confidence: 0.95,
    hoursBack: 18,
  },
  {
    attackType: "Register Overflow",
    riskLevel: "Low",
    protocol: "DNP3",
    targetIp: "192.168.1.20",
    confidence: 0.61,
    hoursBack: 12,
  },
  {
    attackType: "Response Spoofing",
    riskLevel: "High",
    protocol: "Modbus",
    targetIp: "10.0.0.5",
    confidence: 0.87,
    hoursBack: 8,
  },
  {
    attackType: "Emergency Stop Abuse",
    riskLevel: "Medium",
    protocol: "EtherNet/IP",
    targetIp: "192.168.1.30",
    confidence: 0.78,
    hoursBack: 4,
  },
  {
    attackType: "Voltage Manipulation",
    riskLevel: "Critical",
    protocol: "Modbus",
    targetIp: "192.168.1.10",
    confidence: 0.98,
    hoursBack: 1,
  },
];

for (const ev of events) {
  const sessionId = `seed-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ts = hoursAgo(ev.hoursBack);
  await connection.execute(
    `INSERT INTO voltruptor_events
      (sessionId, timestamp, targetIp, targetProtocol, commandType, functionCode,
       attackType, riskLevel, confidence, blocked, alertGenerated, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sessionId,
      ts,
      ev.targetIp,
      ev.protocol,
      "Write Register",
      6,
      ev.attackType,
      ev.riskLevel,
      ev.confidence,
      ev.riskLevel === "Critical" ? 1 : 0,
      1,
      ts,
    ]
  );
}
console.log(`   ✅  Inserted ${events.length} VoltRuptor events`);

// ── 3. Asset Inventory ─────────────────────────────────────────────────────────
console.log("🌱  Seeding Asset Inventory...");

const assets = [
  {
    name: "Main Boiler PLC",
    type: "PLC",
    manufacturer: "Siemens",
    model: "S7-1500",
    firmwareVersion: "V2.8.1",
    ipAddress: "192.168.1.10",
    macAddress: "00:1B:1B:CC:DD:EE",
    port: 502,
    protocol: "Modbus TCP",
    location: "Plant Floor 1 - Boiler Room",
    status: "Online",
    criticality: "Critical",
  },
  {
    name: "Cooling Tower HMI",
    type: "HMI",
    manufacturer: "Schneider Electric",
    model: "Magelis GTO",
    firmwareVersion: "6.2",
    ipAddress: "192.168.1.20",
    macAddress: "00:80:F4:11:22:33",
    port: 44818,
    protocol: "EtherNet/IP",
    location: "Plant Floor 1 - Control Room",
    status: "Online",
    criticality: "High",
  },
  {
    name: "Core ICS Switch",
    type: "Switch",
    manufacturer: "Cisco",
    model: "IE-3000",
    firmwareVersion: "15.2(4)EA5",
    ipAddress: "192.168.1.1",
    macAddress: "00:1A:A1:BB:CC:DD",
    port: null,
    protocol: null,
    location: "Server Room Rack 1",
    status: "Online",
    criticality: "Critical",
  },
];

for (const asset of assets) {
  await connection.execute(
    `INSERT INTO assets 
      (name, type, manufacturer, model, firmwareVersion, ipAddress, macAddress, port, protocol, location, status, criticality, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      asset.name,
      asset.type,
      asset.manufacturer,
      asset.model,
      asset.firmwareVersion,
      asset.ipAddress,
      asset.macAddress,
      asset.port,
      asset.protocol,
      asset.location,
      asset.status,
      asset.criticality,
      now,
      now,
    ]
  );
}
console.log(`   ✅  Inserted ${assets.length} Assets`);

console.log("🌱  Seeding Incidents + Incident Timeline + Traffic Logs...");

const [[boilerPlc]] = await connection.execute(
  `SELECT id FROM assets WHERE ipAddress = ? ORDER BY id DESC LIMIT 1`,
  ["192.168.1.10"]
);

const [[hmi]] = await connection.execute(
  `SELECT id FROM assets WHERE ipAddress = ? ORDER BY id DESC LIMIT 1`,
  ["192.168.1.20"]
);

const incidentRows = [
  {
    title: "Unauthorized Modbus Write Attempt",
    description:
      "Detected write-multiple-registers behavior against Main Boiler PLC outside authorized maintenance window.",
    type: "Unauthorized Access",
    severity: "High",
    status: "Investigating",
    sourceIp: "10.0.0.55",
    targetIp: "192.168.1.10",
    targetAssetId: boilerPlc?.id ?? null,
    detectionMethod: "AutoML",
    affectedProtocol: "Modbus TCP",
    packetCount: 412,
    confidence: 0.93,
    detectedAt: hoursAgo(2),
  },
  {
    title: "HMI Latency Spike & Replay Signature",
    description:
      "Abnormal response timing and repeated command patterns consistent with replay activity targeting the Cooling Tower HMI.",
    type: "MITM Attack",
    severity: "Medium",
    status: "Open",
    sourceIp: "10.0.0.77",
    targetIp: "192.168.1.20",
    targetAssetId: hmi?.id ?? null,
    detectionMethod: "Rule-based",
    affectedProtocol: "EtherNet/IP",
    packetCount: 188,
    confidence: 0.78,
    detectedAt: hoursAgo(6),
  },
];

const insertedIncidentIds = [];
for (const inc of incidentRows) {
  const [result] = await connection.execute(
    `INSERT INTO incidents
      (title, description, type, severity, status, sourceIp, targetIp, targetAssetId, detectionMethod, confidence, affectedProtocol, packetCount, detectedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      inc.title,
      inc.description,
      inc.type,
      inc.severity,
      inc.status,
      inc.sourceIp,
      inc.targetIp,
      inc.targetAssetId,
      inc.detectionMethod,
      inc.confidence,
      inc.affectedProtocol,
      inc.packetCount,
      inc.detectedAt,
      now,
      now,
    ]
  );
  insertedIncidentIds.push(result.insertId);
}

for (const incidentId of insertedIncidentIds) {
  const base = hoursAgo(2);
  const logs = [
    {
      ts: new Date(base.getTime() - 15 * 60 * 1000),
      type: "info",
      msg: "Incident created by detector pipeline",
    },
    {
      ts: new Date(base.getTime() - 10 * 60 * 1000),
      type: "warning",
      msg: "Elevated anomaly score detected in traffic stream",
    },
    {
      ts: new Date(base.getTime() - 5 * 60 * 1000),
      type: "info",
      msg: "Evidence artifacts attached (pcap hash, traffic slices)",
    },
    {
      ts: new Date(base.getTime()),
      type: "success",
      msg: "Initial triage complete; awaiting analyst review",
    },
  ];

  for (const l of logs) {
    await connection.execute(
      `INSERT INTO incident_logs (incidentId, timestamp, logType, message, createdAt)
       VALUES (?, ?, ?, ?, ?)`,
      [incidentId, l.ts, l.type, l.msg, now]
    );
  }

  const traffic = [
    {
      ts: new Date(base.getTime() - 14 * 60 * 1000),
      src: "10.0.0.55",
      dst: "192.168.1.10",
      sport: 51324,
      dport: 502,
      proto: "Modbus TCP",
      fn: "16",
      reg: 40001,
      size: 246,
      anomaly: 1,
      score: 0.91,
    },
    {
      ts: new Date(base.getTime() - 9 * 60 * 1000),
      src: "10.0.0.55",
      dst: "192.168.1.10",
      sport: 51324,
      dport: 502,
      proto: "Modbus TCP",
      fn: "6",
      reg: 40010,
      size: 180,
      anomaly: 1,
      score: 0.83,
    },
  ];

  for (const t of traffic) {
    await connection.execute(
      `INSERT INTO traffic_logs
        (timestamp, sourceIp, destinationIp, sourcePort, destinationPort, protocol, functionCode, registerAddress, packetSize, isAnomaly, anomalyScore, relatedIncidentId, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.ts,
        t.src,
        t.dst,
        t.sport,
        t.dport,
        t.proto,
        t.fn,
        t.reg,
        t.size,
        t.anomaly,
        t.score,
        incidentId,
        now,
      ]
    );
  }
}

console.log(
  `   ✅  Inserted ${insertedIncidentIds.length} Incidents (+ timeline + traffic logs)`
);

await connection.end();
console.log(
  "\n🎉  Seed complete! Run the app and all charts will show data immediately."
);
