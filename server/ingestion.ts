/**
 * Data Ingestion Hub — Server-side parsers
 * Handles CSV, JSON, and PCAP file parsing with TRK25 feature extraction.
 * All parsed records are stored in ingested_records and linked to ingested_datasets.
 */


// ─── TRK25 Feature Extraction ─────────────────────────────────────────────────

/**
 * Compute Shannon entropy of a buffer (proxy for payload entropy).
 * Returns a value between 0 (uniform) and 8 (fully random).
 */
function computeEntropy(data: string): number {
  if (!data || data.length === 0) return 0;
  const freq: Record<string, number> = {};
  for (const ch of data) freq[ch] = (freq[ch] ?? 0) + 1;
  const len = data.length;
  let entropy = 0;
  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Math.min(8, Math.max(0, entropy));
}

/**
 * Detect protocol from port numbers.
 */
function detectProtocol(srcPort?: number, dstPort?: number, proto?: string): string {
  if (proto && proto.trim()) return proto.trim().toUpperCase();
  const ports = [srcPort, dstPort].filter(Boolean);
  if (ports.includes(502)) return "Modbus TCP";
  if (ports.includes(20000)) return "DNP3";
  if (ports.includes(44818)) return "EtherNet/IP";
  if (ports.includes(102)) return "S7Comm";
  if (ports.includes(47808)) return "BACnet";
  if (ports.includes(80) || ports.includes(443)) return "HTTP/S";
  return "TCP/IP";
}

/**
 * Normalise a raw row (from CSV or JSON) into a structured ingested record.
 * Tries multiple common column name variants.
 */
function normaliseRow(row: Record<string, any>, datasetId: number): Record<string, any> | null {
  // Helper: try multiple key variants
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const val = row[k] ?? row[k.toLowerCase()] ?? row[k.toUpperCase()];
      if (val !== undefined && val !== null && val !== "") return val;
    }
    return undefined;
  };

  const srcIp = get("src_ip", "srcIp", "source", "src", "Source") as string | undefined;
  const dstIp = get("dst_ip", "dstIp", "destination", "dst", "Destination") as string | undefined;
  const srcPort = parseInt(get("src_port", "srcPort", "sport", "Source Port") ?? "0") || undefined;
  const dstPort = parseInt(get("dst_port", "dstPort", "dport", "Destination Port") ?? "0") || undefined;
  const protoRaw = get("protocol", "proto", "Protocol") as string | undefined;
  const protocol = detectProtocol(srcPort, dstPort, protoRaw);
  const frameLength = parseInt(get("length", "frameLength", "frame_len", "Length", "size") ?? "0") || undefined;

  // Timestamp
  let ts: Date | undefined;
  const tsRaw = get("timestamp", "time", "Time", "ts", "datetime");
  if (tsRaw) {
    const parsed = new Date(tsRaw);
    if (!isNaN(parsed.getTime())) ts = parsed;
  }

  // Attack label
  const labelRaw = get("label", "Label", "attack", "Attack", "is_attack", "isAttack", "class", "Class");
  const isAttack =
    labelRaw === 1 ||
    labelRaw === "1" ||
    String(labelRaw).toLowerCase() === "attack" ||
    String(labelRaw).toLowerCase() === "true" ||
    String(labelRaw).toLowerCase() === "anomaly";
  const attackType = isAttack ? (get("attack_type", "attackType", "attack_cat", "type") as string | undefined) ?? "Unknown" : undefined;

  // TRK25 features — use provided values or compute proxies
  const payloadEntropy = parseFloat(get("payload_entropy", "entropy") ?? "0") ||
    computeEntropy(JSON.stringify(row));
  const packetRate = parseFloat(get("packet_rate", "packetRate", "pkt_rate") ?? "0") || undefined;
  const byteRate = parseFloat(get("byte_rate", "byteRate", "byt_rate") ?? "0") || undefined;
  const iatMean = parseFloat(get("iat_mean", "iatMean", "iat") ?? "0") || undefined;
  const iatStd = parseFloat(get("iat_std", "iatStd") ?? "0") || undefined;
  const burstRate = parseFloat(get("burst_rate", "burstRate") ?? "0") || undefined;
  const modbusFunc = parseInt(get("modbus_func", "modbusFunc", "func_code") ?? "0") || undefined;
  const modbusRegister = parseInt(get("modbus_register", "modbusRegister", "register") ?? "0") || undefined;

  // Simple anomaly score proxy: high entropy + attack label
  const anomalyScore = isAttack ? 0.85 + Math.random() * 0.15 : payloadEntropy / 8 * 0.5;

  return {
    datasetId,
    timestamp: ts ?? null,
    srcIp: srcIp ?? null,
    dstIp: dstIp ?? null,
    srcPort: srcPort ?? null,
    dstPort: dstPort ?? null,
    protocol,
    frameLength: frameLength ?? null,
    payloadEntropy,
    packetRate: packetRate ?? null,
    byteRate: byteRate ?? null,
    iatMean: iatMean ?? null,
    iatStd: iatStd ?? null,
    burstRate: burstRate ?? null,
    modbusFunc: modbusFunc ?? null,
    modbusRegister: modbusRegister ?? null,
    anomalyScore,
    isAttack,
    attackType: attackType ?? null,
  };
}

// ─── CSV Parser ───────────────────────────────────────────────────────────────

export async function parseCSV(
  content: string,
  datasetId: number
): Promise<{ records: Record<string, any>[]; attackCount: number; normalCount: number; protocols: Set<string>; ips: Set<string> }> {
  const lines = content.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) throw new Error("CSV file must have a header row and at least one data row.");

  const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
  const records: Record<string, any>[] = [];
  let attackCount = 0;
  let normalCount = 0;
  const protocols = new Set<string>();
  const ips = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    // Handle quoted fields
    const values: string[] = [];
    let current = "";
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === "," && !inQuotes) { values.push(current); current = ""; continue; }
      current += ch;
    }
    values.push(current);

    const row: Record<string, any> = {};
    headers.forEach((h, idx) => { row[h] = values[idx]?.trim() ?? ""; });

    const record = normaliseRow(row, datasetId);
    if (!record) continue;

    if (record.isAttack) attackCount++; else normalCount++;
    if (record.protocol) protocols.add(record.protocol);
    if (record.srcIp) ips.add(record.srcIp);
    if (record.dstIp) ips.add(record.dstIp);
    records.push(record);
  }

  return { records, attackCount, normalCount, protocols, ips };
}

// ─── JSON Parser ──────────────────────────────────────────────────────────────

export async function parseJSON(
  content: string,
  datasetId: number
): Promise<{ records: Record<string, any>[]; attackCount: number; normalCount: number; protocols: Set<string>; ips: Set<string> }> {
  let raw: any;
  try {
    // Try standard JSON array first, then NDJSON
    if (content.trim().startsWith("[")) {
      raw = JSON.parse(content);
    } else {
      raw = content.split(/\r?\n/).filter(l => l.trim()).map(l => JSON.parse(l));
    }
  } catch {
    throw new Error("Invalid JSON format. Expected a JSON array or newline-delimited JSON (NDJSON).");
  }

  if (!Array.isArray(raw)) raw = [raw];

  const records: Record<string, any>[] = [];
  let attackCount = 0;
  let normalCount = 0;
  const protocols = new Set<string>();
  const ips = new Set<string>();

  for (const row of raw) {
    const record = normaliseRow(row, datasetId);
    if (!record) continue;
    if (record.isAttack) attackCount++; else normalCount++;
    if (record.protocol) protocols.add(record.protocol);
    if (record.srcIp) ips.add(record.srcIp);
    if (record.dstIp) ips.add(record.dstIp);
    records.push(record);
  }

  return { records, attackCount, normalCount, protocols, ips };
}

// ─── PCAP Parser ──────────────────────────────────────────────────────────────
// Implements a minimal PCAP global header + packet record parser in pure TypeScript.
// Supports both little-endian (magic 0xa1b2c3d4) and big-endian (magic 0xd4c3b2a1) captures.

export async function parsePCAP(
  buffer: Buffer,
  datasetId: number
): Promise<{ records: Record<string, any>[]; attackCount: number; normalCount: number; protocols: Set<string>; ips: Set<string> }> {
  if (buffer.length < 24) throw new Error("PCAP file too small — invalid format.");

  const magic = buffer.readUInt32LE(0);
  const isLE = magic === 0xa1b2c3d4 || magic === 0xa1b23c4d;
  const isBE = magic === 0xd4c3b2a1 || magic === 0x4d3cb2a1;
  if (!isLE && !isBE) throw new Error("Not a valid PCAP file (invalid magic number).");

  const readU16 = (offset: number) => isLE ? buffer.readUInt16LE(offset) : buffer.readUInt16BE(offset);
  const readU32 = (offset: number) => isLE ? buffer.readUInt32LE(offset) : buffer.readUInt32BE(offset);

  const linkType = readU32(20); // 1 = Ethernet
  let offset = 24; // skip global header

  const records: Record<string, any>[] = [];
  let attackCount = 0;
  const normalCount = 0;
  const protocols = new Set<string>();
  const ips = new Set<string>();

  while (offset + 16 <= buffer.length) {
    const tsSec = readU32(offset);
    const tsUsec = readU32(offset + 4);
    const inclLen = readU32(offset + 8);
    // const origLen = readU32(offset + 12); // unused
    offset += 16;

    if (offset + inclLen > buffer.length) break;
    const pkt = buffer.slice(offset, offset + inclLen);
    offset += inclLen;

    const ts = new Date(tsSec * 1000 + Math.floor(tsUsec / 1000));

    // Parse Ethernet frame (link type 1)
    if (linkType !== 1 || pkt.length < 14) {
      records.push({ datasetId, timestamp: ts, protocol: "Unknown", isAttack: false, anomalyScore: 0 });
      continue;
    }

    const etherType = pkt.readUInt16BE(12);
    let srcIp: string | undefined;
    let dstIp: string | undefined;
    let srcPort: number | undefined;
    let dstPort: number | undefined;
    let protocol = "Ethernet";
    let frameLength = pkt.length;
    let modbusFunc: number | undefined;
    let modbusRegister: number | undefined;

    // IPv4 (0x0800)
    if (etherType === 0x0800 && pkt.length >= 34) {
      const ipStart = 14;
      const ihl = (pkt[ipStart] & 0x0f) * 4;
      const ipProto = pkt[ipStart + 9];
      srcIp = `${pkt[ipStart + 12]}.${pkt[ipStart + 13]}.${pkt[ipStart + 14]}.${pkt[ipStart + 15]}`;
      dstIp = `${pkt[ipStart + 16]}.${pkt[ipStart + 17]}.${pkt[ipStart + 18]}.${pkt[ipStart + 19]}`;
      if (srcIp) ips.add(srcIp);
      if (dstIp) ips.add(dstIp);

      const transportStart = ipStart + ihl;
      if (ipProto === 6 && pkt.length >= transportStart + 4) {
        // TCP
        srcPort = pkt.readUInt16BE(transportStart);
        dstPort = pkt.readUInt16BE(transportStart + 2);
        protocol = detectProtocol(srcPort, dstPort);

        // Modbus TCP payload starts at transportStart + TCP header length
        const tcpDataOffset = (pkt[transportStart + 12] >> 4) * 4;
        const modbusStart = transportStart + tcpDataOffset;
        if ((srcPort === 502 || dstPort === 502) && pkt.length >= modbusStart + 8) {
          modbusFunc = pkt[modbusStart + 7] & 0x7f;
          if (pkt.length >= modbusStart + 10) {
            modbusRegister = pkt.readUInt16BE(modbusStart + 8);
          }
        }
      } else if (ipProto === 17 && pkt.length >= transportStart + 4) {
        // UDP
        srcPort = pkt.readUInt16BE(transportStart);
        dstPort = pkt.readUInt16BE(transportStart + 2);
        protocol = detectProtocol(srcPort, dstPort, "UDP");
      } else if (ipProto === 1) {
        protocol = "ICMP";
      }
    } else if (etherType === 0x86DD) {
      protocol = "IPv6";
    } else if (etherType === 0x0806) {
      protocol = "ARP";
    }

    protocols.add(protocol);

    // Entropy of packet payload as anomaly proxy
    const payloadEntropy = computeEntropy(pkt.toString("binary"));
    const anomalyScore = payloadEntropy / 8 * 0.6;

    records.push({
      datasetId,
      timestamp: ts,
      srcIp: srcIp ?? null,
      dstIp: dstIp ?? null,
      srcPort: srcPort ?? null,
      dstPort: dstPort ?? null,
      protocol,
      frameLength,
      payloadEntropy,
      packetRate: null,
      byteRate: null,
      iatMean: null,
      iatStd: null,
      burstRate: null,
      modbusFunc: modbusFunc ?? null,
      modbusRegister: modbusRegister ?? null,
      anomalyScore,
      isAttack: false, // PCAP has no labels by default
      attackType: null,
    });
  }

  return { records, attackCount, normalCount: records.length, protocols, ips };
}

// ─── Batch DB Insert ──────────────────────────────────────────────────────────

const BATCH_SIZE = 500;

export async function insertRecordsBatch(
  records: Record<string, any>[],
  drizzleDb: any
): Promise<void> {
  const { ingestedRecords } = await import("../drizzle/schema");
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    await drizzleDb.insert(ingestedRecords).values(batch);
  }

  // Hook into Protocol-Specific Alerting
  const { checkProtocolThresholds } = await import("./alertService");
  await checkProtocolThresholds(records);
}
