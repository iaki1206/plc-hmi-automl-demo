<div align="center">

# 🔥 NeoFlame

### Process-Aware ICS Cybersecurity Platform

**Physics-Validated Anomaly Detection for Industrial Control Systems**

[![Live Platform](https://img.shields.io/badge/Live%20Platform-neoflame.tech-indigo?style=for-the-badge&logo=shield)](https://neoflame.tech)
[![Research](https://img.shields.io/badge/M.Sc.-Dissertation-rose?style=for-the-badge&logo=graduation-cap)](https://neoflame.tech/research)
[![Benchmark](https://img.shields.io/badge/HAI%2021.03-99.48%25%20Accuracy-emerald?style=for-the-badge)](https://neoflame.tech/research#benchmarks)
[![IEC 62443](https://img.shields.io/badge/IEC%2062443-SL3%20Compliant-amber?style=for-the-badge)](https://neoflame.tech/compliance)

---

*Developed as an M.Sc. Dissertation in Operational Technology (OT) Cybersecurity*  
*By **Cristian Iacob** · 2025–2026*

</div>

---

## Table of Contents

1. [Overview](#overview)
2. [Research Proposition](#research-proposition)
3. [The NeoFlame Architecture](#the-neoflame-architecture)
   - [The Co-Resident PLC Runtime (LTR-MF)](#the-co-resident-plc-runtime-ltr-mf)
   - [The Supervisory Web Console](#the-supervisory-web-console)
4. [Platform Navigation — Four Strategic Pillars](#platform-navigation--four-strategic-pillars)
5. [Subsystem Reference](#subsystem-reference)
6. [Technology Stack](#technology-stack)
7. [Getting Started](#getting-started)
8. [Environment Variables](#environment-variables)
9. [Deployment](#deployment)
10. [CI/CD Pipeline](#cicd-pipeline)
11. [Security Architecture](#security-architecture)
12. [Academic References](#academic-references)
13. [Documentation Index](#documentation-index)
14. [Licence & Disclaimer](#licence--disclaimer)

---

## Overview

NeoFlame is a **biologically-inspired, process-aware cybersecurity framework** purpose-built for Industrial Control System (ICS) and Operational Technology (OT) environments. It addresses a fundamental gap in the existing OT security landscape: the inability of traditional IT-derived detection tools to account for the physical consequences of cyber anomalies within safety-critical infrastructure.

The platform operates across two tightly coupled layers:

1. **A co-resident runtime security engine** executing directly within a Siemens S7-1500 Programmable Logic Controller (PLC) — the **NeoFlame LTR-MF** (Learning-based Threat Recognition and Memory Framework).
2. **A full-stack supervisory web console** providing SOC operators and safety engineers with real-time monitoring, AutoML-driven detection, SOAR orchestration, and regulatory compliance dashboards — the **NeoFlame Web Console** at [`neoflame.tech`](https://neoflame.tech).

> **Benchmark result**: 99.48% detection accuracy on the KAIST HAI 21.03 Hardware-in-the-Loop ICS Security Testbed dataset, using an ensemble AutoML pipeline combining Isolation Forest, Autoencoders, and Gaussian Mixture Models.

---

## Research Proposition

Traditional OT security vendors treat network telemetry in isolation, generating excessive false positives because they lack understanding of the underlying physical process. NeoFlame transforms detection by **fusing ML-based anomaly detection with HAZOP/LOPA safety correlations**.

The core thesis: *an alert is operationally significant only when a network anomaly simultaneously threatens a physical process safety boundary*. This approach eliminates white noise and focuses SOC response on genuine cyber-physical consequences.

### Key Differentiators

| Capability | Traditional IDS | NeoFlame |
|---|---|---|
| Detection paradigm | Signature-based, IT-derived | Physics-aware, adaptive ML |
| PLC deployment | External agent (latency) | Co-resident OB block (sub-ms) |
| False positive rate | High (network-only) | Low (cross-validated with HAZOP) |
| Zero-day detection | ❌ Cannot detect | ✅ Hoeffding Trees + GMM drift |
| Regulatory mapping | Manual | Automated IEC 62443 / NIST / NIS2 |
| Memory footprint | Unrestricted | ≤ 512 KB PLC RAM, 77-byte signatures |
| Explainability | ❌ Black-box | ✅ SHAP feature attribution |

---

## The NeoFlame Architecture

### The Co-Resident PLC Runtime (LTR-MF)

The LTR-MF executes as a specialised **Organisation Block (OB)** within the Siemens S7-1500 PLC execution cycle, implementing a two-layer defence architecture inspired by the vertebrate adaptive immune system:

#### Innate Layer (Deterministic — sub-millisecond)
- **Scan cycle timing monitor**: Detects jitter and cycle overruns that indicate DDoS or logic injection attacks
- **Memory integrity verifier**: Cryptographic SHA-256 truncated hashes (77 bytes) validate PLC control logic at every scan cycle
- **DFA protocol parser**: Deterministic Finite Automaton validates Modbus TCP/PROFINET state machines at the byte level

#### Adaptive Layer (Incremental ML — background)
- **Hoeffding Trees**: Online, concept-drift-aware decision trees operating within bounded RAM
- **Gaussian Naïve Bayes**: Probabilistic classifier for sub-millisecond anomaly scoring
- **Threat Signature Database**: 77-byte compressed threat signatures forming the system's immunological memory (up to 6,710 signatures per 512 KB allocation)

#### Dynamic Self-Registry (GMM Supervised Adaptation)
- Gaussian Mixture Models identify novel behavioural clusters from unlabelled operational data
- Quarantined anomalies are surfaced to operators via the **Supervised Adaptation Protocol** (HMI web interface)
- Human-in-the-loop validation prevents adversarial concept drift poisoning

---

### The Supervisory Web Console

The NeoFlame Web Console ([`neoflame.tech`](https://neoflame.tech)) is a full-stack React/TypeScript/tRPC application providing the operational interface for SOC analysts, OT engineers, and compliance officers. It does not expose immunological terminology; instead, it presents all security data through industry-standard OT security concepts.

The console is structured into **five navigation groups** — one dedicated academic section and four operational pillars:

---

## Platform Navigation — Four Strategic Pillars

### 🔬 Research & Academia *(Academic Group — Separate)*

The academic context of the research project. This group surfaces the theoretical foundation of the platform for peer review, academic evaluation, and open research purposes.

| Page | Route | Description |
|---|---|---|
| Paper & Benchmarks | `/research` | Full M.Sc. research paper, HAI 21.03 benchmark results, and methodology overview |
| Technical Whitepaper | `/whitepaper` | Engineering-grade whitepaper covering the LTR-MF architecture and implementation decisions |
| About the Author | `/about` | Researcher biography, academic affiliations, and contact information |
| Development Blog | `/blog` | Technical development blog covering key engineering decisions and research insights |

---

### 🟢 Monitorizare & Topologie *(Pillar One — Operational Monitoring)*

Real-time visibility layer. This pillar provides operators with a live operational picture of the entire ICS network — from raw packet-level telemetry to asset topology and protocol health.

| Page | Route | Description |
|---|---|---|
| Dashboard | `/` | Command Centre: live KPIs (System Integrity, Threat Exposure, Traffic throughput), real-time anomaly trend charts, protocol distribution, AutoML status panel, and SOAR playbook overviews |
| Live Traffic | `/traffic` | Packet-level traffic monitor with real-time Modbus/DNP3/PROFINET/OPC-UA stream analysis, anomaly overlays, and per-protocol throughput graphs |
| Astraea DPI Engine | `/astraea-dpi` | Deep Packet Inspection engine interface — glass-box protocol parser displaying parsed field values, state machine transitions, and anomaly flags for industrial protocols |
| Process Safety | `/process-safety` | HAZOP/LOPA correlation matrix — maps active network anomalies to physical process safety hazards, initiating consequence-level alerts only when both conditions are simultaneously triggered |
| Asset Inventory | `/assets` | Full OT/IT asset register with status, firmware version, Purdue Model layer classification, vulnerability exposure, and last-seen timestamps |
| OT Topology | `/ot-topology` | Interactive network topology visualiser — renders the Purdue Reference Model hierarchy, live asset relationships, and active traffic flows across all network segments |
| Threat Intel | `/threat-intel` | Aggregated threat intelligence feeds with ICS-specific CVE lookups, MITRE ATT&CK for ICS actor profiles, and real-time IOC matching against live traffic |

---

### 🔵 Intelligence & AutoML *(Pillar Two — Machine Learning Engine)*

The machine learning layer of the platform. This pillar provides full lifecycle management of anomaly detection models — from data ingestion and feature engineering through to model training, evaluation, and explainability.

| Page | Route | Description |
|---|---|---|
| AutoML Engine | `/automl` | **Core ML pipeline**: trains and manages Isolation Forest, Autoencoder, and GMM ensemble models; displays SHAP feature attribution charts; supports automated hyperparameter search and retraining triggers |
| Research Experiments | `/experiments` | Experimental session manager — records comparative runs with different algorithm configurations, datasets, and hyperparameter sets; supports reproducible research workflow |
| Performance Metrics | `/performance` | Detailed model performance dashboards — ROC curves, Precision-Recall curves, confusion matrices, F1/AUC-ROC/MCC scores, and per-class breakdowns |
| Explainable AI | `/explainability` | SHAP (SHapley Additive exPlanations) visualisation — waterfall plots, summary beeswarm charts, and force plots identifying top anomaly-driving features for each detected event |
| Baseline Analytics | `/baseline-analytics` | Statistical baseline management — captures normal operational fingerprints and provides drift detection overlays comparing current vs. baseline behaviour |
| Model Evaluation | `/evaluation` | Formal evaluation suite — performs cross-validation, confusion matrix analysis, and adversarial robustness stress tests; generates exportable evaluation reports |
| HAI 21.03 Dataset | `/hai-dataset` | KAIST Hardware-in-the-Loop dataset explorer — time-series browser, attack label annotation viewer, and feature correlation heatmaps for the benchmark dataset |
| Data Ingestion | `/data-ingestion` | Live and batch data ingestion pipeline — supports PCAP file uploads, CSV dataset imports, OPC-UA live feeds, and MQTT stream connections |
| Dataset Loader | `/dataset-loader` | Advanced dataset management — handles large PCAP/CSV datasets with chunked processing, column mapping, and automatic feature extraction pipeline |
| Platform Features | `/features` | Overview of all NeoFlame platform capabilities with technical specifications and integration requirements |

---

### 🔴 Threats & SOAR *(Pillar Three — Incident Response)*

The threat management and automated response layer. This pillar maps detected anomalies to MITRE ATT&CK for ICS techniques and orchestrates automated playbook responses with human-in-the-loop confirmation gates.

| Page | Route | Description |
|---|---|---|
| Incidents | `/incidents` | Live incident queue with severity classification, MITRE ATT&CK tactic/technique tags, asset impact mapping, and investigation workflow; real-time badge on sidebar when threats are active |
| Cross-Protocol Correlation | `/cross-protocol` | APT campaign detection — correlates low-and-slow attack patterns across multiple protocols (e.g., Modbus reconnaissance followed by PROFINET injection) to detect multi-stage intrusions |
| Digital Twin Sandbox | `/digital-twin` | Safe simulation environment — replays recorded attack scenarios and novel detection hypotheses against a digital replica of the industrial network without affecting live assets |
| Attack Simulation | `/attacks` | Adversarial testing suite — executes controlled FGSM, PGD, Carlini & Wagner L∞, and Zeroth-Order Optimisation attacks against the current AutoML model to validate robustness |
| Adversarial Robustness | `/adversarial` | Model robustness dashboard — displays adversarial attack success rates, perturbation norms (ε values), and the effectiveness of adversarial training and input preprocessing defences |
| Attack Taxonomy | `/attack-taxonomy` | Structured ICS attack taxonomy — classifies threats by vector (network, physical, supply-chain), protocol target, Purdue layer, and cyber-physical impact severity |
| MITRE ATT&CK Mapping | `/mitre` | Full MITRE ATT&CK for ICS navigator — interactive matrix displaying technique coverage, active alerts mapped to tactics, and detection confidence scores per technique |
| Zero Trust Policy | `/zero-trust` | Zero Trust Architecture policy manager — defines micro-segmentation rules, protocol allow-lists, and identity-based access control policies for the OT network |
| Autonomous Hardening | `/autonomous-hardening` | AI-driven hardening recommendations — analyses current asset configurations, identifies hardening opportunities, and generates prioritised remediation actions |
| Edge Agents | `/edge-optimization` | Edge ML optimisation dashboard — manages quantisation (INT8/FP16), model pruning, and TensorFlow Lite export for deployment on resource-constrained edge nodes |

---

### 🟡 Governance & Ecosystem *(Pillar Four — Compliance & Administration)*

The regulatory compliance, forensic reporting, and platform administration layer. This pillar provides compliance officers, security architects, and platform administrators with all governance tooling.

| Page | Route | Description |
|---|---|---|
| Compliance Monitor | `/compliance` | **Automated regulatory compliance** — continuously evaluates platform posture against IEC 62443-3-3 (Security Level 3), NIST SP 800-82 Rev. 3, and EU NIS2 Directive; generates scored compliance reports with gap analysis |
| Forensic Reports | `/reports` | PDF/JSON forensic report generator — produces incident investigation reports, compliance audit reports, and model performance summaries with chain-of-custody metadata |
| Secure Audit Trail | `/audit` | Immutable audit log — records all operator actions, model retraining events, alert acknowledgements, and administrative changes with cryptographic timestamps |
| Architecture & Deploy | `/architecture` | Deployment architecture documentation — Purdue Model network diagrams, Docker Compose stack overviews, Caddy reverse proxy configuration, and VPS provisioning reference |
| Product & Roadmap | `/product` | Product vision, feature roadmap (v1.x → v2.x), pilot programme details, and commercialisation strategy |
| Developer & Community | `/ecosystem` | Developer ecosystem portal — API reference, SDK integration guides, GitHub community links, and contributor documentation |
| SOAR Runbooks | `/runbooks` | Security Orchestration, Automation, and Response playbooks — structured response procedures for each detected incident type, with automated action gates and human confirmation checkpoints |

---

## Technology Stack

### Frontend

| Technology | Version | Role |
|---|---|---|
| React | 19.2 | UI framework |
| TypeScript | 5.9 | Type safety across the full stack |
| Vite | 7.x | Build tooling and HMR development server |
| Tailwind CSS | 4.x | Utility-first styling |
| shadcn/ui | Latest | Radix UI component primitives |
| Recharts | 2.x | Line, Bar, Area, Pie, Scatter charts |
| Wouter | 3.x | Lightweight client-side routing |
| Lucide React | 0.453 | Iconography |

### Backend

| Technology | Version | Role |
|---|---|---|
| Node.js | 20+ | Runtime |
| Express.js | 4.x | HTTP server and middleware |
| tRPC | 11.x | End-to-end type-safe API layer |
| Drizzle ORM | 0.44+ | Type-safe SQL query builder |
| MySQL | 8.x | Primary relational database |
| WebSocket (`ws`) | 8.x | Real-time threat count push and live metric streaming |
| Winston | 3.x | Structured logging |
| Helmet | 8.x | HTTP security headers |
| bcrypt / jose | Latest | Password hashing and JWT session management |

### Industrial Protocol Support

| Protocol | Integration |
|---|---|
| **Modbus TCP** | Native DPI parsing via Astraea engine |
| **PROFINET** | State machine analysis in DFA parser |
| **OPC-UA** | Live data ingestion via `node-opcua` |
| **DNP3** | Traffic analysis and anomaly detection |
| **MQTT** | Edge agent telemetry subscription |
| **Siemens S7** | Direct PLC communication for the co-resident module |

### Infrastructure

| Component | Technology |
|---|---|
| Containerisation | Docker, Docker Compose |
| Reverse proxy / HTTPS | Caddy (automatic Let's Encrypt) |
| CI/CD | GitHub Actions (tar+SSH pipeline) |
| Hosting | Hostinger VPS (Debian Linux) |
| AI Agent | Telegram bot + Ollama (local LLM for threat narration) |
| Watchdog | PowerShell daemon (`neo-watchdog.ps1`) |

---

## Getting Started

### Prerequisites

| Requirement | Minimum Version |
|---|---|
| Node.js | v20.0.0 |
| pnpm | v10.0.0 |
| MySQL | v8.0 |
| Docker | v24.0 *(for containerised deployment)* |

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo

# 2. Copy environment variables and configure
cp .env.example .env
# Edit .env — set DATABASE_URL, SESSION_SECRET, and any optional API keys

# 3. Install all dependencies (using pnpm)
pnpm install

# 4. Initialise the database schema
pnpm db:push

# 5. (Optional) Seed the database with demonstration data
pnpm db:seed

# 6. Start the development server (Express backend + Vite frontend concurrently)
pnpm dev
```

The application will be available at **`http://localhost:5000`**.

> **Note**: If pnpm is not installed, use `npm install --legacy-peer-deps` as a fallback. The `--legacy-peer-deps` flag is required due to a transitive peer dependency conflict between `vite@7.x` and `@builder.io/vite-plugin-jsx-loc`.

### Available Scripts

```bash
pnpm dev          # Start development server (backend + Vite middleware)
pnpm dev:api      # Start backend only (no Vite, for API-only testing)
pnpm dev:ui       # Start Vite frontend only
pnpm build        # Build frontend (Vite) and bundle server (esbuild)
pnpm start        # Start production server from dist/
pnpm check        # TypeScript type checking (no emit)
pnpm test         # Run all unit and integration tests (Vitest)
pnpm format       # Format codebase with Prettier
pnpm db:push      # Generate and apply database migrations (Drizzle Kit)
pnpm db:seed      # Seed database with demonstration data
```

---

## Environment Variables

A full reference is provided in [`.env.example`](./.env.example). The key variables are:

| Variable | Description | Required |
|---|---|---|
| `DATABASE_URL` | MySQL connection string (e.g., `mysql://user:pass@localhost:3306/neoflame`) | ✅ Yes |
| `SESSION_SECRET` | Random string for session signing — minimum 32 characters | ✅ Yes |
| `ADMIN_PIN` | 4–6 digit PIN for the administrative audit log tab | ✅ Yes |
| `PORT` | HTTP server port (default: `5000`) | ⬜ No |
| `NODE_ENV` | `development` or `production` | ⬜ No |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token for the NeoAgent threat narration bot | ⬜ Optional |
| `TELEGRAM_CHAT_ID` | Target Telegram channel/group ID for alert delivery | ⬜ Optional |
| `OLLAMA_BASE_URL` | URL of the local Ollama LLM instance (e.g., `http://localhost:11434`) | ⬜ Optional |
| `OAUTH_SERVER_URL` | OAuth2 server endpoint (leave empty to use native e-mail authentication) | ⬜ Optional |
| `SMTP_HOST` | SMTP server for e-mail verification | ⬜ Optional |

---

## Deployment

### Docker — Local Stack

```bash
# Start the full local stack (application + MySQL)
docker compose -f docker-compose.local.yml up -d

# View application logs
docker compose -f docker-compose.local.yml logs -f app

# Stop the stack
docker compose -f docker-compose.local.yml down
```

### Docker — Production Stack (VPS)

The production stack uses **Caddy** for automatic HTTPS via Let's Encrypt and **MySQL** for persistent storage.

```bash
# On the VPS — first-time setup only
cp .env.example .env
# Configure all required environment variables

# Pull and start the production stack
docker compose -f docker-compose.prod.yml up -d

# Verify all services are running
docker compose -f docker-compose.prod.yml ps

# View production logs
docker compose -f docker-compose.prod.yml logs -f app
```

Refer to [`HOSTINGER_SETUP.md`](./HOSTINGER_SETUP.md) for the complete VPS provisioning guide, including:
- SSH key hardening and `fail2ban` configuration
- UFW firewall rules
- Tailscale mesh networking for secure administrative access
- Caddy automatic HTTPS configuration
- MySQL persistent volume setup

### Enterprise Stack

For high-availability deployments, a full enterprise Docker Compose configuration is provided in [`docker-compose.enterprise.yml`](./docker-compose.enterprise.yml), featuring:
- Load-balanced application replicas
- Separate MySQL primary/replica topology
- Redis session store
- Centralised logging with volume mounts

---

## CI/CD Pipeline

Every push to the `main` branch triggers the GitHub Actions pipeline (`.github/workflows/deploy.yml`), which executes the following steps:

1. Checks out the repository on the GitHub-hosted runner
2. Establishes an SSH connection to the production VPS using the `SSH_PRIVATE_KEY` secret
3. Transfers all application files via a `tar` archive piped over SSH (no additional tooling or agents required on the VPS)
4. Executes `docker compose build app && docker compose up -d app` remotely
5. Validates successful deployment via an HTTP health check on the `/health` endpoint

### Required GitHub Repository Secrets

| Secret | Description |
|---|---|
| `SSH_HOST` | Production VPS IP address |
| `SSH_USER` | SSH username on the VPS (typically `root` or a dedicated deploy user) |
| `SSH_PRIVATE_KEY` | Full PEM-formatted private key for VPS SSH access |

---

## Security Architecture

NeoFlame is developed with **security-by-design** principles throughout. The following security controls are implemented:

### Application Security

- **Hardened HTTP headers** via `helmet`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Content-Security-Policy`
- **Rate limiting** via `express-rate-limit` on all authentication and API endpoints
- **Session management** using server-side sessions with `bcrypt`-hashed passwords and secure, `httpOnly` cookie flags
- **Secondary PIN authentication** for the administrative audit log tab — independent of the primary session layer
- **Input validation** using `zod` schemas on all tRPC procedures — server and client side
- **SQL injection prevention** via Drizzle ORM parameterised queries — no raw string interpolation

### Operational Security

- All secrets (`DATABASE_URL`, `SESSION_SECRET`, SSH keys) are managed exclusively via environment variables and GitHub Secrets — never committed to the repository
- The `.env` file is listed in `.gitignore`; `.env.example` contains only placeholder values
- The NeoAgent Telegram bot implements **query explainability**: all administrative database interactions are automatically narrated in natural language and forwarded to the Telegram administration channel, providing a real-time insider threat deterrent
- A **PowerShell watchdog daemon** (`neo-watchdog.ps1`) monitors the Node.js process and automatically restarts it if it terminates unexpectedly

### Responsible Disclosure

Security vulnerabilities should be reported privately via the contact information in [`SECURITY.md`](./SECURITY.md). Do **not** open a public GitHub issue for security-sensitive findings.

---

## Academic & Project References

This platform implements concepts derived from, or evaluated against, the following international standards and academic sources:

| Reference | Application in NeoFlame |
|---|---|
| **IEC 62443-3-3** | Security Level 3 compliance evaluation in the Compliance Monitor |
| **NIST SP 800-82 Rev. 3** | OT-specific security controls mapped across SOAR playbooks |
| **EU NIS2 Directive** | Regulatory compliance scoring and gap reporting |
| **MITRE ATT&CK for ICS** | Incident tagging, playbook mapping, and technique coverage matrix |
| **HAI 21.03 Dataset** (KAIST) | Primary benchmark dataset for AutoML model training and evaluation |
| **SWaT Dataset** (iTrust, SUTD) | Secondary benchmark for cross-dataset generalisation testing |
| **IEC 61508** | Functional safety boundary constraints for the co-resident PLC module |
| **IEC 61882 (HAZOP)** | Hazard and Operability Study methodology in the Process Safety pillar |
| **LOPA (CCPS Guidelines)** | Layer of Protection Analysis for cyber-physical consequence assessment |
| **Purdue Reference Model** | Network segmentation and OT topology classification |
| **DSRM** (Hevner et al., 2004) | Design Science Research Methodology governing the dissertation |

### Project Monographs & Internal Citations

For academic and operational auditing, reference the internal project documentation files using the corrected citations below:

*   **NeoFlame (2026a)** *Drizzle ORM Schemas: Database Structure*. Internal documentation. Available at: [`docs/database-schemas.md`](./docs/database-schemas.md) (Accessed: 25 May 2026).
*   **NeoFlame (2026b)** *Technical Monograph: LTR-MF and Core Modules*. Internal documentation. Available at: [`docs/technical-monograph.md`](./docs/technical-monograph.md) (Accessed: 25 May 2026).
*   **NeoFlame (2026c)** *Evaluation Report: Test Set Results*. Internal documentation. Available at: [`docs/evaluation-report.md`](./docs/evaluation-report.md) (Accessed: 25 May 2026).
*   **NeoFlame (2026d)** *Performance Comparison with State-of-the-Art Systems*. Internal documentation. Available at: [`docs/performance-comparison.md`](./docs/performance-comparison.md) (Accessed: 25 May 2026).

---

## Documentation Index

| Document | Description |
|---|---|
| [`README.md`](./README.md) | This document |
| [`LOCAL_SETUP.md`](./LOCAL_SETUP.md) | Detailed local development environment setup guide |
| [`HOSTINGER_SETUP.md`](./HOSTINGER_SETUP.md) | VPS provisioning and production deployment guide |
| [`SECURITY.md`](./SECURITY.md) | Security architecture, hardening controls, and responsible disclosure policy |
| [`AUDIT_RAPORT_FINAL.md`](./AUDIT_RAPORT_FINAL.md) | Final security audit report |
| [`ideas.md`](./ideas.md) | Research roadmap and future development directions |
| [`docs/`](./docs/) | Dissertation chapters, architecture diagrams, and supporting documentation |
| [`docs/database-schemas.md`](./docs/database-schemas.md) | Database Structure (Drizzle ORM Schemas) (NeoFlame 2026a) |
| [`docs/technical-monograph.md`](./docs/technical-monograph.md) | Technical Monograph: LTR-MF and Core Modules (NeoFlame 2026b) |
| [`docs/evaluation-report.md`](./docs/evaluation-report.md) | Evaluation Report: Test Set Results (NeoFlame 2026c) |
| [`docs/performance-comparison.md`](./docs/performance-comparison.md) | Performance Comparison with State-of-the-Art (NeoFlame 2026d) |
| [`.env.example`](./.env.example) | Full environment variable reference with descriptions |

---

## Licence & Disclaimer

**Copyright © 2025–2026 Cristian Iacob. All rights reserved.**

This software is the intellectual property of Cristian Iacob and is developed as part of an M.Sc. dissertation in Operational Technology Cybersecurity. It is not open-source and may not be reproduced, distributed, modified, or used commercially without explicit written permission from the author.

**Disclaimer:** NeoFlame is designed for authorised security monitoring and incident response in OT/ICS environments. All detection, response, and automated enforcement capabilities must be thoroughly validated within a sandboxed testbed environment before any deployment in a live, production critical infrastructure setting. The Adversarial Testing and Attack Simulation modules must only be executed against systems for which the operator holds explicit written authorisation. The author accepts no liability for misuse or for any physical, operational, or financial damage arising from improper or unauthorised deployment of this platform.

---

<div align="center">

**🔥 NeoFlame — Protecting Industrial Infrastructure with Physics-Aware Intelligence**

[`neoflame.tech`](https://neoflame.tech) · [Research Paper](https://neoflame.tech/research) · [GitHub](https://github.com/iaki1206/plc-hmi-automl-demo) · [LinkedIn](https://www.linkedin.com/in/cristianiacob/)

*M.Sc. Research Project — OT Cybersecurity · 2025–2026*

</div>
