<div align="center">

<img src="https://img.shields.io/badge/NeoFlame-PLC%20HMI%20Platform-FF6B35?style=for-the-badge&logo=shield&logoColor=white" alt="NeoFlame"/>

# 🔥 NeoFlame — PLC HMI AutoML Security Platform

**Real-time OT/ICS threat detection, forensic reporting and AutoML anomaly analysis — fully local, air-gap ready.**

[![CI](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/ci.yml)
[![Security Scan](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/security.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/security.yml)
[![Deploy](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/deploy.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/deploy.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

🌐 **Live Demo**: [https://neoflame.tech](https://neoflame.tech)  
📦 **Repository**: [github.com/iaki1206/plc-hmi-automl-demo](https://github.com/iaki1206/plc-hmi-automl-demo)

> **⚠️ Development Status**: NeoFlame is currently in active development. While not all features are fully polished, the core platform is functional and open for testing. We highly encourage you to "play around" in the Live Demo and share your feedback!

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Core Philosophy](#-core-philosophy-local-first--sovereign-ai)
- [Key Features](#-key-features)
- [Architecture](#-technical-architecture)
- [Screenshots](#-screenshots)
- [Getting Started](#-getting-started)
- [Development](#-development)
- [Docker Deployment](#-docker-deployment)
- [Security](#-security--ci)
- [Contributing](#-contributing)

---

## 🔍 Overview

**NeoFlame** (formerly SentinelGuard) is a production-grade, **local-first** Industrial Control System (ICS) security platform built for OT/SCADA environments. It combines an HMI-style dashboard with AutoML anomaly detection, forensic incident management and a built-in Neo AI agent — all running entirely on-premise, with no external cloud dependencies.

> Designed for compliance with **IEC 62443**, **NIST SP 800-82** and operational environments where sensitive telemetry must never leave the industrial perimeter.

---

## 🚀 Core Philosophy: Local-First & Sovereign AI

| Principle | Implementation |
|---|---|
| **Privacy by Design** | All AI inference runs locally via [Ollama](https://ollama.ai) + `phi4` model — no data leaves the network |
| **Air-Gap Ready** | Zero external dependencies at runtime — MySQL + Node.js is all you need |
| **Sovereign Telemetry** | No cloud analytics, no tracking, no third-party SaaS in the data path |
| **IEC 62443 Aligned** | Security zones, conduit controls and audit trails built into the core architecture |

---

## 🛡️ Key Features

### 🖥️ Command Center Dashboard
- Real-time OT security posture overview (incidents, anomalies, asset health)
- Live KPI cards: active threats, asset count, ML model accuracy, network health
- Integrated alert feed with severity classification

### 📦 Asset Inventory
- Automated discovery and tracking of **PLCs, HMIs, SCADA, RTUs, Gateways**
- Supports Siemens S7-1500, Rockwell Allen-Bradley, Schneider Modicon, ABB
- Per-device criticality scoring, firmware version tracking and last-seen timestamps

### 📡 Live Network Traffic Analysis
- Real-time packet stream with protocol-aware deep inspection
- Native support: **Modbus TCP**, **DNP3**, **EtherNet/IP**, **PROFINET**, **OPC-UA**, **IEC 60870**
- Per-flow anomaly scoring with configurable thresholds

### 🤖 AutoML Threat Detection Engine
| Module | Algorithm | Purpose |
|---|---|---|
| **TRK25** | Random Forest + Isolation Forest + Ensemble | Traffic Recognition & Tracking (25-feature vector) |
| **VoltRuptor** | One-Class SVM + Autoencoder | Power/voltage manipulation & setpoint tampering |
| **Drift Detector** | Statistical baseline comparison | Model staleness & data drift alerting |
| **Feature Store** | Materialized view caching | Low-latency feature retrieval for real-time scoring |

- Train on **HAI 21.03**, **NSL-KDD**, **CICIDS2017** or your own PCAP/CSV uploads
- MLflow-compatible experiment tracking (runs, metrics, artifact lineage)
- Continuous baseline learning with 7-day rolling averages

### 🚨 Incident Management
- Full incident lifecycle: `Open → Investigating → Mitigated → Resolved`
- Filter by **severity**, **status**, and **attack type** (Unauthorized Access, DoS, MITM, Malicious Code, etc.)
- Manual and AutoML-generated incidents unified in a single timeline
- **Attack Simulation** module — run controlled attack scenarios (Modbus Write Injection, DoS Flood, MITM, Logic Bomb) and automatically persist results as real incidents

### 🔬 Forensic Reports
- Per-incident PDF and CSV forensic reports with packet-level evidence
- **Export All Research Notes** — bulk CSV export of all annotated research sessions
- SHAP-based explainability: human-readable reasons for each anomaly flag
- Compliance dashboards (NIST, IEC 62443) with audit trail export

### 🧠 Neo AI Agent
- Conversational OT security assistant powered by local **Ollama** (`phi4`)
- Autonomous log analysis, risk scoring and countermeasure recommendations
- Telegram notification bridge: pushes Critical/High incidents every 5 minutes
- Scheduled stealth NMAP topology scans with diff alerting

### 📊 Data Ingestion Hub
- Upload **PCAP**, **CSV** and **JSON** datasets for training or forensic replay
- Automatic parsing, feature extraction and TRK25 feature mapping
- Per-dataset retention policies and purge automation

---

## 🏗️ Technical Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     NeoFlame Platform                        │
│                                                             │
│  ┌──────────────┐    ┌──────────────────────────────────┐  │
│  │   React UI   │    │         Express API Server        │  │
│  │  (Vite 7)    │◄──►│   tRPC  │  REST  │  WebSocket    │  │
│  │  TailwindCSS │    │  (Node.js 22 + tsx watch)        │  │
│  │  Shadcn/UI   │    └───────────────┬──────────────────┘  │
│  └──────────────┘                    │                      │
│                          ┌───────────▼───────────┐         │
│                          │      Drizzle ORM       │         │
│                          │   MySQL (Production)   │         │
│                          └───────────────────────┘         │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                   Background Services                  │  │
│  │  Traffic Generator │ Baseline Learner │ Drift Detector │  │
│  │  Ensemble Engine   │ Feature Store    │ OSINT Fetcher  │  │
│  │  Neo Notifier      │ NMAP Scheduler   │ Digital Twin   │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─────────────────┐    ┌──────────────────────────────┐  │
│  │  Ollama (local) │    │  MQTT/OPC-UA Live Adapters   │  │
│  │  phi4 model     │    │  (optional, LIVE_DATA=1)     │  │
│  └─────────────────┘    └──────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**Stack:**

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 7, TailwindCSS 4, Shadcn/UI, Recharts, wouter |
| API | Express 4, tRPC 11, Zod 4, WebSocket (ws) |
| Database | MySQL 8 + Drizzle ORM (type-safe schema) |
| Auth | Sovereign Email OTP (Native) — no external cloud providers required |
| AI | Ollama (local) + phi4, SHAP explainability |
| Protocols | Modbus TCP, DNP3, EtherNet/IP, PROFINET, OPC-UA, IEC 60870 |
| DevOps | Docker Compose, Caddy reverse proxy, GitHub Actions CI/CD |

---

## 📸 Screenshots

### 🖥️ Command Center Dashboard
![Dashboard — real-time security posture, KPIs, anomaly charts](docs/screenshots/dashboard.png)

### 🚨 Incident Management
![Incidents — 13 live incidents with severity, status and protocol filters](docs/screenshots/incidents.png)

### 🔬 Forensic Reports
![Reports — PDF/CSV forensic report with IOC timeline and AI analysis](docs/screenshots/reports.png)

### 🤖 AutoML Pipeline
![AutoML — experiment comparison table with XGBoost, Random Forest metrics](docs/screenshots/automl.png)

### 📦 Asset Inventory
![Assets — device registry with IP, protocol, criticality and online status](docs/screenshots/assets.png)

> 🌐 Full live platform: **[https://neoflame.tech](https://neoflame.tech)**

---

## ⚡ Getting Started

### Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 22+ |
| pnpm | 10+ (`npm i -g pnpm`) |
| MySQL | 8.0+ |
| Ollama *(optional)* | Latest — for AI features |

### Quick Install

```bash
# 1. Clone
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo

# 2. Install dependencies
pnpm install

# 3. Configure environment
cp .env.example .env
# Edit .env — set DATABASE_URL and optionally OLLAMA_BASE_URL

# 4. Push DB schema
pnpm db:push

# 5. Seed demo data (optional)
pnpm db:seed

# 6. Start (two terminals)
pnpm dev:api    # Terminal 1 — Express API on :3000
pnpm dev:ui     # Terminal 2 — Vite frontend on :5173
```

Open **http://localhost:5173** 🎉

> **Note:** The platform uses a sovereign email verification system. Check server logs for the OTP code if SMTP is not configured.

---

## 🛠️ Development

```bash
pnpm dev:api        # API backend only (Express + tRPC, port 3000)
pnpm dev:ui         # Frontend only (Vite HMR, port 5173, proxies /api → :3000)
pnpm check          # TypeScript type check (zero errors required)
pnpm test           # Unit tests (Vitest)
pnpm format         # Prettier formatting
pnpm db:push        # Generate + apply DB migrations
```

### Project Structure

```
plc-hmi-automl-demo/
├── client/src/
│   ├── pages/          # React page components (Dashboard, Incidents, Reports…)
│   ├── components/     # Shared UI components
│   ├── contexts/       # React contexts (ReportContext…)
│   └── lib/            # tRPC client, utilities
├── server/
│   ├── _core/          # Express app entry, env config, OAuth, Vite middleware
│   ├── routers.ts      # All tRPC route definitions
│   ├── db.ts           # Drizzle database layer
│   ├── scheduledJobs.ts# Background job orchestration
│   └── *.ts            # Feature services (baseline, drift, ensemble, OSINT…)
├── drizzle/
│   └── schema.ts       # Full database schema (18+ tables)
├── neoagent/           # Neo Telegram bot + Ollama integration
├── .github/workflows/  # CI (build+test), Security (CodeQL+Snyk), Deploy (SSH)
└── docker-compose.prod.yml
```

---

## 🐳 Docker Deployment

```bash
# Production stack (app + MySQL + Caddy reverse proxy)
docker compose -f docker-compose.prod.yml up -d

# Seed the database
docker compose -f docker-compose.prod.yml exec app node scripts/seed.mjs
```

The Caddyfile handles automatic HTTPS. Configure your domain in `.env` and `Caddyfile`.

See [`HOSTINGER_SETUP.md`](HOSTINGER_SETUP.md) for full VPS deployment instructions.

---

## 🔒 Security & CI

| Workflow | Trigger | Purpose |
|---|---|---|
| `ci.yml` | Push / PR | Build + TypeScript check + Vitest tests |
| `security.yml` | Push / PR / Weekly | CodeQL static analysis + Snyk dependency audit |
| `deploy.yml` | Push to `main` | SSH deploy to production VPS |

Security hardening built-in:
- **Helmet.js** — HTTP security headers
- **Rate limiting** — 300 req/15min API, 60 req/min public endpoints
- **CORS allowlist** — strict origin validation in production
- **CodeQL** — continuous JS/TS vulnerability scanning
- **Snyk** — dependency CVE auditing

See [`SECURITY.md`](SECURITY.md) for the full security policy and vulnerability reporting process.

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feat/amazing-feature`
3. Commit your changes: `git commit -m 'feat: add amazing feature'`
4. Push: `git push origin feat/amazing-feature`
5. Open a Pull Request

Please run `pnpm check` and `pnpm test` before submitting.

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<div align="center">

Built with ❤️ for industrial security research  
🌐 [neoflame.tech](https://neoflame.tech) · 📦 [GitHub](https://github.com/iaki1206/plc-hmi-automl-demo) · 🛡️ [Security Policy](SECURITY.md)

</div>
