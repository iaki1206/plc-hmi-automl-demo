/**
 * Dataset Service
 * Handles NSL-KDD and CICIDS2017 dataset upload, parsing, and TRK25 feature mapping
 * for production model validation and performance monitoring
 */

import { getDb } from "./db";
import { datasets } from "../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { logger } from "./logger";

export interface DatasetStatistics {
  totalSamples: number;
  normalSamples: number;
  attackSamples: number;
  datasetType: string | null;
  classDistribution: Record<string, number>;
}

export interface UploadResult {
  samplesProcessed: number;
  datasetId: number;
  statistics: DatasetStatistics;
}

/**
 * Parse NSL-KDD CSV content
 */
export function parseNSLKDD(csvContent: string): {
  features: number[][];
  labels: number[];
  classNames: string[];
} {
  const lines = csvContent.trim().split("\n");
  const features: number[][] = [];
  const labels: number[] = [];
  const classNames: string[] = [];

  // NSL-KDD has 41 features + 1 label column
  // Skip header if present
  const startIndex = lines[0].includes("duration") ? 1 : 0;

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = line.split(",");
    if (values.length < 42) continue; // Need at least 41 features + label

    // Extract features (first 41 columns)
    const featureRow: number[] = [];
    for (let j = 0; j < 41; j++) {
      const val = parseFloat(values[j]);
      featureRow.push(isNaN(val) ? 0 : val);
    }

    // Extract label (last column)
    const labelValue = values[values.length - 1];
    if (!labelValue || typeof labelValue !== "string") continue;

    const label = labelValue.trim().toLowerCase();
    const isNormal = label === "normal";

    features.push(featureRow);
    labels.push(isNormal ? 0 : 1);
    classNames.push(label);
  }

  return { features, labels, classNames };
}

/**
 * Parse CICIDS2017 CSV content
 */
export function parseCICIDS2017(csvContent: string): {
  features: number[][];
  labels: number[];
  classNames: string[];
} {
  const lines = csvContent.trim().split("\n");
  const features: number[][] = [];
  const labels: number[] = [];
  const classNames: string[] = [];

  // CICIDS2017 has 78 features + 1 label column
  // First line is header
  const header = lines[0].split(",");
  const labelIndex = header.findIndex(h =>
    h.trim().toLowerCase().includes("label")
  );

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = line.split(",");
    if (values.length < 2) continue;

    // Extract features (all columns except label)
    const featureRow: number[] = [];
    for (let j = 0; j < values.length; j++) {
      if (j === labelIndex) continue;

      const val = parseFloat(values[j]);
      featureRow.push(isNaN(val) ? 0 : val);
    }

    // Extract label
    const labelValue = values[labelIndex];
    if (!labelValue || typeof labelValue !== "string") continue;

    const label = labelValue.trim().toLowerCase();
    const isNormal = label === "benign" || label === "normal";

    features.push(featureRow);
    labels.push(isNormal ? 0 : 1);
    classNames.push(label);
  }

  return { features, labels, classNames };
}

/**
 * Map dataset features to TRK25 protocol-agnostic features
 */
export function mapToTRK25(
  features: number[][],
  datasetType: "nsl-kdd" | "cicids2017"
): number[][] {
  // Simplified TRK25 mapping (10 features for demonstration)
  // In production, this would be a comprehensive feature engineering pipeline

  return features.map(row => {
    if (datasetType === "nsl-kdd") {
      // NSL-KDD feature indices (simplified mapping)
      return [
        row[0] || 0, // Duration → IAT Mean
        row[4] || 0, // src_bytes → Byte Rate
        row[5] || 0, // dst_bytes → Packet Size Mean
        row[22] || 0, // count → Connection Count
        row[23] || 0, // srv_count → Packet Rate
        row[29] || 0, // same_srv_rate → Payload Entropy (approximation)
        row[30] || 0, // diff_srv_rate → IAT Std (approximation)
        row[31] || 0, // srv_diff_host_rate → Packet Size Std (approximation)
        row[32] || 0, // dst_host_count → TCP Flags Count (approximation)
        row[33] || 0, // dst_host_srv_count → Window Size (approximation)
      ];
    } else {
      // CICIDS2017 feature indices (simplified mapping)
      return [
        row[2] || 0, // Flow Duration → IAT Mean
        row[6] || 0, // Total Fwd Packets → Packet Rate
        row[8] || 0, // Total Length of Fwd Packets → Byte Rate
        row[10] || 0, // Fwd Packet Length Mean → Packet Size Mean
        row[11] || 0, // Fwd Packet Length Std → Packet Size Std
        row[14] || 0, // Flow Bytes/s → Payload Entropy (approximation)
        row[15] || 0, // Flow Packets/s → IAT Std (approximation)
        row[18] || 0, // Flow IAT Mean → TCP Flags Count (approximation)
        row[19] || 0, // Flow IAT Std → Window Size (approximation)
        row[22] || 0, // Fwd PSH Flags → Connection Count (approximation)
      ];
    }
  });
}

/**
 * Upload and process dataset
 */
export async function uploadDataset(
  csvContent: string,
  datasetType: "nsl-kdd" | "cicids2017",
  filename: string
): Promise<UploadResult> {
  try {
    // Parse dataset
    const { features, labels, classNames } =
      datasetType === "nsl-kdd"
        ? parseNSLKDD(csvContent)
        : parseCICIDS2017(csvContent);

    if (features.length === 0) {
      throw new Error("No valid samples found in CSV file");
    }

    // Map to TRK25 features
    const trk25Features = mapToTRK25(features, datasetType);

    // Calculate statistics
    const normalSamples = labels.filter(l => l === 0).length;
    const attackSamples = labels.filter(l => l === 1).length;

    const classDistribution: Record<string, number> = {};
    classNames.forEach(className => {
      classDistribution[className] = (classDistribution[className] || 0) + 1;
    });

    // Store in database (simplified - in production would use batch insert)
    const db = await getDb();
    if (!db) {
      throw new Error("Database not available");
    }

    const result = await db.insert(datasets).values({
      datasetType,
      filename,
      totalSamples: features.length,
      normalSamples,
      attackSamples,
      classDistribution: JSON.stringify(classDistribution),
      features: JSON.stringify(trk25Features),
      labels: JSON.stringify(labels),
      uploadedAt: new Date(),
    });

    const datasetId = Number((result as any).insertId || 1);

    return {
      samplesProcessed: features.length,
      datasetId,
      statistics: {
        totalSamples: features.length,
        normalSamples,
        attackSamples,
        datasetType,
        classDistribution,
      },
    };
  } catch (err: any) {
    logger.error("[datasetService] uploadDataset error:", err);
    throw err;
  }
}

/**
 * Get dataset statistics
 */
export async function getDatasetStatistics(): Promise<DatasetStatistics> {
  try {
    const db = await getDb();
    if (!db) {
      return {
        totalSamples: 0,
        normalSamples: 0,
        attackSamples: 0,
        datasetType: null,
        classDistribution: {},
      };
    }

    const result = await db
      .select()
      .from(datasets)
      .orderBy(desc(datasets.uploadedAt))
      .limit(1);

    if (result.length === 0) {
      return {
        totalSamples: 0,
        normalSamples: 0,
        attackSamples: 0,
        datasetType: null,
        classDistribution: {},
      };
    }

    const dataset = result[0];

    return {
      totalSamples: dataset.totalSamples,
      normalSamples: dataset.normalSamples,
      attackSamples: dataset.attackSamples,
      datasetType: dataset.datasetType,
      classDistribution: JSON.parse(dataset.classDistribution || "{}"),
    };
  } catch (err: any) {
    logger.error("[datasetService] getDatasetStatistics error:", err);
    throw err;
  }
}

/**
 * Get latest dataset features and labels
 */
export async function getLatestDataset(): Promise<{
  features: number[][];
  labels: number[];
} | null> {
  try {
    const db = await getDb();
    if (!db) {
      return null;
    }

    const result = await db
      .select()
      .from(datasets)
      .orderBy(desc(datasets.uploadedAt))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    const dataset = result[0];

    if (!dataset.features || !dataset.labels) {
      return null;
    }

    return {
      features: JSON.parse(dataset.features),
      labels: JSON.parse(dataset.labels),
    };
  } catch (err: any) {
    logger.error("[datasetService] getLatestDataset error:", err);
    throw err;
  }
}

export async function saveSimulatedDataset(
  features: number[][],
  labels: number[],
  profileId: string
): Promise<UploadResult> {
  try {
    if (features.length === 0) {
      throw new Error("No features provided for simulation dataset.");
    }
    const filename = `Simulated_${profileId}_Attack.csv`;
    const datasetType = "nsl-kdd"; // default mapping for now
    
    const normalSamples = labels.filter(l => l === 0).length;
    const attackSamples = labels.filter(l => l === 1).length;
    
    const classDistribution = {
      normal: normalSamples,
      [profileId]: attackSamples,
    };
    
    const db = await getDb();
    if (!db) {
      throw new Error("Database not available");
    }
    
    const result = await db.insert(datasets).values({
      datasetType,
      filename,
      totalSamples: features.length,
      normalSamples,
      attackSamples,
      classDistribution: JSON.stringify(classDistribution),
      features: JSON.stringify(features),
      labels: JSON.stringify(labels),
      uploadedAt: new Date(),
    });
    
    const datasetId = Number((result as any).insertId || 1);
    
    return {
      samplesProcessed: features.length,
      datasetId,
      statistics: {
        totalSamples: features.length,
        normalSamples,
        attackSamples,
        datasetType,
        classDistribution,
      },
    };
  } catch (err: any) {
    logger.error("[datasetService] saveSimulatedDataset error:", err);
    throw err;
  }
}

export default {
  uploadDataset,
  getDatasetStatistics,
  getLatestDataset,
  parseNSLKDD,
  parseCICIDS2017,
  mapToTRK25,
  saveSimulatedDataset,
};
