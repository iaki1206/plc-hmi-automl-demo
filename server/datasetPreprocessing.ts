/**
 * Dataset Preprocessing Service
 * Handles NSL-KDD dataset loading, preprocessing, and feature extraction
 * for production model validation
 */

import { getDb } from "./db";
import * as schema from "../drizzle/schema";
import { logger } from "./logger";

// NSL-KDD Feature Names (41 features)
export const NSL_KDD_FEATURES = [
  "duration",
  "protocol_type",
  "service",
  "flag",
  "src_bytes",
  "dst_bytes",
  "land",
  "wrong_fragment",
  "urgent",
  "hot",
  "num_failed_logins",
  "logged_in",
  "num_compromised",
  "root_shell",
  "su_attempted",
  "num_root",
  "num_file_creations",
  "num_shells",
  "num_access_files",
  "num_outbound_cmds",
  "is_host_login",
  "is_guest_login",
  "count",
  "srv_count",
  "serror_rate",
  "srv_serror_rate",
  "rerror_rate",
  "srv_rerror_rate",
  "same_srv_rate",
  "diff_srv_rate",
  "srv_diff_host_rate",
  "dst_host_count",
  "dst_host_srv_count",
  "dst_host_same_srv_rate",
  "dst_host_diff_srv_rate",
  "dst_host_same_src_port_rate",
  "dst_host_srv_diff_host_rate",
  "dst_host_serror_rate",
  "dst_host_srv_serror_rate",
  "dst_host_rerror_rate",
  "dst_host_srv_rerror_rate",
];

// Attack category mapping
export const ATTACK_CATEGORIES: Record<string, string> = {
  normal: "normal",
  // DoS attacks
  back: "dos",
  land: "dos",
  neptune: "dos",
  pod: "dos",
  smurf: "dos",
  teardrop: "dos",
  // Probe attacks
  ipsweep: "probe",
  nmap: "probe",
  portsweep: "probe",
  satan: "probe",
  // R2L attacks
  ftp_write: "r2l",
  guess_passwd: "r2l",
  imap: "r2l",
  multihop: "r2l",
  phf: "r2l",
  spy: "r2l",
  warezclient: "r2l",
  warezmaster: "r2l",
  // U2R attacks
  buffer_overflow: "u2r",
  loadmodule: "u2r",
  perl: "u2r",
  rootkit: "u2r",
};

// Map NSL-KDD features to TRK25 features
export function mapToTRK25Features(nslRecord: any): any {
  return {
    // Basic features
    inter_arrival_time: nslRecord.duration / Math.max(nslRecord.count, 1),
    packet_rate: nslRecord.count,
    byte_rate: nslRecord.src_bytes / Math.max(nslRecord.duration, 1),
    packet_size: nslRecord.src_bytes / Math.max(nslRecord.count, 1),

    // Protocol features
    protocol: nslRecord.protocol_type,
    service: nslRecord.service,
    flag: nslRecord.flag,

    // Statistical features
    serror_rate: nslRecord.serror_rate,
    rerror_rate: nslRecord.rerror_rate,
    same_srv_rate: nslRecord.same_srv_rate,
    diff_srv_rate: nslRecord.diff_srv_rate,

    // Host-based features
    dst_host_count: nslRecord.dst_host_count,
    dst_host_srv_count: nslRecord.dst_host_srv_count,
    dst_host_same_srv_rate: nslRecord.dst_host_same_srv_rate,
    dst_host_diff_srv_rate: nslRecord.dst_host_diff_srv_rate,

    // Connection features
    src_bytes: nslRecord.src_bytes,
    dst_bytes: nslRecord.dst_bytes,
    count: nslRecord.count,
    srv_count: nslRecord.srv_count,

    // Security features
    logged_in: nslRecord.logged_in,
    num_failed_logins: nslRecord.num_failed_logins,
    num_compromised: nslRecord.num_compromised,
    root_shell: nslRecord.root_shell,
    su_attempted: nslRecord.su_attempted,

    // Calculated anomaly score (simplified)
    anomaly_score: calculateAnomalyScore(nslRecord),
  };
}

// Calculate anomaly score based on NSL-KDD features
function calculateAnomalyScore(record: any): number {
  let score = 0;

  // High error rates indicate anomalies
  score += record.serror_rate * 20;
  score += record.rerror_rate * 20;

  // Unusual service patterns
  if (record.diff_srv_rate > 0.5) score += 15;
  if (record.same_srv_rate < 0.3) score += 10;

  // Security indicators
  if (record.num_failed_logins > 0) score += 15;
  if (record.num_compromised > 0) score += 25;
  if (record.root_shell > 0) score += 30;
  if (record.su_attempted > 0) score += 20;

  // Unusual connection patterns
  if (record.count > 100) score += 10;
  if (record.srv_count > 100) score += 10;

  return Math.min(score, 100);
}

// Preprocess NSL-KDD record (normalization, encoding)
export function preprocessNSLKDDRecord(rawRecord: string[]): any {
  const record: any = {};

  // Parse features
  NSL_KDD_FEATURES.forEach((feature, index) => {
    const value = rawRecord[index];

    // Categorical features
    if (["protocol_type", "service", "flag"].includes(feature)) {
      record[feature] = value;
    }
    // Numerical features
    else {
      record[feature] = parseFloat(value) || 0;
    }
  });

  // Parse label (attack type)
  const label = rawRecord[41];
  record.label = label;
  record.attack_category = ATTACK_CATEGORIES[label] || "unknown";
  record.is_attack = record.attack_category !== "normal";

  return record;
}

// Encode categorical features to numerical
export function encodeCategoricalFeatures(record: any): any {
  const encoded = { ...record };

  // Protocol type encoding
  const protocolMap: Record<string, number> = { tcp: 0, udp: 1, icmp: 2 };
  encoded.protocol_type_encoded = protocolMap[record.protocol_type] || -1;

  // Flag encoding (simplified)
  const flagMap: Record<string, number> = {
    SF: 0,
    S0: 1,
    REJ: 2,
    RSTR: 3,
    RSTO: 4,
    SH: 5,
    S1: 6,
    S2: 7,
    RSTOS0: 8,
    S3: 9,
    OTH: 10,
  };
  encoded.flag_encoded = flagMap[record.flag] || -1;

  return encoded;
}

// Normalize numerical features to [0, 1]
export function normalizeFeatures(record: any, stats: any): any {
  const normalized = { ...record };

  NSL_KDD_FEATURES.forEach(feature => {
    if (!["protocol_type", "service", "flag"].includes(feature)) {
      const min = stats[feature]?.min || 0;
      const max = stats[feature]?.max || 1;
      const value = record[feature];
      normalized[feature] = max > min ? (value - min) / (max - min) : 0;
    }
  });

  return normalized;
}

// Calculate dataset statistics for normalization
export function calculateDatasetStatistics(records: any[]): any {
  const stats: any = {};

  NSL_KDD_FEATURES.forEach(feature => {
    if (!["protocol_type", "service", "flag"].includes(feature)) {
      const values = records.map(r => r[feature]).filter(v => !isNaN(v));
      stats[feature] = {
        min: Math.min(...values),
        max: Math.max(...values),
        mean: values.reduce((a, b) => a + b, 0) / values.length,
        std: Math.sqrt(
          values.reduce(
            (sq, n) => sq + Math.pow(n - stats[feature]?.mean || 0, 2),
            0
          ) / values.length
        ),
      };
    }
  });

  return stats;
}

// Store preprocessed dataset in database for evaluation
export async function storeDatasetForEvaluation(
  datasetName: string,
  records: any[],
  split: "train" | "test"
) {
  const db = await getDb();
  if (!db) throw new Error("Database connection failed");

  // Store dataset metadata in system config
  await db.insert(schema.systemConfig).values({
    configKey: `dataset_${datasetName}_${split}`,
    configValue: JSON.stringify({
      dataset: datasetName,
      split: split,
      recordCount: records.length,
      normalCount: records.filter(r => !r.is_attack).length,
      attackCount: records.filter(r => r.is_attack).length,
      features: NSL_KDD_FEATURES.length,
      timestamp: new Date().toISOString(),
    }),
    description: `${datasetName} ${split} dataset metadata for evaluation`,
  });

  logger.info(
    `[Dataset] Stored ${records.length} ${split} records for ${datasetName}`
  );
}

// Load sample NSL-KDD data (for demonstration)
export function generateSampleNSLKDDData(count: number = 100): any[] {
  const samples = [];

  for (let i = 0; i < count; i++) {
    const isAttack = Math.random() > 0.6; // 40% attacks

    const record = {
      duration: Math.floor(Math.random() * 1000),
      protocol_type: ["tcp", "udp", "icmp"][Math.floor(Math.random() * 3)],
      service: ["http", "ftp", "smtp", "ssh"][Math.floor(Math.random() * 4)],
      flag: ["SF", "S0", "REJ"][Math.floor(Math.random() * 3)],
      src_bytes: Math.floor(Math.random() * 10000),
      dst_bytes: Math.floor(Math.random() * 10000),
      land: 0,
      wrong_fragment: 0,
      urgent: 0,
      hot: isAttack ? Math.floor(Math.random() * 5) : 0,
      num_failed_logins: isAttack ? Math.floor(Math.random() * 3) : 0,
      logged_in: isAttack ? 0 : 1,
      num_compromised: isAttack ? Math.floor(Math.random() * 2) : 0,
      root_shell: isAttack ? Math.floor(Math.random() * 2) : 0,
      su_attempted: isAttack ? Math.floor(Math.random() * 2) : 0,
      num_root: isAttack ? Math.floor(Math.random() * 3) : 0,
      num_file_creations: Math.floor(Math.random() * 5),
      num_shells: isAttack ? Math.floor(Math.random() * 2) : 0,
      num_access_files: Math.floor(Math.random() * 3),
      num_outbound_cmds: 0,
      is_host_login: 0,
      is_guest_login: isAttack ? 1 : 0,
      count: Math.floor(Math.random() * 200),
      srv_count: Math.floor(Math.random() * 200),
      serror_rate: isAttack ? Math.random() * 0.8 : Math.random() * 0.2,
      srv_serror_rate: isAttack ? Math.random() * 0.8 : Math.random() * 0.2,
      rerror_rate: isAttack ? Math.random() * 0.6 : Math.random() * 0.1,
      srv_rerror_rate: isAttack ? Math.random() * 0.6 : Math.random() * 0.1,
      same_srv_rate: Math.random(),
      diff_srv_rate: Math.random(),
      srv_diff_host_rate: Math.random(),
      dst_host_count: Math.floor(Math.random() * 255),
      dst_host_srv_count: Math.floor(Math.random() * 255),
      dst_host_same_srv_rate: Math.random(),
      dst_host_diff_srv_rate: Math.random(),
      dst_host_same_src_port_rate: Math.random(),
      dst_host_srv_diff_host_rate: Math.random(),
      dst_host_serror_rate: isAttack
        ? Math.random() * 0.8
        : Math.random() * 0.2,
      dst_host_srv_serror_rate: isAttack
        ? Math.random() * 0.8
        : Math.random() * 0.2,
      dst_host_rerror_rate: isAttack
        ? Math.random() * 0.6
        : Math.random() * 0.1,
      dst_host_srv_rerror_rate: isAttack
        ? Math.random() * 0.6
        : Math.random() * 0.1,
      label: isAttack
        ? ["dos", "probe", "r2l", "u2r"][Math.floor(Math.random() * 4)]
        : "normal",
      attack_category: isAttack
        ? ["dos", "probe", "r2l", "u2r"][Math.floor(Math.random() * 4)]
        : "normal",
      is_attack: isAttack,
    };

    samples.push(record);
  }

  return samples;
}

export default {
  mapToTRK25Features,
  preprocessNSLKDDRecord,
  encodeCategoricalFeatures,
  normalizeFeatures,
  calculateDatasetStatistics,
  storeDatasetForEvaluation,
  generateSampleNSLKDDData,
};
