/**
 * HAI 21.03 Dataset Seeder
 * Parses test1.csv and inserts:
 *   - 1 hai_datasets record (metadata)
 *   - 5 hai_attack_events records (real attack windows)
 *   - ~720 hai_sensor_readings records (1-per-minute sample of 43201 rows)
 */

import mysql from "mysql2/promise";
import { createReadStream } from "fs";
import { createInterface } from "readline";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL environment variable is not set");
  process.exit(1);
}

// Parse DATABASE_URL: mysql://user:pass@host:port/dbname
const url = new URL(DATABASE_URL);
const conn = await mysql.createConnection({
  host: url.hostname,
  port: parseInt(url.port) || 3306,
  user: url.username,
  password: url.password,
  database: url.pathname.slice(1),
  ssl: { rejectUnauthorized: false },
});

console.log("✅ Connected to database");

// ─── Clean existing HAI data ──────────────────────────────────────────────────
await conn.execute("DELETE FROM hai_sensor_readings");
await conn.execute("DELETE FROM hai_attack_events");
await conn.execute("DELETE FROM hai_datasets");
console.log("🗑️  Cleared existing HAI data");

// ─── Parse CSV ────────────────────────────────────────────────────────────────
const csvPath = path.resolve(__dirname, "../../../upload/test1.csv");
// Try local upload path first, then relative
const fs = await import("fs");
const possiblePaths = [
  "/home/ubuntu/upload/test1.csv",
  path.resolve(__dirname, "../../upload/test1.csv"),
  path.resolve(__dirname, "../upload/test1.csv"),
];

let actualPath = null;
for (const p of possiblePaths) {
  if (fs.existsSync(p)) {
    actualPath = p;
    break;
  }
}

if (!actualPath) {
  console.error("❌ test1.csv not found. Looked in:", possiblePaths);
  process.exit(1);
}
console.log(`📂 Reading CSV from: ${actualPath}`);

const rows = [];
const rl = createInterface({
  input: createReadStream(actualPath),
  crlfDelay: Infinity,
});
let headers = null;
let lineCount = 0;

for await (const line of rl) {
  if (!headers) {
    headers = line.split(",");
    continue;
  }
  const values = line.split(",");
  const row = {};
  headers.forEach((h, i) => {
    row[h] = values[i];
  });
  rows.push(row);
  lineCount++;
}

console.log(`📊 Parsed ${lineCount} rows, ${headers.length} columns`);

// ─── Compute metadata ─────────────────────────────────────────────────────────
const totalRows = rows.length;
const attackRows = rows.filter(r => r.attack === "1").length;
const normalRows = totalRows - attackRows;
const startTime = rows[0].time;
const endTime = rows[rows.length - 1].time;

// ─── Insert dataset metadata ──────────────────────────────────────────────────
const [datasetResult] = await conn.execute(
  `INSERT INTO hai_datasets 
   (filename, fileType, version, totalRows, normalRows, attackRows, attackCount, startTime, endTime, sensorCount, processes)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    "test1.csv",
    "test",
    "21.03",
    totalRows,
    normalRows,
    attackRows,
    5,
    startTime,
    endTime,
    79,
    "P1,P2,P3,P4",
  ]
);
const datasetId = datasetResult.insertId;
console.log(`✅ Inserted dataset metadata (id=${datasetId})`);

// ─── Find attack windows ──────────────────────────────────────────────────────
const attackWindows = [];
let inAttack = false;
let windowStart = null;
let windowStartTime = null;

for (let i = 0; i < rows.length; i++) {
  const isAttack = rows[i].attack === "1";
  if (isAttack && !inAttack) {
    inAttack = true;
    windowStart = i;
    windowStartTime = rows[i].time;
  } else if (!isAttack && inAttack) {
    inAttack = false;
    const windowRows = rows.slice(windowStart, i);
    attackWindows.push({
      startTime: windowStartTime,
      endTime: rows[i - 1].time,
      durationSeconds: i - windowStart,
      attackP1: windowRows.some(r => r.attack_P1 === "1"),
      attackP2: windowRows.some(r => r.attack_P2 === "1"),
      attackP3: windowRows.some(r => r.attack_P3 === "1"),
    });
  }
}

// ─── Insert attack events ─────────────────────────────────────────────────────
for (let i = 0; i < attackWindows.length; i++) {
  const w = attackWindows[i];
  const procs = [w.attackP1 && "P1", w.attackP2 && "P2", w.attackP3 && "P3"]
    .filter(Boolean)
    .join("+");
  const severity =
    w.durationSeconds > 150
      ? "Critical"
      : w.durationSeconds > 60
        ? "High"
        : "Medium";

  await conn.execute(
    `INSERT INTO hai_attack_events 
     (datasetId, attackIndex, startTime, endTime, durationSeconds, affectedProcess, attackP1, attackP2, attackP3, severity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datasetId,
      i + 1,
      w.startTime,
      w.endTime,
      w.durationSeconds,
      procs,
      w.attackP1,
      w.attackP2,
      w.attackP3,
      severity,
    ]
  );
  console.log(
    `✅ Attack ${i + 1}: ${procs} | ${w.startTime} (${w.durationSeconds}s) [${severity}]`
  );
}

// ─── Sample sensor readings (every 60th row = 1 per minute) ──────────────────
const SAMPLE_EVERY = 60;
let insertedReadings = 0;

for (let i = 0; i < rows.length; i += SAMPLE_EVERY) {
  const r = rows[i];
  await conn.execute(
    `INSERT INTO hai_sensor_readings 
     (datasetId, timestamp, p1Pressure, p1Temperature, p1FlowRate, p2Rpm, p2Vibration, p3Level, p3Flow, p4HilLoad, p4StLoad, isAttack, attackP1, attackP2, attackP3)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datasetId,
      r.time,
      parseFloat(r.P1_PIT01) || null,
      parseFloat(r.P1_TIT01) || null,
      parseFloat(r.P1_FT01) || null,
      parseFloat(r.P2_CO_rpm) || null,
      parseFloat(r.P2_VT01) || null,
      parseFloat(r.P3_LIT01) || null,
      parseFloat(r.P3_FIT01) || null,
      parseFloat(r.P4_HT_LD) || null,
      parseFloat(r.P4_ST_LD) || null,
      r.attack === "1",
      r.attack_P1 === "1",
      r.attack_P2 === "1",
      r.attack_P3 === "1",
    ]
  );
  insertedReadings++;
}

console.log(
  `✅ Inserted ${insertedReadings} sensor readings (1-per-minute sample)`
);

await conn.end();
console.log("\n🎉 HAI dataset seeding complete!");
console.log(`   Dataset ID: ${datasetId}`);
console.log(
  `   Total rows: ${totalRows} | Attack rows: ${attackRows} | Normal rows: ${normalRows}`
);
console.log(`   Attack windows: ${attackWindows.length}`);
console.log(`   Sensor readings: ${insertedReadings}`);
