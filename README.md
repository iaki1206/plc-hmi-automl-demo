# 🛡️ NeoFlame — Process-Aware ICS/OT Cybersecurity Platform

[![Build & Deploy](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/deploy.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/deploy.yml)
![Architecture](https://img.shields.io/badge/Architecture-Zero%20Trust%20%7C%20PERA-6366f1?style=flat-square)
![Compliance](https://img.shields.io/badge/Compliance-IEC%2062443%20%7C%20NIST%20800--82-10b981?style=flat-square)
![Dataset](https://img.shields.io/badge/Dataset-HAI%2021.03%20%7C%20KDDCup99-f59e0b?style=flat-square)
![Licence](https://img.shields.io/badge/Licence-Proprietary%20%E2%80%94%20Cristian%20Iacob-ef4444?style=flat-square)
![Status](https://img.shields.io/badge/Status-Active%20Research-3b82f6?style=flat-square)

> **"Anomalies don't matter unless they can break physics."**
>
> — Core research hypothesis, NeoFlame M.Sc. Dissertation, 2025–2026

---

## Overview

**NeoFlame** is a research-grade, production-deployed Operational Technology (OT) cybersecurity platform developed as part of an M.Sc. dissertation in Cybersecurity, with a specialisation in Critical Infrastructure Protection and Applied Machine Learning.

The platform addresses a fundamental gap in existing industrial security products: the inability to distinguish between a *genuine cyber-physical attack* and a *benign process deviation*. Commercially available tools from vendors such as Claroty, Dragos, and Nozomi generate an unacceptable volume of false positives because they treat the industrial network in isolation from the physical process it governs.

NeoFlame resolves this by fusing **ML-based anomaly detection** (Isolation Forests trained on the HAI 21.03 and KDDCup99 datasets) with **deterministic engineering safety correlations** derived from HAZOP (Hazard and Operability Study) and LOPA (Layer of Protection Analysis) methodologies. The result is a platform that understands not merely *that* a network packet is anomalous, but *whether that anomaly could cause physical harm* — and escalates accordingly.

---

## Research Context

| Field | Detail |
|---|---|
| **Programme** | M.Sc. in Cybersecurity |
| **Specialisation** | Critical Infrastructure Protection & Applied Machine Learning |
| **Research Period** | 2025 – 2026 |
| **Research Title** | *Process-Aware ICS Security: Eliminating False Positives in OT Anomaly Detection via HAZOP/LOPA Correlation* |
| **Primary Dataset** | HAI 21.03 (Hardware-in-the-Loop ICS Testbed) |
| **Secondary Datasets** | KDDCup99, NSL-KDD, CICIDS2017, SWaT |
| **Core Algorithm** | Isolation Forest with process-aware post-processing filter |
| **Deployment** | Live VPS — [neoflame.tech](https://neoflame.tech) |

---

## Architecture

NeoFlame is structured as a full-stack monorepo, combining a **React/TypeScript** frontend with an **Express/tRPC** backend, persisted to a **MySQL** database via **Drizzle ORM**, and containerised with **Docker Compose** for reproducible deployment.

```
plc-hmi-automl-demo/
│
├── client/                   # React 18 + TypeScript frontend (Vite)
│   └── src/
│       ├── pages/            # Dashboard, Assets, Incidents, Reports,
│       │                     # Experiments, Model Evaluation, Research, About
│       ├── components/       # Reusable UI components (AssetTopology,
│       │                     # DeepProtocolMonitor, charts, etc.)
│       └── lib/              # tRPC client, auth hooks, utilities
│
├── server/                   # Express + tRPC backend
│   ├── routers.ts            # All API endpoint definitions (~1,400 lines)
│   ├── db.ts                 # Drizzle ORM database layer
│   ├── evaluationMetrics.ts  # ML evaluation logic (confusion matrix,
│   │                         # ROC, precision/recall, F1)
│   ├── pdfReportService.ts   # Forensic PDF generation
│   └── websocket.ts          # Real-time threat push via WebSocket
│
├── shared/                   # Shared TypeScript types (schema.ts)
├── neoagent/                 # Autonomous micro-agent (passive discovery)
├── drizzle/                  # Database migrations
├── docker/                   # Supplementary Docker configurations
├── docs/                     # Extended documentation
├── scripts/                  # Utility scripts (backup, audit, setup)
│
├── docker-compose.prod.yml   # Production stack (app + caddy + mysql)
├── docker-compose.local.yml  # Local development stack
├── Caddyfile                 # Caddy reverse proxy + automatic HTTPS
├── Dockerfile                # Multi-stage production image
└── .github/workflows/        # CI/CD pipeline (GitHub Actions)
```

---

## Core Platform Modules

### 1. Astraea ICS-DPI — Deep Packet Inspection Engine

The DPI engine performs **Layer-7 semantic analysis** of industrial network traffic in real time. Unlike conventional traffic inspection which operates at the packet level, Astraea parses the *meaning* of register reads and writes within protocols such as Modbus TCP, DNP3, CIP (EtherNet/IP), Siemens S7comm, and OPC-UA.

Key capabilities:
- Register-level tracking for critical Holding and Input Registers
- Detection of anomalous write patterns (e.g., Ladder Logic injection via Modbus Function Code 90)
- Baseline profiling of normal polling rates per protocol per device
- Live feature extraction mapped to HAI 21.03 dataset variables (e.g., `NET_MODBUS_RATE`, `P1_B2004`, `NET_OPC_RATE`)

---

### 2. TRK25 AutoML Engine

The TRK25 module is the machine learning core of NeoFlame. It implements an automated model selection and training pipeline (AutoML) that:

- Accepts labelled datasets in formats compatible with HAI 21.03, KDDCup99, NSL-KDD, CICIDS2017, and SWaT
- Trains **Isolation Forest** models with configurable contamination rates, estimators, and feature subsets
- Evaluates trained models with a full confusion matrix, ROC curve, precision/recall curves, and per-class F1 scores
- Exposes a **Model Evaluation** page with live interactive visualisations (Recharts)
- Compares current model performance against a stored baseline to detect model drift

The `trpc.evaluation.*` and `trpc.automl.*` router namespaces expose all ML operations to the frontend.

---

### 3. Process-Aware Correlation (HAZOP/LOPA Integration)

This is the academically novel contribution of NeoFlame. When the DPI engine flags a network anomaly, rather than alerting immediately, the platform cross-references the anomaly against a HAZOP node map:

1. **HAZOP Node Lookup** — Which process node is associated with this register or device?
2. **Deviation Identification** — Does the observed value deviate from the safe operating envelope defined by LOPA?
3. **SIF Impact Assessment** — Does this deviation threaten any Safety Instrumented Function?
4. **Alert Suppression or Escalation** — If the physical consequence is negligible, the alert is suppressed (reducing false positives). If a SIF is impacted, the alert is escalated to CRITICAL with the physical consequence description.

This correlation is what allows NeoFlame to achieve sub-2.71% average anomaly rates with 99.48% classification accuracy on the HAI 21.03 benchmark.

---

### 4. Cross-Protocol Correlation Hub

The Correlation Hub detects **coordinated, multi-stage attacks** (analogous to PIPEDREAM / VOLTZYTE TTPs) that span across protocol boundaries:

- Constructs a correlation matrix between anomaly events across all monitored protocols
- Identifies anomaly *bursts* within a configurable time window (default: 200 ms) across multiple PLCs
- Flags potential coordinated attacks with a correlation score and maps them to MITRE ATT&CK for ICS techniques (e.g., T0836 Modify Control Logic, T0814 Impair Process Control)
- Provides one-click "Investigate" routing to the Incident Response Playbooks

---

### 5. Incident Response Playbooks (SOC-READY)

NeoFlame includes pre-built, human-in-the-loop incident response workflows aligned to NIST SP 800-82 and MITRE ATT&CK for ICS:

| Playbook | Trigger | Actions | Confirmation |
|---|---|---|---|
| Unauthorised Modbus Access | Signature (DPI) | Isolate Port 502 → Forward to SIEM | CONFIRM & EXECUTE |
| Critical Setpoint Tampering | Anomaly (ML) | Fail-Safe Mode → Trigger Alert Siren | REQUIRE CONFIRM |

All playbooks are logged to an immutable audit trail. Human confirmation is mandatory before any enforcement action, consistent with NIST 800-82 PR.AC-1 (Principle of Least Privilege and Human Oversight).

---

### 6. Asset Inventory & Purdue Model Topology

NeoFlame auto-discovers OT/ICS assets via passive Deep Packet Inspection (no active scanning that could disrupt PLCs) and maps them according to the **Purdue Enterprise Reference Architecture (PERA)**:

| Purdue Level | Scope | Example Assets |
|---|---|---|
| Level 3 — Operations / DMZ | Business-OT boundary | SCADA servers, Historians, Firewalls |
| Level 2 — Supervisory Control | HMI and engineering workstations | WinCC, iFIX, FactoryTalk |
| Level 1 — Basic Control | PLCs, RTUs, IEDs | Siemens S7-1500, Allen-Bradley, Schneider Modicon |
| Level 0 — Field Devices | Sensors, actuators, drives | Pressure transmitters, VFDs |

Each asset displays live status (Online / Offline / Maintenance), IP address, manufacturer, firmware version, and associated CVE vulnerabilities.

---

### 7. CVE Vulnerability Correlation

NeoFlame cross-references the discovered asset inventory against the **National Vulnerability Database (NVD)** and ICS-CERT advisories to identify known CVEs affecting installed firmware versions. Matched CVEs are displayed with:

- CVSS v3.1 severity rating and vector
- Affected asset name and manufacturer
- Recommended remediation action
- Correlation to active incidents where applicable

---

### 8. Compliance & Governance Dashboard

NeoFlame provides a **Glass Box** compliance posture with continuous gap analysis:

- **IEC 62443** — Achieved Security Level (SL-A) vs Target Security Level (SL-T) per zone and conduit
- **NIST SP 800-82** — Control family coverage (IR, PR, DE, RS, RC)
- **Cryptographic Evidence Vault** — SHA-256 hashed forensic logs for post-incident non-repudiation
- **Forensic PDF Export** — Academically formatted incident reports suitable for dissertation appendices and regulatory submissions

---

### 9. Research Experiment Management

NeoFlame includes a first-class experiment tracking system that transforms isolated training runs into structured research projects. This is critical for academic reproducibility and provenance:

- **Experiment Projects**: Group multiple AutoML runs by research hypothesis, dataset version, or hyperparameter strategy.
- **Reproducibility Exports**: One-click export of experiment configurations (JSON), performance metrics (CSV), and publication-ready artefacts:
    - **LaTeX Table Generator**: Automatically generates `\begin{table}` snippets for direct inclusion in dissertation documents.
    - **Trend Visualisations**: High-resolution PNG exports of F1-Score and ROC-AUC evolution across multiple training iterations.
- **Provenance Tracking**: Every deployed model is linked back to the exact dataset, split ratio, feature engineering configuration, and TRK25 version used during its creation, satisfying strict audit requirements for academic research.

---

### 10. Forensic Reporting

The `pdfReportService.ts` module generates structured forensic reports containing:

- Full incident metadata (timestamp, severity, MITRE technique, affected assets)
- Timeline of events with evidence chain of custody
- Confusion matrix snapshot from the ML model active at the time of detection
- HAZOP node impact assessment
- Recommended remediation steps

---

### 11. NeoSentinel Autonomous Co-Processor & Telegram Agent

To ensure uninterrupted, high-availability monitoring and autonomous threat analysis in low-resource environments (such as Hostinger VPS), NeoFlame integrates the **NeoSentinel Agent**. This component operates as a standalone co-processor service in the background, communicating with the core NeoFlame platform and an administrative Telegram channel.

```mermaid
graph TD
    subgraph NeoFlame Web App ["NeoFlame Web App"]
        A["NeoFlame Web Server"] -->|SQL Insert| B[("MySQL Database")]
        C["Visitor Action Tracker"] -->|HTTP Post| D["Query Explainer Engine"]
    end
    subgraph Watchdog & Launcher Environment ["Watchdog & Launcher Environment"]
        E["neo-watchdog.ps1"] -->|Heartbeat Monitor| F["start-neosentinel.ps1"]
        F -->|Spawns / Recovers| G["neosentinel-bot.js"]
    end
    subgraph Autonomous Analysis Engine ["Autonomous Analysis Engine"]
        G -->|API Poll every 5m| B
        G -->|Identifies Fresh Alerts| H{"Serial Sweep Queue"}
        H -->|1. Awaits Analysis| I["Ollama (qwen2.5-coder:1.5b)"]
        I -->|Inference on VPS CPU| J["Forensic Summary & OT Impact"]
        J -->|2. Awaits spacing delay| H
        G -->|3. Alert Push| K(("Telegram Channels"))
        D -->|AI Query Explanation| K
    end
```

#### Key Capabilities & Architectural Features:
* **Background Monitoring & Triage**: The bot polls the NeoFlame API every five minutes. If the platform status shifts to `DEGRADED` or `CRITICAL`, it instantly captures the state, counts the open incidents, and pushes real-time alerts to the administrator's Telegram.
* **Low-Resource VPS CPU Optimisation**: 
  * **Serialised Threat Queueing**: To prevent CPU thrashing and Out-Of-Memory (OOM) kernel crashes on CPU-only Hostinger VPS servers (e.g. 2vCPU / 4GB RAM setups), the bot processes multiple simultaneous alerts *serially* (`await`) rather than concurrently.
  * **Paced Sleep Spacing**: Inserts a three-second delay between consecutive threat analyses, keeping CPU usage spikes flat and maintaining system responsiveness.
  * **Robust Extended Timeouts**: ollama requests are configured with a five-minute (`300000ms`) network timeout to ensure comprehensive Layer-7 forensic processing completes without connection drops during heavy CPU-only inference.
* **Real-time Query Explainer & Visitor Audit Trail**:
  * Integrates a visitor tracking hook that logs external user actions and queries on the NeoFlame platform.
  * Automatically intercepts administrative database interactions, prompting the local AI to **explain the query in natural language** (e.g., detailing exactly what tables were accessed, what records were retrieved, and why).
  * Immediately relays the query explanation and visitor IP/User-Agent to the Telegram administration channel to guarantee total transparency and deter malicious insider threat actions.
* **Resilient Watchdog Architecture**: A dedicated PowerShell-based watchdog daemon (`neo-watchdog.ps1`) continuously monitors the bot process. If the node process stops or is terminated, the watchdog automatically recovers it, ensuring high-availability operational security.

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS v4 |
| **UI Components** | shadcn/ui (Radix UI primitives) |
| **Charts & Visualisation** | Recharts (Line, Bar, Pie, Area, Scatter) |
| **API Layer** | tRPC v11 (end-to-end type safety) |
| **Backend** | Express.js, Node.js 20 |
| **Database ORM** | Drizzle ORM |
| **Database** | MySQL 8 |
| **Real-Time** | WebSocket (native `ws`) |
| **Authentication** | Session-based with bcrypt password hashing |
| **Containerisation** | Docker, Docker Compose |
| **Reverse Proxy** | Caddy (automatic HTTPS via Let's Encrypt) |
| **CI/CD** | GitHub Actions (tar+SSH deployment) |
| **Hosting** | Hostinger VPS (Debian Linux) |

---

## Getting Started

### Prerequisites

| Requirement | Minimum Version |
|---|---|
| Node.js | v20.0.0 |
| PNPM | v8.0.0 |
| MySQL | v8.0 |
| Docker | v24.0 (for containerised deployment) |

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo

# 2. Copy environment variables and configure
cp .env.example .env
# Edit .env — set DATABASE_URL, SESSION_SECRET, and any API keys

# 3. Install all dependencies
pnpm install

# 4. Initialise the database schema
pnpm db:push

# 5. (Optional) Seed the database with demonstration data
pnpm db:seed

# 6. Start the development server (frontend + backend concurrently)
pnpm dev
```

The application will be available at `http://localhost:5000`.

### Docker — Local Stack

```bash
# Start the full local stack (app + MySQL)
docker compose -f docker-compose.local.yml up -d

# View logs
docker compose -f docker-compose.local.yml logs -f app
```

### Production Deployment (VPS)

The production stack uses Caddy for automatic HTTPS and MySQL for persistence.

```bash
# On the VPS — first-time setup only
cp .env.example .env
# Configure all required environment variables in .env

# Start the production stack
docker compose -f docker-compose.prod.yml up -d

# Verify all services are running
docker compose -f docker-compose.prod.yml ps
```

Refer to [`HOSTINGER_SETUP.md`](./HOSTINGER_SETUP.md) for the complete VPS provisioning guide, including SSH hardening, firewall configuration, and Tailscale mesh networking.

### CI/CD Pipeline

Every push to `main` triggers the GitHub Actions pipeline (`.github/workflows/deploy.yml`), which:

1. Checks out the repository on the runner
2. Establishes an SSH connection to the VPS using the `SSH_PRIVATE_KEY` secret
3. Transfers all application files via a `tar` pipe over SSH (no additional tooling required)
4. Remotely executes `docker compose build app && docker compose up -d app`
5. Validates deployment via an HTTP health check on `/health`

**Required GitHub Secrets:**

| Secret | Description |
|---|---|
| `SSH_HOST` | VPS IP address (e.g., `187.124.113.79`) |
| `SSH_USER` | SSH username on the VPS (e.g., `root`) |
| `SSH_PRIVATE_KEY` | Full PEM-formatted private key for VPS access |

---

## Running Checks

```bash
# TypeScript type checking (no emit)
pnpm check

# Run all unit and integration tests
pnpm test

# Lint and format
pnpm lint
pnpm format

# Database migrations
pnpm db:push       # Push schema changes
pnpm db:studio     # Open Drizzle Studio (database GUI)
```

---

## Environment Variables

A full reference is provided in `.env.example`. Key variables:

| Variable | Description | Required |
|---|---|---|
| `DATABASE_URL` | MySQL connection string | ✅ |
| `SESSION_SECRET` | Random string for session signing (min 32 chars) | ✅ |
| `ADMIN_PIN` | 4–6 digit PIN for the Admin Logs tab | ✅ |
| `PORT` | Server port (default: `3000`) | ❌ |
| `NODE_ENV` | `development` or `production` | ❌ |

---

## Security

NeoFlame is developed with security-by-design principles:

- All HTTP responses include hardened security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Content-Security-Policy`)
- The admin panel is protected by a secondary PIN mechanism independent of the primary authentication layer
- Database credentials, session secrets, and SSH keys are never committed — all managed via environment variables and GitHub Secrets
- Refer to [`SECURITY.md`](./SECURITY.md) for the full security architecture and responsible disclosure policy

---

## Documentation

| Document | Description |
|---|---|
| [`README.md`](./README.md) | This document |
| [`LOCAL_SETUP.md`](./LOCAL_SETUP.md) | Detailed local development environment setup |
| [`HOSTINGER_SETUP.md`](./HOSTINGER_SETUP.md) | VPS provisioning and production deployment guide |
| [`SECURITY.md`](./SECURITY.md) | Security architecture, hardening, and disclosure policy |
| [`AUDIT_RAPORT_FINAL.md`](./AUDIT_RAPORT_FINAL.md) | Final security audit report |
| [`ideas.md`](./ideas.md) | Research roadmap and future development ideas |

---

## Academic References

This platform implements concepts from the following academic and industry standards:

- **IEC 62443** — Industrial Automation and Control Systems Security
- **NIST SP 800-82 Rev. 3** — Guide to OT Security
- **MITRE ATT&CK for ICS** — Adversarial Tactics, Techniques and Common Knowledge for Industrial Control Systems
- **HAI 21.03 Dataset** — KAIST Hardware-in-the-Loop ICS Security Testbed
- **HAZOP** (IEC 61882) — Hazard and Operability Study Methodology
- **LOPA** — Layer of Protection Analysis (CCPS Guidelines)
- **Purdue Reference Model** — Enterprise Reference Architecture for Industrial Networks

---

## Licence & Disclaimer

**Copyright © 2025–2026 Cristian Iacob. All rights reserved.**

This software is the intellectual property of Cristian Iacob and is developed as part of an M.Sc. dissertation. It is not open-source and may not be reproduced, distributed, or used commercially without explicit written permission from the author.

**Disclaimer:** NeoFlame is designed for authorised security monitoring and incident response in OT/ICS environments. All detection, response, and enforcement capabilities must be validated in a sandboxed testbed environment before deployment in a production critical infrastructure setting. The author accepts no liability for misuse or for any physical or operational damage arising from improper deployment.
