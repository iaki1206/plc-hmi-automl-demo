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

export const assetsInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await db.getAllAssets();
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getAssetById(input.id);
      }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string(),
          type: z.enum([
            "PLC",
            "HMI",
            "SCADA",
            "RTU",
            "IED",
            "Switch",
            "Router",
            "Firewall",
            "Gateway",
          ]),
          manufacturer: z.string().optional(),
          model: z.string().optional(),
          firmwareVersion: z.string().optional(),
          ipAddress: z.string(),
          macAddress: z.string().optional(),
          port: z.number().optional(),
          protocol: z.string().optional(),
          location: z.string().optional(),
          status: z
            .enum(["Online", "Offline", "Maintenance", "Unknown"])
            .optional(),
          criticality: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return await db.createAsset({
          ...input,
          createdBy: ctx.user.id,
        });
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().optional(),
          type: z
            .enum([
              "PLC",
              "HMI",
              "SCADA",
              "RTU",
              "IED",
              "Switch",
              "Router",
              "Firewall",
              "Gateway",
            ])
            .optional(),
          manufacturer: z.string().optional(),
          model: z.string().optional(),
          firmwareVersion: z.string().optional(),
          ipAddress: z.string().optional(),
          macAddress: z.string().optional(),
          port: z.number().optional(),
          protocol: z.string().optional(),
          location: z.string().optional(),
          status: z
            .enum(["Online", "Offline", "Maintenance", "Unknown"])
            .optional(),
          criticality: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await db.updateAsset(id, data);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteAsset(input.id);
        return { success: true };
      }),

    vulnerabilities: protectedProcedure.query(async () => {
      return await db.getAssetVulnerabilities();
    }),
  });
