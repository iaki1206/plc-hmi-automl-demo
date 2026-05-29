/**
 * OT Vendor Threshold Calibrator
 * ---------------------------------------------------------------------------
 * Calculează pragul adaptiv de detecție anomalii per echipament OT,
 * bazat pe:
 *   - Scorul F1 al modelului LSTM antrenat
 *   - Nivelul IEC 62443 al echipamentului (din otDeviceRegistry)
 *   - equipment_noise_factor (calibrat automat din istoricul Welford)
 *   - Clasa de dispozitiv (Safety controllers au toleranță zero)
 *
 * Formula adaptivă (derivată din arhitectura LMF-TR):
 *   threshold = base_F1 × sl_multiplier × (1 / equipment_noise_factor) × class_penalty
 *
 * Env:
 *   LSTM_F1_SCORE           — F1 al modelului LSTM (ex: "0.937")
 *   LSTM_ACCURACY           — Accuracy (ex: "0.945")
 *   ENSEMBLE_THRESHOLD      — Override global (dacă setat, ignoră calibrarea)
 */

import type { SecurityLevel, OtDeviceClass } from "../otDeviceRegistry";

// ─── State calibrare per echipament ──────────────────────────────────────────

export interface DeviceCalibration {
  deviceId: string;
  vendorSlMultiplier: number;      // Factor bazat pe nivelul IEC 62443
  equipmentNoiseFactor: number;    // Calculat din istoricul Welford (1.0 = echipament stabil)
  classPenalty: number;            // Safety < PLC < HMI < RTU (toleranță crescătoare)
  baseF1: number;                  // F1 al modelului LSTM antrenat
  computedThreshold: number;       // Pragul final calculat
  computedAt: string;
}

const calibrationStore = new Map<string, DeviceCalibration>();
const overridesStore = new Map<string, number>(); // deviceId -> threshold

export function setMemoryOverride(deviceId: string, threshold: number | null): void {
  if (threshold === null) {
    overridesStore.delete(deviceId);
  } else {
    overridesStore.set(deviceId, threshold);
  }
}

// ─── Configurare modele antrenate ─────────────────────────────────────────────

export interface TrainedModelMetrics {
  modelType: "LSTM" | "IsolationForest" | "TimeSeries" | "Signature";
  f1Score: number;          // 0.0 – 1.0
  accuracy: number;         // 0.0 – 1.0
  precision?: number;
  recall?: number;
  aucRoc?: number;
  trainedAt?: string;
  datasetId?: number;
  recordCount?: number;
  attackEvents?: number;
}

// Registry modele antrenate — actualizat la fiecare run
const trainedModels: Map<string, TrainedModelMetrics> = new Map([
  ["LSTM", {
    modelType: "LSTM",
    f1Score:   parseFloat(process.env.LSTM_F1_SCORE  ?? "0.937"),
    accuracy:  parseFloat(process.env.LSTM_ACCURACY  ?? "0.945"),
    trainedAt: new Date().toISOString(),
  }],
]);

export function registerTrainedModel(metrics: TrainedModelMetrics): void {
  trainedModels.set(metrics.modelType, metrics);
}

export function getTrainedModel(type: TrainedModelMetrics["modelType"]): TrainedModelMetrics | null {
  return trainedModels.get(type) ?? null;
}

// ─── Mapare IEC 62443 → multiplicator ────────────────────────────────────────

/**
 * SL mai ridicat = echipament mai robust = prag mai strict (multiplicator < 1)
 * SL0 = nicio securitate = prag relaxat (detectăm mai multe)
 */
const SL_MULTIPLIER: Record<SecurityLevel, number> = {
  SL0: 0.70,   // Echipament fără securitate — prag foarte scăzut (alertă agresivă)
  SL1: 0.80,   // Protecție de bază
  SL2: 0.90,   // Standard industrial (cel mai comun)
  SL3: 0.95,   // High-security
  SL4: 0.98,   // Critical infrastructure — prag maxim înainte de over-detection
};

/**
 * Clasa dispozitivului modifică toleranța:
 * Safety = zero toleranță (orice deviație = alertă)
 * HMI/Historian = toleranță mai mare (mai mult zgomot UI)
 */
const CLASS_PENALTY: Record<OtDeviceClass, number> = {
  Safety:     0.60,   // Cel mai strict — falsurile pozitive sunt acceptabile
  PLC:        0.75,
  RTU:        0.80,
  DCS:        0.82,
  Gateway:    0.88,
  Switch:     0.90,
  HMI:        0.93,
  Historian:  0.95,
  Unknown:    0.85,
};

// ─── Noise factor din istoricul Welford ──────────────────────────────────────

/**
 * Estimează equipment_noise_factor din deviația standard observată
 * per echipament (din plcS7Service.ts / otTelemetryService.ts).
 *
 * Factor > 1: echipament zgomotos (prag relaxat)
 * Factor = 1: echipament stabil (prag nominal)
 * Factor < 1: echipament extrem de stabil (prag mai strict)
 */
export function computeNoiseFactor(observedStdDev: number): number {
  // Referință: σ = 0.02 = echipament industrial stabil tipic
  const REFERENCE_STD = 0.02;
  const ratio = observedStdDev / REFERENCE_STD;

  if (ratio < 0.5)  return 0.85;  // Extrem de stabil → prag mai strict
  if (ratio < 1.0)  return 1.00;  // Normal stabil
  if (ratio < 2.0)  return 1.30;  // Ușor zgomotos (echipament uzat / mediu vibrant)
  if (ratio < 4.0)  return 1.80;  // Zgomotos (toleranță crescută)
  return 2.50;                     // Foarte zgomotos (mediu industrial sever)
}

// ─── Calcul prag adaptiv ──────────────────────────────────────────────────────

export interface ThresholdCalcInput {
  deviceId: string;
  iec62443Level: SecurityLevel;
  deviceClass: OtDeviceClass;
  observedStdDev?: number;       // Din Welford state al echipamentului
  firmwareEol?: boolean;          // EoL → prag mai scăzut (mai alert)
  modelOverride?: "LSTM" | "IsolationForest" | "TimeSeries";
}

export function computeAdaptiveThreshold(input: ThresholdCalcInput): DeviceCalibration {
  const lstmMetrics = getTrainedModel(input.modelOverride ?? "LSTM");
  const baseF1 = lstmMetrics?.f1Score ?? 0.937;

  const slMult       = SL_MULTIPLIER[input.iec62443Level] ?? 0.85;
  const classPenalty = CLASS_PENALTY[input.deviceClass] ?? 0.85;
  const noiseFactor  = computeNoiseFactor(input.observedStdDev ?? 0.02);

  // Formula principală: threshold = F1 × SL_mult × class_penalty / noise_factor
  let threshold = baseF1 * slMult * classPenalty / noiseFactor;

  // EoL penalty: reducem pragul cu 15% (alertăm mai agresiv)
  if (input.firmwareEol) threshold *= 0.85;

  // Clamp: 0.35 – 0.92 (sub 0.35 = prea zgomotos; peste 0.92 = aproape nimic nu trece)
  threshold = Math.max(0.35, Math.min(0.92, threshold));

  const calibration: DeviceCalibration = {
    deviceId:              input.deviceId,
    vendorSlMultiplier:    slMult,
    equipmentNoiseFactor:  noiseFactor,
    classPenalty,
    baseF1,
    computedThreshold:     Math.round(threshold * 1000) / 1000,
    computedAt:            new Date().toISOString(),
  };

  calibrationStore.set(input.deviceId, calibration);
  return calibration;
}

// ─── API publică ──────────────────────────────────────────────────────────────

export function getThreshold(deviceId: string): number {
  const override = overridesStore.get(deviceId);
  if (override !== undefined) return override;
  
  const cal = calibrationStore.get(deviceId);
  if (cal) return cal.computedThreshold;
  // Fallback la variabila de mediu sau default
  return parseFloat(process.env.ENSEMBLE_THRESHOLD ?? "0.60");
}

export function getCalibration(deviceId: string): DeviceCalibration | null {
  return calibrationStore.get(deviceId) ?? null;
}

export function getAllCalibrations(): DeviceCalibration[] {
  return Array.from(calibrationStore.values());
}

/**
 * Re-calibrează toate dispozitivele configurate.
 * Se apelează: la startup, după training, sau periodic.
 */
export function recalibrateAll(devices: Array<{
  deviceId: string;
  iec62443Level: SecurityLevel;
  deviceClass: OtDeviceClass;
  firmwareEol?: boolean;
  observedStdDev?: number;
}>): DeviceCalibration[] {
  return devices.map(d => computeAdaptiveThreshold(d));
}

/**
 * Explică de ce pragul a fost calculat la valoarea dată (pentru UI/audit).
 */
export function explainThreshold(deviceId: string): string {
  const override = overridesStore.get(deviceId);
  const cal = calibrationStore.get(deviceId);
  
  if (override !== undefined) {
    return `Device: ${deviceId}\nManual user override applied.\n─────────────────────────\nActive threshold: ${(override * 100).toFixed(1)}%`;
  }
  
  if (!cal) return `Device ${deviceId} not calibrated — using global default ${process.env.ENSEMBLE_THRESHOLD ?? "0.60"}`;

  const lines = [
    `Device: ${deviceId}`,
    `Base F1 (LSTM): ${(cal.baseF1 * 100).toFixed(1)}%`,
    `IEC 62443 SL multiplier: ×${cal.vendorSlMultiplier}`,
    `Device class penalty: ×${cal.classPenalty}`,
    `Equipment noise factor: ÷${cal.equipmentNoiseFactor}`,
    `─────────────────────────`,
    `Computed threshold: ${(cal.computedThreshold * 100).toFixed(1)}%`,
    `Calibrated at: ${cal.computedAt}`,
  ];
  return lines.join("\n");
}
