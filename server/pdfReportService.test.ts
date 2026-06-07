import { describe, expect, it, vi } from "vitest";

describe("pdfReportService.generateForensicReportPDF", () => {
  it("generates a valid PDF buffer for an existing incident", async () => {
    vi.resetModules();
    vi.doMock("./db", () => {
      return {
        getIncidentById: vi.fn(async (id: number) => ({
          id,
          title: "Test Incident",
          type: "Anomaly",
          severity: "High",
          status: "open",
          detectedAt: new Date("2026-01-01T10:00:00.000Z"),
          resolvedAt: null,
          sourceIp: "192.168.1.10",
          targetIp: "10.0.0.5",
          affectedProtocol: "Modbus TCP",
          description: "Synthetic test incident for PDF generation.",
          pcapHash: "abc123",
        })),
        getIncidentLogs: vi.fn(async () => [
          {
            timestamp: new Date("2026-01-01T10:01:00.000Z"),
            logType: "info",
            message: "Detected anomaly",
          },
          {
            timestamp: new Date("2026-01-01T10:02:00.000Z"),
            logType: "warning",
            message: "Suspicious traffic pattern",
          },
        ]),
      };
    });

    const { generateForensicReportPDF } = await import("./pdfReportService");
    const out = await generateForensicReportPDF({
      incidentId: 42,
      confusionMatrixPngDataUrl: null,
    });

    expect(out.fileName).toMatch(/forensic-report-INC0042\.pdf$/);
    expect(out.bytes).toBeInstanceOf(Uint8Array);
    expect(out.bytes.length).toBeGreaterThan(500);

    const header = String.fromCharCode(
      out.bytes[0]!,
      out.bytes[1]!,
      out.bytes[2]!,
      out.bytes[3]!
    );
    expect(header).toBe("%PDF");
  });

  it("throws when incident is missing", async () => {
    vi.resetModules();
    vi.doMock("./db", () => {
      return {
        getIncidentById: vi.fn(async () => null),
        getIncidentLogs: vi.fn(async () => []),
      };
    });

    const { generateForensicReportPDF } = await import("./pdfReportService");
    await expect(
      generateForensicReportPDF({
        incidentId: 999,
        confusionMatrixPngDataUrl: null,
      })
    ).rejects.toThrow("Incident not found");
  });
});
