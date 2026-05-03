# NeoFlame ICS Security Platform

> **Industrial Control System security monitoring, AI-powered threat detection, and OT network analysis.**

[![CI](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/ci.yml)
[![Security Scan](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/security.yml/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions/workflows/security.yml)

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Quick Start](#quick-start)
4. [Configuration](#configuration)
5. [AI Orchestration Setup](#ai-orchestration-setup)
6. [NeoAgent — Distributed Probes](#neoagent--distributed-probes)
7. [Data Ingestion](#data-ingestion)
8. [Security Scanning](#security-scanning)
9. [API Reference](#api-reference)
10. [Architecture](#architecture)

---

## Overview

NeoFlame is a **production-ready ICS/OT security monitoring platform** designed for industrial environments running Modbus, DNP3, PROFINET, OPC-UA, and EtherNet/IP protocols.

It combines:
- **Real-time OT traffic monitoring** with protocol-aware anomaly detection
- **AutoML pipeline** for training custom anomaly detection models on your network data
- **Neo AI Engine** — integrates with local Ollama + OpenClaw for autonomous security analysis
- **Distributed edge agents (NeoAgent)** for monitoring isolated OT segments
- **Automated incident management** with Telegram push notifications

---

## Features

| Feature | Status | Notes |
|---------|--------|-------|
| Live OT Traffic Monitor | ✅ Active | Modbus, DNP3, PROFINET, OPC-UA, EtherNet/IP |
| AutoML Pipeline | ✅ Active | HAI-21.03 dataset + custom uploads |
| Neo AI Engine | ✅ Active | OpenClaw fallback via local Ollama |
| NeoAgent Edge Probes | ✅ Active | Python agent, deployable on Pi/mini PC |
| NMAP Stealth Scanning | ✅ Active | Auto-scheduled every 6 hours |
| Telegram Notifications | ✅ Active | Critical incidents pushed to Neo bot |
| Data Ingestion | ✅ Active | PCAP, CSV, JSON, IPYNB |
| Incident Management | ✅ Active | Auto-create from threshold violations |
| OSINT / Threat Intel | ⚠️ Needs config | Requires `OSINT_HUB_BASE_URL` |
| OpenClaw External | ⚠️ Needs config | Requires `OPENCLAW_BASE_URL` |

---

## Quick Start

### Prerequisites
- Docker + Docker Compose
- Git

### 1. Clone & Configure

```bash
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo
cp .env.example .env   # edit with your values
```

### 2. Start with Docker Compose

```bash
docker compose -f docker-compose.local.yml up -d
```

App will be available at **http://localhost**

### 3. First-time setup

The system automatically:
- Seeds 9 OT topology nodes (PLCs, RTUs, SCADA servers)
- Starts OT traffic simulation (Modbus, DNP3 packets every 5s)
- Runs an initial AI security scan

---

## Configuration

### Environment Variables

Create a `.env` file (or set in docker-compose):

```env
# ── Database ────────────────────────────────────────────────────────
DATABASE_URL=mysql://user:password@db:3306/neoflame

# ── Neo AI Engine ───────────────────────────────────────────────────
NEO_API_KEY=neo-neoflame-secret-key-2026
# Key used by NeoAgent probes when sending data to /api/neo/*

# ── Telegram Push Notifications ─────────────────────────────────────
NEO_TELEGRAM_BOT_TOKEN=<your-bot-token>
# Get from: https://t.me/BotFather
NEO_TELEGRAM_CHAT_ID=<your-chat-id>
# Your Telegram user/group ID where Neo sends alerts

# ── OpenClaw External AI Hub ─────────────────────────────────────────
OPENCLAW_BASE_URL=https://your-openclaw-instance.com
OPENCLAW_API_KEY=<your-openclaw-key>
OPENCLAW_ENABLED=true

# ── OSINT Hub ────────────────────────────────────────────────────────
OSINT_HUB_BASE_URL=https://your-osint-hub.com
OSINT_HUB_API_KEY=<your-osint-key>

# ── Snyk (for CI security scanning) ──────────────────────────────────
# Add to GitHub Secrets: SNYK_TOKEN
# Get from: https://app.snyk.io/account

# ── Storage (S3-compatible, optional) ────────────────────────────────
BUILT_IN_FORGE_API_URL=<s3-compatible-url>
BUILT_IN_FORGE_API_KEY=<api-key>
```

### Minimal `.env` (local development)

```env
DATABASE_URL=mysql://neoflame:neoflame@db:3306/neoflame
NEO_API_KEY=neo-neoflame-secret-key-2026
NODE_ENV=development
```

---

## AI Orchestration Setup

NeoFlame uses a **layered AI architecture**:

```
┌─────────────────────────────────────────────────┐
│                 NeoFlame Platform                │
│                                                  │
│  ┌──────────────┐    ┌───────────────────────┐  │
│  │  Neo Engine  │◄───│  OpenClaw Assistant   │  │
│  │  (built-in)  │    │  (UI component)       │  │
│  └──────┬───────┘    └───────────────────────┘  │
│         │                                        │
│         ▼                                        │
│  ┌──────────────┐    ┌───────────────────────┐  │
│  │  /api/neo/*  │    │  External OpenClaw Hub│  │
│  │  status      │    │  (optional, HTTPS)    │  │
│  │  alerts      │    └───────────────────────┘  │
│  │  ot-ingest   │                                │
│  └──────────────┘                                │
└─────────────────────────────────────────────────┘
         │
         ▼ (if configured)
┌─────────────────────┐
│   Ollama + Neo Bot  │
│   (Telegram)        │
│   - phi4 / qwen3    │
│   - OpenClaw skills │
└─────────────────────┘
```

### Option A: Neo Engine only (default, no config needed)

Works out of the box. Neo AI card fetches from `/api/neo/status` and `/api/neo/alerts`.
Risk score calculated from real incident data.

### Option B: Ollama + NeoSentinel integration

1. Install Ollama on your server:
```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull phi4
```

2. Configure NeoSentinel bot (separate repo):
```env
OLLAMA_BASE_URL=http://localhost:11434
NEOFLAME_URL=http://your-neoflame-server
NEO_KEY=neo-neoflame-secret-key-2026
TELEGRAM_BOT_TOKEN=<bot-token>
```

3. Set Telegram env in NeoFlame:
```env
NEO_TELEGRAM_BOT_TOKEN=<same-bot-token>
NEO_TELEGRAM_CHAT_ID=<your-chat-id>
```

Result: **Critical incidents are automatically pushed to Neo via Telegram every 5 minutes.**

### Option C: External OpenClaw Hub (enterprise)

```env
OPENCLAW_BASE_URL=https://openclaw.yourdomain.com
OPENCLAW_API_KEY=<key>
OPENCLAW_ENABLED=true
NODE_ENV=production
```

> ⚠️ OpenClaw requires HTTPS in production mode. Private IPs are blocked.

---

## NeoAgent — Distributed Probes

Deploy **NeoAgent** in each OT network segment to collect real traffic data.

### Quick Deploy (Docker)

```bash
docker run -d \
  --name neoagent-vlan10 \
  --network host \
  -e NEO_SERVER=http://neoflame.your-domain.com \
  -e NEO_KEY=neo-neoflame-secret-key-2026 \
  -e PROBE_ID=agent-vlan10-plc \
  -e INTERVAL=30 \
  --restart unless-stopped \
  neoagent:latest
```

### Quick Deploy (bare Python)

```bash
pip3 install requests pymodbus
export NEO_SERVER=http://neoflame.your-domain.com
export NEO_KEY=neo-neoflame-secret-key-2026
export PROBE_ID=agent-scada-01
python3 neoagent/neoagent.py
```

### With Modbus Register Polling

```bash
export MODBUS_TARGETS='[
  {"host": "192.168.10.5", "unit": 1, "registers": [0,1,2,3,4]},
  {"host": "192.168.10.6", "unit": 1, "registers": [0,1,2]}
]'
python3 neoagent/neoagent.py
```

### What NeoAgent collects (every 30s)

- **ARP table** — discovers all devices in the local segment
- **Open OT ports** — 502/Modbus, 20000/DNP3, 44818/EtherNet/IP, 4840/OPC-UA, etc.
- **Traffic stats** — bytes/packets from network interface
- **Modbus registers** — passive read from configured PLCs
- **Local anomaly flags** — new device detected, traffic spikes

### Recommended deployment per segment

| Network Segment | Agent | Hardware |
|----------------|-------|----------|
| VLAN 10 — PLCs/RTUs | Agent-01 | Raspberry Pi 4 (~50€) |
| VLAN 20 — SCADA/HMI | Agent-02 | Mini PC (N100, ~120€) |
| VLAN 30 — DMZ | Agent-03 | Docker on existing server |
| VLAN 40 — Engineering | Agent-04 | Docker on EWS |

---

## Data Ingestion

Supported file formats for training data and traffic analysis:

| Format | Extension | Parser | Use Case |
|--------|-----------|--------|----------|
| PCAP | `.pcap`, `.pcapng` | Native TS parser | Real network captures |
| CSV | `.csv` | Column-mapped | SIEM exports, datasets |
| JSON | `.json` | Multi-fallback parser | API exports, NDJSON |
| Jupyter Notebook | `.ipynb` | Cell extractor | ML research notebooks |

### Upload via UI

Navigate to **Data Ingestion Hub** → drag & drop or click to browse.

### Upload via API

```bash
curl -X POST http://localhost/api/ingest/upload \
  -H "Cookie: session=<your-session>" \
  -F "file=@capture.pcap"
```

### Sync to modules after upload

After upload, click ⚡ to sync records to:
- **Live Traffic** — adds up to 1,000 records to traffic log
- **Incidents** — creates incidents for attack-labeled records
- **AutoML** — uses records in next training run

---

## Security Scanning

### GitHub Actions (automated)

Three workflows run automatically:

| Workflow | Trigger | Tools |
|----------|---------|-------|
| `ci.yml` | Push / PR | TypeScript, Tests, Build |
| `security.yml` | Push / PR / Weekly | Snyk, CodeQL, Trivy, Gitleaks |
| `deploy.yml` | Push to main | Docker build + VPS deploy |

### Setup Snyk token (required for Snyk scan)

1. Create account at https://app.snyk.io
2. Go to Account Settings → API Token
3. Add to GitHub repo: **Settings → Secrets → SNYK_TOKEN**

### Run security audit locally

```bash
# pnpm built-in audit (no token needed)
pnpm audit --audit-level=high

# Snyk CLI (requires SNYK_TOKEN)
npm install -g snyk
snyk auth
snyk test --severity-threshold=high

# Trivy (Docker image scan)
docker build -t neoflame:local .
trivy image neoflame:local --severity HIGH,CRITICAL
```

### Dependency override policy

Known vulnerabilities already addressed via `pnpm.overrides` in `package.json`:

| Package | Reason | Override |
|---------|--------|----------|
| `axios` | ReDoS CVE | `1.13.5` |
| `tar` | Path traversal | `7.5.11` |
| `path-to-regexp` | ReDoS | `0.1.13` |
| `minimatch` | ReDoS | `9.0.7` |
| `lodash` | Prototype pollution | `4.18.0` |
| `nanoid` | Low entropy (via tailwindcss) | `3.3.7` |

---

## API Reference

### Neo Bot API (`/api/neo/*`)

All endpoints require `X-Neo-Key` header (matches `NEO_API_KEY` env var).

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/neo/status` | System health, incident counts — **public** |
| GET | `/api/neo/alerts` | Active Critical/High incidents |
| POST | `/api/neo/ot-ingest` | Receive data from NeoAgent probes |
| POST | `/api/neo/command` | Send command (start scan, etc.) |
| GET | `/api/neo/topology` | OT network topology nodes |

### NeoAgent ingest payload

```json
POST /api/neo/ot-ingest
X-Neo-Key: neo-neoflame-secret-key-2026

{
  "probeId": "agent-vlan10",
  "device": "agent-vlan10",
  "protocol": "NeoAgent",
  "arpTable": [
    { "ip": "192.168.10.5", "mac": "00:11:22:33:44:55" }
  ],
  "listeningPorts": [502, 44818],
  "localAnomalyFlag": false,
  "collectedAt": "2026-05-03T08:00:00Z",
  "metadata": {
    "iface_stats": { "rx_bytes": 12345, "tx_bytes": 6789 },
    "modbus_reads": [
      { "device": "192.168.10.5", "registers": { "0": 1200, "1": 0 } }
    ]
  }
}
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        NeoFlame Stack                           │
│                                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │  React   │  │  tRPC    │  │ Express  │  │   MySQL 8    │  │
│  │  Vite    │◄─┤  Router  ├─►│  Server  ├──┤   Database   │  │
│  │  Recharts│  │  Zod     │  │  Multer  │  │   Drizzle ORM│  │
│  └──────────┘  └──────────┘  └────┬─────┘  └──────────────┘  │
│                                    │                            │
│             ┌──────────────────────┼──────────────────────┐   │
│             │                      │                       │   │
│     ┌───────▼──────┐   ┌──────────▼──────┐  ┌──────────┐ │   │
│     │  Scheduled   │   │  ingestionRoutes│  │  wsProgress│ │   │
│     │    Jobs      │   │  PCAP/CSV/JSON  │  │  WebSocket │ │   │
│     │  - Traffic   │   │  IPYNB parser   │  └──────────┘ │   │
│     │  - NMAP 6h   │   └─────────────────┘               │   │
│     │  - Neo push  │                                      │   │
│     │  - Baseline  │                                      │   │
│     └──────────────┘                                      │   │
│                                                           │   │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              │                               │
    ┌─────────▼──────────┐       ┌────────────▼────────────┐
    │   NeoAgent Probes  │       │   Neo Telegram Bot      │
    │   (Python, OT nets)│       │   (Ollama + OpenClaw)   │
    │   - ARP polling    │       │   - Receives alerts     │
    │   - Modbus read    │       │   - AI analysis         │
    │   - Port scanning  │       │   - Commands NeoFlame   │
    └────────────────────┘       └─────────────────────────┘
```

---

## License

MIT — see [LICENSE](LICENSE)
