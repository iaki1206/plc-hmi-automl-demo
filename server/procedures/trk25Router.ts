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

export const trk25InlineRouter = router({
    getFeatures: protectedProcedure
      .input(z.object({ sessionId: z.string(), limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getTrk25FeaturesBySession(input.sessionId, input.limit);
      }),

    getAnomalies: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await db.getTrk25Anomalies(input.limit);
      }),

    getStats: protectedProcedure.query(async () => {
      return await db.getTrk25Stats();
    }),

    createFeature: protectedProcedure
      .input(
        z.object({
          sessionId: z.string(),
          timestamp: z.date(),
          srcIp: z.string(),
          dstIp: z.string(),
          srcPort: z.number().optional(),
          dstPort: z.number().optional(),
          protocol: z.string(),
          packetLength: z.number(),
          ttl: z.number().optional(),
          tcpFlags: z.string().optional(),
          windowSize: z.number().optional(),
          seqDelta: z.number().optional(),
          ackDelta: z.number().optional(),
          interArrivalTime: z.number().optional(),
          packetRate: z.number().optional(),
          byteRate: z.number().optional(),
          connectionDuration: z.number().optional(),
          payloadEntropy: z.number().optional(),
          functionCode: z.number().optional(),
          registerAddress: z.number().optional(),
          registerValue: z.number().optional(),
          requestResponseRatio: z.number().optional(),
          uniqueDestinations: z.number().optional(),
          uniqueSources: z.number().optional(),
          multicastRatio: z.number().optional(),
          broadcastRatio: z.number().optional(),
          anomalyScore: z.number().optional(),
          isAnomaly: z.boolean().optional(),
          anomalyType: z.string().optional(),
          confidence: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        return await db.createTrk25Feature(input);
      }),

    createFeaturesBatch: protectedProcedure
      .input(
        z.array(
          z.object({
            sessionId: z.string(),
            timestamp: z.date(),
            srcIp: z.string(),
            dstIp: z.string(),
            srcPort: z.number().optional(),
            dstPort: z.number().optional(),
            protocol: z.string(),
            packetLength: z.number(),
            ttl: z.number().optional(),
            tcpFlags: z.string().optional(),
            windowSize: z.number().optional(),
            anomalyScore: z.number().optional(),
            isAnomaly: z.boolean().optional(),
            anomalyType: z.string().optional(),
            confidence: z.number().optional(),
          })
        )
      )
      .mutation(async ({ input }) => {
        await db.createTrk25FeaturesBatch(input);
        return { success: true, count: input.length };
      }),

    // Returns live computed average values for all 25 TRK25 features from recent DB records
    // Falls back to SWaT normal-operation baselines when no live data exists
    getLiveFeatureValues: protectedProcedure.query(async () => {
      return await db.getTrk25LiveFeatureValues();
    }),
  });
