import * as db from "./db";
import { generateHAISamples, HAISample } from "./haiService";
import { logger } from "./logger";
import { sql } from "drizzle-orm";
import fs from "fs";
import path from "path";
import readline from "readline";
let demoInterval: NodeJS.Timeout | null = null;
let demoSamples: HAISample[] = [];
let currentIndex = 0;
let isDemoModeActive = false;
let demoCreatedIncidentIds: number[] = [];

export function isDemoActive() {
  return isDemoModeActive;
}

export async function startDemoMode(userId: number) {
  if (isDemoModeActive)
    return { success: true, message: "Demo already active" };

  isDemoModeActive = true;
  currentIndex = 0;
  demoCreatedIncidentIds = [];

  // 1. Load actual samples from SWaT CSV dataset
  const filePath = path.join(process.cwd(), "datasets", "Swat", "SWaT.A10_OTDataset_19-Feb-2026_0930_1735.csv");
  
  if (fs.existsSync(filePath)) {
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
    let header: string[] | null = null;
    let lit101Idx = -1, fit101Idx = -1;
    let tempSamples: any[] = [];
    
    for await (const line of rl) {
      if (!header) {
        header = line.split(",");
        lit101Idx = header.indexOf("LIT101.Pv");
        fit101Idx = header.indexOf("FIT101.Pv");
        continue;
      }
      const parts = line.split(",");
      if (parts.length === header.length) {
        tempSamples.push({
          label: 0,
          lit101: parseFloat(parts[lit101Idx] || "500"),
          fit101: parseFloat(parts[fit101Idx] || "0")
        });
      }
      if (tempSamples.length >= 1000) break;
    }
    
    // Add anomalies in the 1000 samples explicitly
    const attackWindows = [
      { start: 5, end: 15, attackName: "LIT101 Level Spoofing" },
      { start: 40, end: 55, attackName: "FIT101 Flow Manipulation" },
      { start: 85, end: 100, attackName: "Pump Override" },
    ];
    for (const w of attackWindows) {
      for (let i = w.start; i < w.end && i < tempSamples.length; i++) {
        tempSamples[i].label = 1;
        tempSamples[i].attackType = w.attackName;
        tempSamples[i].lit101 += 300; // artificial manipulation
      }
    }
    
    demoSamples = tempSamples.map(s => ({
      timestamp: new Date().toISOString(),
      features: { P1_B2004: s.lit101, P1_B2016: s.fit101 },
      label: s.label as 0 | 1,
      attackType: s.attackType
    }));
  } else {
    // Fallback if the CSV is not found
    const attackWindows = [
      { start: 5, end: 15, target: "P1_B2004", attackName: "Boiler Pressure Spoofing" },
      { start: 40, end: 55, target: "P1_B2016", attackName: "Feed Water Flow Manipulation" },
      { start: 85, end: 100, target: "P2_B2003", attackName: "Turbine Speed Overspeed" },
    ];
    demoSamples = generateHAISamples(1000, 0.15, true, attackWindows);
  }

  // Seed assets in MySQL so the inventory is populated
  const drizzleDb = await db.getDb();
  if (drizzleDb) {
    try {
      // Clear existing demo assets/incidents just in case
      await clearDemoDb();

      await db.createAsset({
        name: "Main SWaT PLC",
        type: "PLC",
        manufacturer: "Siemens",
        model: "S7-1500",
        ipAddress: "192.168.1.10",
        status: "Online",
        criticality: "Critical",
        createdBy: userId,
      });
      await db.createAsset({
        name: "Boiler HMI",
        type: "HMI",
        ipAddress: "192.168.1.15",
        status: "Online",
        criticality: "High",
        createdBy: userId,
      });
    } catch (e) {
      logger.error("Error seeding assets for demo:", e);
    }
  }

  // 2. Start replay loop at 1Hz
  demoInterval = setInterval(async () => {
    if (currentIndex >= demoSamples.length) {
      currentIndex = 0; // wrap around
    }

    const sample = demoSamples[currentIndex];
    currentIndex++;

    try {
      // Replay eBPF traffic
      const isAnomaly = sample.label === 1;
      const anomalyScore = isAnomaly
        ? 0.85 + Math.random() * 0.14
        : 0.01 + Math.random() * 0.05;

      await db.createTrafficLog({
        timestamp: new Date(),
        sourceIp: isAnomaly ? "192.168.1.99" : "192.168.1.100",
        destinationIp: "192.168.1.10",
        sourcePort: 49152 + Math.floor(Math.random() * 1000),
        destinationPort: 502,
        protocol: "Modbus TCP",
        functionCode: isAnomaly
          ? "Write Single Register (06)"
          : "Read Holding Registers (03)",
        registerAddress: isAnomaly ? 40001 : 30002,
        packetSize: sample.features["P1_B2004"] ? Math.floor(sample.features["P1_B2004"]) : (isAnomaly ? 1500 : 256),
        isAnomaly,
        anomalyScore: parseFloat(anomalyScore.toFixed(3)),
      });

      // 3. Generate 2-3 Hermes incidents on specific attack start points
      if (
        isAnomaly &&
        (currentIndex === 6 || currentIndex === 41 || currentIndex === 86)
      ) {
        const attackName = sample.attackType || "Cyber-Physical Anomaly";
        const incidentResult = await db.createIncident({
          title: `Hermes Autonomous Block: ${attackName} on SWaT`,
          description: `Hermes LLM Correlation Engine detected an active cyber-physical attack sequence.\n\n**Trigger:** Heuristic match on SWaT Digital Twin process variables.\n**Reasoning:** Anomaly Score exceeded 0.80. Modbus register modifications coincide with safety limit breach.\n**Mitigation:** Isolated port 502 for threat source 192.168.1.99. Escalated to SOC operator.`,
          type: "Anomaly",
          severity: "Critical",
          sourceIp: "192.168.1.99",
          targetIp: "192.168.1.10",
          detectionMethod: "Hermes Process-Aware ML",
          confidence: 94.2,
          affectedProtocol: "Modbus TCP",
          detectedAt: new Date(),
          createdBy: userId,
        });

        const incidentId =
          Number((incidentResult as any)?.[0]?.insertId ?? 0) || null;
        if (incidentId) {
          demoCreatedIncidentIds.push(incidentId);
          await db.createIncidentLog({
            incidentId,
            timestamp: new Date(),
            logType: "warning",
            message: `Anomaly detected by Astraea DPI. Process telemetry alert engaged.`,
            userId,
          });
          await db.createIncidentLog({
            incidentId,
            timestamp: new Date(Date.now() + 500),
            logType: "success",
            message: `Hermes Agent Action: Automatically blocked source IP 192.168.1.99. Fail-safe state verified.`,
            userId,
          });
        }
      }
    } catch (err) {
      logger.error("Error replaying demo sample:", err);
    }
  }, 1000);

  logger.info("[Demo Mode] Started replay of 1000 HAI 21.03 samples at 1Hz");
  return { success: true, message: "Demo Mode started" };
}

async function clearDemoDb() {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;
  try {
    // Clear all generated traffic logs during demo
    await drizzleDb.execute(
      sql`DELETE FROM traffic_logs WHERE sourceIp IN ('192.168.1.99', '192.168.1.100')`
    );

    // Clear the incidents created by the demo mode
    if (demoCreatedIncidentIds.length > 0) {
      const ids = demoCreatedIncidentIds.join(",");
      await drizzleDb.execute(
        sql`DELETE FROM incident_logs WHERE incidentId IN (${sql.raw(ids)})`
      );
      await drizzleDb.execute(
        sql`DELETE FROM incidents WHERE id IN (${sql.raw(ids)})`
      );
      demoCreatedIncidentIds = [];
    }

    // Clear assets created by the demo
    await drizzleDb.execute(
      sql`DELETE FROM assets WHERE ipAddress IN ('192.168.1.10', '192.168.1.15')`
    );
  } catch (e) {
    logger.error("Error clearing demo database:", e);
  }
}

export async function stopDemoMode() {
  if (!isDemoModeActive)
    return { success: true, message: "Demo already inactive" };

  isDemoModeActive = false;
  if (demoInterval) {
    clearInterval(demoInterval);
    demoInterval = null;
  }

  await clearDemoDb();

  logger.info("[Demo Mode] Stopped and MySQL tables cleaned.");
  return { success: true, message: "Demo Mode stopped and tables cleaned." };
}
