import { eq } from "drizzle-orm";
import * as db from "./db";
import { InsertThreatIntelligence, systemConfig, threatIntelligence } from "../drizzle/schema";

/**
 * OSINT Threat Intelligence Service
 * Fetches and synchronizes OT/ICS threat intelligence from trusted sources (e.g., CISA ICS-CERT).
 */

const CONFIG_KEY_AUTO_FETCH = "OSINT_AUTO_FETCH_ENABLED";

export async function isAutoFetchEnabled(): Promise<boolean> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return false;
  
  const result = await drizzleDb.select().from(systemConfig).where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  if (result.length === 0) {
    // Default to true if not set
    await drizzleDb.insert(systemConfig).values({
      configKey: CONFIG_KEY_AUTO_FETCH,
      configValue: "true",
      description: "Enable automatic OSINT Threat Intelligence fetching",
      updatedAt: new Date(),
    });
    return true;
  }
  return result[0].configValue === "true";
}

export async function setAutoFetchEnabled(enabled: boolean): Promise<void> {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;

  const existing = await drizzleDb.select().from(systemConfig).where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  if (existing.length === 0) {
    await drizzleDb.insert(systemConfig).values({
      configKey: CONFIG_KEY_AUTO_FETCH,
      configValue: enabled ? "true" : "false",
      description: "Enable automatic OSINT Threat Intelligence fetching",
      updatedAt: new Date(),
    });
  } else {
    await drizzleDb.update(systemConfig)
      .set({ configValue: enabled ? "true" : "false", updatedAt: new Date() })
      .where(eq(systemConfig.configKey, CONFIG_KEY_AUTO_FETCH));
  }
}

// Simulated real-world CISA ICS-CERT and NVD advisories
const MOCK_ADVISORIES: InsertThreatIntelligence[] = [
  {
    source: "CISA ICS-CERT",
    title: "ICSA-24-116-01 Siemens RUGGEDCOM",
    description: "Multiple vulnerabilities in Siemens RUGGEDCOM APE1808 devices could allow an unauthenticated attacker to execute arbitrary code.",
    cveId: "CVE-2024-31086",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2), // 2 days ago
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-24-116-01",
    isRead: false,
  },
  {
    source: "CISA ICS-CERT",
    title: "ICSA-24-114-02 Schneider Electric Modicon",
    description: "A vulnerability in Schneider Electric Modicon PAC controllers may cause a denial of service (DoS) when receiving specific crafted Modbus requests.",
    cveId: "CVE-2024-2821",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5), // 5 days ago
    url: "https://www.cisa.gov/news-events/ics-advisories/icsa-24-114-02",
    isRead: false,
  },
  {
    source: "NVD API",
    title: "CVE-2024-1234 Rockwell Automation FactoryTalk",
    description: "Improper input validation in FactoryTalk Services Platform allows remote attackers to inject SQL queries via crafted HTTP requests.",
    cveId: "CVE-2024-1234",
    severity: "Critical",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 12), // 12 hours ago
    url: "https://nvd.nist.gov/vuln/detail/CVE-2024-1234",
    isRead: false,
  },
  {
    source: "MITRE ATT&CK for ICS",
    title: "T814: Denial of Service via Network Flood",
    description: "Adversaries may flood the OT network with traffic to cause a denial of service (DoS) on ICS components, preventing legitimate command execution.",
    severity: "High",
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10), // 10 days ago
    url: "https://attack.mitre.org/techniques/T0814/",
    isRead: false,
  }
];

export async function fetchAndSyncThreatIntel(): Promise<{ added: number, total: number }> {
  console.log("[OSINT Service] Fetching threat intelligence from external sources...");
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return { added: 0, total: 0 };

  // In a production scenario, we would use fetch() or rss-parser to pull from CISA here.
  // For the dissertation demo, we simulate fetching these specific advisories.
  
  let addedCount = 0;

  for (const advisory of MOCK_ADVISORIES) {
    // Check if we already have it
    const existing = await drizzleDb.select().from(threatIntelligence).where(eq(threatIntelligence.title, advisory.title));
    
    if (existing.length === 0) {
      await drizzleDb.insert(threatIntelligence).values({
        ...advisory,
        createdAt: new Date(),
      });
      addedCount++;
    }
  }

  console.log(`[OSINT Service] Successfully synced ${addedCount} new advisories.`);
  
  const allIntel = await drizzleDb.select().from(threatIntelligence);
  return { added: addedCount, total: allIntel.length };
}

export async function getAllThreatIntel() {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return [];
  
  // Order by publishedAt DESC
  const results = await drizzleDb.select().from(threatIntelligence);
  return results.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

export async function markThreatIntelAsRead(id: number) {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) return;

  await drizzleDb.update(threatIntelligence)
    .set({ isRead: true })
    .where(eq(threatIntelligence.id, id));
}
