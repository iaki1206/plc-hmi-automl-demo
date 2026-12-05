import fs from "fs";
import path from "path";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  adminProcedure,
  publicProcedure,
  protectedProcedure,
  router,
} from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import * as correlation from "./correlationAnalysis";
import * as evaluation from "./evaluationMetrics";
import * as shap from "./adaptive/shapService";
import * as dataset from "./datasetService";
import * as adversarial from "./adversarialService";
import * as reportGen from "./reportGenerator";
import * as validation from "./automatedValidation";
import * as swat from "./swatService";
import * as hai from "./haiService";
import * as lime from "./limeService";
import * as research from "./researchService";
import pdfReportService from "./pdfReportService";
import { generateDissertationAnnexPDF } from "./dissertationPdfService";
import haiDetectionRunner from "./haiDetectionRunner";
import { logger } from "./logger";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { broadcastActiveThreats } from "./wsProgress";
import { sendVerificationCode } from "./_core/emailService";
import * as compliance from "./complianceEngine";
import * as audit from "./auditTrail";
import { sdk } from "./_core/sdk";
import { logEmailToCsv } from "./csvLogger";
import { scannerRouter } from "./scannerRouter";
import { beaconRouter } from "./beaconRouter";
import { experimentsRouter } from "./experimentsRouter";
import { provenanceRouter } from "./provenanceRouter";
import { settingsRouter } from "./settingsRouter";
import { hermesRouter } from "./hermesRouter";
import { hermesMemoryRouter } from "./hermesMemoryRouter";
import { automlRouter } from "./automlRouter";
import { startDemoMode, stopDemoMode, isDemoActive } from "./demoMode";
import { datasetLibraryRouter } from "./datasetLibraryRouter";




import { auditInlineRouter } from "./procedures/auditRouter";
import { complianceInlineRouter } from "./procedures/complianceRouter";
import { authInlineRouter } from "./procedures/authRouter";
import { dashboardInlineRouter } from "./procedures/dashboardRouter";
import { assetsInlineRouter } from "./procedures/assetsRouter";
import { incidentsInlineRouter } from "./procedures/incidentsRouter";
import { reportsInlineRouter } from "./procedures/reportsRouter";
import { trafficInlineRouter } from "./procedures/trafficRouter";
import { datasetImporterInlineRouter } from "./procedures/datasetImporterRouter";
import { modelsInlineRouter } from "./procedures/modelsRouter";
import { trk25InlineRouter } from "./procedures/trk25Router";
import { voltRuptorInlineRouter } from "./procedures/voltRuptorRouter";
import { automlInlineRouter } from "./procedures/automlRouter";
import { experimentsInlineRouter } from "./procedures/experimentsRouter";
import { thresholdsInlineRouter } from "./procedures/thresholdsRouter";
import { settingsInlineRouter } from "./procedures/settingsRouter";
import { correlationInlineRouter } from "./procedures/correlationRouter";
import { evaluationInlineRouter } from "./procedures/evaluationRouter";
import { shapInlineRouter } from "./procedures/shapRouter";
import { limeInlineRouter } from "./procedures/limeRouter";
import { swatInlineRouter } from "./procedures/swatRouter";
import { haiInlineRouter } from "./procedures/haiRouter";
import { datasetInlineRouter } from "./procedures/datasetRouter";
import { adversarialInlineRouter } from "./procedures/adversarialRouter";
import { reportInlineRouter } from "./procedures/reportRouter";
import { haiDatasetInlineRouter } from "./procedures/haiDatasetRouter";
import { validationInlineRouter } from "./procedures/validationRouter";
import { ingestionInlineRouter } from "./procedures/ingestionRouter";
import { provenanceInlineRouter } from "./procedures/provenanceRouter";
import { threatIntelInlineRouter } from "./procedures/threatIntelRouter";
import { edgeInlineRouter } from "./procedures/edgeRouter";
import { researchInlineRouter } from "./procedures/researchRouter";
import { hermesEdgeInlineRouter } from "./procedures/hermesEdgeRouter";
import { dpiInlineRouter } from "./procedures/dpiRouter";
import { demoInlineRouter } from "./procedures/demoRouter";
import { hazopRouter } from "./procedures/hazopRouter";

export const appRouter = router({
  system: systemRouter,
  scanner: scannerRouter,
  beacon: beaconRouter,
  mlExperiments: experimentsRouter,
  mlProvenance: provenanceRouter,
  otSettings: settingsRouter,
  agenticAutoml: automlRouter,
  datasetLibrary: datasetLibraryRouter,
  audit: auditInlineRouter,
  compliance: complianceInlineRouter,
  auth: authInlineRouter,
  dashboard: dashboardInlineRouter,
  assets: assetsInlineRouter,
  incidents: incidentsInlineRouter,
  reports: reportsInlineRouter,
  traffic: trafficInlineRouter,
  datasetImporter: datasetImporterInlineRouter,
  models: modelsInlineRouter,
  trk25: trk25InlineRouter,
  voltRuptor: voltRuptorInlineRouter,
  automl: automlInlineRouter,
  experiments: experimentsInlineRouter,
  thresholds: thresholdsInlineRouter,
  settings: settingsInlineRouter,
  correlation: correlationInlineRouter,
  evaluation: evaluationInlineRouter,
  shap: shapInlineRouter,
  lime: limeInlineRouter,
  swat: swatInlineRouter,
  hai: haiInlineRouter,
  dataset: datasetInlineRouter,
  adversarial: adversarialInlineRouter,
  report: reportInlineRouter,
  haiDataset: haiDatasetInlineRouter,
  validation: validationInlineRouter,
  ingestion: ingestionInlineRouter,
  provenance: provenanceInlineRouter,
  threatIntel: threatIntelInlineRouter,
  edge: edgeInlineRouter,
  research: researchInlineRouter,
  hermesEdge: hermesEdgeInlineRouter,
  dpi: dpiInlineRouter,
  demo: demoInlineRouter,
  hermes: hermesRouter,
  hermesMemory: hermesMemoryRouter,
  hazop: hazopRouter
});

export type AppRouter = typeof appRouter;
