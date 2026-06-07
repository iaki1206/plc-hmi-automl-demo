import * as db from "./db";
import { InsertIncident, InsertThresholdSetting } from "../drizzle/schema";
import { logger } from "./logger";

/**
 * Alert Service
 * Evaluates incoming traffic records against user-configurable protocol thresholds.
 * Automatically seeds default best-in-class thresholds if none exist.
 */

// Default "out-of-the-box" thresholds for ICS protocols
const DEFAULT_THRESHOLDS: InsertThresholdSetting[] = [
  {
    moduleType: "Protocol",
    featureName: "Modbus TCP - High Packet Rate",
    warningThreshold: 200, // pkts/sec
    criticalThreshold: 500,
    sensitivity: "Medium",
    enabled: true,
    generateAlert: true,
    alertPriority: "High",
    description: "Detects Modbus TCP flooding or scanning",
  },
  {
    moduleType: "Protocol",
    featureName: "Modbus TCP - Payload Entropy",
    warningThreshold: 0.7, // Shanon entropy normalized to 0-1
    criticalThreshold: 0.85,
    sensitivity: "High",
    enabled: true,
    generateAlert: true,
    alertPriority: "Critical",
    description:
      "High entropy in Modbus payloads often indicates injected malware or encrypted command channels",
  },
  {
    moduleType: "Protocol",
    featureName: "DNP3 - Byte Rate",
    warningThreshold: 50000, // bytes/sec
    criticalThreshold: 100000,
    sensitivity: "Medium",
    enabled: true,
    generateAlert: true,
    alertPriority: "High",
    description: "Abnormal data exfiltration or massive polls via DNP3",
  },
  {
    moduleType: "Protocol",
    featureName: "EtherNet/IP - Short Inter-Arrival Time",
    warningThreshold: 50, // ms
    criticalThreshold: 10,
    sensitivity: "High",
    enabled: true,
    generateAlert: true,
    alertPriority: "Critical",
    description:
      "Detects DoS attempts or high-frequency polling on EtherNet/IP",
  },
];

let thresholdsSeeded = false;

async function ensureDefaultThresholds() {
  if (thresholdsSeeded) return;
  const existing = await db.getThresholdSettingsByModule("Protocol");
  if (existing.length === 0) {
    logger.info("[AlertService] Seeding default protocol thresholds...");
    for (const t of DEFAULT_THRESHOLDS) {
      await db.createThresholdSetting(t);
    }
  }
  thresholdsSeeded = true;
}

/**
 * Evaluates a batch of ingested records against the active protocol thresholds
 * and generates Incidents for any breaches.
 */
export async function checkProtocolThresholds(records: any[]) {
  await ensureDefaultThresholds();

  const activeThresholds = await db.getEnabledThresholds("Protocol");
  if (activeThresholds.length === 0) return;

  const incidentsToCreate: InsertIncident[] = [];
  const now = new Date();

  // Helper to extract protocol names to match feature names
  const matchThreshold = (protocol: string, featureSubstring: string) => {
    return activeThresholds.find(
      t =>
        t.featureName.toLowerCase().includes(protocol.toLowerCase()) &&
        t.featureName.toLowerCase().includes(featureSubstring.toLowerCase())
    );
  };

  for (const record of records) {
    if (!record.protocol) continue;
    const protocol = record.protocol;

    // Check Modbus TCP Entropy
    if (protocol === "Modbus TCP" && record.payloadEntropy !== null) {
      // payloadEntropy from ingestion is usually 0-8, let's normalize to 0-1 for threshold
      const normalizedEntropy = record.payloadEntropy / 8;
      const t = matchThreshold("Modbus", "Entropy");
      if (t) {
        if (t.criticalThreshold && normalizedEntropy >= t.criticalThreshold) {
          incidentsToCreate.push({
            title: `Critical Protocol Anomaly: High Modbus Entropy`,
            description: `Modbus TCP payload entropy reached ${normalizedEntropy.toFixed(2)}, exceeding the critical threshold of ${t.criticalThreshold}. This may indicate encrypted payloads or malware injection.`,
            status: "Open",
            severity: "Critical",
            type: "Anomaly",
            detectionMethod: "Rule-based",
            detectedAt: new Date(),
            sourceIp: record.srcIp,
            targetIp: record.dstIp,
          });
        } else if (
          t.warningThreshold &&
          normalizedEntropy >= t.warningThreshold
        ) {
          incidentsToCreate.push({
            title: `Warning: Elevated Modbus Entropy`,
            description: `Modbus TCP payload entropy reached ${normalizedEntropy.toFixed(2)}, exceeding the warning threshold of ${t.warningThreshold}.`,
            status: "Open",
            severity: "High",
            type: "Anomaly",
            detectionMethod: "Rule-based",
            detectedAt: new Date(),
            sourceIp: record.srcIp,
            targetIp: record.dstIp,
          });
        }
      }
    }

    // Check Packet Rate
    if (record.packetRate !== null) {
      const t = matchThreshold(protocol, "Packet Rate");
      if (t) {
        if (t.criticalThreshold && record.packetRate >= t.criticalThreshold) {
          incidentsToCreate.push({
            title: `Critical: ${protocol} Packet Flood`,
            description: `Packet rate of ${record.packetRate} pkts/sec exceeded critical threshold of ${t.criticalThreshold}.`,
            status: "Open",
            severity: "Critical",
            type: "Anomaly",
            detectionMethod: "Rule-based",
            detectedAt: new Date(),
            sourceIp: record.srcIp,
            targetIp: record.dstIp,
          });
        }
      }
    }

    // Check Byte Rate
    if (record.byteRate !== null) {
      const t = matchThreshold(protocol, "Byte Rate");
      if (t) {
        if (t.criticalThreshold && record.byteRate >= t.criticalThreshold) {
          incidentsToCreate.push({
            title: `Critical: ${protocol} High Data Transfer`,
            description: `Byte rate of ${record.byteRate} bytes/sec exceeded critical threshold of ${t.criticalThreshold}. Potential data exfiltration.`,
            status: "Open",
            severity: "Critical",
            type: "Anomaly",
            detectionMethod: "Rule-based",
            detectedAt: new Date(),
            sourceIp: record.srcIp,
            targetIp: record.dstIp,
          });
        }
      }
    }

    // Check Inter-Arrival Time
    // A very small IAT means packets are arriving too fast
    if (record.iatMean !== null) {
      const t = matchThreshold(protocol, "Inter-Arrival Time");
      if (t) {
        // For IAT, lower is worse (closer to 0 ms)
        if (
          t.criticalThreshold &&
          record.iatMean <= t.criticalThreshold &&
          record.iatMean > 0
        ) {
          incidentsToCreate.push({
            title: `Critical: ${protocol} Rapid Polling`,
            description: `Mean Inter-Arrival Time of ${record.iatMean.toFixed(2)}ms fell below critical threshold of ${t.criticalThreshold}ms. Possible DoS or brute-force scanning.`,
            status: "Open",
            severity: "Critical",
            type: "Anomaly",
            detectionMethod: "Rule-based",
            detectedAt: new Date(),
            sourceIp: record.srcIp,
            targetIp: record.dstIp,
          });
        }
      }
    }
  }

  // Deduplicate incidents slightly to prevent DB flooding if a batch triggers thousands
  const uniqueIncidents = Array.from(
    new Map(
      incidentsToCreate.map(i => [i.title + i.sourceIp + i.targetIp, i])
    ).values()
  );

  if (uniqueIncidents.length > 0) {
    logger.info(
      `[AlertService] Generating ${uniqueIncidents.length} protocol-specific incidents...`
    );
    for (const inc of uniqueIncidents) {
      await db.createIncident(inc);
    }
  }
}
