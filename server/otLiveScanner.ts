/**
 * OT Live Network Scanner
 * ---------------------------------------------------------------------------
 * Scanare activă + pasivă a rețelei pentru descoperirea echipamentelor OT,
 * cu fingerprinting automat folosind otDeviceRegistry.
 *
 * Straturi de scanare:
 *   1. Pasiv  — ARP cache + DNS reverse (zero pachete OT, safe always)
 *   2. Activ  — ICMP ping sweep (OT-safe, cu delay configurabil)
 *   3. Profil — Scanare porturi OT via nmap (LIVE_SCAN_ENABLED=1)
 *   4. Finger — Fingerprinting automat (OUI + porturi + banner)
 *
 * Emite rezultatele live prin WebSocket (/api/ws/plc canal extins)
 * și prin broadcastScanProgress() la fel ca DataIngestion.tsx.
 *
 * Env:
 *   LIVE_SCAN_ENABLED    — "1" activează scanarea de porturi via nmap
 *   SCAN_SUBNET          — ex: "192.168.1.0/24" (default: detectat automat)
 *   SCAN_DELAY_MS        — Delay inter-pachete în ms (default: 200)
 *   SCAN_INTENSITY       — "minimal" | "low" | "medium" (default: "low")
 */

import { EventEmitter } from "events";
import { logger } from "./logger";
import {
  readArpTable,
  reverseDns,
  pingHost,
  expandTargets,
  type SafeScanDevice,
} from "./otSafeScanner";
import { runNmapScan, isNmapAvailable } from "./nmapScanner";
import {
  fingerprintDevice,
  getAllOtPorts,
  type FingerprintResult,
  type OtVendor,
  type OtDeviceClass,
  type OtProtocol,
  type SecurityLevel,
} from "./otDeviceRegistry";
import * as os from "os";

// ─── Tipuri ───────────────────────────────────────────────────────────────────

export interface DiscoveredOtDevice {
  ip: string;
  mac: string | null;
  hostname: string | null;
  reachable: boolean;
  rttMs: number | null;
  ttl: number | null;

  // Fingerprint
  vendor: OtVendor;
  deviceClass: OtDeviceClass;
  modelFamily: string;
  protocols: OtProtocol[];
  iec62443Level: SecurityLevel;
  firmwareEol: boolean;
  fingerprintConfidence: number;
  matchedBy: string[];
  notes?: string;

  // Porturi deschise (din nmap, dacă disponibil)
  openPorts: number[];
  banner: string | null;

  // Risc calculat
  riskScore: number;            // 0-100
  riskFactors: string[];

  discoveredAt: string;
  method: "arp" | "ping" | "nmap" | "combined";
}

export interface ScanProgress {
  phase: "passive" | "ping" | "nmap" | "fingerprint" | "complete" | "error";
  current: number;
  total: number;
  found: number;
  message: string;
  devices: DiscoveredOtDevice[];
}

export type ScanStatus = "idle" | "running" | "complete" | "error";

// ─── Event Bus ────────────────────────────────────────────────────────────────

class ScanEventBus extends EventEmitter {
  private static _inst: ScanEventBus;
  static get() {
    if (!ScanEventBus._inst) ScanEventBus._inst = new ScanEventBus();
    return ScanEventBus._inst;
  }
}

export const scanEventBus = ScanEventBus.get();

// ─── State ────────────────────────────────────────────────────────────────────

let currentScanStatus: ScanStatus = "idle";
let lastScanResult: DiscoveredOtDevice[] = [];
let lastScanAt: Date | null = null;

export function getScanStatus(): ScanStatus { return currentScanStatus; }
export function getLastScanResult(): DiscoveredOtDevice[] { return lastScanResult; }
export function getLastScanAt(): Date | null { return lastScanAt; }

// ─── Detectare subnet local ──────────────────────────────────────────────────

export function detectLocalSubnet(): string {
  const configured = process.env.SCAN_SUBNET;
  if (configured) return configured;

  const ifaces = os.networkInterfaces();
  for (const [, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        // Convertim netmask în prefix
        const parts = addr.netmask.split(".").map(Number);
        const prefix = parts.reduce((sum, p) => sum + p.toString(2).split("0").join("").length, 0);
        return `${addr.address.split(".").slice(0, 3).join(".")}.0/${prefix}`;
      }
    }
  }
  return "192.168.1.0/24"; // Fallback
}

// ─── Calcul scor de risc ──────────────────────────────────────────────────────

function calculateRiskScore(device: Partial<DiscoveredOtDevice>): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  // EoL firmware
  if (device.firmwareEol) {
    score += 30;
    factors.push("EoL firmware — no security patches");
  }

  // Nivel IEC 62443 scăzut
  const levelScore: Record<SecurityLevel, number> = { SL0: 25, SL1: 10, SL2: 0, SL3: 0, SL4: 0 };
  const lvl = device.iec62443Level ?? "SL0";
  score += levelScore[lvl] ?? 0;
  if (lvl === "SL0") factors.push("No IEC 62443 security (SL0)");

  // Porturi nesecurizate expuse
  const dangerousPorts: Record<number, string> = {
    23: "Telnet exposed", 21: "FTP exposed", 80: "HTTP (unencrypted) HMI",
    102: "S7comm — no auth in older firmware", 502: "Modbus TCP — no auth by design",
    20000: "DNP3 — limited auth", 44818: "EtherNet/IP — verify CIP security",
  };
  for (const port of device.openPorts ?? []) {
    if (dangerousPorts[port]) {
      score += 15;
      factors.push(dangerousPorts[port]);
    }
  }

  // Confidence scăzut = dispozitiv necunoscut
  if ((device.fingerprintConfidence ?? 0) < 0.3) {
    score += 10;
    factors.push("Unknown device — unidentified OT asset");
  }

  // Dispozitiv Safety expus la rețea
  if (device.deviceClass === "Safety") {
    score += 10;
    factors.push("Safety controller — network exposure increases risk");
  }

  return { score: Math.min(100, score), factors };
}

// ─── Scanare completă ─────────────────────────────────────────────────────────

const DELAY_MS = Math.max(100, parseInt(process.env.SCAN_DELAY_MS ?? "200", 10) || 200);
const INTENSITY = (process.env.SCAN_INTENSITY ?? "low") as "minimal" | "low" | "medium";
const MAX_CONCURRENT = INTENSITY === "minimal" ? 1 : INTENSITY === "medium" ? 3 : 2;

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

function emit(progress: ScanProgress) {
  scanEventBus.emit("progress", progress);
}

export async function runOtNetworkScan(subnetOverride?: string): Promise<DiscoveredOtDevice[]> {
  if (currentScanStatus === "running") {
    logger.warn("[OT Scanner] Scan already running — ignoring request");
    return lastScanResult;
  }

  currentScanStatus = "running";
  const subnet = subnetOverride ?? detectLocalSubnet();
  const discovered = new Map<string, DiscoveredOtDevice>();

  logger.info(`[OT Scanner] Starting scan — subnet: ${subnet}, intensity: ${INTENSITY}, delay: ${DELAY_MS}ms`);

  try {
    // ── FAZA 1: ARP cache (complet pasiv) ────────────────────────────────────
    emit({ phase: "passive", current: 0, total: 0, found: 0, message: "Reading ARP cache (passive)...", devices: [] });

    const arpEntries = await readArpTable(subnet);
    logger.info(`[OT Scanner] ARP cache: ${arpEntries.length} entries`);

    for (const entry of arpEntries) {
      const hostname = await reverseDns(entry.ip);
      const fp = fingerprintDevice({ mac: entry.mac, hostname });
      const { score, factors } = calculateRiskScore({ ...fp, fingerprintConfidence: fp.confidence, openPorts: [] });

      discovered.set(entry.ip, {
        ip: entry.ip, mac: entry.mac, hostname,
        reachable: true, rttMs: null, ttl: null,
        vendor: fp.vendor, deviceClass: fp.deviceClass, modelFamily: fp.modelFamily,
        protocols: fp.protocols, iec62443Level: fp.iec62443Level, firmwareEol: fp.firmwareEol,
        fingerprintConfidence: fp.confidence, matchedBy: fp.matchedBy, notes: fp.notes,
        openPorts: [], banner: null,
        riskScore: score, riskFactors: factors,
        discoveredAt: new Date().toISOString(),
        method: "arp",
      });
    }

    emit({ phase: "passive", current: arpEntries.length, total: arpEntries.length, found: discovered.size, message: `ARP: ${discovered.size} devices found`, devices: Array.from(discovered.values()) });

    // ── FAZA 2: Ping sweep ────────────────────────────────────────────────────
    const targets = expandTargets(subnet);
    logger.info(`[OT Scanner] Ping sweep: ${targets.length} hosts`);

    let pingDone = 0;
    for (let i = 0; i < targets.length; i += MAX_CONCURRENT) {
      const batch = targets.slice(i, i + MAX_CONCURRENT);
      const results = await Promise.all(
        batch.map(ip => pingHost(ip, 800).then(r => ({ ip, ...r })))
      );

      for (const r of results) {
        pingDone++;
        if (r.reachable && !discovered.has(r.ip)) {
          const hostname = await reverseDns(r.ip);
          const fp = fingerprintDevice({ hostname });
          const { score, factors } = calculateRiskScore({ ...fp, fingerprintConfidence: fp.confidence, openPorts: [] });

          discovered.set(r.ip, {
            ip: r.ip, mac: null, hostname,
            reachable: true, rttMs: r.rttMs, ttl: r.ttl,
            vendor: fp.vendor, deviceClass: fp.deviceClass, modelFamily: fp.modelFamily,
            protocols: fp.protocols, iec62443Level: fp.iec62443Level, firmwareEol: fp.firmwareEol,
            fingerprintConfidence: fp.confidence, matchedBy: fp.matchedBy, notes: fp.notes,
            openPorts: [], banner: null,
            riskScore: score, riskFactors: factors,
            discoveredAt: new Date().toISOString(),
            method: "ping",
          });
        } else if (r.reachable && discovered.has(r.ip)) {
          const dev = discovered.get(r.ip)!;
          dev.rttMs = r.rttMs;
          dev.ttl = r.ttl;
          dev.method = "combined";
        }
      }

      if (pingDone % 10 === 0 || pingDone === targets.length) {
        emit({
          phase: "ping", current: pingDone, total: targets.length, found: discovered.size,
          message: `Ping sweep: ${pingDone}/${targets.length} hosts checked, ${discovered.size} reachable`,
          devices: Array.from(discovered.values()),
        });
      }

      if (i + MAX_CONCURRENT < targets.length) await sleep(DELAY_MS);
    }

    // ── FAZA 3: Nmap (opțional, LIVE_SCAN_ENABLED=1) ─────────────────────────
    if (process.env.LIVE_SCAN_ENABLED === "1" && isNmapAvailable()) {
      const otPorts = getAllOtPorts().slice(0, 30).join(",");
      logger.info(`[OT Scanner] nmap active scan on ${discovered.size} reachable hosts`);

      const reachableIps = Array.from(discovered.values())
        .filter(d => d.reachable)
        .map(d => d.ip);

      emit({
        phase: "nmap", current: 0, total: reachableIps.length, found: discovered.size,
        message: `nmap: scanning ${reachableIps.length} OT devices for open ports...`,
        devices: Array.from(discovered.values()),
      });

      for (let i = 0; i < reachableIps.length; i++) {
        const ip = reachableIps[i];
        try {
          const nmapResults = await runNmapScan(ip, "OT", 30);
          const nmapDev = nmapResults.find(r => r.ipAddress === ip);

          if (nmapDev && discovered.has(ip)) {
            const dev = discovered.get(ip)!;
            dev.openPorts = nmapDev.openPorts.map(p => p.port);
            dev.banner = nmapDev.firmware ?? nmapDev.osName;
            dev.mac = dev.mac ?? nmapDev.macAddress;
            dev.method = "combined";

            // Re-fingerprint cu mai multă informație
            const fp = fingerprintDevice({
              mac: dev.mac,
              openPorts: dev.openPorts,
              banner: dev.banner,
              hostname: dev.hostname,
            });
            Object.assign(dev, fp);
            const { score, factors } = calculateRiskScore({ ...fp, openPorts: dev.openPorts });
            dev.riskScore = score;
            dev.riskFactors = factors;
          }
        } catch (err: any) {
          logger.debug("[OT Scanner] nmap failed for host", { ip, message: err?.message });
        }

        emit({
          phase: "nmap", current: i + 1, total: reachableIps.length, found: discovered.size,
          message: `nmap: ${i + 1}/${reachableIps.length} hosts profiled`,
          devices: Array.from(discovered.values()),
        });

        await sleep(DELAY_MS * 2); // Mai mult delay pentru nmap (e activ)
      }
    } else if (process.env.LIVE_SCAN_ENABLED === "1" && !isNmapAvailable()) {
      logger.warn("[OT Scanner] LIVE_SCAN_ENABLED=1 but nmap not available. Install nmap for port scanning.");
    }

    // ── FAZA 4: Fingerprint final ─────────────────────────────────────────────
    emit({
      phase: "fingerprint", current: 0, total: discovered.size, found: discovered.size,
      message: "Finalizing device fingerprints...", devices: Array.from(discovered.values()),
    });

    const results = Array.from(discovered.values());

    // Sortare: risc descrescător
    results.sort((a, b) => b.riskScore - a.riskScore);

    lastScanResult = results;
    lastScanAt = new Date();
    currentScanStatus = "complete";

    logger.info(`[OT Scanner] Complete — ${results.length} devices, ${results.filter(d => d.firmwareEol).length} EoL, ${results.filter(d => d.riskScore >= 50).length} high-risk`);

    emit({
      phase: "complete", current: results.length, total: results.length, found: results.length,
      message: `Scan complete — ${results.length} OT devices discovered`,
      devices: results,
    });

    return results;

  } catch (err: any) {
    currentScanStatus = "error";
    logger.error("[OT Scanner] Scan failed", { message: err?.message });
    emit({
      phase: "error", current: 0, total: 0, found: discovered.size,
      message: `Scan error: ${err?.message ?? "unknown"}`,
      devices: Array.from(discovered.values()),
    });
    return Array.from(discovered.values());
  }
}

/**
 * Scanare rapidă — doar ARP cache + fingerprint.
 * Complet pasivă, safe pentru medii OT critice.
 */
export async function runPassiveScan(): Promise<DiscoveredOtDevice[]> {
  const arpEntries = await readArpTable();
  const result: DiscoveredOtDevice[] = [];

  for (const entry of arpEntries) {
    const hostname = await reverseDns(entry.ip);
    const fp = fingerprintDevice({ mac: entry.mac, hostname });
    const { score, factors } = calculateRiskScore({ ...fp, fingerprintConfidence: fp.confidence, openPorts: [] });

    result.push({
      ip: entry.ip, mac: entry.mac, hostname,
      reachable: true, rttMs: null, ttl: null,
      vendor: fp.vendor, deviceClass: fp.deviceClass, modelFamily: fp.modelFamily,
      protocols: fp.protocols, iec62443Level: fp.iec62443Level, firmwareEol: fp.firmwareEol,
      fingerprintConfidence: fp.confidence, matchedBy: fp.matchedBy, notes: fp.notes,
      openPorts: [], banner: null,
      riskScore: score, riskFactors: factors,
      discoveredAt: new Date().toISOString(),
      method: "arp",
    });
  }

  lastScanResult = result;
  lastScanAt = new Date();
  return result;
}
