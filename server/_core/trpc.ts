import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import {
  requirePermission,
  requireMinRole,
  type Resource,
  type Action,
} from "../rbac";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  })
);

// ── Granular RBAC procedures ─────────────────────────────────────────────────

/** Operator+ (read-only dashboards, incidents) */
export const operatorProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user)
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    requireMinRole(ctx.user, "operator");
    return next({ ctx: { ...ctx, user: ctx.user } });
  })
);

/** Analyst+ (investigate, export, dismiss alerts) */
export const analystProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user)
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    requireMinRole(ctx.user, "analyst");
    return next({ ctx: { ...ctx, user: ctx.user } });
  })
);

/** Security Engineer+ (configure models, retrain, baselines) */
export const securityEngineerProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user)
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    requireMinRole(ctx.user, "security_engineer");
    return next({ ctx: { ...ctx, user: ctx.user } });
  })
);

/**
 * Resource-level permission check — call inside procedure input handler.
 * @example  requirePerm(ctx.user, "incidents", "dismiss");
 */
export function requirePerm(
  user: { id: number; role: string } | null,
  resource: Resource,
  action: Action
) {
  requirePermission(user, resource, action);
}
