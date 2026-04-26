# NeoFlame

[![CI](https://github.com/iaki1206/neoflame/actions/workflows/ci.yml/badge.svg)](https://github.com/iaki1206/neoflame/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-22-brightgreen?logo=node.js)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker)](docker-compose.yml)
[![pnpm](https://img.shields.io/badge/pnpm-10-orange?logo=pnpm)](https://pnpm.io)

**Enterprise-Grade OT/ICS Security Monitoring & Threat Detection System**

A comprehensive cybersecurity platform designed specifically for Operational Technology (OT) and Industrial Control Systems (ICS), featuring AI-powered anomaly detection, real-time threat monitoring, and automated incident response.

---

## 🎯 Overview

This platform addresses the critical security challenges facing industrial environments by combining:

- **AutoML-Powered Detection**: Automated machine learning pipeline for adaptive threat identification
- **Real-Time Monitoring**: Live traffic analysis for Modbus TCP, PROFINET, and other industrial protocols
- **Asset Management**: Complete inventory tracking for PLCs, HMIs, SCADA systems, and network devices
- **Incident Response**: Full-featured ticketing system with forensic timeline tracking
- **Attack Simulation**: Controlled testing environment for validating system resilience

---

## 🚀 Key Features

### 1. Command Center Dashboard
- **System Health Monitoring**: Real-time status of all connected assets
- **Threat Intelligence**: Active incident tracking with severity classification
- **Network Metrics**: Bandwidth utilization and protocol distribution
- **Quick Access**: Direct navigation to all platform modules

### 2. Asset Inventory Management
- **Device Registration**: Track PLCs, HMIs, SCADA servers, switches, and sensors
- **Status Monitoring**: Online/Offline/Maintenance state tracking
- **Configuration Management**: Firmware versions, IP addressing, and protocol support
- **Lifecycle Tracking**: Installation dates and maintenance schedules

### 3. Incident Management System
- **Automated Detection**: AI-driven anomaly identification
- **Ticketing Workflow**: Status progression (Open → Investigating → Mitigated → Resolved)
- **Forensic Timeline**: Detailed log of all incident-related actions
- **Severity Classification**: Critical, High, Medium, Low priority levels
- **Threat Categorization**: DoS, MITM, Unauthorized Access, Malicious Code, etc.

### 4. Live Traffic Analysis
- **Protocol Inspection**: Deep packet analysis for industrial protocols
- **Baseline Profiling**: Normal behavior modeling for anomaly detection
- **Packet Capture**: PCAP-style logging for forensic investigation
- **Real-Time Alerts**: Immediate notification of suspicious patterns

### 5. Attack Simulation
- **Scenario Testing**: Pre-configured attack vectors (DoS, MITM, Logic Bomb, Unauthorized Write)
- **Network Topology Visualization**: Visual representation of attack propagation
- **Telemetry Monitoring**: CPU load, signal strength, latency, and packet rate tracking
- **Impact Assessment**: Quantifiable metrics for security posture evaluation

### 6. AutoML Pipeline
- **Automated Training**: Self-optimizing model selection (TPOT/H2O)
- **Feature Engineering**: Automated extraction of relevant indicators
- **Model Comparison**: Performance benchmarking (Isolation Forest vs. Ensemble Classifier)
- **Version Control**: Historical tracking of model iterations

### 6.1 Experiments Tracker (Runs + Comparison)
- **Save Run → Experiment**: After an AutoML session completes, save its metrics/config into the Experiments tracker
- **Cyber4OT Sync**: Push parsed Data Ingestion Hub records into an experiment run so Cyber4OT appears alongside HAI 21.03
- **Dissertation-Ready Tables**: Side-by-side sortable metrics table with delta columns (e.g., ΔF1 vs baseline) and CSV copy

### 7. Performance Metrics
- **Detection Accuracy**: Precision, recall, and F1-score tracking
- **Latency Analysis**: Response time monitoring for real-time requirements
- **False Positive Rate**: Quality assurance for alert fatigue reduction
- **Comparative Analysis**: Algorithm performance visualization

### 8. Forensic Reporting
- **Incident Documentation**: Automated report generation for each security event
- **Evidence Preservation**: Snapshot capture of telemetry at time of detection
- **AI Explanation**: Human-readable justification for detection decisions
- **Mitigation Tracking**: Record of automated and manual response actions

---

## 🏗️ Architecture

### Technology Stack

**Frontend:**
- React 19 with TypeScript
- Tailwind CSS 4 for styling
- shadcn/ui component library
- Recharts for data visualization
- tRPC for type-safe API communication

**Backend:**
- Express 4 server
- tRPC 11 for API layer
- Drizzle ORM for database operations
- MySQL/TiDB for data persistence
- JWT-based authentication

**Infrastructure:**
- NeoFlame OAuth for user management
- Built-in storage proxy for file uploads/download URLs
- Built-in LLM integration for AI features
- WebSocket support for real-time updates

### Database Schema

**Core Tables:**
- `users` - Authentication and role management
- `assets` - Device inventory
- `incidents` - Security event tracking
- `incident_logs` - Forensic timeline entries
- `traffic_logs` - Network packet captures
- `automl_sessions` - AutoML run history + metrics/config snapshots
- `ingested_datasets` / `ingested_records` - Data Ingestion Hub uploads + parsed records
- `experiments` / `experiment_runs` - Experiments tracker (runs + metrics for comparison)
- `system_config` - Application settings

---

## 📦 Installation

> **For a complete step-by-step local setup guide (Docker + manual), see [LOCAL_SETUP.md](LOCAL_SETUP.md).**

### Quick Start with Docker

```bash
git clone https://github.com/iaki1206/neoflame.git
cd neoflame
cp .env.example .env          # edit JWT_SECRET
docker-compose up --build
# In a second terminal:
docker-compose exec app sh -c "pnpm db:push && ALLOW_DB_SEED=1 SEED_CONFIRM=YES pnpm db:seed"
```

App available at **http://localhost:3000**

### Manual Setup

#### Prerequisites
- Node.js 22+
- pnpm package manager (`npm install -g pnpm`)
- MySQL 8.0+ database

#### Setup Steps

1. **Install Dependencies**
   ```bash
   pnpm install
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env — set DATABASE_URL and JWT_SECRET at minimum
   ```

3. **Initialize Database**
   ```bash
   pnpm db:push
   ```

4. **Seed Initial Data** *(optional but recommended)*
   ```bash
   ALLOW_DB_SEED=1 SEED_CONFIRM=YES pnpm db:seed
   ```
   Populates 5 training sessions and 15 VoltRuptor events so all charts show data immediately.

### Experiments Workflow (Save + Sync + Compare)

1. **Save a completed AutoML run into an Experiment**
   - Open **AutoML Runs**
   - In the training runs table, click **Save** on a run with status **Completed**

2. **Sync an ingested PCAP/PCAPNG dataset into the Experiments tracker**
   - Open **Data Ingestion Hub**
   - Upload and wait for a dataset to reach **Ready**
   - Click **Sync to AutoML (Experiments)**

3. **Compare runs side-by-side (dissertation table)**
   - Open **AutoML Runs**
   - Use **EXPERIMENT COMPARISON**:
     - select the experiment
     - choose a baseline run (e.g. HAI 21.03 baseline)
     - copy the CSV for direct use in tables (includes Δ columns)

5. **Start Development Server**
   ```bash
   pnpm dev
   ```
   Application will be available at `http://localhost:3000`

6. **Build for Production**
   ```bash
   pnpm build
   pnpm start
   ```

## Security

### Threat Model

- Lab mode assumes the VPS is reachable only from a trusted network (e.g., a Tailscale tailnet) and used by known operators.
- Production mode assumes the service is reachable from the public Internet and must enforce strong authentication and strict origin controls.

### Recommended Deployment Patterns

- Tailscale-only (research / ICS lab): run the Node server bound to `127.0.0.1`, expose access only via Tailscale (and optionally a reverse proxy bound to the Tailscale interface).
- Public + reverse proxy (production): terminate HTTPS at a reverse proxy and enforce authentication (OAuth), CORS allowlist, and rate limiting.

### OpenClaw Security Checks

- Keep OpenClaw disabled by default (`OPENCLAW_ENABLED=false`) and enable only when the endpoint + token are configured.
- Prefer running OpenClaw “audit” checks from within the tailnet so the audit surface isn’t public.

---

## 🔐 Security

- **Threat model**: This repo is suitable for lab/demo use by default. If you expose it publicly, treat it as an internet-facing app (hardened reverse proxy, strict CORS allowlist, rate limits, backups, and least-privilege DB credentials).
- **Recommended deployments**
  - **Tailscale-only (recommended for ICS lab)**: run the Node server bound to `127.0.0.1` and expose it only via a reverse proxy that listens on the Tailscale interface, or use `tailscale serve`.
  - **Public + reverse proxy**: terminate HTTPS at Nginx/Caddy, keep the Node server on `127.0.0.1`, set `TRUST_PROXY=true`, and configure `CORS_ALLOWLIST` to your exact origin(s).
- **Secrets**: keep `JWT_SECRET`, DB credentials, and integration tokens (OpenClaw, Forge) in environment variables or a secrets manager. Never commit `.env`.
- **OpenClaw checks**: run periodic OpenClaw “security audit” workflows (see deployment checklist below) to detect misconfigurations (open ports, weak headers, missing allowlists, stale tokens).

---

## 🔐 Security Features

### Authentication & Authorization
- **NeoFlame OAuth Integration**: Enterprise-grade SSO
- **Role-Based Access Control (RBAC)**: Admin vs. User permissions
- **Session Management**: Secure JWT-based authentication
- **Owner Auto-Promotion**: First user automatically becomes admin

### Data Protection
- **Encrypted Connections**: HTTPS/TLS for all communications
- **Secure Cookie Handling**: HttpOnly, SameSite, Secure flags
- **SQL Injection Prevention**: Parameterized queries via Drizzle ORM
- **XSS Protection**: React's built-in sanitization

### Audit Trail
- **Incident Logging**: Complete forensic timeline for all security events
- **User Activity Tracking**: Authentication and action logging
- **Change History**: Asset modification tracking

### Security (Threat Model & Deployment)
- **Lab vs production**: Default posture is suitable for an ICS research/lab environment. For internet exposure, assume untrusted clients and hostile traffic.
- **Recommended patterns**:
  - **Tailscale-only**: Run the Node server bound to `127.0.0.1` (or the Tailscale IP), terminate TLS in Nginx, and restrict Nginx listeners to the Tailscale interface.
  - **Public + restricted admin**: If you must expose a public endpoint, keep mutation/admin routes behind Tailscale (or IP allowlist) and rate-limit any public endpoints.
- **OpenClaw security checks**: Enable/disable via `OPENCLAW_ENABLED` (and/or `system_config`). Run periodic checks from an external runner that queries `/health`, `/metrics`, and OpenClaw analysis endpoints, then stores audit outputs in your SIEM or a separate log sink.

---

## 📊 Usage Guide

### For Security Analysts

1. **Monitor Dashboard**: Check Command Center for system health and active threats
2. **Review Incidents**: Navigate to Incidents page to triage new alerts
3. **Investigate Threats**: Use Timeline tab to trace attack progression
4. **Update Status**: Mark incidents as Investigating/Mitigated/Resolved
5. **Generate Reports**: Export forensic documentation for compliance

### For System Administrators

1. **Manage Assets**: Register new devices in Asset Inventory
2. **Configure Baselines**: Set normal operating parameters for anomaly detection
3. **Test Resilience**: Run attack simulations to validate defenses
4. **Tune Models**: Review AutoML Pipeline for detection accuracy
5. **Analyze Performance**: Check Metrics page for false positive rates

### For Researchers

1. **Simulate Attacks**: Use Attack Simulator to generate controlled threats
2. **Collect Data**: Export traffic logs for external analysis
3. **Compare Algorithms**: Review Model Leaderboard in AutoML Pipeline
4. **Validate Hypotheses**: Test detection methods against known attack vectors

---

## 🧪 Testing

### Run Unit Tests
```bash
pnpm test
```

### Example Test Coverage
- Authentication flow (login/logout)
- Database CRUD operations
- tRPC procedure validation
- Incident status transitions

### Manual Testing Checklist
- [ ] Create new asset and verify database persistence
- [ ] Trigger incident and check alert generation
- [ ] Simulate attack and observe telemetry changes
- [ ] Generate forensic report and verify content
- [ ] Test role-based access (admin vs. user)

---

## 🔧 Configuration

### System Settings

Access via UI: Settings → System Configuration

**Available Options:**
- Alert thresholds (CPU, latency, packet rate)
- Model retraining frequency
- Retention period for traffic logs
- Email notification settings
- SIEM integration endpoints

### Database Maintenance

**Backup:**
```bash
mysqldump -u user -p plc_hmi_db > backup.sql
```

**Restore:**
```bash
mysql -u user -p plc_hmi_db < backup.sql
```

**Schema Updates:**
```bash
pnpm db:push
```

---

## 📈 Performance Optimization

### Frontend
- **Code Splitting**: Lazy-loaded routes for faster initial load
- **Memoization**: React.memo and useMemo for expensive computations
- **Debouncing**: Search inputs to reduce API calls
- **Optimistic Updates**: Instant UI feedback for mutations

### Backend
- **Database Indexing**: Optimized queries on frequently accessed columns
- **Connection Pooling**: Efficient MySQL connection management
- **Caching**: In-memory storage for frequently accessed data
- **Batch Operations**: Bulk inserts for traffic logs

### Real-Time Features
- **WebSocket Compression**: Reduced bandwidth for live updates
- **Throttling**: Rate-limited telemetry updates (100ms intervals)
- **Selective Subscriptions**: Only subscribe to active modules

---

## 🤝 Contributing

### Development Workflow

1. **Create Feature Branch**
   ```bash
   git checkout -b feature/new-detection-method
   ```

2. **Make Changes**
   - Update schema in `drizzle/schema.ts`
   - Add queries in `server/db.ts`
   - Create tRPC procedures in `server/routers.ts`
   - Build UI in `client/src/pages/`

3. **Test Changes**
   ```bash
   pnpm test
   pnpm check  # TypeScript validation
   ```

4. **Format Code**
   ```bash
   pnpm format
   ```

5. **Commit and Push**
   ```bash
   git commit -m "feat: add new detection method"
   git push origin feature/new-detection-method
   ```

### Code Style
- **TypeScript**: Strict mode enabled
- **Formatting**: Prettier with 2-space indentation
- **Naming**: camelCase for variables, PascalCase for components
- **Comments**: JSDoc for public functions

---

## 📚 API Documentation

### tRPC Endpoints

**Dashboard**
- `dashboard.stats` - Get system-wide statistics

**Assets**
- `assets.list` - Retrieve all assets
- `assets.getById` - Get single asset details
- `assets.create` - Register new device
- `assets.update` - Modify asset properties
- `assets.delete` - Remove asset from inventory

**Incidents**
- `incidents.list` - Retrieve all incidents
- `incidents.getById` - Get incident details
- `incidents.create` - Report new security event
- `incidents.update` - Change incident status
- `incidents.addLog` - Append timeline entry
- `incidents.getLogs` - Retrieve forensic timeline

**Traffic**
- `traffic.logs` - Get packet capture history
- `traffic.stats` - Network utilization metrics

**Models**
- `models.list` - AutoML training history
- `models.retrain` - Trigger new training run

### Example Usage

```typescript
// Frontend component
import { trpc } from "@/lib/trpc";

function IncidentList() {
  const { data, isLoading } = trpc.incidents.list.useQuery();
  const createMutation = trpc.incidents.create.useMutation({
    onSuccess: () => {
      // Invalidate cache to refresh list
      trpc.useUtils().incidents.list.invalidate();
    }
  });

  const handleCreate = () => {
    createMutation.mutate({
      title: "Suspicious Modbus Write",
      type: "Unauthorized Access",
      severity: "High",
      description: "Unexpected write to register 40001"
    });
  };

  return (
    <div>
      {data?.map(incident => (
        <div key={incident.id}>{incident.title}</div>
      ))}
      <button onClick={handleCreate}>Report Incident</button>
    </div>
  );
}
```

---

## 🐛 Troubleshooting

### Common Issues

**Database Connection Failed**
```
Error: Cannot connect to DATABASE_URL
```
**Solution**: Verify `DATABASE_URL` environment variable is set correctly. Check network connectivity to database server.

**TypeScript Errors After Schema Change**
```
Error: Property 'newField' does not exist on type 'Asset'
```
**Solution**: Run `pnpm db:push` to regenerate types from schema.

**tRPC Procedure Not Found**
```
Error: No procedure found for path 'assets.newProcedure'
```
**Solution**: Ensure procedure is exported in `server/routers.ts` and types are regenerated.

**Authentication Loop**
```
Redirects to login repeatedly
```
**Solution**: Clear browser cookies and verify `JWT_SECRET` is consistent across restarts.

### Debug Mode

Enable verbose logging:
```bash
DEBUG=* pnpm dev
```

---

## 📄 License

MIT License - See LICENSE file for details

---

## 🙏 Acknowledgments

Built with:
- [React](https://react.dev/)
- [tRPC](https://trpc.io/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/)

Designed for industrial cybersecurity research and education.

---
- Email: scristian.iaco6@gmail.com
