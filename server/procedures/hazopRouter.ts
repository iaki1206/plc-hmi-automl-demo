import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { getAllHazopNodes, evaluateHazopRisk } from "../hazopEngine";

export const hazopRouter = router({
  getNodes: protectedProcedure.query(async () => {
    return getAllHazopNodes();
  }),

  evaluateRisk: protectedProcedure
    .input(
      z.object({
        processVariable: z.string(),
        value: z.number(),
        isMlAnomaly: z.boolean(),
      })
    )
    .query(async ({ input }) => {
      return evaluateHazopRisk(
        input.processVariable,
        input.value,
        input.isMlAnomaly
      );
    }),
});
