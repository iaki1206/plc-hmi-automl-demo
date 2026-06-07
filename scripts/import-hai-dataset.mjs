/**
 * HAI 21.03 Dataset Import Script
 * Reads the real HAI 21.03 CSV files and loads them into the database.
 *
 * Usage:
 *   node scripts/import-hai-dataset.mjs
 *
 * Expects HAI 21.03 CSV files at:
 *   /home/ubuntu/hai-dataset/hai-21.03/train1.csv  (normal traffic)
 *   /home/ubuntu/hai-dataset/hai-21.03/test1.csv   (contains attacks)
 *   /home/ubuntu/hai-dataset/hai-21.03/test2.csv   (contains attacks)
 *   /home/ubuntu/hai-dataset/hai-21.03/test3.csv   (contains attacks)
 *   /home/ubuntu/hai-dataset/hai-21.03/test4.csv   (contains attacks)
 *   /home/ubuntu/hai-dataset/hai-21.03/test5.csv   (contains attacks)
 */

import fs from "fs";
import path from "path";
import readline from "readline";
import { createGunzip } from "zlib";
import { createConnection } from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const DB_URL = process.env.DATABASE_URL;
if (!DB_URL) {
  console.error("ERROR: DATABASE_URL environment variable not set.");
  process.exit(1);
}

// Parse MySQL/TiDB connection string: mysql://user:pass@host:port/dbname?ssl=...
function parseDbUrl(url) {
  // Remove query string before parsing
  const urlWithoutQuery = url.split("?")[0];
  const match = urlWithoutQuery.match(
    /mysql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/
  );
  if (!match)
    throw new Error("Invalid DATABASE_URL format: " + urlWithoutQuery);
  return {
    user: decodeURIComponent(match[1]),
    password: decodeURIComponent(match[2]),
    host: match[3],
    port: parseInt(match[4]),
    database: match[5],
  };
}

const HAI_DIR =
  process.env.HAI_DIR ||
  path.resolve(process.cwd(), "data", "hai", "hai-21.03");

// Files to import: [filename, fileType, sampleEvery]
// We sample every N rows to keep DB size manageable (1-per-minute = every 1 row since data is 1Hz)
// For training files (216k-478k rows), sample every 60 rows (1 per minute)
// For test files (39k-118k rows), sample every 10 rows to preserve attack windows
const FILES = [
  { file: "train1.csv", type: "train", sampleEvery: 60 },
  { file: "train2.csv", type: "train", sampleEvery: 60 },
  { file: "test1.csv", type: "test", sampleEvery: 10 },
  { file: "test2.csv", type: "test", sampleEvery: 10 },
  { file: "test3.csv", type: "test", sampleEvery: 10 },
  { file: "test4.csv", type: "test", sampleEvery: 10 },
  { file: "test5.csv", type: "test", sampleEvery: 10 },
];

// HAI 21.03 column indices (0-based)
// time=0, P1_PIT01=28, P1_TIT01=37, P1_FT01=15, P2_CO_rpm=42, P2_VT01=52,
// P3_LIT01=65, P3_FIT01=61, P4_HT_LD=70, P4_ST_LD=75, attack=80, attack_P1=81, attack_P2=82, attack_P3=83
const COL = {
  time: 0,
  P1_PIT01: 28, // Boiler pressure
  P1_TIT01: 37, // Boiler temperature
  P1_FT01: 15, // Boiler flow rate
  P2_CO_rpm: 42, // Turbine RPM
  P2_VT01: 52, // Turbine vibration
  P3_LIT01: 65, // Water level
  P3_FIT01: 61, // Water flow
  P4_HT_LD: 70, // HIL load
  P4_ST_LD: 75, // Steam turbine load
  attack: 80,
  attack_P1: 81,
  attack_P2: 82,
  attack_P3: 83,
};

function resolveHaiFilePath(baseDir, fileName) {
  const csvPath = path.join(baseDir, fileName);
  if (fs.existsSync(csvPath)) return csvPath;

  const gzPath = `${csvPath}.gz`;
  if (fs.existsSync(gzPath)) return gzPath;

  return null;
}

async function parseCsvFile(filePath, sampleEvery) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let lineNum = 0;

    const fileStream = fs.createReadStream(filePath);
    const input = filePath.endsWith(".gz")
      ? fileStream.pipe(createGunzip())
      : fileStream;

    const rl = readline.createInterface({
      input,
      crlfDelay: Infinity,
    });

    rl.on("line", line => {
      lineNum++;
      if (lineNum === 1) return; // skip header
      if ((lineNum - 1) % sampleEvery !== 0) return; // sample

      const cols = line.split(",");
      if (cols.length < 84) return;

      const ts = cols[COL.time]?.trim();
      if (!ts) return;

      rows.push({
        timestamp: new Date(ts),
        p1Pressure: parseFloat(cols[COL.P1_PIT01]) || null,
        p1Temperature: parseFloat(cols[COL.P1_TIT01]) || null,
        p1FlowRate: parseFloat(cols[COL.P1_FT01]) || null,
        p2Rpm: parseFloat(cols[COL.P2_CO_rpm]) || null,
        p2Vibration: parseFloat(cols[COL.P2_VT01]) || null,
        p3Level: parseFloat(cols[COL.P3_LIT01]) || null,
        p3Flow: parseFloat(cols[COL.P3_FIT01]) || null,
        p4HilLoad: parseFloat(cols[COL.P4_HT_LD]) || null,
        p4StLoad: parseFloat(cols[COL.P4_ST_LD]) || null,
        isAttack: cols[COL.attack]?.trim() === "1",
        attackP1: cols[COL.attack_P1]?.trim() === "1",
        attackP2: cols[COL.attack_P2]?.trim() === "1",
        attackP3: cols[COL.attack_P3]?.trim() === "1",
      });
    });

    rl.on("close", () => resolve(rows));
    rl.on("error", reject);
  });
}

function detectAttackWindows(rows) {
  const windows = [];
  let inAttack = false;
  let start = null;
  let attackP1 = false,
    attackP2 = false,
    attackP3 = false;
  let attackIdx = 0;

  for (const row of rows) {
    if (row.isAttack && !inAttack) {
      inAttack = true;
      start = row;
      attackP1 = row.attackP1;
      attackP2 = row.attackP2;
      attackP3 = row.attackP3;
    } else if (!row.isAttack && inAttack) {
      inAttack = false;
      attackIdx++;
      const processes =
        [attackP1 && "P1", attackP2 && "P2", attackP3 && "P3"]
          .filter(Boolean)
          .join("+") || "Unknown";
      const durationSec = Math.round((row.timestamp - start.timestamp) / 1000);
      windows.push({
        attackIndex: attackIdx,
        startTime: start.timestamp,
        endTime: row.timestamp,
        durationSeconds: durationSec,
        affectedProcess: processes,
        attackP1,
        attackP2,
        attackP3,
        severity:
          durationSec > 600
            ? "Critical"
            : durationSec > 120
              ? "High"
              : "Medium",
      });
    }
  }
  return windows;
}

async function insertBatch(conn, datasetId, rows) {
  if (rows.length === 0) return;
  const values = rows.map(r => [
    datasetId,
    r.timestamp,
    r.p1Pressure,
    r.p1Temperature,
    r.p1FlowRate,
    r.p2Rpm,
    r.p2Vibration,
    r.p3Level,
    r.p3Flow,
    r.p4HilLoad,
    r.p4StLoad,
    r.isAttack ? 1 : 0,
    r.attackP1 ? 1 : 0,
    r.attackP2 ? 1 : 0,
    r.attackP3 ? 1 : 0,
  ]);

  await conn.query(
    `INSERT INTO hai_sensor_readings
      (datasetId, timestamp, p1Pressure, p1Temperature, p1FlowRate, p2Rpm, p2Vibration,
       p3Level, p3Flow, p4HilLoad, p4StLoad, isAttack, attackP1, attackP2, attackP3, createdAt)
     VALUES ?`,
    [values.map(v => [...v, new Date()])]
  );
}

async function main() {
  console.log("=== HAI 21.03 Dataset Import ===\n");

  const dbConfig = parseDbUrl(DB_URL);
  const conn = await createConnection({
    ...dbConfig,
    ssl: { rejectUnauthorized: false },
    multipleStatements: false,
  });

  console.log(`Connected to database: ${dbConfig.database}@${dbConfig.host}\n`);

  // Clear existing HAI data
  console.log("Clearing existing HAI data...");
  await conn.query("DELETE FROM hai_sensor_readings");
  await conn.query("DELETE FROM hai_attack_events");
  await conn.query("DELETE FROM hai_datasets");
  console.log("Cleared.\n");

  for (const { file, type, sampleEvery } of FILES) {
    const filePath = resolveHaiFilePath(HAI_DIR, file);
    if (!filePath) {
      console.log(`SKIP: ${file}(.gz) not found in ${HAI_DIR}`);
      continue;
    }

    console.log(
      `Processing ${file} (${type}, sample every ${sampleEvery} rows)...`
    );
    const rows = await parseCsvFile(filePath, sampleEvery);

    if (rows.length === 0) {
      console.log(`  No rows parsed from ${file}, skipping.`);
      continue;
    }

    const normalRows = rows.filter(r => !r.isAttack).length;
    const attackRows = rows.filter(r => r.isAttack).length;
    const startTime = rows[0].timestamp;
    const endTime = rows[rows.length - 1].timestamp;

    console.log(
      `  Parsed ${rows.length} rows: ${normalRows} normal, ${attackRows} attack`
    );
    console.log(
      `  Time range: ${startTime.toISOString()} → ${endTime.toISOString()}`
    );

    // Detect attack windows
    const windows = detectAttackWindows(rows);
    console.log(`  Detected ${windows.length} attack window(s)`);

    // Insert dataset metadata
    const [dsResult] = await conn.query(
      `INSERT INTO hai_datasets
        (filename, fileType, version, totalRows, normalRows, attackRows, attackCount,
         startTime, endTime, sensorCount, processes, uploadedAt)
       VALUES (?, ?, '21.03', ?, ?, ?, ?, ?, ?, 79, 'P1,P2,P3,P4', NOW())`,
      [
        file,
        type,
        rows.length,
        normalRows,
        attackRows,
        windows.length,
        startTime,
        endTime,
      ]
    );
    const datasetId = dsResult.insertId;
    console.log(`  Inserted dataset record (id=${datasetId})`);

    // Insert attack windows
    for (const w of windows) {
      await conn.query(
        `INSERT INTO hai_attack_events
          (datasetId, attackIndex, startTime, endTime, durationSeconds,
           affectedProcess, attackP1, attackP2, attackP3, severity, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          datasetId,
          w.attackIndex,
          w.startTime,
          w.endTime,
          w.durationSeconds,
          w.affectedProcess,
          w.attackP1 ? 1 : 0,
          w.attackP2 ? 1 : 0,
          w.attackP3 ? 1 : 0,
          w.severity,
        ]
      );
    }

    // Insert sensor readings in batches of 500
    const BATCH = 500;
    let inserted = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      await insertBatch(conn, datasetId, rows.slice(i, i + BATCH));
      inserted += Math.min(BATCH, rows.length - i);
      if (inserted % 5000 === 0 || inserted === rows.length) {
        process.stdout.write(
          `\r  Inserted ${inserted}/${rows.length} sensor readings...`
        );
      }
    }
    console.log(`\n  Done: ${file}\n`);
  }

  // Final summary
  const [datasetCount] = await conn.query(
    "SELECT COUNT(*) as c FROM hai_datasets"
  );
  const [readingCount] = await conn.query(
    "SELECT COUNT(*) as c FROM hai_sensor_readings"
  );
  const [attackCount] = await conn.query(
    "SELECT COUNT(*) as c FROM hai_attack_events"
  );
  const [attackReadings] = await conn.query(
    "SELECT COUNT(*) as c FROM hai_sensor_readings WHERE isAttack=1"
  );

  console.log("=== Import Complete ===");
  console.log(`  Datasets:        ${datasetCount[0].c}`);
  console.log(`  Sensor readings: ${readingCount[0].c}`);
  console.log(`  Attack events:   ${attackCount[0].c}`);
  console.log(`  Attack readings: ${attackReadings[0].c}`);

  await conn.end();
  console.log("\nDatabase connection closed. Import successful.");
}

main().catch(err => {
  console.error("Import failed:", err);
  process.exit(1);
});
