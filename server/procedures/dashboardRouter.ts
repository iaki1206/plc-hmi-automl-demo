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
