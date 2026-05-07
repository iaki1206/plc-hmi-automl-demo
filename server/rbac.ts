/**
 * RBAC — Role-Based Access Control (Zero Trust Architecture)
 * ---------------------------------------------------------------------------
 * Implements principle of least-privilege across 4 roles:
 *
 *   operator        → read-only: dashboards, incidents (view), assets (view)
 *   analyst         → operator + investigate incidents, run queries, export
 *   security_engineer → analyst + configure models, manage baselines, retrain
 *   admin           → full access: user management, system config, all actions
 *
 * Each resource + action pair is explicitly whitelisted per role.
 * Deny-by-default: anything not listed = FORBIDDEN.
 *
 * Usage in tRPC routers:
 *   import { requirePermission } from "./rbac";
 *   // Inside a procedure:
 *   requirePermission(ctx.user, "incidents", "dismiss");
 */

import { TRPCError } from "@trpc/server";
import { logger } from "./logger";

// ─── Role definitions ─────────────────────────────────────────────────────────

export type UserRole = "operator" | "analyst" | "security_engineer" | "admin";

export type Resource =
  | "dashboard"
  | "incidents"
  | "assets"
  | "traffic"
  | "automl"
  | "models"
  | "baselines"
  | "reports"
  | "settings"
  | "users"
  | "audit_trail"
  | "compliance"
  | "drift"
  | "feature_store"
  | "data_ingestion"
  | "alerts"
  | "topology"
  | "threat_intel";

export type Action =
  | "read"       // view data, dashboards
  | "create"     // create new records
  | "update"     // modify existing records
  | "delete"     // remove records
  | "export"     // export data (PDF, CSV)
  | "dismiss"    // dismiss alerts/incidents
  | "retrain"    // trigger model retraining
  | "promote"    // promote model to production
  | "configure"  // change system config
  | "manage"     // manage users/roles
  | "execute";   // run scans, simulations

// ─── Permission Matrix ────────────────────────────────────────────────────────
// Format: { [role]: { [resource]: Action[] } }
// Roles are additive downward (admin ⊃ security_engineer ⊃ analyst ⊃ operator)

const PERMISSIONS: Record<UserRole, Partial<Record<Resource, Action[]>>> = {
  operator: {
    dashboard:    ["read"],
    incidents:    ["read"],
    assets:       ["read"],
    traffic:      ["read"],
    topology:     ["read"],
    threat_intel: ["read"],
    compliance:   ["read"],
    reports:      ["read"],
    alerts:       ["read"],
  },

  analyst: {
    dashboard:    ["read"],
    incidents:    ["read", "create", "update", "dismiss", "export"],
    assets:       ["read", "create", "update"],
    traffic:      ["read", "export"],
    topology:     ["read"],
    threat_intel: ["read", "export"],
    compliance:   ["read", "export"],
    reports:      ["read", "create", "export"],
    alerts:       ["read", "dismiss"],
    audit_trail:  ["read"],
    automl:       ["read"],
    models:       ["read"],
    baselines:    ["read"],
    data_ingestion: ["read"],
  },

  security_engineer: {
    dashboard:    ["read"],
    incidents:    ["read", "create", "update", "delete", "dismiss", "export"],
    assets:       ["read", "create", "update", "delete"],
    traffic:      ["read", "export"],
    topology:     ["read", "update"],
    threat_intel: ["read", "export", "execute"],
    compliance:   ["read", "export", "configure"],
    reports:      ["read", "create", "export"],
    alerts:       ["read", "create", "update", "dismiss"],
    audit_trail:  ["read", "export"],
    automl:       ["read", "create", "execute"],
    models:       ["read", "create", "retrain", "promote"],
    baselines:    ["read", "create", "update", "configure"],
    drift:        ["read", "configure"],
    feature_store: ["read", "configure"],
    data_ingestion: ["read", "create", "execute"],
    settings:     ["read", "configure"],
  },

  admin: {
    dashboard:    ["read"],
    incidents:    ["read", "create", "update", "delete", "dismiss", "export"],
    assets:       ["read", "create", "update", "delete"],
    traffic:      ["read", "export", "delete"],
    topology:     ["read", "create", "update", "delete"],
    threat_intel: ["read", "export", "execute", "configure"],
    compliance:   ["read", "export", "configure", "manage"],
    reports:      ["read", "create", "export", "delete"],
    alerts:       ["read", "create", "update", "delete", "dismiss", "configure"],
    audit_trail:  ["read", "export"],
    automl:       ["read", "create", "execute", "delete"],
    models:       ["read", "create", "update", "delete", "retrain", "promote", "configure"],
    baselines:    ["read", "create", "update", "delete", "configure"],
    drift:        ["read", "configure", "execute"],
    feature_store: ["read", "create", "configure"],
    data_ingestion: ["read", "create", "execute", "delete"],
    settings:     ["read", "update", "configure", "manage"],
    users:        ["read", "create", "update", "delete", "manage"],
  },
};

// ─── Role hierarchy (for inheritance checks) ─────────────────────────────────

const ROLE_RANK: Record<UserRole, number> = {
  operator: 1,
  analyst: 2,
  security_engineer: 3,
  admin: 4,
};

// ─── Core permission check ────────────────────────────────────────────────────

/**
 * Check if a role has permission for a resource/action.
 * Returns true/false without throwing.
 */
export function hasPermission(
  role: UserRole | string,
  resource: Resource,
  action: Action
): boolean {
  const normalizedRole = normalizeRole(role);
  const allowed = PERMISSIONS[normalizedRole]?.[resource] ?? [];
  return allowed.includes(action);
}

/**
 * Require permission — throws TRPCError FORBIDDEN if not allowed.
 * Use inside tRPC procedures after user authentication.
 */
export function requirePermission(
  user: { id: number; role: string; name?: string | null; email?: string | null } | null,
  resource: Resource,
  action: Action
): void {
  if (!user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required",
    });
  }

  const role = normalizeRole(user.role);
  if (!hasPermission(role, resource, action)) {
    logger.warn("[RBAC] Access denied", {
      userId: user.id,
      role,
      resource,
      action,
    });
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Role '${role}' does not have '${action}' permission on '${resource}'`,
    });
  }
}

/**
 * Require minimum role level.
 * Useful for coarse-grained guards before fine-grained resource checks.
 */
export function requireMinRole(
  user: { id: number; role: string } | null,
  minRole: UserRole
): void {
  if (!user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required" });
  }
  const userRank = ROLE_RANK[normalizeRole(user.role)] ?? 0;
  const minRank  = ROLE_RANK[minRole];
  if (userRank < minRank) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Requires at least '${minRole}' role (current: '${user.role}')`,
    });
  }
}

/**
 * Get all permissions for a role — useful for UI permission rendering.
 */
export function getRolePermissions(role: UserRole | string): Partial<Record<Resource, Action[]>> {
  return PERMISSIONS[normalizeRole(role)] ?? {};
}

/**
 * List all roles in ascending privilege order.
 */
export function getAllRoles(): UserRole[] {
  return ["operator", "analyst", "security_engineer", "admin"];
}

/**
 * Get role display name for UI.
 */
export function getRoleDisplayName(role: UserRole | string): string {
  const names: Record<UserRole, string> = {
    operator:          "Operator",
    analyst:           "Security Analyst",
    security_engineer: "Security Engineer",
    admin:             "Administrator",
  };
  return names[normalizeRole(role)] ?? role;
}

/**
 * Get role description for UI.
 */
export function getRoleDescription(role: UserRole | string): string {
  const desc: Record<UserRole, string> = {
    operator:
      "Read-only access to dashboards, incidents, and assets. Cannot modify data or configure the system.",
    analyst:
      "Can investigate incidents, export reports, dismiss alerts, and view all monitoring data.",
    security_engineer:
      "Can configure ML models, retrain, manage baselines, and perform threat intelligence operations.",
    admin:
      "Full system access including user management, system configuration, and all security operations.",
  };
  return desc[normalizeRole(role)] ?? "";
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeRole(role: string): UserRole {
  // Map legacy "admin" → admin, anything else unknown → operator (safest)
  const valid: UserRole[] = ["operator", "analyst", "security_engineer", "admin"];
  if (valid.includes(role as UserRole)) return role as UserRole;
  // Legacy compatibility: old 'admin' string maps correctly; anything else → operator
  if (role === "admin") return "admin";
  return "operator";
}
