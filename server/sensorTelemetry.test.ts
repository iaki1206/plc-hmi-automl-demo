import { describe, expect, it } from "vitest";
import { sensorPacketBatchSchema } from "./sensorTelemetry";

const validBatch = {
  probeId: "plant-a-probe-1",
  packets: [
    {
      timestamp: "2026-12-04T20:00:00.000Z",
      sourceIp: "192.0.2.10",
      destinationIp: "192.0.2.20",
      sourcePort: 51234,
      destinationPort: 502,
      protocol: "tcp",
      packetSize: 64,
    },
  ],
};

describe("passive sensor packet validation", () => {
  it("accepts bounded packet metadata batches", () => {
    expect(sensorPacketBatchSchema.safeParse(validBatch).success).toBe(true);
  });

  it("rejects packet payloads and extra fields", () => {
    const batchWithPayload = {
      ...validBatch,
      packets: [{ ...validBatch.packets[0], payload: "must not be uploaded" }],
    };
    expect(sensorPacketBatchSchema.safeParse(batchWithPayload).success).toBe(false);
  });

  it("rejects invalid IP addresses and oversized batches", () => {
    const badAddress = {
      ...validBatch,
      packets: [{ ...validBatch.packets[0], sourceIp: "not-an-ip" }],
    };
    expect(sensorPacketBatchSchema.safeParse(badAddress).success).toBe(false);
    expect(
      sensorPacketBatchSchema.safeParse({
        ...validBatch,
        packets: Array.from({ length: 201 }, () => validBatch.packets[0]),
      }).success
    ).toBe(false);
  });
});
