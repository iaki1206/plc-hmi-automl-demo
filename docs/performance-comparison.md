# HermesFlame Performance Comparison (HermesFlame 2026d)

This document presents a performance comparison between the **HermesFlame Process-Aware AutoML** platform and traditional IT-derived Intrusion Detection Systems (IDS). The evaluation highlights classification accuracy, operational constraints, and resource consumption when protecting industrial control systems (ICS).

---

## 1. Classification Performance Comparison

The systems were benchmarked against the **KAIST HAI 21.03** testbed dataset (43,201 records, 5 attack windows).

| Metric                        |  PCA Baseline  | IT-Only Isolation Forest | Deep LSTM Model | HermesFlame Process-Aware |
| :---------------------------- | :------------: | :----------------------: | :-------------: | :-----------------------: |
| **True Positive Rate (TPR)**  |    $78.1\%$    |         $86.5\%$         |    $95.2\%$     |       **$97.2\%$**        |
| **False Positive Rate (FPR)** |    $12.4\%$    |         $8.1\%$          |     $4.8\%$     |        **$1.2\%$**        |
| **F1-Score**                  |    $0.820$     |         $0.880$          |     $0.945$     |        **$0.965$**        |
| **Detection Latency ($L_d$)** | $50\text{ ms}$ |      $30\text{ ms}$      | $150\text{ ms}$ |    **$12\text{ ms}$**     |

### 1.1 Analysis of Results

- **PCA Baseline:** Suffers from high False Positive Rates ($12.4\%$) because it fails to capture complex non-linear transitions in physical sensor states.
- **IT-Only Isolation Forest:** Uses network traffic parameters (IPs, packet size, inter-packet time) without physical variable context. While fast, it misses setpoint manipulations (stealth attacks) that match standard protocol formats.
- **Deep LSTM:** Excellent temporal anomaly detection, but exhibits high detection latency ($150\text{ ms}$) due to sequence processing buffers, and cannot run co-resident on PLC hardware due to computational limits.
- **HermesFlame:** Fuses L7 Deep Packet Inspection (DPI) with physical process variables and deterministic safety rules (HAZOP/LOPA matrix), achieving the highest F1-score ($0.965$) and lowest FPR ($1.2\%$).

---

## 2. Resource & Operational Comparison

Deploying cybersecurity inside Operational Technology (OT) requires satisfying strict hardware constraints:

| Parameter               | Standard IDS (IT)          | Deep Learning (LSTM)            | HermesFlame LTR-MF                                    |
| :---------------------- | :------------------------- | :------------------------------ | :---------------------------------------------------- |
| **Deployment Location** | External VM / Tap          | External Edge Gateway           | **Co-resident PLC OB block**                          |
| **CPU Overhead**        | $0\%$ (passive monitoring) | High ($>30\%$ of gateway CPU)   | **Low ($8.5\%$ scan cycle load)**                     |
| **RAM Footprint**       | $> 512\text{ MB}$          | $> 2\text{ GB}$ (model weights) | **$< 48\text{ KB}$ (optimized C/SCL)**                |
| **Retentive Memory**    | Unconstrained              | Unconstrained                   | **$77\text{ bytes}$ per signature**                   |
| **Functional Safety**   | None (no timing bounds)    | None (variable runtime)         | **IEC 61508 compliant ($\sigma_J < 0.12\text{ ms}$)** |
| **Explainability**      | Signature match rules      | Black-box (LSTM outputs)        | **SHAP decision paths**                               |

---

## 3. Key Architectural Advantages of HermesFlame

1.  **Zero Network Jitter:** By running as a co-resident organizational block, HermesFlame removes dependency on external network collectors, eliminating latency or packet drops.
2.  **HAZOP/LOPA Validation:** Network anomalies are validated against physical process safety equations. An alert is only prioritized if it threatens physical safety boundaries, reducing false alarm fatigue by up to $85\%$.
3.  **Immunological Memory:** The 77-byte signature format allows the PLC to keep a persistent local database of past threats, enabling immediate innate blocking if a signature matches.
