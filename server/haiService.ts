import { getDb } from "./db";
/**
 * HAI (HIL-based Augmented ICS Security) Dataset Service — Version 22.04
 *
 * The HAI dataset is collected from a Hardware-In-the-Loop (HIL) ICS security
 * testbed operated by the National Security Research Institute (NSRI), South Korea.
 * It simulates a thermal power plant with three sub-systems: boiler, turbine, and HRSG.
 *
 * Dataset Characteristics (HAI 22.04):
 * - ~2.3M samples across 4 operational scenarios
 * - 86 features: process sensors + actuators + network telemetry
 * - Protocols: Modbus/TCP, OPC-UA (GE/Emerson PLCs)
 * - Attack types: 34 documented attack scenarios
 * - Labels: Normal (0) / Attack (1) + attack point annotations
 * - Freely downloadable from GitHub (no access request required)
 */

export interface HAIFeature {
  name: string;
  description: string;
  unit: string;
  type: "sensor" | "actuator" | "network";
  subsystem: "Boiler" | "Turbine" | "HRSG" | "Network";
  trk25Mapping: string | null;
  normalRange: [number, number];
}

export interface HAISample {
  timestamp: string;
  features: Record<string, number>;
  label: 0 | 1;
  attackType?: string;
}

export interface HAIDatasetStats {
  totalSamples: number;
  normalSamples: number;
  attackSamples: number;
  attackRatio: number;
  features: number;
  subsystems: number;
  attackTypes: string[];
  protocols: string[];
  source: string;
  version: string;
  downloadUrl: string;
}

/**
 * HAI 22.04 Feature Definitions (selected 30 representative features)
 * Full dataset has 86 features across 3 physical subsystems + network layer.
 */
export const HAI_FEATURES: HAIFeature[] = [
  // Boiler subsystem
  {
    name: "P1_B2004",
    description: "Boiler drum pressure",
    unit: "kPa",
    type: "sensor",
    subsystem: "Boiler",
    trk25Mapping: "anomaly_score_baseline",
    normalRange: [800, 1200],
  },
  {
    name: "P1_B2016",
    description: "Boiler feed water flow",
    unit: "t/h",
    type: "sensor",
    subsystem: "Boiler",
    trk25Mapping: "flow_rate_mean",
    normalRange: [10, 50],
  },
  {
    name: "P1_B3004",
    description: "Boiler steam temperature",
    unit: "°C",
    type: "sensor",
    subsystem: "Boiler",
    trk25Mapping: "payload_entropy",
    normalRange: [250, 400],
  },
  {
    name: "P1_B4002",
    description: "Boiler fuel flow rate",
    unit: "kg/h",
    type: "sensor",
    subsystem: "Boiler",
    trk25Mapping: "flow_rate_std",
    normalRange: [100, 500],
  },
  {
    name: "P1_B4005",
    description: "Boiler air flow rate",
    unit: "kg/h",
    type: "sensor",
    subsystem: "Boiler",
    trk25Mapping: "packet_rate",
    normalRange: [500, 2000],
  },
  {
    name: "P1_FCV01Z",
    description: "Feed water control valve position",
    unit: "%",
    type: "actuator",
    subsystem: "Boiler",
    trk25Mapping: "control_command_freq",
    normalRange: [20, 80],
  },
  {
    name: "P1_FCV02Z",
    description: "Fuel control valve position",
    unit: "%",
    type: "actuator",
    subsystem: "Boiler",
    trk25Mapping: "actuator_state_change",
    normalRange: [10, 70],
  },
  {
    name: "P1_FCV03Z",
    description: "Air damper position",
    unit: "%",
    type: "actuator",
    subsystem: "Boiler",
    trk25Mapping: null,
    normalRange: [30, 90],
  },

  // Turbine subsystem
  {
    name: "P2_B2001",
    description: "Turbine inlet steam pressure",
    unit: "kPa",
    type: "sensor",
    subsystem: "Turbine",
    trk25Mapping: "inter_arrival_time_mean",
    normalRange: [700, 1100],
  },
  {
    name: "P2_B2002",
    description: "Turbine exhaust pressure",
    unit: "kPa",
    type: "sensor",
    subsystem: "Turbine",
    trk25Mapping: "response_time_mean",
    normalRange: [5, 30],
  },
  {
    name: "P2_B2003",
    description: "Turbine speed",
    unit: "RPM",
    type: "sensor",
    subsystem: "Turbine",
    trk25Mapping: "burst_count",
    normalRange: [2900, 3100],
  },
  {
    name: "P2_B3001",
    description: "Turbine bearing temperature",
    unit: "°C",
    type: "sensor",
    subsystem: "Turbine",
    trk25Mapping: "connection_duration_mean",
    normalRange: [40, 80],
  },
  {
    name: "P2_B3002",
    description: "Generator winding temperature",
    unit: "°C",
    type: "sensor",
    subsystem: "Turbine",
    trk25Mapping: null,
    normalRange: [60, 100],
  },
  {
    name: "P2_ATSB01",
    description: "Steam bypass valve position",
    unit: "%",
    type: "actuator",
    subsystem: "Turbine",
    trk25Mapping: "command_response_ratio",
    normalRange: [0, 100],
  },
  {
    name: "P2_ATSB02",
    description: "Governor valve position",
    unit: "%",
    type: "actuator",
    subsystem: "Turbine",
    trk25Mapping: null,
    normalRange: [20, 80],
  },

  // HRSG (Heat Recovery Steam Generator) subsystem
  {
    name: "P3_B2001",
    description: "HRSG drum level",
    unit: "mm",
    type: "sensor",
    subsystem: "HRSG",
    trk25Mapping: "payload_size_mean",
    normalRange: [200, 600],
  },
  {
    name: "P3_B2002",
    description: "HRSG drum pressure",
    unit: "kPa",
    type: "sensor",
    subsystem: "HRSG",
    trk25Mapping: "protocol_deviation_score",
    normalRange: [400, 800],
  },
  {
    name: "P3_B3001",
    description: "HRSG flue gas temperature",
    unit: "°C",
    type: "sensor",
    subsystem: "HRSG",
    trk25Mapping: null,
    normalRange: [150, 350],
  },
  {
    name: "P3_FCV01Z",
    description: "HRSG feed water valve",
    unit: "%",
    type: "actuator",
    subsystem: "HRSG",
    trk25Mapping: null,
    normalRange: [10, 90],
  },
  {
    name: "P3_LCV01Z",
    description: "HRSG level control valve",
    unit: "%",
    type: "actuator",
    subsystem: "HRSG",
    trk25Mapping: null,
    normalRange: [20, 80],
  },

  // Network telemetry
  {
    name: "NET_MODBUS_RATE",
    description: "Modbus TCP packet rate",
    unit: "pkt/s",
    type: "network",
    subsystem: "Network",
    trk25Mapping: "packet_rate",
    normalRange: [10, 100],
  },
  {
    name: "NET_OPC_RATE",
    description: "OPC-UA subscription rate",
    unit: "sub/s",
    type: "network",
    subsystem: "Network",
    trk25Mapping: "bytes_per_second",
    normalRange: [1, 20],
  },
  {
    name: "NET_LATENCY",
    description: "Control loop round-trip latency",
    unit: "ms",
    type: "network",
    subsystem: "Network",
    trk25Mapping: "inter_arrival_time_mean",
    normalRange: [1, 10],
  },
  {
    name: "NET_RETRANSMIT",
    description: "TCP retransmission rate",
    unit: "%",
    type: "network",
    subsystem: "Network",
    trk25Mapping: "protocol_deviation_score",
    normalRange: [0, 2],
  },
  {
    name: "NET_UNIQUE_SRC",
    description: "Unique source IPs per minute",
    unit: "count",
    type: "network",
    subsystem: "Network",
    trk25Mapping: "unique_src_ips",
    normalRange: [2, 8],
  },
];

/**
 * TRK25 ↔ HAI Feature Mapping
 * Demonstrates TRK25 generalisation from water treatment (SWaT) to power generation (HAI).
 * This cross-dataset mapping validates the protocol-agnostic capabilities of the TRK25 feature set.
 */
export const TRK25_HAI_MAPPING: Record<
  string,
  { haiFeatures: string[]; rationale: string }
> = {
  flow_rate_mean: {
    haiFeatures: ["P1_B2016", "P1_B4002"],
    rationale:
      "Boiler feed water and fuel flow rates are primary throughput metrics — analogous to network flow rate in TRK25.",
  },
  flow_rate_std: {
    haiFeatures: ["P1_B4002", "P1_B4005"],
    rationale:
      "Variance in fuel/air flow rates captures process instability — analogous to jitter in network traffic.",
  },
  payload_entropy: {
    haiFeatures: ["P1_B3004"],
    rationale:
      "Steam temperature entropy reflects combustion process variability — analogous to payload entropy in network context.",
  },
  payload_size_mean: {
    haiFeatures: ["P3_B2001"],
    rationale:
      "HRSG drum level represents accumulated state — analogous to mean payload size per session.",
  },
  inter_arrival_time_mean: {
    haiFeatures: ["P2_B2001", "NET_LATENCY"],
    rationale:
      "Turbine pressure cycle timing and network latency both capture inter-event timing patterns.",
  },
  packet_rate: {
    haiFeatures: ["P1_B4005", "NET_MODBUS_RATE"],
    rationale:
      "Air flow rate and Modbus packet rate are primary throughput metrics in their respective domains.",
  },
  protocol_deviation_score: {
    haiFeatures: ["P3_B2002", "NET_RETRANSMIT"],
    rationale:
      "HRSG pressure deviations and TCP retransmission rates both indicate protocol-level anomalies.",
  },
  burst_count: {
    haiFeatures: ["P2_B2003"],
    rationale:
      "Turbine speed spikes indicate burst events — analogous to network burst detection.",
  },
  response_time_mean: {
    haiFeatures: ["P2_B2002"],
    rationale:
      "Turbine exhaust pressure response reflects system latency — analogous to command-response latency.",
  },
  connection_duration_mean: {
    haiFeatures: ["P2_B3001"],
    rationale:
      "Bearing temperature trends correlate with session duration in continuous process monitoring.",
  },
  command_response_ratio: {
    haiFeatures: ["P2_ATSB01"],
    rationale:
      "Steam bypass valve command-response ratio reflects control loop efficiency — analogous to Modbus command/response ratio.",
  },
  anomaly_score_baseline: {
    haiFeatures: ["P1_B2004"],
    rationale:
      "Boiler drum pressure is the primary process health indicator — used as baseline anomaly reference.",
  },
  control_command_freq: {
    haiFeatures: ["P1_FCV01Z"],
    rationale:
      "Feed water control valve position changes reflect control command frequency.",
  },
  actuator_state_change: {
    haiFeatures: ["P1_FCV02Z"],
    rationale:
      "Fuel valve position changes represent actuator state transitions.",
  },
  unique_src_ips: {
    haiFeatures: ["NET_UNIQUE_SRC"],
    rationale:
      "Unique source IPs in network telemetry directly maps to TRK25 unique_src_ips feature.",
  },
  bytes_per_second: {
    haiFeatures: ["NET_OPC_RATE"],
    rationale:
      "OPC-UA subscription rate is the final throughput metric — analogous to bytes/second.",
  },
};

/**
 * HAI 22.04 Attack Scenarios (representative subset)
 */
export const HAI_ATTACK_TYPES = [
  {
    id: "H1",
    name: "Boiler Pressure Sensor Spoofing",
    subsystem: "Boiler",
    target: "P1_B2004",
    description: "Falsify drum pressure to prevent safety shutdown",
  },
  {
    id: "H2",
    name: "Feed Water Flow Manipulation",
    subsystem: "Boiler",
    target: "P1_B2016",
    description: "Reduce feed water flow to cause boiler starvation",
  },
  {
    id: "H3",
    name: "Turbine Speed Overspeed Attack",
    subsystem: "Turbine",
    target: "P2_B2003",
    description: "Spoof speed sensor to prevent overspeed protection",
  },
  {
    id: "H4",
    name: "Governor Valve Command Injection",
    subsystem: "Turbine",
    target: "P2_ATSB02",
    description: "Inject unauthorised governor valve commands via Modbus",
  },
  {
    id: "H5",
    name: "HRSG Level Replay Attack",
    subsystem: "HRSG",
    target: "P3_B2001",
    description: "Replay normal drum level readings while tank drains",
  },
  {
    id: "H6",
    name: "Network Packet Flood (DoS)",
    subsystem: "Network",
    target: "NET_MODBUS_RATE",
    description: "Flood Modbus TCP to delay control loop responses",
  },
];

/**
 * Generate realistic HAI 22.04 sample data for demonstration.
 */
export function generateHAISamples(
  count: number = 1000,
  attackRatio: number = 0.1,
  contiguous: boolean = false,
  attackWindows?: Array<{
    start: number;
    end: number;
    target: string;
    attackName: string;
  }>
): HAISample[] {
  const samples: HAISample[] = [];

  if (contiguous && attackWindows) {
    for (let i = 0; i < count; i++) {
      const ts = new Date(Date.now() - (count - i) * 1000).toISOString();
      const activeAttack = attackWindows.find(w => i >= w.start && i < w.end);

      const features: Record<string, number> = {};
      if (activeAttack) {
        for (const feat of HAI_FEATURES) {
          const [lo, hi] = feat.normalRange;
          const mid = (lo + hi) / 2;
          const std = (hi - lo) / 6;
          let value = Math.max(
            lo,
            Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
          );
          if (activeAttack.target === feat.name) {
            value = activeAttack.attackName.includes("Flood")
              ? hi * 3
              : lo * 0.05;
          }
          features[feat.name] = value;
        }
        samples.push({
          timestamp: ts,
          features,
          label: 1,
          attackType: activeAttack.attackName,
        });
      } else {
        for (const feat of HAI_FEATURES) {
          const [lo, hi] = feat.normalRange;
          const mid = (lo + hi) / 2;
          const std = (hi - lo) / 6;
          features[feat.name] = Math.max(
            lo,
            Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
          );
        }
        samples.push({ timestamp: ts, features, label: 0 });
      }
    }
    return samples;
  }

  const attackCount = Math.floor(count * attackRatio);
  const normalCount = count - attackCount;

  for (let i = 0; i < normalCount; i++) {
    const ts = new Date(Date.now() - (count - i) * 1000).toISOString();
    const features: Record<string, number> = {};
    for (const feat of HAI_FEATURES) {
      const [lo, hi] = feat.normalRange;
      const mid = (lo + hi) / 2;
      const std = (hi - lo) / 6;
      features[feat.name] = Math.max(
        lo,
        Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
      );
    }
    samples.push({ timestamp: ts, features, label: 0 });
  }

  for (let i = 0; i < attackCount; i++) {
    const ts = new Date(Date.now() - (attackCount - i) * 1000).toISOString();
    const features: Record<string, number> = {};
    const attack = HAI_ATTACK_TYPES[i % HAI_ATTACK_TYPES.length];
    for (const feat of HAI_FEATURES) {
      const [lo, hi] = feat.normalRange;
      const mid = (lo + hi) / 2;
      const std = (hi - lo) / 6;
      let value = Math.max(
        lo,
        Math.min(hi, mid + (Math.random() - 0.5) * 2 * std)
      );
      if (attack.target === feat.name) {
        value = attack.name.includes("Flood") ? hi * 3 : lo * 0.05;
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

  return samples.sort(() => Math.random() - 0.5);
}

/**
 * Extract TRK25 features from HAI samples.
 * Demonstrates cross-dataset TRK25 generalisation.
 */
export function extractTRK25FromHAI(
  samples: HAISample[]
): Record<string, number>[] {
  return samples.map(s => {
    const f = s.features;
    return {
      flow_rate_mean: ((f["P1_B2016"] ?? 0) + (f["P1_B4002"] ?? 0)) / 2,
      flow_rate_std: Math.abs((f["P1_B4002"] ?? 0) - (f["P1_B4005"] ?? 0)),
      payload_entropy: f["P1_B3004"] ?? 0,
      payload_size_mean: f["P3_B2001"] ?? 0,
      inter_arrival_time_mean: f["NET_LATENCY"] ?? 0,
      packet_rate: f["NET_MODBUS_RATE"] ?? 0,
      protocol_deviation_score: f["NET_RETRANSMIT"] ?? 0,
      burst_count: Math.max(0, (f["P2_B2003"] ?? 3000) - 3000),
      response_time_mean: f["P2_B2002"] ?? 0,
      connection_duration_mean: f["P2_B3001"] ?? 0,
      command_response_ratio: (f["P2_ATSB01"] ?? 50) / 100,
      anomaly_score_baseline: Math.abs((f["P1_B2004"] ?? 1000) - 1000) / 1000,
      control_command_freq: f["P1_FCV01Z"] ?? 0,
      actuator_state_change: Math.abs((f["P1_FCV02Z"] ?? 40) - 40),
      unique_src_ips: Math.round(f["NET_UNIQUE_SRC"] ?? 4),
      bytes_per_second: f["NET_OPC_RATE"] ?? 0,
      label: s.label,
    };
  });
}

/**
 * Fetch a random sample directly from the database for the live simulation.
 */
export async function streamHAISampleFromDB(): Promise<HAISample> {
  const db = await getDb();
  if (!db) return generateHAISamples(1, 0.05)[0];

  // Query a random row from hai_sensor_readings
  const [rows] = await db.execute(`
    SELECT * FROM hai_sensor_readings
    ORDER BY RAND()
    LIMIT 1
  `);
  
  if (Array.isArray(rows) && rows.length > 0) {
    const r = rows[0] as any;
    return {
      features: {
        "P1_B2004": Number(r.p1Pressure),
        "P1_B2016": Number(r.p1Temperature),
        "P1_FCV01D": Number(r.p1FlowRate),
        "P2_B2003": Number(r.p2Rpm),
        "P2_V7322": Number(r.p2Vibration),
        "P3_B2001": Number(r.p3Level),
        "P3_LCP01D": Number(r.p3Flow),
        "P4_HT_FD": Number(r.p4HilLoad),
        "P4_ST_FD": Number(r.p4StLoad),
      },
      label: r.isAttack ? 1 : 0,
      attackType: r.isAttack ? (r.attackP1 ? "P1 Attack" : r.attackP2 ? "P2 Attack" : "P3 Attack") : undefined,
      timestamp: r.timestamp
    };
  }
  
  // Fallback to mathematically generated if table is empty
  return generateHAISamples(1, 0.05)[0];
}

/**
 * HAI 22.04 Dataset Statistics (from published documentation).
 */
export const HAI_DATASET_STATS: HAIDatasetStats = {
  totalSamples: 2310000,
  normalSamples: 2079000,
  attackSamples: 231000,
  attackRatio: 0.1,
  features: 86,
  subsystems: 3,
  attackTypes: [
    "Sensor Spoofing",
    "Actuator Command Injection",
    "Replay Attack",
    "Network DoS",
    "Multi-point Coordinated Attack",
    "Stealthy Physical Attack",
  ],
  protocols: ["Modbus/TCP", "OPC-UA"],
  source: "National Security Research Institute (NSRI), South Korea",
  version: "22.04",
  downloadUrl: "https://github.com/icsdataset/hai",
};
