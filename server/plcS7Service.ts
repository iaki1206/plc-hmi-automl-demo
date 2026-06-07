/**
 * OT Telemetry Service (fostă plcS7Service.ts)
 * ---------------------------------------------------------------------------
 * Generare/citire telemetrie pentru orice echipament OT — vendor-agnostic.
 * Folosește otDeviceRegistry pentru fingerprinting și generează telemetrie
 * realistă calibrată per vendor și clasă de dispozitiv.
 *
 * Compatibil cu: Siemens, Rockwell, Schneider, ABB, Honeywell, GE,
 *                Mitsubishi, Omron, Beckhoff, Phoenix Contact, Yokogawa, Emerson
 *
 * Când LIVE_DATA_ENABLED=1: se conectează via MQTT/OPC-UA (mqttAdapter.ts)
 * Când LIVE_DATA_ENABLED=0: generează telemetrie sintetică cu algoritm Welford
 */

import { logger } from "./logger";
import type {
  OtVendor,
  OtDeviceClass,
  OtProtocol,
  SecurityLevel,
  FingerprintResult,
} from "./otDeviceRegistry";
import { OT_DEVICE_REGISTRY } from "./otDeviceRegistry";

// ─── Tipuri universale de telemetrie ─────────────────────────────────────────

export interface OtMemoryRegion {
  region_id: string; // ex: "DB1", "MW100", "F0.0", "HR0"
  region_type:
    | "DataBlock"
    | "Marker"
    | "Input"
    | "Output"
    | "Retentive"
    | "Register"
    | "Coil";
  display_name: string; // ex: "Process Setpoints DB", "Safety Interlocks"
  memory_integrity_score: number; // 0.0 – 1.0
  statistical_deviation: number; // σ față de baseline
  z_score: number;
  checksum_valid: boolean;
  checksum: number;
  changed_words: number;
  region_size_words: number;
}

export interface OtSecurityEvent {
  level: "INFO" | "WARN" | "CRITICAL";
  code: string;
  message: string;
  timestamp_us: number;
}

export interface OtTelemetrySnapshot {
  timestamp: string;
  module_id: string; // "LMF-TR-v2"
  device_id: string; // Identificator unic al echipamentului
  device_ip: string;
  vendor: OtVendor;
  device_class: OtDeviceClass;
  model_family: string;
  platform_id: string; // ex: "Modicon M580 BMEP582040"
  protocols: OtProtocol[];
  iec62443_level: SecurityLevel;
  firmware_eol: boolean;

  // Telemetrie specifică dispozitivului
  cycle_time_ms: number;
  cycle_time_max_ms: number;
  memory_regions: OtMemoryRegion[];
  security_events: OtSecurityEvent[];

  self_diag: {
    wcet_max_us: number;
    skipped_slots: number;
    calibration_cycles_remaining: number;
    mode: "CALIBRATING" | "MONITORING" | "DEGRADED" | "SAFE_MODE";
  };
}

// ─── Algoritm Welford online (O(1) memorie) ───────────────────────────────────

interface WelfordState {
  n: number;
  mean: number;
  M2: number;
}

function welfordUpdate(s: WelfordState, x: number): WelfordState {
  const n = s.n + 1;
  const delta = x - s.mean;
  const mean = s.mean + delta / n;
  return { n, mean, M2: s.M2 + delta * (x - mean) };
}

function welfordStd(s: WelfordState): number {
  return s.n < 2 ? 0 : Math.sqrt(s.M2 / (s.n - 1));
}

// ─── CRC32 simplificat ────────────────────────────────────────────────────────

function fakeCrc32(seed: number, anomalous: boolean): number {
  let h = (0x811c9dc5 ^ (seed * 0x1000193)) >>> 0;
  if (anomalous) h = (h ^ (Date.now() & 0xffff)) >>> 0;
  return h;
}

// ─── State per dispozitiv ─────────────────────────────────────────────────────

const CALIBRATION_CYCLES = 150;

interface DeviceState {
  deviceId: string;
  calibrationCycles: number;
  regionWelford: Map<string, WelfordState>;
  cycleWelford: WelfordState;
  referenceChecksums: Map<string, number>;
  skippedSlots: number;
  wcetMaxUs: number;
  isSafeMode: boolean;
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
}

const deviceStates = new Map<string, DeviceState>();

function getOrCreate(
  deviceId: string,
  vendor: OtVendor,
  deviceClass: OtDeviceClass
): DeviceState {
  if (!deviceStates.has(deviceId)) {
    deviceStates.set(deviceId, {
      deviceId,
      calibrationCycles: CALIBRATION_CYCLES,
      regionWelford: new Map(),
      cycleWelford: { n: 0, mean: 10, M2: 0 },
      referenceChecksums: new Map(),
      skippedSlots: 0,
      wcetMaxUs: 0,
      isSafeMode: false,
      vendor,
      deviceClass,
    });
  }
  return deviceStates.get(deviceId)!;
}

// ─── Template-uri de regiuni per vendor/clasă ─────────────────────────────────

type RegionTemplate = Omit<
  OtMemoryRegion,
  | "memory_integrity_score"
  | "statistical_deviation"
  | "z_score"
  | "checksum_valid"
  | "checksum"
  | "changed_words"
>;

const REGION_TEMPLATES: Partial<Record<OtVendor, RegionTemplate[]>> & {
  DEFAULT: RegionTemplate[];
} = {
  // Siemens — DB-uri + Markeri
  Siemens: [
    {
      region_id: "DB1",
      region_type: "DataBlock",
      display_name: "Process Setpoints",
      region_size_words: 128,
    },
    {
      region_id: "DB10",
      region_type: "DataBlock",
      display_name: "Safety Interlocks",
      region_size_words: 64,
    },
    {
      region_id: "DB20",
      region_type: "DataBlock",
      display_name: "Motor Control",
      region_size_words: 256,
    },
    {
      region_id: "MB0",
      region_type: "Marker",
      display_name: "Status Flags",
      region_size_words: 32,
    },
  ],
  // Rockwell — File-uri (N, F, B, S)
  Rockwell: [
    {
      region_id: "N7:0",
      region_type: "Register",
      display_name: "Integer File N7",
      region_size_words: 100,
    },
    {
      region_id: "F8:0",
      region_type: "Register",
      display_name: "Float File F8",
      region_size_words: 50,
    },
    {
      region_id: "B3:0",
      region_type: "Coil",
      display_name: "Bit File B3",
      region_size_words: 10,
    },
    {
      region_id: "O:0",
      region_type: "Output",
      display_name: "Output Image",
      region_size_words: 16,
    },
  ],
  // Schneider Modicon — Holding Registers + Coils
  Schneider: [
    {
      region_id: "HR0",
      region_type: "Register",
      display_name: "Holding Registers 0-99",
      region_size_words: 100,
    },
    {
      region_id: "HR100",
      region_type: "Register",
      display_name: "Holding Registers 100-199",
      region_size_words: 100,
    },
    {
      region_id: "FC0",
      region_type: "Coil",
      display_name: "Output Coils",
      region_size_words: 16,
    },
    {
      region_id: "IR0",
      region_type: "Input",
      display_name: "Input Registers",
      region_size_words: 64,
    },
  ],
  // ABB AC500 — Similar Modbus + PROFINET
  ABB: [
    {
      region_id: "MW0",
      region_type: "Marker",
      display_name: "Memory Words 0-63",
      region_size_words: 64,
    },
    {
      region_id: "MW64",
      region_type: "Marker",
      display_name: "Memory Words 64-127",
      region_size_words: 64,
    },
    {
      region_id: "QW0",
      region_type: "Output",
      display_name: "Output Words",
      region_size_words: 32,
    },
    {
      region_id: "IW0",
      region_type: "Input",
      display_name: "Input Words",
      region_size_words: 32,
    },
  ],
  // Mitsubishi MELSEC — D-uri (Data) + M-uri (Markers)
  Mitsubishi: [
    {
      region_id: "D0",
      region_type: "DataBlock",
      display_name: "Data Register D0-D99",
      region_size_words: 100,
    },
    {
      region_id: "D100",
      region_type: "DataBlock",
      display_name: "Data Register D100-D199",
      region_size_words: 100,
    },
    {
      region_id: "M0",
      region_type: "Marker",
      display_name: "Internal Relay M0",
      region_size_words: 16,
    },
    {
      region_id: "Y0",
      region_type: "Output",
      display_name: "Output Y0",
      region_size_words: 8,
    },
  ],
  // Omron — DM Area + HR Area
  Omron: [
    {
      region_id: "DM000",
      region_type: "DataBlock",
      display_name: "DM Area 0-99",
      region_size_words: 100,
    },
    {
      region_id: "HR00",
      region_type: "Retentive",
      display_name: "HR Area (retentive)",
      region_size_words: 32,
    },
    {
      region_id: "CIO00",
      region_type: "Coil",
      display_name: "CIO Area",
      region_size_words: 16,
    },
    {
      region_id: "WR00",
      region_type: "Register",
      display_name: "Work Area",
      region_size_words: 32,
    },
  ],
  // Default (Beckhoff, Phoenix, Honeywell, GE, etc.)
  DEFAULT: [
    {
      region_id: "REG0",
      region_type: "Register",
      display_name: "Control Registers",
      region_size_words: 100,
    },
    {
      region_id: "REG1",
      region_type: "Register",
      display_name: "Status Registers",
      region_size_words: 64,
    },
    {
      region_id: "OUT0",
      region_type: "Output",
      display_name: "Output Image",
      region_size_words: 32,
    },
    {
      region_id: "IN0",
      region_type: "Input",
      display_name: "Input Image",
      region_size_words: 32,
    },
  ],
};

function getRegionTemplates(vendor: OtVendor): RegionTemplate[] {
  return REGION_TEMPLATES[vendor] ?? REGION_TEMPLATES.DEFAULT;
}

// Timp de ciclu nominal per clasă de dispozitiv
const NOMINAL_CYCLE_MS: Partial<Record<OtDeviceClass, number>> = {
  PLC: 10,
  Safety: 5,
  DCS: 100,
  RTU: 500,
  HMI: 200,
  Gateway: 50,
};

// ─── Generator telemetrie sintetică ──────────────────────────────────────────

const DEVICE_PROFILES: Record<string, string> = {};
for (const p of OT_DEVICE_REGISTRY) {
  DEVICE_PROFILES[`${p.vendor}_${p.deviceClass}`] = p.modelFamily;
}

export function generateOtSnapshot(opts: {
  deviceId: string;
  deviceIp: string;
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
  modelFamily: string;
  protocols: OtProtocol[];
  iec62443Level: SecurityLevel;
  firmwareEol: boolean;
}): OtTelemetrySnapshot {
  const tickStart = Date.now();
  const state = getOrCreate(opts.deviceId, opts.vendor, opts.deviceClass);
  const isCalibrating = state.calibrationCycles > 0;

  // Probabilitate anomalie: 3% normal, mai mare pe echipamente EoL și SL0
  const anomalyBase = opts.firmwareEol
    ? 0.08
    : opts.iec62443Level === "SL0"
      ? 0.05
      : 0.03;
  const anomalyRoll = Math.random();
  const isAnomaly = !isCalibrating && anomalyRoll < anomalyBase;
  const isMinorDrift =
    !isCalibrating && !isAnomaly && anomalyRoll < anomalyBase * 3;

  // Timp de ciclu
  const nominalMs = NOMINAL_CYCLE_MS[opts.deviceClass] ?? 10;
  const rawCycle =
    nominalMs +
    (Math.random() - 0.5) * nominalMs * 0.12 +
    (isAnomaly ? nominalMs * 0.45 : 0);
  state.cycleWelford = welfordUpdate(state.cycleWelford, rawCycle);

  // Regiuni de memorie
  const templates = getRegionTemplates(opts.vendor);
  const memory_regions: OtMemoryRegion[] = templates.map((tmpl, idx) => {
    if (!state.regionWelford.has(tmpl.region_id)) {
      state.regionWelford.set(tmpl.region_id, { n: 0, mean: 0.975, M2: 0 });
    }

    const anomalyOnRegion = isAnomaly && idx < 2;
    const driftOnRegion = isMinorDrift && idx === 2;

    const rawIntegrity = anomalyOnRegion
      ? 0.58 + Math.random() * 0.18
      : driftOnRegion
        ? 0.86 + Math.random() * 0.08
        : 0.96 + Math.random() * 0.035;

    const ws = state.regionWelford.get(tmpl.region_id)!;
    state.regionWelford.set(tmpl.region_id, welfordUpdate(ws, rawIntegrity));
    const updatedWs = state.regionWelford.get(tmpl.region_id)!;
    const std = welfordStd(updatedWs);
    const z = std > 0 ? Math.abs(rawIntegrity - updatedWs.mean) / std : 0;

    const seed = tmpl.region_id.charCodeAt(0) * 31 + idx;
    const currentChecksum = fakeCrc32(seed, anomalyOnRegion);
    if (!state.referenceChecksums.has(tmpl.region_id)) {
      state.referenceChecksums.set(tmpl.region_id, currentChecksum);
    }
    const refChecksum = state.referenceChecksums.get(tmpl.region_id)!;
    const checksumValid = currentChecksum === refChecksum;
    const changedWords = checksumValid ? 0 : Math.floor(Math.random() * 10) + 1;

    // Actualizăm referința pentru regiunile normale
    if (!anomalyOnRegion && !driftOnRegion && !isCalibrating) {
      state.referenceChecksums.set(tmpl.region_id, currentChecksum);
    }

    return {
      ...tmpl,
      memory_integrity_score: Math.round(rawIntegrity * 10000) / 10000,
      statistical_deviation: Math.round(std * 10000) / 10000,
      z_score: Math.round(z * 100) / 100,
      checksum_valid: checksumValid,
      checksum: currentChecksum,
      changed_words: changedWords,
    };
  });

  // Evenimente de securitate
  const security_events: OtSecurityEvent[] = [];
  if (isAnomaly) {
    security_events.push({
      level: "CRITICAL",
      code: "MEM-001",
      message: `${templates[0].region_id} checksum mismatch — ${memory_regions[0].changed_words} words modified (integrity: ${(memory_regions[0].memory_integrity_score * 100).toFixed(1)}%)`,
      timestamp_us: Date.now() * 1000,
    });
    if (opts.firmwareEol) {
      security_events.push({
        level: "CRITICAL",
        code: "FW-EoL",
        message: `Device firmware is End-of-Life — no security patches available`,
        timestamp_us: Date.now() * 1000 + 50,
      });
    }
  } else if (isMinorDrift) {
    security_events.push({
      level: "WARN",
      code: "STAT-003",
      message: `${templates[2].region_id} statistical deviation elevated: z=${memory_regions[2].z_score.toFixed(2)}σ`,
      timestamp_us: Date.now() * 1000,
    });
  } else {
    security_events.push({
      level: "INFO",
      code: "MEM-OK",
      message: `All ${templates.length} memory regions verified — checksums valid`,
      timestamp_us: Date.now() * 1000,
    });
  }

  if (state.calibrationCycles > 0) state.calibrationCycles--;

  const wcetUs = (Date.now() - tickStart) * 1000;
  state.wcetMaxUs = Math.max(state.wcetMaxUs, wcetUs);

  const mode = state.isSafeMode
    ? "SAFE_MODE"
    : state.calibrationCycles > 0
      ? "CALIBRATING"
      : state.wcetMaxUs > 4000
        ? "DEGRADED"
        : "MONITORING";

  return {
    timestamp: new Date().toISOString(),
    module_id: "LMF-TR-v2",
    device_id: opts.deviceId,
    device_ip: opts.deviceIp,
    vendor: opts.vendor,
    device_class: opts.deviceClass,
    model_family: opts.modelFamily,
    platform_id: opts.modelFamily,
    protocols: opts.protocols,
    iec62443_level: opts.iec62443Level,
    firmware_eol: opts.firmwareEol,
    cycle_time_ms: Math.round(rawCycle * 100) / 100,
    cycle_time_max_ms:
      Math.round(Math.max(rawCycle, nominalMs * 1.5) * 100) / 100,
    memory_regions,
    security_events,
    self_diag: {
      wcet_max_us: state.wcetMaxUs,
      skipped_slots: state.skippedSlots,
      calibration_cycles_remaining: state.calibrationCycles,
      mode,
    },
  };
}

// ─── SafetyCmd ────────────────────────────────────────────────────────────────

export type SafetyCommandType =
  | "RECALIBRATE"
  | "FORCE_SAFE_MODE"
  | "RESUME_NORMAL"
  | "EXPORT_SNAPSHOT";

export function executeSafetyCommand(
  deviceId: string,
  command: SafetyCommandType
): boolean {
  const state = deviceStates.get(deviceId);
  if (!state) {
    logger.warn("[OT Service] SafetyCmd for unknown device", {
      deviceId,
      command,
    });
    return false;
  }

  switch (command) {
    case "RECALIBRATE":
      state.calibrationCycles = CALIBRATION_CYCLES;
      state.regionWelford.clear();
      state.referenceChecksums.clear();
      logger.info("[OT Service] Recalibration started", { deviceId });
      return true;
    case "FORCE_SAFE_MODE":
      state.isSafeMode = true;
      logger.warn("[OT Service] SAFE MODE activated", { deviceId });
      return true;
    case "RESUME_NORMAL":
      state.isSafeMode = false;
      return true;
    default:
      return false;
  }
}

// ─── Catalog de dispozitive configurate ──────────────────────────────────────

export interface OtDeviceConfig {
  deviceId: string;
  deviceIp: string;
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
  modelFamily: string;
  protocols: OtProtocol[];
  iec62443Level: SecurityLevel;
  firmwareEol: boolean;
}

/**
 * Returnează lista de dispozitive din env sau un set demo.
 * Format env: OT_DEVICES=S7-1500-01:192.168.1.10:Siemens:PLC,M340-01:192.168.1.11:Schneider:PLC
 */
export function getConfiguredDevices(): OtDeviceConfig[] {
  const envStr = process.env.OT_DEVICES;
  if (envStr) {
    const parsed: OtDeviceConfig[] = [];
    for (const entry of envStr.split(",")) {
      const [deviceId, deviceIp, vendor, deviceClass] = entry.split(":");
      if (!deviceId || !deviceIp || !vendor) continue;
      const profile = OT_DEVICE_REGISTRY.find(
        p =>
          p.vendor === vendor &&
          (deviceClass ? p.deviceClass === deviceClass : true)
      );
      parsed.push({
        deviceId: deviceId.trim(),
        deviceIp: deviceIp.trim(),
        vendor: (vendor.trim() as OtVendor) ?? "Unknown",
        deviceClass: (deviceClass?.trim() as OtDeviceClass) ?? "PLC",
        modelFamily: profile?.modelFamily ?? "Unknown",
        protocols: profile?.protocols ?? ["Modbus_TCP"],
        iec62443Level: profile?.iec62443Level ?? "SL1",
        firmwareEol: profile?.firmwareEol ?? false,
      });
    }
    if (parsed.length > 0) return parsed;
  }

  // Catalog demo — 6 dispozitive, 5 vendori diferiți
  return [
    {
      deviceId: "S7-1500-01",
      deviceIp: "192.168.1.10",
      vendor: "Siemens",
      deviceClass: "PLC",
      modelFamily: "S7-1500",
      protocols: ["S7comm", "PROFINET", "OPC_UA"],
      iec62443Level: "SL2",
      firmwareEol: false,
    },
    {
      deviceId: "CL-5580-01",
      deviceIp: "192.168.1.11",
      vendor: "Rockwell",
      deviceClass: "PLC",
      modelFamily: "ControlLogix",
      protocols: ["EtherNet_IP"],
      iec62443Level: "SL2",
      firmwareEol: false,
    },
    {
      deviceId: "M340-01",
      deviceIp: "192.168.1.12",
      vendor: "Schneider",
      deviceClass: "PLC",
      modelFamily: "Modicon M340",
      protocols: ["Modbus_TCP", "EtherNet_IP"],
      iec62443Level: "SL1",
      firmwareEol: false,
    },
    {
      deviceId: "AC500-01",
      deviceIp: "192.168.1.13",
      vendor: "ABB",
      deviceClass: "PLC",
      modelFamily: "AC500",
      protocols: ["Modbus_TCP", "PROFINET"],
      iec62443Level: "SL2",
      firmwareEol: false,
    },
    {
      deviceId: "RTU560-01",
      deviceIp: "192.168.1.20",
      vendor: "ABB",
      deviceClass: "RTU",
      modelFamily: "RTU560",
      protocols: ["IEC_60870_5_104", "DNP3"],
      iec62443Level: "SL2",
      firmwareEol: false,
    },
    {
      deviceId: "SCADA-PACK-01",
      deviceIp: "192.168.1.21",
      vendor: "Schneider",
      deviceClass: "RTU",
      modelFamily: "SCADAPack",
      protocols: ["DNP3", "Modbus_TCP"],
      iec62443Level: "SL1",
      firmwareEol: false,
    },
    {
      deviceId: "GOT2000-01",
      deviceIp: "192.168.1.30",
      vendor: "Mitsubishi",
      deviceClass: "HMI",
      modelFamily: "GOT2000 / GOT Series",
      protocols: ["MC_Protocol"],
      iec62443Level: "SL1",
      firmwareEol: false,
    },
    {
      deviceId: "MODICON-Q-01",
      deviceIp: "192.168.1.31",
      vendor: "Schneider",
      deviceClass: "PLC",
      modelFamily: "Modicon Quantum",
      protocols: ["Modbus_TCP"],
      iec62443Level: "SL0",
      firmwareEol: true,
    },
  ];
}
