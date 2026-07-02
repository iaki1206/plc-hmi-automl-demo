import fs from "fs";
import path from "path";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "../_core/cookies";

import {
  adminProcedure,
  publicProcedure,
  protectedProcedure,
  router,
} from "../_core/trpc";
import { z } from "zod";
import * as db from "../db";
import * as correlation from "../correlationAnalysis";
import * as evaluation from "../evaluationMetrics";
import * as shap from "../adaptive/shapService";
import * as dataset from "../datasetService";
import * as adversarial from "../adversarialService";
import * as reportGen from "../reportGenerator";
import * as validation from "../automatedValidation";
import * as swat from "../swatService";
import * as hai from "../haiService";
import * as lime from "../limeService";
import * as research from "../researchService";
import pdfReportService from "../pdfReportService";
import { generateDissertationAnnexPDF } from "../dissertationPdfService";
import haiDetectionRunner from "../haiDetectionRunner";
import { logger } from "../logger";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { broadcastActiveThreats } from "../wsProgress";
import { sendVerificationCode } from "../_core/emailService";
import * as compliance from "../complianceEngine";
import * as audit from "../auditTrail";
import { sdk } from "../_core/sdk";
import { logEmailToCsv } from "../csvLogger";







import { startDemoMode, stopDemoMode, isDemoActive } from "../demoMode";





import { otpStore, SERVER_START_TIME, emitActiveThreatsUpdate } from './shared';

export const dashboardInlineRouter = router({
    stats: protectedProcedure.query(async () => {
      const stats = await db.getDashboardStats();
      return {
        ...stats,
        serverStartTime: SERVER_START_TIME,
      };
    }),

    // Real-time traffic metrics
    trafficMetrics: protectedProcedure.query(async () => {
      return await db.getDashboardTrafficMetrics();
    }),

    // Anomaly trend for last 24h
    anomalyTrend: protectedProcedure.query(async () => {
      return await db.getDashboardAnomalyTrend();
    }),

    // Protocol distribution
    protocolDistribution: protectedProcedure.query(async () => {
      return await db.getDashboardProtocolDistribution();
    }),

    // TRK25 live metrics
    trk25LiveMetrics: protectedProcedure.query(async () => {
      return await db.getDashboardTrk25LiveMetrics();
    }),

    // Live HAI Dataset Simulator for Dashboard (streams from DB)
    liveHaiSimulation: protectedProcedure.query(async () => {
      const { streamHAISampleFromDB } = await import("../haiService");
      return await streamHAISampleFromDB();
    }),

    // Live SWaT Dataset Simulator for Dashboard (streams from File)
    liveSwatSimulation: protectedProcedure.query(async () => {
      const { streamSWaTSampleFromFile } = await import("../swatService");
      return await streamSWaTSampleFromFile();
    }),

    deepProtocolMetrics: protectedProcedure
      .input(z.object({ hours: z.number().default(24) }).optional())
      .query(async ({ input }) => {
        return await db.getDeepProtocolMetrics(input?.hours ?? 24);
      }),

    // VoltRuptor recent alerts
    voltRuptorAlerts: protectedProcedure.query(async () => {
      return await db.getDashboardVoltRuptorAlerts();
    }),

    // Baseline comparison data
    baselineComparison: protectedProcedure
      .input(
        z.object({
          metricType: z.enum([
            "Anomaly Score",
            "Throughput",
            "Packet Rate",
            "Latency",
            "Protocol Distribution",
          ]),
          hours: z.number().default(24),
        })
      )
      .query(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) return [];

        const now = Date.now();
        const data: Array<{
          time: string;
          baselineValue: number;
          currentValue: number;
        }> = [];

        // Get baseline average for this metric
        const baselineResult = await db.getLatestBaselineForComparison(
          input.metricType
        );
        const baselineAvg = baselineResult?.avgValue ?? 0;

        const rangeStart = new Date(now - input.hours * 60 * 60_000);
        rangeStart.setMinutes(0, 0, 0);
        const rangeEnd = new Date(now + 60 * 60_000);

        let rows: any[] = [];
        try {
          if (input.metricType === "Anomaly Score") {
            const [result] = (await drizzleDb.execute(
              sql`SELECT FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, AVG(anomalyScore) as val FROM traffic_logs WHERE timestamp >= ${rangeStart} AND timestamp < ${rangeEnd} GROUP BY hourKey`
            )) as any;
            rows = Array.isArray(result) ? result : [result];
          } else if (input.metricType === "Throughput") {
            const [result] = (await drizzleDb.execute(
              sql`SELECT FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, SUM(packetSize) as val FROM traffic_logs WHERE timestamp >= ${rangeStart} AND timestamp < ${rangeEnd} GROUP BY hourKey`
            )) as any;
            rows = Array.isArray(result) ? result : [result];
          } else if (input.metricType === "Packet Rate") {
            const [result] = (await drizzleDb.execute(
              sql`SELECT FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, COUNT(*) as val FROM traffic_logs WHERE timestamp >= ${rangeStart} AND timestamp < ${rangeEnd} GROUP BY hourKey`
            )) as any;
            rows = Array.isArray(result) ? result : [result];
          } else if (input.metricType === "Latency") {
            const [result] = (await drizzleDb.execute(
              sql`SELECT FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, AVG(interArrivalTime) as val FROM trk25_features WHERE timestamp >= ${rangeStart} AND timestamp < ${rangeEnd} GROUP BY hourKey`
            )) as any;
            rows = Array.isArray(result) ? result : [result];
          } else {
            const [result] = (await drizzleDb.execute(
              sql`SELECT FLOOR(UNIX_TIMESTAMP(timestamp) / 3600) as hourKey, COUNT(DISTINCT protocol) as val FROM traffic_logs WHERE timestamp >= ${rangeStart} AND timestamp < ${rangeEnd} GROUP BY hourKey`
            )) as any;
            rows = Array.isArray(result) ? result : [result];
          }
        } catch (err: any) {
          logger.error(`Error in baselineComparison query: ${err?.message}`);
        }

        // Put DB results in a map
        const metricMap = new Map<number, number>();
        for (const r of rows) {
          if (r && r.hourKey !== undefined) {
            metricMap.set(Number(r.hourKey), Number(r.val ?? 0));
          }
        }

        // Query real hourly traffic data
        for (let i = input.hours; i >= 0; i--) {
          const hourStart = new Date(now - i * 60 * 60_000);
          hourStart.setMinutes(0, 0, 0);

          const hourKey = Math.floor(hourStart.getTime() / 3600_000);
          const rawValue = metricMap.get(hourKey) ?? 0;

          let currentValue = 0;
          if (input.metricType === "Anomaly Score") {
            currentValue = rawValue * 100;
          } else if (input.metricType === "Throughput") {
            currentValue = (rawValue * 8) / (3600 * 1_000_000); // Mbps
          } else if (input.metricType === "Packet Rate") {
            currentValue = rawValue / 3600; // packets/sec
          } else if (input.metricType === "Latency") {
            currentValue = rawValue * 1000; // ms
          } else {
            currentValue = rawValue;
          }

          data.push({
            time: hourStart.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            baselineValue: Math.round(baselineAvg * 100) / 100,
            currentValue: Math.round(currentValue * 100) / 100,
          });
        }
        return data;
      }),

    // Get latest baseline metadata (when it was last calculated)
    latestBaselineInfo: protectedProcedure
      .input(z.string())
      .query(async ({ input: metricName }) => {
        const result = await db.getLatestBaselineForComparison(metricName);
        // Return a safe default object instead of null to avoid tRPC JSON parse errors
        return (
          result ?? {
            id: 0,
            metricName,
            protocol: null,
            avgValue: 0,
            minValue: 0,
            maxValue: 0,
            stdDev: 0,
            sampleCount: 0,
            calculatedAt: new Date(0).toISOString(),
            periodDays: 7,
          }
        );
      }),

    /**
     * Returns the full 7×7 baseline matrix (7 metrics × 7 protocols incl. Global)
     * from the baseline_metrics table. Each cell contains the latest stored baseline
     * (avgValue, minValue, maxValue, stdDev, sampleCount, calculatedAt).
     * No hardcoded / simulated values.
     */
    baselineMatrix: protectedProcedure.query(async () => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return [];

      const METRICS = [
        "Payload Entropy",
        "Inter-Arrival Time",
        "Packet Rate",
        "Byte Rate",
        "TCP Window Size",
        "Packet Length",
        "Anomaly Score",
      ] as const;

      const PROTOCOLS = [
        "Global",
        "Modbus",
        "DNP3",
        "PROFINET",
        "UDP",
        "ICMP",
        "ARP",
      ] as const;

      try {
        // Fetch the single most-recent row for every (metricName, protocol) combination
        const [rows] = (await drizzleDb.execute(
          sql`
            SELECT bm.*
            FROM baseline_metrics bm
            INNER JOIN (
              SELECT metricName, COALESCE(protocol, 'Global') AS protocol, MAX(calculatedAt) AS latestAt
              FROM baseline_metrics
              GROUP BY metricName, COALESCE(protocol, 'Global')
            ) latest
            ON bm.metricName = latest.metricName
              AND COALESCE(bm.protocol, 'Global') = latest.protocol
              AND bm.calculatedAt = latest.latestAt
          `
        )) as any;

        const dbRows: any[] = Array.isArray(rows) ? rows : (rows ? [rows] : []);

        // Index by "metric::protocol" for O(1) lookup
        const lookup = new Map<string, any>();
        for (const r of dbRows) {
          const proto = r.protocol ?? "Global";
          lookup.set(`${r.metricName}::${proto}`, r);
        }

        // Build the matrix
        type MatrixCell = {
          metric: string;
          protocol: string;
          avgValue: number;
          minValue: number;
          maxValue: number;
          stdDev: number;
          sampleCount: number;
          calculatedAt: string | null;
          hasData: boolean;
          /** e.g. "source:trk25_features | period:7d" or "source:ingested_records (training)" */
          dataSource: string | null;
        };

        const matrix: MatrixCell[] = [];
        for (const metric of METRICS) {
          for (const protocol of PROTOCOLS) {
            const row = lookup.get(`${metric}::${protocol}`);
            matrix.push({
              metric,
              protocol,
              avgValue: row ? Number(row.avgValue ?? 0) : 0,
              minValue: row ? Number(row.minValue ?? 0) : 0,
              maxValue: row ? Number(row.maxValue ?? 0) : 0,
              stdDev: row ? Number(row.stdDev ?? 0) : 0,
              sampleCount: row ? Number(row.sampleCount ?? 0) : 0,
              calculatedAt: row?.calculatedAt
                ? new Date(row.calculatedAt).toISOString()
                : null,
              hasData: !!row,
              dataSource: row?.notes ?? null,
            });
          }
        }

        return matrix;
      } catch (err: any) {
        logger.error(`[baselineMatrix] Query error: ${err?.message}`);
        return [];
      }
    }),

    /**
     * Fetch real "current" (last-hour) value for one metric+protocol cell,
     * for use in the Baseline Detail panel.
     */
    baselineCellDetail: protectedProcedure
      .input(
        z.object({
          metric: z.string(),
          protocol: z.string(),
        })
      )
      .query(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb)
          return { currentValue: 0, baselineAvg: 0, deviation: 0, sampleCount: 0 };

        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const protocolClause =
          input.protocol !== "Global"
            ? sql`AND protocol = ${input.protocol}`
            : sql``;

        // Column mapping for trk25_features
        const TRK25_COL: Record<string, string> = {
          "Payload Entropy": "payloadEntropy",
          "Inter-Arrival Time": "interArrivalTime",
          "Packet Rate": "packetRate",
          "Byte Rate": "byteRate",
          "TCP Window Size": "windowSize",
          "Packet Length": "packetLength",
        };

        let currentValue = 0;
        let sampleCount = 0;

        try {
          if (input.metric === "Anomaly Score") {
            const [rows] = (await drizzleDb.execute(
              sql`SELECT AVG(anomalyScore) AS val, COUNT(*) AS cnt
                  FROM traffic_logs
                  WHERE timestamp >= ${oneHourAgo} AND anomalyScore IS NOT NULL
                  ${protocolClause}`
            )) as any;
            const r = Array.isArray(rows) ? rows[0] : rows;
            currentValue = Number(r?.val ?? 0);
            sampleCount = Number(r?.cnt ?? 0);
          } else {
            const col = TRK25_COL[input.metric];
            if (col) {
              const [rows] = (await drizzleDb.execute(
                sql`SELECT AVG(${sql.raw(col)}) AS val, COUNT(*) AS cnt
                    FROM trk25_features
                    WHERE timestamp >= ${oneHourAgo} AND ${sql.raw(col)} IS NOT NULL
                    ${protocolClause}`
              )) as any;
              const r = Array.isArray(rows) ? rows[0] : rows;
              currentValue = Number(r?.val ?? 0);
              sampleCount = Number(r?.cnt ?? 0);
            }
          }
        } catch (err: any) {
          logger.error(`[baselineCellDetail] Query error: ${err?.message}`);
        }

        // Get the stored baseline avg for this cell
        const baselineRow = await db.getLatestBaselineForComparison(input.metric);
        const baselineAvg = baselineRow?.avgValue ?? 0;
        const deviation =
          baselineAvg > 0
            ? ((currentValue - baselineAvg) / baselineAvg) * 100
            : 0;

        return {
          currentValue: Math.round(currentValue * 10000) / 10000,
          baselineAvg: Math.round(baselineAvg * 10000) / 10000,
          deviation: Math.round(deviation * 100) / 100,
          sampleCount,
          stdDev: baselineRow?.stdDev ?? 0,
          minValue: baselineRow?.minValue ?? 0,
          maxValue: baselineRow?.maxValue ?? 0,
          calculatedAt: baselineRow?.calculatedAt
            ? new Date(baselineRow.calculatedAt).toISOString()
            : null,
          /** e.g. "source:trk25_features | period:7d" or "source:ingested_records (training)" */
          dataSource: (baselineRow as any)?.notes ?? null,
        };
      }),

    runDiscovery: protectedProcedure.mutation(async () => {
      return await db.runAutomatedAssetDiscovery();
    }),

    offlineAssetContext: protectedProcedure.query(async () => {
      return await db.getOfflineAssetContext();
    }),

    otIcsCorrelation: protectedProcedure.query(async () => {
      return await db.getOtIcsCorrelationData();
    }),

    seedDemoData: protectedProcedure.mutation(async ({ ctx }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) return { success: false };

      // 1. Seed some assets (PLC, HMI, Sensor)
      await db.createAsset({
        name: "Main SWaT PLC",
        type: "PLC",
        manufacturer: "Siemens",
        model: "S7-1500",
        ipAddress: "192.168.1.10",
        status: "Online",
        criticality: "Critical",
        createdBy: ctx.user.id,
      });
      await db.createAsset({
        name: "Boiler HMI",
        type: "HMI",
        ipAddress: "192.168.1.15",
        status: "Online",
        criticality: "High",
        createdBy: ctx.user.id,
      });

      // 2. Generate HAI Traffic
      const { generateHAISamples } = await import("../haiService");
      const samples = generateHAISamples(50, 0.05); // 50 samples, 5% anomaly
      for (const s of samples) {
        await db.createTrafficLog({
          timestamp: new Date(Date.now() - Math.random() * 3600000), // last hour
          sourceIp: String(s.features.NET_SRC_IP || "10.0.0.1"),
          destinationIp: String(s.features.NET_DST_IP || "192.168.1.10"),
          protocol: "Modbus TCP",
          packetSize: Math.floor((s.features.NET_OPC_RATE || 0) * 1024),
          isAnomaly: s.label === 1,
          anomalyScore: s.label === 1 ? 0.85 : 0.02,
        });
      }
      return { success: true };
    }),
  });
