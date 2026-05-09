<div align="center">

# 🔥 NeoFlame Industrial Protection Center
### **Cyber-Physical Security & Forensic Deep-Packet Inspection (DPI)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Compliance](https://img.shields.io/badge/Compliance-IEC%2062443%20|%20NIS2%20|%20NIST-10b981?style=for-the-badge&logo=shield-check&logoColor=white)](#-compliance--regulatory-framework)

**A sovereign, production-grade OT/ICS protection platform designed for critical infrastructure. Powered by Explainable AI (XAI) and Physics-Informed ML.**

[🌐 Live Environment](https://neoflame.tech) | [📖 Technical Whitepaper](client/src/pages/Whitepaper.tsx) | [🚨 Incident Response](client/src/pages/Threats.tsx)

</div>

---

## 🛰️ Mission-Critical OT Security

**NeoFlame** is a comprehensive **Industrial Protection Center (IPC)** that bridges the gap between traditional IT security and the physical realities of the factory floor. Unlike generic IDS solutions, NeoFlame utilizes the **Astraea Ensemble Architecture** to monitor, detect, and respond to threats at the bit-level of industrial protocols (Modbus TCP, S7comm, DNP3).

### 💎 Core Value Propositions
- **Physics-Informed ML:** Validates network commands against physical process constraints (e.g., pressure/speed limits).
- **Astraea ICS-DPI Engine:** High-fidelity packet inspection with real-time field-mapped context analysis.
- **Immutable Audit Trail:** WORM-compliant log chain with cryptographically linked hash blocks (SHA-256).
- **Forensic Readiness:** Automated evidence collection and signed export (evidence preservation).
- **Sovereign AI:** Fully local inference via **Ollama**, ensuring sensitive OT telemetry never leaves the air-gapped perimeter.

---

## 🏗️ Technical Architecture: The Astraea Ensemble

The heart of NeoFlame is the **Astraea Ensemble**, a multi-layer detection pipeline that eliminates "Black Box" risks in industrial monitoring:

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **L1: Signature** | Snort-style ICS Rules | Immediate detection of known CVEs and protocol abuse (e.g., FC08 Brute Force). |
| **L2: Statistical** | Isolation Forest | Unsupervised detection of zero-day protocol anomalies and timing jitter. |
| **L3: Heuristic** | Random Forest / XGBoost | Heuristic analysis of 25-feature vectors (IAT, Entropy, Window Size). |
| **L4: Physics** | Digital Twin Logic | Validation of setpoint changes against physical safety boundaries. |

---

## 🛡️ Compliance & Regulatory Framework

NeoFlame is built from the ground up to meet the most stringent international standards for Industrial Automation and Control Systems (IACS):

- **IEC 62443:** Full alignment with SR 6.1 (Audit), SR 3.1 (Comm. Auth), and Security Level 2-3 requirements.
- **NIS2 Directive:** Implements Article 21 requirements for incident handling, supply chain security, and vulnerability management.
- **NIST CSF / SP 800-82:** Comprehensive mapping of Identify, Protect, Detect, Respond, and Recover functions.
- **Audit Integrity:** Every action is recorded in an immutable audit trail with a **SHA-256 Hash Chain**, preventing retroactive log tampering.

---

## 🚀 Key Features

### 📡 Astraea Command Center
- **Real-time Anomaly Scoring:** Live stream of network health and detection confidence.
- **Asset Health Monitoring:** Status tracking for PLCs, HMIs, and SCADA nodes.
- **MTTD / FPR Metrics:** Continuous tracking of Mean Time to Detect and False Positive Rates.

### 🔍 Deep Packet Inspection (DPI)
- **Bit-Level Visibility:** Inspect Modbus/S7 payloads down to the register value.
- **Protocol Correlation:** Correlate Modbus writes with subsequent S7/DNP3 activity for lateral movement detection.
- **Live Event Stream:** High-performance, low-latency traffic viewer with anomaly tagging.

### 📖 Incident Response & Playbooks
- **MITRE ATT&CK for ICS:** All incidents are mapped to specific industrial attack techniques.
- **Digital Runbooks:** Step-by-step remediation guides for plant operators.
- **Forensic Exports:** Generate signed JSON/PDF reports with evidence hashes for regulatory submission.

---

## 🛠️ Tech Stack & Deployment

### **Backend**
- **Runtime:** Node.js 20+ (TypeScript)
- **Framework:** tRPC (Type-safe API), Express
- **Database:** MySQL 8+ (Drizzle ORM)
- **AI Core:** Ollama (Local LLM), Python/Scikit-learn (ML Models)

### **Frontend**
- **Framework:** React 18 (Vite)
- **Styling:** Vanilla CSS + Tailwind (Design System)
- **Visuals:** Lucide Icons, Recharts, Framer Motion (Micro-animations)

### **Deployment**
- **Docker:** `docker-compose up -d` (Includes Caddy for SSL/Reverse Proxy)
- **Air-Gap:** No external CDN or API dependencies in the runtime path.

---

## 🚦 Getting Started

1. **Clone the repository:**
   ```bash
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   ```

2. **Setup Environment:**
   ```bash
   cp .env.example .env
   # Add your DB_URL and VITE_NEO_API_KEY
   ```

3. **Install Dependencies:**
   ```bash
   pnpm install
   ```

4. **Launch Development Server:**
   ```bash
   npm run dev
   ```

---

## ⚖️ License & Disclaimer

**License:** MIT.  
**Disclaimer:** NeoFlame is designed for security monitoring and incident response in OT environments. While it includes defensive playbooks, it should be deployed as part of a defense-in-depth strategy and validated in a sandbox environment before production roll-out.

---

<div align="center">
  Developed with ❤️ for the Global OT Security Community.
  <br/>
  <strong>Secure the Process. Protect the People.</strong>
</div>
