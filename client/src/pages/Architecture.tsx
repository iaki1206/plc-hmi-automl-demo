import React from "react";
import { Server, Cpu, Database, Network, Shield, Workflow, Lock, Code, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Architecture() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">Platform Architecture</h1>
          <p className="text-muted-foreground mt-1">Technical specifications, AutoML pipelines, and deployment options.</p>
        </div>
      </div>

      <Tabs defaultValue="automl">
        <TabsList className="mb-4 flex flex-wrap gap-2 h-auto">
          <TabsTrigger value="automl">AutoML Pipeline Details</TabsTrigger>
          <TabsTrigger value="deployment">Deployment & Integrations</TabsTrigger>
          <TabsTrigger value="core">Core Architecture</TabsTrigger>
          <TabsTrigger value="vulnerabilities" className="data-[state=active]:text-rose-400">Vulnerabilități Structurale (Audit)</TabsTrigger>
        </TabsList>

        <TabsContent value="automl" className="space-y-6">
          <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                Adaptive ICS Engine (AutoML)
              </CardTitle>
              <CardDescription>Unpacking the "Black Box" of our Machine Learning models.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-slate-300 text-sm">
                Our "AutoML" claim is not a buzzword. It is a multi-stage deterministic pipeline combining supervised and unsupervised learning specifically trained on the <strong>HAI 21.03</strong> dataset and live ICS traffic.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-emerald-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Feature Extraction (XGBoost)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Raw PCAP data is decomposed using Zeek/eBPF. We extract 48 physical features (setpoints, holding registers, cycle times). <strong>XGBoost</strong> is used strictly for feature importance weighting, discarding irrelevant IT noise.
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-blue-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Unsupervised Baseline (Isolation Forest)
                  </h4>
                  <p className="text-xs text-slate-400">
                    A distributed <strong>Isolation Forest</strong> algorithm runs per-PLC. It requires 24 hours of "safe" traffic to build a deterministic baseline. Any operation outside this envelope generates an Anomaly Score (0-100).
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-purple-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Sequential Deep Learning (LSTM)
                  </h4>
                  <p className="text-xs text-slate-400">
                    Industrial processes are time-series based. We use <strong>Long Short-Term Memory (LSTM)</strong> Autoencoders to predict the next expected sensor value. If the actual value deviates by &gt;3σ, an alert is triggered.
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-black/40 border border-white/5">
                  <h4 className="text-rose-400 font-bold mb-2 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> HAZOP/LOPA Correlation
                  </h4>
                  <p className="text-xs text-slate-400">
                    The final step. ML anomalies are cross-referenced with static engineering safety limits (SIF). A 99% anomaly score is ignored if it cannot physically harm the process, eliminating alert fatigue.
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
                    <Badge className="bg-indigo-500/10 text-indigo-400 mt-0.5">On-Premise (Air-Gapped)</Badge>
                    <div>100% disconnected deployment using Docker Swarm or K8s. All ML models run locally. No data leaves the facility.</div>
                  </li>
                  <li className="flex gap-3">
                    <Badge variant="outline" className="text-slate-400 mt-0.5">Cloud-Native (Hybrid)</Badge>
                    <div>Deployed in AWS/Azure. Edge agents compress and send telemetry via secure TLS 1.3 tunnels to the cloud dashboard.</div>
                  </li>
                  <li className="flex gap-3">
                    <Badge variant="outline" className="text-emerald-400 mt-0.5">Hardware Appliance</Badge>
                    <div>1U Rackmount Server with integrated FPGA/ASIC for high-speed DPI decoding on 10/40G fiber links.</div>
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
                    <span className="text-sm font-medium text-slate-300">SIEM & SOAR</span>
                    <span className="text-xs text-muted-foreground">Splunk, IBM QRadar, Palo Alto XSOAR</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">Firewalls (Zero Trust)</span>
                    <span className="text-xs text-muted-foreground">Fortinet, Palo Alto Networks, Cisco ISE</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">CMMS (Maintenance)</span>
                    <span className="text-xs text-muted-foreground">SAP PM, IBM Maximo, Fiix</span>
                  </div>
                  <div className="flex justify-between border-b border-white/5 pb-2">
                    <span className="text-sm font-medium text-slate-300">Identity (IAM)</span>
                    <span className="text-xs text-muted-foreground">Active Directory, Okta, Ping</span>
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
                NeoFlame is built on a scalable Node.js/React stack utilising tRPC for end-to-end type safety, backed by a Drizzle ORM layer connecting to MySQL. Traffic ingestion is handled by an isolated eBPF C++ collector.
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
                      <Badge className="bg-cyan-500/10 text-cyan-400 border-cyan-500/30">Kernel Space</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">eBPF XDP Hook</p>
                        <p className="text-xs text-slate-400">Attaches at the kernel NIC driver level via XDP. Zero-copy packet inspection at line rate — no user-space context switches for hot-path DPI.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">Protocol Dissectors</p>
                        <p className="text-xs text-slate-400">Native dissectors for Modbus TCP, PROFINET, DNP3, OPC-UA, S7 Comm, and MQTT. Extracts function codes, register addresses, coil ranges, and session state.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-cyan-400 mb-1">Ring Buffer → Node.js</p>
                        <p className="text-xs text-slate-400">Parsed frames are written to a lock-free ring buffer shared via <code className="text-cyan-300">perf_event_array</code>. The Node.js ingestion worker polls and batches at 500 ms intervals.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-indigo-500/30" />
                <span className="text-indigo-400 font-mono">→ HTTP batch POST / shared memory IPC</span>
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
                      <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30">User Space</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">tRPC Router Layer</p>
                        <p className="text-xs text-slate-400">All API procedures are defined in <code className="text-indigo-300">server/routers.ts</code> with full Zod input validation. Mutations include <code className="text-indigo-300">syncToModules</code>, <code className="text-indigo-300">saveExperiment</code>, and <code className="text-indigo-300">ingestBatch</code>.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">Express Middleware Stack</p>
                        <p className="text-xs text-slate-400">Helmet (CSP, HSTS), express-rate-limit, bcrypt session auth, cors with allowlist. Secondary ADMIN_PIN layer on audit routes.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-indigo-400 mb-1">Ingestion Worker</p>
                        <p className="text-xs text-slate-400"><code className="text-indigo-300">server/ingestion.ts</code> normalises raw packet fields, maps Modbus function codes &amp; register addresses, and writes to <code className="text-indigo-300">traffic_logs</code> in 500 ms micro-batches.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-violet-500/30" />
                <span className="text-violet-400 font-mono">→ Drizzle ORM parameterised queries (no raw SQL)</span>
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
                      <Badge className="bg-violet-500/10 text-violet-400 border-violet-500/30">Persistence</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-violet-400 mb-2">Core Tables</p>
                        <ul className="text-xs text-slate-400 space-y-1">
                          <li><code className="text-violet-300">traffic_logs</code> — raw packet telemetry, protocol, function codes, register addresses</li>
                          <li><code className="text-violet-300">anomaly_events</code> — scored anomalies with SHAP attribution vectors</li>
                          <li><code className="text-violet-300">experiments</code> — AutoML run sessions with hyperparameters &amp; dataset refs</li>
                          <li><code className="text-violet-300">assets</code> — OT device inventory (IP, firmware, Purdue layer)</li>
                          <li><code className="text-violet-300">incidents</code> — correlated security events with MITRE ATT&amp;CK tags</li>
                          <li><code className="text-violet-300">audit_log</code> — immutable operator action trail</li>
                        </ul>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-violet-400 mb-2">Query Patterns</p>
                        <p className="text-xs text-slate-400 mb-2">All queries use Drizzle's type-safe query builder via <code className="text-violet-300">server/db.ts</code>. Protocol aggregation uses case-insensitive <code className="text-violet-300">LIKE</code> matching for ICS protocol name variants (e.g., "Modbus TCP" ↔ "modbus").</p>
                        <p className="text-xs text-slate-400">Schema migrations managed via <code className="text-violet-300">pnpm db:push</code> (Drizzle Kit). Schema defined in <code className="text-violet-300">drizzle/schema.ts</code>.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-amber-500/30" />
                <span className="text-amber-400 font-mono">→ WebSocket push (ws 8.x) + tRPC HTTP/2 queries</span>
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
                        Layer 4 — Real-time Push (WebSocket + Server-Sent Events)
                      </CardTitle>
                      <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">Live Streaming</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">Threat Count Push</p>
                        <p className="text-xs text-slate-400">WebSocket server broadcasts live incident count to all connected dashboards every 5 seconds, driving the sidebar badge and command centre KPI widgets.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">Live Traffic Stream</p>
                        <p className="text-xs text-slate-400">The <code className="text-amber-300">/traffic</code> page subscribes to a dedicated WebSocket channel that emits each parsed packet event in real-time as it exits the ingestion pipeline.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-amber-400 mb-1">NeoAgent Telegram</p>
                        <p className="text-xs text-slate-400">The NeoAgent Ollama-backed bot forwards high-severity alerts to a Telegram administration channel with natural-language narration of each event for insider-threat deterrence.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Arrow connector */}
              <div className="flex items-center gap-2 pl-0 text-slate-600 text-xs">
                <div className="h-px flex-1 bg-emerald-500/30" />
                <span className="text-emerald-400 font-mono">→ React 19 + Vite 7 (HMR / production bundle)</span>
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
                      <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">Browser</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">tRPC React Query Client</p>
                        <p className="text-xs text-slate-400">All API calls are typed end-to-end via <code className="text-emerald-300">@trpc/react-query</code>. No hand-written fetch/axios calls — types are inferred directly from the server router definition.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">UI Component System</p>
                        <p className="text-xs text-slate-400">shadcn/ui (Radix UI primitives) + Tailwind CSS 4.x. Recharts 2.x for all time-series, bar, pie, and scatter visualisations. Wouter 3.x for client-side routing.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-black/40 border border-white/5">
                        <p className="text-xs font-semibold text-emerald-400 mb-1">Build Pipeline</p>
                        <p className="text-xs text-slate-400">Vite 7 serves HMR in development. Production build bundles frontend as static assets served by Express. Backend bundled separately via esbuild for minimal cold-start.</p>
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
                  { label: "Reverse Proxy", value: "Caddy (auto HTTPS)", color: "text-sky-400" },
                  { label: "Containerisation", value: "Docker Compose", color: "text-blue-400" },
                  { label: "CI/CD", value: "GitHub Actions → SSH", color: "text-violet-400" },
                  { label: "Hosting", value: "Hostinger VPS (Debian)", color: "text-emerald-400" },
                  { label: "Session Store", value: "Express-Session + bcrypt", color: "text-amber-400" },
                  { label: "Logging", value: "Winston (structured JSON)", color: "text-orange-400" },
                  { label: "Watchdog", value: "PowerShell daemon", color: "text-rose-400" },
                  { label: "AI Narration", value: "Ollama (local LLM)", color: "text-pink-400" },
                ].map((item) => (
                  <div key={item.label} className="p-3 rounded-lg bg-black/40 border border-white/5">
                    <p className="text-xs text-slate-500 mb-1">{item.label}</p>
                    <p className={`text-xs font-semibold ${item.color}`}>{item.value}</p>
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
              <h2 className="text-2xl font-bold text-rose-500">Puncte Critice de Eșec în Arhitectura NeoFlame</h2>
              <p className="text-rose-200/60">Analiza limitărilor structurale și a vectorilor de exploatare induși de însăși arhitectura de securitate.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">1. Blocada Criptografică a Protocolului S7comm-plus</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>Versiunile recente de firmware pentru Siemens S7-1500 (începând cu v2.9 și v3.0+) au introdus criptarea completă a comunicației bazată pe certificate TLS și corelație hardware (arhitectura Secure Communication).</p>
                <p><strong className="text-rose-300">Problema reală:</strong> Dacă aplicația pretinde că realizează deep packet inspection (DPI) pe stratul adaptiv pentru a analiza telemetria, ea nu poate face acest lucru în mod nativ pe un flux criptat fără să dețină cheile private ale PLC-ului sau ale stației de inginerie (TIA Portal).</p>
                <p><strong className="text-rose-300">Eșecul funcțional:</strong> În absența acestor chei, stratul adaptiv devine complet orb, putând analiza doar metadate de rețea (IP-uri, porturi, timpi), ceea ce reduce drastic acuratețea algoritmului Machine Learning. Orice afirmație legată de parsarea detaliată a registrelor în mod extern pe firmware nou este falsă din punct de vedere tehnic fără un mecanism explicit de management al cheilor (Key Management System).</p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">2. Auto-Denial of Service (DoS) prin Calculul SHA-256 Nativ</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>Stratul innat (Innate Layer) se bazează pe verificarea integrității codului prin rularea de hash-uri SHA-256 pe blocurile de program (OB-uri, FB-uri).</p>
                <p><strong className="text-rose-300">Problema reală:</strong> Resursele de calcul ale procesorului unui PLC S7-1500 sunt optimizate pentru execuția logicii booleene în timp real, nu pentru operațiuni criptografice intensive. Dacă modulul de securitate rulează nativ în PLC și calculează frecvent hash-ul unor blocuri mari de cod, ciclul de scanare (OB1 scan time) va fi prelungit masiv.</p>
                <p><strong className="text-rose-300">Eșecul funcțional:</strong> Depășirea timpului maxim de ciclu alocat (de exemplu, 150ms) va arunca automat PLC-ul în starea STOP din motive de siguranță. Astfel, modulul de securitate în sine devine instrumentul prin care un atacator provoacă un Denial of Service asupra procesului industrial, oprirea producției fiind auto-provocată de algoritmul de control al integrității.</p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">3. Latența Matematică a Arborilor Hoeffding în Atacuri "Stealth"</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>Algoritmul Hoeffding Tree (folosit în stratul adaptiv) utilizează bound-ul matematic Hoeffding pentru a decide când să divizeze un nod pe baza volumului de date acumulat (n).</p>
                <p><strong className="text-rose-300">Problema reală:</strong> În cazul unui atac subtil, de tip False Data Injection (unde valorile senzorilor sunt modificate cu doar 0.5% pe parcursul mai multor ore), distribuția statistică se modifică extrem de lent.</p>
                <p><strong className="text-rose-300">Eșecul funcțional:</strong> Pentru ca ecuația să permită o divizare de nod care să clasifice anomalia, este nevoie de un număr masiv de pachete. În acest interval de timp (fereastra de vulnerabilitate), procesul fizic poate fi deja compromis ireversibil (de exemplu, griparea unui rulment sau suprapresiune într-o conductă), deși algoritmul încă colectează date pentru a atinge certitudinea statistică. Arborii Hoeffding sunt lenți la detectarea anomaliilor cu dinamică mică.</p>
              </CardContent>
            </Card>

            <Card className="bg-rose-950/20 border-rose-500/20">
              <CardHeader>
                <CardTitle className="text-lg text-rose-400">4. Vulnerabilitatea la Poisoning în Timpul Regimurilor Tranzitorii</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <p>Sistemul își propune să învețe continuu fluxurile de date pentru a se adapta la schimbările din fabrică.</p>
                <p><strong className="text-rose-300">Problema reală:</strong> Dacă un atacator obține acces în rețea și injectează anomalii mici tocmai în timpul fazelor de pornire (Startup) sau în timpul unei proceduri de mentenanță, sistemul va absorbi aceste date ca fiind comportamente operaționale legitime.</p>
                <p><strong className="text-rose-300">Eșecul funcțional:</strong> Acest lucru otrăvește modelul (Model Poisoning). În faza stabilă ulterioară, sistemul va considera atacul real ca fiind starea normală a fabricii, anulând complet utilitatea stratului adaptiv.</p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-rose-950/20 border-rose-500/20 mt-6">
            <CardHeader>
              <CardTitle className="text-xl text-rose-500">Matricea de Vulnerabilități Structurale (Ce trebuie remediat)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-rose-950/50 text-rose-300">
                    <tr>
                      <th className="p-3 border border-rose-500/20">Componentă</th>
                      <th className="p-3 border border-rose-500/20">Mecanism Defectuos</th>
                      <th className="p-3 border border-rose-500/20">Vector de Exploatare</th>
                      <th className="p-3 border border-rose-500/20">Impact Operațional</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300">
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">Innate Layer</td>
                      <td className="p-3 border border-rose-500/20">Calcul SHA-256 pe blocuri mari în ciclul PLC.</td>
                      <td className="p-3 border border-rose-500/20">Declanșarea verificării în buclă strânsă.</td>
                      <td className="p-3 border border-rose-500/20">Crah PLC (Trecere în STOP). Autodistrugerea disponibilității.</td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">Adaptive Layer</td>
                      <td className="p-3 border border-rose-500/20">Dependență de text clar (Decryption).</td>
                      <td className="p-3 border border-rose-500/20">Activarea TLS v1.3 în TIA Portal v17+.</td>
                      <td className="p-3 border border-rose-500/20">Orbire totală a ML. Monitorizarea devine un simplu IDS de IP-uri.</td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">ML Engine</td>
                      <td className="p-3 border border-rose-500/20">Latența bound-ului Hoeffding.</td>
                      <td className="p-3 border border-rose-500/20">Atac cu pantă mică (Low and Slow).</td>
                      <td className="p-3 border border-rose-500/20">Detecție tardivă. Alerta apare după distrugerea fizică a echipamentului.</td>
                    </tr>
                    <tr>
                      <td className="p-3 border border-rose-500/20 font-semibold text-rose-200">Data Buffer</td>
                      <td className="p-3 border border-rose-500/20">Buffer circular în memoria RAM a PLC.</td>
                      <td className="p-3 border border-rose-500/20">Trimiterea unui burst de pachete malformate.</td>
                      <td className="p-3 border border-rose-500/20">Memory Exhaustion. Suprascrierea memoriei de lucru a logicii de execuție.</td>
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
