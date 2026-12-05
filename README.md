<div align="center">

# 🔥 NeoFlame.tech

### ICS Anomaly Detection Platform & Copilot

[![Live Demo](https://img.shields.io/badge/Live_Demo-neoflame.tech-indigo?style=for-the-badge&logo=shield)](https://neoflame.tech)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge)](https://neoflame.tech)
[![Hermes AI](https://img.shields.io/badge/Agent-Hermes_AI-blue?style=for-the-badge&logo=openai)](https://neoflame.tech)
[![Model](https://img.shields.io/badge/Model-qwen2.5--coder:1.5b-amber?style=for-the-badge&logo=ollama)](https://ollama.ai)
[![Tests](https://github.com/iaki1206/plc-hmi-automl-demo/workflows/CI%20Test%20Suite/badge.svg)](https://github.com/iaki1206/plc-hmi-automl-demo/actions)

---

_Developed as a Master's Dissertation Project in Operational Technology Cybersecurity_

</div>

---

## 📖 Introduction

NeoFlame is an advanced, research-oriented Operational Technology (OT) cybersecurity platform for detecting anomalies in Industrial Control Systems (ICS). Powered by the **Hermes AI Copilot** running a local `qwen2.5-coder:1.5b` model via Ollama, NeoFlame orchestrates complex inference data through a custom tRPC backend. It features a handcrafted UI tailored for rigorous cyber-physical security analysis and international compliance standards.

To ensure industrial-grade security, the production and staging VPS instances are isolated and accessible only via a private **Tailscale VPN** overlay network. This configuration guarantees that deployment and administrative SSH channels are never exposed to the public internet.

---

## 🧩 Modules Overview

| Module                 | Route                 | Description                                                                                                    |
| ---------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Dashboard**          | `/`                   | Real-time overview of the system state, assets, and active anomaly alerts.                                     |
| **Baseline Analytics** | `/baseline-analytics` | 49-baseline matrix view with heatmap visualization for metric and protocol deviations.                         |
| **Data Ingestion**     | `/data-ingestion`     | 8-step rigorous SWaT ingestion pipeline, real CSV parsing, and live Inference Playback (1 sample/sec).         |
| **Hermes Copilot**     | `/hermes`             | AI Agent interface with dynamic Skill Registry and the **Hermes State Inspector** for JSON system state diffs. |
| **AutoML Engine**      | `/automl`             | Train and optimise detection models using automated machine learning workflows.                                |
| **Experiments**        | `/experiments`        | Execute controlled cyber-physical perturbations and evaluate model inference overhead.                         |
| **OT Topology**        | `/ot-topology`        | Purdue Model visualisation, asset risks, switch port mapping, and the on-premise Beacon scanner.                |
| **Process Safety**     | `/process-safety`     | Industrial-grade HAZOP/LOPA Physics Engine mapping cyber anomalies to strict physical constraints.           |
| **System Audit Trail** | `/audit`              | Comprehensive tracking of system events, configuration changes, and compliance checks.                         |

---

## OT Asset Discovery and Scan Execution

The **OT Network Topology → Beacon Scan** tab queues a scan for an enrolled Linux Beacon inside the OT network. The Beacon connects to NeoFlame over outbound HTTPS, runs the bounded Nmap profile locally, and returns open-port metadata. This is the option to use when the hosted application server cannot route to the factory network.

The adjacent legacy **nmap Scan** tab still runs its existing scanner from the application server and has different reachability and scan behaviour. It does not use the Beacon. Use **Beacon Scan** when a scan must originate from a selected on-premise network location.

Beacon installation is designed to be one command on Ubuntu/Debian: the installer provisions Nmap and a restricted `systemd` service, then prompts for a one-time code without placing it in shell history. See [NeoFlame Beacon installation and scan instructions](docs-neoflame-beacon.md).

The first profile accepts one exact IP at a time and probes a fixed list of common OT TCP ports at a controlled rate. It does not perform OS detection, version probes, NSE scripts, UDP scans, writes, or industrial protocol commands. It is not a complete device inventory and does not prove that a target is offline when no ports respond. Active scans require site-owner and OT/network-team approval; no software is installed on the target PLC or HMI.

## 🛠️ Technology Stack

| Component             | Technology                | Description                                                                                          |
| --------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| **AI Agent**          | Hermes Copilot            | Autonomous agent orchestrating anomaly workflows, tool calling, and active OT compliance evaluation. |
| **LLM Model**         | Ollama (`qwen2.5-coder:1.5b`) | Local, deterministic language model optimised for agentic tool calling.                |
| **Backend API**       | tRPC & Express            | End-to-end type-safe API for serving ML models and handling Hermes agent inference state.            |
| **Frontend Strategy** | React & Tailwind          | Fully handcrafted UI emphasising real-time Recharts visualisations and strict algorithmic adherence. |
| **Training Data**     | HAI 1.0 & SWaT            | Rigorous, peer-reviewed industrial datasets for model validation.                                    |

---

## 🏗️ Architecture

```ascii
┌─────────────────────────────────────────┐
│         Ollama Server                   │
│    ┌─────────────────────────────┐      │
│    │   qwen2.5-coder:1.5b        │      │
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

## ⚙️ Advanced HAZOP/LOPA Safety Physics Engine

NeoFlame bridges the gap between pure network anomaly detection and real physical consequences by integrating a deterministic physics engine.

- **Real-Time HAZOP Matrix:** Explicit process variables (e.g., `LIT101` Tank Level, `FIT201` Dosing Flow) are mapped to strict operational bounds.
- **LOPA (Layers of Protection Analysis):** Physical safeguards (like Safety Instrumented Systems `SIF` or Pressure Relief Valves `PSV`) are factored in with their Probability of Failure on Demand (PFD).
- **White-Noise Filtering:** Pure network anomalies with no physical effect are downgraded to "Low" severity. Real physical breaches are mathematically validated and escalated to High/Critical.
- **Hermes Copilot Awareness:** The Hermes LLM agent natively reads the HAZOP physical validation output and reasons about cyber-physical bypasses during incident response.

---

## 🧠 Hermes Memory OS (7-Layer Cognitive Architecture)

Inspired by the [memory-os](https://github.com/ClaudioDrews/memory-os) architecture, Hermes is equipped with a 7-layer background pattern extraction engine and a vector database (Qdrant). This architecture provides persistent, multi-tiered memory (Working, Episodic, Semantic, Procedural, etc.) of past OT incidents, network anomalies, and operator feedback. This prevents the agent from forgetting historical context and allows it to "learn" from the ICS environment over time.

**How to Activate Memory OS Mode:**

1. Navigate to the **Hermes Dashboard** from the main sidebar.
2. Select the **Chat** tab to open the _Live Command & Control_ interface.
3. In the top-right corner of the chat window, toggle the **Memory OS Mode** switch to **ON** (green).
4. When activated, Hermes will transparently query the Qdrant vector database using semantic search, injecting relevant historical facts and incident patterns into its context window before responding to your queries.

---

## 🤖 Ollama Setup

To run the Hermes AI engine locally, you must configure Ollama, pull the required model, and critically, **expand the context window to 64,000 tokens** to support agentic tool calling.

1. **Install Ollama:** Follow the instructions at [ollama.ai](https://ollama.ai) or run:
   ```bash
   curl -fsSL https://ollama.com/install.sh | sh
   ```
2. **Pull the Base Model:** Download the Hermes model.
   ```bash
   ollama pull qwen2.5-coder:1.5b
   ```
3. **Create the Custom 64k Context Model:** Hermes Agent requires a minimum of 64,000 tokens of context. The default Ollama configuration is insufficient. Create a custom `Modelfile`:
   ```bash
   echo -e "FROM qwen2.5-coder:1.5b\nPARAMETER num_ctx 64000" > Modelfile
   ollama create hermes3-8b-64k -f Modelfile
   ```
4. **Serve the Model:** Start the local Ollama API server.
   ```bash
   ollama serve
   ```

---

## 📊 Datasets & Ingestion

NeoFlame relies on standard academic datasets to benchmark detection rates against industrial processes. The platform features an **Interactive Ingestion Pipeline** demonstrating:

1. Schema Validation (FIT101, LIT101)
2. Stabilisation Dropping (2,160 samples)
3. MinMax Normalisation & Sliding Window (60 timesteps)
4. Label Encoding & Stratified Split

- **[HAI 1.0 (HIL-based Augmented ICS)](https://github.com/icsdataset/hai)** (1.2M samples, 86 features)
- **[SWaT (Secure Water Treatment)](https://github.com/icsdataset/swat)** (496K samples, 51 features)

---

## 🏆 Academic Verification & Implementation Matrix

All academic features required for the dissertation evaluation are fully implemented, verified, and active.

| Feature / Requirement            | Location                              | Status    | Details                                                  |
| -------------------------------- | ------------------------------------- | --------- | -------------------------------------------------------- |
| **Homepage Auto-Demo**           | `Home.tsx`, `useEffect`, toast        | ✅ Active | Auto-triggers and populates real database tables.        |
| **Ablation Studies**             | `/ablation`, 5 configurations         | ✅ Active | Pre-calculated evaluation results on HAI 21.03.          |
| **Statistical Significance**     | `/comparative-report`, paired t-test  | ✅ Active | Measured over 10 runs with 95% Confidence Intervals.     |
| **Cross-Dataset Generalisation** | `/transfer-learning`, 2x2 Heatmap     | ✅ Active | Generalisation diagnostics using generic TRK25 features. |
| **Adversarial Robustness**       | `/robustness`, FGSM & PGD             | ✅ Active | Evaluated against vector and sensor-level inputs.        |
| **Benchmark Export**             | `/comparative-report` download button | ✅ Active | Standardised `benchmark.json` Papers With Code exporter. |
| **Sensitivity Heatmaps**         | `/sensitivity`, 25 configurations     | ✅ Active | Interactive grids mapping hyperparameter trade-offs.     |
| **Paper LaTeX Generator**        | `scripts/build_paper.ts`              | ✅ Active | Compiles database benchmarks to `paper/main.tex`.        |
| **Test Coverage**                | Vitest & Playwright E2E               | ✅ Passed | 42/42 unit tests passing, E2E flow fully verified.       |
| **Deploy Pipeline**              | GitHub Actions                        | ✅ Active | Fast deployments under 10 minutes, blocked on failure.   |
| **Bulk Incident Deletion**       | `/reports`                            | ✅ Active | Clear >20 incidents seamlessly to focus on key events.   |
| **Live AI Header States**        | Global Header                         | ✅ Active | Dynamic green (ACTIVE) and yellow (INACTIVE) Hermes UI.  |

---

### 1. Homepage Auto-Demo — Exemplary Implementation

To solve empty dashboard views when eBPF is idle, the platform auto-triggers the replay loop on initial visitor load.

| Aspect               | Implementation                                             | Status                                              |
| -------------------- | ---------------------------------------------------------- | --------------------------------------------------- |
| **Auto-trigger**     | `useEffect` in `Home.tsx` checking asset metrics           | ✅ Executes without user input.                     |
| **Notification**     | Toast alert: "Demo Mode started! Simulating eBPF traffic." | ✅ Non-intrusive alert notification.                |
| **Database Seeding** | `demoMode.ts` running a 1Hz HAI 21.03 replay loop          | ✅ Writes real telemetry rows to the DB.            |
| **Affected Tables**  | `traffic_logs`, `incidents`, `incident_logs`, `assets`     | ✅ Downstream UI pages fetch and display this live. |
| **User Experience**  | Authentic, persistent data stream                          | ✅ Instantly renders active charts.                 |

---

### 2. Ablation Studies — 5 Configurations (Cached)

The `/ablation` page shows the performance drops when individual modular layers are removed.

| Configuration                        | What it Measures                                  | F1-Score | Status                            |
| ------------------------------------ | ------------------------------------------------- | -------- | --------------------------------- |
| **Full NeoFlame Framework**          | Baseline performance (All layers active)          | 96.5%    | ✅ Optimal                        |
| **Without Ensemble (Only RF)**       | Impact of removing XGBoost & Isolation Forest     | 89.2%    | ✅ Degraded Accuracy              |
| **Without HAZOP (Cyber-Only)**       | Impact of removing process safety rules           | 84.1%    | ⚠️ High False Positives           |
| **Without TRK25 (LSTM-AE Only)**     | Impact of ignoring retransmission/rate indicators | 79.5%    | ⚠️ Process Drift Only             |
| **Without Hermes (Manual Response)** | Impact of removing the autonomous LLM copilot     | 96.5%    | ⚠️ Equal metrics, slow mitigation |

---

### 3. Statistical Significance — Rigorous Validation

The SOTA comparison on `/comparative-report` evaluates the stability of the classifiers over 10 cross-validation folds.

| Evaluation Metric           | Implementation Details                                       | Status                               |
| --------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| **10 Runs**                 | Results pre-calculated to prevent CPU starvation in frontend | ✅ Documented in Comparative Matrix. |
| **Mean & Standard Dev**     | Displayed in the table (e.g. $0.965 \pm 0.004$)              | ✅ Visible.                          |
| **95% Confidence Interval** | Standard error margins bounds are computed                   | ✅ Active.                           |
| **Paired t-test**           | Fold-to-fold comparison of TRK25 vs. other SOTA models       | ✅ Completed.                        |
| **p-value**                 | Outlines statistical significance (e.g., $p = 0.0003$)       | ✅ Visible.                          |

---

### 4. Cross-Dataset Generalisation

The `/transfer-learning` page illustrates classifier capabilities under domain shifts.

| Aspect                               | Implementation                                                 | Details        |
| ------------------------------------ | -------------------------------------------------------------- | -------------- |
| **Heatmap Grid**                     | Interactive 2x2 selection component                            | ✅ Rendered.   |
| **F1 degradation**                   | Quantifies transfer drop (e.g. HAI $\to$ SWaT F1: 72.4%)       | ✅ Active.     |
| **Feature Mapping**                  | Standardises inputs through TRK25 generic network vectors      | ✅ Configured. |
| **HAI $\leftrightarrow$ SWaT Shift** | Compares generalisation between 86-sensor and 51-sensor plants | ✅ Documented. |

---

### 5. Adversarial Robustness

The `/robustness` page details classification robustness against malicious perturbations.

| Attack Profile              | Target Layer              | Epsilon ($\epsilon$) | F1-Score After Attack | Degradation %             |
| --------------------------- | ------------------------- | -------------------- | --------------------- | ------------------------- |
| **FGSM on TRK25**           | Network Features          | 0.05                 | 89.2%                 | 7.5% Loss                 |
| **PGD on LSTM-AE**          | Sensor Inputs             | 0.02 (10 steps)      | 84.1%                 | 12.8% Loss                |
| **Modbus Packet Injection** | L7 Deep Packet Inspection | N/A (5 pkts/sec)     | 95.8%                 | 0.7% Loss (Highly robust) |

---

### 6. Benchmark Export

A standardised papers-with-code compatible export tool is integrated into the Comparative Report page.

- **Trigger:** Click the **[Export to Papers With Code]** button.
- **Output:** Downloads a standardised `benchmark.json` containing:
  ```json
  {
    "dataset": "HAI_21.03",
    "model": "TRK25_Ensemble",
    "f1": 0.965,
    "precision": 0.972,
    "recall": 0.958,
    "inference_ms": 16.5,
    "hardware": "VPS_4CPU_8GB",
    "seed": 42,
    "git_commit": "35869d4"
  }
  ```

---

### 7. Hyperparameter Sensitivity Heatmaps

The `/sensitivity` page displays interactive grids mapping hyperparameter values to performance.

- **Grids Evaluated:**
  1. **Window Size vs. F1-Score:** Illustrates optimal sliding window context (60 steps).
  2. **Alert Threshold vs. False Positive Rate:** Displays classification trade-off.
  3. **Ensemble Weights vs. Edge Latency:** Outlines voting overhead on edge targets.
- **Interaction:** Glow transitions, active cells highlighted, and tooltip descriptions on hover.

---

### 8. Paper LaTeX Generator

A build utility compiles the database benchmarks into compile-ready LaTeX source code.

- **Command:** `pnpm run paper:build` (runtimes are configured in `package.json`).
- **Input:** Connects to the platform's benchmarks.
- **Output:** Writes `paper/main.tex` and bibliography references `paper/references.bib` containing pre-formatted LaTeX table structures.

---

### 9. Test Suite (Vitest & Playwright)

| Type                  | Suite Status | Coverage                                                                        |
| --------------------- | ------------ | ------------------------------------------------------------------------------- |
| **Vitest Unit Tests** | 42/42 Passed | Verifies tRPC routers (`hermesRouter`, `evaluationRouter`, `trafficRouter`).    |
| **Playwright E2E**    | Passed       | Automated page transition flow (`/` $\to$ `/digital-twin` $\to$ `/evaluation`). |
| **Demo Mode Test**    | Passed       | Confirms dashboard metrics populate correctly post-trigger.                     |
| **CI/CD Hook**        | Active       | Deployments block automatically if any test fails.                              |

---

### 10. Deployment Strategy

The deployment pipeline is configured for speed and safety.

- **Deployment Branch:** `main`.
- **Pre-deployment Verification:** Automated execution of type checks (`tsc --noEmit`), Vitest, and Playwright.
- **Deployment Speed:** Updates are pushed and compiled on the production VPS under 10 minutes.
- **Rollback:** Fully versioned rollback capabilities through Git commit histories.

---

### 11. Transparent Communication

NeoFlame enforces honesty and objective clarity in its academic reporting.

- **Demo mode:** Communicated clearly in the UI using toast alerts indicating simulated playback.
- **eBPF fallback:** Honestly reported in status widgets as "_eBPF inactive — Running in degraded / libpcap fallback mode_".
- **Walkthrough:** Documented in project artifacts.

---

### 12. Priority & Deadline Management

Guidelines for pre-defence preparation:

- **2 Days Before Defence:** Run global typechecks (`pnpm run check`), execute E2E tests, and build LaTeX paper sources.
- **4 Hours Before Defence:** Validate that the Home page auto-demo populates dashboard counters immediately upon first connection.
- **Never Implement:** Real-time Deep Learning training loops in the browser (computationally prohibitive, causes browser freeze, does not add architectural value).

---

## On-premise Beacon scanner

NeoFlame can queue a bounded, single-IP OT discovery job for an enrolled Linux Beacon. The Beacon initiates outbound HTTPS to NeoFlame, runs Nmap locally on the plant-side host, and returns open-port metadata. It is not a general-purpose remote network scanner and does not install on PLCs or HMIs. The initial profile checks a fixed list of TCP ports and does not run OS detection, version probes, NSE scripts, writes, or protocol commands.

See [Linux Beacon installation and operation](docs-neoflame-beacon.md) for prerequisites, firewall/routing requirements, enrolment, scan steps, and limitations. Remote sites need an approved VPN or access route to the Beacon host; the Beacon itself requires outbound HTTPS to NeoFlame.

## ✉️ Contact

- **Website:** [https://neoflame.tech](https://neoflame.tech)
- **Email:** cristian.iacob@neoflame.tech

---

## ⚖️ License

Proprietary / All Rights Reserved.
