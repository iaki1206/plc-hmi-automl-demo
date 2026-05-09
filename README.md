# 🛡️ NeoFlame: Autonomous Cyber-Physical Protection Platform

![NeoFlame Architecture](https://img.shields.io/badge/Architecture-Zero%_Trust-indigo?style=for-the-badge)
![Compliance](https://img.shields.io/badge/Compliance-IEC_62443_%7C_NIST_800--82-emerald?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Production_Ready-blue?style=for-the-badge)

NeoFlame is a next-generation **Operational Technology (OT) Cybersecurity Platform** built for critical infrastructure. Moving beyond traditional IT network monitoring, NeoFlame actively correlates live industrial network telemetry with physical engineering safety bounds (HAZOP/LOPA) to provide an unprecedented **Process-Aware Security** posture.

## 🌟 Unique Competitive Differentiators

What separates NeoFlame from traditional "Black Box" OT security vendors (like Claroty, Dragos, or Nozomi)? NeoFlame offers four completely unique, advanced capabilities that transform the platform from a *passive detector* to an *active cyber-physical protector*:

### 1. Process-Aware Security (HAZOP Integration)
*The only platform that integrates physical safety engineering with cybersecurity.*
- **Contextual Alerts:** A network anomaly is no longer just "Modbus Tampering." NeoFlame maps the anomaly to HAZOP nodes (e.g., *Node 5: Reactor Temperature*), identifying the physical consequence (*Runaway Reaction*) and the impacted Safety Instrumented Function (SIF).
- **Risk Prioritization:** Vulnerabilities and alerts are prioritized based on physical impact, not just CVSS scores.

### 2. Autonomous Hardening
*Closing the gap between detection and remediation.*
- **Virtual Patching Engine:** Automatically deploys DPI filtering rules (e.g., blocking Modbus Function 90) the moment a CVE is detected to prevent exploitation without taking the PLC offline.
- **CMMS Orchestration:** Integrates seamlessly with SAP PM/IBM Maximo to automatically schedule physical firmware updates during designated maintenance windows.

### 3. Digital Twin Security Sandbox
*Eliminate "Friendly Fire" during Incident Response.*
- **What-If Simulation:** Test automated response playbooks against a high-fidelity digital replica of your OT network. 
- **Financial Impact Forecasting:** If a playbook attempts to isolate a compromised PLC, the Twin calculates the exact downtime and financial impact (e.g., "Isolating this PLC drops 3 HMIs and costs €200k/hr") before the action ever executes in production.

### 4. Cross-Protocol Correlation for APTs
*Advanced Persistent Threat (APT) tracking across boundaries.*
- **Unified Attack Timelines:** Tracks sophisticated kill chains (like PIPEDREAM or VOLTZYTE) that begin with DNS beaconing, traverse Modbus for reconnaissance, and execute impact via DNP3 or OPC-UA.

---

## 🏗️ Core Platform Features

### Deep Packet Inspection (Astraea ICS-DPI)
A fully transparent, kernel-level bypass (DPDK/XDP) inspection engine capable of parsing L7 semantics at 10 Gbps line rates. 
- Deep semantic understanding of **Modbus TCP, DNP3, CIP, S7comm, and OPC-UA**.
- Register-level tracking and anomaly detection for critical holding/input registers.

### Compliance & Governance (Glass Box Architecture)
Built for CISO and Auditor visibility.
- **Continuous Gap Analysis:** Live mapping of Achieved Security Levels (SL-A) vs Target Security Levels (SL-T) against **IEC 62443** and **NIST SP 800-82**.
- **Cryptographic Evidence Vault:** Secures forensic logs with SHA-256 hashes to guarantee non-repudiation during post-incident audits.

### Microsegmentation & Zero Trust
- Visually map communication policies between enclaves.
- **Strict Enforcement Mode** automatically drops any lateral movement attempts outside the established baseline.

### Interactive Purdue Model Topology
- Automatically discovers assets and structures them strictly according to the **Purdue Enterprise Reference Architecture** (L0 Field Devices to L3 Operations).

---

## 🛠️ NeoFlame Ecosystem & Developer Hub

NeoFlame is built to be extended, not siloed. We provide an open ecosystem:
- **Developer Portal:** Complete REST API documentation (Swagger), SDKs for Python/Go, and parsers for proprietary protocols.
- **NeoFlame Academy:** Certified training programs from "OT Security Fundamentals" to advanced "Platform Administration."
- **Open-Source Community:** Pre-built integrations (e.g., Splunk Apps, SOAR playbooks) hosted publicly on GitHub.

## 🚀 Getting Started

### Prerequisites
- Node.js (v20+)
- PNPM (v8+)
- MySQL or PostgreSQL (for the Drizzle ORM backend)

### Installation
```bash
# Clone the repository
git clone https://github.com/neoflame-security/neoflame-platform.git

# Install dependencies
pnpm install

# Push database schema
pnpm db:push

# Start the development server
pnpm dev
```

### Production Deployment
The platform is fully containerized and ready for VPS/Kubernetes orchestration. Please refer to the `/docs/deployment.md` for Nginx reverse proxy and SSL termination configurations.

---

## 📜 License & Disclaimer

**License:** Cristian Iacob.

**Disclaimer:** NeoFlame is designed for security monitoring and incident response in OT environments. While it includes defensive playbooks, it should be deployed as part of a defense-in-depth strategy and validated in a sandbox environment before production roll-out.
