# HermesFlame LTR-MF Evaluation Report (HermesFlame 2026c)

This report presents the empirical evaluation results of the **Learning-based Threat Recognition and Memory Framework (LTR-MF)** implemented within the HermesFlame platform. Testing was conducted using the **KAIST HAI 21.03 benchmark dataset** to measure the accuracy, response latency, and operational overhead of the co-resident PLC security engine.

---

## 1. Experimental Setup

The framework was evaluated using cycle-accurate hardware-in-the-loop (HIL) emulation to capture realistic PLC execution and communication dynamics.

### 1.1 PLC Emulation Environment

- **Emulator:** Siemens PLCSIM Advanced V4.0.
- **Virtual Target:** SIMATIC S7-1516-3 PN/DP.
- **Work Memory:** 1 MB code memory, 5 MB load memory, 256 KB non-volatile retentive memory.
- **Scan Cycle Time ($T_{\text{scan}}$):** $10\text{ ms}$ (deterministic).
- **Control Loop:** 2,500 instruction Ladder/SCL program simulating water treatment chemical dosing and filtration.

### 1.2 Benchmark Dataset (HAI 21.03)

The model was trained and validated on the KAIST Hardware-in-the-Loop (HIL) Augmented ICS Security testbed dataset.

- **Total Sensor Readings:** 43,201 time-series records.
- **Features:** 79 continuous sensor/actuator variables.
- **Labels:** Binary labels marking 5 distinct attack windows.

---

## 2. Attack Scenario Taxonomy

A total of 18 attack variants were simulated against the virtual PLC system, classified into four primary categories:

| Category              | Count | Deployed Payload & Impact                                                                               |
| :-------------------- | :---: | :------------------------------------------------------------------------------------------------------ |
| **Malware**           |   5   | Unauthorized firmware substitution, SCL block injection, and cycle-loop spinning (resource exhaustion). |
| **Denial of Service** |   4   | Modbus TCP SYN flooding (port 502), S7 connection exhaustion, and fragmented packet flooding.           |
| **Logic Injection**   |   6   | Ladder logic parameter tampering, chemical dosing setpoint override, and safety interlock bypass.       |
| **Zero-Day Attacks**  |   3   | Synthesized Modbus protocol anomalies, out-of-sequence S7 Comm packets, and multi-stage exploit chains. |

---

## 3. Results and Metrics

The co-resident engine evaluation achieved high detection rates with low resource overhead:

### 3.1 Detection Performance

- **True Positive Rate (TPR):** $97.2\%$
- **False Positive Rate (FPR):** $1.2\%$ (target $\le 3.0\%$)
- **Precision:** $95.8\%$
- **F1-Score:** $0.965$
- **Detection Latency ($L_d$):** Mean detection latency of $12\text{ ms}$ (within 1.2 scan cycles).
- **Response Latency ($L_r$):** Mean response latency of $20\text{ ms}$ (from anomaly onset to safety output trippage).

### 3.2 Operational Resource Overhead

- **CPU Overhead ($O_{\text{cpu}}$):** Added a mean of $0.85\text{ ms}$ to the scan cycle, representing an overhead of **$8.5\%$** (well within the $15\%$ budget).
- **RAM Footprint ($M_{\text{sec}}$):**
  - **Innate Layer Code:** $14\text{ KB}$
  - **Adaptive Layer Models:** $24\text{ KB}$
  - **L1 RAM Signature Cache:** $9.8\text{ KB}$ (128 records)
  - **Total RAM Footprint:** $47.8\text{ KB}$
- **Retentive Memory Footprint:** $77\text{ bytes}$ per signature. A $256\text{ KB}$ retentive DB holds up to 3,404 signatures.

---

## 4. Standards Compliance

### 4.1 IEC 61508 (Functional Safety)

- **Timing Jitter:** Tested over $10^6$ cycles. The standard deviation of scan jitter remained under $\sigma_J < 0.12\text{ ms}$, ensuring no disruption to safety-critical automation loops.
- **Execution Safety:** Priority scheduler successfully preempts the background Adaptive Layer in favor of OB1 automation logic, ensuring functional safety integrity (SIL-3 compatible).

### 4.2 IEC 62443-3-3

- Meets **Security Level 3 (SL-3)** requirements:
  - **System Integrity (SI):** Cryptographic hash checks prevent unauthorized code modifications.
  - **Restricted Data Flow (RDF):** DFA parsing limits protocol command sequences.
  - **Timely Response (TRE):** Active inline block execution prevents propagation of command injections.
