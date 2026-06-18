# RFC-001: NeoFlame Intent Architecture (NIA) — Unified Intent Layer

| Field | Value |
|-------|-------|
| **Status** | 🟡 DRAFT |
| **Author** | Cristian Iacob (`@iaki1206`) |
| **Date** | 2026-06-14 |
| **Version** | 0.1 |
| **Reviewers** | [TBD] |
| **Feedback Deadline** | 2026-06-21 |
| **Decision** | 2026-06-22 |
| **Branch** | `feature/intent-architecture` (target creation: 2026-06-23) |

---

## Table of Contents

1. [What is an RFC?](#1-what-is-an-rfc)
2. [What is a Future?](#2-what-is-a-future)
3. [What can a Future be in NeoFlame?](#3-what-can-a-future-be-in-neoflame)
4. [RFC Body](#4-rfc-body)
   - 4.1 [Executive Summary](#41-executive-summary)
   - 4.2 [Terminology](#42-terminology)
   - 4.3 [Design Goals](#43-design-goals)
   - 4.4 [Architecture](#44-architecture)
   - 4.5 [Module-Specific Intents](#45-module-specific-intents)
   - 4.6 [Unified Context Engine (UCE)](#46-unified-context-engine-uce)
   - 4.7 [Hermes Integration](#47-hermes-integration)
   - 4.8 [Implementation Plan](#48-implementation-plan)
   - 4.9 [Open Questions](#49-open-questions)
   - 4.10 [Appendix: Future Deep Dive](#410-appendix-future-deep-dive)
5. [Conclusion & Next Steps](#5-conclusion--next-steps)

---

## 1. What is an RFC?

> **RFC (Request for Comments)** — a technical document that proposes an architectural change, standard, or feature. Its purpose is **collaboration and structured feedback** before any implementation begins.

The concept was introduced by Jon Postel and Vint Cerf at ARPANET in 1969, and underpins every Internet standard (TCP/IP, HTTP, TLS are all RFCs). Today, major tech companies — Google, Meta, Stripe — use internal RFC processes to align engineering teams before writing code.

**Typical lifecycle:**

```
1. DRAFT        → author writes the proposal
2. REVIEW       → team comments (1 week window)
3. DECISION     → ACCEPTED / REJECTED / MODIFIED
4. IMPLEMENTATION → coding on a dedicated branch
5. DONE         → merged to main, RFC marked CLOSED
```

**Why NeoFlame needs RFCs:**  
Avoids "I built X, now discover the bugs." An RFC catches design problems before code — a paragraph correction costs nothing; 3,000 lines of TypeScript refactoring costs a sprint.

---

## 2. What is a Future?

> **Future** — a programming construct representing a **value that does not yet exist**, but will exist at some point — or will fail with a reason.

### The Pizza Analogy

You order a pizza. You don't have the pizza right now; you have a **ticket (Future)**. The ticket can:
- ✅ **Resolve** → pizza arrives
- ❌ **Reject** → restaurant calls: out of ingredients
- 🚫 **Cancel** → you cancel the order yourself

### Code: blocking vs. non-blocking

```typescript
// ❌ Without Future — BLOCKING (UI freezes for 500 ms)
const intent = analyzeIntentSync(flowId);   // Halts the entire thread
renderIntent(intent);

// ✅ With Future — NON-BLOCKING
const future = intentEngine.analyze(flowId);  // Returns immediately
showLoading('Analyzing OT intent...');        // UI stays fully responsive

future
  .then(intent => { hideLoading(); renderIntent(intent); })
  .catch(err  => { hideLoading(); showError(err.message); });

// If the operator navigates away → cancel, free resources
return () => future.cancel();
```

### Why This Matters in OT Cybersecurity

| Scenario | Without Future | With IntentFuture |
|----------|---------------|-------------------|
| Rule-based analysis (10–50 ms) | UI blocked 50 ms | Responsive; progress 0→100% |
| GNN inference (100–500 ms) | UI frozen 500 ms — unacceptable in a SOC | Loading state; operator informed |
| 1,000 packets/second | Main thread saturated | Parallel futures + queue management |
| Operator navigates away | Wasted computation in background | `future.cancel()` → resources freed |

### Future State Machine

```
[PENDING] ──resolve()──▶ [RESOLVED] ──then()──▶ [CONSUMED]
    │
    ├──reject()──▶ [REJECTED] ──catch()──▶ [HANDLED]
    │
    └──cancel()──▶ [CANCELLED] ──log()──▶ [ARCHIVED in intent_logs]
```

---

## 3. What can a Future be in NeoFlame?

### 3.1 Technical Future (code — immediate implementation)

| Type | Location in NeoFlame | Concrete Example |
|------|---------------------|-----------------|
| **Promise** | TypeScript / tRPC | `intentEngine.analyze()` → `Promise<TrafficIntent>` |
| **IntentFuture** | `packages/intent-core` | Promise + `.cancel()` + `.progress` + `.status` |
| **Observable** | RxJS real-time feed | Continuous `UnifiedIntent` stream over WebSocket |
| **BullMQ Task** | `server/scheduledJobs.ts` | "Analyze this flow batch in 5 minutes, low priority" |
| **Deferred (UCE)** | `packages/intent-unified` | "Resolve when all 4 modules have responded within the window" |

### 3.2 Architectural Future (feature roadmap)

| Future Feature | Description | ETA |
|----------------|-------------|-----|
| **Federated Intent Learning** | Cross-site training without centralizing data | Q4 2026 |
| **Autonomous Hermes Response** | Hermes remediates without operator in loop | Q2 2027 |
| **Predictive Digital Twin** | Predicts attacks 30 s before traffic changes | Q3 2027 |
| **Quantum-Resistant Audit Trail** | Post-quantum signatures on intent logs | 2027–28 |
| **Cross-Industry NIA** | NIA ported to nuclear, aviation, medical | 2028+ |

### 3.3 Conceptual Future (paradigm — long-term vision)

| Concept | Open Question |
|---------|--------------|
| **Intent-aware blockchain** | Can intent be immutable and auditable like a transaction? |
| **Intent diplomacy** | Automated negotiation between heterogeneous OT systems? |
| **Intent ethics** | Who is legally responsible when Hermes misclassifies intent? |
| **Intent consciousness** | Can an OT system truly understand its own operational purpose? |

---

---

# 4. RFC Body

---

## 4.1 Executive Summary

We propose a **cross-cutting semantic layer** that adds the concept of **Intent** to all existing NeoFlame modules: Traffic, Asset, User, Model, and Safety.

Today, modules produce **Data** (raw facts: `packet.src = 192.168.1.5`, `register = 0x001F`). NIA transforms these into **Intent** (semantic understanding: `SETPOINT_MANIPULATION`, confidence: 0.94).

**Quantified Motivation:**

| Metric | Without NIA (current) | With NIA (projected) | Delta |
|--------|----------------------|---------------------|-------|
| False Positive Rate | ~18 % | ~4.9 % | **−73 %** |
| MTTR (Mean Time to Respond) | ~8.4 min | ~2.0 min | **−76 %** |
| Hermes Prompt Quality | Raw data | Intent + Evidence | **+semantic layer** |
| Cross-module Correlation | Manual | Automated (UCE) | **+automation** |

**Strategic objective:** Transform NeoFlame from an **IDS** (Intrusion Detection System) into a **Security Intelligence Platform** with a complete semantic layer.

---

## 4.2 Terminology

| Term | Definition |
|------|-----------|
| **Intent** | Probabilistic inference of the operational purpose behind an OT action — not *what* happened, but *why* |
| **Future** | A value that does not yet exist but will be available asynchronously; implemented as `IntentFuture<T>` with cancel + progress |
| **UCE** | Unified Context Engine — correlates cross-module intents and produces a `UnifiedIntent` |
| **NIA** | NeoFlame Intent Architecture — the complete transversal layer described in this RFC |
| **Intent Engine** | Per-module component that transforms raw data into `BaseIntent` using rules and/or ML |
| **TRK25** | Existing 25-feature network feature set — unchanged; becomes input to `TrafficIntentEngine` |
| **Hermes** | Existing AI Copilot — receives `UnifiedIntent` instead of raw alert data |

---

## 4.3 Design Goals

| # | Goal | Success Metric | Priority |
|---|------|---------------|---------|
| **G1** | **Responsive** | Intent generation < 100 ms end-to-end (P95) | MUST |
| **G2** | **Explainable** | Every intent carries `evidence[]` + `explanation` text | MUST |
| **G3** | **Correlatable** | Cross-module correlation > 90 % accuracy on test scenarios | MUST |
| **G4** | **Extensible** | New module = new `IntentEngine`, zero UCE refactor | SHOULD |
| **G5** | **Safe** | A wrong intent never triggers a destructive action | MUST |
| **G6** | **Observable** | All intents persisted to `intent_logs` table | SHOULD |
| **G7** | **Cancellable** | Any `Future<Intent>` can be cancelled; partial results logged | COULD |

---

## 4.4 Architecture

### 4.4.1 Cross-Cutting Layer

```
┌──────────────────────────────────────────────────────────────────────┐
│  EXISTING MODULES                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐            │
│  │ Traffic  │  │  Asset   │  │   User   │  │  Model   │  ...       │
│  │(TRK25,   │  │(OT Reg.) │  │(RBAC,    │  │(Registry,│            │
│  │ingestion)│  │          │  │sessions) │  │drift)    │            │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘            │
│       │              │              │              │                  │
│  ═════╪══════════════╪══════════════╪══════════════╪═══ NIA LAYER ══ │
│       ▼              ▼              ▼              ▼                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐            │
│  │ Traffic  │  │  Asset   │  │   User   │  │  Model   │            │
│  │ Intent   │  │  Intent  │  │  Intent  │  │  Intent  │            │
│  │ Engine   │  │  Engine  │  │  Engine  │  │  Engine  │            │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘            │
│       └──────────────┴──────────────┴──────────────┘                 │
│                              │                                        │
│                    ┌─────────▼──────────┐                            │
│                    │  Unified Context   │                            │
│                    │  Engine  (UCE)     │                            │
│                    │  · Temporal corr.  │                            │
│                    │  · Causal chains   │                            │
│                    │  · Topological     │                            │
│                    │  · Semantic        │                            │
│                    └─────────┬──────────┘                            │
│                              │                                        │
│                    ┌─────────▼──────────┐                            │
│                    │  Hermes Copilot    │                            │
│                    │  (Decision Layer)  │                            │
│                    │  receives          │                            │
│                    │  UnifiedIntent     │                            │
│                    └────────────────────┘                            │
└──────────────────────────────────────────────────────────────────────┘
```

### 4.4.2 BaseIntent Contract

```typescript
// packages/intent-core/src/types.ts

/**
 * Base interface for all intent types.
 * Every module produces an Intent conforming to this contract.
 */
export interface BaseIntent {
  // Identity
  id: string;                     // UUID v4
  module: IntentModule;           // 'traffic' | 'asset' | 'user' | 'model' | 'safety'
  timestamp: number;              // Unix ms

  // Core semantics
  intent: string;                 // Module-specific label (typed by subinterface)
  confidence: number;             // 0.0 – 1.0

  // Evidence & Explainability — G2
  evidence: EvidenceItem[];       // Signals that support this intent
  explanation: string;            // Human-readable, 1–3 sentences

  // Provenance
  tier: 'rule' | 'ml' | 'hybrid' | 'manual';
  version: string;                // Intent engine semver e.g. "1.0.0"

  // Denormalized for query performance (avoids N+1)
  contextSnapshot: ContextSnapshot;
}

export type IntentModule = 'traffic' | 'asset' | 'user' | 'model' | 'safety';

export interface EvidenceItem {
  signal: string;                 // e.g. "functionCode=6 (write single register)"
  weight: number;                 // 0.0 – 1.0; contribution to the intent decision
  source: 'packet' | 'flow' | 'baseline' | 'ml' | 'rule';
}

export interface ContextSnapshot {
  assetId?: string;
  userId?: string;
  sessionId?: string;
  siteId?: string;
  capturedAt: number;             // Unix ms
}
```

### 4.4.3 IntentFuture — Async Wrapper

```typescript
// packages/intent-core/src/future.ts

/**
 * Enhanced Future with cancellation, progress reporting, and status tracking.
 * All intent engines MUST return Future<T>, never T directly (satisfies G1, G7).
 */
export type IntentFutureStatus = 'pending' | 'resolved' | 'rejected' | 'cancelled';

export interface Future<T> extends Promise<T> {
  cancel(): void;
  readonly status: IntentFutureStatus;
  readonly progress: number;          // 0 – 100
  onProgress?: (percent: number) => void;
}

export class IntentFuture<T> implements Future<T> {
  private _status: IntentFutureStatus = 'pending';
  private _progress = 0;
  private readonly abortController = new AbortController();
  private readonly _promise: Promise<T>;

  constructor(
    executor: (
      resolve: (value: T) => void,
      reject: (reason: Error) => void,
      reportProgress: (percent: number) => void,
      signal: AbortSignal
    ) => void
  ) {
    this._promise = new Promise<T>((resolve, reject) => {
      executor(
        (value) => { this._status = 'resolved'; resolve(value); },
        (reason) => { this._status = 'rejected'; reject(reason); },
        (p)      => { this._progress = p; this.onProgress?.(p); },
        this.abortController.signal
      );
    });
  }

  get status()   { return this._status; }
  get progress() { return this._progress; }

  cancel() {
    this.abortController.abort();
    this._status = 'cancelled';
  }

  // Delegate Promise interface to the internal promise
  then   = this._promise.then.bind(this._promise);
  catch  = this._promise.catch.bind(this._promise);
  finally = this._promise.finally.bind(this._promise);
  readonly [Symbol.toStringTag] = 'IntentFuture';
}

/**
 * Every module implements this contract.
 */
export interface IntentEngine<T extends BaseIntent> {
  analyze(event: IntentEvent): Future<T>;
  analyzeBatch(events: IntentEvent[]): Future<T[]>;
  explain(intentId: string): Future<Explanation>;
}
```

**Future State Machine:**

```
[PENDING] ──resolve()──▶ [RESOLVED] ──then()──▶ [CONSUMED]
    │
    ├──reject()──▶ [REJECTED] ──catch()──▶ [HANDLED]
    │
    └──cancel()──▶ [CANCELLED] ──log()──▶ [ARCHIVED in intent_logs]
```

---

## 4.5 Module-Specific Intents

### 4.5.1 Traffic Intent — Extension of Existing Module

> **NeoFlame context:** Extends `server/ingestion.ts` + `server/haiService.ts` with a semantic layer. TRK25 score becomes the primary ML input.

```typescript
// packages/intent-traffic/src/types.ts

export interface TrafficIntent extends BaseIntent {
  module: 'traffic';
  intent: TrafficIntentLabel;

  // Granularity
  level: 'flow' | 'packet';
  flowId?: string;
  packetId?: string;

  // OT protocol fields
  protocol: 'modbus' | 's7' | 'dnp3' | 'opcua' | 'ethernet_ip' | 'profinet';
  functionCode?: number;
  register?: number;
  value?: number | Buffer;

  // ML scores from existing TRK25
  trk25Score: number;
  anomalyFeatures: Record<string, number>;    // top-5 features by SHAP weight
}

export type TrafficIntentLabel =
  | 'SUPERVISION_POLL'          // ✅ Normal: HMI polls PLC status registers
  | 'MAINTENANCE_READ'          // ✅ Normal: technician reads diagnostics
  | 'CALIBRATION_WRITE'         // ✅ Normal: setpoint adjustment within safe range
  | 'BACKUP_SYNC'               // ✅ Normal: config backup to engineering station
  | 'PROCESS_CONTROL'           // ✅ Normal: automated control loop write
  | 'RECONNAISSANCE'            // ⚠️ Suspicious: systematically scanning registers
  | 'SETPOINT_MANIPULATION'     // 🔴 Attack: write to critical register outside safe range
  | 'LATERAL_MOVEMENT'          // 🔴 Attack: cross-zone communication bypassing conduit
  | 'PROCESS_SABOTAGE'          // 🔴 Attack: coordinated multi-register writes
  | 'DATA_EXFILTRATION'         // 🔴 Attack: bulk read to unknown external destination
  | 'UNKNOWN';                  // ❓ Cannot determine — escalate to human operator
```

### 4.5.2 Asset Intent — New Module

> **NeoFlame context:** Input from `server/otDeviceRegistry.ts` + `server/baselineLearning.ts`.

```typescript
// packages/intent-asset/src/types.ts

export interface AssetIntent extends BaseIntent {
  module: 'asset';
  intent: AssetIntentLabel;

  assetId: string;
  assetType: 'plc' | 'hmi' | 'sensor' | 'actuator' | 'network_device' | 'historian';

  // Deviation from baseline (output of baselineLearning.ts)
  deviationMetrics: {
    latencyP95DeltaMs: number;    // delta vs. 30-day baseline
    errorRateDelta: number;       // percentage delta vs. baseline
    newPeerCount: number;         // new IPs communicating with this asset
    configChangesLast24h: number;
    firmwareHashMatch: boolean;
  };
}

export type AssetIntentLabel =
  | 'ASSET_NORMAL_OPERATION'      // ✅ All metrics within baseline tolerances
  | 'ASSET_DEGRADED_PERFORMANCE'  // ⚠️ Latency/error spikes; no security breach
  | 'ASSET_CONFIG_DRIFT'          // ⚠️ Config changed without a change management ticket
  | 'ASSET_COMPROMISED_BEACON'    // 🔴 Asset contacting unknown external IP
  | 'ASSET_SHADOW_CLONE'          // 🔴 Duplicate MAC/IP on network (rogue device)
  | 'ASSET_FIRMWARE_TAMPER';      // 🔴 Firmware hash mismatch vs. golden image
```

### 4.5.3 User Intent — New Module

> **NeoFlame context:** Input from `server/rbac.ts` + `server/auditTrail.ts` + `server/humanFeedback.ts`.

```typescript
// packages/intent-user/src/types.ts

export interface UserIntent extends BaseIntent {
  module: 'user';
  intent: UserIntentLabel;

  userId: string;
  sessionId: string;

  // Behavioral signals
  actionVelocityPerMin: number;          // normal range: 2–8 actions/min
  accessPattern: 'normal' | 'exploratory' | 'targeted' | 'bulk';
  privilegeEscalationAttempt: boolean;
  offHoursAccess: boolean;

  // Composite risk score
  insiderRiskScore: number;              // 0.0 – 1.0
}

export type UserIntentLabel =
  | 'USER_NORMAL_WORKFLOW'          // ✅ Actions consistent with assigned role
  | 'USER_RUSHED_ACTION'            // ⚠️ Unusually high velocity; skipping confirmations
  | 'USER_EXPLORATORY'              // ⚠️ Accessing assets atypical for the role
  | 'USER_CREDENTIAL_SHARING'       // 🔴 Concurrent sessions from geographically distant IPs
  | 'USER_INSIDER_THREAT'           // 🔴 Combination of multiple risk signals
  | 'USER_ACCOUNT_TAKEOVER';        // 🔴 Behavioral profile diverges significantly from baseline
```

### 4.5.4 Model Intent — New Module

> **NeoFlame context:** Input from `server/modelRegistry.ts` + `server/driftDetector.ts` + `server/adversarialService.ts`.

```typescript
// packages/intent-model/src/types.ts

export interface ModelIntent extends BaseIntent {
  module: 'model';
  intent: ModelIntentLabel;

  modelId: string;
  inferenceId: string;

  // Uncertainty quantification
  aleatoricUncertainty: number;       // Irreducible noise in data
  epistemicUncertainty: number;       // Uncertainty from insufficient training data

  // Drift metrics — from driftDetector.ts
  driftScore: number;                 // 0.0 – 1.0
  topDriftFeature?: string;           // Feature with highest drift contribution

  // Recommended action for Hermes decision layer
  recommendedAction: 'PROCEED' | 'FLAG_REVIEW' | 'RETRAIN' | 'ALERT_OPERATOR';
}

export type ModelIntentLabel =
  | 'MODEL_CONFIDENT_PREDICTION'    // ✅ Epistemic < 0.1 and aleatoric < 0.2
  | 'MODEL_UNCERTAIN'               // ⚠️ High uncertainty — treat prediction with caution
  | 'MODEL_DRIFTING'                // ⚠️ Distribution shift detected; retraining advised
  | 'MODEL_ADVERSARIAL_BLIND'       // 🔴 Input resembles adversarial sample (FGSM/PGD pattern)
  | 'MODEL_BIAS_EXPLOIT';           // 🔴 Input deliberately targets known training bias
```

### 4.5.5 Safety Intent — Extension of Existing Module

> **NeoFlame context:** Input from `server/complianceEngine.ts` + `server/soarEngine.ts` + `server/digitalTwin.ts`.

```typescript
// packages/intent-safety/src/types.ts

export interface SafetyIntent extends BaseIntent {
  module: 'safety';
  intent: SafetyIntentLabel;

  safetyFunctionId: string;
  silLevel: 1 | 2 | 3;             // IEC 61508 Safety Integrity Level
  iecStandard: 'IEC_62443' | 'IEC_61508' | 'NIST_800_82';

  // Physical process deviation
  processDeviation: {
    parameter: string;              // e.g. "LIT101" (level indicator transmitter)
    actualValue: number;
    safeRange: [number, number];    // [min, max]
    deviationPercent: number;
    trendDirection: 'rising' | 'falling' | 'stable';
  };
}

export type SafetyIntentLabel =
  | 'SAFETY_NORMAL'                 // ✅ All parameters within safe operating range
  | 'SAFETY_DEGRADED_ACCEPTABLE'    // ⚠️ Warning zone; within SIL tolerance
  | 'SAFETY_DEGRADED_CRITICAL'      // 🔴 Approaching safety limit — immediate operator attention
  | 'SAFETY_BYPASS_DETECTED'        // 🔴 Safety function inhibited without authorization
  | 'SAFETY_CYPHER_ATTACK'          // 🔴 Safety system under coordinated cyber attack
  | 'SAFETY_STUXNET_PATTERN';       // 🔴 Multi-axis simultaneous parameter manipulation
```

---

## 4.6 Unified Context Engine (UCE)

### 4.6.1 Responsibilities

| # | Responsibility | Input | Output |
|---|---------------|-------|--------|
| 1 | Collect intent streams | Module engines (Observable) | `BaseIntent[]` |
| 2 | Temporal correlation | `Intent[]` + 30 s sliding window | `CorrelatedIntent[]` |
| 3 | Causal correlation | Communication graph (otDeviceRegistry) | `CausalChain[]` |
| 4 | Topological correlation | Purdue Model level assignments | `TopologicalPattern[]` |
| 5 | Unified intent synthesis | `CorrelatedIntent[]` | `UnifiedIntent` |
| 6 | Hermes dispatch | `UnifiedIntent` | `HermesPrompt` (as Future) |
| 7 | Persistence | `UnifiedIntent` | `intent_logs` + `unified_intents` tables |

### 4.6.2 UCE Interface

```typescript
// packages/intent-unified/src/engine.ts

export interface UnifiedContextEngine {
  // Module registration — each IntentEngine subscribes here
  register(module: IntentModule, stream: Observable<BaseIntent>): void;
  unregister(module: IntentModule): void;

  // Pull-mode analysis over a time window
  analyze(window: TimeWindow): Future<UnifiedIntent>;

  // Push-mode: real-time stream of unified intents
  analyzeRealtime(): Observable<UnifiedIntent>;

  // Explainability
  explain(unifiedIntentId: string): Future<UnifiedExplanation>;

  // Historical context for Hermes
  history(query: HistoryQuery): Future<UnifiedIntent[]>;
}

export interface UnifiedIntent {
  id: string;
  timestamp: number;
  windowStartMs: number;
  windowEndMs: number;

  // Per-module intents (undefined if module produced none in window)
  intents: {
    traffic?: TrafficIntent;
    asset?: AssetIntent;
    user?: UserIntent;
    model?: ModelIntent;
    safety?: SafetyIntent;
  };

  // Correlations discovered by UCE
  correlations: IntentCorrelation[];

  // Unified assessment
  unifiedRiskScore: number;                       // 0.0 – 1.0 weighted composite
  unifiedIntent: 'BENIGN' | 'SUSPICIOUS' | 'MALICIOUS' | 'CRITICAL';

  // Hermes-ready output
  recommendedActions: RecommendedAction[];
  hermesPrompt: string;           // Pre-built and validated; ready to send
  operatorSummary: string;        // 2–3 sentences; human-readable
}

export interface IntentCorrelation {
  type: 'TEMPORAL' | 'CAUSAL' | 'TOPOLOGICAL' | 'SEMANTIC';
  score: number;                  // 0.0 – 1.0
  explanation: string;            // e.g. "Traffic SETPOINT_MANIPULATION correlated with Safety DEGRADED_CRITICAL on LIT101 within 12 seconds"
  involvedModules: IntentModule[];
  temporalGapMs?: number;         // Set for TEMPORAL correlations
}

export interface RecommendedAction {
  action: string;
  priority: 'IMMEDIATE' | 'HIGH' | 'MEDIUM' | 'LOW';
  confidence: number;
  sourceModule: IntentModule | 'hermes' | 'uce';
  requiresHumanApproval: boolean; // Always true for irreversible actions (G5)
}
```

### 4.6.3 Correlation Algorithms

**Temporal:** 30 s sliding window (configurable via `UCE_WINDOW_MS` env). If two malicious intents from different modules appear within the window → `score = 1 - (gapMs / windowMs)`.

**Causal:** Uses the communication graph from `otDeviceRegistry.ts`. If asset A emits `ASSET_COMPROMISED_BEACON` and asset B subsequently receives `LATERAL_MOVEMENT` traffic from A → causal chain with `score = 0.9`.

**Topological:** Based on Purdue Model levels (Level 0–4). A communication from Level 3 directly to Level 1 that bypasses Level 2 conduits = topological anomaly; `score = 0.85`.

**Semantic:** Cosine similarity between `explanation` string embeddings. If two intents from different modules describe the same type of action → `score = cosine_sim(embed(A), embed(B))`.

---

## 4.7 Hermes Integration

### 4.7.1 Prompt Template

```typescript
// packages/intent-unified/src/hermes-prompt.ts

export const HERMES_UNIFIED_INTENT_PROMPT = `
You are Hermes, the NeoFlame OT Security Copilot.
Analyze the following UnifiedIntent generated by the NIA layer:

=== UNIFIED INTENT ===
{unifiedIntentJson}

=== OPERATIONAL CONTEXT ===
- Site: {siteName}
- Time: {timestamp}
- Active Safety Functions: {safetyFunctions}
- Operator Language: {language}  (EN / RO / DE)

=== YOUR TASKS ===
1. Incident Summary        (2–3 sentences for the operator): what, when, where.
2. Cross-Module Analysis   : why do the correlations between modules matter?
3. Immediate Actions       (prioritized, with confidence):
   Format: "ACTION [PRIORITY] (confidence: X%) — rationale"
4. Investigation Leads     : what to verify next.
5. Preliminary Incident Report: IEC 62443 compliant, one paragraph.

=== CONSTRAINTS ===
- Reference exact asset IDs, user IDs, register addresses — never be generic.
- Prioritize: SAFETY > SECURITY > AVAILABILITY.
- If model intent is MODEL_UNCERTAIN, explicitly state uncertainty and recommend escalation.
- Never recommend irreversible actions without explicit operator confirmation.
- Respond in: {language}
`;
```

### 4.7.2 Hermes Receives a Future, Not Direct Data

```typescript
// server/hermesRoutes.ts — proposed modification

class HermesCopilot {
  /**
   * Receives Future<UnifiedIntent> — never UnifiedIntent directly.
   * This preserves the async contract of the NIA layer.
   */
  async processUnifiedIntent(
    future: Future<UnifiedIntent>
  ): Promise<HermesResponse> {
    // Surface progress to operator immediately
    notifyOperator('Hermes: waiting for intent analysis...');
    future.onProgress = (p) => notifyOperator(`Hermes: intent analysis ${p}% complete`);

    // Await UCE resolution
    const unified = await future;

    notifyOperator('Hermes: generating response...');

    // LLM call via Ollama — hermes3:8b, ~1–2 s
    return this.llm.generate(
      buildHermesPrompt(HERMES_UNIFIED_INTENT_PROMPT, unified)
    );
  }
}
```

---

## 4.8 Implementation Plan

### Phase 1 — Foundation (Sprints 1–2, 2 weeks)

| Task | Owner | Output | Acceptance Criteria |
|------|-------|--------|---------------------|
| Create `packages/intent-core` | @iaki1206 | `BaseIntent`, `IntentFuture`, `IntentEngine` | Unit tests pass, types compile |
| Refactor `intent-traffic` | @iaki1206 | `TrafficIntent` engine wrapping TRK25 | TRK25 score → typed `TrafficIntent` |
| UCE skeleton | @iaki1206 | `UnifiedContextEngine` interface + stub impl | Interface compiles; stub returns mock |
| DB schema migration | @iaki1206 | `intent_logs`, `intent_correlations`, `unified_intents` | `pnpm db:push` succeeds |

**New Database Tables (Drizzle schema):**

```sql
-- All generated intents
CREATE TABLE intent_logs (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  module            TEXT        NOT NULL,   -- 'traffic' | 'asset' | 'user' | 'model' | 'safety'
  intent            TEXT        NOT NULL,   -- e.g. 'SETPOINT_MANIPULATION'
  confidence        REAL        NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  evidence          JSONB       NOT NULL,
  explanation       TEXT        NOT NULL,
  tier              TEXT        NOT NULL,   -- 'rule' | 'ml' | 'hybrid' | 'manual'
  version           TEXT        NOT NULL,
  context_snapshot  JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- UCE correlation results
CREATE TABLE intent_correlations (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  unified_intent_id UUID        NOT NULL REFERENCES unified_intents(id),
  type              TEXT        NOT NULL,   -- 'TEMPORAL' | 'CAUSAL' | 'TOPOLOGICAL' | 'SEMANTIC'
  score             REAL        NOT NULL CHECK (score BETWEEN 0 AND 1),
  explanation       TEXT        NOT NULL,
  involved_modules  TEXT[]      NOT NULL,
  temporal_gap_ms   INTEGER,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- UCE unified intent output
CREATE TABLE unified_intents (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  window_start_ms       BIGINT      NOT NULL,
  window_end_ms         BIGINT      NOT NULL,
  intents               JSONB       NOT NULL,
  correlations          JSONB       NOT NULL,
  unified_risk_score    REAL        NOT NULL CHECK (unified_risk_score BETWEEN 0 AND 1),
  unified_intent        TEXT        NOT NULL,   -- 'BENIGN' | 'SUSPICIOUS' | 'MALICIOUS' | 'CRITICAL'
  recommended_actions   JSONB,
  hermes_prompt         TEXT,
  operator_summary      TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_intent_logs_module      ON intent_logs (module, created_at DESC);
CREATE INDEX idx_intent_logs_intent      ON intent_logs (intent, created_at DESC);
CREATE INDEX idx_unified_intents_risk    ON unified_intents (unified_risk_score DESC);
CREATE INDEX idx_unified_intents_window  ON unified_intents (window_start_ms, window_end_ms);
```

### Phase 2 — Module Engines (Sprints 3–5, 3 weeks)

| Task | Owner | Input Sources | Output |
|------|-------|--------------|--------|
| `packages/intent-asset` | TBD | `otDeviceRegistry.ts`, `baselineLearning.ts` | `AssetIntentEngine` |
| `packages/intent-user` | TBD | `rbac.ts`, `auditTrail.ts`, `humanFeedback.ts` | `UserIntentEngine` |
| `packages/intent-model` | TBD | `modelRegistry.ts`, `driftDetector.ts`, `adversarialService.ts` | `ModelIntentEngine` |
| `packages/intent-safety` | TBD | `complianceEngine.ts`, `soarEngine.ts`, `digitalTwin.ts` | `SafetyIntentEngine` |

### Phase 3 — Correlation & UI (Sprints 6–7, 2 weeks)

| Task | Owner | Output |
|------|-------|--------|
| UCE correlation algorithms | @iaki1206 | Temporal, causal, topological, semantic implementations |
| Intent Center UI `/intent-center` | TBD | Real-time intent feed dashboard |
| Hermes integration update | @iaki1206 | `processUnifiedIntent`, updated prompt template |
| WebSocket intent stream | @iaki1206 | `Observable<UnifiedIntent>` pushed to clients |

### Phase 4 — Validation (Sprint 8, 1 week)

| Task | Owner | Output |
|------|-------|--------|
| 10 multi-vector attack scenarios | TBD | Documented test cases + replay scripts |
| Performance profiling | @iaki1206 | < 100 ms P95 end-to-end confirmed |
| OpenAPI spec update | @iaki1206 | `server/openApiSpec.ts` with NIA endpoints |
| Documentation update | @iaki1206 | `docs/CODE_WIKI.md` NIA section |

---

## 4.9 Open Questions

These questions must be decided by the team before Sprint 1 begins.

| # | Question | Proposed Answer | Decision Required By |
|---|----------|----------------|---------------------|
| **Q1** | **Future cancellation** — what do we do with partial data generated before `.cancel()`? | Log as `cancelled_intent` with `progress` snapshot | 2026-06-22 |
| **Q2** | **Intent versioning** — how do we migrate if a `TrafficIntentLabel` is renamed? | Semantic versioning on `IntentEngine.version` + label mapping table | 2026-06-22 |
| **Q3** | **Multi-tenant** — does NIA work in a future SaaS context? | Per-tenant UCE instance; shared DB schema with `tenant_id` column | 2026-06-22 |
| **Q4** | **Intent retention** — how long do we keep `intent_logs`? | 90 days hot (PostgreSQL), 2 years cold (S3 object storage) | 2026-06-22 |
| **Q5** | **Single vs. stream** — Promise or Observable for real-time intent feed? | `IntentFuture` for single analysis; `Observable` for continuous feed | 2026-06-22 |
| **Q6** | **UCE window size** — fixed 30 s or site-configurable? | Configurable via `UCE_WINDOW_MS` env var; default `30000` | 2026-06-22 |
| **Q7** | **Hermes autonomy** — can Hermes execute a `RecommendedAction` without approval? | NO for irreversible actions; YES for notifications and logging | 2026-06-22 |

---

## 4.10 Appendix: Future Deep Dive

### Comparison: Promise vs. IntentFuture vs. Observable

| Concept | Resolves | Values emitted | Cancellable | Progress | NIA Usage |
|---------|----------|---------------|-------------|---------|-----------|
| **Promise** | Once | 1 | ❌ | ❌ | Internal (LLM calls) |
| **IntentFuture** | Once | 1 | ✅ | ✅ (0–100) | Single intent analysis |
| **Observable** | Continuously | ∞ | ✅ | N/A | UCE real-time stream |
| **async/await** | Once | 1 | ❌ | ❌ | Internal Hermes await |

### Why This Matters for OT — Determinism Context

OT protocols (Modbus, S7, DNP3) operate on deterministic scan cycles, sometimes sub-10 ms. A PLC can generate > 1,000 tagged packets per second during a process perturbation. Without `IntentFuture`:

- The NeoFlame UI **freezes** during GNN inference (jank > 100 ms is perceptible)
- New alerts are **dropped** into a blocked processing queue
- The operator loses visibility **exactly** when situational awareness matters most

### Complete React Usage Example

```typescript
// client/src/pages/IntentCenter.tsx

function PacketInspector({ packetId }: { packetId: string }) {
  const [intent, setIntent]   = useState<TrafficIntent | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus]   = useState<'idle' | 'analyzing' | 'done' | 'error'>('idle');

  useEffect(() => {
    setStatus('analyzing');
    setProgress(0);

    // 1. Create the future — returns immediately
    const future = trafficIntentEngine.analyze({ packetId });

    // 2. Wire up progress reporting (rule phase 0–30%, ML phase 30–90%, synthesis 90–100%)
    future.onProgress = (p) => setProgress(p);

    // 3. Handle resolution
    future
      .then((result) => {
        setIntent(result);
        setStatus('done');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setStatus('error');
          console.error('[NIA] Intent analysis failed:', err);
        }
      });

    // 4. Cleanup on unmount — cancel if still pending
    return () => {
      if (future.status === 'pending') {
        future.cancel();
        logCancelledIntent({ packetId, progressAtCancel: future.progress });
      }
    };
  }, [packetId]);

  return (
    <div className="intent-inspector">
      {status === 'analyzing' && (
        <ProgressBar value={progress} label={`Analyzing intent... ${progress}%`} />
      )}
      {status === 'done' && intent && (
        <IntentCard
          intent={intent}
          onEscalate={() => sendToHermes(intent)}
        />
      )}
      {status === 'error' && (
        <ErrorAlert message="Intent analysis failed — manual review required" />
      )}
    </div>
  );
}
```

---

## 5. Conclusion & Next Steps

**NIA transforms NeoFlame** from a platform that sees *what* is happening in the ICS, into one that understands *why* — and communicates that to the operator through Hermes in natural language, backed by structured evidence and prioritized recommended actions.

| Action | Responsible | Deadline |
|--------|-------------|----------|
| Review RFC-001 | Entire team | **2026-06-21** |
| Decision: ACCEPT / REJECT / MODIFY | @iaki1206 (lead) | **2026-06-22** |
| Create branch `feature/intent-architecture` | @iaki1206 | **2026-06-23** |
| Sprint 1 kickoff | Team | **2026-06-24** |
| Phase 1 completion | @iaki1206 | **2026-07-07** |

---

**Vote required:** 2/3 approvals to ACCEPT.

```
[ ] @reviewer1 — PENDING
[ ] @reviewer2 — PENDING
[ ] @reviewer3 — PENDING
```

---

*RFC-001 — NeoFlame Intent Architecture v0.1 | Author: Cristian Iacob | 2026-06-14*  
*"Data tells you WHAT happened. Intent tells you WHY."*
