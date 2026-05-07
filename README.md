# SentinelGuard OT: Enterprise PLC HMI & Security Analytics

SentinelGuard (formerly NeoFlame) is a state-of-the-art, local-first industrial control system (ICS) security platform. Designed for high-security, air-gapped environments, it provides real-time monitoring, anomaly detection, and automated threat intelligence without relying on external cloud services.

## 🚀 Core Philosophy: Local-First & Sovereign AI

SentinelGuard is engineered to meet the strict requirements of **IEC 62443**. By prioritizing local inference and on-premise data processing, it ensures that sensitive telemetry and network logs never leave the industrial perimeter.

- **Neo AI Core**: Powered by a local **Ollama** instance running the **phi4** model. "Neo" provides autonomous log analysis, risk scoring, and interactive security assistance entirely offline.
- **Privacy by Design**: All external cloud integrations (OpenClaw, ClipPaer) have been removed to eliminate telemetry leakage and external dependencies.
- **Air-Gapped Ready**: The entire platform, from database to AI inference, is designed to run in isolated OT networks.

## 🛡️ Key Features

### 1. Advanced OT Monitoring
- **Asset Inventory**: Automated discovery and tracking of PLCs (Siemens S7, Rockwell), HMIs, and Gateways.
- **Live Traffic Visualization**: Real-time network flow analysis with protocol-specific deep packet inspection (Modbus, EtherNet/IP, PROFINET).
- **OT Topology Map**: Interactive visualization of network hierarchy and device relationships.

### 2. AI-Driven Threat Detection (AutoML)
- **TRK25 Engine**: Traffic Recognition & Tracking using 25 key features for high-fidelity anomaly detection.
- **VoltRuptor Module**: Specialized detection for power manipulation and setpoint tampering attacks.
- **Ensemble Learning**: Combines Random Forest and Isolation Forest models for robust detection on datasets like HAI 21.03 and SWaT.

### 3. Forensic & Compliance
- **Explainable AI (SHAP)**: Human-readable explanations for why specific network packets were flagged as anomalous.
- **Baseline Analytics**: Continuous learning of "normal" industrial process behavior with drift detection.
- **Compliance Dashboards**: Real-time monitoring against security standards (NIST, IEC 62443).

## 🛠️ Technical Architecture

- **Frontend**: React (Vite) + TailwindCSS + Shadcn/UI + Framer Motion.
- **Backend**: Node.js (Express) + tRPC for type-safe API communication.
- **Database**: MySQL (Production) / SQLite (Dev) with Drizzle ORM.
- **AI Stack**: Ollama (Local Server) + phi4 model.
- **Industrial Protocols**: Native support for Modbus TCP, EtherNet/IP, and PROFINET via specialized adapters.

## 🚦 Getting Started

### Prerequisites
- Node.js 22+
- MySQL Server (Local)
- Ollama (running `phi4` model)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   ```
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Setup environment:
   ```bash
   cp .env.example .env
   # Configure DATABASE_URL and OLLAMA_HOST
   ```
4. Push database schema:
   ```bash
   pnpm db:push
   ```
5. Run the application:
   ```bash
   pnpm dev
   ```

## 🔒 Security Hardening
SentinelGuard includes built-in security workflows:
- **CodeQL**: Continuous static analysis for vulnerability detection.
- **Snyk**: Dependency auditing and vulnerability scanning.
- **Trivy**: Container image scanning for production deployments.

---
**Disclaimer**: This platform is designed for industrial security research and enterprise OT protection. Always follow internal safety protocols when deploying in live ICS environments.
