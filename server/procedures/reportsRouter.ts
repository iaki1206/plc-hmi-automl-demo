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

export const reportsInlineRouter = router({
    // Primary forensic PDF â€” compatible with new Reports.tsx frontend
    generatePDF: protectedProcedure
      .input(
        z.object({
          // New schema used by Reports.tsx
          reportId: z.number().optional(),
          incidentIds: z.array(z.number()).optional(),
          title: z.string().optional(),
          includeConfusionMatrix: z.boolean().optional(),
          // Legacy compat
          incidentId: z.number().optional(),
          experimentId: z.number().optional(),
          confusionMatrixPngDataUrl: z.string().optional().nullable(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        // Resolve incident id from either new or legacy schema
        const incidentId =
          input.reportId ?? input.incidentId ?? input.incidentIds?.[0];

        if (incidentId != null) {
          const { fileName, bytes } =
            await pdfReportService.generateForensicReportPDF({
              incidentId,
              confusionMatrixPngDataUrl:
                input.confusionMatrixPngDataUrl ?? null,
            });
          try {
            await db.createIncidentLog({
              incidentId,
              timestamp: new Date(),
              logType: "info",
              message: `Forensic report generated (PDF): ${fileName}`,
              userId: ctx.user.id,
            });
          } catch {}
          const pdfBuffer = Buffer.from(bytes).toString("base64");
          const base64 = pdfBuffer;
          return {
            fileName,
            filename: fileName,
            mimeType: "application/pdf" as const,
            base64,
            pdfBuffer,
          };
        }

        if (input.experimentId != null) {
          const { fileName, bytes } =
            await pdfReportService.generateExperimentReportPDF({
              experimentId: input.experimentId,
            });
          const pdfBuffer = Buffer.from(bytes).toString("base64");
          return {
            fileName,
            filename: fileName,
            mimeType: "application/pdf" as const,
            base64: pdfBuffer,
            pdfBuffer,
          };
        }

        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Provide at least one of: reportId, incidentId, incidentIds, or experimentId",
        });
      }),

    // Dissertation Annex PDF (MITRE + Model Comparison + IEC 62443)
    dissertationPDF: protectedProcedure.mutation(async () => {
      const bytes = await generateDissertationAnnexPDF();
      const pdfBuffer = Buffer.from(bytes).toString("base64");
      const filename = `Hermes-Dissertation-Annex-${new Date().toISOString().split("T")[0]}.pdf`;
      return { pdfBuffer, filename };
    }),
  });
