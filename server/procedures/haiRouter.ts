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

export const haiInlineRouter = router({
    // Get HAI feature definitions and TRK25 mapping
    features: protectedProcedure.query(() => {
      return {
        features: hai.HAI_FEATURES,
        trk25Mapping: hai.TRK25_HAI_MAPPING,
        attackTypes: hai.HAI_ATTACK_TYPES,
        stats: hai.HAI_DATASET_STATS,
      };
    }),

    // Generate HAI sample data
    generateSamples: protectedProcedure
      .input(
        z.object({
          count: z.number().min(100).max(5000).default(1000),
          attackRatio: z.number().min(0).max(1).default(0.1),
        })
      )
      .mutation(({ input }) => {
        const samples = hai.generateHAISamples(input.count, input.attackRatio);
        const trk25Features = hai.extractTRK25FromHAI(samples);
        const normalCount = samples.filter(s => s.label === 0).length;
        const attackCount = samples.filter(s => s.label === 1).length;
        const attackTypeDistribution: Record<string, number> = {};
        samples
          .filter(s => s.label === 1)
          .forEach(s => {
            if (s.attackType)
              attackTypeDistribution[s.attackType] =
                (attackTypeDistribution[s.attackType] || 0) + 1;
          });
        return {
          samples: samples.slice(0, 50),
          trk25Features: trk25Features.slice(0, 50),
          stats: {
            total: samples.length,
            normal: normalCount,
            attack: attackCount,
            attackRatio: ((attackCount / samples.length) * 100).toFixed(1),
            attackTypeDistribution,
            features: hai.HAI_FEATURES.length,
            trk25Features: Object.keys(hai.TRK25_HAI_MAPPING).length,
          },
        };
      }),

    // Get HAI data formatted for SHAP analysis
    forSHAP: protectedProcedure
      .input(z.object({ count: z.number().default(500) }))
      .query(({ input }) => {
        const samples = hai.generateHAISamples(input.count, 0.1);
        const trk25 = hai.extractTRK25FromHAI(samples);
        const featureNames = Object.keys(hai.TRK25_HAI_MAPPING);
        const X = trk25.map(row => featureNames.map(f => row[f] ?? 0));
        const y = trk25.map(row => row.label as number);
        return { X_train: X, y_train: y, feature_names: featureNames };
      }),

    // Ã¢â€â‚¬Ã¢â€â‚¬ Seed the database with simulated HAI sensor readings Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    // Fixes: "No test sensor readings found in database"
    // Used when the real icsdataset/hai CSVs cannot be downloaded (LFS budget exceeded).
    seedDatabase: protectedProcedure
      .input(
        z.object({
          count: z.number().min(500).max(50000).default(5000),
          attackRatio: z.number().min(0).max(1).default(0.1),
        })
      )
      .mutation(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) throw new Error("Database unavailable");

        // 1. Clear old seeded data
        await drizzleDb.execute("DELETE FROM hai_sensor_readings");
        await drizzleDb.execute("DELETE FROM hai_attack_events");
        await drizzleDb.execute(
          'DELETE FROM hai_datasets WHERE version = "sim"'
        );

        // 2. Create a train dataset record
        const trainCount = Math.round(input.count * 0.8);
        const trainNormal = Math.round(trainCount * (1 - input.attackRatio));
        const trainAttack = Math.round(trainCount * input.attackRatio);
        const trainRes = (await drizzleDb.execute(
          `INSERT INTO hai_datasets (filename, fileType, version, totalRows, normalRows, attackRows, attackCount, startTime, endTime, sensorCount, processes)
           VALUES ('sim-train.csv', 'train', 'sim', ${trainCount}, ${trainNormal}, ${trainAttack}, 3, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 1 DAY, 9, 'P1,P2,P3,P4')`
        )) as any;
        const trainId: number = (trainRes[0] as any).insertId;

        // 3. Create a test dataset record
        const testCount = Math.round(input.count * 0.2);
        const testNormal = Math.round(testCount * (1 - input.attackRatio));
        const testAttack = Math.round(testCount * input.attackRatio);
        const testRes = (await drizzleDb.execute(
          `INSERT INTO hai_datasets (filename, fileType, version, totalRows, normalRows, attackRows, attackCount, startTime, endTime, sensorCount, processes)
           VALUES ('sim-test.csv', 'test', 'sim', ${testCount}, ${testNormal}, ${testAttack}, 3, NOW() - INTERVAL 1 DAY, NOW(), 9, 'P1,P2,P3,P4')`
        )) as any;
        const testId: number = (testRes[0] as any).insertId;

        // 4. Generate simulator samples
        // Define contiguous attack windows inside test dataset
        const testWindows = [
          {
            start: Math.round(testCount * 0.15),
            end: Math.round(testCount * 0.35),
            target: "P1_B2004",
            attackName: "Boiler Pressure Sensor Spoofing",
          },
          {
            start: Math.round(testCount * 0.45),
            end: Math.round(testCount * 0.6),
            target: "P2_B2003",
            attackName: "Turbine Speed Overspeed Attack",
          },
          {
            start: Math.round(testCount * 0.7),
            end: Math.round(testCount * 0.85),
            target: "P3_B2001",
            attackName: "HRSG Level Replay Attack",
          },
        ];

        // Define contiguous attack windows inside train dataset
        const trainWindows = [
          {
            start: Math.round(trainCount * 0.15),
            end: Math.round(trainCount * 0.35),
            target: "P1_B2004",
            attackName: "Boiler Pressure Sensor Spoofing",
          },
          {
            start: Math.round(trainCount * 0.45),
            end: Math.round(trainCount * 0.6),
            target: "P2_B2003",
            attackName: "Turbine Speed Overspeed Attack",
          },
          {
            start: Math.round(trainCount * 0.7),
            end: Math.round(trainCount * 0.85),
            target: "P3_B2001",
            attackName: "HRSG Level Replay Attack",
          },
        ];

        const trainSamples = hai.generateHAISamples(
          trainCount,
          input.attackRatio,
          true,
          trainWindows
        );
        const testSamples = hai.generateHAISamples(
          testCount,
          input.attackRatio,
          true,
          testWindows
        );

        // 5. Helper: map HAI sample Ã¢â€ â€™ sensor reading row
        const toRow = (
          s: any,
          datasetId: number,
          baseMs: number,
          idx: number
        ) => {
          const f = s.features as Record<string, number>;
          const ts = new Date(baseMs + idx * 1000); // 1-second intervals
          return [
            datasetId,
            ts,
            f["P1_B2004"] ?? null, // p1Pressure
            f["P1_B3004"] ?? null, // p1Temperature
            f["P1_B2016"] ?? null, // p1FlowRate
            f["P2_B2003"] ?? null, // p2Rpm
            f["P2_B3001"] ?? null, // p2Vibration
            f["P3_B2001"] ?? null, // p3Level
            f["P3_B2002"] ?? null, // p3Flow
            f["NET_MODBUS_RATE"] ?? null, // p4HilLoad
            f["NET_OPC_RATE"] ?? null, // p4StLoad
            s.label === 1 ? 1 : 0,
            (s.attackType ?? "").includes("Boiler") ||
            (s.attackType ?? "").includes("Pressure")
              ? 1
              : 0,
            (s.attackType ?? "").includes("Turbine") ||
            (s.attackType ?? "").includes("Speed")
              ? 1
              : 0,
            (s.attackType ?? "").includes("HRSG") ||
            (s.attackType ?? "").includes("Level")
              ? 1
              : 0,
          ];
        };

        // 6. Bulk insert in batches of 500
        const insertBatch = async (rows: any[][], batchSize = 500) => {
          for (let i = 0; i < rows.length; i += batchSize) {
            const batch = rows.slice(i, i + batchSize);
            // Build VALUES clause inline â€” values are numbers/booleans/dates, safe to inline
            const valuesClauses = batch
              .map(row => {
                const escaped = row.map((v: any) => {
                  if (v === null || v === undefined) return "NULL";
                  if (v instanceof Date)
                    return `'${v.toISOString().slice(0, 19).replace("T", " ")}'`;
                  if (typeof v === "boolean" || typeof v === "number")
                    return String(Number(v));
                  return `'${String(v).replace(/'/g, "''")}'`;
                });
                return `(${escaped.join(",")})`;
              })
              .join(",");
            await drizzleDb.execute(
              `INSERT INTO hai_sensor_readings (datasetId,timestamp,p1Pressure,p1Temperature,p1FlowRate,p2Rpm,p2Vibration,p3Level,p3Flow,p4HilLoad,p4StLoad,isAttack,attackP1,attackP2,attackP3) VALUES ${valuesClauses}`
            );
          }
        };

        const trainBaseMs = Date.now() - 2 * 24 * 3600 * 1000;
        const testBaseMs = Date.now() - 1 * 24 * 3600 * 1000;
        const trainRows = trainSamples.map((s, i) =>
          toRow(s, trainId, trainBaseMs, i)
        );
        const testRows = testSamples.map((s, i) =>
          toRow(s, testId, testBaseMs, i)
        );

        await insertBatch(trainRows);
        await insertBatch(testRows);

        const totalInserted = trainRows.length + testRows.length;
        const attackInserted = [...trainSamples, ...testSamples].filter(
          s => s.label === 1
        ).length;

        const mkTs = (baseMs: number, offsetSeconds: number) =>
          new Date(baseMs + offsetSeconds * 1000);
        const attackEvents = [
          {
            attackIndex: 1,
            startTime: mkTs(testBaseMs, Math.round(testCount * 0.15)),
            endTime: mkTs(testBaseMs, Math.round(testCount * 0.35)),
            durationSeconds:
              Math.round(testCount * 0.35) - Math.round(testCount * 0.15),
            affectedProcess: "P1",
            attackP1: 1,
            attackP2: 0,
            attackP3: 0,
            severity: "High",
          },
          {
            attackIndex: 2,
            startTime: mkTs(testBaseMs, Math.round(testCount * 0.45)),
            endTime: mkTs(testBaseMs, Math.round(testCount * 0.6)),
            durationSeconds:
              Math.round(testCount * 0.6) - Math.round(testCount * 0.45),
            affectedProcess: "P2",
            attackP1: 0,
            attackP2: 1,
            attackP3: 0,
            severity: "Medium",
          },
          {
            attackIndex: 3,
            startTime: mkTs(testBaseMs, Math.round(testCount * 0.7)),
            endTime: mkTs(testBaseMs, Math.round(testCount * 0.85)),
            durationSeconds:
              Math.round(testCount * 0.85) - Math.round(testCount * 0.7),
            affectedProcess: "P3",
            attackP1: 0,
            attackP2: 0,
            attackP3: 1,
            severity: "Critical",
          },
        ];

        for (const ev of attackEvents) {
          await drizzleDb.execute(
            `INSERT INTO hai_attack_events (datasetId, attackIndex, startTime, endTime, durationSeconds, affectedProcess, attackP1, attackP2, attackP3, severity)
             VALUES (${testId}, ${ev.attackIndex}, '${ev.startTime.toISOString().slice(0, 19).replace("T", " ")}', '${ev.endTime.toISOString().slice(0, 19).replace("T", " ")}', ${ev.durationSeconds}, '${ev.affectedProcess}', ${ev.attackP1}, ${ev.attackP2}, ${ev.attackP3}, '${ev.severity}')`
          );
        }

        return {
          success: true,
          trainId,
          testId,
          totalInserted,
          attackInserted,
          normalInserted: totalInserted - attackInserted,
          message: `Seeded ${totalInserted.toLocaleString()} HAI sensor readings (${attackInserted} attack, ${totalInserted - attackInserted} normal) into database, plus ${attackEvents.length} attack events. Detection is now ready.`,
        };
      }),

    runDetection: protectedProcedure
      .input(z.object({ experimentRunId: z.number() }))
      .mutation(async ({ input }) => {
        return await haiDetectionRunner.runHAIDetection({
          experimentRunId: input.experimentRunId,
        });
      }),
  });
