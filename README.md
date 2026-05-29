<div align="center">

# 🔥 NeoFlame.tech
### Cyber-Physical Security & Edge AI for Operational Technology (OT)

[![Live Platform](https://img.shields.io/badge/Live%20Platform-neoflame.tech-indigo?style=for-the-badge&logo=shield)](https://neoflame.tech)
[![Research](https://img.shields.io/badge/M.Sc.-Dissertation-rose?style=for-the-badge&logo=graduation-cap)](https://neoflame.tech/research)
[![IEC 62443-4-2](https://img.shields.io/badge/Compliance-IEC%2062443--4--2-amber?style=for-the-badge)](#)

---

*Developed as an M.Sc. Dissertation in Operational Technology (OT) Cybersecurity*  
*By **Cristian Iacob** · 2025–2026*

</div>

---

## 📖 Overview

Sunt student la master și dezvolt **NeoFlame.tech** — o platformă de cercetare pentru detecția anomaliilor în sisteme ICS (Industrial Control Systems), antrenată pe dataset-urile HAI și SWaT. Este o aplicație web React pentru disertație, gratuită pentru cercetare.

NeoFlame is an advanced, research-driven Operational Technology (OT) cybersecurity platform designed to bridge the gap between traditional IT security monitoring and the deterministic constraints of Industrial Control Systems (ICS). 

Unlike conventional IDSs that evaluate network telemetry in isolation, NeoFlame implements a physics-aware, biologically-inspired detection paradigm. It fuses **Machine Learning (AutoML)** with **HAZOP/LOPA safety correlations** to detect cyber-physical anomalies natively at the edge.

---

## 📊 Benchmark Performanță (HAI 21.03 Dataset)

| Model | F1-Score | Precizie | Recall | Timp Inferență (ms) |
|-------|----------|----------|--------|---------------------|
| 1D-CNN | 0.984 | 0.991 | 0.978 | 0.85 |
| Isolation Forest | 0.942 | 0.955 | 0.931 | **0.12** |
| LSTM (Baseline) | 0.961 | 0.970 | 0.952 | 4.20 |
| GRU | 0.975 | 0.982 | 0.968 | 2.15 |

*(Date extrase din experimentele rulate în modulul NeoFlame AutoML Engine)*

---

## 🏗️ Arhitectură Asimetrică

Sistemul este împărțit într-un server central pentru MLOps (heavy lifting) și agenți TinyML pe edge pentru inferență deterministă.

```ascii
┌─────────────┐     ┌─────────────┐
│ Web Console │◄───►│ tRPC Server │
│ (React/Vite)│     │  (Node.js)  │
└─────────────┘     └─────────────┘
       ▲                   ▲
       │ WebSocket         │ gRPC / REST
       ▼                   ▼
┌─────────────┐     ┌─────────────┐
│  Live Edge  │◄───►│   AutoML    │
│  Inference  │     │   Engine    │
└─────────────┘     └─────────────┘
       ▲                   ▲
       │                   │
       ▼                   ▼
┌─────────────┐     ┌─────────────┐
│  HAI/SWaT   │     │  PostgreSQL │
│   Datasets  │     │    (Logs)   │
└─────────────┘     └─────────────┘
```

---

## 🚀 Live Demo

**[https://neoflame.tech](https://neoflame.tech)**

**Module Principale:**
- `/` — Dashboard principal (Monitorizare și starea activelor)
- `/data-ingestion` — Preprocesare dataset-uri (PCAP, CSV, JSON, PDF)
- `/automl` — Antrenare model AutoML
- `/experiments` — Rezultate și benchmark-uri

<!-- TODO: add screenshot of the main dashboard here -->
<!-- ![NeoFlame Dashboard](/docs/dashboard.png) -->

---

## 🛠️ Technology Stack

| Domain | Technologies |
|---|---|
| **Frontend** | React 19.x, TypeScript, Vite, TailwindCSS, shadcn/ui, Recharts |
| **Backend** | Node.js, Express, tRPC, Drizzle ORM, WebSocket |
| **Edge/ML** | TinyML concepts, Isolation Forests, 1D-CNN |
| **Deploy** | Docker, Caddy, CI/CD GitHub Actions |

---

## 💻 Getting Started (Local Development)

### Prerequisites
- Node.js (v20+)
- `pnpm` package manager
- Git

### Installation Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   cd plc-hmi-automl-demo
   ```

2. **Install dependencies:**
   ```bash
   # Use legacy peer deps if Vite plugins conflict
   npm install --legacy-peer-deps
   ```

3. **Configure Environment:**
   Copy the `.env.example` file to `.env` and adjust variables.
   ```bash
   cp .env.example .env
   ```

4. **Start the Development Server:**
   ```bash
   npm run dev
   ```
   *The application will launch concurrently (Vite UI + Express Backend) on `http://localhost:5000`.*

---

## ⚖️ License

**Copyright © 2025–2026 Cristian Iacob. All rights reserved.**

This platform is proprietary software developed for academic research purposes. Unauthorized commercial use, reproduction, or deployment in live production critical infrastructure environments without explicit safety validation is prohibited.
