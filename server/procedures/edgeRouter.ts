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

export const edgeInlineRouter = router({
    runOptimizationBenchmark: protectedProcedure
      .input(
        z
          .object({ pruningAmount: z.number().min(0).max(0.99).default(0.3) })
          .optional()
      )
      .mutation(async ({ input }) => {
        const { spawn } = await import("child_process");
        const path = await import("path");
        const scriptPath = path.resolve(
          process.cwd(),
          "server",
          "edge_optimizer.py"
        );

        return new Promise((resolve, reject) => {
          const pythonProcess = spawn("python", [scriptPath]);
          let outputData = "";
          let errorData = "";

          pythonProcess.stdout.on("data", data => {
            outputData += data.toString();
          });
          pythonProcess.stderr.on("data", data => {
            errorData += data.toString();
          });

          pythonProcess.on("close", code => {
            if (code !== 0) {
              logger.error("[Edge Optimizer] Python error:", errorData);
              reject(new Error(`Edge optimization failed: ${errorData}`));
              return;
            }
            try {
              const result = JSON.parse(outputData);
              if (result.error) {
                reject(new Error(result.error));
              } else {
                resolve(result);
              }
            } catch (err) {
              logger.error("[Edge Optimizer] JSON parse error:", outputData);
              reject(new Error("Failed to parse optimization results."));
            }
          });

          // Send input params to python script via stdin
          const params = { pruning_amount: input?.pruningAmount || 0.3 };
          pythonProcess.stdin.write(JSON.stringify(params));
          pythonProcess.stdin.end();
        });
      }),
  });
