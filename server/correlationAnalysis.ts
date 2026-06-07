import { getDb } from "./db";
import { incidents } from "../drizzle/schema";
import { desc, gte, sql } from "drizzle-orm";

/**
 * Cross-Protocol Anomaly Correlation Analysis
 * Detects coordinated attacks affecting multiple protocols simultaneously
 */

export interface CorrelationResult {
  protocol1: string;
  protocol2: string;
  correlationCoefficient: number;
  significance: "High" | "Medium" | "Low";
  incidentCount: number;
  timeWindow: string;
}

export interface CoordinatedAttack {
  protocols: string[];
  correlationScore: number;
  severity: "Critical" | "High" | "Medium" | "Low";
  timestamp: Date;
  description: string;
}

/**
 * Calculate Pearson correlation coefficient between two time series
 */
function calculateCorrelation(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length === 0) return 0;

  const n = x.length;
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((acc, xi, i) => acc + xi * y[i], 0);
  const sumX2 = x.reduce((acc, xi) => acc + xi * xi, 0);
  const sumY2 = y.reduce((acc, yi) => acc + yi * yi, 0);

  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt(
    (n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY)
  );

  if (denominator === 0) return 0;
  return numerator / denominator;
}

/**
 * Get anomaly scores grouped by protocol and time window (binned)
 */
async function getProtocolAnomalyScores(
  hoursBack: number = 24
): Promise<Map<string, number[]>> {
  const db = await getDb();
  if (!db) throw new Error("Database connection failed");

  const now = Date.now();
  const cutoffTime = new Date(now - hoursBack * 60 * 60 * 1000);

  // Fetch recent incidents
  const recentIncidents = await db
    .select()
    .from(incidents)
    .where(gte(incidents.detectedAt, cutoffTime));

  // Identify all unique protocols present in recent incidents (and pre-seed common ones)
  const protocols = new Set<string>([
    "Modbus",
    "DNP3",
    "PROFINET",
    "EtherNet/IP",
    "OPC-UA",
  ]);
  for (const inc of recentIncidents) {
    protocols.add(inc.affectedProtocol || "Unknown");
  }

  // Define time bins (e.g., 5-minute intervals for finer temporal correlation)
  const binSizeMs = 5 * 60 * 1000;
  const numBins = Math.max(
    2,
    Math.ceil((hoursBack * 60 * 60 * 1000) / binSizeMs)
  );

  // Initialize bins with 0
  const protocolScores = new Map<string, number[]>();
  for (const p of protocols) {
    protocolScores.set(p, new Array(numBins).fill(0));
  }

  for (const incident of recentIncidents) {
    const protocol = incident.affectedProtocol || "Unknown";
    const incidentTime = incident.detectedAt.getTime();

    // Determine which bin this incident belongs to
    let binIndex = Math.floor(
      (incidentTime - cutoffTime.getTime()) / binSizeMs
    );

    if (binIndex < 0) binIndex = 0;
    if (binIndex >= numBins) binIndex = numBins - 1;

    // Assign anomaly weight based on severity
    const severityScore =
      incident.severity === "Critical"
        ? 100
        : incident.severity === "High"
          ? 75
          : incident.severity === "Medium"
            ? 50
            : 25;

    // Sum severity scores within the same time bin
    protocolScores.get(protocol)![binIndex] += severityScore;
  }

  return protocolScores;
}

/**
 * Calculate correlation matrix for all protocol pairs
 */
export async function calculateProtocolCorrelations(
  hoursBack: number = 24
): Promise<CorrelationResult[]> {
  const protocolScores = await getProtocolAnomalyScores(hoursBack);
  const protocols = Array.from(protocolScores.keys());
  const correlations: CorrelationResult[] = [];

  // Calculate pairwise correlations
  for (let i = 0; i < protocols.length; i++) {
    for (let j = i + 1; j < protocols.length; j++) {
      const protocol1 = protocols[i];
      const protocol2 = protocols[j];

      const scores1 = protocolScores.get(protocol1)!;
      const scores2 = protocolScores.get(protocol2)!;

      // Align time series to same length
      const minLength = Math.min(scores1.length, scores2.length);
      const alignedScores1 = scores1.slice(0, minLength);
      const alignedScores2 = scores2.slice(0, minLength);

      if (minLength < 2) continue; // Need at least 2 data points

      const coefficient = calculateCorrelation(alignedScores1, alignedScores2);
      const absCoefficient = Math.abs(coefficient);

      correlations.push({
        protocol1,
        protocol2,
        correlationCoefficient: coefficient,
        significance:
          absCoefficient > 0.7
            ? "High"
            : absCoefficient > 0.4
              ? "Medium"
              : "Low",
        incidentCount: minLength,
        timeWindow: `${hoursBack}h`,
      });
    }
  }

  // Sort by absolute correlation coefficient (descending)
  return correlations.sort(
    (a, b) =>
      Math.abs(b.correlationCoefficient) - Math.abs(a.correlationCoefficient)
  );
}

/**
 * Detect coordinated attacks based on high correlation
 */
export async function detectCoordinatedAttacks(
  correlationThreshold: number = 0.7,
  hoursBack: number = 24
): Promise<CoordinatedAttack[]> {
  const correlations = await calculateProtocolCorrelations(hoursBack);
  const coordinatedAttacks: CoordinatedAttack[] = [];

  // Group highly correlated protocols
  const highCorrelations = correlations.filter(
    c => Math.abs(c.correlationCoefficient) >= correlationThreshold
  );

  // Build attack clusters
  const protocolClusters = new Map<string, Set<string>>();

  for (const corr of highCorrelations) {
    // Find or create cluster
    let cluster: Set<string> | undefined;

    if (protocolClusters.has(corr.protocol1)) {
      cluster = protocolClusters.get(corr.protocol1)!;
      cluster.add(corr.protocol2);
      protocolClusters.set(corr.protocol2, cluster);
    } else if (protocolClusters.has(corr.protocol2)) {
      cluster = protocolClusters.get(corr.protocol2)!;
      cluster.add(corr.protocol1);
      protocolClusters.set(corr.protocol1, cluster);
    } else {
      cluster = new Set([corr.protocol1, corr.protocol2]);
      protocolClusters.set(corr.protocol1, cluster);
      protocolClusters.set(corr.protocol2, cluster);
    }
  }

  // Convert clusters to coordinated attacks
  const processedClusters = new Set<Set<string>>();

  for (const cluster of Array.from(protocolClusters.values())) {
    if (processedClusters.has(cluster)) continue;
    processedClusters.add(cluster);

    if (cluster.size < 2) continue;

    const protocols = Array.from(cluster) as string[];
    const avgCorrelation =
      highCorrelations
        .filter(
          c =>
            protocols.includes(c.protocol1) && protocols.includes(c.protocol2)
        )
        .reduce((sum, c) => sum + Math.abs(c.correlationCoefficient), 0) /
      ((protocols.length * (protocols.length - 1)) / 2);

    coordinatedAttacks.push({
      protocols,
      correlationScore: avgCorrelation,
      severity:
        avgCorrelation > 0.9
          ? "Critical"
          : avgCorrelation > 0.8
            ? "High"
            : avgCorrelation > 0.7
              ? "Medium"
              : "Low",
      timestamp: new Date(),
      description: `Coordinated attack detected across ${protocols.join(", ")} with ${(avgCorrelation * 100).toFixed(1)}% correlation`,
    });
  }

  return coordinatedAttacks.sort(
    (a, b) => b.correlationScore - a.correlationScore
  );
}

/**
 * Get correlation matrix for visualization
 */
export async function getCorrelationMatrix(hoursBack: number = 24): Promise<{
  protocols: string[];
  matrix: number[][];
}> {
  const protocolScores = await getProtocolAnomalyScores(hoursBack);
  const protocols = Array.from(protocolScores.keys());
  const n = protocols.length;

  // Initialize matrix
  const matrix: number[][] = Array(n)
    .fill(0)
    .map(() => Array(n).fill(0));

  // Calculate correlations
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1.0; // Perfect correlation with self
      } else {
        const scores1 = protocolScores.get(protocols[i])!;
        const scores2 = protocolScores.get(protocols[j])!;

        const minLength = Math.min(scores1.length, scores2.length);
        if (minLength < 2) {
          matrix[i][j] = 0;
          continue;
        }

        const alignedScores1 = scores1.slice(0, minLength);
        const alignedScores2 = scores2.slice(0, minLength);

        matrix[i][j] = calculateCorrelation(alignedScores1, alignedScores2);
      }
    }
  }

  return { protocols, matrix };
}
