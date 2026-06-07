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

  checkLocalNode: publicProcedure.query(async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      const response = await fetch("http://100.103.7.46:8080", { 
        method: "HEAD",
        signal: controller.signal
      }).catch(() => null);
      
      clearTimeout(timeoutId);

      if (response && response.ok) {
        return { status: "online" };
      }
      return { status: "offline" };
    } catch (e) {
      return { status: "offline" };
    }
  }),
});
