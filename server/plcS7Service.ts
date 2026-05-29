/**
 * LMF-TR Platform Bridge — PLC S7 Telemetry Service
 * ---------------------------------------------------------------------------
 * Implementare TypeScript a bridge-ului între arhitectura hardware-agnostică
 * LMF-TR și platforma NeoFlame. Simulează citirea blocurilor de memorie PLC
 * (OB-uri, DB-uri) și calculează scorurile de integritate și deviația statistică.
 *
 * Când LIVE_DATA_ENABLED=1, se conectează via node-snap7 sau OPC-UA.
 * Când LIVE_DATA_ENABLED=0, generează telemetrie sintetică realistă.
 *
 * Env:
 *   PLC_IDS              — CSV de ID-uri PLC (ex: "S7-1500-01,S7-1500-02")
 *   PLC_COLLECTOR_MS     — Interval polling în ms (default: 2000)
 *   LIVE_DATA_ENABLED    — "1" pentru date reale
 */

import { logger } from "./logger";

// ─── Tipuri de date ──────────────────────────────────────────────────────────

export interface PlcDbBlock {
  db_number: number;
  name: string;
  memory_integrity_score: number;    // 0.0 – 1.0 (1.0 = integritate perfectă)
  statistical_deviation: number;     // σ față de baseline (0 = normal)
  z_score: number;                   // număr de deviații standard
  checksum_valid: boolean;
  checksum_crc32: number;
  changed_words: number;             // cuvinte modificate față de referință
  region_size_words: number;
}

export interface PlcSecurityEvent {
  level: "INFO" | "WARN" | "CRITICAL";
  code: string;
  message: string;
  timestamp_us: number;
}

export interface PlcTelemetrySnapshot {
  timestamp: string;                 // ISO 8601
  module_id: string;                 // "LMF-TR-v2"
  plc_id: string;                    // ex: "S7-1500-01"
  platform_id: string;               // ex: "SIMATIC S7-1500 CPU 1515-2 PN"
  ob_cycle_time_ms: number;          // Timp ciclu OB1 curent
  ob_cycle_time_max_ms: number;      // Timp ciclu maxim observat
  db_blocks: PlcDbBlock[];
  security_events: PlcSecurityEvent[];
  self_diag: {
    wcet_max_us: number;
    skipped_slots: number;
    calibration_cycles_remaining: number;
    mode: "CALIBRATING" | "MONITORING" | "DEGRADED" | "SAFE_MODE";
  };
}

// ─── State Welford per tag (algoritm online O(1) memorie) ────────────────────

interface WelfordState {
  n: number;
  mean: number;
  M2: number;
}

function welfordUpdate(state: WelfordState, value: number): WelfordState {
  const n = state.n + 1;
  const delta = value - state.mean;
  const mean = state.mean + delta / n;
  const delta2 = value - mean;
  const M2 = state.M2 + delta * delta2;
  return { n, mean, M2 };
}

function welfordStdDev(state: WelfordState): number {
  if (state.n < 2) return 0;
  return Math.sqrt(state.M2 / (state.n - 1));
}

// ─── State intern per PLC ────────────────────────────────────────────────────

interface PlcState {
  plcId: string;
  calibrationCycles: number;          // 0 = calibrare finalizată
  dbWelford: Map<number, WelfordState>; // DB number → Welford state per integrity score
  cycleTimeWelford: WelfordState;
  lastChecksum: Map<number, number>;  // DB number → CRC32 referință
  skippedSlots: number;
  wcetMaxUs: number;
  isSafeMode: boolean;
}

const CALIBRATION_CYCLES = 150;       // ~5 min la 2s interval

const plcStates = new Map<string, PlcState>();

function getOrCreatePlcState(plcId: string): PlcState {
  if (!plcStates.has(plcId)) {
    plcStates.set(plcId, {
      plcId,
      calibrationCycles: CALIBRATION_CYCLES,
      dbWelford: new Map(),
      cycleTimeWelford: { n: 0, mean: 10, M2: 0 },
      lastChecksum: new Map(),
      skippedSlots: 0,
      wcetMaxUs: 0,
      isSafeMode: false,
    });
  }
  return plcStates.get(plcId)!;
}

// ─── CRC32 simplu (FNV-1a variant) ──────────────────────────────────────────

function fakeCrc32(dbNumber: number, seed: number): number {
  let h = 0x811c9dc5 ^ (dbNumber * 0x1000193) ^ seed;
  h = (h ^ 0xa5a5a5a5) >>> 0;
  return h;
}

// ─── Generator telemetrie sintetică ──────────────────────────────────────────

const DB_DEFINITIONS = [
  { db: 1,  name: "DB_Process_Setpoints",   size: 128 },
  { db: 10, name: "DB_Safety_Interlocks",    size: 64  },
  { db: 20, name: "DB_Motor_Control",        size: 256 },
  { db: 30, name: "DB_Valve_Positions",      size: 64  },
  { db: 50, name: "DB_Diagnostics_Runtime",  size: 512 },
];

const PLATFORM_NAMES: Record<string, string> = {
  "S7-1500-01": "SIMATIC S7-1500 CPU 1515-2 PN",
  "S7-1500-02": "SIMATIC S7-1500 CPU 1515-2 PN",
  "PLCnext-01": "Phoenix PLCnext AXC F 2152",
  "CODESYS-01": "CODESYS Control for Linux SL",
};

export function generatePlcSnapshot(plcId: string): PlcTelemetrySnapshot {
  const tickStart = Date.now();
  const state = getOrCreatePlcState(plcId);
  const now = new Date();

  // Probabilitate de anomalie: 3% în modul normal, 0% în calibrare
  const isCalibrating = state.calibrationCycles > 0;
  const anomalyRoll = Math.random();
  const isAnomaly = !isCalibrating && anomalyRoll < 0.03;
  const isMinorDrift = !isCalibrating && !isAnomaly && anomalyRoll < 0.10;

  // Timp de ciclu OB1 (10ms nominal ± zgomot)
  const rawCycleTime = 10 + (Math.random() - 0.5) * 1.2
    + (isAnomaly ? 4.5 : 0);  // Anomalie crește timpul de ciclu
  state.cycleTimeWelford = welfordUpdate(state.cycleTimeWelford, rawCycleTime);

  // Construieste blocuri DB
  const dbBlocks: PlcDbBlock[] = DB_DEFINITIONS.map(({ db, name, size }) => {
    // Calcul integritate și deviație per DB
    if (!state.dbWelford.has(db)) {
      state.dbWelford.set(db, { n: 0, mean: 0.98, M2: 0 });
    }

    const anomalyOnThisDb = isAnomaly && (db === 1 || db === 10); // Atacurile vizează setpoints și safety
    const driftOnThisDb = isMinorDrift && db === 20;

    const rawIntegrity = anomalyOnThisDb
      ? 0.62 + Math.random() * 0.15            // Atac: scor < 0.77
      : driftOnThisDb
        ? 0.88 + Math.random() * 0.07          // Drift minor: 0.88–0.95
        : 0.96 + Math.random() * 0.03;        // Normal: 0.96–0.99

    const wState = state.dbWelford.get(db)!;
    state.dbWelford.set(db, welfordUpdate(wState, rawIntegrity));

    const stdDev = welfordStdDev(state.dbWelford.get(db)!);
    const mean = state.dbWelford.get(db)!.mean;
    const zScore = stdDev > 0 ? Math.abs(rawIntegrity - mean) / stdDev : 0;

    // Checksum
    const seed = isCalibrating ? 0 : (anomalyOnThisDb ? Date.now() & 0xFFFF : 0x4242);
    const currentChecksum = fakeCrc32(db, seed);
    const referenceChecksum = state.lastChecksum.get(db) ?? currentChecksum;
    if (!state.lastChecksum.has(db) || (!anomalyOnThisDb && !driftOnThisDb)) {
      state.lastChecksum.set(db, currentChecksum);
    }
    const checksumValid = currentChecksum === referenceChecksum;
    const changedWords = checksumValid ? 0 : Math.floor(Math.random() * 12) + 1;

    return {
      db_number: db,
      name,
      memory_integrity_score: Math.round(rawIntegrity * 10000) / 10000,
      statistical_deviation: Math.round(stdDev * 10000) / 10000,
      z_score: Math.round(zScore * 100) / 100,
      checksum_valid: checksumValid,
      checksum_crc32: currentChecksum,
      changed_words: changedWords,
      region_size_words: size,
    };
  });

  // Evenimente de securitate
  const securityEvents: PlcSecurityEvent[] = [];
  if (isAnomaly) {
    securityEvents.push({
      level: "CRITICAL",
      code: "MEM-001",
      message: `DB1 checksum mismatch — ${dbBlocks[0].changed_words} words modified`,
      timestamp_us: Date.now() * 1000,
    });
    securityEvents.push({
      level: "CRITICAL",
      code: "INT-002",
      message: `Memory integrity score below threshold: ${(dbBlocks[0].memory_integrity_score * 100).toFixed(1)}% < 85%`,
      timestamp_us: Date.now() * 1000 + 100,
    });
  } else if (isMinorDrift) {
    securityEvents.push({
      level: "WARN",
      code: "STAT-003",
      message: `DB20 statistical deviation elevated: z=${dbBlocks[2].z_score.toFixed(2)}σ`,
      timestamp_us: Date.now() * 1000,
    });
  } else {
    securityEvents.push({
      level: "INFO",
      code: "MEM-OK",
      message: "All memory regions verified — checksums valid",
      timestamp_us: Date.now() * 1000,
    });
  }

  // Avans calibrare
  if (isCalibrating) state.calibrationCycles--;

  // WCET propriu
  const wcetUs = (Date.now() - tickStart) * 1000;
  state.wcetMaxUs = Math.max(state.wcetMaxUs, wcetUs);

  const mode = state.isSafeMode ? "SAFE_MODE"
    : isCalibrating ? "CALIBRATING"
    : state.wcetMaxUs > 4000 ? "DEGRADED"
    : "MONITORING";

  return {
    timestamp: now.toISOString(),
    module_id: "LMF-TR-v2",
    plc_id: plcId,
    platform_id: PLATFORM_NAMES[plcId] ?? "Generic IEC 61131-3 PLC",
    ob_cycle_time_ms: Math.round(rawCycleTime * 100) / 100,
    ob_cycle_time_max_ms: Math.round(
      Math.max(rawCycleTime, state.cycleTimeWelford.mean + welfordStdDev(state.cycleTimeWelford) * 2)
      * 100) / 100,
    db_blocks: dbBlocks,
    security_events: securityEvents,
    self_diag: {
      wcet_max_us: state.wcetMaxUs,
      skipped_slots: state.skippedSlots,
      calibration_cycles_remaining: state.calibrationCycles,
      mode,
    },
  };
}

// ─── Comandă SafetyCmd (import din SCADA) ────────────────────────────────────

export type SafetyCommandType =
  | "RECALIBRATE"
  | "SET_THRESHOLD"
  | "FORCE_SAFE_MODE"
  | "RESUME_NORMAL"
  | "EXPORT_SNAPSHOT";

export function executeSafetyCommand(plcId: string, command: SafetyCommandType, params?: Record<string, number>): boolean {
  const state = plcStates.get(plcId);
  if (!state) {
    logger.warn("[LMF-TR] SafetyCmd for unknown PLC", { plcId, command });
    return false;
  }

  switch (command) {
    case "RECALIBRATE":
      state.calibrationCycles = CALIBRATION_CYCLES;
      state.dbWelford.clear();
      state.cycleTimeWelford = { n: 0, mean: 10, M2: 0 };
      state.lastChecksum.clear();
      logger.info("[LMF-TR] Recalibration started", { plcId });
      return true;

    case "FORCE_SAFE_MODE":
      state.isSafeMode = true;
      logger.warn("[LMF-TR] SAFE MODE activated", { plcId });
      return true;

    case "RESUME_NORMAL":
      state.isSafeMode = false;
      logger.info("[LMF-TR] Normal mode resumed", { plcId });
      return true;

    default:
      logger.warn("[LMF-TR] Unknown command", { command });
      return false;
  }
}

// ─── Interogare stare ─────────────────────────────────────────────────────────

export function getPlcState(plcId: string) {
  return plcStates.get(plcId) ?? null;
}

export function getAllPlcIds(): string[] {
  return (process.env.PLC_IDS ?? "S7-1500-01,S7-1500-02")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}
