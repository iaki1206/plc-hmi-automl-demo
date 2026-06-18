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

export const swatInlineRouter = router({
    // Get SWaT feature definitions and TRK25 mapping
    features: protectedProcedure.query(() => {
      return {
        features: swat.SWAT_FEATURES,
        trk25Mapping: swat.TRK25_SWAT_MAPPING,
        attackTypes: swat.SWAT_ATTACK_TYPES,
        stats: swat.SWAT_DATASET_STATS,
      };
    }),

    // Generate SWaT sample data
    generateSamples: protectedProcedure
      .input(
        z.object({
          count: z.number().min(100).max(5000).default(1000),
          attackRatio: z.number().min(0).max(1).default(0.12),
        })
      )
      .mutation(({ input }) => {
        const samples = swat.generateSWaTSamples(
          input.count,
          input.attackRatio
        );
        const trk25Features = swat.extractTRK25FromSWaT(samples);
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
          samples: samples.slice(0, 50), // Return first 50 for preview
          trk25Features: trk25Features.slice(0, 50),
          stats: {
            total: samples.length,
            normal: normalCount,
            attack: attackCount,
            attackRatio: ((attackCount / samples.length) * 100).toFixed(1),
            attackTypeDistribution,
            features: swat.SWAT_FEATURES.length,
            trk25Features: Object.keys(swat.TRK25_SWAT_MAPPING).length,
          },
        };
      }),

    // Get SWaT data formatted for SHAP analysis
    forSHAP: protectedProcedure
      .input(z.object({ count: z.number().default(500) }))
      .query(({ input }) => {
        const samples = swat.generateSWaTSamples(input.count, 0.12);
        const trk25 = swat.extractTRK25FromSWaT(samples);
        const featureNames = Object.keys(swat.TRK25_SWAT_MAPPING);
        const X = trk25.map(row => featureNames.map(f => row[f] ?? 0));
        const y = trk25.map(row => row.label as number);
        return { X_train: X, y_train: y, feature_names: featureNames };
      }),

    // Get SWaT data formatted for adversarial robustness testing
    forAdversarial: protectedProcedure
      .input(
        z.object({
          trainCount: z.number().default(400),
          testCount: z.number().default(100),
        })
      )
      .query(({ input }) => {
        const trainSamples = swat.generateSWaTSamples(input.trainCount, 0.12);
        const testSamples = swat.generateSWaTSamples(input.testCount, 0.47);
        const featureNames = Object.keys(swat.TRK25_SWAT_MAPPING);
        const trainTRK25 = swat.extractTRK25FromSWaT(trainSamples);
        const testTRK25 = swat.extractTRK25FromSWaT(testSamples);
        const X_train = trainTRK25.map(row =>
          featureNames.map(f => row[f] ?? 0)
        );
        const y_train = trainTRK25.map(row => row.label as number);
        const X_test = testTRK25.map(row => featureNames.map(f => row[f] ?? 0));
        const y_test = testTRK25.map(row => row.label as number);
        return {
          X_train,
          y_train,
          X_test,
          y_test,
          feature_names: featureNames,
        };
      }),

    // Upload and parse real SWaT CSV file from iTrust
    uploadCSV: protectedProcedure
      .input(
        z.object({
          csvContent: z.string().max(300_000_000), // up to ~300MB
          filename: z.string(),
        })
      )
      .mutation(({ input }) => {
        return swat.parseSWaTCSV(input.csvContent, input.filename);
      }),

    // Fetch and parse CSV file from a URL
    uploadCSVFromUrl: protectedProcedure
      .input(
        z.object({
          url: z.string().url(),
        })
      )
      .mutation(async ({ input }) => {
        try {
          const response = await fetch(input.url);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch URL: ${response.status} ${response.statusText}`
            );
          }

          const contentLength = response.headers.get("content-length");
          if (contentLength && parseInt(contentLength, 10) > 300_000_000) {
            throw new Error("File exceeds the 300MB limit");
          }

          const text = await response.text();
          if (text.length > 300_000_000) {
            throw new Error("Fetched content exceeds the 300MB limit");
          }

          const urlObj = new URL(input.url);
          let filename = urlObj.pathname.split("/").pop() || "url-upload.csv";
          if (!filename.includes(".")) {
            filename += ".csv";
          }

          return swat.parseSWaTCSV(text, filename);
        } catch (error: any) {
          throw new Error(
            `Error fetching or parsing CSV from URL: ${error.message}`
          );
        }
      }),

    // Get attack taxonomy with MITRE ATT&CK ICS mapping
    attackTaxonomy: protectedProcedure.query(() => {
      return swat.SWAT_ATTACK_TAXONOMY;
    }),
  });
