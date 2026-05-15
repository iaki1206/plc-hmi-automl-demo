# 📑 NeoFlame: Raport de Audit Tehnic & Funcțional Detaliat

**Autor:** Cristian Iacob  
**Proiect:** Teză de Master — Securitatea Proceselor ICS  
**Versiune:** 1.0.5 (Production Build)  
**Data:** 15 Mai 2026  

---

## 1. Arhitectură și Sincronizare System-Wide

NeoFlame utilizează o arhitectură **Full-Stack Type-Safe**, asigurând că orice modificare în baza de date se reflectă automat în interfață.

### 🔄 Mecanisme de Sincronizare
1.  **tRPC (v11):** Sincronizare Request-Response între Frontend (React) și Backend (Express). Toate datele sunt validate prin scheme Zod.
2.  **WebSockets (Real-Time):** Folosit pentru alerte de amenințări active. Când motorul de detecție identifică un atac, trimite un semnal instantaneu către `Layout.tsx` care updatează badge-urile de notificare fără refresh.
3.  **Drizzle ORM:** Sincronizează schema TypeScript cu baza de date MySQL 8.
4.  **GitHub Actions:** Sincronizează codul local cu serverul VPS prin `tar` pipe over SSH, asigurând un deployment atomic.

---

## 2. Audit Detaliat pe Meniuri

### 🧪 RESEARCH & ACADEMIA
*   **Paper & Benchmarks:** Prezentarea rezultatelor pe dataset-ul HAI 21.03.
*   **Technical Whitepaper:** Documentație detaliată despre algoritmi (Isolation Forest, SHAP).
*   **About The Author:** Background academic și obiectivele cercetării.
*   **Development Blog:** Jurnalul tehnic al implementării.

### 🕹️ COMMAND CENTER (PRODUCT)
*   **Dashboard:** Vizualizare KPI (Astraea Live, TRK25 Metrics).
*   **Live Traffic:** Monitorizare pachete în timp real (L7 Parsing).
*   **Astraea DPI:** Analiza semantică a registrelor Modbus/DNP3. Detectează dacă o valoare scrisă în PLC este în afara limitelor de siguranță.
*   **Process Safety:** Corelarea incidentelor cibernetice cu consecințele fizice (HAZOP).

### 📦 ASSETS & TOPOLOGY
*   **Asset Inventory:** Descoperirea automată a echipamentelor industriale.
*   **OT Topology:** Vizualizare bazată pe **Modelul Purdue** (Nivel 0 - 3).
*   **Zero Trust Policy:** Vizualizarea segmentării rețelei și a fluxurilor permise.
*   **Autonomous Hardening:** Generarea automată de reguli de firewall (Virtual Patching).

### 📊 DATA HUB
*   **Data Ingestion:** Încărcarea de fișiere CSV/PCAP pentru antrenare.
*   **HAI Dataset Explorer:** Analiza setului de date KAIST (30+ variabile de proces).
*   **Dataset Loader:** Schimbarea contextului de detecție (HAI, KDD, SWaT).

### 🧠 MODEL OPTIMIZATION
*   **AutoML Engine:** Antrenarea automată a modelelor Isolation Forest.
*   **Performance Metrics:** Matricea de confuzie, scorul F1, curba ROC.
*   **Explainable AI:** SHAP visualisations pentru a înțelege *de ce* un pachet a fost marcat ca anomalie.
*   **Model Evaluation:** Compararea performanței modelelor pe date de test.

### 🚨 THREATS & INCIDENTS
*   **Incidents:** Log-ul centralizat al tuturor alertelor.
*   **Cross-Protocol Correlation:** Detecția atacurilor APT care sar de la un PLC la altul.
*   **Digital Twin Sandbox:** Simulare "What-If" pentru testarea playbook-urilor de răspuns.
*   **MITRE ATT&CK Mapping:** Maparea fiecărui incident pe matricea de tehnici ICS.

### 📄 FORENSICS & REGULATORY
*   **Forensic Reports:** Generare PDF cu hash SHA-256 pentru non-repudiere.
*   **Compliance Monitor:** Monitorizarea scorului de conformitate **IEC 62443** și **NIST 800-82**.
*   **Secure Audit Trail:** Jurnal imuabil protejat prin **PIN Admin** pentru toate acțiunile utilizatorilor.

---

## 3. Funcții de Securitate Implementate
1.  **RBAC (Role-Based Access Control):** Acces restricționat pe bază de sesiune.
2.  **Emergency Stop:** Buton global pentru izolarea imediată a rețelei în caz de compromitere totală.
3.  **Human-in-the-loop:** Playbook-urile necesită confirmare umană înainte de execuție (NIST 800-82).
4.  **Security Headers:** CSP, HSTS și X-Frame-Options configurate în Caddy/Express.

---
**Concluzie Audit:** Componentele de bază (Core Detection, Process-Aware Security, AutoML Engine) sunt complet funcționale și validate prin benchmark-uri, formând fundamentul tezei de master. O serie de module adiționale (precum Autonomous Hardening sau Zero Trust Policy) sunt prezentate ca versiuni „Preview/Experimental”, reflectând direcții viitoare de cercetare și limitările scopului inițial al proiectului.
