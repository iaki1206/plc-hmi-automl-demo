# HermesFlame LTR-MF Technical Monograph (HermesFlame 2026b)

This technical monograph details the design, internal modules, and implementation of the **Learning-based Threat Recognition and Memory Framework (LTR-MF)**. The framework is designed to run as a co-resident security module directly inside the Siemens S7-1500 PLC runtime, working in tandem with the supervisory HermesFlame Web Console to secure industrial control systems.

---

## 1. Architectural Strategy

The LTR-MF architecture is inspired by the vertebrate adaptive immune system, utilizing a dual-layer defense hierarchy designed to fit within the memory and scan-cycle constraints of real-time industrial automation:

```
  +-------------------------------------------------------------+
  |                   SIEMENS S7-1500 PLC RUNTIME               |
  |                                                             |
  |   +-------------------+             +-------------------+   |
  |   |   INNATE LAYER    |             |  ADAPTIVE LAYER   |   |
  |   | (Deterministic)   |             | (Incremental ML)  |   |
  |   |                   |             |                   |   |
  |   | • Timing Monitor  |   Feature   | • Hoeffding Trees |   |
  |   | • SHA-256 Verifier|  Vector x   | • Naïve Bayes     |   |
  |   | • DFA Protocol    +------------>+ • 77-byte Mem DB  |   |
  |   +-------------------+             +---------+---------+   |
  +-----------------------------------------------|-------------+
                                                  v
                                          Quarantine Buffer
                                                  |
                                                  v S7 Comm
                                      +-----------+-----------+
                                      |   NEOFLAME WEB PANEL  |
                                      |   Supervised Registry |
                                      +-----------------------+
```

### 1.1 CPU Timing Budgets
*   **Target Scan Cycle Duration ($T_{\text{scan}}$):** Typically configured at $10\text{ ms}$.
*   **Security Allocation ($B_{\text{sec}}$):** $\le 1.5\text{ ms}$ (representing $< 15\%$ overhead) to satisfy **IEC 61508** functional safety constraints and prevent execution jitter.

---

## 2. Innate Layer (Deterministic Defense)

The Innate Layer runs at the start of each scan cycle, executing deterministic checks with sub-millisecond execution times.

### 2.1 Scan Cycle Timing Monitor
Monitors the cycle duration ($\tau_i$) of the main organization block (OB1). If the cycle variation $\Delta \tau_i = \tau_i - \tau_{i-1}$ exceeds a pre-calculated statistical boundary:
$$\Delta \tau_i > \mu_{\tau} + 3\sigma_{\tau}$$
the system flags a timing anomaly. This is indicative of CPU resource exhaustion (DDoS) or unauthorized code insertion.

### 2.2 Memory Integrity Verifier
Calculates a truncated SHA-256 cryptographic hash of the compiled Ladder Logic/SCL code blocks loaded in the PLC memory. By limiting hash checks to critical code block segments (FCs, FBs) and truncating the digest to $16$ bytes, memory verification is achieved in less than $0.2\text{ ms}$, detecting offline code injection or unauthorized setpoint overrides.

### 2.3 Deterministic Finite Automaton (DFA) Protocol Parser
Executes byte-level validation of incoming Modbus TCP, PROFINET, or S7 Comm frames against a protocol state machine. It verifies:
*   Invalid or reserved function codes.
*   Out-of-range register boundary writes.
*   Invalid sequence numbers or header length attributes.

---

## 3. Adaptive Layer (Incremental Machine Learning)

The Adaptive Layer runs as a background task (e.g. inside a cyclic interrupt block like OB30), executing machine learning anomaly detection.

### 3.1 Feature Vector Selection ($x \in \mathbb{R}^{16}$)
1.  Scan Cycle Duration ($\tau_i$)
2.  Cycle Time Delta ($\Delta \tau_i$)
3.  Memory Allocation Delta ($\Delta M_i$)
4.  Network Packet Count ($p_i$)
5.  Network Byte Volume ($v_i$)
6.  Instruction Opcode Frequency ($f_{\text{op}}$)
7.  Process Variable Deviation Scores ($s_j$ for $j \in [1, 10]$) representing the absolute difference between sensor telemetry and expected values.

All features are normalized online using Min-Max scaling to a $[0, 1]$ range.

### 3.2 Hoeffding Trees Ensemble
The primary classifier consists of an ensemble of 5 Hoeffding Trees. Splits are calculated using the Hoeffding bound:
$$\epsilon = \sqrt{\frac{R^2 \ln(1/\delta)}{2n}}$$
To comply with the Siemens S7-1500 RAM constraints:
*   Maximum tree depth: $D_{\text{max}} = 8$ levels.
*   Maximum leaf nodes per tree: $N_{\text{leaves}} = 64$.
*   Total ensemble RAM footprint: $\approx 20\text{ KB}$.

### 3.3 Incremental Naïve Bayes
Computes class-conditional probabilities using Welford's single-pass algorithm to update feature means ($\mu$) and variances ($\sigma^2$) online:
$$\mu_{n+1} = \mu_n + \frac{\hat{x}_{n+1} - \mu_n}{n+1}$$
$$\sigma^2_{n+1} = \frac{n \sigma^2_n + (\hat{x}_{n+1} - \mu_n)(\hat{x}_{n+1} - \mu_{n+1})}{n+1}$$
Requires storing only 96 floating-point values ($384\text{ bytes}$ for $16$ features across 2 classes), completely avoiding historical data buffering.

### 3.4 Immunological Threat Signature format
Confirmed threats are cached in the PLC's retentive memory. Each signature is compressed into a **77-byte structure**:
1.  `SIG_ID` (uint32) - 4 bytes
2.  `THREAT_CLASS` (uint8) - 1 byte
3.  `CONFIDENCE` (uint8) - 1 byte
4.  `FEATURE_HASH` (byte[16]) - 16 bytes
5.  `DECISION_PATH` (uint32[8]) - 32 bytes
6.  `TIMESTAMP` (uint32) - 4 bytes
7.  `ENCOUNTER_COUNT` (uint32) - 4 bytes
8.  `SEVERITY` (uint8) - 1 byte
9.  `RESPONSE_ACTION` (uint16) - 2 bytes
10. `SOURCE_IP_HASH` (uint32) - 4 bytes
11. `PAYLOAD_FINGERPRINT` (uint32) - 4 bytes
12. `CHECKSUM` (uint16) - 2 bytes
13. `RESERVED` (uint16) - 2 bytes

Total allocation of $256\text{ KB}$ retentive memory allows storing up to 3,404 signatures.

---

## 4. Human-in-the-Loop Validation

### 4.1 Dynamic Self-Registry
Models normal behavioral modes using a Gaussian Mixture Model (GMM) with $K \le 8$ components:
$$p(x | \text{self}) = \sum_{j=1}^{K} \pi_j \mathcal{N}(x | \mu_j, \Sigma_j)$$
When an anomaly score exceeds $\theta_{\text{adaptive}}$, the event is quarantined.

### 4.2 Supervised Adaptation Protocol
The quarantined event is sent via S7 Communication to the **HermesFlame Web Console** where the operator has three actions:
1.  **Confirm Anomaly:** Adds the signature to the retentive database, enforcing automatic defense.
2.  **Confirm Legitimate (Self):** Re-trains the GMM online, merging the anomaly vector into the self-registry.
3.  **Defer:** Maintains quarantine for manual analysis.
