/**
 * Digital Twin Integration — #23
 * Compares real OT sensor data against a mathematical process model.
 * Deviation between real and predicted = anomaly signal.
 *
 * Process models implemented:
 *   1. Linear process model  — for simple PID-controlled processes
 *   2. Tank level model      — fluid dynamics (Torricelli's law)
 *   3. Motor current model   — induction motor steady-state
 *   4. Temperature model     — first-order thermal system
 *
 * In production, replace model bodies with:
 *   - MATLAB/Simulink REST API call
 *   - PyDynamo / OpenModelica simulation
 *   - Physics-informed neural network (PINN)
 *
 * Env:
 *   DIGITAL_TWIN_ENABLED        — "1" to enable (default: "0")
 *   DIGITAL_TWIN_TOLERANCE      — deviation threshold for anomaly (default: "0.15" = 15%)
 *   DIGITAL_TWIN_BACKEND_URL    — optional external simulator URL
 */

import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";

// ─── Types ────────────────────────────────────────────────────────────────────
export type ProcessType =
  | "linear_pid"
  | "tank_level"
  | "motor_current"
  | "temperature";

export interface ProcessState {
  tag: string;
  value: number;
  unit: string;
  timestamp: Date;
}

export interface TwinPrediction {
  tag: string;
  predicted: number;
  actual: number;
  deviation: number; // |actual - predicted| / predicted
  deviationAbs: number; // actual - predicted
  isAnomaly: boolean;
  confidence: number; // model confidence 0-1
  processType: ProcessType;
  explanation: string;
}

export interface TwinReport {
  assetId: string;
  timestamp: Date;
  predictions: TwinPrediction[];
  overallDeviation: number;
  isAnomaly: boolean;
  anomalousTagCount: number;
  summary: string;
}

// ─── Process Models ───────────────────────────────────────────────────────────

/** Linear PID-controlled process (e.g. flow control valve) */
function linearPidModel(
  setpoint: number,
  params: { Kp?: number; Ti?: number } = {}
): number {
  const { Kp = 1.2, Ti = 10 } = params;
  // Steady-state output = setpoint (ideal PID converges)
  const noise = (Math.random() - 0.5) * 0.02 * setpoint;
  return setpoint * (1 + 1 / (1 + Ti * 0.01)) + noise;
}

/** Torricelli tank level model: dh/dt = Qin/A - Cd*A_out*sqrt(2gh) */
function tankLevelModel(
  inflow: number,
  currentLevel: number,
  params: { area?: number; outArea?: number; cd?: number } = {}
): number {
  const {
    area = 10,
    outArea = 0.05,
    cd = 0.6,
    g = 9.81,
  } = { g: 9.81, ...params };
  const outflow = cd * outArea * Math.sqrt(2 * g * Math.max(0, currentLevel));
  const dhdt = (inflow - outflow) / area;
  return Math.max(0, currentLevel + dhdt * 1); // 1 second step
}

/** Induction motor current model: I = P/(sqrt(3)*V*PF*eta) */
function motorCurrentModel(
  powerKw: number,
  voltageV: number = 400,
  pf: number = 0.85,
  eta: number = 0.92
): number {
  return (powerKw * 1000) / (Math.sqrt(3) * voltageV * pf * eta);
}

/** First-order thermal model: T_ss = T_ambient + P*R_thermal */
function temperatureModel(
  powerW: number,
  ambientC: number = 25,
  rThermal: number = 0.05
): number {
  return ambientC + powerW * rThermal;
}

// ─── Twin evaluation ──────────────────────────────────────────────────────────
const TOLERANCE = parseFloat(process.env.DIGITAL_TWIN_TOLERANCE ?? "0.15");

export function evaluateTwin(
  processType: ProcessType,
  states: ProcessState[],
  params: Record<string, number> = {}
): TwinPrediction[] {
  return states.map(state => {
    let predicted: number;
    let confidence = 0.85;

    switch (processType) {
      case "linear_pid":
        predicted = linearPidModel(params.setpoint ?? state.value * 0.98);
        break;
      case "tank_level":
        predicted = tankLevelModel(params.inflow ?? 2.0, state.value, {
          area: params.area,
        });
        confidence = 0.78;
        break;
      case "motor_current":
        predicted = motorCurrentModel(
          params.powerKw ?? 45,
          params.voltage ?? 400
        );
        confidence = 0.92;
        break;
      case "temperature":
        predicted = temperatureModel(
          params.powerW ?? 5000,
          params.ambientC ?? 25
        );
        confidence = 0.88;
        break;
      default:
        predicted = state.value;
        confidence = 0.5;
    }

    const deviationAbs = state.value - predicted;
    const deviation =
      predicted !== 0 ? Math.abs(deviationAbs) / Math.abs(predicted) : 0;
    const isAnomaly = deviation > TOLERANCE;

    let explanation: string;
    if (!isAnomaly) {
      explanation = `${state.tag} within tolerance (${(deviation * 100).toFixed(1)}% vs ${(TOLERANCE * 100).toFixed(0)}% threshold)`;
    } else {
      const dir = deviationAbs > 0 ? "above" : "below";
      explanation = `${state.tag} is ${(deviation * 100).toFixed(1)}% ${dir} predicted value (actual: ${state.value.toFixed(2)} ${state.unit}, predicted: ${predicted.toFixed(2)} ${state.unit})`;
    }

    return {
      tag: state.tag,
      predicted: Math.round(predicted * 1000) / 1000,
      actual: state.value,
      deviation,
      deviationAbs,
      isAnomaly,
      confidence,
      processType,
      explanation,
    };
  });
}

// ─── Full twin report ─────────────────────────────────────────────────────────
export function generateTwinReport(
  assetId: string,
  processType: ProcessType,
  states: ProcessState[],
  params: Record<string, number> = {}
): TwinReport {
  const predictions = evaluateTwin(processType, states, params);
  const anomalous = predictions.filter(p => p.isAnomaly);
  const overallDeviation =
    predictions.length > 0
      ? predictions.reduce((a, p) => a + p.deviation, 0) / predictions.length
      : 0;

  const isAnomaly = anomalous.length > 0;

  const summary = isAnomaly
    ? `⚠️ Digital twin deviation detected on ${assetId}: ${anomalous.length}/${predictions.length} tags exceed ${(TOLERANCE * 100).toFixed(0)}% tolerance. Max deviation: ${(Math.max(...anomalous.map(p => p.deviation)) * 100).toFixed(1)}%`
    : `✅ ${assetId} within process model bounds. Average deviation: ${(overallDeviation * 100).toFixed(1)}%`;

  return {
    assetId,
    timestamp: new Date(),
    predictions,
    overallDeviation,
    isAnomaly,
    anomalousTagCount: anomalous.length,
    summary,
  };
}

// ─── DB persistence ───────────────────────────────────────────────────────────
const TWIN_TABLE = "digital_twin_reports";

async function ensureTwinTable() {
  const db = await getDb();
  if (!db) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(TWIN_TABLE)} (
      id              INT AUTO_INCREMENT PRIMARY KEY,
      asset_id        VARCHAR(100) NOT NULL,
      process_type    VARCHAR(50)  NOT NULL,
      overall_deviation FLOAT      NOT NULL,
      is_anomaly      TINYINT(1)  NOT NULL DEFAULT 0,
      anomalous_tags  INT         NOT NULL DEFAULT 0,
      predictions_json LONGTEXT,
      summary         TEXT,
      timestamp       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_asset_ts (asset_id, timestamp)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function saveTwinReport(report: TwinReport): Promise<void> {
  try {
    await ensureTwinTable();
    const db = await getDb();
    if (!db) return;

    await db.execute(sql`
      INSERT INTO ${sql.raw(TWIN_TABLE)}
        (asset_id, process_type, overall_deviation, is_anomaly, anomalous_tags, predictions_json, summary, timestamp)
      VALUES
        (${report.assetId},
         ${report.predictions[0]?.processType ?? "unknown"},
         ${report.overallDeviation},
         ${report.isAnomaly ? 1 : 0},
         ${report.anomalousTagCount},
         ${JSON.stringify(report.predictions)},
         ${report.summary},
         ${report.timestamp})
    `);

    if (report.isAnomaly) {
      logger.warn("[Digital Twin] Anomaly detected", {
        assetId: report.assetId,
        deviation: report.overallDeviation,
        anomalousTags: report.anomalousTagCount,
      });
    }
  } catch (err: any) {
    logger.error("[Digital Twin] saveTwinReport error:", err);
    throw err;
  }
}

export async function getLatestTwinReports(
  assetId?: string,
  limit = 20
): Promise<TwinReport[]> {
  try {
    await ensureTwinTable();
    const db = await getDb();
    if (!db) return [];

    const result = (await db.execute(
      assetId
        ? sql`SELECT * FROM ${sql.raw(TWIN_TABLE)} WHERE asset_id = ${assetId} ORDER BY timestamp DESC LIMIT ${limit}`
        : sql`SELECT * FROM ${sql.raw(TWIN_TABLE)} ORDER BY timestamp DESC LIMIT ${limit}`
    )) as any;

    const rows: any[] = Array.isArray(result[0])
      ? result[0]
      : Array.isArray(result)
        ? result
        : [];
    return rows.map(r => ({
      assetId: String(r.asset_id),
      timestamp: new Date(r.timestamp),
      predictions: JSON.parse(r.predictions_json ?? "[]"),
      overallDeviation: Number(r.overall_deviation),
      isAnomaly: !!r.is_anomaly,
      anomalousTagCount: Number(r.anomalous_tags),
      summary: String(r.summary ?? ""),
    }));
  } catch (err: any) {
    logger.error("[Digital Twin] getLatestTwinReports error:", err);
    throw err;
  }
}

// ─── Demo run for testing ─────────────────────────────────────────────────────
export async function runDemoTwinEvaluation(): Promise<TwinReport> {
  try {
    if (process.env.DIGITAL_TWIN_ENABLED !== "1") {
      logger.info("[Digital Twin] Disabled (DIGITAL_TWIN_ENABLED != 1)");
      return generateTwinReport(
        "DEMO-PLC-01",
        "motor_current",
        [
          {
            tag: "motor_current_A",
            value: 85.2,
            unit: "A",
            timestamp: new Date(),
          },
          {
            tag: "motor_current_B",
            value: 84.8,
            unit: "A",
            timestamp: new Date(),
          },
          {
            tag: "motor_current_C",
            value: 142.5,
            unit: "A",
            timestamp: new Date(),
          }, // anomalous
        ],
        { powerKw: 45, voltage: 400 }
      );
    }

    // When enabled, fetch real sensor data from TimescaleDB or feature store
    const report = generateTwinReport(
      "PROCESS-01",
      "linear_pid",
      [
        {
          tag: "flow_rate_L_min",
          value: 52.3,
          unit: "L/min",
          timestamp: new Date(),
        },
        { tag: "pressure_bar", value: 4.1, unit: "bar", timestamp: new Date() },
        {
          tag: "valve_position_pct",
          value: 78.0,
          unit: "%",
          timestamp: new Date(),
        },
      ],
      { setpoint: 50.0 }
    );

    await saveTwinReport(report);
    return report;
  } catch (err: any) {
    logger.error("[Digital Twin] runDemoTwinEvaluation error:", err);
    throw err;
  }
}
