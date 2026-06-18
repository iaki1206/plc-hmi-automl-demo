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

export const researchInlineRouter = router({
    list: protectedProcedure.query(async () => {
      return await research.getNotes();
    }),
    // Returns all notes that have non-empty content for bulk CSV export
    exportNotes: protectedProcedure.query(async () => {
      const all = await research.getNotes();
      return all.filter((n: any) => n.content && n.content.trim().length > 0);
    }),
    create: protectedProcedure
      .input(
        z.object({
          title: z.string(),
          content: z.string(),
          sourceType: z.enum(["log", "alert", "analysis", "manual", "attack"]),
          sourceId: z.string().optional(),
          metadata: z.any().optional(),
          tags: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return await research.createNote({
          ...input,
          createdBy: ctx.user.id,
        });
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await research.deleteNote(input.id);
        return { success: true };
      }),
    togglePin: protectedProcedure
      .input(z.object({ id: z.number(), isPinned: z.boolean() }))
      .mutation(async ({ input }) => {
        await research.togglePin(input.id, input.isPinned);
        return { success: true };
      }),
  });
