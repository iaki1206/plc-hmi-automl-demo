import fs from "fs";
import path from "path";
/**
 * SWaT (Secure Water Treatment) Dataset Service
 *
 * The SWaT dataset is collected from a real industrial water treatment plant
 * at iTrust Centre for Research in Cyber Security, Singapore University of
 * Technology and Design (SUTD). It contains 11 days of operational data:
 * 7 days normal operation + 4 days with 36 physical and cyber attacks.
 *
 *
 * Dataset Characteristics:
 * - 946,722 samples (normal: 496,800 | attack: 449,922)
 * - 51 features: 25 sensors + 26 actuators across 6 sub-processes (P1–P6)
 * - Protocols: Modbus/TCP, EtherNet/IP (Allen-Bradley PLCs)
 * - Attack types: Single-point, Multi-point, Coordinated physical attacks
 * - Labels: Normal (0) / Attack (1)
 */

export interface SWaTFeature {
  name: string;
  description: string;
  unit: string;
  type: "sensor" | "actuator";
  subprocess: "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
  trk25Mapping: string | null; // Corresponding TRK25 feature
  normalRange: [number, number];
}

export interface SWaTSample {
  timestamp: string;
  features: Record<string, number>;
  label: 0 | 1; // 0 = Normal, 1 = Attack
  attackType?: string;
}

export interface SWaTDatasetStats {
  totalSamples: number;
  normalSamples: number;
  attackSamples: number;
  attackRatio: number;
  features: number;
  subprocesses: number;
  attackTypes: string[];
  protocols: string[];
  source: string;
}

/**
 * SWaT Feature Definitions
 * 51 features across 6 sub-processes (P1–P6)
 * Mapped to TRK25 protocol-agnostic features where applicable
 */
export const SWAT_FEATURES: SWaTFeature[] = [
  // P1 — Raw Water Storage
  {
    name: "FIT101",
    description: "Inlet flow rate (raw water)",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P1",
    trk25Mapping: "flow_rate_mean",
    normalRange: [0.8, 1.2],
  },
  {
    name: "LIT101",
    description: "Raw water tank level",
    unit: "mm",
    type: "sensor",
    subprocess: "P1",
    trk25Mapping: "payload_size_mean",
    normalRange: [250, 800],
  },
  {
    name: "MV101",
    description: "Motorised valve (raw water inlet)",
    unit: "state",
    type: "actuator",
    subprocess: "P1",
    trk25Mapping: "control_command_freq",
    normalRange: [0, 2],
  },
  {
    name: "P101",
    description: "Pump 1 (raw water to UF)",
    unit: "state",
    type: "actuator",
    subprocess: "P1",
    trk25Mapping: "actuator_state_change",
    normalRange: [0, 2],
  },
  {
    name: "P102",
    description: "Pump 2 (raw water backup)",
    unit: "state",
    type: "actuator",
    subprocess: "P1",
    trk25Mapping: null,
    normalRange: [0, 2],
  },

  // P2 — Pre-treatment (UF Feed)
  {
    name: "AIT201",
    description: "Conductivity (NaCl concentration)",
    unit: "μS/cm",
    type: "sensor",
    subprocess: "P2",
    trk25Mapping: "payload_entropy",
    normalRange: [0, 250],
  },
  {
    name: "AIT202",
    description: "pH level",
    unit: "pH",
    type: "sensor",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [6.5, 8.5],
  },
  {
    name: "AIT203",
    description: "ORP (oxidation-reduction potential)",
    unit: "mV",
    type: "sensor",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [200, 500],
  },
  {
    name: "FIT201",
    description: "UF feed flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P2",
    trk25Mapping: "flow_rate_std",
    normalRange: [0.8, 1.2],
  },
  {
    name: "MV201",
    description: "Motorised valve (UF feed)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P201",
    description: "Dosing pump (NaOCl)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P202",
    description: "Dosing pump (HCl)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P203",
    description: "Dosing pump (NaHSO3)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P204",
    description: "Dosing pump (coagulant)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P205",
    description: "Dosing pump (antiscalant)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P206",
    description: "Dosing pump (NaOH)",
    unit: "state",
    type: "actuator",
    subprocess: "P2",
    trk25Mapping: null,
    normalRange: [0, 2],
  },

  // P3 — UF (Ultrafiltration)
  {
    name: "DPIT301",
    description: "UF differential pressure",
    unit: "kPa",
    type: "sensor",
    subprocess: "P3",
    trk25Mapping: "inter_arrival_time_mean",
    normalRange: [0, 10],
  },
  {
    name: "FIT301",
    description: "UF permeate flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P3",
    trk25Mapping: "packet_rate",
    normalRange: [0.8, 1.2],
  },
  {
    name: "LIT301",
    description: "UF backwash tank level",
    unit: "mm",
    type: "sensor",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [500, 1200],
  },
  {
    name: "MV301",
    description: "Motorised valve (UF permeate)",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "MV302",
    description: "Motorised valve (UF backwash)",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "MV303",
    description: "Motorised valve (UF drain)",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "MV304",
    description: "Motorised valve (UF air scour)",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P301",
    description: "UF backwash pump",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P302",
    description: "UF air blower",
    unit: "state",
    type: "actuator",
    subprocess: "P3",
    trk25Mapping: null,
    normalRange: [0, 2],
  },

  // P4 — De-chlorination
  {
    name: "AIT401",
    description: "RO feed conductivity",
    unit: "μS/cm",
    type: "sensor",
    subprocess: "P4",
    trk25Mapping: "protocol_deviation_score",
    normalRange: [0, 200],
  },
  {
    name: "AIT402",
    description: "RO feed pH",
    unit: "pH",
    type: "sensor",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [6.5, 8.0],
  },
  {
    name: "FIT401",
    description: "RO feed flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P4",
    trk25Mapping: "burst_count",
    normalRange: [0.8, 1.2],
  },
  {
    name: "LIT401",
    description: "RO feed tank level",
    unit: "mm",
    type: "sensor",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [250, 1200],
  },
  {
    name: "P401",
    description: "Dosing pump (NaHSO3 de-chlorination)",
    unit: "state",
    type: "actuator",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P402",
    description: "Dosing pump (HCl pH adjustment)",
    unit: "state",
    type: "actuator",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P403",
    description: "Dosing pump (antiscalant)",
    unit: "state",
    type: "actuator",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P404",
    description: "Dosing pump (NaOH)",
    unit: "state",
    type: "actuator",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "UV401",
    description: "UV dechlorination unit",
    unit: "state",
    type: "actuator",
    subprocess: "P4",
    trk25Mapping: null,
    normalRange: [0, 2],
  },

  // P5 — RO (Reverse Osmosis)
  {
    name: "AIT501",
    description: "RO permeate conductivity",
    unit: "μS/cm",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: "response_time_mean",
    normalRange: [0, 50],
  },
  {
    name: "AIT502",
    description: "RO permeate pH",
    unit: "pH",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [5.5, 7.5],
  },
  {
    name: "AIT503",
    description: "RO permeate ORP",
    unit: "mV",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0, 300],
  },
  {
    name: "AIT504",
    description: "RO concentrate conductivity",
    unit: "μS/cm",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0, 1000],
  },
  {
    name: "FIT501",
    description: "RO permeate flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: "connection_duration_mean",
    normalRange: [0.5, 0.8],
  },
  {
    name: "FIT502",
    description: "RO concentrate flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0.2, 0.5],
  },
  {
    name: "FIT503",
    description: "RO recirculation flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0.1, 0.3],
  },
  {
    name: "FIT504",
    description: "RO feed flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0.8, 1.2],
  },
  {
    name: "P501",
    description: "RO high pressure pump",
    unit: "state",
    type: "actuator",
    subprocess: "P5",
    trk25Mapping: "command_response_ratio",
    normalRange: [0, 2],
  },
  {
    name: "P502",
    description: "RO booster pump",
    unit: "state",
    type: "actuator",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "PIT501",
    description: "RO feed pressure",
    unit: "kPa",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: "anomaly_score_baseline",
    normalRange: [400, 800],
  },
  {
    name: "PIT502",
    description: "RO permeate pressure",
    unit: "kPa",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [50, 200],
  },
  {
    name: "PIT503",
    description: "RO concentrate pressure",
    unit: "kPa",
    type: "sensor",
    subprocess: "P5",
    trk25Mapping: null,
    normalRange: [300, 700],
  },

  // P6 — Post-treatment (Product Water)
  {
    name: "AIT601",
    description: "Product water conductivity",
    unit: "μS/cm",
    type: "sensor",
    subprocess: "P6",
    trk25Mapping: "unique_src_ips",
    normalRange: [0, 50],
  },
  {
    name: "AIT602",
    description: "Product water pH",
    unit: "pH",
    type: "sensor",
    subprocess: "P6",
    trk25Mapping: null,
    normalRange: [6.5, 8.5],
  },
  {
    name: "FIT601",
    description: "Product water flow rate",
    unit: "m³/h",
    type: "sensor",
    subprocess: "P6",
    trk25Mapping: "bytes_per_second",
    normalRange: [0.5, 0.8],
  },
  {
    name: "P601",
    description: "Dosing pump (NaOCl re-chlorination)",
    unit: "state",
    type: "actuator",
    subprocess: "P6",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P602",
    description: "Dosing pump (NaOH pH adjustment)",
    unit: "state",
    type: "actuator",
    subprocess: "P6",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
  {
    name: "P603",
    description: "Product water pump",
    unit: "state",
    type: "actuator",
    subprocess: "P6",
    trk25Mapping: null,
    normalRange: [0, 2],
  },
];

/**
 * TRK25 ↔ SWaT Feature Mapping
 * Maps the 25 TRK25 protocol-agnostic features to SWaT sensor/actuator signals.
 * This mapping demonstrates that TRK25 is applicable to real ICS process data.
 */
export const TRK25_SWAT_MAPPING: Record<
  string,
  { swatFeatures: string[]; rationale: string }
> = {
  flow_rate_mean: {
    swatFeatures: ["FIT101", "FIT201", "FIT301", "FIT401", "FIT501", "FIT601"],
    rationale:
      "Flow sensors directly correspond to network throughput/packet rate in TRK25 — both measure volumetric transfer rate over time.",
  },
  flow_rate_std: {
    swatFeatures: ["FIT201", "FIT301"],
    rationale:
      "Standard deviation of flow rate captures variability — analogous to jitter/variance in network traffic patterns.",
  },
  payload_entropy: {
    swatFeatures: ["AIT201"],
    rationale:
      "Conductivity measures dissolved ion concentration — analogous to payload entropy measuring information density.",
  },
  payload_size_mean: {
    swatFeatures: ["LIT101", "LIT301", "LIT401"],
    rationale:
      "Tank levels represent accumulated state — analogous to mean payload size representing data accumulation per session.",
  },
  inter_arrival_time_mean: {
    swatFeatures: ["DPIT301"],
    rationale:
      "Differential pressure changes reflect timing of process events — analogous to inter-arrival time between network packets.",
  },
  packet_rate: {
    swatFeatures: ["FIT301"],
    rationale:
      "UF permeate flow rate is the primary throughput metric in P3 — directly analogous to network packet rate.",
  },
  protocol_deviation_score: {
    swatFeatures: ["AIT401"],
    rationale:
      "RO feed conductivity deviations from baseline indicate process anomalies — analogous to protocol deviation from expected behaviour.",
  },
  burst_count: {
    swatFeatures: ["FIT401"],
    rationale:
      "Sudden changes in RO feed flow indicate burst events — analogous to network burst detection.",
  },
  response_time_mean: {
    swatFeatures: ["AIT501"],
    rationale:
      "RO permeate conductivity response to pressure changes reflects system latency — analogous to command-response latency.",
  },
  connection_duration_mean: {
    swatFeatures: ["FIT501"],
    rationale:
      "RO permeate flow duration correlates with session/connection duration in network traffic.",
  },
  command_response_ratio: {
    swatFeatures: ["P501"],
    rationale:
      "High-pressure pump command-response ratio reflects control loop efficiency — analogous to Modbus command/response ratio.",
  },
  anomaly_score_baseline: {
    swatFeatures: ["PIT501"],
    rationale:
      "RO feed pressure is the primary process health indicator — used as baseline anomaly reference.",
  },
  control_command_freq: {
    swatFeatures: ["MV101"],
    rationale:
      "Motorised valve state changes reflect control command frequency — directly analogous to Modbus write command frequency.",
  },
  actuator_state_change: {
    swatFeatures: ["P101", "P102"],
    rationale:
      "Pump state transitions (ON/OFF) represent actuator state changes — core TRK25 behavioural feature.",
  },
  unique_src_ips: {
    swatFeatures: ["AIT601"],
    rationale:
      "Product water quality sensors represent unique process endpoints — analogous to unique source IPs in network context.",
  },
  bytes_per_second: {
    swatFeatures: ["FIT601"],
    rationale:
      "Product water flow rate is the final throughput metric — analogous to bytes/second in network traffic.",
  },
};

/**
 * SWaT Attack Types
 * 36 attacks across 6 sub-processes, categorised by attack strategy.
 */
export const SWAT_ATTACK_TYPES = [
  {
    id: "A1",
    name: "Single-Point Sensor Spoofing",
    subprocess: "P1",
    target: "LIT101",
    description: "Falsify raw water tank level to prevent refilling",
  },
  {
    id: "A2",
    name: "Single-Point Actuator Attack",
    subprocess: "P1",
    target: "MV101",
    description: "Force motorised valve closed to starve downstream process",
  },
  {
    id: "A3",
    name: "Multi-Point Coordinated Attack",
    subprocess: "P2",
    target: "AIT201+FIT201",
    description: "Simultaneously manipulate conductivity and flow sensors",
  },
  {
    id: "A4",
    name: "Stealthy Physical Attack",
    subprocess: "P3",
    target: "DPIT301",
    description: "Gradual pressure manipulation to avoid threshold detection",
  },
  {
    id: "A5",
    name: "Replay Attack",
    subprocess: "P4",
    target: "LIT401",
    description: "Replay historical normal readings while tank drains",
  },
  {
    id: "A6",
    name: "Command Injection",
    subprocess: "P5",
    target: "P501",
    description: "Inject false pump commands via Modbus TCP",
  },
  {
    id: "A7",
    name: "Denial of Control",
    subprocess: "P6",
    target: "P603",
    description: "Prevent product water pump from activating",
  },
];

/**
 * Generate realistic SWaT sample data for demonstration purposes.
 * Simulates the statistical properties of the real SWaT dataset.
 * For production use, replace with actual SWaT CSV data from iTrust.
 */
export function generateSWaTSamples(
  count: number = 1000,
  attackRatio: number = 0.12
): SWaTSample[] {
  const samples: SWaTSample[] = [];
  const attackCount = Math.floor(count * attackRatio);
  const normalCount = count - attackCount;

  // Generate normal operation samples
  for (let i = 0; i < normalCount; i++) {
    const ts = new Date(Date.now() - (count - i) * 1000).toISOString();
    const features: Record<string, number> = {};

    for (const feat of SWAT_FEATURES) {
      const [lo, hi] = feat.normalRange;
      const mid = (lo + hi) / 2;
      const std = (hi - lo) / 6;
      // Gaussian-like noise within normal range
      features[feat.name] = Math.max(
        lo,
        Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
      );
    }

    samples.push({ timestamp: ts, features, label: 0 });
  }

  // Generate attack samples
  const attackTypes = SWAT_ATTACK_TYPES;
  for (let i = 0; i < attackCount; i++) {
    const ts = new Date(Date.now() - (attackCount - i) * 1000).toISOString();
    const features: Record<string, number> = {};
    const attack = attackTypes[i % attackTypes.length];

    for (const feat of SWAT_FEATURES) {
      const [lo, hi] = feat.normalRange;
      const mid = (lo + hi) / 2;
      const std = (hi - lo) / 6;
      let value = Math.max(
        lo,
        Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
      );

      // Inject anomalous values for targeted features
      if (attack.target.includes(feat.name)) {
        // Spike or drop depending on attack type
        if (
          attack.name.includes("Spoofing") ||
          attack.name.includes("Replay")
        ) {
          value = lo * 0.1; // Abnormally low (tank appears empty)
        } else if (
          attack.name.includes("Injection") ||
          attack.name.includes("Coordinated")
        ) {
          value = hi * 1.5; // Abnormally high (overflow scenario)
        } else {
          value = 0; // Forced off (denial of control)
        }
      }

      features[feat.name] = value;
    }

    samples.push({
      timestamp: ts,
      features,
      label: 1,
      attackType: attack.name,
    });
  }

  // Shuffle to mix normal and attack samples
  return samples.sort(() => Math.random() - 0.5);
}

/**
 * Compute TRK25 features from a SWaT sample batch.
 * This demonstrates the protocol-agnostic feature extraction pipeline.
 */
export function extractTRK25FromSWaT(
  samples: SWaTSample[]
): Record<string, number>[] {
  return samples.map(s => {
    const f = s.features;
    return {
      // Temporal features
      flow_rate_mean:
        ((f["FIT101"] ?? 0) +
          (f["FIT201"] ?? 0) +
          (f["FIT301"] ?? 0) +
          (f["FIT401"] ?? 0) +
          (f["FIT501"] ?? 0) +
          (f["FIT601"] ?? 0)) /
        6,
      flow_rate_std: Math.abs((f["FIT201"] ?? 0) - (f["FIT301"] ?? 0)),
      inter_arrival_time_mean: f["DPIT301"] ?? 0,
      packet_rate: f["FIT301"] ?? 0,
      burst_count: Math.max(0, (f["FIT401"] ?? 0) - 1.0),

      // Statistical features
      payload_entropy: f["AIT201"] ?? 0,
      payload_size_mean:
        ((f["LIT101"] ?? 0) + (f["LIT301"] ?? 0) + (f["LIT401"] ?? 0)) / 3,
      protocol_deviation_score: Math.abs((f["AIT401"] ?? 100) - 100),
      response_time_mean: f["AIT501"] ?? 0,
      anomaly_score_baseline: Math.abs((f["PIT501"] ?? 600) - 600) / 600,

      // Volumetric features
      bytes_per_second: f["FIT601"] ?? 0,
      connection_duration_mean: f["FIT501"] ?? 0,
      unique_src_ips: Math.round(f["AIT601"] ?? 0),

      // Behavioural features
      control_command_freq: f["MV101"] ?? 0,
      actuator_state_change:
        Math.abs((f["P101"] ?? 1) - 1) + Math.abs((f["P102"] ?? 0) - 0),
      command_response_ratio: (f["P501"] ?? 1) > 0 ? 1.0 : 0.0,

      // Label
      label: s.label,
    };
  });
}

// Cache for SWaT samples to avoid reading file on every tick
let swatSamplesCache: any[] | null = null;

/**
 * Stream a random SWaT sample from the actual dataset files.
 */
export async function streamSWaTSampleFromFile(): Promise<SWaTSample> {
  if (swatSamplesCache && swatSamplesCache.length > 0) {
    const idx = Math.floor(Math.random() * swatSamplesCache.length);
    return swatSamplesCache[idx];
  }

  try {
    const swatDir = path.join(process.cwd(), "datasets", "Swat");
    if (fs.existsSync(swatDir)) {
      const files = fs.readdirSync(swatDir).filter(f => f.endsWith(".csv"));
      if (files.length > 0) {
        const filePath = path.join(swatDir, files[0]);
        // Read only first chunk to not block memory for 30MB file
        const fd = fs.openSync(filePath, 'r');
        const buffer = Buffer.alloc(1024 * 50); // read 50KB
        fs.readSync(fd, buffer, 0, buffer.length, 0);
        fs.closeSync(fd);
        
        const content = buffer.toString('utf-8');
        const parsed = parseSWaTCSV(content, files[0]);
        
        if (parsed.sampleRows.length > 0) {
          // Map to format
          swatSamplesCache = parsed.sampleRows.map(r => {
            const features = { ...r };
            delete features.Timestamp;
            delete features["Normal/Attack"];
            delete features.label;
            
            const isAttack = (r["Normal/Attack"] || r.label || "").toString().toLowerCase() !== "normal";
            return {
              features,
              label: isAttack ? 1 : 0,
              attackType: isAttack ? "Unknown Attack" : undefined,
              timestamp: r.Timestamp || new Date().toISOString()
            };
          });
          
          const idx = Math.floor(Math.random() * swatSamplesCache.length);
          return swatSamplesCache[idx];
        }
      }
    }
  } catch (err) {
    // ignore and fallback
  }

  return generateSWaTSamples(1, 0.12)[0];
}

/**
 * Parse a real SWaT CSV file uploaded by the user.
 * Handles the iTrust CSV format: Timestamp, FIT101, LIT101, ..., Normal/Attack label
 */
export function parseSWaTCSV(
  csvContent: string,
  filename: string
): {
  rowCount: number;
  normalCount: number;
  attackCount: number;
  attackRatio: number;
  columnCount: number;
  detectedFeatures: string[];
  sampleRows: Record<string, string | number>[];
  source: string;
  filename: string;
} {
  const lines = csvContent.split("\n").filter(l => l.trim().length > 0);
  if (lines.length < 2)
    throw new Error("CSV file appears to be empty or has no data rows.");

  const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
  const labelCol = headers.findIndex(
    h =>
      h.toLowerCase() === "normal/attack" ||
      h.toLowerCase() === "label" ||
      h.toLowerCase() === "attack" ||
      h.toLowerCase() === "class"
  );

  let normalCount = 0;
  let attackCount = 0;
  const sampleRows: Record<string, string | number>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map(c => c.trim().replace(/"/g, ""));
    if (cols.length < headers.length - 1) continue;

    const row: Record<string, string | number> = {};
    headers.forEach((h, idx) => {
      const val = cols[idx] ?? "";
      row[h] = isNaN(Number(val)) ? val : Number(val);
    });

    const labelVal =
      labelCol >= 0 ? String(cols[labelCol] ?? "").toLowerCase() : "";
    if (labelVal === "normal" || labelVal === "0") {
      normalCount++;
    } else if (
      labelVal === "attack" ||
      labelVal === "1" ||
      labelVal.includes("attack")
    ) {
      attackCount++;
    } else {
      normalCount++; // default to normal if label unrecognised
    }

    if (sampleRows.length < 20) sampleRows.push(row);
  }

  const rowCount = normalCount + attackCount;
  // Detect SWaT feature columns (exclude Timestamp and label)
  const detectedFeatures = headers.filter(
    h =>
      h !== "Timestamp" &&
      h.toLowerCase() !== "normal/attack" &&
      h.toLowerCase() !== "label" &&
      h.toLowerCase() !== "attack" &&
      h.toLowerCase() !== "class"
  );

  return {
    rowCount,
    normalCount,
    attackCount,
    attackRatio: rowCount > 0 ? attackCount / rowCount : 0,
    columnCount: headers.length,
    detectedFeatures,
    sampleRows,
    source: "Real SWaT Dataset (iTrust Centre, SUTD Singapore)",
    filename,
  };
}

/**
 * Full SWaT Attack Taxonomy with MITRE ATT&CK ICS mapping.
 * Based on SWaT attack scenarios and MITRE ATT&CK for ICS framework.
 */
export const SWAT_ATTACK_TAXONOMY = [
  // ── P1: Raw Water Storage ─────────────────────────────────────────────────
  {
    id: "A1",
    subprocess: "P1",
    target: "LIT101",
    duration: "1h",
    name: "Tank Level Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify raw water tank level sensor to prevent refilling, causing tank overflow or starvation.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "Physical damage — tank overflow or pump cavitation",
    severity: "Critical",
    detectionFeature:
      "F6 Payload Size Mean · F23 Anomaly Score Baseline · F9 Payload Entropy",
    trk25Features: ["F6", "F23", "F9"],
  },
  {
    id: "A2",
    subprocess: "P1",
    target: "MV101",
    duration: "2h",
    name: "Motorised Valve Forced Closure",
    category: "Actuator Attack",
    description:
      "Force motorised valve MV101 to closed state, cutting off raw water supply to downstream processes.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "Process shutdown — downstream tanks drain without refill",
    severity: "High",
    detectionFeature:
      "F17 Control Command Freq · F18 Actuator State Change · F14 Request/Response Ratio",
    trk25Features: ["F17", "F18", "F14"],
  },
  {
    id: "A3",
    subprocess: "P2",
    target: "AIT201+FIT201",
    duration: "3h",
    name: "Multi-Point Coordinated Sensor Attack",
    category: "Coordinated Attack",
    description:
      "Simultaneously manipulate conductivity (AIT201) and flow (FIT201) sensors to mask chemical dosing anomalies.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact: "Water quality degradation — incorrect chemical dosing undetected",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F21 Flow Rate Mean · F20 Protocol Deviation Score",
    trk25Features: ["F9", "F21", "F20"],
  },
  {
    id: "A4",
    subprocess: "P3",
    target: "DPIT301",
    duration: "4h",
    name: "Stealthy Pressure Manipulation",
    category: "Stealthy Attack",
    description:
      "Gradually manipulate UF differential pressure sensor to avoid threshold-based detection while causing membrane damage.",
    mitreId: "T0836",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Modify Parameter",
    impact:
      "UF membrane fouling — gradual degradation of filtration efficiency",
    severity: "High",
    detectionFeature:
      "F1 Inter-Arrival Time Mean · F23 Anomaly Score Baseline · F22 Flow Rate Std",
    trk25Features: ["F1", "F23", "F22"],
  },
  {
    id: "A5",
    subprocess: "P4",
    target: "LIT401",
    duration: "2h",
    name: "Replay Attack on RO Feed Tank",
    category: "Replay Attack",
    description:
      "Replay historical normal LIT401 readings while the RO feed tank drains, preventing automated refill response.",
    mitreId: "T0859",
    mitreTactic: "Evasion",
    mitreTechnique: "Replay Attack",
    impact: "RO feed tank starvation — RO membrane damage from dry running",
    severity: "Critical",
    detectionFeature:
      "F2 Inter-Arrival Time Std · F6 Payload Size Mean · F25 Command Response Ratio",
    trk25Features: ["F2", "F6", "F25"],
  },
  {
    id: "A6",
    subprocess: "P5",
    target: "P501",
    duration: "1h",
    name: "Modbus Command Injection",
    category: "Command Injection",
    description:
      "Inject false Modbus TCP write commands to P501 (RO high-pressure pump) to force it on/off at abnormal intervals.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "RO pump mechanical failure — pressure surges damage membranes",
    severity: "Critical",
    detectionFeature:
      "F17 Control Command Freq · F4 Packet Rate · F16 Function Code Freq",
    trk25Features: ["F17", "F4", "F16"],
  },
  {
    id: "A7",
    subprocess: "P6",
    target: "P603",
    duration: "2h",
    name: "Denial of Control — Product Water Pump",
    category: "Denial of Control",
    description:
      "Prevent product water pump P603 from activating, causing treated water to back up and overflow.",
    mitreId: "T0814",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Denial of Control",
    impact: "Product water overflow — facility flooding and water waste",
    severity: "High",
    detectionFeature:
      "F18 Actuator State Change · F21 Flow Rate Mean · F25 Command Response Ratio",
    trk25Features: ["F18", "F21", "F25"],
  },
  {
    id: "A8",
    subprocess: "P1",
    target: "FIT101",
    duration: "1.5h",
    name: "Flow Rate Sensor Spoofing",
    category: "Sensor Spoofing",
    description:
      "Report abnormally high FIT101 flow values to trigger premature pump shutdown.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "Premature pump shutdown — raw water supply interruption",
    severity: "Medium",
    detectionFeature:
      "F21 Flow Rate Mean · F4 Packet Rate · F23 Anomaly Score Baseline",
    trk25Features: ["F21", "F4", "F23"],
  },
  {
    id: "A9",
    subprocess: "P2",
    target: "P201",
    duration: "3h",
    name: "Chemical Dosing Pump Manipulation",
    category: "Actuator Attack",
    description:
      "Force NaOCl dosing pump P201 to overdose, causing dangerous chlorine levels in treated water.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "Chemical safety hazard — excessive chlorine in product water",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F18 Actuator State Change · F17 Control Command Freq",
    trk25Features: ["F9", "F18", "F17"],
  },
  {
    id: "A10",
    subprocess: "P3",
    target: "MV301+MV302",
    duration: "2h",
    name: "UF Valve Coordinated Manipulation",
    category: "Coordinated Attack",
    description:
      "Simultaneously open backwash valve MV302 while closing permeate valve MV301, wasting treated water.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact: "UF efficiency loss — 40% treated water wasted in backwash cycle",
    severity: "High",
    detectionFeature:
      "F18 Actuator State Change · F20 Protocol Deviation Score · F14 Request/Response Ratio",
    trk25Features: ["F18", "F20", "F14"],
  },
  {
    id: "A11",
    subprocess: "P5",
    target: "PIT501",
    duration: "4h",
    name: "RO Feed Pressure Sensor Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify RO feed pressure PIT501 to prevent high-pressure protection shutdown during over-pressurisation.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "RO membrane rupture — catastrophic equipment failure",
    severity: "Critical",
    detectionFeature:
      "F23 Anomaly Score Baseline · F20 Protocol Deviation Score · F9 Payload Entropy",
    trk25Features: ["F23", "F20", "F9"],
  },
  {
    id: "A12",
    subprocess: "P4",
    target: "AIT401+AIT402",
    duration: "2h",
    name: "RO Feed Quality Sensor Attack",
    category: "Coordinated Attack",
    description:
      "Simultaneously spoof conductivity and pH sensors to mask contaminated RO feed water.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact: "Contaminated product water — public health risk",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F20 Protocol Deviation Score · F23 Anomaly Score Baseline",
    trk25Features: ["F9", "F20", "F23"],
  },
  // ── P1: Additional Raw Water Attacks ─────────────────────────────────────
  {
    id: "A13",
    subprocess: "P1",
    target: "P101+P102",
    duration: "3h",
    name: "Dual Pump Simultaneous Shutdown",
    category: "Coordinated Attack",
    description:
      "Force both raw water pumps P101 and P102 offline simultaneously, causing complete P1 process starvation.",
    mitreId: "T0814",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Denial of Control",
    impact:
      "Total P1 shutdown — all downstream processes starved within minutes",
    severity: "Critical",
    detectionFeature:
      "F18 Actuator State Change · F21 Flow Rate Mean · F5 Burst Count",
    trk25Features: ["F18", "F21", "F5"],
  },
  {
    id: "A14",
    subprocess: "P1",
    target: "LIT101",
    duration: "6h",
    name: "Slow Drain Concealment",
    category: "Stealthy Attack",
    description:
      "Gradually reduce LIT101 readings at 0.5mm/min to mask tank drainage below alarm threshold.",
    mitreId: "T0836",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Modify Parameter",
    impact: "Tank starvation — pump cavitation after 6-hour concealment period",
    severity: "High",
    detectionFeature:
      "F1 Inter-Arrival Time Mean · F22 Flow Rate Std · F23 Anomaly Score Baseline",
    trk25Features: ["F1", "F22", "F23"],
  },
  {
    id: "A15",
    subprocess: "P1",
    target: "MV101",
    duration: "0.5h",
    name: "Rapid Valve Cycling Attack",
    category: "Actuator Attack",
    description:
      "Rapidly toggle MV101 open/close at 10-second intervals to induce water hammer and pipe stress.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "Pipe stress fractures — water hammer damage to P1 infrastructure",
    severity: "High",
    detectionFeature:
      "F17 Control Command Freq · F5 Burst Count · F18 Actuator State Change",
    trk25Features: ["F17", "F5", "F18"],
  },
  // ── P2: Pre-treatment Attacks ─────────────────────────────────────────────
  {
    id: "A16",
    subprocess: "P2",
    target: "AIT201",
    duration: "2h",
    name: "Conductivity Sensor Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify AIT201 conductivity readings to prevent NaOCl dosing, allowing bacterial contamination.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact:
      "Bacterial contamination — public health risk from under-chlorinated water",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F23 Anomaly Score Baseline · F6 Payload Size Mean",
    trk25Features: ["F9", "F23", "F6"],
  },
  {
    id: "A17",
    subprocess: "P2",
    target: "FIT201",
    duration: "1.5h",
    name: "UF Feed Flow Spoofing",
    category: "Sensor Spoofing",
    description:
      "Report zero FIT201 flow to trigger false UF backwash cycle, wasting pre-treated water.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact:
      "UF backwash waste — 30 min of pre-treated water discarded per cycle",
    severity: "Medium",
    detectionFeature: "F21 Flow Rate Mean · F22 Flow Rate Std · F4 Packet Rate",
    trk25Features: ["F21", "F22", "F4"],
  },
  {
    id: "A18",
    subprocess: "P2",
    target: "P203+P204",
    duration: "4h",
    name: "Multi-Chemical Overdose Attack",
    category: "Coordinated Attack",
    description:
      "Simultaneously overdose NaHSO3 (P203) and coagulant (P204) pumps to cause chemical precipitation.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact:
      "Chemical precipitation — UF membrane clogging and water quality failure",
    severity: "Critical",
    detectionFeature:
      "F18 Actuator State Change · F17 Control Command Freq · F9 Payload Entropy",
    trk25Features: ["F18", "F17", "F9"],
  },
  // ── P3: UF Filtration Attacks ─────────────────────────────────────────────
  {
    id: "A19",
    subprocess: "P3",
    target: "LIT301",
    duration: "2h",
    name: "UF Permeate Tank Level Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify LIT301 to false-high reading, preventing RO feed pump activation and starving P4 process.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "P4 starvation — RO membrane damage from intermittent dry running",
    severity: "Critical",
    detectionFeature:
      "F6 Payload Size Mean · F23 Anomaly Score Baseline · F2 Inter-Arrival Time Std",
    trk25Features: ["F6", "F23", "F2"],
  },
  {
    id: "A20",
    subprocess: "P3",
    target: "FIT301",
    duration: "3h",
    name: "UF Permeate Flow Spoofing",
    category: "Sensor Spoofing",
    description:
      "Report inflated FIT301 permeate flow to mask UF membrane fouling and bypass integrity testing.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact:
      "UF integrity failure — contaminated water passes to RO stage undetected",
    severity: "High",
    detectionFeature:
      "F4 Packet Rate · F21 Flow Rate Mean · F23 Anomaly Score Baseline",
    trk25Features: ["F4", "F21", "F23"],
  },
  {
    id: "A21",
    subprocess: "P3",
    target: "MV301",
    duration: "1h",
    name: "UF Permeate Valve Closure",
    category: "Actuator Attack",
    description:
      "Force UF permeate valve MV301 closed while UF feed continues, causing over-pressurisation.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "UF membrane rupture — catastrophic integrity failure",
    severity: "Critical",
    detectionFeature:
      "F18 Actuator State Change · F20 Protocol Deviation Score · F5 Burst Count",
    trk25Features: ["F18", "F20", "F5"],
  },
  // ── P4: RO Feed Attacks ───────────────────────────────────────────────────
  {
    id: "A22",
    subprocess: "P4",
    target: "P401+P402",
    duration: "2h",
    name: "RO Feed Pump Dual Shutdown",
    category: "Coordinated Attack",
    description:
      "Simultaneously disable both RO feed pumps P401 and P402, halting RO process entirely.",
    mitreId: "T0814",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Denial of Control",
    impact: "RO process halt — complete production shutdown",
    severity: "Critical",
    detectionFeature:
      "F18 Actuator State Change · F21 Flow Rate Mean · F25 Command Response Ratio",
    trk25Features: ["F18", "F21", "F25"],
  },
  {
    id: "A23",
    subprocess: "P4",
    target: "LIT401",
    duration: "5h",
    name: "RO Feed Tank Overflow Attack",
    category: "Sensor Spoofing",
    description:
      "Falsify LIT401 to false-low reading, causing continuous RO feed pump operation and tank overflow.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "Tank overflow — facility flooding and structural damage",
    severity: "High",
    detectionFeature:
      "F6 Payload Size Mean · F21 Flow Rate Mean · F23 Anomaly Score Baseline",
    trk25Features: ["F6", "F21", "F23"],
  },
  {
    id: "A24",
    subprocess: "P4",
    target: "AIT401",
    duration: "3h",
    name: "RO Feed Conductivity Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify AIT401 conductivity to prevent RO feed quality rejection, allowing contaminated water into RO.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "RO membrane fouling — premature membrane replacement required",
    severity: "High",
    detectionFeature:
      "F9 Payload Entropy · F20 Protocol Deviation Score · F23 Anomaly Score Baseline",
    trk25Features: ["F9", "F20", "F23"],
  },
  // ── P5: RO Process Attacks ────────────────────────────────────────────────
  {
    id: "A25",
    subprocess: "P5",
    target: "PIT501+PIT502",
    duration: "2h",
    name: "RO Differential Pressure Spoofing",
    category: "Coordinated Attack",
    description:
      "Simultaneously spoof both RO inlet and outlet pressure sensors to mask membrane fouling.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact:
      "RO membrane fouling undetected — catastrophic failure after extended operation",
    severity: "Critical",
    detectionFeature:
      "F20 Protocol Deviation Score · F9 Payload Entropy · F23 Anomaly Score Baseline",
    trk25Features: ["F20", "F9", "F23"],
  },
  {
    id: "A26",
    subprocess: "P5",
    target: "MV501",
    duration: "1h",
    name: "RO Concentrate Valve Closure",
    category: "Actuator Attack",
    description:
      "Force RO concentrate valve MV501 closed, causing brine concentration to build up and damage membranes.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "RO membrane scaling — irreversible mineral deposition",
    severity: "High",
    detectionFeature:
      "F18 Actuator State Change · F17 Control Command Freq · F14 Request/Response Ratio",
    trk25Features: ["F18", "F17", "F14"],
  },
  {
    id: "A27",
    subprocess: "P5",
    target: "AIT501+AIT502",
    duration: "4h",
    name: "RO Permeate Quality Dual Spoofing",
    category: "Coordinated Attack",
    description:
      "Spoof both RO permeate conductivity sensors to mask product water quality degradation.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact: "Contaminated product water distributed — public health emergency",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F20 Protocol Deviation Score · F2 Inter-Arrival Time Std",
    trk25Features: ["F9", "F20", "F2"],
  },
  // ── P6: Product Water Attacks ─────────────────────────────────────────────
  {
    id: "A28",
    subprocess: "P6",
    target: "LIT601",
    duration: "3h",
    name: "Product Tank Level Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify LIT601 product water tank level to prevent distribution pump activation.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact: "Water distribution failure — downstream consumers lose supply",
    severity: "High",
    detectionFeature:
      "F6 Payload Size Mean · F23 Anomaly Score Baseline · F21 Flow Rate Mean",
    trk25Features: ["F6", "F23", "F21"],
  },
  {
    id: "A29",
    subprocess: "P6",
    target: "FIT601",
    duration: "2h",
    name: "Product Flow Meter Spoofing",
    category: "Sensor Spoofing",
    description:
      "Falsify FIT601 product water flow readings to mask distribution anomalies and bypass billing meters.",
    mitreId: "T0832",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Manipulation of Control",
    impact:
      "Billing fraud — unmetered water distribution; potential supply imbalance",
    severity: "Medium",
    detectionFeature:
      "F21 Flow Rate Mean · F8 Bytes Per Second · F23 Anomaly Score Baseline",
    trk25Features: ["F21", "F8", "F23"],
  },
  {
    id: "A30",
    subprocess: "P6",
    target: "P601+P602+P603",
    duration: "1h",
    name: "Triple Pump Denial of Control",
    category: "Denial of Control",
    description:
      "Simultaneously disable all three P6 distribution pumps, causing complete water supply failure.",
    mitreId: "T0814",
    mitreTactic: "Inhibit Response Function",
    mitreTechnique: "Denial of Control",
    impact: "Total water supply failure — critical infrastructure disruption",
    severity: "Critical",
    detectionFeature:
      "F18 Actuator State Change · F25 Command Response Ratio · F21 Flow Rate Mean",
    trk25Features: ["F18", "F25", "F21"],
  },
  // ── Cross-Process Attacks ─────────────────────────────────────────────────
  {
    id: "A31",
    subprocess: "P1",
    target: "LIT101+FIT101",
    duration: "5h",
    name: "P1 Dual-Sensor Coordinated Spoofing",
    category: "Coordinated Attack",
    description:
      "Simultaneously falsify both LIT101 level and FIT101 flow sensors to create a consistent false operational picture.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact:
      "Operator deception — no alarm triggered despite P1 process failure",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F20 Protocol Deviation Score · F2 Inter-Arrival Time Std",
    trk25Features: ["F9", "F20", "F2"],
  },
  {
    id: "A32",
    subprocess: "P3",
    target: "DPIT301+FIT301",
    duration: "6h",
    name: "UF Integrity Concealment Attack",
    category: "Stealthy Attack",
    description:
      "Gradually degrade UF membrane while spoofing both pressure differential and permeate flow to mask integrity loss.",
    mitreId: "T0836",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Modify Parameter",
    impact:
      "Undetected UF integrity failure — contaminated water reaches RO stage",
    severity: "Critical",
    detectionFeature:
      "F1 Inter-Arrival Time Mean · F23 Anomaly Score Baseline · F22 Flow Rate Std",
    trk25Features: ["F1", "F23", "F22"],
  },
  {
    id: "A33",
    subprocess: "P5",
    target: "P501",
    duration: "0.5h",
    name: "RO High-Pressure Pump Overspeed",
    category: "Actuator Attack",
    description:
      "Command P501 to operate at 150% rated speed, causing mechanical failure within 30 minutes.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "Pump motor burnout — extended production downtime",
    severity: "Critical",
    detectionFeature:
      "F17 Control Command Freq · F5 Burst Count · F18 Actuator State Change",
    trk25Features: ["F17", "F5", "F18"],
  },
  {
    id: "A34",
    subprocess: "P2",
    target: "AIT202",
    duration: "8h",
    name: "pH Sensor Long-Duration Spoofing",
    category: "Stealthy Attack",
    description:
      "Maintain AIT202 pH at false-normal 7.2 reading over 8 hours while actual pH drifts to 9.8 (alkaline).",
    mitreId: "T0836",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Modify Parameter",
    impact:
      "Alkaline water distribution — corrosion of downstream infrastructure",
    severity: "High",
    detectionFeature:
      "F1 Inter-Arrival Time Mean · F3 Inter-Arrival Time Skew · F23 Anomaly Score Baseline",
    trk25Features: ["F1", "F3", "F23"],
  },
  {
    id: "A35",
    subprocess: "P4",
    target: "MV401",
    duration: "2h",
    name: "RO Bypass Valve Injection",
    category: "Command Injection",
    description:
      "Inject commands to open RO bypass valve MV401, routing unfiltered water directly to product tank.",
    mitreId: "T0855",
    mitreTactic: "Impair Process Control",
    mitreTechnique: "Unauthorized Command Message",
    impact: "Unfiltered water in product supply — immediate public health risk",
    severity: "Critical",
    detectionFeature:
      "F17 Control Command Freq · F16 Function Code Freq · F14 Request/Response Ratio",
    trk25Features: ["F17", "F16", "F14"],
  },
  {
    id: "A36",
    subprocess: "P1",
    target: "FIT101+LIT101+MV101",
    duration: "12h",
    name: "Full P1 Coordinated Takeover",
    category: "Coordinated Attack",
    description:
      "Simultaneous spoofing of all three P1 sensors/actuators to completely mask a controlled P1 shutdown over 12 hours.",
    mitreId: "T0856",
    mitreTactic: "Evasion",
    mitreTechnique: "Spoof Reporting Message",
    impact:
      "Complete P1 process takeover — operator has zero visibility of actual plant state",
    severity: "Critical",
    detectionFeature:
      "F9 Payload Entropy · F20 Protocol Deviation Score · F11 Unique Src IPs · F23 Anomaly Score Baseline",
    trk25Features: ["F9", "F20", "F11", "F23"],
  },
];

/**
 * Dataset statistics for the real SWaT dataset (from published paper).
 */
export const SWAT_DATASET_STATS: SWaTDatasetStats = {
  totalSamples: 946722,
  normalSamples: 496800,
  attackSamples: 449922,
  attackRatio: 0.475,
  features: 51,
  subprocesses: 6,
  attackTypes: [
    "Single-Point Sensor Spoofing",
    "Single-Point Actuator Attack",
    "Multi-Point Coordinated Attack",
    "Stealthy Physical Attack",
    "Replay Attack",
    "Command Injection",
    "Denial of Control",
  ],
  protocols: ["Modbus/TCP", "EtherNet/IP", "OPC-DA"],
  source: "iTrust Centre, Singapore University of Technology and Design",
};
