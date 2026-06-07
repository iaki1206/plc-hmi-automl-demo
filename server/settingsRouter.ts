import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { systemSettings, deviceThresholdOverrides } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  computeAdaptiveThreshold,
  getAllCalibrations,
  getCalibration,
  setMemoryOverride,
} from "./adaptive/otThresholdCalibrator";
import { getConfiguredDevices } from "./plcS7Service";

export const settingsRouter = router({
  /** Get all global system settings */
  getGlobalSettings: protectedProcedure.query(async () => {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return [];
    return drizzleDb.select().from(systemSettings);
  }),

  /** Set a global system setting */
  setGlobalSetting: protectedProcedure
    .input(
      z.object({
        key: z.string(),
        value: z.string(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Upsert
      const existing = await drizzleDb
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.key, input.key))
        .limit(1);
      if (existing.length > 0) {
        await drizzleDb
          .update(systemSettings)
          .set({
            value: input.value,
            description: input.description,
            updatedBy: ctx.user.id,
          })
          .where(eq(systemSettings.key, input.key));
      } else {
        await drizzleDb.insert(systemSettings).values({
          key: input.key,
          value: input.value,
          description: input.description,
          updatedBy: ctx.user.id,
        });
      }
      return { success: true };
    }),

  /** Get all adaptive thresholds and overrides for currently configured OT devices */
  getThresholds: protectedProcedure.query(async () => {
    const drizzleDb = await db.getDb();
    if (!drizzleDb) return [];

    // Pull from DB overrides
    const overrides = await drizzleDb.select().from(deviceThresholdOverrides);
    const overridesMap = new Map(overrides.map(o => [o.deviceId, o]));

    // Pull live configured devices (S7, etc.)
    const devices = getConfiguredDevices();

    return devices.map(d => {
      const calibration = getCalibration(d.deviceId);
      const override = overridesMap.get(d.deviceId);

      return {
        deviceId: d.deviceId,
        iec62443Level: d.iec62443Level,
        deviceClass: d.deviceClass,
        // The actively used threshold is either the override or the calibrated one
        activeThreshold: override
          ? override.threshold
          : (calibration?.computedThreshold ?? 0.6),
        calibratedThreshold: calibration?.computedThreshold ?? 0.6,
        isOverridden: !!override,
        reason: override?.reason ?? null,
      };
    });
  }),

  /** Set a manual override for a specific device's threshold */
  setThresholdOverride: protectedProcedure
    .input(
      z.object({
        deviceId: z.string(),
        threshold: z.number().min(0).max(1),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const existing = await drizzleDb
        .select()
        .from(deviceThresholdOverrides)
        .where(eq(deviceThresholdOverrides.deviceId, input.deviceId))
        .limit(1);
      if (existing.length > 0) {
        await drizzleDb
          .update(deviceThresholdOverrides)
          .set({
            threshold: input.threshold,
            reason: input.reason,
            updatedBy: ctx.user.id,
          })
          .where(eq(deviceThresholdOverrides.deviceId, input.deviceId));
      } else {
        await drizzleDb.insert(deviceThresholdOverrides).values({
          deviceId: input.deviceId,
          threshold: input.threshold,
          reason: input.reason,
          updatedBy: ctx.user.id,
        });
      }

      // Update in-memory cache instantly
      setMemoryOverride(input.deviceId, input.threshold);

      return { success: true };
    }),

  /** Remove a manual override, reverting back to the ML/Adaptive calibrated threshold */
  removeThresholdOverride: protectedProcedure
    .input(z.object({ deviceId: z.string() }))
    .mutation(async ({ input }) => {
      const drizzleDb = await db.getDb();
      if (!drizzleDb) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await drizzleDb
        .delete(deviceThresholdOverrides)
        .where(eq(deviceThresholdOverrides.deviceId, input.deviceId));

      // Update in-memory cache instantly
      setMemoryOverride(input.deviceId, null);

      return { success: true };
    }),
});
