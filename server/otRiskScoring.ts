/**
 * otRiskScoring.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * OT Risk Scoring Engine
 *
 * Assigns a risk level (Low / Medium / High / Critical) to each discovered
 * device using three passive signals:
 *
 *  1. TTL fingerprinting  — infer OS family from ICMP TTL value
 *  2. MAC OUI lookup      — match first 3 octets against known ICS vendors
 *  3. Hostname patterns   — regex match against known ICS/SCADA naming conventions
 *
 * No active probing is performed; all inputs come from the passive scan result.
 */

export type RiskLevel = "Low" | "Medium" | "High" | "Critical";

export interface RiskResult {
  score: RiskLevel;
  reasons: string[];
}

// ── 1. TTL Fingerprinting ──────────────────────────────────────────────────────
// Common TTL values and their OS family inference
// ICS/OT devices often use embedded RTOSes with unusual TTL values
const TTL_FINGERPRINTS: Array<{ min: number; max: number; os: string; risk: RiskLevel }> = [
  { min: 255, max: 255, os: "Cisco IOS / Juniper / embedded RTOS", risk: "High" },
  { min: 254, max: 254, os: "Cisco IOS (1 hop)", risk: "High" },
  { min: 128, max: 128, os: "Windows (standard)", risk: "Low" },
  { min: 127, max: 127, os: "Windows (1 hop)", risk: "Low" },
  { min: 64,  max: 64,  os: "Linux/Unix (standard)", risk: "Low" },
  { min: 63,  max: 63,  os: "Linux/Unix (1 hop)", risk: "Low" },
  { min: 32,  max: 32,  os: "Older Windows / embedded", risk: "Medium" },
  { min: 30,  max: 31,  os: "Embedded RTOS (VxWorks/QNX)", risk: "High" },
  { min: 15,  max: 29,  os: "Embedded device / PLC firmware", risk: "Critical" },
  { min: 1,   max: 14,  os: "Very short TTL — possible PLC/RTU", risk: "Critical" },
];

function scoreTtl(ttl: number | null): { risk: RiskLevel; reason: string } | null {
  if (ttl === null) return null;
  for (const fp of TTL_FINGERPRINTS) {
    if (ttl >= fp.min && ttl <= fp.max) {
      return {
        risk: fp.risk,
        reason: `TTL=${ttl} → ${fp.os}`,
      };
    }
  }
  // Unusual TTL
  if (ttl < 64) {
    return { risk: "High", reason: `TTL=${ttl} — unusually low, possible embedded device` };
  }
  return null;
}

// ── 2. MAC OUI Lookup ─────────────────────────────────────────────────────────
// Known ICS/OT vendor OUI prefixes (first 3 octets, upper-case, colon-separated)
// Source: IEEE OUI registry + vendor documentation
const ICS_VENDOR_OUIS: Record<string, { vendor: string; risk: RiskLevel }> = {
  // Siemens
  "00:0E:8C": { vendor: "Siemens AG", risk: "Critical" },
  "00:1B:1B": { vendor: "Siemens AG", risk: "Critical" },
  "28:63:36": { vendor: "Siemens AG", risk: "Critical" },
  "AC:64:17": { vendor: "Siemens AG", risk: "Critical" },
  "B8:75:A4": { vendor: "Siemens AG", risk: "Critical" },
  // Rockwell Automation / Allen-Bradley
  "00:00:BC": { vendor: "Rockwell Automation", risk: "Critical" },
  "00:1D:9C": { vendor: "Rockwell Automation", risk: "Critical" },
  "00:60:35": { vendor: "Rockwell Automation", risk: "Critical" },
  "00:E0:98": { vendor: "Rockwell Automation", risk: "Critical" },
  // Schneider Electric
  "00:80:F4": { vendor: "Schneider Electric", risk: "Critical" },
  "00:C0:4E": { vendor: "Schneider Electric", risk: "Critical" },
  "08:00:F4": { vendor: "Schneider Electric", risk: "Critical" },
  "58:E8:76": { vendor: "Schneider Electric", risk: "Critical" },
  // ABB
  "00:30:11": { vendor: "ABB", risk: "High" },
  "00:40:BE": { vendor: "ABB", risk: "High" },
  // Honeywell
  "00:50:E2": { vendor: "Honeywell", risk: "High" },
  "00:A0:FA": { vendor: "Honeywell", risk: "High" },
  // Emerson / Fisher-Rosemount
  "00:02:A2": { vendor: "Emerson Process Management", risk: "High" },
  "00:0A:9C": { vendor: "Emerson Process Management", risk: "High" },
  // GE / General Electric
  "00:90:27": { vendor: "GE Fanuc", risk: "High" },
  "00:A0:D1": { vendor: "GE Automation", risk: "High" },
  // Mitsubishi Electric
  "00:00:1A": { vendor: "Mitsubishi Electric", risk: "High" },
  "00:50:F9": { vendor: "Mitsubishi Electric", risk: "High" },
  // Phoenix Contact
  "00:A0:45": { vendor: "Phoenix Contact", risk: "High" },
  // Beckhoff
  "00:01:05": { vendor: "Beckhoff Automation", risk: "High" },
  // Moxa (industrial networking)
  "00:90:E8": { vendor: "Moxa Technologies", risk: "Medium" },
  "00:C0:4F": { vendor: "Moxa Technologies (alt)", risk: "Medium" },
  // Hirschmann (industrial switches)
  "00:80:63": { vendor: "Hirschmann Automation", risk: "Medium" },
  // Advantech
  "00:D0:C9": { vendor: "Advantech", risk: "Medium" },
};

function scoreMac(mac: string | null): { risk: RiskLevel; reason: string } | null {
  if (!mac) return null;
  // Normalise: upper-case, colon-separated
  const normalised = mac.toUpperCase().replace(/-/g, ":").trim();
  const oui = normalised.substring(0, 8); // "AA:BB:CC"
  const match = ICS_VENDOR_OUIS[oui];
  if (match) {
    return {
      risk: match.risk,
      reason: `MAC OUI ${oui} → ${match.vendor} (known ICS vendor)`,
    };
  }
  return null;
}

// ── 3. Hostname Pattern Matching ──────────────────────────────────────────────
// Patterns that suggest ICS/OT devices or critical infrastructure
const HOSTNAME_PATTERNS: Array<{ pattern: RegExp; label: string; risk: RiskLevel }> = [
  // PLC patterns
  { pattern: /\bplc\b/i,          label: "PLC in hostname",           risk: "Critical" },
  { pattern: /\bscada\b/i,        label: "SCADA in hostname",         risk: "Critical" },
  { pattern: /\bhmi\b/i,          label: "HMI in hostname",           risk: "Critical" },
  { pattern: /\brtu\b/i,          label: "RTU in hostname",           risk: "Critical" },
  { pattern: /\bdcs\b/i,          label: "DCS in hostname",           risk: "Critical" },
  { pattern: /\bied\b/i,          label: "IED in hostname",           risk: "High" },
  // Historian / data servers
  { pattern: /\bhistorian\b/i,    label: "Historian server",          risk: "High" },
  { pattern: /\bopi\b/i,          label: "OPC/OPI server",            risk: "High" },
  { pattern: /\bopc\b/i,          label: "OPC server",                risk: "High" },
  // Field devices
  { pattern: /\bfield\b/i,        label: "Field device",              risk: "High" },
  { pattern: /\bsensor\b/i,       label: "Sensor in hostname",        risk: "Medium" },
  { pattern: /\bactuator\b/i,     label: "Actuator in hostname",      risk: "High" },
  { pattern: /\bvalve\b/i,        label: "Valve controller",          risk: "High" },
  { pattern: /\bpump\b/i,         label: "Pump controller",           risk: "High" },
  { pattern: /\bmotor\b/i,        label: "Motor controller",          risk: "High" },
  // Network infrastructure
  { pattern: /\bfirewall\b/i,     label: "Firewall in hostname",      risk: "Medium" },
  { pattern: /\bswitch\b/i,       label: "Switch in hostname",        risk: "Low" },
  { pattern: /\brouter\b/i,       label: "Router in hostname",        risk: "Low" },
  // Vendor-specific naming
  { pattern: /s7-\d+/i,           label: "Siemens S7 PLC",            risk: "Critical" },
  { pattern: /\bsimatic\b/i,      label: "Siemens SIMATIC",           risk: "Critical" },
  { pattern: /\bcompactlogix\b/i, label: "Rockwell CompactLogix",     risk: "Critical" },
  { pattern: /\bcontrollogix\b/i, label: "Rockwell ControlLogix",     risk: "Critical" },
  { pattern: /\bmodicon\b/i,      label: "Schneider Modicon",         risk: "Critical" },
  { pattern: /\bquantum\b/i,      label: "Schneider Quantum PLC",     risk: "Critical" },
  // Protocol indicators
  { pattern: /\bmodbus\b/i,       label: "Modbus device",             risk: "High" },
  { pattern: /\bdnp3\b/i,         label: "DNP3 device",               risk: "High" },
  { pattern: /\bprofinet\b/i,     label: "PROFINET device",           risk: "High" },
  { pattern: /\bethernet-ip\b/i,  label: "EtherNet/IP device",        risk: "High" },
];

function scoreHostname(hostname: string | null, netbiosName: string | null): { risk: RiskLevel; reason: string } | null {
  const names = [hostname, netbiosName].filter(Boolean) as string[];
  if (names.length === 0) return null;
  let highestRisk: RiskLevel = "Low";
  const reasons: string[] = [];
  const riskOrder: RiskLevel[] = ["Low", "Medium", "High", "Critical"];
  for (const name of names) {
    for (const { pattern, label, risk } of HOSTNAME_PATTERNS) {
      if (pattern.test(name)) {
        reasons.push(`${label} ("${name}")`);
        if (riskOrder.indexOf(risk) > riskOrder.indexOf(highestRisk)) {
          highestRisk = risk;
        }
      }
    }
  }
  if (reasons.length === 0) return null;
  return { risk: highestRisk, reason: reasons.join("; ") };
}

// ── Composite Risk Scorer ─────────────────────────────────────────────────────
const RISK_ORDER: RiskLevel[] = ["Low", "Medium", "High", "Critical"];

function maxRisk(a: RiskLevel, b: RiskLevel): RiskLevel {
  return RISK_ORDER.indexOf(a) >= RISK_ORDER.indexOf(b) ? a : b;
}

export function scoreDevice(device: {
  ip: string;
  ttl: number | null;
  mac: string | null;
  hostname: string | null;
  netbiosName: string | null;
}): RiskResult {
  const reasons: string[] = [];
  let overallRisk: RiskLevel = "Low";

  const ttlResult = scoreTtl(device.ttl);
  if (ttlResult) {
    reasons.push(ttlResult.reason);
    overallRisk = maxRisk(overallRisk, ttlResult.risk);
  }

  const macResult = scoreMac(device.mac);
  if (macResult) {
    reasons.push(macResult.reason);
    overallRisk = maxRisk(overallRisk, macResult.risk);
  }

  const hostnameResult = scoreHostname(device.hostname, device.netbiosName);
  if (hostnameResult) {
    reasons.push(hostnameResult.reason);
    overallRisk = maxRisk(overallRisk, hostnameResult.risk);
  }

  // Fallback: if no signals, mark as Low with a note
  if (reasons.length === 0) {
    reasons.push("No ICS/OT indicators detected");
  }

  return { score: overallRisk, reasons };
}
