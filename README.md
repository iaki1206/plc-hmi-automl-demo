<div align="center">

# 🔥 NeoFlame.tech
### ICS Anomaly Detection Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-neoflame.tech-indigo?style=for-the-badge&logo=shield)](https://neoflame.tech)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![Hermes AI](https://img.shields.io/badge/Agent-Hermes_AI-blue?style=for-the-badge&logo=openai)](https://neoflame.tech)
[![Model](https://img.shields.io/badge/Model-qwen2.5:7b--64k-amber?style=for-the-badge&logo=ollama)](https://ollama.ai)

---

*Developed as a Master's Dissertation Project in Operational Technology Cybersecurity*

</div>

---

## 📖 Overview

NeoFlame is an advanced, research-oriented Operational Technology (OT) cybersecurity platform for detecting anomalies in Industrial Control Systems (ICS). Powered by the **Hermes AI Copilot** running a local `qwen2.5:7b-64k` model via Ollama, NeoFlame orchestrates complex inference data through a custom TRPC backend, featuring a handcrafted UI tailored for rigorous cyber-physical security analysis and international compliance standards.

---

## 🧩 Modules Overview

| Module | Route | Description |
|---|---|---|
| **Dashboard** | `/` | Real-time overview of the system state, assets, and active anomaly alerts. |
| **Data Ingestion** | `/data-ingestion` | 8-step rigorous SWaT ingestion pipeline, real CSV parsing, and live Inference Playback (1 sample/sec). |
| **Hermes Copilot** | `/hermes` | AI Agent interface with live chat, Reasoning Traces, and the **Hermes State Inspector** for JSON system state diffs. |
| **AutoML Engine** | `/automl` | Train and optimize detection models using automated machine learning workflows. |
| **Experiments** | `/experiments` | Execute controlled cyber-physical perturbations and evaluate model inference overhead. |

---

## 🛠️ Technology Stack

| Component | Technology | Description |
|---|---|---|
| **AI Agent** | Hermes Copilot | Autonomous agent orchestrating anomaly workflows, tool calling, and active OT compliance evaluation. |
| **LLM Model** | Ollama (`qwen2.5:7b-64k`) | Local, deterministic language model optimized for agentic tool calling (64k context). |
| **Backend API** | tRPC & Express | End-to-end type-safe API for serving ML models and handling Hermes agent inference state. |
| **Frontend Strategy** | React & Tailwind | Fully handcrafted UI emphasizing real-time Recharts visualizations and strict algorithmic adherence. |
| **Training Data** | HAI 1.0 & SWaT | Rigorous, peer-reviewed industrial datasets for model validation. |

---

## 🏗️ Architecture

```ascii
┌─────────────────────────────────────────┐
│         Ollama Server                   │
│    ┌─────────────────────────────┐      │
│    │   qwen2.5:7b-64k            │      │
│    │   (custom Modelfile)        │      │
│    │   - num_ctx: 64000          │      │
│    └─────────────────────────────┘      │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │  Hermes Copilot    │               │
│    │  - Chat & Reasoning│               │
│    │  - Tool calling    │               │
│    │  - Memory & State  │               │
│    └────────────────────┘               │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │    tRPC Backend    │               │
│    │ (Data Ingestion &  │               │
│    │  Compliance Core)  │               │
│    └────────────────────┘               │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │    React UI Client │               │
│    └────────────────────┘               │
└─────────────────────────────────────────┘
```

---

## 🛡️ Hermes OT Compliance Skills

Hermes comes natively equipped with a dynamically loaded skill registry ensuring alignment with global cybersecurity frameworks:

- **IEC 62443 Compliance:** Verifies OT architecture alignment with zones and conduits standards.
- **NIS2 Reporting:** Formats critical OT alerts for EU NIS2 Directive rapid reporting (under 24h).
- **NIST SP 800-82 Rev.3:** Enforces security controls specifically mapped for Industrial Control Systems.
- **ISO 27001 OT Audit:** Correlates ICS traffic logs for Information Security Management audits.

---

## 🤖 Ollama Setup

To run the Hermes AI engine locally, you must configure Ollama, pull the required model, and critically, **expand the context window to 64,000 tokens** to support agentic tool calling.

1. **Install Ollama:** Follow the instructions at [ollama.ai](https://ollama.ai) or run:
   ```bash
   curl -fsSL https://ollama.com/install.sh | sh
   ```
2. **Pull the Base Model:** Download the highly efficient Qwen model.
   ```bash
   ollama pull qwen2.5:7b
   ```
3. **Create the Custom 64k Context Model:** Hermes Agent requires a minimum of 64,000 tokens of context. The default Ollama configuration is insufficient. Create a custom `Modelfile`:
   ```bash
   echo -e "FROM qwen2.5:7b\nPARAMETER num_ctx 64000" > Modelfile
   ollama create qwen2.5-7b-64k -f Modelfile
   ```
4. **Serve the Model:** Start the local Ollama API server.
   ```bash
   ollama serve
   ```

---

## 📊 Datasets & Ingestion

NeoFlame relies on standard academic datasets to benchmark detection rates against industrial processes. The platform features an **Interactive Ingestion Pipeline** demonstrating:
1. Schema Validation (FIT101, LIT101)
2. Stabilization Dropping (2,160 samples)
3. MinMax Normalization & Sliding Window (60 timesteps)
4. Label Encoding & Stratified Split

- **[HAI 1.0 (HIL-based Augmented ICS)](https://github.com/icsdataset/hai)** (1.2M samples, 86 features)
- **[SWaT (Secure Water Treatment)](https://github.com/icsdataset/swat)** (496K samples, 51 features)

---

## 💻 Installation & Usage

1. **Clone the repository:**
   ```bash
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   cd plc-hmi-automl-demo
   ```
2. **Start the backend and frontend:**
   ```bash
   npm install
   npm run dev
   ```
3. **Start the Ollama Server** (in a separate terminal):
   ```bash
   ollama serve
   ```
4. **Launch the Platform:** Open `http://localhost:5000` in your browser.

---

## ✉️ Contact

- **Website:** [https://neoflame.tech](https://neoflame.tech)
- **Email:** email@neoflame.tech

---

## ⚖️ License

This project is licensed under the **MIT License**. See the `LICENSE` file for details.
