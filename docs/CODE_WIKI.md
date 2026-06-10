# NeoFlame Code Wiki

## 1. Purpose and Scope

This document explains the structure of the repository from a code-navigation point of view.
It focuses on:

- the overall repository architecture
- responsibilities of the main modules
- important classes and functions
- dependency relationships between components
- how to run the main application and the embedded subprojects

The repository is not a single application. It is a workspace centered around the NeoFlame TypeScript platform, with several related but largely independent projects living beside it.

## 2. Repository at a Glance

### Primary application

The main application is the NeoFlame full-stack TypeScript app:

- `client/`: React frontend
- `server/`: Express + tRPC backend
- `shared/`: shared constants and types
- `drizzle/`: database schema and migrations
- `tests/`: Playwright end-to-end tests
- `scripts/`: operational and research utilities

### Secondary projects

The repository also contains three significant side projects:

- `hermes-agent/`: a self-contained AI agent platform with Python, CLI, MCP, gateway, TUI, and web surfaces
- `neoagent/`: a lightweight OT network probe that reports telemetry back to NeoFlame
- `neoflame-ltr-mf/`: a Python edge/gateway stack for adaptive telemetry handling, deception, TPM, firmware, and compliance workflows

### Supporting directories

- `docs/`: architecture, research, and deployment documentation
- `docker/`: container support files for dataset importers, MQTT, and updater components
- `paper/`: dissertation and LaTeX artifacts
- `patches/`: local package patches

## 3. Top-Level Architecture

### Main system flow

The primary runtime path of the main application is:

1. The browser loads the React application from `client/src/main.tsx`.
2. The client talks to the server through `tRPC` at `/api/trpc`.
3. The Express server in `server/_core/index.ts` mounts the `appRouter` and additional HTTP routes.
4. Domain logic is handled by routers and server services in `server/`.
5. Data persists through Drizzle ORM models defined in `drizzle/schema.ts`.
6. Background services enrich the system with ingestion, scheduling, PLC polling, live adapters, and memory extraction.

### Conceptual dependency chain

```text
Browser UI
  -> React pages/components/hooks
  -> tRPC client + React Query
  -> Express server
  -> tRPC routers / HTTP routes
  -> service modules in server/
  -> db.ts + drizzle/schema.ts
  -> MySQL

Background data producers
  -> scheduledJobs.ts
  -> plcCollector.ts
  -> ingestion.ts
  -> mqttAdapter.ts
  -> memoryExtractor.ts
  -> database and websocket notifications
```

### Repository shape

```text
NeoFlame 1.0/
  client/              React application
  server/              Express + tRPC backend
  shared/              shared TS constants/types
  drizzle/             schema + migrations
  tests/               Playwright tests
  scripts/             setup/research/build helpers
  docs/                documentation
  hermes-agent/        embedded AI agent platform
  neoagent/            OT probe agent
  neoflame-ltr-mf/     Python edge gateway
```

## 4. Main NeoFlame Application

### 4.1 Frontend architecture

The frontend is a React application served by Vite.

#### Main entrypoint

- `client/src/main.tsx`

Responsibilities:

- creates the shared `QueryClient`
- configures retry behavior for transient API/network failures
- creates the typed `tRPC` client
- wires `QueryClientProvider` and `trpc.Provider`

Important functions:

- `isJsonParseResponseError(error)`: detects malformed or truncated JSON API responses
- `isTransientNetworkError(error)`: classifies retryable network failures
- `redirectToLoginIfUnauthorized(error)`: redirects the browser to login when a `TRPCClientError` matches the unauthenticated constant

Design note:

The frontend is optimized for resilience. It treats network instability as expected, retries selectively, and centralizes auth failure handling near the client bootstrap layer.

#### App composition

- `client/src/App.tsx`

Responsibilities:

- wraps the app with UI and state providers
- defines the route table using `wouter`
- lazy-loads page modules
- injects global shells such as layout, toaster, tooltips, and the Hermes chat overlay

Key architectural decisions:

- page-level code splitting via `lazy(...)`
- layout applied at the router shell level
- cross-cutting concerns managed with providers:
  - `ThemeProvider`
  - `ReportProvider`
  - `OperationModeProvider`
  - `TooltipProvider`
  - `ErrorBoundary`

#### Frontend module responsibilities

- `client/src/components/`: reusable UI shells and widgets
- `client/src/components/ui/`: shared design-system primitives, mostly Radix-based
- `client/src/pages/`: route-level feature pages
- `client/src/hooks/`: client behavior helpers
- `client/src/contexts/`: provider-driven app state
- `client/src/lib/`: API and utility helpers such as `trpc.ts`
- `client/src/hermes/`: Hermes-specific frontend helpers

#### Feature organization

The page list shows that the client is organized by product capability rather than by strict technical layers. Major feature areas include:

- dashboard and operational monitoring
- assets and incidents
- traffic and OT topology
- data ingestion and dataset tooling
- AutoML, experiments, evaluation, and explainability
- compliance, audit, research, and documentation
- Hermes chat, memory, and logs

This means the client behaves like a feature-rich console rather than a small CRUD application.

### 4.2 Backend architecture

The backend is an Express server with a large aggregated `tRPC` router and several background subsystems.

#### Main entrypoint

- `server/_core/index.ts`

Responsibilities:

- validates startup preconditions
- initializes database-dependent bootstrap work
- configures security middleware with `helmet`, `cors`, and rate limiting
- mounts `tRPC` via `createExpressMiddleware`
- registers custom HTTP routes such as ingestion and Hermes routes
- starts websocket progress infrastructure
- starts background services such as scheduled jobs and PLC collection
- enables Vite middleware in development or static serving in production

Important functions:

- `startServer()`: the central runtime bootstrap for the backend
- `findAvailablePort(...)`: dev-oriented port discovery helper
- `getSameOrigin(req)`: derives same-origin values used in origin enforcement

Operational note:

The server mixes classic request/response APIs with continuous platform behavior such as scheduled jobs, websocket updates, and device polling.

#### API router aggregation

- `server/routers.ts`

`appRouter` is the main typed API boundary exposed to the frontend.

Major router groups include:

- `system`
- `scanner`
- `mlExperiments`
- `mlProvenance`
- `otSettings`
- `agenticAutoml`
- `datasetLibrary`
- `audit`
- `compliance`
- `auth`
- `dashboard`
- `assets`
- `incidents`
- `reports`
- `traffic`
- `models`
- `trk25`
- `voltRuptor`
- `automl`
- `experiments`
- `thresholds`
- `settings`
- `correlation`
- `evaluation`
- `shap`
- `lime`
- `swat`
- `hai`
- `dataset`
- `adversarial`
- `report`
- `haiDataset`
- `validation`
- `ingestion`
- `provenance`
- `threatIntel`
- `edge`
- `research`
- `hermesEdge`
- `dpi`
- `demo`

Interpretation:

The backend is organized as a domain-feature monolith. Instead of many microservices, the repository keeps most business capabilities inside one server process with a large internal module surface.

### 4.3 Persistence layer

#### Database schema

- `drizzle/schema.ts`

The Drizzle schema defines the data model of the main NeoFlame application.

Major table groups include:

- identity and configuration:
  - `users`
  - `systemSettings`
  - `systemConfig`
  - `thresholdSettings`
  - `deviceThresholdOverrides`
  - `purgePolicies`
- security operations:
  - `assets`
  - `incidents`
  - `incidentLogs`
  - `trafficLogs`
  - `threatIntelligence`
  - `auditTrail`
- ML and experiments:
  - `modelTraining`
  - `trk25Features`
  - `automlSessions`
  - `experiments`
  - `experimentRuns`
  - `baselineMetrics`
  - `mlExperiments`
  - `mlExperimentRuns`
  - `trainingProvenance`
- dataset and ingestion:
  - `datasets`
  - `haiDatasets`
  - `haiAttackEvents`
  - `haiSensorReadings`
  - `ingestedDatasets`
  - `ingestedRecords`
  - `researchNotes`
- OT discovery and compliance:
  - `otProbeReadings`
  - `otTopologyNodes`
  - `complianceReports`
  - `scanSessions`
  - `scannedDevices`
  - `safeScanSessions`
  - `safeScanDevices`
- Hermes memory:
  - `hermesSessions`
  - `hermesFacts`

This schema confirms that NeoFlame combines operations monitoring, OT asset management, ML workflows, ingestion pipelines, and Hermes memory inside one relational data model.

#### Database service hub

- `server/db.ts`

Responsibilities:

- lazily creates the Drizzle/MySQL connection
- provides a large set of query and mutation helpers
- returns fallback/offline demo data in some cases when the DB is unavailable
- acts as the central repository layer used by routers and services

Important functions:

- `getDb()`: creates and validates the connection pool on demand
- `upsertUser(user)`: merges auth identity into the user table
- `getUserByOpenId(openId)`: lookup helper for auth/session logic
- `getAllUsers()`: user listing helper

Design note:

`db.ts` is not a thin DAO file. It behaves as a broad service/repository layer that many other backend modules depend on.

### 4.4 Background and platform services

#### Scheduling and orchestration

- `server/scheduledJobs.ts`

Responsibilities:

- orchestrates recurring baseline updates
- syncs threat intelligence
- manages purge and recovery workflows
- starts feature materialization and live adapters
- triggers ensemble analysis on recent traffic
- runs digital twin and ICS raw data sync flows
- launches memory extraction in the background

Important functions:

- `initializeScheduledJobs()`: starts the recurring background jobs
- `cleanupScheduledJobs()`: stops them during shutdown
- `classifyIngestedDatasetRecovery(...)`: decides whether stale ingestion work should resume or fail
- `buildModelTrainingAutoCompleteUpdate(...)`: creates automatic failure metadata for stalled model training tasks

#### Ingestion pipeline

- `server/ingestion.ts`

Responsibilities:

- parses uploaded datasets and protocol artifacts
- transforms records into persistence-ready structures
- supports ingestion of files such as CSV, JSON, PCAP, and PCAPNG
- persists dataset metadata and records

Important function:

- `parseAndPersistIngestedDataset(...)`: key orchestration function that turns an uploaded dataset into stored records and metadata

#### Adaptive ensemble engine

- `server/adaptive/ensembleEngine.ts`

Responsibilities:

- calculates anomaly decisions from multiple detector layers
- combines signature rules, statistical heuristics, time-series logic, and an LSTM-style proxy
- applies device-aware threshold calibration
- supports periodic recalibration and scoring of recent traffic

Important types and functions:

- `FeatureVec`: canonical feature input for detectors
- `DetectorResult`: result contract for each detector
- `EnsembleResult`: final adaptive-layer decision
- `runEnsemble(...)`: combines detector outputs into a final anomaly result
- `runEnsembleOnRecentTraffic(...)`: scores recent traffic records
- `bootstrapEnsembleCalibration()`: initializes calibration at startup

The `ICS_SIGNATURES` rule set shows that the engine encodes OT-specific detection knowledge directly in code.

#### PLC polling

- `server/plcCollector.ts`

Responsibilities:

- starts and stops a recurring PLC collection loop
- feeds the application with device-oriented telemetry

Important functions:

- `startPlcCollector()`
- `stopPlcCollector()`

#### Memory extraction

- `server/memory/memoryExtractor.ts`

Responsibilities:

- analyzes recent incidents and anomalies
- uses Ollama-backed prompting to extract facts
- stores semantic memory in SQL and Qdrant

This connects operational events to the Hermes memory subsystem.

## 5. Responsibilities of Major NeoFlame Modules

### `client/`

Owns the user-facing console, route structure, visualizations, and typed API calls.

### `server/_core/`

Owns framework-level server concerns such as environment loading, context creation, cookies, email, Vite middleware integration, and startup composition.

### `server/routers.ts`

Owns the public application API surface consumed by the frontend.

### `server/db.ts`

Owns data access and many query-oriented business helpers.

### `server/adaptive/`

Owns adaptive anomaly scoring, threshold calibration, and model explanation logic.

### `server/memory/`

Owns extraction of reusable facts and long-lived context for Hermes memory.

### `server/ingestion*.ts`

Owns dataset import pipelines and related HTTP/API entrypoints.

### `server/plc*`, `server/mqtt*`, `server/ws*`

Own telemetry collection, live adapters, and real-time updates.

### `shared/`

Owns cross-runtime constants and type definitions used by both client and server.

### `drizzle/`

Owns the relational schema and migration history.

## 6. Key Classes and Functions Across the Repository

This section highlights the most important code navigation anchors.

### Main NeoFlame app

#### Client-side

- `client/src/main.tsx`
  - `isTransientNetworkError(...)`: retry classification for unstable transport conditions
  - `redirectToLoginIfUnauthorized(...)`: auth redirect behavior

- `client/src/App.tsx`
  - `Router()`: route table and lazy loading shell
  - `App()`: top-level provider composition

#### Server-side

- `server/_core/index.ts`
  - `startServer()`: full backend bootstrap sequence

- `server/routers.ts`
  - `appRouter`: typed API contract joining all feature routers

- `server/db.ts`
  - `getDb()`: lazy DB initialization
  - `upsertUser(...)`: auth/user synchronization

- `server/ingestion.ts`
  - `parseAndPersistIngestedDataset(...)`: ingestion orchestration

- `server/scheduledJobs.ts`
  - `initializeScheduledJobs()`: recurring work bootstrap
  - `cleanupScheduledJobs()`: recurring work shutdown

- `server/adaptive/ensembleEngine.ts`
  - `runEnsemble(...)`: multi-detector anomaly scoring
  - `runEnsembleOnRecentTraffic(...)`: traffic evaluation loop
  - `bootstrapEnsembleCalibration()`: startup calibration

- `server/plcCollector.ts`
  - `startPlcCollector()`
  - `stopPlcCollector()`

### Hermes Agent subproject

The `hermes-agent/` directory is effectively an embedded monorepo and should be treated as a standalone platform.

#### Core runtime

- `hermes-agent/run_agent.py`
  - `AIAgent`: core agent runtime class

- `hermes-agent/agent/agent_init.py`
  - `init_agent(...)`: assembles providers, plugins, tools, memory, and runtime options

- `hermes-agent/agent/conversation_loop.py`
  - `run_conversation(...)`: the main conversation execution loop

#### Tool and platform wiring

- `hermes-agent/toolsets.py`
  - `_HERMES_CORE_TOOLS`: base tool registry
  - `TOOLSETS`: named tool bundles for different execution contexts

- `hermes-agent/mcp_serve.py`
  - `create_mcp_server(...)`: builds the MCP-facing server surface

#### Hermes subproject responsibilities

- `agent/`: agent runtime internals
- `hermes_cli/`: command-line UX and command dispatch
- `gateway/`: messaging platform integrations
- `tools/`: tool implementations and tool runtime infrastructure
- `ui-tui/`: terminal UI
- `web/`: browser UI
- `apps/desktop/`: Electron desktop shell
- `website/`: Docusaurus documentation site

### NeoAgent OT probe

- `neoagent/hermesagent.py`

Responsibilities:

- probes local ARP tables
- detects listening ports
- reads interface statistics
- optionally reads Modbus registers
- performs lightweight anomaly heuristics
- posts reports to NeoFlame over HTTP

Important functions:

- `get_arp_table()`
- `get_listening_ports()`
- `get_iface_stats(iface)`
- `read_modbus_registers(targets)`
- `detect_local_anomaly(...)`
- `send_report(...)`
- `main()`

Relationship to the main app:

It acts as a field-side producer feeding OT telemetry into the central platform endpoint `/api/hermes/ot-ingest`.

### LTR-MF gateway

- `neoflame-ltr-mf/gateway/main.py`

Responsibilities:

- hosts an `aiohttp` service for edge telemetry
- passes telemetry through adaptive processing
- checks telemetry for safety violations
- routes suspicious traffic into deception flows
- evaluates compliance posture
- exposes secure unlock and firmware update endpoints

Important classes:

- `AdaptivePipeline`
- `TPMManager`
- `SafetyMonitor`
- `DeceptionRouter`
- `ComplianceEngine`

Important functions:

- `handle_telemetry(request)`
- `set_epsilon(request)`
- `periodic_innate_check()`
- `main()`

Relationship to the main app:

This project looks adjacent rather than directly embedded into the TypeScript runtime. It represents a separate edge/gateway security stack.

## 7. Dependency Relationships

### 7.1 Main application dependencies

#### Frontend

Key libraries:

- `react`, `react-dom`
- `vite`
- `wouter`
- `@tanstack/react-query`
- `@trpc/client`, `@trpc/react-query`
- `superjson`
- `recharts`, `chart.js`, `react-chartjs-2`
- `@radix-ui/*`

Dependency direction:

```text
pages/components/hooks
  -> lib/trpc.ts and helper modules
  -> tRPC API boundary
  -> server routers
```

#### Backend

Key libraries:

- `express`
- `@trpc/server`
- `drizzle-orm`
- `mysql2`
- `helmet`, `cors`, `express-rate-limit`
- `mqtt`
- `node-opcua`
- `ioredis`
- `jose`
- `nodemailer`
- `@qdrant/js-client-rest`
- `ws`

Dependency direction:

```text
server/_core/index.ts
  -> routers.ts
  -> ingestionRoutes.ts
  -> hermesRoutes.ts
  -> wsProgress.ts
  -> scheduledJobs.ts
  -> plcCollector.ts
  -> adaptive/ensembleEngine.ts

routers.ts
  -> db.ts
  -> domain services
  -> drizzle/schema.ts

scheduledJobs.ts
  -> ingestion.ts
  -> featureStore.ts
  -> mqttAdapter.ts
  -> digitalTwin.ts
  -> memory/memoryExtractor.ts
```

### 7.2 Cross-project relationships

#### NeoFlame and Hermes

Hermes exists in two forms inside the repository:

- the main NeoFlame app includes Hermes-facing routes, pages, logs, and memory concepts
- the `hermes-agent/` directory is a full standalone AI agent platform

That means the main app integrates with Hermes concepts, but the embedded `hermes-agent/` workspace is larger than the in-app Hermes UI alone.

#### NeoFlame and NeoAgent

`neoagent/` is a producer/edge probe.
It collects OT-network observations and reports them back to the platform.

#### NeoFlame and `neoflame-ltr-mf/`

`neoflame-ltr-mf/` is a separate Python gateway focused on adaptive enforcement, secure operations, deception, and TPM-backed workflows.
It appears complementary rather than directly imported by the TypeScript app.

## 8. How to Read the Codebase

For a new contributor, the most useful reading order is:

1. `package.json`
2. `client/src/main.tsx`
3. `client/src/App.tsx`
4. `server/_core/index.ts`
5. `server/routers.ts`
6. `server/db.ts`
7. `drizzle/schema.ts`
8. `server/scheduledJobs.ts`
9. `server/ingestion.ts`
10. `server/adaptive/ensembleEngine.ts`

Then branch into the side projects only if needed:

- `hermes-agent/README.md` and `hermes-agent/run_agent.py`
- `neoagent/hermesagent.py`
- `neoflame-ltr-mf/gateway/main.py`

## 9. Running the Main NeoFlame Application

## Option A: Docker

Recommended for most users.

### Prerequisites

- Docker Desktop 24+
- Git

### Steps

```bash
git clone https://github.com/iaki1206/neoflame.git
cd neoflame
cp .env.example .env
```

Minimum `.env` values:

```env
DATABASE_URL=mysql://neoflame:neoflame@db:3306/neoflame
JWT_SECRET=any-random-string-at-least-32-characters-long
```

Start the stack:

```bash
docker-compose up --build
```

First-time schema push:

```bash
docker-compose exec app sh -c "pnpm db:push"
```

Default URL:

- `http://localhost:3000`

Stop:

```bash
docker-compose down
docker-compose down -v
```

## Option B: Local Node.js + MySQL

### Prerequisites

- Node.js 22+
- pnpm 10+
- MySQL 8.0+
- Git

### Steps

```bash
git clone https://github.com/iaki1206/neoflame.git
cd neoflame
pnpm install
cp .env.example .env
```

Create the database:

```sql
CREATE DATABASE neoflame;
CREATE USER 'neoflame'@'localhost' IDENTIFIED BY 'neoflame';
GRANT ALL PRIVILEGES ON neoflame.* TO 'neoflame'@'localhost';
FLUSH PRIVILEGES;
```

Minimum `.env` values:

```env
DATABASE_URL=mysql://neoflame:neoflame@localhost:3306/neoflame
JWT_SECRET=any-random-string-at-least-32-characters-long
```

Push schema and start:

```bash
pnpm db:push
pnpm dev
```

Default URL:

- `http://localhost:3000`

### Useful root scripts

- `pnpm dev`: start the backend dev server with integrated frontend middleware
- `pnpm dev:api`: start backend without Vite middleware
- `pnpm dev:ui`: run only the Vite frontend
- `pnpm build`: build frontend and bundle backend into `dist/`
- `pnpm start`: run the production server
- `pnpm check`: TypeScript type-check
- `pnpm test`: run Vitest
- `pnpm db:push`: push Drizzle schema
- `pnpm db:seed`: run seed data
- `pnpm paper:build`: build dissertation/paper artifacts

## 10. Running the Side Projects

### Hermes Agent

`hermes-agent/` has its own lifecycle and should be treated as a standalone project.

Windows install:

```powershell
iex (irm https://hermes-agent.nousresearch.com/install.ps1)
```

Typical commands:

```bash
hermes
hermes model
hermes tools
hermes gateway
hermes setup
hermes update
hermes doctor
```

### NeoAgent

From `neoagent/`, install its Python dependencies and run the probe:

```bash
pip install requests pymodbus
python3 hermesagent.py
```

Important environment variables:

- `HERMES_SERVER`
- `HERMES_KEY`
- `HERMES_IFACE`
- `PROBE_ID`
- `INTERVAL`
- `MODBUS_TARGETS`

### LTR-MF Gateway

The gateway is a Python `aiohttp` service. Its exact environment/bootstrap depends on its local Python package layout, but the main runtime entry is:

- `neoflame-ltr-mf/gateway/main.py`

By inspection, it starts an HTTP server on port `8080` and exposes:

- `/api/telemetry`
- `/api/hmi`
- `/api/epsilon`
- `/api/secure/unlock/challenge`
- `/api/secure/unlock/verify`
- `/api/secure/firmware`

## 11. Testing and Validation

### Main app

- `pnpm test`: runs Vitest
- `tests/`: Playwright end-to-end coverage
- `.github/workflows/`: CI, tests, deployment, backup, and security workflows

### Hermes Agent

`hermes-agent/tests/` contains Python test suites for MCP, tools, cron, CLI, agent behavior, and stress/e2e infrastructure.

## 12. Architectural Summary

The repository is best understood as four layers of concern:

1. NeoFlame core platform
   - React UI, Express server, typed APIs, MySQL persistence, background jobs
2. Detection and OT analytics
   - ingestion, experiments, AutoML, TRK25, VoltRuptor, adaptive ensemble scoring
3. Agent and memory capabilities
   - in-app Hermes features plus the embedded `hermes-agent/` workspace
4. Edge and field-side collectors
   - `neoagent/` and `neoflame-ltr-mf/`

The main architectural trait is consolidation:

- one primary TypeScript application process
- one large shared relational model
- many feature domains implemented as modules instead of separate deployables

The main risk and strength of this design are the same:

- strength: features are easy to integrate because they share one codebase and one data model
- risk: the server surface is large, so understanding boundaries depends heavily on router names, service modules, and schema structure

## 13. Suggested Future Documentation Split

If this wiki grows further, the cleanest next step would be to split it into:

- `docs/code-wiki-main-app.md`
- `docs/code-wiki-hermes-agent.md`
- `docs/code-wiki-edge-components.md`
- `docs/code-wiki-data-model.md`

For now, this single document provides a practical starting map for contributors and reviewers.
