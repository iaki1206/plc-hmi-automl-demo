/**
 * packages/intent-user/src/types.ts
 *
 * RFC-001 §4.5.3 — User Intent
 * Semantic layer over server/rbac.ts + server/auditTrail.ts + server/humanFeedback.ts
 */

import type { BaseIntent } from '../../intent-core/src/index.js';

export type UserIntentLabel =
  | 'USER_NORMAL_WORKFLOW'        // ✅ Actions fully consistent with assigned role
  | 'USER_RUSHED_ACTION'          // ⚠️ Unusually high velocity; skipping confirmation dialogs
  | 'USER_EXPLORATORY'            // ⚠️ Accessing assets atypical for the role baseline
  | 'USER_CREDENTIAL_SHARING'     // 🔴 Concurrent sessions from geographically distant IPs
  | 'USER_INSIDER_THREAT'         // 🔴 Combination of multiple independent risk signals
  | 'USER_ACCOUNT_TAKEOVER';      // 🔴 Behavioral profile diverges significantly from baseline

export type AccessPattern = 'normal' | 'exploratory' | 'targeted' | 'bulk';

export interface UserIntent extends BaseIntent {
  module: 'user';
  intent: UserIntentLabel;

  userId: string;
  sessionId: string;

  /** Actions per minute observed in this session window. Normal range: 2–8. */
  actionVelocityPerMin: number;

  /** Behavioral access pattern classification. */
  accessPattern: AccessPattern;

  /** true if a privilege escalation attempt was detected. */
  privilegeEscalationAttempt: boolean;

  /** true if the session started outside normal business hours. */
  offHoursAccess: boolean;

  /**
   * Composite insider risk score from all behavioral signals.
   * 0.0 (no risk) – 1.0 (high risk).
   */
  insiderRiskScore: number;
}
