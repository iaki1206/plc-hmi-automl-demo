/**
 * Compliance Engine — IEC 62443, NIST CSF, ISO 27001, NIS2
 * Calculates compliance scores and gap analysis per standard.
 */
import { logger } from "./logger";
import { getDb } from "./db";
import { sql } from "drizzle-orm";
import { verifyAuditChain } from "./auditTrail";

export type Standard =
  | "IEC62443"
  | "NIST_CSF"
  | "ISO27001"
  | "NIS2"
  | "NERC_CIP"
  | "NIST_SP800_82";

export interface ComplianceControl {
  id: string; // e.g. "IEC62443-SR-1.1"
  standard: Standard;
  category: string;
  title: string;
  description: string;
  level: 1 | 2 | 3 | 4; // Security Level (IEC) or maturity tier
  checkFn: () => Promise<ComplianceCheckResult>;
}

export interface ComplianceCheckResult {
  controlId: string;
  status: "compliant" | "partial" | "non_compliant" | "not_applicable";
  score: number; // 0-100
  evidence: string;
  remediation?: string;
  autoChecked: boolean;
}

export interface ComplianceReport {
  standard: Standard;
  generatedAt: Date;
  overallScore: number;
  tier: string;
  controls: ComplianceCheckResult[];
  gaps: ComplianceCheckResult[];
  summary: string;
}

// ─── Control definitions ──────────────────────────────────────────────────────

async function dbHasTable(tableName: string): Promise<boolean> {
  try {
    const db = await getDb();
    if (!db) return false;
    const r = (await db.execute(sql`SHOW TABLES LIKE ${tableName}`)) as any;
    const rows: any[] = Array.isArray(r[0]) ? r[0] : Array.isArray(r) ? r : [];
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function countRows(table: string): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;
    const r = (await db.execute(
      sql.raw(`SELECT COUNT(*) as n FROM ${table} LIMIT 1`)
    )) as any;
    const rows: any[] = Array.isArray(r[0]) ? r[0] : Array.isArray(r) ? r : [];
    return Number(rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

// IEC 62443 Controls (Security Levels 1–4)
const IEC62443_CONTROLS: Omit<ComplianceControl, "checkFn">[] = [
  {
    id: "IEC62443-FR-1",
    standard: "IEC62443",
    category: "Identification & Auth",
    title: "Human user identification",
    description: "All human users must be identified and authenticated.",
    level: 1,
  },
  {
    id: "IEC62443-FR-2",
    standard: "IEC62443",
    category: "Use Control",
    title: "Least-privilege enforcement",
    description: "Users have only necessary privileges.",
    level: 1,
  },
  {
    id: "IEC62443-FR-3",
    standard: "IEC62443",
    category: "System Integrity",
    title: "Communication integrity",
    description: "Protect against unauthorized changes to data in transit.",
    level: 2,
  },
  {
    id: "IEC62443-FR-4",
    standard: "IEC62443",
    category: "Data Confidentiality",
    title: "Confidentiality of info",
    description: "Protect confidentiality of information at rest & transit.",
    level: 2,
  },
  {
    id: "IEC62443-FR-5",
    standard: "IEC62443",
    category: "Restricted Data Flow",
    title: "Network segmentation",
    description: "Segment OT network per Purdue model zones.",
    level: 2,
  },
  {
    id: "IEC62443-FR-6",
    standard: "IEC62443",
    category: "Timely Response",
    title: "Incident response capability",
    description: "Detect, report and respond to incidents in time.",
    level: 1,
  },
  {
    id: "IEC62443-FR-7",
    standard: "IEC62443",
    category: "Resource Availability",
    title: "DoS protection",
    description: "Protect against availability impacts.",
    level: 3,
  },
  {
    id: "IEC62443-SR-1.1",
    standard: "IEC62443",
    category: "Identification & Auth",
    title: "Human user ID & auth",
    description: "MFA for all human access.",
    level: 2,
  },
  {
    id: "IEC62443-SR-2.1",
    standard: "IEC62443",
    category: "Use Control",
    title: "RBAC authorization",
    description: "Role-based access control implemented.",
    level: 2,
  },
  {
    id: "IEC62443-SR-3.1",
    standard: "IEC62443",
    category: "System Integrity",
    title: "Communication auth",
    description: "TLS 1.2+ for all communications.",
    level: 2,
  },
  {
    id: "IEC62443-SR-6.1",
    standard: "IEC62443",
    category: "Audit",
    title: "Audit log accessibility",
    description: "Audit trail for all security events.",
    level: 1,
  },
  {
    id: "IEC62443-SR-6.2",
    standard: "IEC62443",
    category: "Audit",
    title: "Continuous monitoring",
    description: "Real-time anomaly detection operational.",
    level: 2,
  },
];

const NIST_CSF_CONTROLS: Omit<ComplianceControl, "checkFn">[] = [
  {
    id: "NIST-ID.AM-1",
    standard: "NIST_CSF",
    category: "Identify",
    title: "Asset inventory",
    description: "Physical and software assets are inventoried.",
    level: 1,
  },
  {
    id: "NIST-ID.AM-2",
    standard: "NIST_CSF",
    category: "Identify",
    title: "Software inventory",
    description: "Software platforms and applications inventoried.",
    level: 1,
  },
  {
    id: "NIST-PR.AC-1",
    standard: "NIST_CSF",
    category: "Protect",
    title: "Identity management",
    description: "Identities and credentials are managed.",
    level: 1,
  },
  {
    id: "NIST-PR.AC-4",
    standard: "NIST_CSF",
    category: "Protect",
    title: "Access permissions",
    description: "Access permissions managed per least-privilege.",
    level: 1,
  },
  {
    id: "NIST-PR.DS-1",
    standard: "NIST_CSF",
    category: "Protect",
    title: "Data at rest",
    description: "Data at rest is protected (AES-256).",
    level: 1,
  },
  {
    id: "NIST-PR.DS-2",
    standard: "NIST_CSF",
    category: "Protect",
    title: "Data in transit",
    description: "Data in transit is protected (TLS 1.3).",
    level: 1,
  },
  {
    id: "NIST-DE.AE-1",
    standard: "NIST_CSF",
    category: "Detect",
    title: "Baseline established",
    description: "Network baseline and anomaly detection active.",
    level: 1,
  },
  {
    id: "NIST-DE.CM-1",
    standard: "NIST_CSF",
    category: "Detect",
    title: "Network monitoring",
    description: "Network is monitored for anomalous activity.",
    level: 1,
  },
  {
    id: "NIST-DE.CM-7",
    standard: "NIST_CSF",
    category: "Detect",
    title: "Monitoring for unauth",
    description: "Monitoring for unauthorized personnel/devices.",
    level: 2,
  },
  {
    id: "NIST-RS.CO-2",
    standard: "NIST_CSF",
    category: "Respond",
    title: "Incident reporting",
    description: "Incidents are reported per defined criteria.",
    level: 1,
  },
  {
    id: "NIST-RS.AN-1",
    standard: "NIST_CSF",
    category: "Respond",
    title: "Investigation",
    description: "Notifications from detections are investigated.",
    level: 1,
  },
];

const NIS2_CONTROLS: Omit<ComplianceControl, "checkFn">[] = [
  {
    id: "NIS2-ART21-A",
    standard: "NIS2",
    category: "Risk Management",
    title: "Policies on risk analysis",
    description: "Risk analysis and information system security policies.",
    level: 1,
  },
  {
    id: "NIS2-ART21-B",
    standard: "NIS2",
    category: "Incident Handling",
    title: "Incident handling",
    description: "Incident handling procedures implemented.",
    level: 1,
  },
  {
    id: "NIS2-ART21-C",
    standard: "NIS2",
    category: "Business Continuity",
    title: "BCM & crisis management",
    description: "Business continuity plan exists.",
    level: 1,
  },
  {
    id: "NIS2-ART21-D",
    standard: "NIS2",
    category: "Supply Chain",
    title: "Supply chain security",
    description: "Security of the supply chain addressed.",
    level: 2,
  },
  {
    id: "NIS2-ART21-E",
    standard: "NIS2",
    category: "Acquisition",
    title: "Security in acquisition",
    description: "Security in networks and information systems acquisition.",
    level: 2,
  },
  {
    id: "NIS2-ART21-F",
    standard: "NIS2",
    category: "Cyber Hygiene",
    title: "Policies and procedures",
    description: "Policies and procedures to assess effectiveness.",
    level: 1,
  },
  {
    id: "NIS2-ART21-G",
    standard: "NIS2",
    category: "Cryptography",
    title: "Cryptography policies",
    description: "Policies on the use of cryptography and encryption.",
    level: 1,
  },
  {
    id: "NIS2-ART21-H",
    standard: "NIS2",
    category: "HR Security",
    title: "Human resources security",
    description: "Security of human resources, access control policies.",
    level: 1,
  },
  {
    id: "NIS2-ART21-I",
    standard: "NIS2",
    category: "Authentication",
    title: "MFA where appropriate",
    description: "Multi-factor authentication or continuous authentication.",
    level: 1,
  },
];

// ─── Automated check functions ────────────────────────────────────────────────

async function checkRbacImplemented(): Promise<ComplianceCheckResult> {
  // Check if rbac table or roles exist in users
  const db = await getDb();
  if (!db) return partial("IEC62443-SR-2.1", "DB unavailable");
  const r = (await db
    .execute(
      sql`
    SELECT COUNT(*) as n FROM users WHERE role IN ('operator','analyst','security_engineer','admin')
  `
    )
    .catch(() => null)) as any;
  const rows: any[] = r ? (Array.isArray(r[0]) ? r[0] : r) : [];
  const count = Number(rows[0]?.n ?? 0);
  if (count > 0)
    return compliant(
      "IEC62443-SR-2.1",
      `RBAC active: ${count} users with granular roles`
    );
  return partial(
    "IEC62443-SR-2.1",
    "RBAC defined but no users with granular roles yet"
  );
}

async function checkAuditTrail(): Promise<ComplianceCheckResult> {
  const exists = await dbHasTable("audit_trail");
  if (!exists)
    return nonCompliant(
      "IEC62443-SR-6.1",
      "audit_trail table not initialized",
      "Run server to initialize audit trail schema"
    );
  const count = await countRows("audit_trail");
  return count > 0
    ? compliant(
        "IEC62443-SR-6.1",
        `Audit trail active: ${count} entries with hash chain`
      )
    : partial("IEC62443-SR-6.1", "Audit trail table exists but no entries yet");
}

async function checkAnomalyDetection(): Promise<ComplianceCheckResult> {
  const count = await countRows("traffic_logs");
  const mlCount = await countRows("automl_sessions").catch(() => 0);
  if (count > 100 && mlCount > 0)
    return compliant(
      "IEC62443-SR-6.2",
      `ML anomaly detection active: ${mlCount} sessions, ${count} traffic records`
    );
  if (count > 0)
    return partial(
      "IEC62443-SR-6.2",
      "Traffic monitoring active, ML model not yet trained"
    );
  return nonCompliant(
    "IEC62443-SR-6.2",
    "No traffic monitoring data",
    "Enable traffic collection"
  );
}

async function checkAssetInventory(): Promise<ComplianceCheckResult> {
  const count = await countRows("assets");
  const topoCount = await countRows("ot_topology_nodes").catch(() => 0);
  if (count > 0 || topoCount > 0)
    return compliant(
      "NIST-ID.AM-1",
      `Asset inventory: ${count} assets, ${topoCount} topology nodes`
    );
  return partial(
    "NIST-ID.AM-1",
    "Asset inventory table exists but empty",
    "Add assets via Assets page"
  );
}

async function checkIncidentHandling(): Promise<ComplianceCheckResult> {
  const count = await countRows("incidents");
  const logCount = await countRows("incident_logs").catch(() => 0);
  if (count > 0)
    return compliant(
      "NIS2-ART21-B",
      `Incident handling: ${count} incidents, ${logCount} log entries`
    );
  return partial(
    "NIS2-ART21-B",
    "Incident handling system configured, no incidents yet"
  );
}

async function checkMfaEnrollment(): Promise<ComplianceCheckResult> {
  const exists = await dbHasTable("mfa_enrollments");
  if (!exists)
    return nonCompliant(
      "NIS2-ART21-I",
      "MFA not configured",
      "Deploy mfaService and enable MFA for all roles"
    );
  const count = await countRows("mfa_enrollments");
  if (count > 0)
    return compliant(
      "NIS2-ART21-I",
      `MFA enrolled: ${count} devices across users`
    );
  return partial(
    "NIS2-ART21-I",
    "MFA system available but no enrollments yet",
    "Require users to enroll MFA"
  );
}

async function checkAuditIntegrity(): Promise<ComplianceCheckResult> {
  const verification = await verifyAuditChain();
  if (verification.valid && verification.checked > 0) {
    return compliant(
      "AUDIT-INTEGRITY",
      `Cryptographic integrity verified: ${verification.checked} entries intact (SHA-256 chain)`
    );
  } else if (verification.checked === 0) {
    return partial("AUDIT-INTEGRITY", "No audit entries to verify yet");
  }
  return nonCompliant(
    "AUDIT-INTEGRITY",
    "INTEGRITY BREACH DETECTED",
    "Audit trail has been tampered with. Check IDs: " +
      verification.brokenAt.join(", ")
  );
}

// ─── Score helpers ────────────────────────────────────────────────────────────

function compliant(id: string, evidence: string): ComplianceCheckResult {
  return {
    controlId: id,
    status: "compliant",
    score: 100,
    evidence,
    autoChecked: true,
  };
}
function partial(
  id: string,
  evidence: string,
  remediation?: string
): ComplianceCheckResult {
  return {
    controlId: id,
    status: "partial",
    score: 50,
    evidence,
    remediation,
    autoChecked: true,
  };
}
function nonCompliant(
  id: string,
  evidence: string,
  remediation?: string
): ComplianceCheckResult {
  return {
    controlId: id,
    status: "non_compliant",
    score: 0,
    evidence,
    remediation,
    autoChecked: true,
  };
}
function manual(id: string, description: string): ComplianceCheckResult {
  return {
    controlId: id,
    status: "partial",
    score: 50,
    evidence: `Manual verification required: ${description}`,
    autoChecked: false,
  };
}

// ─── Run compliance assessment ────────────────────────────────────────────────

export async function runComplianceAssessment(
  standard: Standard
): Promise<ComplianceReport> {
  logger.info("[Compliance] Running assessment", { standard });

  const results: ComplianceCheckResult[] = [];

  if (standard === "IEC62443") {
    results.push(
      await checkRbacImplemented(),
      await checkAuditTrail(),
      await checkAuditIntegrity(),
      await checkAnomalyDetection(),
      manual("IEC62443-FR-3", "Verify TLS 1.2+ on all MQTT/OPC-UA connections"),
      manual("IEC62443-FR-4", "Verify AES-256 encryption at rest for DB"),
      manual("IEC62443-FR-5", "Verify Purdue model network segmentation"),
      manual("IEC62443-FR-7", "Verify DoS protection via rate limiting"),
      await checkMfaEnrollment(),
      manual("IEC62443-SR-1.1", "Verify MFA enforcement for all sessions"),
      manual(
        "IEC62443-SR-3.1",
        "TLS 1.3 configured in Caddyfile and MQTT broker"
      ),
      {
        controlId: "IEC62443-FR-1",
        status: "partial",
        score: 75,
        evidence:
          "OAuth authentication configured; local dev bypass exists (ALLOW_INSECURE_NOAUTH)",
        remediation: "Disable ALLOW_INSECURE_NOAUTH in production",
        autoChecked: true,
      },
      {
        controlId: "IEC62443-FR-2",
        status: "partial",
        score: 75,
        evidence: "RBAC module implemented; enforcement requires deployment",
        autoChecked: true,
      }
    );
  } else if (standard === "NIST_CSF") {
    results.push(
      await checkAssetInventory(),
      await checkAnomalyDetection(),
      await checkIncidentHandling(),
      await checkAuditTrail(),
      await checkAuditIntegrity(),
      await checkRbacImplemented(),
      manual("NIST-ID.AM-2", "Verify software bill of materials (SBOM) exists"),
      manual("NIST-PR.DS-1", "Verify DB encryption at rest (AES-256)"),
      manual("NIST-PR.DS-2", "Verify TLS 1.3 for all communications"),
      manual(
        "NIST-DE.CM-7",
        "Verify passive network monitoring for unauthorized devices"
      ),
      manual(
        "NIST-RS.CO-2",
        "Verify incident notification procedures documented"
      ),
      manual(
        "NIST-RS.AN-1",
        "Verify investigation runbooks available to analysts"
      )
    );
  } else if (standard === "NIS2") {
    results.push(
      await checkMfaEnrollment(),
      await checkIncidentHandling(),
      await checkAuditTrail(),
      await checkAuditIntegrity(),
      await checkRbacImplemented(),
      manual("NIS2-ART21-A", "Risk assessment documentation available"),
      manual("NIS2-ART21-C", "Business continuity plan documented"),
      manual("NIS2-ART21-D", "Supply chain security assessment completed"),
      manual("NIS2-ART21-E", "Security requirements in procurement contracts"),
      manual("NIS2-ART21-F", "Effectiveness measurement procedures defined"),
      manual(
        "NIS2-ART21-G",
        "Cryptography policy documented (AES-256, TLS 1.3)"
      ),
      manual(
        "NIS2-ART21-H",
        "HR security policy and security awareness training"
      )
    );
  } else if (standard === "NIST_SP800_82") {
    results.push(
      await checkAssetInventory(),
      await checkAnomalyDetection(),
      await checkIncidentHandling(),
      await checkAuditTrail(),
      await checkAuditIntegrity(),
      await checkRbacImplemented(),
      await checkMfaEnrollment(),
      manual(
        "NIST-800-82-PR.AC-1",
        "Verify identities and credentials managed and audited for OT devices"
      ),
      manual(
        "NIST-800-82-PR.DS-2",
        "Verify data-in-transit is protected (IPsec/TLS 1.3)"
      ),
      manual(
        "NIST-800-82-DE.CM-1",
        "Verify network is monitored to detect potential cybersecurity events"
      ),
      manual(
        "NIST-800-82-RS.RP-1",
        "Verify incident response plan is executed during/after event"
      ),
      manual(
        "NIST-800-82-ID.RA-1",
        "Verify Zero Trust Architecture implemented per 800-207"
      )
    );
  } else if (standard === "NERC_CIP") {
    results.push(
      await checkAssetInventory(),
      await checkIncidentHandling(),
      await checkAuditTrail(),
      await checkRbacImplemented(),
      manual("CIP-002-5.1a", "BES Cyber System Categorization"),
      manual("CIP-003-8", "Security Management Controls"),
      manual("CIP-005-7", "Electronic Security Perimeter(s)"),
      manual("CIP-007-6", "Systems Security Management"),
      manual("CIP-009-6", "Recovery Plans for BES Cyber Systems")
    );
  } else {
    results.push(
      manual(
        `${standard}-GENERIC`,
        `Manual assessment required for ${standard}`
      )
    );
  }

  const totalScore =
    results.length > 0
      ? Math.round(
          results.reduce((sum, r) => sum + r.score, 0) / results.length
        )
      : 0;

  const gaps = results.filter(r => r.status !== "compliant");
  const tier = scoreTier(totalScore, standard);

  const report: ComplianceReport = {
    standard,
    generatedAt: new Date(),
    overallScore: totalScore,
    tier,
    controls: results,
    gaps,
    summary: `${standard} compliance score: ${totalScore}%. ${results.filter(r => r.status === "compliant").length}/${results.length} controls passed. Tier: ${tier}.`,
  };

  // Persist report
  await persistComplianceReport(report);
  logger.info("[Compliance] Assessment complete", {
    standard,
    score: totalScore,
    tier,
  });

  return report;
}

async function persistComplianceReport(report: ComplianceReport) {
  try {
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS compliance_reports (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        standard      VARCHAR(50) NOT NULL,
        overall_score INT NOT NULL,
        tier          VARCHAR(50),
        controls_json LONGTEXT,
        generated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_standard_ts (standard, generated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await db.execute(sql`
      INSERT INTO compliance_reports (standard, overall_score, tier, controls_json, generated_at)
      VALUES (${report.standard}, ${report.overallScore}, ${report.tier}, ${JSON.stringify(report.controls)}, ${report.generatedAt})
    `);
  } catch (err: any) {
    logger.warn("[Compliance] Failed to persist report", {
      message: err?.message,
    });
  }
}

export async function getLatestComplianceReports(): Promise<
  Record<Standard, ComplianceReport | null>
> {
  const standards: Standard[] = [
    "IEC62443",
    "NIST_CSF",
    "ISO27001",
    "NIS2",
    "NERC_CIP",
    "NIST_SP800_82",
  ];
  const result: Record<string, ComplianceReport | null> = {};
  try {
    const db = await getDb();
    if (!db) return Object.fromEntries(standards.map(s => [s, null])) as any;
    for (const std of standards) {
      const r = (await db
        .execute(
          sql`
        SELECT * FROM compliance_reports WHERE standard = ${std}
        ORDER BY generated_at DESC LIMIT 1
      `
        )
        .catch(() => null)) as any;
      const rows: any[] = r
        ? Array.isArray(r[0])
          ? r[0]
          : Array.isArray(r)
            ? r
            : []
        : [];
      if (rows[0]) {
        result[std] = {
          standard: std,
          generatedAt: new Date(rows[0].generated_at),
          overallScore: Number(rows[0].overall_score),
          tier: String(rows[0].tier ?? ""),
          controls: JSON.parse(rows[0].controls_json ?? "[]"),
          gaps: JSON.parse(rows[0].controls_json ?? "[]").filter(
            (c: any) => c.status !== "compliant"
          ),
          summary: `${std}: ${rows[0].overall_score}% — ${rows[0].tier}`,
        };
      } else {
        result[std] = null;
      }
    }
  } catch {
    /* ignore */
  }
  return result as any;
}

function scoreTier(score: number, standard: Standard): string {
  if (standard === "IEC62443") {
    if (score >= 90) return "Security Level 3";
    if (score >= 70) return "Security Level 2";
    if (score >= 40) return "Security Level 1";
    return "Below SL-1";
  }
  if (score >= 90) return "Tier 4 — Adaptive";
  if (score >= 70) return "Tier 3 — Repeatable";
  if (score >= 40) return "Tier 2 — Risk-Informed";
  return "Tier 1 — Partial";
}
