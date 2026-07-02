import React from "react";
import {
  Server,
  Cpu,
  Database,
  Network,
  Shield,
  Workflow,
  Lock,
  Code,
  CheckCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Architecture() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">
            Platform Architecture
          </h1>
          <p className="text-muted-foreground mt-1">
            Technical specifications, AutoML pipelines, and deployment options.
          </p>
        </div>
      </div>

      <Tabs defaultValue="automl">
        <TabsList className="mb-4 flex flex-wrap gap-2 h-auto">
          <TabsTrigger value="automl">AutoML Pipeline Details</TabsTrigger>
          <TabsTrigger value="deployment">
            Deployment & Integrations
          </TabsTrigger>
          <TabsTrigger value="core">Core Architecture</TabsTrigger>
          <TabsTrigger
            value="vulnerabilities"
            className="data-[state=active]:text-rose-400"
          >
            Structural Vulnerabilities (Audit)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="automl" className="space-y-6">
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                Adaptive ICS Engine (AutoML)
              </CardTitle>
              <CardDescription>
                Unpacking the "Black Box" of our Machine Learning models.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-slate-300 text-sm">
                Our "AutoML" claim is not a buzzword. It is a multi-stage
                deterministic pipeline combining supervised and unsupervised
                learning specifically trained on the <strong>HAI 21.03</strong>{" "}
                dataset and live ICS traffic.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-emerald-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Feature Extraction
                    (XGBoost)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Raw PCAP data is decomposed using Zeek/eBPF. We extract 48
                    physical features (setpoints, holding registers, cycle
                    times). <strong>XGBoost</strong> is used strictly for
                    feature importance weighting, discarding irrelevant IT
                    noise.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-blue-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Unsupervised Baseline
                    (Isolation Forest)
                  </h4>
                  <p className="text-xs text-slate-400">
                    A distributed <strong>Isolation Forest</strong> algorithm
                    runs per-PLC. It requires 24 hours of "safe" traffic to
                    build a deterministic baseline. Any operation outside this
                    envelope generates an Anomaly Score (0-100).
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-purple-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Sequential Deep Learning
                    (LSTM)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Industrial processes are time-series based. We use{" "}
                    <strong>Long Short-Term Memory (LSTM)</strong> Autoencoders
                    to predict the next expected sensor value. If the actual
                    value deviates by &gt;3σ, an alert is triggered.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-rose-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> HAZOP/LOPA Correlation
                  </h4>
                  <p className="text-xs text-slate-400">
                    The final step. ML anomalies are cross-referenced with
                    static engineering safety limits (SIF). A 99% anomaly score
                    is ignored if it cannot physically harm the process,
                    eliminating alert fatigue.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="deployment" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="w-5 h-5 text-indigo-400" />
                  Deployment Models
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-4 text-sm text-slate-300">
                  <li className="flex gap-3">
                    <Badge className="bg-indigo-500/10 text-indigo-400 mt-0.5">
                      On-Premise (Air-Gapped)
                    </Badge>
                    <div>
                      100% disconnected deployment using Docker Swarm or K8s.
                      All ML models run locally. No data leaves the facility.
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <Badge variant="outline" className="text-slate-400 mt-0.5">
                      Cloud-Native (Hybrid)
                    </Badge>
                    <div>
                      Deployed in AWS/Azure. Edge agents compress and send
                      telemetry via secure TLS 1.3 tunnels to the cloud
                      dashboard.
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <Badge
                      variant="outline"
                      className="text-emerald-400 mt-0.5"
                    >
                      Hardware Appliance
                    </Badge>
                    <div>
                      1U Rackmount Server with integrated FPGA/ASIC for
                      high-speed DPI decoding on 10/40G fiber links.
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Workflow className="w-5 h-5 text-cyan-400" />
                  Ecosystem Integrations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">
                      SIEM & SOAR
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Splunk, IBM QRadar, Palo Alto XSOAR
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">
                      Firewalls (Zero Trust)
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Fortinet, Palo Alto Networks, Cisco ISE
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">
                      CMMS (Maintenance)
                    </span>
                    <span className="text-xs text-muted-foreground">
                      SAP PM, IBM Maximo, Fiix
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">
                      Identity (IAM)
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Active Directory, Okta, Ping
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="core" className="space-y-6">
          {/* Architecture overview header */}
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Network className="w-5 h-5 text-cyan-400" />
                Microservices Architecture
              </CardTitle>
              <CardDescription>
                NeoFlame is built on a scalable Node.js/React stack utilising tRPC
                for end-to-end type safety, backed by a Drizzle ORM layer
                connecting to MySQL. Traffic ingestion is handled by an isolated
                eBPF C++ collector.
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Layer 0 — Traffic Ingestion */}
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-cyan-500/60 via-indigo-500/40 to-transparent" />
            <div className="space-y-4 pl-14">
              {/* eBPF Collector */}
              <div className="relative">
                <div className="absolute -left-8 top-3 w-4 h-4 rounded-full bg-cyan-500 border-2 border-slate-900 shadow-lg shadow-cyan-500/40" />
                <Card className="bg-slate-900/60 border-cyan-500/20 backdrop-blur-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2 text-cyan-300">
                        <Code className="w-4 h-4" />
                        Layer 1 — Traffic Ingestion (eBPF C++ Collector)
                      </CardTitle>
                      <Badge className="bg-cyan-500/10 text-cyan-400 border-cyan-500/30">
                        Kernel Space
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">
                          eBPF XDP Hook
                        </p>
                        <p className="text-xs text-slate-400">
                          Attaches at the kernel NIC driver level via XDP.
                          Zero-copy packet inspection at line rate — no
                          user-space context switches for hot-path DPI.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">
                          Multi-format Data Ingestion
                        </p>
                        <p className="text-xs text-slate-400">
                          REST API supports bulk upload and offline parsing of
                          PCAP, CSV, JSON, and PDF datasets via Multer and
                          Node.js streams.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">
                          Protocol Dissectors
                        </p>
                        <p className="text-xs text-slate-400">
                          Native dissectors for Modbus TCP, PROFINET, DNP3,
                          OPC-UA, S7 Comm, and MQTT. Extracts function codes,
                          register addresses, coil ranges, and session state.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-indigo-500/30" />
                <span className="text-indigo-400 font-mono">
                  → HTTP batch POST / shared memory IPC
                </span>
                <div className="h-px flex-1 bg-indigo-500/30" />
              </div>

              {/* Backend API */}
              <div className="relative">
                <div className="absolute -left-8 top-3 w-4 h-4 rounded-full bg-indigo-500 border-2 border-slate-900 shadow-lg shadow-indigo-500/40" />
                <Card className="bg-slate-900/60 border-indigo-500/20 backdrop-blur-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2 text-indigo-300">
                        <Server className="w-4 h-4" />
                        Layer 2 — Backend API (Node.js 20 + Express 4 + tRPC 11)
                      </CardTitle>
                      <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30">
                        User Space
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">
                          API & tRPC Router Layer
                        </p>
                        <p className="text-xs text-slate-400">
                          API endpoints split across{" "}
                          <code className="text-indigo-300">
                            server/routes.ts
                          </code>{" "}
                          and{" "}
                          <code className="text-indigo-300">
                            server/hermesRouter.ts
                          </code>{" "}
                          with Zod validation. Handles everything from system
                          status checks to agent chat execution.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">
                          Express Middleware Stack
                        </p>
                        <p className="text-xs text-slate-400">
                          Helmet (CSP, HSTS), express-rate-limit, bcrypt session
                          auth, cors with allowlist. Secondary ADMIN_PIN layer
                          on audit routes.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">
                          Hermes Agentic Copilot
                        </p>
                        <p className="text-xs text-slate-400">
                          <code className="text-indigo-300">
                            server/hermesRouter.ts
                          </code>{" "}
                          drives an Ollama-backed local LLM (qwen2.5-coder:1.5b)
                          utilizing a tool-execution loop to query system
                          health, retrieve network logs, or check PLC status.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-violet-500/30" />
                <span className="text-violet-400 font-mono">
                  → Drizzle ORM parameterised queries (no raw SQL)
                </span>
                <div className="h-px flex-1 bg-violet-500/30" />
              </div>

              {/* Data Layer */}
              <div className="relative">
                <div className="absolute -left-8 top-3 w-4 h-4 rounded-full bg-violet-500 border-2 border-slate-900 shadow-lg shadow-violet-500/40" />
                <Card className="bg-slate-900/60 border-violet-500/20 backdrop-blur-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2 text-violet-300">
                        <Database className="w-4 h-4" />
                        Layer 3 — Data Layer (Drizzle ORM 0.44 + MySQL 8)
                      </CardTitle>
                      <Badge className="bg-violet-500/10 text-violet-400 border-violet-500/30">
                        Persistence
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-violet-400 mb-2">
                          Core Tables
                        </p>
                        <ul className="text-xs text-slate-400 space-y-1">
                          <li>
                            <code className="text-violet-300">
                              traffic_logs
                            </code>{" "}
                            — raw packet telemetry, protocol, function codes,
                            register addresses
                          </li>
                          <li>
                            <code className="text-violet-300">
                              anomaly_events
                            </code>{" "}
                            — scored anomalies with SHAP attribution vectors
                          </li>
                          <li>
                            <code className="text-violet-300">experiments</code>{" "}
                            — AutoML run sessions with hyperparameters &amp;
                            dataset refs
                          </li>
                          <li>
                            <code className="text-violet-300">assets</code> — OT
                            device inventory (IP, firmware, Purdue layer)
                          </li>
                          <li>
                            <code className="text-violet-300">incidents</code> —
                            correlated security events with MITRE ATT&amp;CK
                            tags
                          </li>
                          <li>
                            <code className="text-violet-300">
                              hermes_memory
                            </code>{" "}
                            — short-term and long-term key-value storage for the
                            agent
                          </li>
                          <li>
                            <code className="text-violet-300">hermes_logs</code>{" "}
                            — execution traces, reasoning steps, and tool
                            outputs
                          </li>
                          <li>
                            <code className="text-violet-300">
                              whiteboard_notes
                            </code>{" "}
                            — 48h TTL shift handovers &amp; retained intel
                          </li>
                          <li>
                            <code className="text-violet-300">audit_log</code> —
                            immutable operator action trail
                          </li>
                        </ul>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-violet-400 mb-2">
                          Query Patterns
                        </p>
                        <p className="text-xs text-slate-400 mb-2">
                          All queries use Drizzle's type-safe query builder via{" "}
                          <code className="text-violet-300">server/db.ts</code>.
                          Protocol aggregation uses case-insensitive{" "}
                          <code className="text-violet-300">LIKE</code> matching
                          for ICS protocol name variants (e.g., "Modbus TCP" ↔
                          "modbus").
                        </p>
                        <p className="text-xs text-slate-400">
                          Schema migrations managed via{" "}
                          <code className="text-violet-300">pnpm db:push</code>{" "}
                          (Drizzle Kit). Schema defined in{" "}
                          <code className="text-violet-300">
                            drizzle/schema.ts
                          </code>
                          .
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-amber-500/30" />
                <span className="text-amber-400 font-mono">
                  → WebSocket push (ws 8.x) + tRPC HTTP/2 queries
                </span>
                <div className="h-px flex-1 bg-amber-500/30" />
              </div>

              {/* Real-time layer */}
              <div className="relative">
                <div className="absolute -left-8 top-3 w-4 h-4 rounded-full bg-amber-500 border-2 border-slate-900 shadow-lg shadow-amber-500/40" />
                <Card className="bg-slate-900/60 border-amber-500/20 backdrop-blur-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2 text-amber-300">
                        <Workflow className="w-4 h-4" />
                        Layer 4 — Real-time Push (WebSocket + Server-Sent
                        Events)
                      </CardTitle>
                      <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">
                        Live Streaming
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">
                          Threat Count Push
                        </p>
                        <p className="text-xs text-slate-400">
                          WebSocket server broadcasts live incident count to all
                          connected dashboards every 5 seconds, driving the
                          sidebar badge and command centre KPI widgets.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">
                          Live Traffic Stream
                        </p>
                        <p className="text-xs text-slate-400">
                          The <code className="text-amber-300">/traffic</code>{" "}
                          page subscribes to a dedicated WebSocket channel that
                          emits each parsed packet event in real-time as it
                          exits the ingestion pipeline.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">
                          Hermes Real-time Updates
                        </p>
                        <p className="text-xs text-slate-400">
                          WebSocket streams deliver the agent's real-time
                          reasoning progress, tool logs, and state updates
                          directly to the Hermes chat and memory dashboard.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-emerald-500/30" />
                <span className="text-emerald-400 font-mono">
                  → React 19 + Vite 7 (HMR / production bundle)
                </span>
                <div className="h-px flex-1 bg-emerald-500/30" />
              </div>

              {/* Frontend */}
              <div className="relative">
                <div className="absolute -left-8 top-3 w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-900 shadow-lg shadow-emerald-500/40" />
                <Card className="bg-slate-900/60 border-emerald-500/20 backdrop-blur-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2 text-emerald-300">
                        <Code className="w-4 h-4" />
                        Layer 5 — Frontend (React 19 + TypeScript 5.9 + Vite 7)
                      </CardTitle>
                      <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                        Browser
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">
                          tRPC React Query Client
                        </p>
                        <p className="text-xs text-slate-400">
                          All API calls are typed end-to-end via{" "}
                          <code className="text-emerald-300">
                            @trpc/react-query
                          </code>
                          . No hand-written fetch/axios calls — types are
                          inferred directly from the server router definition.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">
                          UI Component System
                        </p>
                        <p className="text-xs text-slate-400">
                          shadcn/ui (Radix UI primitives) + Tailwind CSS 4.x.
                          Recharts 2.x for all time-series, bar, pie, and
                          scatter visualisations. Wouter 3.x for client-side
                          routing.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">
                          Build Pipeline
                        </p>
                        <p className="text-xs text-slate-400">
                          Vite 7 serves HMR in development. Production build
                          bundles frontend as static assets served by Express.
                          Backend bundled separately via esbuild for minimal
                          cold-start.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>

          {/* Infrastructure summary */}
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-slate-200">
                <Shield className="w-4 h-4 text-rose-400" />
                Infrastructure &amp; Deployment Topology
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  {
                    label: "Reverse Proxy",
                    value: "Caddy (auto HTTPS)",
                    color: "text-sky-400",
                  },
                  {
                    label: "Containerisation",
                    value: "Docker Compose",
                    color: "text-blue-400",
                  },
                  {
                    label: "CI/CD",
                    value: "GitHub Actions → SSH",
                    color: "text-violet-400",
                  },
                  {
                    label: "Hosting",
                    value: "Hostinger VPS (Debian)",
                    color: "text-emerald-400",
                  },
                  {
                    label: "Session Store",
                    value: "Express-Session + bcrypt",
                    color: "text-amber-400",
                  },
                  {
                    label: "Logging",
                    value: "Winston (structured JSON)",
                    color: "text-orange-400",
                  },
                  {
                    label: "Watchdog",
                    value: "PowerShell daemon",
                    color: "text-rose-400",
                  },
                  {
                    label: "AI Narration",
                    value: "Ollama (local LLM)",
                    color: "text-pink-400",
                  },
                ].map(item => (
                  <div
                    key={item.label}
                    className="p-3 rounded-lg bg-black/40 border border-white/5"
                  >
                    <p className="text-xs text-slate-500 mb-1">{item.label}</p>
                    <p className={`text-xs font-semibold ${item.color}`}>
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vulnerabilities" className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-8 h-8 text-rose-500" />
            <div>
              <h2 className="text-2xl font-bold text-rose-500">
                Critical Points of Failure in NeoFlame Architecture
              </h2>
              <p className="text-rose-200/60">
                Analysis of structural limitations and exploit vectors induced
                by the security architecture itself.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">
                  1. S7comm-plus Protocol Cryptographic Blockade
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>
                  Recent firmware versions for Siemens S7-1500 (starting with
                  v2.9 and v3.0+) introduced full communication encryption based
                  on TLS certificates and hardware correlation (Secure
                  Communication architecture).
                </p>
                <p>
                  <strong className="text-rose-300">The Real Problem:</strong>{" "}
                  If the application claims to perform deep packet inspection
                  (DPI) on the adaptive layer to analyse telemetry, it cannot do
                  so natively on an encrypted stream without holding the private
                  keys of the PLC or the engineering station (TIA Portal).
                </p>
                <p>
                  <strong className="text-rose-300">Functional Failure:</strong>{" "}
                  In the absence of these keys, the adaptive layer becomes
                  completely blind, only able to analyse network metadata (IPs,
                  ports, timings), drastically reducing Machine Learning
                  accuracy. Any claim related to detailed external register
                  parsing on new firmware is technically false without an
                  explicit Key Management System.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">
                  2. Auto-Denial of Service (DoS) via Native SHA-256 Calculation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>
                  The Innate Layer relies on code integrity verification by
                  running SHA-256 hashes on program blocks (OBs, FBs).
                </p>
                <p>
                  <strong className="text-rose-300">The Real Problem:</strong>{" "}
                  The processing resources of an S7-1500 PLC are optimised for
                  real-time boolean logic execution, not for intensive
                  cryptographic operations. If the security module runs natively
                  in the PLC and frequently calculates the hash of large code
                  blocks, the scan cycle (OB1 scan time) will be massively
                  prolonged.
                </p>
                <p>
                  <strong className="text-rose-300">Functional Failure:</strong>{" "}
                  Exceeding the maximum allocated cycle time (e.g., 150ms) will
                  automatically throw the PLC into the STOP state for safety
                  reasons. Thus, the security module itself becomes the
                  instrument through which an attacker causes a Denial of
                  Service on the industrial process, with the production halt
                  being self-inflicted by the integrity check algorithm.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">
                  3. Batch ML Latency in Ensemble Soft-Voting
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>
                  The TRK25 Ensemble (Random Forest, XGBoost, Isolation Forest)
                  relies on batch processing and offline training epochs to
                  define decision boundaries.
                </p>
                <p>
                  <strong className="text-rose-300">The Real Problem:</strong>{" "}
                  In the case of a subtle False Data Injection attack (where
                  sensor values are modified incrementally over several hours),
                  the anomaly might slide just under the static threshold of the
                  current model version.
                </p>
                <p>
                  <strong className="text-rose-300">Functional Failure:</strong>{" "}
                  Because the ensemble does not learn strictly online (per
                  packet), the models are completely static between training
                  windows. A low and slow attacker can bypass the static
                  boundaries, resulting in late detection or a complete miss if
                  the attack is highly dynamic.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">
                  4. Poisoning Vulnerability During Transient Regimes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>
                  The system aims to continuously learn data streams to adapt to
                  factory changes.
                </p>
                <p>
                  <strong className="text-rose-300">The Real Problem:</strong>{" "}
                  If an attacker gains network access and injects small
                  anomalies exactly during startup phases or during a
                  maintenance procedure, the system will absorb this data as
                  legitimate operational behaviour.
                </p>
                <p>
                  <strong className="text-rose-300">Functional Failure:</strong>{" "}
                  This poisons the model (Model Poisoning). In the subsequent
                  stable phase, the system will consider the actual attack as
                  the normal state of the factory, completely nullifying the
                  utility of the adaptive layer.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-rose-950/20 border-rose-500/20 mt-6">
            <CardHeader>
              <CardTitle className="text-xl text-rose-500">
                Structural Vulnerabilities Matrix (Remediation Required)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-rose-950/50 text-rose-300">
                    <tr>
                      <th className="p-3 border border-rose-500/20">
                        Component
                      </th>
                      <th className="p-3 border border-rose-500/20">
                        Defective Mechanism
                      </th>
                      <th className="p-3 border border-rose-500/20">
                        Exploit Vector
                      </th>
                      <th className="p-3 border border-rose-500/20">
                        Operational Impact
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300">
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">
                        Innate Layer
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        SHA-256 calculation on large blocks in the PLC cycle.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Triggering tight loop verification.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        PLC Crash (STOP mode). Self-destruction of availability.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">
                        Adaptive Layer
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Dependency on cleartext (Decryption).
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        TLS v1.3 activation in TIA Portal v17+.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Complete ML blindness. Monitoring becomes a simple IP
                        IDS.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">
                        ML Engine
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Batch training boundaries.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Low and Slow dynamic attack.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Late detection. Alert may appear after physical
                        equipment destruction.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">
                        Data Buffer
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Circular buffer in PLC RAM.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Sending a malformed packet burst.
                      </td>
                      <td className="p-3 border border-rose-500/20">
                        Memory Exhaustion. Overwriting working memory of
                        execution logic.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
