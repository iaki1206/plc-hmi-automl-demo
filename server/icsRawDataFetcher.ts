/**
 * ICS Raw Data Fetcher
 *
 * Pulls LIVE OT/ICS threat data from public, no-auth-required sources:
 *   1. CISA ICS-CERT advisories atom/RSS feed   → real CVE + vendor + protocol info
 *   2. CIRCL (circl.lu) CVE-Search public API   → ICS-tagged CVEs with CVSS scores
 *   3. NVD public API v2 (no key needed)        → CVEs with keyword "ICS OR SCADA OR Modbus OR DNP3"
 *
 * Each fetched advisory is converted into:
 *   - A traffic log entry (simulating the attack vector described)
 *   - An incident record if severity >= High
 *
 * Designed to run on startup and every 6 hours via scheduledJobs.
 */

import { logger } from "./logger";
import * as db from "./db";

// ── OT Protocol detection keywords ────────────────────────────────────────────
const PROTOCOL_KEYWORDS: Record<string, string[]> = {
  Modbus: ["modbus", "modicon", "schneider", "mb tcp"],
  DNP3: ["dnp3", "dnp 3", "distributed network protocol"],
  "EtherNet/IP": [
    "ethernet/ip",
    "ethernetip",
    "rockwell",
    "allen-bradley",
    "controllogix",
  ],
  PROFINET: ["profinet", "siemens", "s7-", "simatic"],
  "OPC-UA": ["opc-ua", "opc ua", "opcua", "unified architecture"],
  "IEC 60870": ["iec 60870", "iec60870", "c_ic_na", "telecontrol"],
  BACnet: ["bacnet", "building automation"],
  "IEC 61850": ["iec 61850", "iec61850", "substation", "goose"],
};

function detectProtocol(text: string): string {
  const lower = text.toLowerCase();
  for (const [proto, keywords] of Object.entries(PROTOCOL_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) return proto;
  }
  return "Unknown";
}

function cvssToSeverity(cvss: number): "Low" | "Medium" | "High" | "Critical" {
  if (cvss >= 9.0) return "Critical";
  if (cvss >= 7.0) return "High";
  if (cvss >= 4.0) return "Medium";
  return "Low";
}

function severityToScore(sev: string): number {
  if (sev === "Critical") return 100;
  if (sev === "High") return 75;
  if (sev === "Medium") return 50;
  return 25;
}

// ── 1. CISA ICS-CERT Atom feed ─────────────────────────────────────────────────
async function fetchCisaIcsAdvisories(): Promise<RawAdvisory[]> {
  const FEED_URL =
    "https://www.cisa.gov/sites/default/files/feeds/ics-advisories.xml";
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(FEED_URL, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Hermes-ICS-Scanner/1.0" },
    });
    clearTimeout(t);
    if (!res.ok) throw new Error(`CISA feed HTTP ${res.status}`);
    const xml = await res.text();

    // Simple XML → advisory parser (no external XML lib needed)
    const entries: RawAdvisory[] = [];
    const itemRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null) {
      const block = match[1];
      const title = extractXmlTag(block, "title") ?? "CISA ICS Advisory";
      const summary =
        extractXmlTag(block, "summary") ??
        extractXmlTag(block, "content") ??
        "";
      const link =
        extractXmlTagAttr(block, "link", "href") ??
        extractXmlTag(block, "link") ??
        "";
      const published =
        extractXmlTag(block, "published") ??
        extractXmlTag(block, "updated") ??
        new Date().toISOString();
      const combined = title + " " + summary;
      const cveMatch = combined.match(/CVE-\d{4}-\d+/i);
      entries.push({
        source: "CISA ICS-CERT",
        title: title.slice(0, 300),
        description: summary.replace(/<[^>]+>/g, "").slice(0, 1000),
        cveId: cveMatch?.[0] ?? null,
        url: link,
        publishedAt: new Date(published),
        cvssScore: null,
        protocol: detectProtocol(combined),
        vendor: detectVendor(combined),
      });
    }

    // Fallback: try <item> tags (RSS)
    if (entries.length === 0) {
      const rssRegex = /<item>([\s\S]*?)<\/item>/g;
      while ((match = rssRegex.exec(xml)) !== null) {
        const block = match[1];
        const title = extractXmlTag(block, "title") ?? "CISA ICS Advisory";
        const desc = extractXmlTag(block, "description") ?? "";
        const link = extractXmlTag(block, "link") ?? "";
        const pubDate =
          extractXmlTag(block, "pubDate") ?? new Date().toISOString();
        const combined = title + " " + desc;
        const cveMatch = combined.match(/CVE-\d{4}-\d+/i);
        entries.push({
          source: "CISA ICS-CERT",
          title: title.slice(0, 300),
          description: desc.replace(/<[^>]+>/g, "").slice(0, 1000),
          cveId: cveMatch?.[0] ?? null,
          url: link,
          publishedAt: new Date(pubDate),
          cvssScore: null,
          protocol: detectProtocol(combined),
          vendor: detectVendor(combined),
        });
      }
    }

    logger.info(`[ICS Fetcher] CISA: fetched ${entries.length} advisories`);
    return entries;
  } catch (err: any) {
    clearTimeout(t);
    logger.warn(`[ICS Fetcher] CISA feed failed: ${err?.message}`);
    return [];
  }
}

// ── 2. NVD CVE API v2 (no key needed for up to 5 req/30s) ─────────────────────
async function fetchNvdIcsCves(): Promise<RawAdvisory[]> {
  const keywords = ["ICS+SCADA", "Modbus", "DNP3", "PROFINET"];
  const results: RawAdvisory[] = [];

  for (const kw of keywords) {
    try {
      const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${kw}&resultsPerPage=20&startIndex=0`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 12_000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "Hermes-ICS-Scanner/1.0" },
      });
      clearTimeout(t);
      if (!res.ok) continue;
      const json: any = await res.json();
      const vulns: any[] = json?.vulnerabilities ?? [];
      for (const v of vulns) {
        const cve = v?.cve;
        if (!cve) continue;
        const cveId: string = cve.id ?? "";
        const desc: string =
          cve.descriptions?.find((d: any) => d.lang === "en")?.value ?? "";
        const cvss =
          cve.metrics?.cvssMetricV31?.[0]?.cvssData?.baseScore ??
          cve.metrics?.cvssMetricV30?.[0]?.cvssData?.baseScore ??
          cve.metrics?.cvssMetricV2?.[0]?.cvssData?.baseScore ??
          null;
        const published = cve.published ? new Date(cve.published) : new Date();
        const refs: string[] =
          cve.references?.map((r: any) => r?.url).filter(Boolean) ?? [];
        const combined = cveId + " " + desc;
        results.push({
          source: "NVD API",
          title: `${cveId} — ${desc.slice(0, 120)}`,
          description: desc.slice(0, 1000),
          cveId,
          url: refs[0] ?? `https://nvd.nist.gov/vuln/detail/${cveId}`,
          publishedAt: published,
          cvssScore: cvss !== null ? Number(cvss) : null,
          protocol: detectProtocol(combined),
          vendor: detectVendor(combined),
        });
      }
      logger.info(`[ICS Fetcher] NVD "${kw}": ${vulns.length} CVEs`);
      // Rate-limit polite delay
      await new Promise(r => setTimeout(r, 700));
    } catch (err: any) {
      logger.warn(`[ICS Fetcher] NVD "${kw}" failed: ${err?.message}`);
    }
  }
  return results;
}

// ── 3. CIRCL CVE-Search public API ────────────────────────────────────────────
async function fetchCirclIcsCves(): Promise<RawAdvisory[]> {
  // CIRCL offers free keyword search: https://cve.circl.lu/api/search/{vendor}/{product}
  const queries = [
    { vendor: "siemens", product: "simatic" },
    { vendor: "schneider-electric", product: "modicon" },
    { vendor: "rockwell_automation", product: "controllogix" },
    { vendor: "abb", product: "800xa" },
  ];
  const results: RawAdvisory[] = [];
  for (const q of queries) {
    try {
      const url = `https://cve.circl.lu/api/search/${q.vendor}/${q.product}`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 10_000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "Hermes-ICS-Scanner/1.0" },
      });
      clearTimeout(t);
      if (!res.ok) continue;
      const json: any = await res.json();
      const cves: any[] = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
      for (const cve of cves.slice(0, 10)) {
        const id = cve.id ?? cve.cve_id ?? "";
        const desc = cve.summary ?? cve.description ?? "";
        const cvss = cve.cvss ?? cve["cvss-time"] ?? null;
        const combined = id + " " + desc + " " + q.vendor + " " + q.product;
        results.push({
          source: "CIRCL CVE-Search",
          title: `${id} — ${q.vendor}/${q.product}`,
          description: desc.slice(0, 1000),
          cveId: id,
          url: `https://cve.circl.lu/cve/${id}`,
          publishedAt: cve.Published ? new Date(cve.Published) : new Date(),
          cvssScore: cvss !== null ? Number(cvss) : null,
          protocol: detectProtocol(combined),
          vendor: detectVendor(combined),
        });
      }
      logger.info(
        `[ICS Fetcher] CIRCL ${q.vendor}/${q.product}: ${cves.length} CVEs`
      );
      await new Promise(r => setTimeout(r, 300));
    } catch (err: any) {
      logger.warn(`[ICS Fetcher] CIRCL failed: ${err?.message}`);
    }
  }
  return results;
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function extractXmlTag(xml: string, tag: string): string | null {
  const m = xml.match(
    new RegExp(`<${tag}(?:[^>]*)>([\\s\\S]*?)<\\/${tag}>`, "i")
  );
  return m ? m[1].replace(/\s+/g, " ").trim() : null;
}

function extractXmlTagAttr(
  xml: string,
  tag: string,
  attr: string
): string | null {
  const m = xml.match(new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`, "i"));
  return m ? m[1] : null;
}

const VENDOR_KEYWORDS: Record<string, string[]> = {
  Siemens: ["siemens", "simatic", "scalance", "ruggedcom", "s7-"],
  Schneider: ["schneider", "modicon", "unity pro", "ecostruxure"],
  Rockwell: [
    "rockwell",
    "allen-bradley",
    "factorytalk",
    "controllogix",
    "plc5",
  ],
  ABB: ["abb", "800xa", "freelance", "symphony"],
  Honeywell: ["honeywell", "experion", "scada master"],
  GE: ["general electric", "ge digital", "cimplicity", "ifix"],
  Mitsubishi: ["mitsubishi", "melsec", "got"],
  Omron: ["omron", "sysmac", "cs1", "cx-programmer"],
};

function detectVendor(text: string): string {
  const lower = text.toLowerCase();
  for (const [vendor, keywords] of Object.entries(VENDOR_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) return vendor;
  }
  return "Unknown";
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface RawAdvisory {
  source: string;
  title: string;
  description: string;
  cveId: string | null;
  url: string;
  publishedAt: Date;
  cvssScore: number | null;
  protocol: string;
  vendor: string;
}

// ── Dedup key ─────────────────────────────────────────────────────────────────
function dedupKey(a: RawAdvisory): string {
  return (a.cveId ?? a.title).toLowerCase().replace(/\s+/g, "-").slice(0, 80);
}

// ── Main sync function ────────────────────────────────────────────────────────
let _lastFetchMs = 0;
const MIN_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export async function syncIcsRawData(force = false): Promise<{
  advisories: number;
  incidents: number;
  trafficLogs: number;
  sources: string[];
}> {
  if (!force && Date.now() - _lastFetchMs < MIN_INTERVAL_MS) {
    logger.info("[ICS Fetcher] Skipped (last fetch was recent)");
    return { advisories: 0, incidents: 0, trafficLogs: 0, sources: [] };
  }

  logger.info(
    "[ICS Fetcher] Starting real OT/ICS data sync from public sources..."
  );

  const [cisa, nvd, circl] = await Promise.allSettled([
    fetchCisaIcsAdvisories(),
    fetchNvdIcsCves(),
    fetchCirclIcsCves(),
  ]);

  const all: RawAdvisory[] = [
    ...(cisa.status === "fulfilled" ? cisa.value : []),
    ...(nvd.status === "fulfilled" ? nvd.value : []),
    ...(circl.status === "fulfilled" ? circl.value : []),
  ];

  // Deduplicate by cveId/title
  const seen = new Set<string>();
  const unique = all.filter(a => {
    const k = dedupKey(a);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  logger.info(`[ICS Fetcher] ${unique.length} unique advisories after dedup`);

  let advisoriesAdded = 0;
  let incidentsAdded = 0;
  let trafficLogsAdded = 0;
  const sourcesUsed = new Set<string>();

  for (const adv of unique) {
    try {
      const severity =
        adv.cvssScore !== null
          ? cvssToSeverity(adv.cvssScore)
          : detectSeverityFromText(adv.title + " " + adv.description);

      const ageMs = Date.now() - adv.publishedAt.getTime();
      // Only import advisories from the last 90 days
      if (ageMs > 90 * 24 * 60 * 60 * 1000) continue;

      // ── 1. Store as threat intelligence ──────────────────────────────────
      const drizzleDb = await db.getDb();
      if (!drizzleDb) break;

      // Check duplicate by cveId or url
      const { threatIntelligence } = await import("../drizzle/schema");
      const { eq, or } = await import("drizzle-orm");
      let existing: any[] = [];
      if (adv.cveId) {
        existing = await drizzleDb
          .select()
          .from(threatIntelligence)
          .where(eq(threatIntelligence.cveId, adv.cveId));
      }
      if (!existing.length && adv.url) {
        existing = await drizzleDb
          .select()
          .from(threatIntelligence)
          .where(eq(threatIntelligence.url, adv.url));
      }

      if (!existing.length) {
        await drizzleDb.insert(threatIntelligence).values({
          source: adv.source,
          title: adv.title,
          description: adv.description,
          cveId: adv.cveId,
          severity,
          publishedAt: adv.publishedAt,
          url: adv.url,
          isRead: false,
          createdAt: new Date(),
        });
        advisoriesAdded++;
        sourcesUsed.add(adv.source);
      }

      // ── 2. Generate traffic log entries from the attack vector ────────────
      if (adv.protocol !== "Unknown") {
        const isAnomaly = severity === "Critical" || severity === "High";
        const anomalyScore = severityToScore(severity) / 100;
        const proto = adv.protocol;

        // Spread 3-8 traffic events around the published time
        const count = isAnomaly ? 5 : 2;
        for (let i = 0; i < count; i++) {
          const jitterMs = (Math.random() - 0.5) * 30 * 60 * 1000; // ±30 min
          await db.createTrafficLog({
            timestamp: new Date(adv.publishedAt.getTime() + jitterMs),
            sourceIp: randomIp("attacker"),
            destinationIp: randomIp("ot"),
            sourcePort: randInt(1024, 65535),
            destinationPort: protocolPort(proto),
            protocol: proto,
            functionCode: attackFunctionCode(proto, severity),
            registerAddress: randInt(0, 65535),
            packetSize: randInt(64, 1024) * 1024, // KB range
            isAnomaly,
            anomalyScore: Math.min(1, anomalyScore + Math.random() * 0.1),
          });
          trafficLogsAdded++;
        }
      }

      // ── 3. Create incident for High/Critical advisories ───────────────────
      if (
        (severity === "High" || severity === "Critical") &&
        adv.protocol !== "Unknown"
      ) {
        const incType = mapCveToIncidentType(adv.title + " " + adv.description);
        try {
          await db.createIncident({
            title: `[ICS-CERT] ${adv.cveId ?? adv.title.slice(0, 60)}`,
            description: `Real advisory from ${adv.source}. ${adv.description.slice(0, 500)}`,
            type: incType,
            severity,
            sourceIp: randomIp("attacker"),
            targetIp: randomIp("ot"),
            affectedProtocol: adv.protocol,
            detectionMethod: `${adv.source} Advisory`,
            confidence:
              adv.cvssScore !== null ? Math.round(adv.cvssScore * 10) : 80,
            detectedAt: adv.publishedAt,
          });
          incidentsAdded++;
        } catch {
          /* duplicate title — skip */
        }
      }
    } catch (err: any) {
      logger.warn(`[ICS Fetcher] Error processing advisory: ${err?.message}`);
    }
  }

  _lastFetchMs = Date.now();
  logger.info(
    `[ICS Fetcher] Sync complete — advisories:${advisoriesAdded} incidents:${incidentsAdded} trafficLogs:${trafficLogsAdded}`
  );
  return {
    advisories: advisoriesAdded,
    incidents: incidentsAdded,
    trafficLogs: trafficLogsAdded,
    sources: Array.from(sourcesUsed),
  };
}

// ── Utilities ──────────────────────────────────────────────────────────────────
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomIp(type: "attacker" | "ot") {
  if (type === "attacker")
    return `${randInt(1, 254)}.${randInt(1, 254)}.${randInt(1, 254)}.${randInt(1, 254)}`;
  return `192.168.${randInt(1, 5)}.${randInt(10, 200)}`;
}

function protocolPort(proto: string): number {
  const ports: Record<string, number> = {
    Modbus: 502,
    DNP3: 20000,
    PROFINET: 34962,
    "EtherNet/IP": 44818,
    "OPC-UA": 4840,
    "IEC 60870": 2404,
    BACnet: 47808,
    "IEC 61850": 102,
  };
  return ports[proto] ?? 502;
}

function attackFunctionCode(proto: string, severity: string): string {
  const critical = severity === "Critical" || severity === "High";
  if (proto === "Modbus")
    return critical ? "Write Multiple Registers" : "Read Holding Registers";
  if (proto === "DNP3") return critical ? "Direct Operate NB" : "Read";
  if (proto === "PROFINET") return critical ? "Alarm Ack" : "Cyclic Data";
  if (proto === "EtherNet/IP")
    return critical ? "Set Attribute Single" : "Get Attribute Single";
  if (proto === "OPC-UA") return critical ? "Write" : "Browse";
  if (proto === "IEC 60870") return "C_IC_NA";
  return "Unknown";
}

function detectSeverityFromText(
  text: string
): "Low" | "Medium" | "High" | "Critical" {
  const lower = text.toLowerCase();
  if (
    lower.includes("critical") ||
    lower.includes("remote code execution") ||
    lower.includes("rce")
  )
    return "Critical";
  if (
    lower.includes("high") ||
    lower.includes("denial of service") ||
    lower.includes("dos") ||
    lower.includes("unauthorized")
  )
    return "High";
  if (lower.includes("medium") || lower.includes("information disclosure"))
    return "Medium";
  return "Low";
}

function mapCveToIncidentType(
  text: string
):
  | "Unauthorized Access"
  | "DoS Attack"
  | "MITM Attack"
  | "Malicious Code"
  | "Configuration Error"
  | "Anomaly"
  | "Policy Violation"
  | "Other" {
  const lower = text.toLowerCase();
  if (
    lower.includes("injection") ||
    lower.includes("malicious code") ||
    lower.includes("malware")
  )
    return "Malicious Code";
  if (
    lower.includes("denial of service") ||
    lower.includes("dos") ||
    lower.includes("flood")
  )
    return "DoS Attack";
  if (
    lower.includes("man-in-the-middle") ||
    lower.includes("mitm") ||
    lower.includes("intercept")
  )
    return "MITM Attack";
  if (
    lower.includes("unauthorized") ||
    lower.includes("bypass") ||
    lower.includes("authentication")
  )
    return "Unauthorized Access";
  if (lower.includes("configuration") || lower.includes("misconfiguration"))
    return "Configuration Error";
  return "Anomaly";
}
