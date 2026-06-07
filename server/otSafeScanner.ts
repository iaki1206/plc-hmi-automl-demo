/**
 * otSafeScanner.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * OT-Safe passive network scanning service.
 *
 * Design principles (ICS/OT safety):
 *  • NO TCP SYN probes (no port scanning)
 *  • NO UDP floods
 *  • NO service banner grabbing
 *  • Only read-only, passive methods: ICMP ping, ARP table, DNS reverse, traceroute, NetBIOS
 *  • Configurable inter-packet delay (100 ms – 2000 ms)
 *  • Configurable max concurrent pings (1 – 5)
 *  • Auto-detects Linux vs Windows and uses appropriate commands
 *
 * Supported methods:
 *  1. ping_sweep      — ICMP echo to each host in CIDR (one at a time, with delay)
 *  2. arp_table       — Read OS ARP cache (arp -a / Get-NetNeighbor)
 *  3. traceroute      — Path discovery (traceroute / tracert) to a single target
 *  4. netbios         — NetBIOS name query (nmblookup / nbtstat)
 *  5. dns_reverse     — Reverse DNS lookup for discovered IPs
 *  6. combined        — ping_sweep → arp_table → dns_reverse (full passive profile)
 */

import { exec, spawn } from "child_process";
import { promisify } from "util";
import * as os from "os";

const execAsync = promisify(exec);

// ── Types ──────────────────────────────────────────────────────────────────────

export type SafeScanMethod =
  | "ping_sweep"
  | "arp_table"
  | "traceroute"
  | "netbios"
  | "dns_reverse"
  | "combined";

export type ScanIntensity = "minimal" | "low" | "medium";

export interface SafeScanConfig {
  target: string; // CIDR (192.168.1.0/24) or single IP or range (192.168.1.1-50)
  method: SafeScanMethod;
  delayMs: number; // Inter-packet delay in ms (100 – 2000)
  maxConcurrent: number; // Max parallel pings (1 – 5)
  intensity: ScanIntensity;
  timeoutMs?: number; // Per-host timeout (default 1000 ms)
}

export interface SafeScanDevice {
  ip: string;
  hostname: string | null;
  mac: string | null;
  reachable: boolean;
  rttMs: number | null;
  netbiosName: string | null;
  ttl: number | null;
  method: string;
  discoveredAt: Date;
}

export interface SafeScanProgress {
  total: number;
  completed: number;
  found: number;
  currentTarget: string;
  phase: string;
  log: string[];
}

// ── Utility: CIDR/range expansion ─────────────────────────────────────────────

function ipToInt(ip: string): number {
  return (
    ip.split(".").reduce((acc, oct) => (acc << 8) + parseInt(oct, 10), 0) >>> 0
  );
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(
    "."
  );
}

export function expandTargets(target: string): string[] {
  // Single IP
  if (/^\d+\.\d+\.\d+\.\d+$/.test(target)) return [target];

  // CIDR notation
  if (target.includes("/")) {
    const [base, prefixStr] = target.split("/");
    const prefix = parseInt(prefixStr, 10);
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    const network = (ipToInt(base) & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const hosts: string[] = [];
    // Skip network and broadcast addresses; limit to /16 (65534 hosts) max
    const count = Math.min(broadcast - network - 1, 65534);
    for (let i = 1; i <= count; i++) {
      hosts.push(intToIp((network + i) >>> 0));
    }
    return hosts;
  }

  // Range: 192.168.1.1-50 or 192.168.1.1-192.168.1.50
  if (target.includes("-")) {
    const parts = target.split("-");
    if (parts.length === 2) {
      const startIp = parts[0].trim();
      const endPart = parts[1].trim();
      const endIp = endPart.includes(".")
        ? endPart
        : startIp.replace(/\d+$/, endPart);
      const start = ipToInt(startIp);
      const end = ipToInt(endIp);
      const hosts: string[] = [];
      for (let i = start; i <= end && i - start < 65534; i++) {
        hosts.push(intToIp(i >>> 0));
      }
      return hosts;
    }
  }

  return [target];
}

// ── OS detection ───────────────────────────────────────────────────────────────

const IS_WINDOWS = os.platform() === "win32";

// ── Ping (single host, ICMP only) ─────────────────────────────────────────────

export async function pingHost(
  ip: string,
  timeoutMs = 1000
): Promise<{ reachable: boolean; rttMs: number | null; ttl: number | null }> {
  try {
    const timeoutSec = Math.max(1, Math.round(timeoutMs / 1000));
    let cmd: string;
    if (IS_WINDOWS) {
      cmd = `ping -n 1 -w ${timeoutMs} ${ip}`;
    } else {
      cmd = `ping -c 1 -W ${timeoutSec} -q ${ip}`;
    }
    const { stdout } = await execAsync(cmd, { timeout: timeoutMs + 2000 });

    // Parse RTT
    let rttMs: number | null = null;
    let ttl: number | null = null;

    if (IS_WINDOWS) {
      const rttMatch =
        stdout.match(/Average\s*=\s*(\d+)ms/i) ||
        stdout.match(/time[<=](\d+)ms/i);
      if (rttMatch) rttMs = parseInt(rttMatch[1], 10);
      const ttlMatch = stdout.match(/TTL=(\d+)/i);
      if (ttlMatch) ttl = parseInt(ttlMatch[1], 10);
    } else {
      const rttMatch = stdout.match(/min\/avg\/max[^=]*=\s*[\d.]+\/([\d.]+)/);
      if (rttMatch) rttMs = parseFloat(rttMatch[1]);
      const ttlMatch = stdout.match(/ttl=(\d+)/i);
      if (ttlMatch) ttl = parseInt(ttlMatch[1], 10);
    }

    return { reachable: true, rttMs, ttl };
  } catch {
    return { reachable: false, rttMs: null, ttl: null };
  }
}

// ── ARP table read ─────────────────────────────────────────────────────────────

export interface ArpEntry {
  ip: string;
  mac: string;
  type: string;
}

export async function readArpTable(filterSubnet?: string): Promise<ArpEntry[]> {
  try {
    let cmd: string;
    if (IS_WINDOWS) {
      cmd = "arp -a";
    } else {
      cmd = "arp -n";
    }
    const { stdout } = await execAsync(cmd, { timeout: 5000 });
    const entries: ArpEntry[] = [];

    if (IS_WINDOWS) {
      // Windows: "  192.168.1.1     aa-bb-cc-dd-ee-ff     dynamic"
      const lines = stdout.split("\n");
      for (const line of lines) {
        const m = line.match(/(\d+\.\d+\.\d+\.\d+)\s+([\w-]+)\s+(\w+)/);
        if (m && m[2] !== "ff-ff-ff-ff-ff-ff") {
          entries.push({
            ip: m[1],
            mac: m[2].toUpperCase().replace(/-/g, ":"),
            type: m[3],
          });
        }
      }
    } else {
      // Linux: "192.168.1.1 ether aa:bb:cc:dd:ee:ff C eth0"
      const lines = stdout.split("\n");
      for (const line of lines) {
        const m = line.match(/^(\d+\.\d+\.\d+\.\d+)\s+\S+\s+([\w:]+)\s+(\w+)/);
        if (m && m[2] !== "00:00:00:00:00:00") {
          entries.push({ ip: m[1], mac: m[2].toUpperCase(), type: m[3] });
        }
      }
    }

    if (filterSubnet) {
      const prefix = filterSubnet
        .split("/")[0]
        .split(".")
        .slice(0, 3)
        .join(".");
      return entries.filter(e => e.ip.startsWith(prefix));
    }
    return entries;
  } catch {
    return [];
  }
}

// ── DNS reverse lookup ─────────────────────────────────────────────────────────

export async function reverseDns(ip: string): Promise<string | null> {
  try {
    let cmd: string;
    if (IS_WINDOWS) {
      cmd = `nslookup ${ip}`;
    } else {
      cmd = `host -W 2 ${ip}`;
    }
    const { stdout } = await execAsync(cmd, { timeout: 3000 });
    if (IS_WINDOWS) {
      const m = stdout.match(/Name:\s+(\S+)/i);
      return m ? m[1] : null;
    } else {
      const m = stdout.match(/domain name pointer (.+)\./);
      return m ? m[1] : null;
    }
  } catch {
    return null;
  }
}

// ── NetBIOS name query ─────────────────────────────────────────────────────────

export async function netbiosQuery(ip: string): Promise<string | null> {
  try {
    let cmd: string;
    if (IS_WINDOWS) {
      cmd = `nbtstat -A ${ip}`;
    } else {
      // nmblookup must be installed (samba-common-bin)
      cmd = `nmblookup -A ${ip}`;
    }
    const { stdout } = await execAsync(cmd, { timeout: 3000 });
    if (IS_WINDOWS) {
      const m = stdout.match(/^\s+(\S+)\s+<00>\s+UNIQUE/m);
      return m ? m[1].trim() : null;
    } else {
      const m = stdout.match(/^\s+(\S+)\s+<00>\s+-\s+[BM]/m);
      return m ? m[1].trim() : null;
    }
  } catch {
    return null;
  }
}

// ── Traceroute (single target) ─────────────────────────────────────────────────

export interface TracerouteHop {
  hop: number;
  ip: string | null;
  hostname: string | null;
  rttMs: number | null;
}

export async function runTraceroute(
  target: string,
  maxHops = 15
): Promise<TracerouteHop[]> {
  try {
    let cmd: string;
    if (IS_WINDOWS) {
      cmd = `tracert -d -h ${maxHops} -w 1000 ${target}`;
    } else {
      cmd = `traceroute -n -m ${maxHops} -w 1 ${target}`;
    }
    const { stdout } = await execAsync(cmd, { timeout: 30000 });
    const hops: TracerouteHop[] = [];
    const lines = stdout.split("\n");

    for (const line of lines) {
      if (IS_WINDOWS) {
        const m = line.match(/^\s+(\d+)\s+(?:<?\s*(\d+)\s*ms|(\*))/);
        if (m) {
          const ipMatch = line.match(/(\d+\.\d+\.\d+\.\d+)/);
          hops.push({
            hop: parseInt(m[1], 10),
            ip: ipMatch ? ipMatch[1] : null,
            hostname: null,
            rttMs: m[2] ? parseInt(m[2], 10) : null,
          });
        }
      } else {
        const m = line.match(
          /^\s*(\d+)\s+(?:(\d+\.\d+\.\d+\.\d+)|\*)\s+(?:([\d.]+)\s*ms|\*)/
        );
        if (m) {
          hops.push({
            hop: parseInt(m[1], 10),
            ip: m[2] || null,
            hostname: null,
            rttMs: m[3] ? parseFloat(m[3]) : null,
          });
        }
      }
    }
    return hops;
  } catch {
    return [];
  }
}

// ── Sleep helper ───────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Main: runSafeScan ──────────────────────────────────────────────────────────

export interface SafeScanResult {
  devices: SafeScanDevice[];
  arpEntries: ArpEntry[];
  tracerouteHops: TracerouteHop[];
  log: string[];
  startedAt: Date;
  finishedAt: Date;
  method: SafeScanMethod;
  target: string;
  totalHosts: number;
  reachableHosts: number;
}

export async function runSafeScan(
  config: SafeScanConfig,
  onProgress?: (progress: SafeScanProgress) => void
): Promise<SafeScanResult> {
  const log: string[] = [];
  const devices: SafeScanDevice[] = [];
  let arpEntries: ArpEntry[] = [];
  let tracerouteHops: TracerouteHop[] = [];
  const startedAt = new Date();

  const addLog = (msg: string) => {
    const ts = new Date().toISOString().slice(11, 23);
    log.push(`[${ts}] ${msg}`);
  };

  const timeoutMs = config.timeoutMs ?? 1000;
  const delay = Math.max(100, Math.min(2000, config.delayMs));
  const maxConcurrent = Math.max(1, Math.min(5, config.maxConcurrent));

  addLog(
    `OT Safe Scan started — method: ${config.method}, target: ${config.target}`
  );
  addLog(
    `Safety settings: delay=${delay}ms, maxConcurrent=${maxConcurrent}, timeout=${timeoutMs}ms`
  );
  addLog(
    `Platform: ${IS_WINDOWS ? "Windows (PowerShell/CMD)" : "Linux (bash)"}`
  );

  // ── ARP Table ──────────────────────────────────────────────────────────────
  if (config.method === "arp_table" || config.method === "combined") {
    addLog("Reading OS ARP cache (passive, no packets sent)…");
    arpEntries = await readArpTable(config.target);
    addLog(`ARP cache: ${arpEntries.length} entries found`);

    for (const entry of arpEntries) {
      const hostname = await reverseDns(entry.ip);
      devices.push({
        ip: entry.ip,
        hostname,
        mac: entry.mac,
        reachable: true,
        rttMs: null,
        netbiosName: null,
        ttl: null,
        method: "arp_table",
        discoveredAt: new Date(),
      });
      addLog(
        `  ARP: ${entry.ip} → MAC ${entry.mac}${hostname ? ` (${hostname})` : ""}`
      );
    }
  }

  // ── Ping Sweep ─────────────────────────────────────────────────────────────
  if (config.method === "ping_sweep" || config.method === "combined") {
    const targets = expandTargets(config.target);
    addLog(
      `Ping sweep: ${targets.length} hosts in range (ICMP only, no TCP/UDP probes)`
    );

    let completed = 0;
    const found = devices.length;

    // Process in batches of maxConcurrent
    for (let i = 0; i < targets.length; i += maxConcurrent) {
      const batch = targets.slice(i, i + maxConcurrent);
      const results = await Promise.all(
        batch.map(ip => pingHost(ip, timeoutMs).then(r => ({ ip, ...r })))
      );

      for (const r of results) {
        completed++;
        if (r.reachable) {
          const existing = devices.find(d => d.ip === r.ip);
          if (!existing) {
            const hostname =
              config.method === "combined" ? await reverseDns(r.ip) : null;
            devices.push({
              ip: r.ip,
              hostname,
              mac: null,
              reachable: true,
              rttMs: r.rttMs,
              netbiosName: null,
              ttl: r.ttl,
              method: "ping_sweep",
              discoveredAt: new Date(),
            });
          }
          addLog(
            `  PING: ${r.ip} → reachable (RTT: ${r.rttMs ?? "?"}ms, TTL: ${r.ttl ?? "?"})`
          );
        }
      }

      onProgress?.({
        total: targets.length,
        completed,
        found: devices.length,
        currentTarget: batch[batch.length - 1],
        phase: "ping_sweep",
        log: [...log],
      });

      // Inter-batch delay (OT safety)
      if (i + maxConcurrent < targets.length) {
        await sleep(delay);
      }
    }
    addLog(
      `Ping sweep complete: ${devices.filter(d => d.method === "ping_sweep").length} new hosts found`
    );
  }

  // ── DNS Reverse Lookup ─────────────────────────────────────────────────────
  if (config.method === "dns_reverse") {
    const targets = expandTargets(config.target);
    addLog(
      `DNS reverse lookup: ${targets.length} hosts (read-only, no packets to OT devices)`
    );
    for (const ip of targets) {
      const hostname = await reverseDns(ip);
      if (hostname) {
        devices.push({
          ip,
          hostname,
          mac: null,
          reachable: null as unknown as boolean,
          rttMs: null,
          netbiosName: null,
          ttl: null,
          method: "dns_reverse",
          discoveredAt: new Date(),
        });
        addLog(`  DNS: ${ip} → ${hostname}`);
      }
      await sleep(delay);
    }
  }

  // ── NetBIOS Query ──────────────────────────────────────────────────────────
  if (config.method === "netbios") {
    const targets = expandTargets(config.target);
    addLog(
      `NetBIOS name query: ${targets.length} hosts (UDP 137, single query per host)`
    );
    for (const ip of targets) {
      const name = await netbiosQuery(ip);
      if (name) {
        const existing = devices.find(d => d.ip === ip);
        if (existing) {
          existing.netbiosName = name;
        } else {
          devices.push({
            ip,
            hostname: null,
            mac: null,
            reachable: true,
            rttMs: null,
            netbiosName: name,
            ttl: null,
            method: "netbios",
            discoveredAt: new Date(),
          });
        }
        addLog(`  NetBIOS: ${ip} → ${name}`);
      }
      await sleep(delay);
    }
  }

  // ── Traceroute ─────────────────────────────────────────────────────────────
  if (config.method === "traceroute") {
    addLog(`Traceroute to ${config.target} (max 15 hops, ICMP only)`);
    tracerouteHops = await runTraceroute(config.target, 15);
    addLog(`Traceroute complete: ${tracerouteHops.length} hops discovered`);
    for (const hop of tracerouteHops) {
      if (hop.ip) {
        addLog(
          `  Hop ${hop.hop}: ${hop.ip}${hop.rttMs ? ` (${hop.rttMs}ms)` : " (*)"}`
        );
        devices.push({
          ip: hop.ip,
          hostname: hop.hostname,
          mac: null,
          reachable: true,
          rttMs: hop.rttMs,
          netbiosName: null,
          ttl: null,
          method: "traceroute",
          discoveredAt: new Date(),
        });
      }
    }
  }

  const finishedAt = new Date();
  const durationSec = (
    (finishedAt.getTime() - startedAt.getTime()) /
    1000
  ).toFixed(1);
  addLog(
    `Scan complete in ${durationSec}s — ${devices.length} devices discovered`
  );
  addLog(
    "OT network was NOT disturbed: no TCP SYN, no UDP flood, no banner grabbing."
  );

  return {
    devices,
    arpEntries,
    tracerouteHops,
    log,
    startedAt,
    finishedAt,
    method: config.method,
    target: config.target,
    totalHosts: expandTargets(config.target).length,
    reachableHosts: devices.filter(d => d.reachable).length,
  };
}
