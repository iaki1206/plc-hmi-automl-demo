# NeoFlame Code Wiki

This document explains the code structure of the `plc-hmi-automl-demo` repository, with primary focus on the main NeoFlame application that runs from the repository root.

## Scope

The repository contains several substantial codebases:

- The main product is the root full-stack TypeScript application.
- `hermes-agent/` is an embedded standalone agent platform with its own Python and JavaScript runtimes.
- `neoagent/` and `neoflame-ltr-mf/` look like adjacent experiments or support services rather than the primary web application.

Unless stated otherwise, this wiki describes the root application composed of:

- Frontend: [`client/`](../client)
- Backend: [`server/`](../server)
- Shared contracts: [`shared/`](../shared)
- Database schema and migrations: [`drizzle/`](../drizzle)
- Operations and seed utilities: [`scripts/`](../scripts)

## System Summary

NeoFlame is an OT/ICS cybersecurity platform that combines:

- A React single-page application for dashboards, dataset workflows, OT topology, incident response, and Hermes AI views.
- An Express server that hosts the UI in production, exposes a tRPC API, provides selected REST endpoints, and manages WebSocket channels.
- A MySQL database accessed through Drizzle ORM.
- Background jobs for baselines, ingestion recovery, threat-intel sync, feature materialization, drift detection, and memory extraction.
- Optional local AI integrations through Ollama and Qdrant for Hermes chat and semantic memory.

At runtime, the application behaves like a monolith: the frontend calls the backend through `/api/trpc`, specialized REST endpoints, and WebSockets, while the backend coordinates persistence, dataset parsing, OT telemetry, and AI-related services.

## Architecture Overview

```mermaid
flowchart TD
    UI[React SPA\nclient/src] -->|tRPC| TRPC[appRouter\nserver/routers.ts]
    UI -->|REST| REST[Express REST endpoints\n/api/ingest, /api/hermes]
    UI -->|WebSocket| WS[wsProgress.ts\n/api/ws, /ws/progress, /api/ws/plc]

    TRPC --> CORE[Core server runtime\nserver/_core]
    REST --> CORE
    WS --> CORE

    CORE --> DB[Drizzle ORM + MySQL\nserver/db.ts + drizzle/schema.ts]
    CORE --> JOBS[Scheduled jobs\nserver/scheduledJobs.ts]
    CORE --> OT[OT services\nscanner, PLC, topology, risk scoring]
    CORE --> ML[ML and analytics\ningestion, datasets, evaluation, ensemble]
    CORE --> HERMES[Hermes + memory\nLLM, alerts, Qdrant]

    JOBS --> DB
    JOBS --> OT
    JOBS --> ML
    JOBS --> HERMES
```

## Repository Map

| Path | Responsibility |
| --- | --- |
| [`client/`](../client) | React frontend, routing, page composition, shared UI, frontend hooks |
| [`server/`](../server) | Express runtime, tRPC router, domain services, ingestion, WebSockets, background jobs |
| [`shared/`](../shared) | Shared constants and type exports used across client and server |
| [`drizzle/`](../drizzle) | Drizzle schema, relations, and SQL migration history |
| [`docs/`](./) | Architecture notes, deployment docs, research writeups, and this wiki |
| [`scripts/`](../scripts) | Seeding, paper generation, dataset import, training, and deployment helpers |
| [`docker/`](../docker) | Supporting images and configuration such as Mosquitto and dataset import |
| [`tests/`](../tests) | End-to-end and integration-style test coverage |
| [`hermes-agent/`](../hermes-agent) | Separate embedded agent platform, not the main web app runtime |

## Main Runtime Entry Points

### Frontend Entry

- [`client/src/main.tsx`](../client/src/main.tsx) creates the React root.
- It configures:
  - a shared React Query `QueryClient`
  - a tRPC client pointed at `/api/trpc`
  - retry behavior for transient network errors
  - automatic redirect to `/login` on unauthorized tRPC responses

### Frontend App Shell

- [`client/src/App.tsx`](../client/src/App.tsx) composes the application providers and route tree.
- The provider stack is:
  - `ErrorBoundary`
  - `ThemeProvider`
  - `ReportProvider`
  - `OperationModeProvider`
  - `TooltipProvider`
  - `Toaster`
- Routing is handled with `wouter`, and most pages are lazily imported.
- [`client/src/components/Layout.tsx`](../client/src/components/Layout.tsx) provides the persistent shell, grouped navigation, header widgets, live status, logout, and dashboard WebSocket subscription.

### Backend Entry

- [`server/_core/index.ts`](../server/_core/index.ts) is the real backend bootstrap file used by `pnpm dev` and the production build.
- It is responsible for:
  - loading environment variables
  - configuring security middleware (`helmet`, CORS, rate limiting)
  - mounting `/api/trpc`
  - mounting ingestion routes and Hermes REST routes
  - initializing WebSocket channels
  - exposing `/health` and `/metrics`
  - starting scheduled jobs and PLC collection
  - serving Vite in development and static assets in production

### Shared Contracts

- [`shared/const.ts`](../shared/const.ts) exposes the session cookie name and common auth error messages.
- [`shared/types.ts`](../shared/types.ts) re-exports the Drizzle schema types and shared error definitions.

## Frontend Architecture

### Frontend Structure

| Area | Primary files | Responsibility |
| --- | --- | --- |
| App bootstrap | [`main.tsx`](../client/src/main.tsx), [`App.tsx`](../client/src/App.tsx) | Provider composition, API client wiring, route registration |
| Shell and navigation | [`components/Layout.tsx`](../client/src/components/Layout.tsx) | Sidebar, grouped navigation, top bar, global live indicators |
| UI primitives | [`components/ui/`](../client/src/components/ui) | Reusable Radix/shadcn-style controls and wrappers |
| Domain components | [`components/`](../client/src/components) | Charts, visualizations, drill-down panels, topology views, whiteboard |
| Page modules | [`pages/`](../client/src/pages) | Route-level feature screens |
| Context and state | [`contexts/`](../client/src/contexts), [`hooks/`](../client/src/hooks) | Theme, report state, operation mode, telemetry, responsive helpers |
| API binding | [`lib/trpc.ts`](../client/src/lib/trpc.ts) | Typed tRPC hook factory |
| Hermes demo state | [`hermes/`](../client/src/hermes) | Local pub/sub style state used by some Hermes-related UX flows |

### Route Design

The route map in [`client/src/App.tsx`](../client/src/App.tsx) is feature-oriented rather than nested by domain folder. Major route clusters include:

- Operations and monitoring:
  - `/`
  - `/traffic`
  - `/assets`
  - `/incidents`
  - `/ot-discovery`
  - `/ot-topology`
  - `/process-safety`
- Data and ML:
  - `/automl`
  - `/experiments`
  - `/dataset-loader`
  - `/data-library`
  - `/data-ingestion`
  - `/evaluation`
  - `/ablation`
  - `/transfer-learning`
  - `/sensitivity`
- Hermes and research:
  - `/hermes`
  - `/hermes/memory`
  - `/hermes/logs`
  - `/research`
  - `/whitepaper`
  - `/documentation`
- Governance and security:
  - `/compliance`
  - `/audit`
  - `/zero-trust`
  - `/astraea-dpi`

### Frontend Data Flow

The main frontend flow is:

```text
Page/Component
  -> trpc.*.useQuery/useMutation
  -> React Query cache
  -> /api/trpc
  -> server appRouter
  -> db/service modules
```

Additional transport paths:

- `/api/ws` updates live dashboard threat counts.
- `/ws/progress` streams dataset ingestion and parsing progress.
- `/api/ws/plc` streams PLC telemetry and accepts safety commands.
- A few pages use direct `fetch` calls for specialized routes outside the main tRPC surface.

### Important Frontend Modules

#### App and Shell

- [`client/src/main.tsx`](../client/src/main.tsx)
  - Builds the shared query client.
  - Configures tRPC HTTP batching.
  - Detects transient transport failures and retries them.
  - Redirects unauthorized users to the login screen.
- [`client/src/App.tsx`](../client/src/App.tsx)
  - Registers all major route components.
  - Wraps the app in global providers.
  - Mounts the global Hermes chat UI.
- [`client/src/components/Layout.tsx`](../client/src/components/Layout.tsx)
  - Defines the navigation taxonomy used across the product.
  - Reads dashboard stats and Hermes status via tRPC.
  - Maintains a dashboard WebSocket connection to invalidate incident-related queries when live counts change.

#### Frontend State and Hooks

- [`client/src/_core/hooks/useAuth.ts`](../client/src/_core/hooks/useAuth.ts)
  - Wraps authentication-related tRPC calls.
  - Centralizes current-user loading and logout behavior.
- [`client/src/hooks/useOperationMode.tsx`](../client/src/hooks/useOperationMode.tsx)
  - Stores the active mode (`live`, `hai`, `swat`).
  - Synchronizes the current mode into the URL query string.
- [`client/src/hooks/usePlcTelemetry.ts`](../client/src/hooks/usePlcTelemetry.ts)
  - Opens the `/api/ws/plc` socket.
  - Maintains latest PLC snapshots and a bounded history buffer.
  - Exposes `sendSafetyCommand()` for bidirectional PLC control messages.
- [`client/src/hooks/useAssets.tsx`](../client/src/hooks/useAssets.tsx)
  - Builds derived asset views based on the selected operation mode.
- [`client/src/contexts/ThemeContext.tsx`](../client/src/contexts/ThemeContext.tsx)
  - Controls dark theme state.
- [`client/src/contexts/ReportContext.tsx`](../client/src/contexts/ReportContext.tsx)
  - Stores generated report data client-side.

#### Representative Route Modules

- [`client/src/pages/Home.tsx`](../client/src/pages/Home.tsx)
  - Aggregates multiple data sources into the main operational dashboard.
  - Mixes auth state, tRPC queries, operation mode state, and PLC telemetry.
- [`client/src/pages/AutoML.tsx`](../client/src/pages/AutoML.tsx)
  - Presents training workflows and model experimentation UX.
- [`client/src/pages/DataIngestion.tsx`](../client/src/pages/DataIngestion.tsx)
  - Drives dataset upload and parsing feedback.
- [`client/src/pages/OtDiscovery.tsx`](../client/src/pages/OtDiscovery.tsx)
  - Triggers safe OT discovery and inspection workflows.
- [`client/src/pages/Hermes.tsx`](../client/src/pages/Hermes.tsx)
  - Hosts the Hermes UI state, status, and interaction patterns.
- [`client/src/pages/Reports.tsx`](../client/src/pages/Reports.tsx)
  - Presents generated reports and reporting operations.
- [`client/src/pages/Settings.tsx`](../client/src/pages/Settings.tsx)
  - Configures thresholds and system behavior.

### Frontend Dependency Notes

- The frontend depends heavily on:
  - React
  - React Query
  - tRPC
  - `wouter`
  - Radix UI components
  - Tailwind styling utilities
- The frontend is intentionally thin on business logic; most domain logic lives on the server and is consumed through typed endpoints or WebSockets.

## Backend Architecture

### Backend Structure

| Area | Primary files | Responsibility |
| --- | --- | --- |
| Core runtime | [`server/_core/`](../server/_core) | Server bootstrap, env parsing, auth context, tRPC base procedures, Vite integration |
| API aggregation | [`server/routers.ts`](../server/routers.ts) | Main tRPC surface that composes feature routers and inline domains |
| Persistence hub | [`server/db.ts`](../server/db.ts) | Drizzle connection and most CRUD/aggregation helpers |
| Ingestion | [`server/ingestion.ts`](../server/ingestion.ts), [`server/ingestionRoutes.ts`](../server/ingestionRoutes.ts) | File upload, parsing, feature extraction, persistence |
| OT and scanning | [`server/scannerRouter.ts`](../server/scannerRouter.ts), [`server/plcS7Service.ts`](../server/plcS7Service.ts), [`server/plcCollector.ts`](../server/plcCollector.ts) | OT discovery, PLC telemetry, topology updates, safe command execution |
| ML and analytics | [`server/datasetService.ts`](../server/datasetService.ts), [`server/evaluationMetrics.ts`](../server/evaluationMetrics.ts), [`server/adaptive/ensembleEngine.ts`](../server/adaptive/ensembleEngine.ts) | Dataset mapping, scoring, evaluation, adaptive detection |
| Hermes | [`server/hermesRouter.ts`](../server/hermesRouter.ts), [`server/hermesRoutes.ts`](../server/hermesRoutes.ts), [`server/memory/`](../server/memory) | Chat, agent endpoints, alerting, semantic memory |
| Background orchestration | [`server/scheduledJobs.ts`](../server/scheduledJobs.ts) | Periodic jobs, recovery, feature materialization, drift detection |
| Realtime transport | [`server/wsProgress.ts`](../server/wsProgress.ts) | WebSocket upgrade handling and broadcast channels |

### Core Server Layer

#### Environment and startup

- [`server/_core/env.ts`](../server/_core/env.ts) parses runtime configuration and provides typed access to the environment.
- [`server/_core/index.ts`](../server/_core/index.ts) is the process entrypoint.

#### tRPC context and authorization

- [`server/_core/context.ts`](../server/_core/context.ts)
  - reads the session cookie
  - verifies it through `sdk.verifySession()`
  - resolves the logged-in user from the database
- [`server/_core/trpc.ts`](../server/_core/trpc.ts)
  - defines `router`
  - defines `publicProcedure`, `protectedProcedure`, and `adminProcedure`
  - exposes `requirePerm()` for resource-level authorization checks
- [`server/rbac.ts`](../server/rbac.ts)
  - implements role- and action-based access control

### Main API Composition

[`server/routers.ts`](../server/routers.ts) is the central integration point of the backend.

It mounts top-level routers such as:

- `system`
- `scanner`
- `mlExperiments`
- `mlProvenance`
- `otSettings`
- `agenticAutoml`
- `datasetLibrary`

It also defines large inline router sections including:

- `audit`
- `compliance`
- `auth`
- `dashboard`
- `assets`
- `incidents`
- `reports`
- `traffic`
- `models`
- `automl`
- `experiments`
- `settings`
- `evaluation`
- `shap`
- `lime`
- `swat`
- `hai`
- `dataset`
- `adversarial`
- `ingestion`
- `provenance`
- `threatIntel`
- `edge`
- `research`
- `demo`
- `hermes`
- `hermesMemory`

This file acts as an application facade: route handlers are mostly thin orchestration layers over `db.ts` and specialized service modules.

### Key Backend Modules and Responsibilities

#### Persistence and aggregation

- [`server/db.ts`](../server/db.ts)
  - creates and caches the Drizzle/MySQL connection with `getDb()`
  - resolves users for auth with `getUserByOpenId()`
  - handles core CRUD for assets, incidents, logs, traffic, thresholds, experiments, and datasets
  - exposes dashboard aggregation helpers such as:
    - `getDashboardStats()`
    - `getDashboardTrafficMetrics()`
    - `getDashboardAnomalyTrend()`
    - `getDeepProtocolMetrics()`
  - stores OT topology and probe data through:
    - `createOtProbeReading()`
    - `upsertOtTopologyNode()`
    - `getOtTopologyNodes()`

#### Ingestion and dataset processing

- [`server/ingestionRoutes.ts`](../server/ingestionRoutes.ts)
  - registers file upload endpoints under `/api/ingest`
  - persists raw upload metadata and queues parsing work
- [`server/ingestion.ts`](../server/ingestion.ts)
  - parses CSV, JSON, PCAP, and PCAPNG-like inputs
  - normalizes records
  - derives protocol and anomaly metadata
  - persists parsed records through `parseAndPersistIngestedDataset()`
- [`server/datasetService.ts`](../server/datasetService.ts)
  - handles benchmark dataset parsing and mapping
  - supports datasets such as NSL-KDD, CICIDS2017, HAI, and SWaT-oriented flows
- [`server/datasetLibraryRouter.ts`](../server/datasetLibraryRouter.ts)
  - exposes dataset library listing, retrieval, and deletion operations

#### OT discovery, topology, and telemetry

- [`server/scannerRouter.ts`](../server/scannerRouter.ts)
  - wraps safe OT scan operations
  - exposes discovery sessions, device views, and scan status
- [`server/nmapScanner.ts`](../server/nmapScanner.ts)
  - supports lower-level scan execution
- [`server/otSafeScanner.ts`](../server/otSafeScanner.ts)
  - encapsulates safe OT-aware scanning behavior
- [`server/otRiskScoring.ts`](../server/otRiskScoring.ts)
  - scores discovered assets and findings
- [`server/plcS7Service.ts`](../server/plcS7Service.ts)
  - generates OT telemetry snapshots with `generateOtSnapshot()`
  - accepts live safety actions with `executeSafetyCommand()`
  - exposes configured PLC devices via `getConfiguredDevices()`
- [`server/plcCollector.ts`](../server/plcCollector.ts)
  - polls telemetry and broadcasts it over WebSockets

#### ML, evaluation, and adaptive detection

- [`server/adaptive/ensembleEngine.ts`](../server/adaptive/ensembleEngine.ts)
  - runs the adaptive anomaly pipeline
  - exposes:
    - `runEnsemble()`
    - `runEnsembleOnRecentTraffic()`
    - `ensureEnsembleColumns()`
    - `bootstrapEnsembleCalibration()`
- [`server/featureStore.ts`](../server/featureStore.ts)
  - manages feature materialization and cleanup for online/offline alignment
- [`server/driftDetector.ts`](../server/driftDetector.ts)
  - detects distribution drift and can trigger retraining behavior
- [`server/evaluationMetrics.ts`](../server/evaluationMetrics.ts)
  - computes evaluation metrics used by comparison and reporting flows
- [`server/adaptive/shapService.ts`](../server/adaptive/shapService.ts)
  - generates SHAP explainability data
- [`server/limeService.ts`](../server/limeService.ts)
  - provides LIME explainability helpers
- [`server/adversarialService.ts`](../server/adversarialService.ts)
  - covers adversarial robustness workflows
- [`server/automlRouter.ts`](../server/automlRouter.ts)
  - bridges the product to agentic AutoML code generation and detached jobs

#### Hermes, LLM, and memory

- [`server/hermesRouter.ts`](../server/hermesRouter.ts)
  - provides tRPC-facing Hermes UI operations such as chat, skills, and status
- [`server/hermesRoutes.ts`](../server/hermesRoutes.ts)
  - exposes REST endpoints for Hermes status, alerts, approvals, and OT ingest
- [`server/hermesNotifier.ts`](../server/hermesNotifier.ts)
  - pushes notifications and visitor/scan events outward
- [`server/memory/memoryExtractor.ts`](../server/memory/memoryExtractor.ts)
  - summarizes recent events into durable memory facts
- [`server/memory/qdrantClient.ts`](../server/memory/qdrantClient.ts)
  - initializes Qdrant
  - embeds text
  - stores and searches semantic memory facts
- [`server/hermesMemoryRouter.ts`](../server/hermesMemoryRouter.ts)
  - augments Hermes chat with semantic recall from Qdrant-backed memory

#### Reporting, compliance, and incident response

- [`server/reportGenerator.ts`](../server/reportGenerator.ts)
  - builds report payloads for the UI and downstream export
- [`server/pdfReportService.ts`](../server/pdfReportService.ts)
  - renders PDF reports
- [`server/dissertationPdfService.ts`](../server/dissertationPdfService.ts)
  - generates annex-style PDF artifacts
- [`server/complianceEngine.ts`](../server/complianceEngine.ts)
  - runs standards-aligned compliance assessment flows
- [`server/auditTrail.ts`](../server/auditTrail.ts)
  - maintains signed or verifiable audit history workflows
- [`server/soarEngine.ts`](../server/soarEngine.ts)
  - selects and executes response playbooks
- [`server/alertingService.ts`](../server/alertingService.ts)
  - sends alerts to channels such as email and third-party integrations

### Realtime Layer

[`server/wsProgress.ts`](../server/wsProgress.ts) manages three distinct channels:

- `/ws/progress`
  - per-dataset parsing and upload progress
- `/api/ws`
  - dashboard-wide events such as active threat counts
- `/api/ws/plc`
  - PLC telemetry snapshots and command acknowledgements

Key exported functions include:

- `initWebSocketServer()`
- `broadcastProgress()`
- `broadcastActiveThreats()`
- `broadcastDashboardStats()`
- `broadcastPlcTelemetry()`
- `getWsSubscriberCounts()`

### Background Jobs

[`server/scheduledJobs.ts`](../server/scheduledJobs.ts) centralizes recurring tasks and recovery behavior.

Major responsibilities:

- update baseline metrics
- fetch and sync threat intelligence
- purge old data according to retention policy
- recover stale ingestion and training tasks
- materialize features
- run ensemble inference on recent traffic
- run digital twin evaluation
- sync ICS raw data
- extract semantic memory facts for Hermes

This module is part of the runtime bootstrap and is started after the HTTP server begins listening.

## Database and Domain Model

### Database Access Pattern

The backend uses:

- Drizzle schema declarations in [`drizzle/schema.ts`](../drizzle/schema.ts)
- Drizzle migrations in [`drizzle/`](../drizzle)
- a centralized access layer in [`server/db.ts`](../server/db.ts)

This creates a hybrid pattern:

- database structure is strongly typed in the schema
- business access methods are mostly centralized in a single service file
- higher-level routers call those service functions instead of issuing SQL directly

### Important Tables

| Table | Purpose |
| --- | --- |
| `users` | Authentication identity, role, and audit PIN metadata |
| `system_settings` / `system_config` | Global configuration and tunables |
| `assets` | OT asset inventory, network identity, zone, and criticality |
| `incidents` | Detected threats, severity, status, and attribution |
| `incident_logs` | Timeline events attached to incidents |
| `traffic_logs` | Packet-derived traffic and anomaly records |
| `model_training` | Historical model training results |
| `trk25_features` | Extracted TRK25-style network feature vectors |
| `voltruptor_events` | Control-command or power-related attack event tracking |
| `automl_sessions` | AutoML run lifecycle, metrics, and artifacts |
| `experiments` / `experiment_runs` | ML experiment metadata and run linkage |
| `baseline_metrics` | Rolling normal-behavior baselines |
| `threshold_settings` | Module-specific alert thresholds |
| `purge_policies` | Data-retention controls |
| `datasets` / `hai_datasets` | Uploaded benchmark dataset metadata |
| `hai_attack_events` / `hai_sensor_readings` | HAI-specific event and visualization data |
| `ingested_datasets` | Uploaded raw file registry and parsing status |
| `research_notes` | Research and notebook-style persisted notes |

### Schema Design Observations

- The schema mixes classic CRUD entities with analytics-oriented tables.
- OT monitoring and ML experiment tracking are first-class citizens in the model.
- Some runtime services fall back to in-memory or mock behavior when the DB is unavailable, which helps local development but should be understood as a secondary mode.

## Dependency Relationships

### Module Dependency Graph

```mermaid
flowchart LR
    MAIN[client/src/main.tsx] --> APP[client/src/App.tsx]
    APP --> LAYOUT[components/Layout.tsx]
    APP --> TRPC_CLIENT[lib/trpc.ts]

    TRPC_CLIENT --> API[/api/trpc]
    API --> APP_ROUTER[server/routers.ts]
    APP_ROUTER --> CORE_TRPC[_core/trpc.ts]
    APP_ROUTER --> DB[server/db.ts]
    APP_ROUTER --> SERVICES[Feature services]

    SERVICES --> INGEST[ingestion.ts]
    SERVICES --> SCAN[scannerRouter.ts + scan services]
    SERVICES --> PLC[plcS7Service.ts]
    SERVICES --> HERMES[hermesRouter.ts + memory]
    SERVICES --> REPORTS[reportGenerator.ts + pdfReportService.ts]

    DB --> SCHEMA[drizzle/schema.ts]
    CORE[server/_core/index.ts] --> APP_ROUTER
    CORE --> REST[ingestionRoutes.ts + hermesRoutes.ts]
    CORE --> WS[wsProgress.ts]
    CORE --> JOBS[scheduledJobs.ts]
```

### Request and Processing Flows

#### 1. Standard UI data request

1. A page calls a tRPC React hook.
2. The request reaches `/api/trpc`.
3. `createContext()` resolves the user from the session cookie.
4. A router procedure calls `db.ts` helpers or a specialized service.
5. The server returns serialized data through tRPC and `superjson`.

#### 2. Dataset ingestion flow

1. The user uploads a file through the data ingestion UI.
2. [`server/ingestionRoutes.ts`](../server/ingestionRoutes.ts) stores file metadata and raw content references.
3. [`server/ingestion.ts`](../server/ingestion.ts) parses the content.
4. Parsed records are inserted into application tables.
5. [`server/wsProgress.ts`](../server/wsProgress.ts) broadcasts progress updates to subscribed clients.

#### 3. PLC telemetry flow

1. [`server/plcCollector.ts`](../server/plcCollector.ts) polls or synthesizes PLC snapshots.
2. [`server/plcS7Service.ts`](../server/plcS7Service.ts) produces the telemetry shape and safety behavior.
3. [`server/wsProgress.ts`](../server/wsProgress.ts) broadcasts snapshots to `/api/ws/plc`.
4. [`client/src/hooks/usePlcTelemetry.ts`](../client/src/hooks/usePlcTelemetry.ts) stores the latest snapshots and exposes command sending.

#### 4. Hermes memory flow

1. Scheduled extraction builds memory facts from recent anomalies or incidents.
2. Facts are embedded and stored in Qdrant by [`server/memory/qdrantClient.ts`](../server/memory/qdrantClient.ts).
3. [`server/hermesMemoryRouter.ts`](../server/hermesMemoryRouter.ts) retrieves semantically relevant memories for chat.
4. Hermes UI routes render the augmented conversation context.

## Running the Project

### Prerequisites

- Node.js 22+
- `pnpm` 10+
- MySQL 8.0+ for manual setup
- Docker Desktop 24+ for containerized setup
- Optional:
  - Ollama for local LLM features
  - Qdrant for semantic memory features

Primary references:

- [`package.json`](../package.json)
- [`README.md`](../README.md)
- [`LOCAL_SETUP.md`](../LOCAL_SETUP.md)
- [`docker-compose.yml`](../docker-compose.yml)

### Environment Variables

Minimum required variables:

```env
DATABASE_URL=mysql://neoflame:neoflame@localhost:3306/neoflame
JWT_SECRET=replace-with-a-long-random-secret
```

Important optional variables include:

- `VITE_APP_ID`
- `OAUTH_SERVER_URL`
- `OWNER_OPEN_ID`
- `ALLOW_INSECURE_NOAUTH`
- `BUILT_IN_FORGE_API_URL`
- `BUILT_IN_FORGE_API_KEY`
- `OLLAMA_BASE_URL`
- `HERMES_MODEL` or `OLLAMA_MODEL`

See:

- [`.env.example`](../.env.example)
- [`server/_core/env.ts`](../server/_core/env.ts)

### Common Commands

```bash
pnpm install
pnpm dev
pnpm dev:api
pnpm dev:ui
pnpm build
pnpm start
pnpm db:push
pnpm db:seed
pnpm test
pnpm check
```

### Manual local run

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` and `JWT_SECRET`.
3. Install dependencies with `pnpm install`.
4. Push the schema with `pnpm db:push`.
5. Start the app with `pnpm dev`.

Default ports:

- backend app: `http://localhost:3000`
- Vite UI when run separately: `http://localhost:5173`

### Docker run

1. Copy `.env.example` to `.env`.
2. Set at least `JWT_SECRET`.
3. Run `docker-compose up --build`.
4. On first boot, run `docker-compose exec app sh -c "pnpm db:push"`.

### Build and Deployment Notes

- `pnpm build` compiles the frontend with Vite and bundles the backend entrypoint with `esbuild`.
- `pnpm start` runs the compiled production server from `dist/index.js`.
- In development, the backend can host Vite middleware directly unless `SKIP_VITE_MIDDLEWARE=1` is set.
- Several GitHub Actions workflows under [`.github/workflows/`](../.github/workflows) handle CI, deployment, backup, and security checks.

## Testing Strategy

The repository mixes:

- Vitest unit and integration tests near backend and UI modules
- security-focused regression tests for sensitive endpoints
- Playwright-style end-to-end coverage under [`tests/`](../tests)

Representative examples:

- [`server/hermesRouter.test.ts`](../server/hermesRouter.test.ts)
- [`server/pdfReportService.test.ts`](../server/pdfReportService.test.ts)
- [`server/trafficRouter.test.ts`](../server/trafficRouter.test.ts)
- [`server/wsProgress.security.test.ts`](../server/wsProgress.security.test.ts)

## Embedded Subprojects

### `hermes-agent/`

`hermes-agent/` is large enough to be treated as its own repository:

- Python package and CLI
- separate Node workspaces
- desktop and TUI applications
- plugin and tool ecosystem

It is relevant to the NeoFlame story, but it is not the root web app's primary runtime path. Documentation for that subproject should live separately to avoid mixing two different architectures into one mental model.

### Other adjacent directories

- `neoagent/` and `neoflame-ltr-mf/` appear to hold supporting or experimental services.
- They are not required to understand the main React + Express + Drizzle application described above.

## Developer Orientation

If you are new to the repository, the fastest way to understand the live system is:

1. Read [`package.json`](../package.json) to see the actual entry commands.
2. Read [`server/_core/index.ts`](../server/_core/index.ts) to understand runtime composition.
3. Read [`server/routers.ts`](../server/routers.ts) to see the public API surface.
4. Read [`server/db.ts`](../server/db.ts) and [`drizzle/schema.ts`](../drizzle/schema.ts) to understand persistence.
5. Read [`client/src/main.tsx`](../client/src/main.tsx), [`client/src/App.tsx`](../client/src/App.tsx), and [`client/src/components/Layout.tsx`](../client/src/components/Layout.tsx) to understand frontend composition.
6. Follow one vertical slice such as:
   - dashboard: `Home.tsx` -> `dashboard.*` procedures -> `db.ts`
   - ingestion: `DataIngestion.tsx` -> `ingestionRoutes.ts` -> `ingestion.ts`
   - PLC telemetry: `usePlcTelemetry.ts` -> `wsProgress.ts` -> `plcCollector.ts` / `plcS7Service.ts`

## Summary

NeoFlame is best understood as a full-stack monolith with domain-specialized modules:

- React handles view composition and operator workflows.
- Express and tRPC expose the core API surface.
- `db.ts` and the Drizzle schema define the operational data backbone.
- Specialized services implement OT scanning, telemetry, ingestion, explainability, reporting, and Hermes AI workflows.
- WebSockets and scheduled jobs support the real-time and long-running parts of the platform.

That architectural split is the backbone for nearly every feature in the repository.
