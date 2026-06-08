import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { config } from "dotenv";

config();

const DATABASE_URL = process.env.DATABASE_URL;
const connection = await mysql.createConnection(DATABASE_URL);

async function seed() {
  console.log("Seeding ingested_datasets...");
  const now = new Date();
  
  await connection.execute(
    `INSERT IGNORE INTO ingested_datasets 
      (id, filename, fileType, fileSizeBytes, status, totalRows, normalRows, attackRows, protocols, syncedToAutoml, uploadedAt, parsedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      "BATADAL_dataset03.csv",
      "csv",
      5000000,
      "ready",
      43201,
      39201,
      4000,
      "DNP3",
      1,
      now,
      now
    ]
  );

  await connection.execute(
    `INSERT IGNORE INTO ingested_datasets 
      (id, filename, fileType, fileSizeBytes, status, totalRows, normalRows, attackRows, protocols, syncedToAutoml, uploadedAt, parsedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      2,
      "SWaT.A12_OTDataset_19-Feb-2026.csv",
      "csv",
      14000000,
      "ready",
      946722,
      900000,
      46722,
      "Modbus TCP",
      1,
      now,
      now
    ]
  );
  
  console.log("Seeding ingested_records...");
  await connection.execute(
    `INSERT IGNORE INTO ingested_records
      (datasetId, timestamp, srcIp, dstIp, srcPort, dstPort, protocol, frameLength, payloadEntropy, packetRate, byteRate, modbusFunc, modbusRegister, anomalyScore, isAttack, attackType)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      2, now, "192.168.1.10", "192.168.1.1", 502, 50000, "Modbus TCP", 246, 0.91, 100, 5000, 1, 40001, 0.95, 1, "Setpoint Tampering"
    ]
  );
  
  console.log("Done!");
}

seed().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
