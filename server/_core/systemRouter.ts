import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { TRPCError } from "@trpc/server";
import { ENV } from "./env";
import { seedLabScenario } from "../db";

export const systemRouter = router({
  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),

  seedLabScenario: adminProcedure
    .input(
      z
        .object({
          force: z.boolean().optional(),
        })
        .optional()
    )
    .mutation(async ({ ctx, input }) => {
      if (ENV.isProduction && !ENV.demoSeedAllowed) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Lab seeding is disabled in production (set DEMO_SEED_ALLOWED=1 to enable).",
        });
      }

      const result = await seedLabScenario({
        initiatedByUserId: ctx.user.id,
        force: input?.force ?? false,
      });

      return result;
    }),
});
