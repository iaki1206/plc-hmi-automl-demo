import { describe, expect, it } from "vitest";
import { parsePCAP, parsePCAPNG } from "./ingestion";

function createEthernetIpv4TcpFrame(params: {
  srcIp: [number, number, number, number];
  dstIp: [number, number, number, number];
  srcPort: number;
  dstPort: number;
}): Buffer {
  const { srcIp, dstIp, srcPort, dstPort } = params;

  const eth = Buffer.alloc(14);
  eth.writeUInt8(0x00, 0);
  eth.writeUInt8(0x11, 1);
  eth.writeUInt8(0x22, 2);
  eth.writeUInt8(0x33, 3);
  eth.writeUInt8(0x44, 4);
  eth.writeUInt8(0x55, 5);
  eth.writeUInt8(0x66, 6);
  eth.writeUInt8(0x77, 7);
  eth.writeUInt8(0x88, 8);
  eth.writeUInt8(0x99, 9);
  eth.writeUInt8(0xaa, 10);
  eth.writeUInt8(0xbb, 11);
  eth.writeUInt16BE(0x0800, 12);

  const ip = Buffer.alloc(20);
  ip.writeUInt8(0x45, 0);
  ip.writeUInt8(0x00, 1);
  ip.writeUInt16BE(40, 2);
  ip.writeUInt16BE(0, 4);
  ip.writeUInt16BE(0, 6);
  ip.writeUInt8(64, 8);
  ip.writeUInt8(6, 9);
  ip.writeUInt16BE(0, 10);
  ip.writeUInt8(srcIp[0], 12);
  ip.writeUInt8(srcIp[1], 13);
  ip.writeUInt8(srcIp[2], 14);
  ip.writeUInt8(srcIp[3], 15);
  ip.writeUInt8(dstIp[0], 16);
  ip.writeUInt8(dstIp[1], 17);
  ip.writeUInt8(dstIp[2], 18);
  ip.writeUInt8(dstIp[3], 19);

  const tcp = Buffer.alloc(20);
  tcp.writeUInt16BE(srcPort, 0);
  tcp.writeUInt16BE(dstPort, 2);
  tcp.writeUInt32BE(0, 4);
  tcp.writeUInt32BE(0, 8);
  tcp.writeUInt8(0x50, 12);
  tcp.writeUInt8(0x02, 13);
  tcp.writeUInt16BE(1024, 14);
  tcp.writeUInt16BE(0, 16);
  tcp.writeUInt16BE(0, 18);

  return Buffer.concat([eth, ip, tcp]);
}

function createPcapWithSinglePacket(pkt: Buffer): Buffer {
  const globalHeader = Buffer.alloc(24);
  globalHeader.writeUInt32LE(0xa1b2c3d4, 0);
  globalHeader.writeUInt16LE(2, 4);
  globalHeader.writeUInt16LE(4, 6);
  globalHeader.writeInt32LE(0, 8);
  globalHeader.writeUInt32LE(0, 12);
  globalHeader.writeUInt32LE(65535, 16);
  globalHeader.writeUInt32LE(1, 20);

  const recHeader = Buffer.alloc(16);
  recHeader.writeUInt32LE(1, 0);
  recHeader.writeUInt32LE(0, 4);
  recHeader.writeUInt32LE(pkt.length, 8);
  recHeader.writeUInt32LE(pkt.length, 12);

  return Buffer.concat([globalHeader, recHeader, pkt]);
}

function createPcapngWithSinglePacket(pkt: Buffer): Buffer {
  const shb = Buffer.alloc(28);
  shb.writeUInt32LE(0x0a0d0d0a, 0);
  shb.writeUInt32LE(28, 4);
  shb.writeUInt32LE(0x1a2b3c4d, 8);
  shb.writeUInt16LE(1, 12);
  shb.writeUInt16LE(0, 14);
  shb.writeBigInt64LE(BigInt(-1), 16);
  shb.writeUInt32LE(28, 24);

  const idb = Buffer.alloc(20);
  idb.writeUInt32LE(0x00000001, 0);
  idb.writeUInt32LE(20, 4);
  idb.writeUInt16LE(1, 8);
  idb.writeUInt16LE(0, 10);
  idb.writeUInt32LE(65535, 12);
  idb.writeUInt32LE(20, 16);

  const padLen = (4 - (pkt.length % 4)) % 4;
  const totalLen = 32 + pkt.length + padLen;
  const epb = Buffer.alloc(totalLen);
  epb.writeUInt32LE(0x00000006, 0);
  epb.writeUInt32LE(totalLen, 4);
  epb.writeUInt32LE(0, 8);
  epb.writeUInt32LE(0, 12);
  epb.writeUInt32LE(1_000_000, 16);
  epb.writeUInt32LE(pkt.length, 20);
  epb.writeUInt32LE(pkt.length, 24);
  pkt.copy(epb, 28);
  epb.writeUInt32LE(totalLen, totalLen - 4);

  return Buffer.concat([shb, idb, epb]);
}

describe("server/ingestion parsers", () => {
  it("parses a minimal PCAP Ethernet/IPv4/TCP packet", async () => {
    const pkt = createEthernetIpv4TcpFrame({
      srcIp: [192, 168, 1, 10],
      dstIp: [192, 168, 1, 50],
      srcPort: 12345,
      dstPort: 502,
    });
    const buf = createPcapWithSinglePacket(pkt);

    const result = await parsePCAP(buf, 1);

    expect(result.records.length).toBe(1);
    expect(result.records[0]?.protocol).toBe("Modbus TCP");
    expect(result.records[0]?.srcIp).toBe("192.168.1.10");
    expect(result.records[0]?.dstIp).toBe("192.168.1.50");
    expect(result.protocols.has("Modbus TCP")).toBe(true);
  });

  it("parses a minimal PCAPNG Enhanced Packet Block Ethernet/IPv4/TCP packet", async () => {
    const pkt = createEthernetIpv4TcpFrame({
      srcIp: [192, 168, 1, 10],
      dstIp: [192, 168, 1, 50],
      srcPort: 12345,
      dstPort: 502,
    });
    const buf = createPcapngWithSinglePacket(pkt);

    const result = await parsePCAPNG(buf, 1);

    expect(result.records.length).toBe(1);
    expect(result.records[0]?.protocol).toBe("Modbus TCP");
    expect(result.records[0]?.srcIp).toBe("192.168.1.10");
    expect(result.records[0]?.dstIp).toBe("192.168.1.50");
    expect(result.protocols.has("Modbus TCP")).toBe(true);
  });
});
