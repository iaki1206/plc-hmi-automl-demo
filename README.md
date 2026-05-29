<div align="center">

# 🔥 NeoFlame.tech
### ICS Anomaly Detection Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-neoflame.tech-indigo?style=for-the-badge&logo=shield)](https://neoflame.tech)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![Hermes AI](https://img.shields.io/badge/Agent-Hermes_AI-blue?style=for-the-badge&logo=openai)](https://neoflame.tech)
[![Model](https://img.shields.io/badge/Model-qwen2.5:7b--64k-amber?style=for-the-badge&logo=ollama)](https://ollama.ai)
[![Neo](https://img.shields.io/badge/State-Neo-purple?style=for-the-badge)](#)

---

*Developed as a Master's Dissertation Project in Operational Technology Cybersecurity*

</div>

---

## 📖 Overview

NeoFlame is an advanced, research-oriented Operational Technology (OT) cybersecurity platform for detecting anomalies in Industrial Control Systems (ICS). Powered by the Hermes AI agent running a local `qwen2.5:7b-64k` model via Ollama, NeoFlame orchestrates complex inference data through a custom `Neo` state management core, featuring a handcrafted UI tailored for rigorous cyber-physical security analysis.

---

## 🧩 Modules Overview

| Module | Route | Description |
|---|---|---|
| **Dashboard** | `/` | Real-time overview of the system state, assets, and active anomaly alerts. |
| **Data Ingestion** | `/data-ingestion` | Ingest, parse, and visualize datasets (PCAP, CSV, JSON) into the pipeline. |
| **AutoML Engine** | `/automl` | Train and optimize detection models using automated machine learning workflows. |
| **Experiments** | `/experiments` | Execute controlled cyber-physical perturbations and evaluate model inference overhead. |

---

## 🛠️ Technology Stack

| Component | Technology | Description |
|---|---|---|
| **AI Agent** | Hermes AI | Autonomous agent orchestrating anomaly workflows. |
| **LLM Model** | Ollama (`qwen2.5:7b-64k`) | Local, deterministic language model optimized for agentic tool calling (64k context). |
| **State Management** | Neo | Custom Pub/Sub vanilla JS core for global state synchronization. |
| **Frontend Strategy** | Vibe Coding | Fully handcrafted, manual UI without bloated commercial frameworks. |
| **Training Data** | HAI 1.0 & SWaT | Rigorous, peer-reviewed industrial datasets for model validation. |

---

## 🏗️ Architecture

```ascii
┌─────────────────────────────────────────┐
│         Ollama Server                   │
│    ┌─────────────────────────────┐      │
│    │   qwen2.5:7b-64k          │      │
│    │   (custom Modelfile)        │      │
│    │   - num_ctx: 64000          │      │
│    └─────────────────────────────┘      │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │   Hermes Agent     │               │
│    │   (Nous Research)  │               │
│    │   - Skills system  │               │
│    │   - Memory         │               │
│    │   - Tool calling   │               │
│    └─────────────────────┘               │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │        Neo          │               │
│    │   (State Core)      │               │
│    └─────────────────────┘               │
│              ↑                          │
│    ┌─────────┴──────────┐               │
│    │    Vibe Coding UI   │               │
│    └─────────────────────┘               │
└─────────────────────────────────────────┘
```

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
5. **Configure Hermes:** In your Hermes configuration (`~/.hermes/config.yaml`), point the agent to the custom endpoint:
   ```yaml
   model:
     default: qwen2.5-7b-64k
     provider: custom
     base_url: http://localhost:11434/v1
     context_length: 64000
   ```

---

## 📊 Datasets

NeoFlame relies on standard academic datasets to benchmark detection rates against industrial processes:

- **[HAI 1.0 (HIL-based Augmented ICS)](https://github.com/icsdataset/hai)** 
  - **Size:** 1.2M samples (7 days)
  - **Features:** 86 process variables
  - **Anomalies:** ~10% attack data
- **[SWaT (Secure Water Treatment)](https://github.com/icsdataset/swat)**
  - **Size:** 496K samples (11 days)
  - **Features:** 51 process variables
  - **Anomalies:** ~10% attack data

---

## 📈 Benchmark Results

| Dataset | Model | Accuracy | Precision | Recall | F1-Score |
|---------|-------|----------|-----------|--------|----------|
| **HAI** | LSTM | 94.2% | 93.8% | 95.1% | **94.4%** |
| **HAI** | GRU | - | - | - | - |
| **SWaT**| LSTM | - | - | - | - |
| **SWaT**| GRU | - | - | - | - |

*(Note: Additional GRU and SWaT metrics are currently being evaluated and will be published in the final dissertation paper).*

---

## 💻 Installation & Usage

1. **Clone the repository:**
   ```bash
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   cd plc-hmi-automl-demo
   ```
2. **Start the Ollama Server** (in a separate terminal):
   ```bash
   ollama serve
   ```
3. **Launch the Platform:** Simply open the entry point in your browser (assuming static Vibe Coding delivery):
   ```bash
   start index.html
   ```

---

## 📂 Repository Structure

```text
plc-hmi-automl-demo/
├── client/
│   └── src/
│       ├── neo/                # Custom Pub/Sub state management
│       ├── pages/              # UI Modules (Dashboard, Ingestion, AutoML)
│       └── components/         # Reusable Vibe UI components
├── server/                     # Backend orchestration (if applicable)
├── docs/                       # Research documentation and diagrams
├── index.html                  # Main application entry point
└── README.md                   # You are here
```

---

## ✉️ Contact

- **Website:** [https://neoflame.tech](https://neoflame.tech)
- **Email:** email@neoflame.tech

---

## ⚖️ License

This project is licensed under the **MIT License**. See the `LICENSE` file for details.
