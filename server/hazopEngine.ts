import { logger } from "./logger";

export type SafeguardType = "BPCS" | "Alarm" | "SIF" | "PSV" | "Physical";

export interface Safeguard {
  id: string;
  type: SafeguardType;
  name: string;
  pfd: number; // Probability of Failure on Demand (e.g., 1e-2)
  isActive: boolean; // True if the safeguard is currently active/triggered
  description: string;
}

export type DeviationType = "More" | "Less" | "Reverse" | "No" | "Other";
export type SeverityLevel = "Low" | "Medium" | "High" | "Critical";

export interface HazopNode {
  id: string;
  processVariable: string; // The physical variable or register (e.g., "LIT101", "Pressure_Bar")
  description: string;
  normalRange: [number, number]; // [min, max] under normal operation
  deviations: {
    type: DeviationType;
    threshold: number; // The physical limit that triggers this deviation
    consequence: string;
    baseSeverity: SeverityLevel;
    safeguards: string[]; // IDs of safeguards protecting against this deviation
  }[];
}

export interface HazopEvaluationResult {
  nodeId: string | null;
  processVariable: string;
  isViolation: boolean;
  deviationType?: DeviationType;
  consequence?: string;
  severity: SeverityLevel;
  mitigatedFrequency: number;
  activeSafeguards: Safeguard[];
  failedSafeguards: Safeguard[];
  explanation: string;
}

// LOPA Safeguard Library
const safeguardLibrary: Record<string, Safeguard> = {
  "ALM-101": { id: "ALM-101", type: "Alarm", name: "High Level Alarm", pfd: 1e-1, isActive: false, description: "Operator intervention upon high level." },
  "SIF-101": { id: "SIF-101", type: "SIF", name: "Safety Interlock (Pump Trip)", pfd: 1e-2, isActive: false, description: "Automated pump shutdown via Safety PLC." },
  "PSV-201": { id: "PSV-201", type: "PSV", name: "Pressure Relief Valve", pfd: 1e-3, isActive: false, description: "Mechanical relief at 10 Bar." },
  "ALM-201": { id: "ALM-201", type: "Alarm", name: "Low Flow Alarm", pfd: 1e-1, isActive: false, description: "Low flow warning." },
  "BPCS-301": { id: "BPCS-301", type: "BPCS", name: "PID Control Loop", pfd: 1e-1, isActive: false, description: "Basic process control system maintaining level." }
};

// Industrial Matrix (SWaT / TE inspired)
export const hazopNodes: Record<string, HazopNode> = {
  "LIT101": {
    id: "NODE-LIT101",
    processVariable: "LIT101",
    description: "Raw Water Tank Level",
    normalRange: [500, 800],
    deviations: [
      {
        type: "More",
        threshold: 1000,
        consequence: "Tank overflow, water damage to facility.",
        baseSeverity: "High",
        safeguards: ["ALM-101", "SIF-101"]
      },
      {
        type: "Less",
        threshold: 250,
        consequence: "Pump cavitation and mechanical damage.",
        baseSeverity: "Medium",
        safeguards: ["BPCS-301"]
      }
    ]
  },
  "FIT201": {
    id: "NODE-FIT201",
    processVariable: "FIT201",
    description: "Chemical Dosing Flow",
    normalRange: [1.5, 2.5],
    deviations: [
      {
        type: "More",
        threshold: 3.0,
        consequence: "Chemical overdose, toxic water supply.",
        baseSeverity: "Critical",
        safeguards: ["ALM-201"]
      },
      {
        type: "Less",
        threshold: 0.5,
        consequence: "Insufficient dosing, biological contamination.",
        baseSeverity: "High",
        safeguards: ["ALM-201"]
      }
    ]
  },
  "Pressure_Bar": {
    id: "NODE-PR101",
    processVariable: "Pressure_Bar",
    description: "Main Pipeline Pressure",
    normalRange: [3.0, 5.0],
    deviations: [
      {
        type: "More",
        threshold: 8.5,
        consequence: "Pipeline rupture.",
        baseSeverity: "Critical",
        safeguards: ["SIF-101", "PSV-201"]
      }
    ]
  }
};

/**
 * Evaluates a given process variable value against the HAZOP/LOPA matrix.
 * @param processVariable The name of the tag/register (e.g., LIT101)
 * @param value The physical value read from telemetry
 * @param isMlAnomaly Boolean indicating if the network AI flagged this as anomalous
 * @returns HazopEvaluationResult containing severity and LOPA calculations
 */
export function evaluateHazopRisk(processVariable: string, value: number, isMlAnomaly: boolean): HazopEvaluationResult {
  const node = hazopNodes[processVariable];

  // If no node is mapped, it's a pure network anomaly without known physics consequences.
  if (!node) {
    return {
      nodeId: null,
      processVariable,
      isViolation: false,
      severity: isMlAnomaly ? "Low" : "Low",
      mitigatedFrequency: 1,
      activeSafeguards: [],
      failedSafeguards: [],
      explanation: isMlAnomaly ? `Network anomaly detected on ${processVariable}, but no physical HAZOP consequence is mapped. Treated as white-noise/low-risk.` : `Normal operation on unmapped variable.`
    };
  }

  // Find if value violates any deviation thresholds
  let activeDeviation = null;
  for (const dev of node.deviations) {
    if (dev.type === "More" && value >= dev.threshold) {
      activeDeviation = dev;
      break;
    }
    if (dev.type === "Less" && value <= dev.threshold) {
      activeDeviation = dev;
      break;
    }
  }

  // If inside normal bounds
  if (!activeDeviation) {
    return {
      nodeId: node.id,
      processVariable,
      isViolation: false,
      severity: "Low",
      mitigatedFrequency: 1,
      activeSafeguards: [],
      failedSafeguards: [],
      explanation: isMlAnomaly ? `ML detected anomaly on ${processVariable}, but value (${value}) remains within physics safety limits [${node.normalRange.join(", ")}]. False positive suppressed.` : `Value within normal operating limits.`
    };
  }

  // A deviation is active! Calculate LOPA (Layers of Protection Analysis)
  let mitigatedFrequency = 1.0; // Base frequency (e.g., 1 event per year)
  const activeSg: Safeguard[] = [];
  const failedSg: Safeguard[] = [];

  for (const sgId of activeDeviation.safeguards) {
    const sg = safeguardLibrary[sgId];
    if (sg) {
      // In a real system, we'd check live PLC bits to see if SIF triggered.
      // Here we assume if there's a cyber anomaly, digital safeguards might fail or be bypassed.
      if (isMlAnomaly && (sg.type === "SIF" || sg.type === "BPCS")) {
        failedSg.push(sg);
        // Mitigation fails, probability of failure is effectively 1 (no risk reduction)
      } else {
        activeSg.push(sg);
        mitigatedFrequency *= sg.pfd;
      }
    }
  }

  // Downgrade severity if highly mitigated by mechanical/independent layers
  let finalSeverity = activeDeviation.baseSeverity;
  if (mitigatedFrequency < 1e-2 && finalSeverity === "Critical") finalSeverity = "High";
  if (mitigatedFrequency < 1e-3 && finalSeverity === "High") finalSeverity = "Medium";
  if (mitigatedFrequency < 1e-4) finalSeverity = "Low";

  // If there's an ML anomaly AND a physical violation, it's a verified cyber-physical attack.
  let explanation = `HAZOP Node ${node.id} violation: ${processVariable} is ${value} (${activeDeviation.type} than ${activeDeviation.threshold}). Consequence: ${activeDeviation.consequence}. `;
  if (isMlAnomaly) {
    explanation += `\n**VERIFIED CYBER-PHYSICAL ATTACK**: Network anomaly perfectly correlates with physical limit breach. `;
    if (failedSg.length > 0) {
      explanation += `Cyber attack likely bypassed digital safeguards (${failedSg.map(s => s.name).join(", ")}). `;
    }
  }
  explanation += `LOPA Mitigated Risk Factor: ${mitigatedFrequency.toExponential(2)}.`;

  return {
    nodeId: node.id,
    processVariable,
    isViolation: true,
    deviationType: activeDeviation.type,
    consequence: activeDeviation.consequence,
    severity: finalSeverity,
    mitigatedFrequency,
    activeSafeguards: activeSg,
    failedSafeguards: failedSg,
    explanation
  };
}

export function getAllHazopNodes(): HazopNode[] {
  return Object.values(hazopNodes);
}
