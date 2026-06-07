# Chapter 1: Introduction

## 1.1 Background and Motivation

Industrial Control Systems (ICS) form the operational foundation of critical national infrastructure, spanning electrical grids, water treatment facilities, smart manufacturing, and logistics networks. Historically, these systems were isolated from external networks via physical air-gaps, relying on proprietary communication protocols and the assumption of security through obscurity. However, the paradigm of Industry 4.0, characterized by the integration of the Industrial Internet of Things (IIoT), cloud-based telemetry, and converged Information Technology and Operational Technology (IT-OT) architectures, has dismantled these air-gaps. Consequently, legacy control assets are now exposed to a sophisticated and rapidly evolving threat landscape.

At the core of the OT physical layer are Programmable Logic Controllers (PLCs) and Human-Machine Interfaces (HMIs). PLCs are dedicated, resource-constrained embedded systems executing real-time control loops. They operate under severe hardware limits, with volatile work memory typically ranging from 50 KB to 32 MB and deterministic scan cycle times configured between 1 ms and 100 ms. HMIs provide human operators with visual oversight and supervisory control, communicating with PLCs via industrial protocols such as Modbus TCP, PROFINET, or Siemens S7 Communication. Because these protocols were designed for operational reliability and availability rather than security, they lack fundamental cryptographic mechanisms such as authentication, integrity verification, and encryption. This vulnerability allows adversaries to execute unauthorized command injections, modify control parameters, or inject malicious logic.

Traditional IT-derived cybersecurity solutions are fundamentally incompatible with the constraints of the PLC-HMI environment:

- **Signature-based intrusion detection systems (IDS)** require frequent, operationally disruptive updates to remain effective. In OT environments, where unplanned downtime can result in severe financial penalties and safety hazards, continuous updates and patch deployments are highly restricted. Furthermore, signature-based approaches are incapable of detecting novel zero-day exploits.
- **Monolithic machine learning and deep learning architectures** (such as deep neural networks) exhibit high computational complexity and memory footprints. These models exceed the CPU and memory allocations of embedded PLCs, which must prioritize real-time control logic execution.
- **Non-deterministic execution times** inherent in complex IT monitoring tools violate the functional safety constraints (IEC 61508) of safety-critical automation loops. Security scanning must not introduce jitter or extend the PLC scan cycle beyond strict safety limits.

These limitations demonstrate the need for a paradigm shift in embedded OT security. The vertebrate adaptive immune system provides a compelling biological blueprint for addressing these challenges. It operates as a distributed, resource-efficient, and self-learning system that utilizes a dual-layer defense mechanism: an immediate, deterministic response to known pathogens (innate immunity) and a slower, adaptive learning process to recognize and remember novel pathogens (adaptive immunity).

This research proposes the design, implementation, and empirical evaluation of the **HermesFlame LTR-MF (Learning-based Threat Recognition and Memory Framework)**. To reconcile the biological design concepts with practical industrial deployment, a clear distinction must be made between the runtime security model and the supervisory visual interface:

1. **The Biological Metaphor (PLC Runtime)**: The vertebrate immunology principles serve strictly as an architectural metaphor for the co-resident engine running within the Siemens S7-1500 PLC runtime. The Innate Layer represents immediate, deterministic execution checkups (scan cycle timing metrics, DFA state validation, and cryptographic memory hashes), while the Adaptive Layer represents background, resource-efficient incremental learning (Hoeffding Trees and Gaussian Naive Bayes), and the Threat Signature Database represents immunological memory.
2. **The Engineering Implementation (Supervisory Web Application)**: Conversely, the operator-facing interface (accessible via the HermesFlame Web Console at `neoflame.tech`) translates these biological abstractions into standard, industry-recognized OT security parameters. The interface does not expose immunological terminology; instead, it is structured around **AutoML** (Isolation Forest, Autoencoders, and GMM models), **Astraea DPI** (Deep Packet Inspection for protocol anomaly parsing), and **HAZOP/LOPA** safety correlation matrices to map cyber alerts directly to physical process safety hazards.

The framework is implemented as a co-resident security module executing directly within the Siemens S7-1500 PLC runtime environment, eliminating the latency and security vulnerabilities associated with external, web-based monitoring agents.

![Figure 1.1: Conceptual architecture of the protected industrial environment, showing the co-resident HermesFlame LTR-MF module running within the Siemens S7-1500 PLC runtime, interfaced with the HMI/web application for GMM-based supervised adaptation quarantine.](screenshots/neoflame_architecture.png)

---

## 1.2 Research Aims and Objectives

The primary aim of this dissertation is to design, implement, and critically evaluate a co-resident, biologically-inspired cybersecurity framework (HermesFlame LTR-MF) that operates directly within real-time PLC runtimes to provide adaptive anomaly detection and threat memory without compromising functional safety or deterministic execution constraints.

To achieve this primary aim, the following specific research objectives must be addressed:

1.  **Design a co-resident, dual-layer architecture** for the Siemens S7-1500 PLC runtime that partitions security operations into a deterministic, sub-millisecond Innate Layer and a resource-constrained, incremental learning Adaptive Layer.
2.  **Implement a deterministic execution monitor** within the Innate Layer capable of detecting scan cycle timing anomalies and verifying control logic memory integrity using space-efficient, truncated SHA-256 cryptographic hashes.
3.  **Develop an embedded, incremental machine learning module** within the Adaptive Layer utilizing Hoeffding Trees and Gaussian Naive Bayes classifiers to detect zero-day exploits within a bounded memory footprint.
4.  **Formulate a highly optimized Threat Signature Database** acting as the system's immunological memory, compressing threat signatures to a fixed size of 77 bytes to maximize retentive memory capacity within the PLC.
5.  **Establish a Dynamic Self-Registry** using Gaussian Mixture Models (GMM) combined with an HMI-based Supervised Adaptation Protocol, allowing system engineers to validate quarantined anomalies and prevent adversarial concept drift poisoning.
6.  **Evaluate the detection and operational performance** of the framework via cycle-accurate emulation on Siemens PLCSIM Advanced V4.0 against simulated malware, denial-of-service (DDoS), logic injection, and zero-day attacks.
7.  **Assess functional safety and security compliance** against the international standards IEC 61508 (Functional Safety) and IEC 62443 (Industrial Cybersecurity Security Level 3).

---

## 1.3 Dissertation Structure

The remainder of this dissertation is organized as follows:

- **Chapter 2: Literature Review** analyzes the academic literature across three core domains: industrial control system vulnerabilities, artificial immune systems in computer security, and edge-deployable machine learning algorithms.
- **Chapter 3: Research Methodology** details the Design Science Research Methodology (DSRM) paradigm, the high-fidelity emulation environment, the dual-layer feature extraction process, the mathematical formulation of the incremental classifiers, the GMM self-registry, and the compliance evaluation criteria.
- **Chapter 4: System Design and Architecture** describes the architectural integration of the co-resident module within the PLC execution cycle, detailing the interaction between the Innate and Adaptive layers.
- **Chapter 5: System Implementation and Critical Analysis** provides an in-depth code and logic analysis of the implemented modules, including the HMI-driven Supervised Adaptation interface and quarantine mechanics.
- **Chapter 6: Results and Discussion** presents the empirical findings regarding detection accuracy, execution latency, CPU overhead, and resilience to adversarial manipulation.
- **Chapter 7: Critical Evaluation** discusses the practical strengths, limitations (such as training data dependency and platform specificity), and deployment challenges of the framework.
- **Chapter 8: Conclusion and Future Work** summarizes the contributions of the research and outlines future developmental trajectories, including cross-vendor portability and formal verification.

---

---

# Chapter 3: Research Methodology

## 3.1 Research Design

This study adopts the Design Science Research Methodology (DSRM) as the primary research framework. DSRM is structured to address complex, real-world problems in information and operational technologies through the creation, deployment, and rigorous evaluation of innovative artifacts. Unlike behavioral science paradigms that seek to describe or predict natural phenomena, design science focuses on utility, aiming to develop solutions that improve the security, reliability, and functional safety of critical systems.

The implementation of the DSRM in this research is structured into four distinct, sequential phases:

1.  **Requirements Analysis**: This phase derives the functional and non-functional constraints of the security system. It establishes the limits of CPU cycle consumption (targeting less than 10% of the overall scan cycle), memory footprint limits (allocating under 512 KB of PLC RAM and retentive memory), and functional safety timing boundaries (IEC 61508 compatibility).
2.  **System Design**: This phase models the dual-layer architecture (Innate and Adaptive Layers), defines the mathematical equations for timing anomalies, and designs the data structures for the 77-byte threat signature database and the Gaussian Mixture Model (GMM) self-registry.
3.  **Implementation**: The LTR-MF co-resident security module is implemented as a specialized organizational block (OB) within the PLC execution runtime. The supervisory HMI/UI dashboard (the HermesFlame Web Console) is developed to interface with the PLC runtime strictly for configuration, threat reporting, and the _Supervised Adaptation Protocol_, serving as the validation portal for quarantined events.
4.  **Evaluation**: The complete artifact is deployed within a cycle-accurate virtual PLC environment. Performance is validated using simulated operational workloads and structured attack scenarios, measuring metrics such as True Positive Rate (TPR), False Positive Rate (FPR), detection latency, and CPU overhead.

```mermaid
graph TD
    classDef phase fill:#1e293b,stroke:#38bdf8,stroke-width:2px,color:#f8fafc;
    classDef feedback fill:#0f172a,stroke:#e2e8f0,stroke-dasharray: 5 5,color:#cbd5e1;

    P1["Phase 1: Requirements Analysis<br/>• Establish CPU latency budgets<br/>• Memory limit constraints<br/>• IEC 61508 functional safety bounds"]:::phase
    P2["Phase 2: System Design<br/>• Dual-layer runtime architecture<br/>• 77-byte threat signature structure<br/>• GMM self-registry formulation"]:::phase
    P3["Phase 3: System Implementation<br/>• S7-1500 co-resident OB block<br/>• AutoML model development<br/>• HAZOP/LOPA hazard mapping"]:::phase
    P4["Phase 4: Empirical Evaluation<br/>• PLCSIM Advanced V4.0 emulation<br/>• Payload injection testing<br/>• Accuracy vs latency validation"]:::phase

    P1 --> P2
    P2 --> P3
    P3 --> P4
    P4 -->|Feedback loop: Optimize code overhead| P3
    P4 -->|Feedback loop: Refine threat boundaries| P2
```

_Figure 3.1: Design Science Research Methodology (DSRM) flow adapted for the HermesFlame LTR-MF, illustrating the incremental development phases and the feedback paths between PLCSIM evaluation and code optimization._

---

## 3.2 Experimental Emulation Environment

To validate the real-time performance and functional safety compliance of the HermesFlame LTR-MF framework, experiments were conducted within a high-fidelity, cycle-accurate simulation environment. Physical PLC hardware testing introduces constraints regarding instrumentation granularity and safety risks when executing destructive attack payloads. Conversely, standard network simulators fail to capture PLC operating system scheduling behavior, task preemption, and execution jitter.

To resolve this, the experimental platform utilizes **Siemens PLCSIM Advanced V4.0**. This emulation environment provides a virtual instance of the S7-1500 PLC runtime, exposing the full communication stack and executing compiled PLC binary code (Ladder Logic and Structured Control Language) with cycle-accurate timing. The simulation was hosted on a dedicated server configured with an Intel Xeon E5-2680 v4 CPU (14 cores, 28 threads, 2.40 GHz) and 64 GB of DDR4 RAM.

### 3.2.1 PLC Configuration

The virtual PLC was configured to represent a critical node within an industrial water treatment facility (chemical dosing and filtration control). The system parameters include:

- **Target CPU**: SIMATIC S7-1516-3 PN/DP (configured with 1 MB work memory for code, 5 MB load memory, and 256 KB retentive memory).
- **Base Scan Cycle**: Configured at a deterministic interval of $T_{\text{scan}} = 10 \text{ ms}$.
- **I/O Allocation**: 32 digital inputs, 16 digital outputs, and 8 analog inputs, mapped to physical sensor simulators.
- **Communications**: Modbus TCP server gateway enabled on port 502, PROFINET I/O cycle at 2 ms, and S7 Communication enabled for HMI integration.
- **Control Logic**: A standard industrial program containing approximately 2,500 instructions compiled into organization blocks (OB1 for main execution, OB30 for cyclic interrupts).

### 3.2.2 Attack Scenario Taxonomy

To evaluate the resilience of the framework, a suite of 18 distinct attack variants was implemented and executed against the virtual PLC. These variants are categorized into four primary attack vectors:

| Attack Category              | Number of Variants | Description of Simulated Payloads                                                                                                                     |
| :--------------------------- | :----------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Malware**                  |         5          | Unauthorized firmware substitution, malicious logic injection (modifying functional blocks), and payload execution targeting CPU resource exhaustion. |
| **Denial of Service (DDoS)** |         4          | Modbus TCP packet flooding, SYN flood targeting port 502, S7 connection exhaustion, and fragmented packet flooding.                                   |
| **Logic Injection**          |         6          | Ladder logic parameter tampering, setpoint manipulation of analog dosing thresholds, and safety interlock bypass configurations.                      |
| **Zero-Day Attacks**         |         3          | Synthesized protocol anomalies, out-of-sequence S7 packets, and multi-stage exploit chains not documented in existing signature bases.                |

![Figure 3.2: Siemens TIA Portal V18 engineering station configuration, illustrating the program block structure (OB1 main loop, OB30 cyclic interrupt, and the co-resident HermesFlame LTR-MF organizational block) deployed to the PLCSIM Advanced environment.](screenshots/tia_portal_config.png)

---

## 3.3 Dual-Layer Feature Extraction and State Normalization

The HermesFlame LTR-MF framework operates on a restricted set of $d \le 16$ state features extracted at the boundary of each PLC scan cycle. Restricting the dimensionality of the feature space is a critical methodological requirement to ensure that feature extraction and subsequent classification can execute within the CPU time budget allocated to security operations ($B_{\text{sec}} \le 1.5 \text{ ms}$).

### 3.3.1 Feature Vector Selection

The feature vector $x \in \mathbb{R}^{16}$ contains variables capturing physical process telemetry, communication patterns, and system-level execution metrics:

1.  **Scan Cycle Duration ($\tau_i$)**: The execution time of the current cycle $i$ in microseconds.
2.  **Cycle Time Delta ($\Delta \tau_i$)**: The first-order difference, $\Delta \tau_i = \tau_i - \tau_{i-1}$, highlighting timing instability.
3.  **Memory Allocation Delta ($\Delta M_i$)**: The variance in byte allocation across data blocks per cycle.
4.  **Network Packet Count ($p_i$)**: The total number of incoming network frames processed during cycle $i$.
5.  **Network Byte Volume ($v_i$)**: The total payload volume in bytes received during cycle $i$.
6.  **Instruction Opcode Frequency ($f_{\text{op}}$)**: A compressed histogram of active instruction types executed by the processor.
7.  **Process Variable Deviation Scores ($s_j$)**: For the $j$-th critical process variable (where $j \in \{1, \dots, 10\}$), the deviation score is computed as:
    $$s_j = |PV_j - PV_{j,\text{expected}}|$$
    where $PV_{j,\text{expected}}$ is the expected value predicted by the system's baseline process model.

### 3.3.2 Min-Max Normalization

To prevent features with larger absolute scales (such as network byte volume) from dominating the classification decision boundaries, all extracted features are normalized to a uniform range of $[0, 1]$ using online min-max scaling:
$$\hat{x}_{i,k} = \frac{x_{i,k} - x_{k,\text{min}}}{x_{k,\text{max}} - x_{k,\text{min}}}$$
where $x_{i,k}$ is the raw value of feature $k$ during cycle $i$, and $x_{k,\text{min}}, x_{k,\text{max}}$ represent the historical operational boundaries of feature $k$ recorded during the initial system training phase.

---

## 3.4 Embedded Machine Learning Algorithms

The Adaptive Layer of the LTR-MF framework executes lightweight, incremental machine learning algorithms directly within the PLC's deterministic runtime. Unlike batch-trained models, incremental learning algorithms process data sequentially, updating model parameters in a single pass without storing raw training historical data. This design minimizes memory overhead and prevents resource exhaustion.

### 3.4.1 Incremental Hoeffding Tree Classifier

The primary classifier of the Adaptive Layer is an ensemble of Hoeffding Trees (also known as Very Fast Decision Trees). The Hoeffding Tree uses the Hoeffding bound to guarantee that its decisions are asymptotically equivalent to a tree trained on infinite historical data.

The splitting criterion evaluates whether a node should be split based on the difference in information gain between the best attribute ($X_a$) and the second-best attribute ($X_b$). A split is performed if:
$$\Delta G = G(X_a) - G(X_b) > \epsilon$$
where the Hoeffding bound $\epsilon$ is calculated as:
$$\epsilon = \sqrt{\frac{R^2 \ln(1/\delta)}{2n}}$$

- $R$ represents the range of the utility metric (for information gain, $R = \log_2(c)$, where $c$ is the number of classes).
- $\delta$ is the desired confidence parameter (configured to $\delta = 10^{-6}$).
- $n$ is the number of active observations accumulated at the current leaf node.

To ensure compatibility with the Siemens S7-1500 memory constraints, the following modifications were implemented:

- The maximum tree depth is restricted to $D_{\text{max}} = 8$.
- The maximum number of leaf nodes per tree is limited to $N_{\text{leaves}} = 64$.
- This bounds the total memory usage of a single tree to approximately 4 KB.
- The system deploys an ensemble of 5 Hoeffding Trees, using feature subspacing to maintain diversity and prevent overfitting.

### 3.4.2 Incremental Naive Bayes Classifier

To supplement the decision trees, a parallel Incremental Naive Bayes classifier computes the posterior probability of an anomaly given the feature vector $\hat{x}$:
$$P(C_{\text{anomaly}} | \hat{x}) = \frac{P(C_{\text{anomaly}}) \prod_{k=1}^{d} P(\hat{x}_k | C_{\text{anomaly}})}{\sum_{j} P(C_j) \prod_{k=1}^{d} P(\hat{x}_k | C_j)}$$

Class-conditional probabilities $P(\hat{x}_k | C_j)$ are modeled as Gaussian distributions. The mean ($\mu_{n+1}$) and variance ($\sigma^2_{n+1}$) are updated incrementally using Welford's single-pass algorithm:
$$\mu_{n+1} = \mu_n + \frac{\hat{x}_{n+1} - \mu_n}{n+1}$$
$$\sigma^2_{n+1} = \frac{n \sigma^2_n + (\hat{x}_{n+1} - \mu_n)(\hat{x}_{n+1} - \mu_{n+1})}{n+1}$$

This approach eliminates the need to store past observations, requiring only three values ($\mu$, $\sigma^2$, and $n$) per feature per class. For $d = 16$ features and 2 classes, this requires storing 96 floating-point values, representing a memory footprint of approximately 384 bytes.

### 3.4.3 Fusion and Adaptive Thresholding

The final anomaly confidence score $S \in [0, 1]$ is computed as a weighted fusion of the Hoeffding Tree ensemble vote and the Naive Bayes posterior probability:
$$S = \alpha S_{\text{tree}} + (1 - \alpha) S_{\text{NB}}$$
where $\alpha = 0.6$ is an empirically determined weight.

An anomaly alert is triggered when the score $S$ exceeds the adaptive threshold $\theta_{\text{adaptive}}$. To minimize operator alert fatigue, $\theta_{\text{adaptive}}$ is adjusted dynamically to maintain the False Positive Rate below a target threshold:
$$\theta_{\text{adaptive}}(t+1) = \theta_{\text{adaptive}}(t) + \eta (FPR_{\text{measured}} - FPR_{\text{target}})$$
where $\eta = 0.05$ is the learning rate, $FPR_{\text{target}} = 0.03$, and $FPR_{\text{measured}}$ is calculated over a sliding validation window.

---

## 3.5 Immunological Memory and Self-Registry Mechanics

A central requirement of the LTR-MF framework is the ability to remember encountered threats and distinguish between legitimate operational changes and malicious activities.

### 3.5.1 Threat Signature Database

The Threat Signature Database represents the computational equivalent of immunological memory. When a threat is detected and confirmed, its signature is saved in a compressed format. To ensure compatibility with the PLC's retentive memory limits, each signature record is optimized to a fixed length of 77 bytes, structured as follows:

| Field Name              | Data Type | Size (Bytes) | Description                                                                    |
| :---------------------- | :-------: | :----------: | :----------------------------------------------------------------------------- |
| **SIG_ID**              |  uint32   |      4       | Unique identifier for the threat signature.                                    |
| **THREAT_CLASS**        |   uint8   |      1       | Categorized threat class (e.g., DDoS, logic injection).                        |
| **CONFIDENCE**          |   uint8   |      1       | Normalized detection confidence score (0–255 representing $[0, 1]$).           |
| **FEATURE_HASH**        | byte[16]  |      16      | SHA-1 hash of the normalized feature vector at detection.                      |
| **DECISION_PATH**       | uint32[8] |      32      | Bitmask representation of the active decision path within the Hoeffding Trees. |
| **TIMESTAMP**           |  uint32   |      4       | Epoch timestamp of the initial threat detection.                               |
| **ENCOUNTER_COUNT**     |  uint32   |      4       | Total number of times this specific signature has been matched.                |
| **SEVERITY**            |   uint8   |      1       | Impact severity level (scale of 1 to 5).                                       |
| **RESPONSE_ACTION**     |  uint16   |      2       | Encoded defensive action code (e.g., alert, isolate network, safe state).      |
| **SOURCE_IP_HASH**      |  uint32   |      4       | Cryptographically hashed representation of the source IP.                      |
| **PAYLOAD_FINGERPRINT** |  uint32   |      4       | CRC-32 checksum of the anomalous packet payload.                               |
| **CHECKSUM**            |  uint16   |      2       | CRC-16 checksum of the signature record to ensure integrity.                   |
| **RESERVED**            |  uint16   |      2       | Padding bytes for 32-bit memory boundary alignment.                            |
| **TOTAL**               |           |    **77**    |                                                                                |

On a Siemens S7-1500 PLC with 256 KB of allocated retentive memory, this compact format allows the storage of up to:
$$N_{\text{max}} = \frac{262,144 \text{ bytes}}{77 \text{ bytes/signature}} \approx 3,404 \text{ distinct signatures}$$

This database is managed using a two-tier cache structure. A high-speed L1 cache containing the 128 most recently matched signatures is maintained in PLC RAM. The complete signature database (L2 store) resides in non-volatile retentive memory. Signature replacement is governed by a Least Recently Used (LRU) policy, with priority adjustments based on threat severity.

![Figure 3.3: HermesFlame Web Console diagnostic interface, showcasing the Active Threat Signature Registry with associated feature hashes, severity classifications, and real-time detection counts retrieved from the PLC's retentive memory.](screenshots/neoflame_quarantine.png)

### 3.5.2 Dynamic Self-Registry

To prevent false alarms caused by legitimate process modifications (such as code updates or maintenance routines), the framework maintains a Dynamic Self-Registry representing normal system behavior. The self-registry models normal operations using a Gaussian Mixture Model (GMM):
$$p(x | \text{self}) = \sum_{j=1}^{K} \pi_j \mathcal{N}(x | \mu_j, \Sigma_j)$$
where $\pi_j$, $\mu_j$, and $\Sigma_j$ represent the mixing weight, mean vector, and covariance matrix of component $j$, respectively. The number of components is restricted to $K \le 8$ to limit computational complexity. The parameters are updated incrementally using an online Expectation-Maximization (EM) algorithm.

When an anomaly score exceeds the threshold ($S > \theta_{\text{adaptive}}$), the system places the event in a quarantine buffer and halts automatic defense actions. The event is presented to the operator via the HMI Supervised Adaptation Protocol, requiring manual validation:

1.  **Confirm Anomaly**: The signature is added to the Threat Signature Database, and the defensive action is executed.
2.  **Confirm Legitimate**: The event is classified as a valid operational change. The feature vector is integrated into the GMM self-registry, adapting the definition of "self" to include the new state.
3.  **Defer Decision**: The event remains in the log for offline analysis. The system continues to monitor the state under a temporary, restricted security policy.

To prevent the accumulation of outdated states, the self-registry applies an exponential decay to the mixture weights:
$$\pi_j(t) = \pi_j(0) e^{-\lambda t}$$
where $\lambda = \frac{\ln 2}{30 \times 86400}$, corresponding to a half-life of 30 days. Components whose weights fall below $\pi_{\text{min}} = 0.01$ are pruned.

### 3.5.3 Supervisory HMI and AutoML Web Console (neoflame.tech)

To provide security engineers with a comprehensive overview of the OT network state, the co-resident PLC engine integrates with a centralized, web-based management panel (implemented as the HermesFlame Web Console and hosted at `neoflame.tech`). This console acts as the human-in-the-loop validation endpoint for the GMM quarantine protocol and provides supervisory configuration capabilities.

The Web Console contains five primary operational views:

1.  **Security Monitoring Dashboard (`dashboard.png`)**: Displays aggregated threat alerts, scan cycle time fluctuations, CPU load metrics, and active protocol warnings.
2.  **AutoML Pipeline Panel (`automl.png`)**: Provides configuration controls for offline deep learning baseline modeling. It displays model training runs (e.g., Isolation Forest, Autoencoder, PCA) on industrial benchmark datasets such as HAI 21.03.
3.  **Incident Registry (`incidents.png`)**: Serves as the quarantine interface where pending anomalies are displayed with their feature profiles and decision trees, allowing engineers to execute the Supervised Adaptation Protocol.
4.  **HAZOP/LOPA Risk Assessment Portal (`reports.png`)**: Correlates network alerts with specific industrial hazards (e.g., tank overflow, chemical over-dosing) by mapping anomalies to functional safety matrices, providing process safety context to cybersecurity events.
5.  **OT Asset Topology (`assets.png`)**: Represents the physical layout of the network, tracking active PLC IP addresses, communication partners, and S7 connection states.

These views provide an engineering interface that translates embedded runtime anomaly statistics into actionable threat mitigation and process safety parameters.

```carousel
![Figure 3.4: Central security monitoring dashboard of the HermesFlame Web Console, showing execution latency, CPU overhead, and active alarm trends.](screenshots/dashboard.png)
<!-- slide -->
![Figure 3.5: AutoML pipeline interface, demonstrating Isolation Forest and Autoencoder parameter tuning on the HAI 21.03 dataset.](screenshots/automl.png)
<!-- slide -->
![Figure 3.6: Incident log and threat analysis dashboard, displaying historical and pending security alerts.](screenshots/incidents.png)
<!-- slide -->
![Figure 3.7: Process safety and risk assessment report view, mapping system anomalies to HAZOP/LOPA hazard matrices.](screenshots/reports.png)
<!-- slide -->
![Figure 3.8: Industrial asset topology and communication network registry.](screenshots/assets.png)
```

---

## 3.6 Evaluation Metrics and Standards Compliance

The performance of the HermesFlame LTR-MF framework is evaluated using a combination of classification, execution, and compliance metrics.

### 3.6.1 Classification Accuracy Metrics

The classification capabilities are measured using the following parameters:

- **True Positive Rate (TPR)**:
  $$\text{TPR} = \frac{\text{TP}}{\text{TP} + \text{FN}}$$
- **False Positive Rate (FPR)**:
  $$\text{FPR} = \frac{\text{FP}}{\text{FP} + \text{TN}}$$
- **Precision**:
  $$\text{Precision} = \frac{\text{TP}}{\text{TP} + \text{FP}}$$
- **F1-Score**:
  $$\text{F1-Score} = 2 \times \frac{\text{Precision} \times \text{TPR}}{\text{Precision} + \text{TPR}}$$

### 3.6.2 Operational Latency and Resource Metrics

- **Detection Latency ($L_d$)**: The interval between the injection of an attack payload and the generation of an alert by the co-resident module.
- **Response Latency ($L_r$)**: The total time from attack detection to the execution of defensive actions (e.g., disabling compromised outputs).
- **CPU Overhead ($O_{\text{cpu}}$)**: The percentage increase in scan cycle execution time caused by the addition of the LTR-MF module.
- **Memory Footprint ($M_{\text{sec}}$)**: The total memory usage (RAM and non-volatile) of the security module.

### 3.6.3 Safety and Security Standards Compliance

The framework is evaluated against the following standards:

1.  **IEC 61508 (Functional Safety)**: Verifies that the security module does not introduce timing jitter or execution failures that could compromise the safety integrity level (SIL 1–4) of the primary automation tasks.
2.  **IEC 62443 (Industrial Cybersecurity)**: Assesses the ability of the framework to meet Security Level 3 (SL-3) requirements, focusing on system integrity, restricted data flow, and timely response to security events.
