/**
 * nmapScanner.ts
 * Wraps the system nmap binary to perform OT/IT network discovery.
 * Returns structured device data: IP, MAC, hostname, OS, firmware (from banner), open ports.
 *
 * IMPORTANT: nmap requires the application to run on a machine with network access
 * to the target CIDR. When deployed locally (laptop with RJ45 or WiFi in OT network),
 * this will scan real devices. In cloud deployment, it scans the cloud network.
 */

import { exec, execSync } from "child_process";
import { promisify } from "util";
import { parseStringPromise } from "xml2js";

const execAsync = promisify(exec);

// ── nmap availability check ────────────────────────────────────────────────────
/**
 * Returns the path to nmap if available, or null if not installed.
 * Cached after first call.
 */
let _nmapAvailable: boolean | null = null;
export function isNmapAvailable(): boolean {
  if (_nmapAvailable !== null) return _nmapAvailable;
  try {
    execSync("nmap --version", { stdio: "ignore", timeout: 3000 });
    _nmapAvailable = true;
  } catch {
    _nmapAvailable = false;
  }
  return _nmapAvailable;
}

export const NMAP_UNAVAILABLE_MSG =
  "nmap is not installed in this environment. " +
  "Active scanning requires nmap to be available on the host machine. " +
  "To use this feature, run the application locally on a machine with nmap installed " +
  "(Linux: sudo apt install nmap · macOS: brew install nmap · Windows: https://nmap.org/download). " +
  "The OT-Safe passive scan tab works without nmap.";

// ── Port profiles ──────────────────────────────────────────────────────────────
export const PORT_PROFILES = {
  OT: "20,21,22,23,80,102,443,502,1089,1090,1091,2222,4840,20000,34962,34963,34964,44818,47808,55000",
  IT: "21,22,23,25,53,80,110,135,139,143,389,443,445,3306,3389,5432,8080,8443",
  Full: "1-1024,1433,1521,3306,3389,4840,8080,8443,44818,47808,502,102,20000",
} as const;

export type PortProfile = keyof typeof PORT_PROFILES;

// ── Inferred device type from open ports / OS ──────────────────────────────────
function inferDeviceType(ports: ParsedPort[], osName: string): string {
  const portNums = ports.map(p => p.port);
  if (portNums.includes(502)) return "PLC (Modbus)";
  if (portNums.includes(102)) return "PLC/HMI (S7comm)";
  if (portNums.includes(44818)) return "PLC (EtherNet/IP)";
  if (portNums.includes(4840)) return "OPC-UA Server";
  if (portNums.includes(47808)) return "BACnet Device";
  if (portNums.includes(20000)) return "DNP3 Device";
  if (portNums.includes(3389)) return "Windows Workstation";
  if (portNums.includes(3306) || portNums.includes(5432))
    return "Database Server";
  if (portNums.includes(80) || portNums.includes(443))
    return "Web Server / HMI";
  if (portNums.includes(22)) return "Linux Server";
  if (osName.toLowerCase().includes("windows")) return "Windows Device";
  if (osName.toLowerCase().includes("linux")) return "Linux Device";
  if (osName.toLowerCase().includes("cisco")) return "Network Switch";
  return "Unknown Device";
}

// ── Infer OT/IT zone from IP range ────────────────────────────────────────────
function inferZone(
  ip: string,
  ports: ParsedPort[]
): "IT" | "OT" | "DMZ" | "Unknown" {
  const portNums = ports.map(p => p.port);
  const hasOtPort = portNums.some(p =>
    [502, 102, 44818, 4840, 47808, 20000, 34962, 34963, 34964].includes(p)
  );
  if (hasOtPort) return "OT";
  const parts = ip.split(".");
  if (parts.length === 4) {
    const third = parseInt(parts[2]);
    // Common OT subnet conventions: .10.x, .20.x, .100.x
    if ([10, 20, 100].includes(third)) return "OT";
    if ([1, 2, 3, 50].includes(third)) return "IT";
    if ([200, 254].includes(third)) return "DMZ";
  }
  return "Unknown";
}

export interface ParsedPort {
  port: number;
  protocol: string;
  service: string;
  version: string;
  state: string;
}

export interface ScannedDeviceResult {
  ipAddress: string;
  macAddress: string | null;
  hostname: string | null;
  osName: string | null;
  osAccuracy: number | null;
  vendor: string | null;
  firmware: string | null;
  openPorts: ParsedPort[];
  deviceType: string;
  zone: "IT" | "OT" | "DMZ" | "Unknown";
}

// ── Parse nmap XML output ──────────────────────────────────────────────────────
async function parseNmapXml(xml: string): Promise<ScannedDeviceResult[]> {
  const parsed = await parseStringPromise(xml, { explicitArray: true });
  const hosts = parsed?.nmaprun?.host ?? [];
  const results: ScannedDeviceResult[] = [];

  for (const host of hosts) {
    // Skip hosts that are down
    const status = host?.status?.[0]?.$?.state;
    if (status !== "up") continue;

    // IP address
    const addresses: Array<{
      $: { addrtype: string; addr: string; vendor?: string };
    }> = host?.address ?? [];
    const ipEntry = addresses.find(a => a.$?.addrtype === "ipv4");
    const macEntry = addresses.find(a => a.$?.addrtype === "mac");
    const ipAddress = ipEntry?.$?.addr ?? "";
    if (!ipAddress) continue;

    const macAddress = macEntry?.$?.addr ?? null;
    const vendor = macEntry?.$?.vendor ?? null;

    // Hostname
    const hostnameEntries = host?.hostnames?.[0]?.hostname ?? [];
    const hostname =
      hostnameEntries.find(
        (h: { $: { type: string; name: string } }) => h.$?.type === "PTR"
      )?.$?.name ??
      hostnameEntries[0]?.$?.name ??
      null;

    // OS detection
    let osName: string | null = null;
    let osAccuracy: number | null = null;
    const osMatches = host?.os?.[0]?.osmatch ?? [];
    if (osMatches.length > 0) {
      osName = osMatches[0]?.$?.name ?? null;
      osAccuracy = parseInt(osMatches[0]?.$?.accuracy ?? "0") || null;
    }

    // Open ports
    const openPorts: ParsedPort[] = [];
    let firmware: string | null = null;
    const portEntries = host?.ports?.[0]?.port ?? [];
    for (const p of portEntries) {
      const state = p?.state?.[0]?.$?.state;
      if (state !== "open") continue;
      const portNum = parseInt(p?.$?.portid ?? "0");
      const protocol = p?.$?.protocol ?? "tcp";
      const serviceEntry = p?.service?.[0];
      const service = serviceEntry?.$?.name ?? "";
      const version = [
        serviceEntry?.$?.product,
        serviceEntry?.$?.version,
        serviceEntry?.$?.extrainfo,
      ]
        .filter(Boolean)
        .join(" ");

      openPorts.push({ port: portNum, protocol, service, version, state });

      // Extract firmware from banner/version strings
      if (!firmware && version) {
        const fwMatch = version.match(/firmware[:\s]+([^\s,;]+)/i);
        if (fwMatch) firmware = fwMatch[1];
        else if (version.length > 0 && version.length < 80) firmware = version;
      }
    }

    const deviceType = inferDeviceType(openPorts, osName ?? "");
    const zone = inferZone(ipAddress, openPorts);

    results.push({
      ipAddress,
      macAddress,
      hostname,
      osName,
      osAccuracy,
      vendor,
      firmware,
      openPorts,
      deviceType,
      zone,
    });
  }

  return results;
}

// ── Main scan function ─────────────────────────────────────────────────────────
export async function runNmapScan(
  cidr: string,
  portProfile: PortProfile,
  timeoutSeconds = 120
): Promise<ScannedDeviceResult[]> {
  // Check nmap availability before attempting to run
  if (!isNmapAvailable()) {
    throw new Error(NMAP_UNAVAILABLE_MSG);
  }

  const ports = PORT_PROFILES[portProfile];

  // Build nmap command:
  // -sV: version detection (for firmware/service info)
  // -O: OS detection
  // --osscan-guess: aggressive OS guessing
  // -p: specific ports
  // -T4: aggressive timing (faster)
  // --host-timeout: per-host timeout
  // -oX -: XML output to stdout
  // --script: banner grab for firmware info
  const nmapCmd = [
    "nmap",
    "-sV",
    "--version-intensity",
    "5",
    "-O",
    "--osscan-guess",
    "-p",
    ports,
    "-T4",
    `--host-timeout ${Math.min(timeoutSeconds, 30)}s`,
    "--script",
    "banner",
    "-oX",
    "-",
    cidr,
  ].join(" ");

  try {
    const { stdout, stderr } = await execAsync(nmapCmd, {
      timeout: timeoutSeconds * 1000,
      maxBuffer: 10 * 1024 * 1024, // 10MB
    });

    if (!stdout || stdout.trim().length === 0) {
      // nmap may require root for OS detection; try without -O
      const fallbackCmd = [
        "nmap",
        "-sV",
        "--version-intensity",
        "3",
        "-p",
        ports,
        "-T4",
        `--host-timeout ${Math.min(timeoutSeconds, 30)}s`,
        "-oX",
        "-",
        cidr,
      ].join(" ");
      const fallback = await execAsync(fallbackCmd, {
        timeout: timeoutSeconds * 1000,
        maxBuffer: 10 * 1024 * 1024,
      });
      return parseNmapXml(fallback.stdout);
    }

    return parseNmapXml(stdout);
  } catch (err: unknown) {
    const error = err as { stdout?: string; stderr?: string; message?: string };
    // If nmap returned partial results (timeout), try to parse what we have
    if (error.stdout && error.stdout.includes("</nmaprun>")) {
      return parseNmapXml(error.stdout);
    }
    throw new Error(`nmap scan failed: ${error.message ?? String(err)}`);
  }
}
