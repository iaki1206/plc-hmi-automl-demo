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

export const hermesEdgeInlineRouter = router({
    // All known topology nodes (agents + OT-Safe discovery scan devices)
    topologyNodes: protectedProcedure.query(async () => {
      return await db.getOtTopologyNodes();
    }),

    // Check if hermes Telegram notifier is configured
    notifierStatus: protectedProcedure.query(async () => {
      const hasToken = !!process.env.HERMES_TELEGRAM_BOT_TOKEN;
      const hasChatId = !!process.env.HERMES_TELEGRAM_CHAT_ID;
      return {
        configured: hasToken && hasChatId,
        hasBotToken: hasToken,
        hasChatId: hasChatId,
        otScanScheduled: true,
        pushIntervalMin: 5,
        otScanIntervalHours: 6,
      };
    }),

    // Send a test message to hermes
    testNotifier: protectedProcedure.mutation(async () => {
      const { sendToNeo } = await import("../hermesNotifier");
      const ok = await sendToNeo(
        "Ã°Å¸â€â€ <b>Hermes Test Message</b>\n\nConnectivity confirmed. hermes is receiving alerts from Hermes."
      );
      return { sent: ok };
    }),

    // Mark a topology node as authorized
    authorizeNode: protectedProcedure
      .input(z.object({ ipAddress: z.string() }))
      .mutation(async ({ input }) => {
        const drizzleDb = await db.getDb();
        if (!drizzleDb) throw new Error("DB unavailable");
        const { sql: sqlTag } = await import("drizzle-orm");
        await drizzleDb.execute(
          sqlTag`UPDATE ot_topology_nodes SET isAuthorized = 1, updatedAt = NOW() WHERE ipAddress = ${input.ipAddress}`
        );
        return { success: true };
      }),
  });
