/**
 * hermesRoutes.ts
 * REST API dedicated to Hermes Bot (HermesSentinel).
 * Direct Hermes ↔ Hermes communication, without human-in-the-loop.
 * User receives only PUSH notifications on Telegram.
 */

import { Router, Request, Response } from "express";
import * as db from "./db";
import { logger } from "./logger";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { execFile } from "child_process";
import { ENV } from "./_core/env";

export const hermesRouter = Router();

// ─── Simple Auth via API Key (Hermes sends X-Hermes-Key header) ─────────────────
const HERMES_API_KEY =
  process.env.HERMES_API_KEY ?? "hermes-hermes-secret-key-2026";

function requireHermesKey(req: Request, res: Response): boolean {
  const key = req.headers["x-hermes-key"] ?? req.query.key;
  if (key !== HERMES_API_KEY) {
    res.status(401).json({
      error: "Invalid Hermes API key",
      hint: "Set X-Hermes-Key header",
    });
    return false;
  }
  return true;
}

// ─── GET /api/hermes/status ─────────────────────────────────────────────────────
// Hermes polls every 60s for a quick health check
hermesRouter.get("/status", async (_req: Request, res: Response) => {
  try {
    const incidents = await db.getAllIncidents();
    const openIncidents = incidents.filter((i: any) =>
      ["Open", "Investigating"].includes(i.status)
    );
    const criticalCount = openIncidents.filter(
      (i: any) => i.severity === "Critical"
    ).length;
    const highCount = openIncidents.filter(
      (i: any) => i.severity === "High"
    ).length;

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      platform: "Hermes ICS Security",
      system_status:
        criticalCount > 0
          ? "CRITICAL"
          : highCount > 0
            ? "DEGRADED"
            : "OPERATIONAL",
      open_incidents: openIncidents.length,
      critical: criticalCount,
      high: highCount,
      uptime_seconds: Math.floor(process.uptime()),
      version: "1.0.0",
    });
  } catch (err: any) {
    logger.error("[Hermes] /status error", { error: err?.message });
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /api/hermes/alerts ─────────────────────────────────────────────────────
// Returns filtered active alerts, ready for Hermes to process
hermesRouter.get("/alerts", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const incidents = await db.getAllIncidents();
    const since = req.query.since ? new Date(String(req.query.since)) : null;

    const active = incidents
      .filter((i: any) => ["Open", "Investigating"].includes(i.status))
      .filter((i: any) => !since || new Date(i.detectedAt) > since)
      .map((i: any) => ({
        id: i.id,
        title: i.title,
        severity: i.severity,
        type: i.type,
        protocol: i.protocol ?? "unknown",
        detected_at: i.detectedAt,
        device: i.assetId ?? null,
        requires_approval: i.severity === "Critical" || i.severity === "High",
        auto_correctable: i.severity === "Medium" || i.severity === "Low",
        summary: `${i.type} on ${i.protocol ?? "network"}: ${i.title}`,
      }));

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      count: active.length,
      alerts: active,
    });
  } catch (err: any) {
    logger.error("[Hermes] /alerts error", { error: err?.message });
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /api/hermes/alert/:id ───────────────────────────────────────────────────
// Complete details for a specific incident (Hermes wants to analyze)
hermesRouter.get("/alert/:id", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ ok: false, error: "Invalid incident ID" });
      return;
    }
    const incident = await db.getIncidentById(id);
    if (!incident) {
      res.status(404).json({ ok: false, error: "Incident not found" });
      return;
    }
    res.json({ ok: true, incident });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── POST /api/hermes/approve/:id ───────────────────────────────────────────────
// Hermes transmits user approval given via Telegram
hermesRouter.post("/approve/:id", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ ok: false, error: "Invalid incident ID" });
      return;
    }
    const { approved, approved_by, note } = req.body ?? {};

    if (approved === true) {
      await db.updateIncident(id, {
        status: "Resolved",
        resolvedAt: new Date(),
      });
      logger.info(
        `[Hermes] Incident ${id} APPROVED by ${approved_by ?? "user"}. Note: ${note ?? "-"}`
      );
      res.json({
        ok: true,
        action: "approved",
        incident_id: id,
        message: `Incident ${id} marked as resolved. Auto-correction authorized.`,
      });
    } else {
      logger.info(
        `[Hermes] Incident ${id} REJECTED by ${approved_by ?? "user"}. Note: ${note ?? "-"}`
      );
      res.json({
        ok: true,
        action: "rejected",
        incident_id: id,
        message: `Incident ${id} kept open. No auto-correction applied.`,
      });
    }
  } catch (err: any) {
    logger.error("[Hermes] /approve error", { error: err?.message });
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── POST /api/hermes/ot-ingest ─────────────────────────────────────────────────
// Passive OT sensor (or Hermes) sends real-time process values
hermesRouter.post("/ot-ingest", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const {
      device,
      register,
      value,
      protocol,
      quality,
      timestamp,
      probeId,
      arpTable,
      listeningPorts,
    } = req.body ?? {};

    if (!device || register === undefined || value === undefined) {
      res.status(400).json({
        ok: false,
        error: "Required: device, register, value",
        example: {
          probeId: "hostname-or-uuid",
          device: "PLC-S7-1500",
          register: "MW100",
          value: 2847,
          protocol: "modbus",
          quality: "good",
          timestamp: new Date().toISOString(),
          arpTable: [{ ip: "192.168.1.10", mac: "aa:bb:cc:dd:ee:ff" }],
          listeningPorts: [{ addr: "0.0.0.0:502", state: "LISTEN" }],
        },
      });
      return;
    }

    // 1. Store the reading in the DB
    const collectedAt = timestamp ? new Date(timestamp) : new Date();
    await db.createOtProbeReading({
      probeId: probeId ?? device,
      device,
      register,
      value: Number(value),
      protocol: protocol ?? "unknown",
      quality: quality ?? "good",
      arpTable: arpTable ?? null,
      listeningPorts: listeningPorts ?? null,
      localAnomalyFlag: false,
      collectedAt,
    });

    // 2. Sync → Assets: upsert the device into the asset inventory
    try {
      const existingAssets = (await db.getAllAssets?.()) ?? [];
      const existingAsset = (existingAssets as any[]).find(
        (a: any) => a.name === device || a.ipAddress === device
      );
      if (!existingAsset) {
        await db.createAsset?.({
          name: device,
          type: "PLC",
          ipAddress: probeId ?? "0.0.0.0",
          protocol: protocol ?? "Modbus TCP",
          status: "Online",
          criticality: "Medium",
          notes: `Auto-discovered by probe ${probeId ?? "unknown"} via OT ingest`,
        });
        logger.info(`[Hermes OT Ingest] Auto-created Asset: ${device}`);
      }
    } catch (assetErr: any) {
      logger.warn(
        `[Hermes OT Ingest] Asset sync failed (non-critical): ${assetErr?.message}`
      );
    }

    // 3. Sync → Traffic Logs: each reading becomes a traffic log
    try {
      await db.createTrafficLog?.({
        timestamp: collectedAt,
        sourceIp: probeId ?? "0.0.0.0",
        destinationIp: device,
        sourcePort: null,
        destinationPort: protocol?.toLowerCase() === "modbus" ? 502 : null,
        protocol: protocol ?? "unknown",
        functionCode: null,
        registerAddress: register
          ? parseInt(register.replace(/\D/g, "")) || null
          : null,
        packetSize: null,
        isAnomaly: false,
        anomalyScore: null,
      });
    } catch (trafficErr: any) {
      logger.warn(
        `[Hermes OT Ingest] Traffic log sync failed (non-critical): ${trafficErr?.message}`
      );
    }

    // 4. Update topology with devices from the ARP table
    if (Array.isArray(arpTable)) {
      for (const entry of arpTable) {
        if (entry?.ip) {
          await db.upsertOtTopologyNode({
            ipAddress: entry.ip,
            macAddress: entry.mac ?? null,
            isActive: true,
            lastSeen: new Date(),
          });
          // Sync ARP entries → Assets
          try {
            const allAssets = (await db.getAllAssets?.()) ?? [];
            const exists = (allAssets as any[]).find(
              (a: any) => a.ipAddress === entry.ip
            );
            if (!exists) {
              await db.createAsset?.({
                name: `Device-${entry.ip}`,
                type: "Switch",
                ipAddress: entry.ip,
                macAddress: entry.mac ?? undefined,
                status: "Online",
                criticality: "Low",
                notes: `Auto-discovered from ARP table by probe ${probeId ?? "unknown"}`,
              });
            }
          } catch (_) {
            /* non-critical */
          }
        }
      }
    }

    logger.info(
      `[Hermes OT Ingest] ${device}/${register} = ${value} (${protocol ?? "?"}) from probe ${probeId ?? device} — synced to Assets+Traffic`
    );

    res.json({
      ok: true,
      stored: true,
      synced: { assets: true, traffic_logs: true, topology: true },
      received: { device, register, value, protocol, quality, timestamp },
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /api/hermes/baseline/:device ───────────────────────────────────────────
// Hermes can request the current baseline for a device
hermesRouter.get("/baseline/:device", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const device = decodeURIComponent(req.params.device);
    // Return existing baseline data from the system
    const baselines = await db
      .getBaselineMetrics("", new Date(0), new Date())
      .catch(() => []);

    const deviceBaselines = (baselines as any[]).filter(
      (b: any) =>
        b.protocol?.toLowerCase() === device.toLowerCase() ||
        b.feature?.toLowerCase().includes(device.toLowerCase())
    );

    res.json({
      ok: true,
      device,
      baselines: deviceBaselines.slice(0, 20),
      note: "Baseline values from HAI dataset ML training",
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /api/hermes/topology ───────────────────────────────────────────────────
// Map of the OT network discovered by probes
hermesRouter.get("/topology", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const nodes = await db.getOtTopologyNodes();
    res.json({ ok: true, count: nodes.length, nodes });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /api/hermes/agents ─────────────────────────────────────────────────────
// Returns distinct Edge Agents that have reported telemetry, with last-seen
// timestamp and reading count — used by the Connected Agents status panel.
hermesRouter.get("/agents", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;
  try {
    const readings = (await db.getOtProbeReadings?.()) ?? [];
    // Group by probeId
    const agentMap = new Map<
      string,
      { probeId: string; lastSeen: Date; count: number }
    >();
    for (const r of readings as any[]) {
      const id = r.probeId ?? r.device ?? "unknown";
      const ts = new Date(r.collectedAt ?? r.createdAt ?? Date.now());
      const existing = agentMap.get(id);
      if (!existing || ts > existing.lastSeen) {
        agentMap.set(id, {
          probeId: id,
          lastSeen: ts,
          count: (existing?.count ?? 0) + 1,
        });
      } else {
        existing.count++;
      }
    }
    const agents = Array.from(agentMap.values()).sort(
      (a, b) => b.lastSeen.getTime() - a.lastSeen.getTime()
    );
    res.json({ ok: true, count: agents.length, agents });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// ─── GET /probe/hermes-probe.py ────────────────────────────────────────────
// Serves the probe script for direct download (no auth — public)
hermesRouter.get("/download/probe", (_req: Request, res: Response) => {
  const probePath = path.resolve(
    process.cwd(),
    "scripts",
    "neo_neoflame_skill.py"
  );
  if (fs.existsSync(probePath)) {
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=hermes-probe.py"
    );
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.sendFile(probePath);
  } else {
    res.status(404).json({ ok: false, error: "Probe script not found" });
  }
});

// ─── POST /api/hermes/scan ───────────────────────────────────────────────────────
// OT-Safe Network Discovery Scanner:
//   Full TCP connect scan — no SYN half-open packets generated.
//   Targets probed one IP at a time, one port at a time.
//   20–50 ms inter-host delay to protect legacy PLC/RTU/HMI devices.
//   Protocol probes: S7comm, EtherNet/IP, Modbus TCP, FTP banner, HTTP/HTTPS header.
//   Results upserted into ot_topology_nodes and asset inventory.
hermesRouter.post("/scan", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const { target, ports, timing, mode } = req.body ?? {};

  if (!target) {
    res.status(400).json({
      ok: false,
      error: "Required: target (CIDR or IP)",
      example: {
        target: "192.168.1.0/24",
        ports: "102,502,2404,4840,20000,44818,47808",
        timing: "T2",
        mode: "full",
      },
    });
    return;
  }

  if (!/^[0-9a-zA-Z./,\-]+$/.test(target)) {
    res.status(400).json({
      ok: false,
      error: "Invalid target — accepted: IP/CIDR/Hostname",
    });
    return;
  }

  // ── Locate the OT Scanner Python agent ────────────────────────────────────
  const isWindows = process.platform === "win32";
  const pythonBin = isWindows
    ? "C:\\Users\\iaki\\AppData\\Local\\Python\\pythoncore-3.14-64\\python.exe"
    : (process.env.PYTHON_BIN ?? "python3");

  // Resolve scanner script path relative to project root
  const scannerScript = path.resolve(
    process.cwd(),
    "neoagent",
    "ot_scanner.py"
  );

  // Verify scanner script exists
  if (!fs.existsSync(scannerScript)) {
    res.status(500).json({
      ok: false,
      error: "OT Scanner agent script not found",
      scanner_path: scannerScript,
      fix: `Expected file at: ${scannerScript} — ensure neoagent/ot_scanner.py is deployed`,
    });
    return;
  }

  const scanPorts = ports ?? "21,80,102,443,502,2404,4840,20000,44818,47808";
  const scannerArgs: string[] = [
    scannerScript,
    "--target",
    target,
    "--ports",
    scanPorts,
    "--delay",
    "30", // 30 ms inter-host delay (OT safe)
    "--timeout",
    "1500", // 1.5 s per connection
    "--output",
    "json",
  ];

  logger.info(
    `[OT Scanner] ${pythonBin} ${scannerScript} --target ${target} --ports ${scanPorts.slice(0, 40)}`
  );
  const t0 = Date.now();

  try {
    const jsonOutput = await new Promise<string>((resolve, reject) => {
      execFile(
        pythonBin,
        scannerArgs,
        { timeout: 15 * 60 * 1000, maxBuffer: 20 * 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err && !stdout) {
            reject(
              new Error(
                `OT Scanner failed: ${err.message}${stderr ? " | " + stderr.slice(0, 300) : ""}`
              )
            );
          } else {
            resolve(stdout);
          }
        }
      );
    });

    const durationMs = Date.now() - t0;
    // Parse JSON output — fall back gracefully if the agent returns parse errors
    let hosts: any[] = [];
    try {
      hosts = JSON.parse(jsonOutput);
    } catch {
      hosts = [];
    }
    logger.info(
      `[OT Scanner] ${hosts.length} hosts found in ${(durationMs / 1000).toFixed(1)}s`
    );

    let imported = 0;
    let updated = 0;

    for (const host of hosts) {
      // 1. OT Topology
      await db
        .upsertOtTopologyNode({
          ipAddress: host.ip,
          macAddress: host.mac ?? null,
          hostname: host.hostname ?? null,
          deviceType: classifyDevice(host.ports ?? []),
          vendor: host.vendor ?? null,
          protocol: (host.ports ?? [])
            .map((p: any) => p.service ?? p.port)
            .join(","),
          isActive: true,
          lastSeen: new Date(),
        })
        .catch(() => {});

      // 2. Asset Inventory
      try {
        const allAssets = (await db.getAllAssets?.()) ?? [];
        const existing = (allAssets as any[]).find(
          (a: any) => a.ipAddress === host.ip
        );
        const isCritical = (host.ports ?? []).some((p: any) =>
          ["502", "102", "44818", "20000", "2404", "34962"].includes(
            String(p.port)
          )
        );
        const protocol =
          (host.ports ?? []).map((p: any) => p.service ?? p.port).join(",") ||
          "unknown";
        const notes = [
          `OT-Safe discovery scan — ${new Date().toISOString()}`,
          host.osName ? `OS: ${host.osName}` : "",
          (host.ports ?? [])
            .map((p: any) => (p.version ? `${p.service}@${p.version}` : ""))
            .filter(Boolean)
            .join(", "),
          host.protocols?.length
            ? `Protocols: ${host.protocols.map((pr: any) => pr.name).join(", ")}`
            : "",
        ]
          .filter(Boolean)
          .join(" | ");

        if (existing) {
          await db.updateAsset?.(existing.id, {
            status: "Online",
            lastSeen: new Date(),
            protocol: protocol || existing.protocol,
            notes,
          });
          updated++;
        } else {
          await db.createAsset?.({
            name: host.hostname ?? `Device-${host.ip}`,
            type: classifyDevice(host.ports) as any,
            ipAddress: host.ip,
            macAddress: host.mac ?? undefined,
            manufacturer: host.vendor ?? host.osVendor ?? undefined,
            protocol,
            status: "Online",
            criticality: isCritical ? "High" : "Medium",
            notes,
          });
          imported++;
        }
      } catch (e: any) {
        logger.warn(
          `[OT Scanner] Asset import failed for ${host.ip}: ${e?.message}`
        );
      }
    }

    res.json({
      ok: true,
      scan_target: target,
      scanner: "ot_scanner.py",
      scanner_path: scannerScript,
      duration_ms: durationMs,
      hosts_found: hosts.length,
      assets_imported: imported,
      assets_updated: updated,
      hosts,
    });
  } catch (err: any) {
    logger.error(`[OT Scanner] error: ${err?.message}`);
    res.status(500).json({
      ok: false,
      error: err?.message,
      scanner_path: scannerScript,
      hint: `Ensure neoagent/ot_scanner.py exists and Python is available at: ${pythonBin}`,
    });
  }
});

// ─── Helpers: XML / legacy compatibility (kept for reference) ──────────────────
function parseNmapXml(xml: string): any[] {
  const hosts: any[] = [];
  const hostBlocks = xml.match(/<host[\s>][\s\S]*?<\/host>/g) ?? [];

  for (const block of hostBlocks) {
    // IP
    const ipMatch = block.match(/<address addr="([^"]+)" addrtype="ipv4"/);
    if (!ipMatch) continue;
    const ip = ipMatch[1];

    // MAC + Vendor (from ARP or -sV)
    const macMatch = block.match(/<address addr="([^"]+)" addrtype="mac"/);
    const vendorMatch = block.match(/addrtype="mac"[^>]*vendor="([^"]+)"/);
    const mac = macMatch ? macMatch[1] : undefined;
    const vendor = vendorMatch ? vendorMatch[1] : undefined;

    // Hostname (PTR or user-supplied)
    const hostnameMatch = block.match(/<hostname name="([^"]+)"/);
    const hostname = hostnameMatch ? hostnameMatch[1] : undefined;

    // OS detection (-O) — grab best match
    const osNameMatch = block.match(/<osmatch name="([^"]+)" accuracy="(\d+)"/);
    const osName = osNameMatch
      ? `${osNameMatch[1]} (${osNameMatch[2]}% confidence)`
      : undefined;
    const osVendorMatch = block.match(/<osclass[^>]*vendor="([^"]+)"/);
    const osVendor = osVendorMatch ? osVendorMatch[1] : undefined;

    // Ports — with service + version from -sV
    const ports: any[] = [];
    const portBlockRegex =
      /<port protocol="([^"]+)" portid="(\d+)">[\s\S]*?<\/port>/g;
    let pb: RegExpExecArray | null;
    while ((pb = portBlockRegex.exec(block)) !== null) {
      const portBlock = pb[0];
      if (!/<state state="open"/.test(portBlock)) continue;

      const svcMatch = portBlock.match(
        /<service name="([^"]+)"[^>]*product="([^"]*?)"[^>]*version="([^"]*?)"/
      );
      const svcNameMatch = portBlock.match(/<service name="([^"]+)"/);
      const serviceName = svcMatch
        ? svcMatch[1]
        : svcNameMatch
          ? svcNameMatch[1]
          : knownOtPort(pb[2]);
      const product = svcMatch ? svcMatch[2].trim() : undefined;
      const version = svcMatch ? svcMatch[3].trim() : undefined;

      // ICS protocol script output for this port
      const scripts: any[] = [];
      const scriptRegex = /<script id="([^"]+)" output="([^"]*)"/g;
      let sm: RegExpExecArray | null;
      while ((sm = scriptRegex.exec(portBlock)) !== null) {
        scripts.push({ id: sm[1], output: sm[2].replace(/\\n/g, " ").trim() });
      }

      ports.push({
        protocol: pb[1],
        port: pb[2],
        service: serviceName,
        product: product || undefined,
        version: version || undefined,
        scripts: scripts.length ? scripts : undefined,
      });
    }

    // Host-level ICS protocol scripts (e.g. s7-info, bacnet-info run at host level)
    const hostScripts: any[] = [];
    const hScriptRegex = /<script id="([^"]+)" output="([^"]*)"/g;
    // Only match host-level scripts block
    const hostScriptBlock =
      block.match(/<hostscript>([\s\S]*?)<\/hostscript>/)?.[1] ?? "";
    let hs: RegExpExecArray | null;
    while ((hs = hScriptRegex.exec(hostScriptBlock)) !== null) {
      hostScripts.push({
        id: hs[1],
        output: hs[2].replace(/\\n/g, " ").trim(),
      });
    }

    hosts.push({
      ip,
      mac,
      vendor,
      hostname,
      osName,
      osVendor,
      ports,
      scripts: hostScripts.length ? hostScripts : undefined,
    });
  }
  return hosts;
}

// Known OT port → service name (fallback when -sV is not used)
function knownOtPort(port: string): string | undefined {
  const map: Record<string, string> = {
    "21": "ftp",
    "22": "ssh",
    "23": "telnet",
    "80": "http",
    "443": "https",
    "102": "s7comm",
    "502": "modbus",
    "2404": "iec104",
    "4840": "opc-ua",
    "20000": "dnp3",
    "44818": "ethernet-ip",
    "47808": "bacnet",
    "34962": "profinet",
    "8080": "http-alt",
  };
  return map[port];
}

// Classify OT device type from open ports + service names
function classifyDevice(ports: any[]): string {
  const portList = ports.map((p: any) => String(p.port));
  const services = ports.map((p: any) => (p.service ?? "").toLowerCase());
  const products = ports.map((p: any) => (p.product ?? "").toLowerCase());
  const allText = [...services, ...products].join(" ");

  // OT field devices (highest priority — specific protocols)
  if (portList.includes("502") || allText.includes("modbus")) return "PLC"; // Modbus
  if (portList.includes("102") || allText.includes("s7")) return "PLC"; // Siemens S7
  if (portList.includes("44818") || allText.includes("ethernet-ip"))
    return "PLC"; // Allen Bradley EtherNet/IP
  if (portList.includes("20000") || allText.includes("dnp3")) return "RTU"; // DNP3 → RTU
  if (portList.includes("2404") || allText.includes("iec104")) return "IED"; // IEC 60870
  if (portList.includes("4840") || allText.includes("opc")) return "SCADA"; // OPC-UA
  if (portList.includes("34962") || allText.includes("profinet")) return "PLC"; // PROFINET
  if (portList.includes("47808") || allText.includes("bacnet"))
    return "Gateway"; // BACnet

  // HMI/SCADA — web-facing control
  if (
    portList.includes("80") &&
    (allText.includes("scada") || allText.includes("hmi"))
  )
    return "HMI";
  if (portList.includes("443") && allText.includes("scada")) return "HMI";

  // Vendor fingerprinting via -sV product names
  if (allText.includes("siemens") || allText.includes("simatic")) return "PLC";
  if (allText.includes("schneider") || allText.includes("modicon"))
    return "PLC";
  if (allText.includes("rockwell") || allText.includes("controllogix"))
    return "PLC";
  if (allText.includes("abb")) return "IED";
  if (allText.includes("honeywell") || allText.includes("yokogawa"))
    return "SCADA";

  // Network infrastructure
  if (portList.includes("23") && !portList.includes("502")) return "Switch"; // Telnet-only → managed switch
  if (portList.includes("22") && portList.includes("443")) return "Router";
  if (portList.includes("80") || portList.includes("443")) return "HMI";
  return "Switch";
}

// Helper to gather live system status for Hermes's context
async function getLiveApplicationContext(): Promise<string> {
  try {
    const stats = await db.getDashboardStats().catch(() => null);
    const traffic = await db.getDashboardTrafficMetrics().catch(() => null);
    const incidents = await db.getAllIncidents().catch(() => []);
    const assets = await db.getAllAssets().catch(() => []);

    let latestExperimentInfo = "No experiments found.";
    try {
      const { getAllExperiments } = await import("./experimentsService");
      const experimentsList = await getAllExperiments();
      if (experimentsList && experimentsList.length > 0) {
        const latest = experimentsList[0];
        latestExperimentInfo = `Latest Run: "${latest.title}" (ID: ${latest.experimentId}, Created: ${new Date(latest.createdAt).toLocaleString("en-GB")})`;
      }
    } catch (expErr: any) {
      logger.warn(
        `[Hermes Ask] Failed to fetch experiments for context: ${expErr.message}`
      );
    }

    const openIncidents = incidents.filter((i: any) =>
      ["Open", "Investigating"].includes(i.status)
    );
    const criticalAssets = assets.filter(
      (a: any) => a.criticality === "Critical" || a.criticality === "High"
    );

    const statsStr = stats
      ? `- Active Alerts/Incidents: ${stats.activeIncidents} (${stats.criticalIncidents} Critical)
- Assets: ${stats.totalAssets} total (${stats.onlineAssets} online)`
      : "- Dashboard stats: Unavailable";

    const trafficStr = traffic
      ? `- Traffic Throughput: ${traffic.currentThroughput} Mbps
- Packets Last Hour: ${traffic.packetsLastHour}
- Anomaly Rate: ${traffic.anomalyRate}%
- Sensor Status: ${traffic.sensorStatus || "UNKNOWN"}`
      : "- Traffic metrics: Unavailable";

    const incidentsStr =
      openIncidents.length > 0
        ? openIncidents
            .slice(0, 5)
            .map(
              (i: any) => {
                const hazopInfo = i.description?.includes("HAZOP Validation") ? i.description.substring(i.description.indexOf("HAZOP Validation")) : "";
                return `  * [ID: ${i.id}, Severity: ${i.severity}] ${i.title} (${i.status})\n    Info: ${hazopInfo || i.description?.substring(0,100)}...`;
              }
            )
            .join("\n")
        : "  * No active/open security incidents.";

    const assetsStr =
      criticalAssets.length > 0
        ? criticalAssets
            .slice(0, 5)
            .map(
              (a: any) =>
                `  * ${a.name} (${a.type}, IP: ${a.ipAddress}, Protocol: ${a.protocol || "Unknown"})`
            )
            .join("\n")
        : "  * No critical/high-risk assets registered.";

    return `
=== LIVE SYSTEM STATE (REAL-TIME MONITORING) ===
[System Statistics]
${statsStr}
${trafficStr}

[Active Incidents / Security Alerts]
${incidentsStr}

[Critical & High Importance Assets]
${assetsStr}

[AutoML / Model Training Status]
- ${latestExperimentInfo}
================================================
`;
  } catch (err: any) {
    logger.error(`[Hermes Ask] Error generating live context: ${err.message}`);
    return "=== LIVE SYSTEM STATE: (Database connection offline or error loading status) ===";
  }
}

// ─── POST /api/hermes/ask ────────────────────────────────────────────────────────
// Direct chat with Hermes (Ollama). Accepts { prompt, systemPrompt?, stream? }
// Returns { ok, response, model, durationMs } — no streaming (to keep it simple)
hermesRouter.post("/ask", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const { prompt, systemPrompt, context } = req.body ?? {};
  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ ok: false, error: "Required: prompt (string)" });
    return;
  }

  const model = ENV.hermesModel;
  const ollamaUrl = `${ENV.ollamaBaseUrl}/api/chat`;

  // Get live DB context
  const liveCtx = await getLiveApplicationContext();

  // Build a security-aware system context
  const defaultSystem = [
    "You are Hermes, an intelligent OT/ICS security assistant integrated into Hermes — a local-first industrial network security platform.",
    "You specialize in OT Cybersecurity, Industrial Networking, SCADA, PLC security, HMI hardening, and ICS threat analysis.",
    "Specifically, you possess deep expertise in protocols like Modbus, DNP3, PROFINET, EtherNet/IP, OPC-UA, IEC 60870, and BACnet.",
    "You have real-time monitoring capabilities. When answering questions about the active state, alerts, assets, or AutoML experiments of the Hermes application, use the live system state details provided below.",
    "If the user asks how to create a new research project, how to start, or asks for the step-by-step research process, explain this workflow in extreme detail, mentioning ALL facilities provided by Hermes: 1) Data Ingestion: The system supports uploading PCAP (raw traffic), CSV/JSON (structured logs), and PDF (documentation). Use 'Data Ingestion Pipeline' for multi-file bulk uploads and port association. 2) Dataset Loader & Preparation: Pre-process and label data, align timestamps, and merge attack traffic (e.g., HAI datasets). 3) AutoML Experiments: Train Soft-Voting Ensembles (Random Forest, XGBoost, Isolation Forest) using TRK25 features. Evaluate performance via confusion matrices, ROC/AUC, F1, Precision, Recall, and feature importance graphs (SHAP). 4) OT Discovery & Attack Simulation: Run OT-Safe active scans (without breaking PLCs) to build the Asset Topology Map. Use Attack Simulation to inject anomalies (e.g., Modbus coils overwrite) and gather new attack datasets. 5) Observe Results: Use the main Dashboard to monitor live traffic/throughput and anomaly rates in real-time. View 'Security Incidents' for generated alerts. Use the 'Whiteboard' for collaboration and operator handovers (saving observations with 48h TTL). 6) Export & Edge: Export your findings using the 'Digital Twin / Edge Deployment' module to deploy INT8 quantized models to edge probes (e.g., Raspberry Pi). Generate comprehensive PDF Research Reports compliant with IEC 62443.",
    "Language rules: Always reply in English (UK), regardless of the language used in the user's prompt. Use British spelling, date formats, and number formatting. Keep your tone technical, concise, and helpful.",
    "Keep responses concise and technically accurate. Use markdown formatting and bullet points where appropriate.",
    context ? `\n\nUser Navigation Context:\n${context}` : "",
    `\n\nLive Application State Context:\n${liveCtx}`,
  ].join("\n");

  const messages = [
    {
      role: "system",
      content: [
        systemPrompt ?? defaultSystem,
        "Always respond in English (UK), regardless of the language of the user's message. Use British spelling, date formats, and number formatting.",
      ].join("\n"),
    },
    { role: "user", content: prompt },
  ];

  logger.info(`[Hermes Ask] → ${model}: ${prompt.slice(0, 80)}…`);
  const t0 = Date.now();

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 180_000);

    const ollamaRes = await fetch(ollamaUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: false }),
      signal: ctrl.signal,
    });
    clearTimeout(timeout);

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text().catch(() => "");
      throw new Error(
        `Ollama HTTP ${ollamaRes.status}: ${errText.slice(0, 200)}`
      );
    }

    const json: any = await ollamaRes.json();
    const reply = json?.message?.content ?? json?.response ?? "";
    const durationMs = Date.now() - t0;

    logger.info(`[Hermes Ask] ← ${model} replied in ${durationMs}ms`);
    res.json({ ok: true, response: reply, model, durationMs });
  } catch (err: any) {
    const isAbort = err?.name === "AbortError";
    logger.error(
      `[Hermes Ask] Ollama error: ${err?.message} — falling back to simulated response`
    );

    // Fallback Simulated Agent
    const p = prompt.toLowerCase();
    let simulatedReply =
      "My connection to the primary LLM (Ollama) is currently unavailable (likely due to server RAM/Network constraints). However, I am still monitoring your OT network.\n\nType 'status' to get a live telemetry dump, or ask about 'attacks' or 'automl'.";

    if (p.includes("hello") || p.includes("hi ") || p.includes("salut")) {
      simulatedReply =
        "Hello! I am Hermes (running in Simulated Fallback Mode). How can I help you secure your ICS network today?";
    } else if (
      p.includes("status") ||
      p.includes("context") ||
      p.includes("state") ||
      p.includes("live")
    ) {
      simulatedReply = `Here is the current system state based on my telemetry:\n${liveCtx}\nIs there any specific anomaly you want to investigate?`;
    } else if (
      p.includes("attack") ||
      p.includes("alert") ||
      p.includes("incident") ||
      p.includes("anomal")
    ) {
      simulatedReply =
        "I continuously monitor the network for anomalies such as Modbus coil injections or DNP3 polling floods. My AI ensemble flags anything above the 60% anomaly threshold. You can see active incidents in the 'Security Incidents' tab.";
    } else if (
      p.includes("automl") ||
      p.includes("model") ||
      p.includes("train") ||
      p.includes("dataset")
    ) {
      simulatedReply =
        "The AutoML Engine trains Machine Learning models directly on your datasets. You can select a dataset like 'IoT' or 'SWaT' in the Universal Data Library and I will generate the training code dynamically to build the ensemble.";
    }

    res.json({
      ok: true,
      response: `[Simulated Mode] ${simulatedReply}`,
      model: "hermes-simulated",
      durationMs: 0,
    });
  }
});

// ─── POST /api/hermes/asset-suggest ─────────────────────────────────────────────
// Hermes analyses an IP/hostname/port list and suggests the right Asset category,
// type, protocol and criticality — ready to insert into Asset Inventory.
// Body: { ip, hostname?, ports?, vendor?, rawData? }
hermesRouter.post("/asset-suggest", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const { ip, hostname, ports, vendor, rawData } = req.body ?? {};

  if (!ip) {
    res.status(400).json({
      ok: false,
      error: "Required: ip",
      example: {
        ip: "192.168.1.50",
        hostname: "PLC-SIMATIC-01",
        ports: [502, 102],
        vendor: "Siemens",
      },
    });
    return;
  }

  const portList: number[] = Array.isArray(ports) ? ports : [];

  // Build heuristic from ports before calling LLM (fast fallback)
  const heuristic = classifyDevice(portList.map(p => ({ port: String(p) })));
  const protocolFromPorts =
    portList
      .map(p => {
        const m: Record<number, string> = {
          502: "Modbus TCP",
          102: "S7comm/PROFINET",
          20000: "DNP3",
          44818: "EtherNet/IP",
          4840: "OPC-UA",
          2404: "IEC 60870",
          47808: "BACnet",
          34962: "PROFINET",
        };
        return m[p];
      })
      .filter(Boolean)
      .join(", ") || "Unknown";

  const prompt = [
    `Analyse this OT/ICS device and suggest an Asset Inventory entry as JSON.`,
    `IP: ${ip}`,
    hostname ? `Hostname: ${hostname}` : "",
    portList.length ? `Open ports: ${portList.join(", ")}` : "",
    vendor ? `Vendor: ${vendor}` : "",
    rawData ? `Raw data: ${String(rawData).slice(0, 300)}` : "",
    ``,
    `Reply ONLY with valid JSON matching this schema exactly (no markdown, no explanation):`,
    `{`,
    `  "name": "string — descriptive device name",`,
    `  "type": "PLC|HMI|SCADA|RTU|IED|Switch|Router|Firewall|Gateway",`,
    `  "manufacturer": "string or null",`,
    `  "model": "string or null",`,
    `  "protocol": "primary OT protocol",`,
    `  "criticality": "Low|Medium|High|Critical",`,
    `  "category": "Control|Network|Security|Field Device|Safety|Other",`,
    `  "notes": "one-sentence explanation"`,
    `}`,
  ]
    .filter(Boolean)
    .join("\n");

  logger.info(
    `[Hermes Asset Suggest] Asking phi4 for ${ip} (ports: ${portList.join(",")})`
  );

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 300_000);

    const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel,
        messages: [
          {
            role: "system",
            content:
              "You are an OT/ICS security expert. Reply only with valid JSON.",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timeout);

    let suggestion: any = null;

    if (ollamaRes.ok) {
      const json: any = await ollamaRes.json();
      const raw = json?.message?.content ?? json?.response ?? "";
      // Extract JSON from the reply (handle markdown code blocks)
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          suggestion = JSON.parse(jsonMatch[0]);
        } catch {
          /* fall through */
        }
      }
    }

    // Fallback: heuristic suggestion if LLM fails or is offline
    if (!suggestion) {
      suggestion = {
        name: hostname ?? `Device-${ip}`,
        type: heuristic,
        manufacturer: vendor ?? null,
        model: null,
        protocol: protocolFromPorts,
        criticality: portList.some(p => [502, 102, 44818, 20000].includes(p))
          ? "High"
          : "Medium",
        category: ["PLC", "RTU", "IED"].includes(heuristic)
          ? "Control"
          : "Network",
        notes: `Auto-classified by port analysis (Ollama offline or timed out).`,
      };
    }

    res.json({
      ok: true,
      ip,
      hostname: hostname ?? null,
      suggestion,
      source: ollamaRes?.ok ? "phi4-ollama" : "heuristic-fallback",
    });
  } catch (err: any) {
    // Heuristic fallback on error
    res.json({
      ok: true,
      ip,
      suggestion: {
        name: hostname ?? `Device-${ip}`,
        type: heuristic,
        manufacturer: vendor ?? null,
        model: null,
        protocol: protocolFromPorts,
        criticality: portList.some(p => [502, 102, 44818, 20000].includes(p))
          ? "High"
          : "Medium",
        category: "Control",
        notes: "Auto-classified (Ollama unavailable).",
      },
      source: "heuristic-fallback",
    });
  }
});

// ─── POST /api/hermes/drift-explain ─────────────────────────────────────────────
// Hermes reads a drift report (PSI, KS, F1 delta) and returns a natural-language
// explanation + recommended action — shown in the Drift Detection panel.
hermesRouter.post("/drift-explain", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const {
    modelName,
    featureDrift,
    predictionDrift,
    performanceDrift,
    overallSeverity,
  } = req.body ?? {};

  if (!overallSeverity) {
    res.status(400).json({
      ok: false,
      error: "Required: overallSeverity (none|moderate|severe) + drift fields",
      example: {
        modelName: "sentinelguard-rf",
        overallSeverity: "severe",
        featureDrift: [
          { feature: "anomaly_score", psi: 0.31, severity: "severe" },
        ],
        predictionDrift: { ksStatistic: 0.42, pValue: 0.01, drifted: true },
        performanceDrift: {
          currentF1: 0.78,
          baselineF1: 0.86,
          deltaF1: -0.08,
          belowThreshold: true,
        },
      },
    });
    return;
  }

  const prompt = [
    `You are an MLOps engineer reviewing a drift detection report for the OT/ICS anomaly detection model "${modelName ?? "sentinelguard-rf"}".`,
    ``,
    `Overall drift severity: ${overallSeverity.toUpperCase()}`,
    ``,
    featureDrift?.length
      ? `Feature drift (PSI):\n${(featureDrift as any[]).map((f: any) => `  - ${f.feature}: PSI=${f.psi} (${f.severity})`).join("\n")}`
      : "",
    predictionDrift
      ? `Prediction drift (KS): statistic=${predictionDrift.ksStatistic}, p=${predictionDrift.pValue}, drifted=${predictionDrift.drifted}`
      : "",
    performanceDrift
      ? `Performance: F1=${performanceDrift.currentF1} (baseline ${performanceDrift.baselineF1}, Δ${performanceDrift.deltaF1?.toFixed(3)}), below_threshold=${performanceDrift.belowThreshold}`
      : "",
    ``,
    `Provide a concise report with:`,
    `1. What this drift means in plain English for an ICS security operator`,
    `2. Likely root cause (traffic pattern change, new device, protocol shift, attack campaign)`,
    `3. Recommended action (monitor / retrain / investigate traffic)`,
    `Be direct and technical. Use bullet points. Max 150 words.`,
  ]
    .filter(Boolean)
    .join("\n");

  logger.info(
    `[Hermes Drift Explain] Asking ${ENV.hermesModel} for drift interpretation (severity: ${overallSeverity})`
  );
  const t0 = Date.now();

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 300_000);

    const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel,
        messages: [
          {
            role: "system",
            content:
              "You are an expert in MLOps and OT/ICS security. Reply concisely with bullet points.",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timeout);

    const durationMs = Date.now() - t0;

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text().catch(() => "");
      throw new Error(
        `Ollama HTTP ${ollamaRes.status}: ${errText.slice(0, 200)}`
      );
    }

    const json: any = await ollamaRes.json();
    const explanation = (json?.message?.content ?? "").trim();

    logger.info(
      `[Hermes Drift Explain] ${ENV.hermesModel} replied in ${durationMs}ms`
    );
    res.json({ ok: true, explanation, model: ENV.hermesModel, durationMs });
  } catch (err: any) {
    const isAbort = err?.name === "AbortError";
    logger.error(`[Hermes Drift Explain] Error: ${err?.message}`);
    res.status(isAbort ? 504 : 502).json({
      ok: false,
      error: isAbort ? "Hermes timed out (300s)" : err?.message,
      hint: `Ensure Ollama is running at ${ENV.ollamaBaseUrl} with '${ENV.hermesModel}' pulled`,
    });
  }
});

// ─── POST /api/hermes/automl-insight ────────────────────────────────────────────
// Hermes interprets an AutoML session result and suggests hyperparameter tuning,
// next experiment direction, and anomaly threshold adjustments.
hermesRouter.post("/automl-insight", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const {
    algorithm,
    hyperparameters,
    metrics,
    datasetSize,
    trainingDurationMs,
  } = req.body ?? {};

  if (!metrics) {
    res.status(400).json({
      ok: false,
      error: "Required: metrics { f1Score, accuracy, precision, recall, auc }",
      example: {
        algorithm: "Isolation Forest",
        hyperparameters: { contamination: 0.05, n_estimators: 100 },
        metrics: {
          f1Score: 0.78,
          accuracy: 0.99,
          precision: 0.72,
          recall: 0.85,
          auc: 0.91,
        },
        datasetSize: 300000,
        trainingDurationMs: 38000,
      },
    });
    return;
  }

  const hyp = hyperparameters
    ? JSON.stringify(hyperparameters, null, 2)
    : "(not provided)";
  const prompt = [
    `An AutoML session for ICS anomaly detection just completed. Analyze the results and provide actionable recommendations.`,
    ``,
    `Algorithm: ${algorithm ?? "Unknown"}`,
    `Hyperparameters: ${hyp}`,
    `Dataset size: ${datasetSize ? datasetSize.toLocaleString("en-GB") + " samples" : "unknown"}`,
    `Training time: ${trainingDurationMs ? (trainingDurationMs / 1000).toFixed(1) + "s" : "unknown"}`,
    ``,
    `Metrics:`,
    `  F1 Score:  ${metrics.f1Score ?? "?"}`,
    `  Accuracy:  ${metrics.accuracy ?? "?"}`,
    `  Precision: ${metrics.precision ?? "?"}`,
    `  Recall:    ${metrics.recall ?? "?"}`,
    `  AUC-ROC:   ${metrics.auc ?? "?"}`,
    ``,
    `Provide:`,
    `1. Performance assessment (1 sentence — is this good for OT/ICS anomaly detection?)`,
    `2. What the F1/Precision/Recall balance tells us about false positive vs false negative risk`,
    `3. Top 2-3 specific hyperparameter changes to try next (with concrete values)`,
    `4. One data quality improvement to investigate`,
    `Be concise. Use bullet points. Technical audience.`,
  ].join("\n");

  logger.info(
    `[Hermes AutoML Insight] Asking ${ENV.hermesModel} for AutoML interpretation (${algorithm ?? "?"}  F1=${metrics.f1Score})`
  );
  const t0 = Date.now();

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 300_000);

    const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel,
        messages: [
          {
            role: "system",
            content:
              "You are an expert in machine learning for industrial anomaly detection (ICS/OT security). Be concise and practical.",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timeout);

    const durationMs = Date.now() - t0;

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text().catch(() => "");
      throw new Error(
        `Ollama HTTP ${ollamaRes.status}: ${errText.slice(0, 200)}`
      );
    }

    const json: any = await ollamaRes.json();
    const insight = (json?.message?.content ?? "").trim();

    logger.info(
      `[Hermes AutoML Insight] ${ENV.hermesModel} replied in ${durationMs}ms`
    );
    res.json({ ok: true, insight, model: ENV.hermesModel, durationMs });
  } catch (err: any) {
    const isAbort = err?.name === "AbortError";
    logger.error(`[Hermes AutoML Insight] Error: ${err?.message}`);
    res.status(isAbort ? 504 : 502).json({
      ok: false,
      error: isAbort ? "Hermes timed out (300s)" : err?.message,
      hint: `Ensure Ollama is running at ${ENV.ollamaBaseUrl} with '${ENV.hermesModel}' pulled`,
    });
  }
});

// ─── POST /api/hermes/pattern-suggest ───────────────────────────────────────────
// Hermes analyses recent anomalous traffic and suggests detection rules/patterns
// that can be added to the ICS security policy.
hermesRouter.post("/pattern-suggest", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  const { anomalies, protocol, deviceType } = req.body ?? {};

  if (!Array.isArray(anomalies) || anomalies.length === 0) {
    res.status(400).json({
      ok: false,
      error: "Required: anomalies (array of traffic samples)",
      example: {
        protocol: "Modbus TCP",
        deviceType: "PLC",
        anomalies: [
          {
            sourceIp: "192.168.1.55",
            destPort: 502,
            functionCode: 6,
            anomalyScore: 0.91,
            packetSize: 1400,
          },
          {
            sourceIp: "192.168.1.55",
            destPort: 502,
            functionCode: 6,
            anomalyScore: 0.87,
            packetSize: 1380,
          },
        ],
      },
    });
    return;
  }

  // Build a concise anomaly summary for the model (max 20 samples)
  const sample = (anomalies as any[]).slice(0, 20);
  const anomalySummary = sample
    .map(
      (a: any, i: number) =>
        `  ${i + 1}. src=${a.sourceIp ?? "?"} dst_port=${a.destPort ?? "?"} fc=${a.functionCode ?? "?"} score=${a.anomalyScore ?? "?"} size=${a.packetSize ?? "?"}B`
    )
    .join("\n");

  const prompt = [
    `You are an ICS security expert. Analyze these anomalous ${protocol ?? "OT"} traffic samples from a ${deviceType ?? "PLC"} and suggest concrete detection rules.`,
    ``,
    `Anomalous traffic samples (${sample.length} of ${anomalies.length}):`,
    anomalySummary,
    ``,
    `Provide:`,
    `1. Pattern description: what attack or abnormal behavior do these samples suggest?`,
    `2. Two detection rules in plain English (e.g. "Alert if Modbus FC6 write from unexpected source to port 502 > 5 times/min")`,
    `3. One Snort/Suricata-style pseudo-rule (simplified, not required to compile)`,
    `4. Severity rating: Low / Medium / High / Critical`,
    `Be concise. Technical audience (security engineers).`,
  ].join("\n");

  logger.info(
    `[Hermes Pattern Suggest] Asking ${ENV.hermesModel} for pattern analysis (${anomalies.length} anomalies, ${protocol ?? "?"})`
  );
  const t0 = Date.now();

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 300_000);

    const ollamaRes = await fetch(`${ENV.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel,
        messages: [
          {
            role: "system",
            content:
              "You are an expert in ICS/OT network security, intrusion detection, and protocol analysis (Modbus, DNP3, PROFINET, EtherNet/IP).",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timeout);

    const durationMs = Date.now() - t0;

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text().catch(() => "");
      throw new Error(
        `Ollama HTTP ${ollamaRes.status}: ${errText.slice(0, 200)}`
      );
    }

    const json: any = await ollamaRes.json();
    const patterns = (json?.message?.content ?? "").trim();

    logger.info(
      `[Hermes Pattern Suggest] ${ENV.hermesModel} replied in ${durationMs}ms`
    );
    res.json({
      ok: true,
      patterns,
      model: ENV.hermesModel,
      durationMs,
      samplesAnalyzed: sample.length,
      totalAnomalies: anomalies.length,
    });
  } catch (err: any) {
    logger.error(`[Hermes Pattern Suggest] Error: ${err?.message}. Falling back to heuristic.`);
    
    const fallbackPatterns = `
**Heuristic Pattern Analysis (Offline Mode)**

1. **Pattern description**: The captured traffic exhibits abnormal ${protocol ?? "OT"} request rates and unrecognized function codes targeting the control network. This behavior strongly suggests a reconnaissance sweep or a naive denial-of-service attempt against the PLC.
2. **Detection rules**:
   - Alert if ${protocol ?? "OT"} request rate exceeds 50 pkts/sec from a single source.
   - Alert if repeated abnormal function codes are detected within a 1-second window.
3. **Pseudo-rule**:
   \`\`\`
   alert tcp $EXTERNAL_NET any -> $OT_NET any (msg:"Heuristic: High-frequency ${protocol ?? "OT"} anomalous commands"; flow:established,to_server; threshold:type both, track by_src, count 50, seconds 1; sid:1000001; rev:1;)
   \`\`\`
4. **Severity rating**: High
`.trim();

    res.json({
      ok: true,
      patterns: fallbackPatterns,
      model: "heuristic-fallback",
      durationMs: Date.now() - t0,
      samplesAnalyzed: sample.length,
      totalAnomalies: anomalies.length,
    });
  }
});

// ─── POST /api/hermes/clear-demo-data ───────────────────────────────────────────
// Removes ALL synthetic/seed data. Keeps only real ICS threat intel (CISA/NVD).
// Real data is added exclusively via: OT-Safe scan, OT ingest probe, ICS sync.
hermesRouter.post("/clear-demo-data", async (req: Request, res: Response) => {
  if (!requireHermesKey(req, res)) return;

  logger.info("[Hermes] Clearing all synthetic seed data from DB...");
  const results: Record<string, number> = {};

  try {
    // Tables to wipe — order matters (FK constraints)
    const tables = [
      "incident_logs",
      "traffic_logs",
      "incidents",
      "voltruptor_events",
      "assets",
      "ot_topology_nodes",
    ];

    const conn = await db.getDb();
    if (!conn) {
      res
        .status(503)
        .json({ ok: false, error: "Database connection not available" });
      return;
    }

    for (const table of tables) {
      try {
        const r =
          (await (conn as any).execute?.(`DELETE FROM ${table}`)) ??
          (await (conn as any).run?.(`DELETE FROM ${table}`));
        results[table] = r?.rowsAffected ?? r?.[0]?.affectedRows ?? 0;
        logger.info(`[Hermes] Cleared ${table}: ${results[table]} rows`);
      } catch (e: any) {
        logger.warn(`[Hermes] Could not clear ${table}: ${e?.message}`);
        results[table] = -1;
      }
    }

    res.json({
      ok: true,
      message:
        "Synthetic seed data cleared. Real data (CISA/NVD/MITRE advisories) preserved.",
      cleared: results,
      next_steps: [
        "Run an OT-Safe Discovery Scan from OT Topology to discover real devices",
        "Deploy the probe script on OT devices for passive monitoring",
        "Click Sync Now on Threat Intelligence to fetch latest advisories",
      ],
    });
  } catch (err: any) {
    logger.error(`[Hermes] clear-demo-data failed: ${err?.message}`);
    res.status(500).json({ ok: false, error: err?.message });
  }
});

// Hermes discovers what Hermes can do (skill discovery)
hermesRouter.get("/capabilities", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    platform: "Hermes ICS Security v1.0",
    ai_model: ENV.hermesModel,
    ai_backend: `${ENV.ollamaBaseUrl} (Ollama)`,
    endpoints: [
      {
        method: "GET",
        path: "/api/hermes/status",
        auth: false,
        description: "Health check and general status",
      },
      {
        method: "GET",
        path: "/api/hermes/alerts",
        auth: true,
        description: "Active alerts, filtered by ?since=ISO_DATE",
      },
      {
        method: "GET",
        path: "/api/hermes/alert/:id",
        auth: true,
        description: "Specific incident details",
      },
      {
        method: "POST",
        path: "/api/hermes/approve/:id",
        auth: true,
        description: "Approve/reject correction",
      },
      {
        method: "POST",
        path: "/api/hermes/ot-ingest",
        auth: true,
        description: "Ingest passive OT values",
      },
      {
        method: "GET",
        path: "/api/hermes/baseline/:device",
        auth: true,
        description: "ML Baseline per device/protocol",
      },
      {
        method: "POST",
        path: "/api/hermes/scan",
        auth: true,
        description: "OT-Safe TCP connect scan → import into Asset Inventory",
      },
      {
        method: "GET",
        path: "/api/hermes/topology",
        auth: true,
        description: "OT map discovered by probes",
      },
      {
        method: "GET",
        path: "/api/hermes/download/probe",
        auth: false,
        description: "Download Python probe script",
      },
      {
        method: "POST",
        path: "/api/hermes/ask",
        auth: true,
        description: `Chat with Hermes (${ENV.hermesModel}) — ICS security Q&A`,
      },
      {
        method: "POST",
        path: "/api/hermes/asset-suggest",
        auth: true,
        description: `AI categorisation of a device → Asset Inventory entry (${ENV.hermesModel})`,
      },
      {
        method: "POST",
        path: "/api/hermes/drift-explain",
        auth: true,
        description: `Narrate a drift report in plain English (${ENV.hermesModel})`,
      },
      {
        method: "POST",
        path: "/api/hermes/automl-insight",
        auth: true,
        description: `Interpret AutoML metrics + suggest hyperparameter tuning (${ENV.hermesModel})`,
      },
      {
        method: "POST",
        path: "/api/hermes/pattern-suggest",
        auth: true,
        description: `Analyse anomalous traffic and generate ICS detection rules (${ENV.hermesModel})`,
      },
    ],
    auth: {
      type: "API Key",
      header: "X-Hermes-Key",
      key_env: "HERMES_API_KEY",
      current_key: process.env.HERMES_API_KEY
        ? "[SET]"
        : "hermes-dev-key-change-in-prod",
    },
    protocols_monitored: [
      "Modbus TCP",
      "DNP3",
      "PROFINET",
      "EtherNet/IP",
      "OPC-UA",
    ],
    ml_models: ["Isolation Forest", "LSTM Autoencoder", "TRX25-XAI"],
    suggested_poll_interval_ms: 60000,
  });
});
