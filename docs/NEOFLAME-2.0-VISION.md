# NeoFlame 2.0 — Platformă de Analiză a Traficului Industrial bazată pe Intenție

> **STATUS**: Document de referință — viziune finală pentru teză + demo.
> **ACȚIUNE**: Fix homepage → polish intent demo → scrie teza → apără.

---

## 1. VIZIUNE ȘI CONTEXT

### 1.1 Problema Fundamentală

Sistemele industriale moderne (ICS/SCADA) generează volume masive de date de rețea — pachete Modbus, sesiuni HMI, fluxuri de senzori OT. Instrumentele tradiționale de securitate (IDS, SIEM, firewall) detectează **anomalii** (ce e diferit), dar nu înțeleg **intenția** (de ce se întâmplă). Un inginer de proces vede "func_code=6, register=100, value=31" și știe că e o schimbare de setpoint. Un IDS vede doar "scriere neautorizată".

Această discrepanță — **semantic gap** — generează:
- **Alert fatigue**: 10.000 de alerte/lună, 99% false positive
- **Timp de răspuns lent**: 197 zile mediu pentru detectarea unui incident OT (SANS ICS 2024)
- **Pierdere de context operațional**: Anomalii izolate fără corelare cu procesul industrial

### 1.2 Soluția NeoFlame 2.0

NeoFlame 2.0 introduce **Intent-Based Traffic Analysis (IBTA)** — un strat semantic peste analiza tradițională de trafic. Platforma nu doar detectează anomalii; **înțelege intenția** din spatele fiecărui pachet de rețea și o corelează cu:
- **Siguranța procesului** (HAZOP/LOPA)
- **Modelul Digital Twin** (LSTM-AE)
- **Contextul operațional** (program de producție, schimburi, mentenanță)

**Contribuția științifică**: Taxonomia de intenție pentru trafic industrial + inferență pe 2 niveluri (sintactic → semantic) + corelare cu siguranța funcțională.

---

## 2. ARHITECTURA TEHNICĂ

### 2.1 Stack Tehnologic

| Strat | Tehnologie | Rol |
|-------|-----------|-----|
| **Captură** | eBPF / libpcap | Packet capture la nivel de kernel |
| **Backend** | Node.js + Express + tRPC | API type-safe, performant |
| **Bază de date** | MySQL + Drizzle ORM | Persistență relațională |
| **Frontend** | React + Neo State Management | UI reactiv |
| **AI Copilot** | Hermes Agent (Qwen2.5-7b via Ollama) | Asistent conversațional |
| **Anomalii** | TRK25 Ensemble (RF + XGBoost + IF) | Detecție multi-model |
| **Digital Twin** | LSTM-AE | Model comportamental |
| **Siguranță** | HAZOP/LOPA Correlation Engine | Mapare intenție → risc |

### 2.2 Arhitectura de Intenție (2-Tier)

```
┌─────────────────────────────────────────┐
│           TIER 2: SEMANTIC              │
│  Intent Classification + Correlation    │
│  • Traffic Intent (Operational)         │
│  • Safety Intent (HAZOP/LOPA)           │
│  • Asset Intent (Device Lifecycle)      │
└─────────────────────────────────────────┘
                    ↑
┌─────────────────────────────────────────┐
│           TIER 1: SYNTACTIC             │
│  Feature Extraction + Anomaly Detection │
│  • Packet parsing (Modbus, DNP3, etc.)  │
│  • TRK25 Ensemble scoring               │
│  • Digital Twin deviation               │
└─────────────────────────────────────────┘
                    ↑
┌─────────────────────────────────────────┐
│              RAW TRAFFIC                │
│  eBPF / libpcap → pcap → flows          │
└─────────────────────────────────────────┘
```

### 2.3 Taxonomia de Intenție

**Traffic Intent** (operațional):
- `READ_SENSORS` — Citire periodică de senzori
- `SETPOINT_CHANGE` — Modificare parametru de proces
- `COMMAND_EXEC` — Execuție comandă (start/stop/reset)
- `CONFIG_UPDATE` — Schimbare configurare device
- `DIAGNOSTIC` — Trafic de mentenanță/diagnostic

**Safety Intent** (siguranță funcțională):
- `NORMAL_OPERATION` — În limite HAZOP
- `DEVIATION_WARNING` — Aproape de limită HAZOP
- `SAFETY_TRIP` — Declanșare sistem de siguranță
- `MANUAL_OVERRIDE` — Bypass manual (riscant)
- `EMERGENCY_SHUTDOWN` — Oprire de urgență

**Asset Intent** (ciclul de viață):
- `COMMISSIONING` — Punere în funcțiune
- `PRODUCTION` — Operare normală
- `MAINTENANCE` — Mentenanță programată
- `DECOMMISSIONING` — Retragere din uz

---

## 3. FUNCȚIONALITĂȚI CHEIE

### 3.1 Dashboard Unificat de Intenție
- **Intent Radar**: Vizualizare radar a intențiilor active
- **Intent Timeline**: Cronologie interactivă
- **Anomaly-Intent Correlation**: Anomalii colorate după intenție
- **Safety Overlay**: HAZOP nodes suprapuse peste topologia rețelei

### 3.2 Hermes AI Copilot
- "De ce a apărut alerta la 02:47?"
- "Ce înseamnă SETPOINT_CHANGE pe register 100?"
- "Ar trebui să verifici valvă XV-101?"

### 3.3 Digital Twin (LSTM-AE)
- Training offline pe HAI/SWaT
- Inference real-time la fiecare 30 secunde
- Output: deviație față de baseline (reconstruction error)

### 3.4 HAZOP/LOPA Correlation Engine
- Intenții detectate → Noduri HAZOP
- Anomalii → Riscuri LOPA
- Alerte → Acțiuni recomandate din HAZOP worksheet

---

## 4. DATASET ȘI EVALUARE

### 4.1 Dataseturi
| Dataset | Utilizare |
|---------|-----------|
| **HAI 21.03** | Training + test anomaly, generate intent labels |
| **SWaT** | Validare cross-dataset |

### 4.2 Metrici Target
| Metrică | Target |
|---------|--------|
| Intent Accuracy | >85% |
| Anomaly Detection F1 | >0.90 |
| False Positive Rate | <5% |
| Inference Latency | <2s |
| Digital Twin MSE | <0.05 |

---

## 5. TEZA DE MASTER

### Structura
| Capitol | Conținut | Pagini |
|---------|----------|--------|
| 1 | Introducere — problemă, obiective, contribuții | 8 |
| 2 | Starea artei — OT security, anomaly detection | 15 |
| 3 | Fundamente — Modbus/ICS, HAZOP/LOPA, ML, LSTM-AE | 20 |
| 4 | Arhitectura NeoFlame 2.0 | 25 |
| 5 | Intent-Based Traffic Analysis | 20 |
| 6 | Digital Twin + HAZOP Correlation | 15 |
| 7 | Implementare platformă | 15 |
| 8 | Evaluare experimentală | 20 |
| 9 | Concluzii și lucrări viitoare | 7 |
| **Total** | | **~145 pag** |

### Contribuții Științifice
1. **Taxonomia IBTA** — prima taxonomie de intenție pentru trafic industrial
2. **Inferență 2-Tier** — arhitectură sintactic → semantic în timp real
3. **Corelare Safety-Traffic** — mapare automată intenție → risc HAZOP/LOPA
4. **Platformă open-source** — prima platformă IBTA open-source pentru ICS

---

## 6. DEMO APĂRARE (5 Minute)

| Timp | Scenă | Mesaj cheie |
|------|-------|-------------|
| 0:00–0:30 | Homepage live | "Platforma este activă, metrici live" |
| 0:30–1:30 | /traffic → pachet Modbus | "func_code=6 → SETPOINT_CHANGE, 92% confidence" |
| 1:30–2:30 | /anomalies → anomalie 02:47 | "Score 0.94 + Digital Twin + HAZOP = 3 clickuri" |
| 2:30–3:30 | Hermes chat | "De ce alerta? → răspuns complet cu recomandare" |
| 3:30–4:30 | /safety → HAZOP nodes | "Roșu = safety trip → XV-101 stuck → overflow" |
| 4:30–5:00 | Concluzie | "Nu e IDS. E platformă care înțelege procesul." |

---

## 7. ROADMAP POST-TEZĂ

- **Luna 1–3**: SIEM integration, alerting, multi-tenant, PWA
- **Luna 4–6**: DNP3/IEC 61850/OPC-UA, federated learning, paper IEEE
- **Luna 7–12**: SaaS, on-premise, IEC 62443, parteneriate OT

---

## 8. DECIZII ARHITECTURALE

| Decizie | Motivare |
|---------|----------|
| libpcap (nu eBPF pe VPS) | eBPF necesită kernel headers + root pe Hostinger |
| Qwen2.5-7b | Local inference, 32K context, fără GPU |
| TRK25 Ensemble | RF + XGBoost + IF vot ponderat → F1 > 0.90 |
| MySQL + Drizzle | Type-safe, migrări declarative, echipa cunoaște |

---

## 9. PRIORITĂȚILOR IMEDIATE

```
[ ] 1. Fix homepage — metrici live, nu 0%
[ ] 2. Polish /traffic — clasificare intent vizibilă pe pachete
[ ] 3. Polish /anomalies — corelare anomalie → intent → HAZOP
[ ] 4. Hermes demo query pregătit și testat
[ ] 5. Scrie teza — capitolele 1, 2, 4, 5 sunt deja acoperite de RFC+doc
[ ] 6. Apără
```

---

*NeoFlame 2.0 — Intent-Based Traffic Analysis pentru ICS/SCADA*
*Autor: Cristian Iacob | 2026*
