import React from "react";
import {
  ShieldCheck,
  Server,
  Lock,
  Activity,
  GitBranch,
  CheckCircle,
  ArrowRight,
  Zap,
  Target,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function Product() {
  return (
    <div className="p-6 space-y-12 max-w-5xl mx-auto">
      <header className="text-center space-y-4 mb-8">
        <h1 className="text-4xl font-display font-bold tracking-tight text-white flex justify-center items-center gap-3">
          <Zap className="w-8 h-8 text-rose-500" />
          NeoFlame Research Preview
        </h1>
        <p className="text-xl text-muted-foreground">
          NeoFlame is a research prototype exploring process-aware detection for industrial control systems. Features shown here have different maturity levels and are not a commercial production offering.
        </p>
      </header>

      {/* Available Now */}
      <section id="features" className="pt-4">
        <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-lg mb-6 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-400" />
          <p className="m-0 text-emerald-400 font-bold text-sm">
            Research prototype — interactive pages may use synthetic or replayed data; a green check does not mean production-ready or independently validated.
          </p>
        </div>

        <h2 className="text-2xl font-bold text-white mb-6 border-b border-rose-500/30 pb-2">
          Prototype capabilities
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Modbus TCP DPI
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Deep packet inspection for Modbus TCP with full dissection of
                holding registers and coils.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Anomaly Detection
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Statistical anomaly detection with configurable thresholds and
                Isolation Forest baselining.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> MITRE ATT&CK Mapping
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Direct correlation to ICS techniques like T0821 (Modify
                Parameter) and T0814 (Denial of Control).
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Web Dashboard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Real-time visualisation, asset topology mapping, and automated
                incident response workflows.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Hermes Agentic Copilot
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Agentic OT defence with tool execution, reasoning trace viewer,
                memory key-value browser, and custom skill registry.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Process Safety & HAZOP
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Real-time physics-informed process limits validation,
                cross-correlated with SIF/LOPA matrix to eliminate false alerts.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Zero-Trust Segmentation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                IEC 62443 zone partitioning and conduit status control with
                automated dynamic isolation of compromised assets.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Deep OT Discovery & DPI
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Kernel-space eBPF collector and NeoFlame DPI engine supporting
                Modbus TCP, DNP3, OPC-UA, and Siemens S7.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Process Digital Twin
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                SWaT process simulation sandbox for offline verification of
                attacks, hardening actions, and control logic checks.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Multi-format Data Ingestion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Bulk upload and parse PCAP, CSV, JSON, and PDF files directly
                into the research pipeline.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Interactive OT Topology
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Real-time asset mapping with detailed node inspection (IP, MAC,
                Firmware) and threat simulation capabilities.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-rose-400 flex items-center gap-2 text-base">
                <CheckCircle className="w-4 h-4" /> Operational Whiteboard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-400 text-sm">
                Shift handover notes and alert preservation with auto-expiring
                48h TTL logic.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Roadmap */}
      <section id="roadmap">
        <h2 className="text-2xl font-bold text-white mb-6 border-b border-rose-500/30 pb-2">
          🗓️ Research roadmap (indicative)
        </h2>

        <div className="relative pl-8 space-y-8">
          {/* Vertical Line */}
          <div className="absolute left-[10px] top-2 bottom-2 w-0.5 bg-rose-500/50" />

          <div className="relative">
            <div className="absolute -left-[30px] top-1.5 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-slate-950" />
            <h4 className="text-rose-400 font-bold mb-1">
              Q1 2026 — Foundation
            </h4>
            <p className="text-slate-300 text-sm">
              ✅ Modbus TCP support | ✅ Basic dashboard | ✅ Research paper |
              ✅ Hermes reasoning loop prototype
            </p>
          </div>

          <div className="relative">
            <div className="absolute -left-[30px] top-1.5 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-slate-950" />
            <h4 className="text-rose-400 font-bold mb-1">
              Q2 2026 — Expansion
            </h4>
            <p className="text-slate-300 text-sm">
              ✅ AutoML training pipeline | ✅ Data Ingestion Engine | ✅ DNP3
              protocol support | ✅ OPC-UA parser (protocol-specific software that decodes OPC-UA messages into usable fields) | ✅ Process Safety HAZOP
              engine | ✅ Zero-Trust conduit controls
            </p>
          </div>

          <div className="relative">
            <div className="absolute -left-[30px] top-1.5 w-3 h-3 rounded-full bg-slate-800 border-2 border-rose-500 ring-4 ring-slate-950" />
            <h4 className="text-white font-bold mb-1">Q3 2026 — Integration</h4>
            <p className="text-slate-400 text-sm">
              ⏳ Hermes multi-agent collaboration | ⏳ NIS2 / IEC 62443
              compliance auto-report generator | ⏳ SIEM integrations (Splunk,
              QRadar)
            </p>
          </div>

          <div className="relative">
            <div className="absolute -left-[30px] top-1.5 w-3 h-3 rounded-full bg-slate-800 border-2 border-rose-500 ring-4 ring-slate-950" />
            <h4 className="text-white font-bold mb-1">Q4 2026 — Enterprise</h4>
            <p className="text-slate-400 text-sm">
              ⏳ Multi-tenancy | ⏳ RBAC | ⏳ SLA & Support | ⏳ First
              enterprise customers
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section>
        <h2 className="text-2xl font-bold text-white mb-6 border-b border-rose-500/30 pb-2">
          💰 Pricing & Tiers
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-slate-900/60 border-white/10 text-center flex flex-col">
            <CardHeader>
              <CardTitle className="text-white">Research</CardTitle>
              <div className="text-4xl font-bold text-rose-500 mt-4 mb-2">
                Free
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <ul className="text-slate-400 text-sm space-y-3 mb-8 text-left flex-1">
                <li>✅ Full source code access</li>
                <li>✅ All evaluation datasets</li>
                <li>✅ Open-source community support</li>
                <li>✅ Strictly for academic use</li>
              </ul>
              <Button
                variant="outline"
                className="w-full border-rose-500 text-rose-400 hover:bg-rose-500 hover:text-white"
              >
                Get Started on GitHub
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/60 border-2 border-rose-500 text-center flex flex-col relative shadow-[0_0_30px_rgba(244,63,94,0.15)]">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-rose-500 text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
              Most Popular
            </div>
            <CardHeader>
              <CardTitle className="text-rose-400">Pilot Program</CardTitle>
              <div className="text-4xl font-bold text-rose-500 mt-4 mb-2">
                Contact
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <ul className="text-slate-300 text-sm space-y-3 mb-8 text-left flex-1">
                <li>✅ Early access to protocol parsers: software that turns protocol messages into readable fields, such as OPC-UA tags</li>
                <li>✅ Direct deployment support</li>
                <li>✅ Co-development of playbooks</li>
                <li>✅ Requires 3-month commitment</li>
              </ul>
              <Button className="w-full bg-rose-600 hover:bg-rose-700 text-white">
                Apply for Pilot
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/30 border-white/5 text-center flex flex-col opacity-60">
            <CardHeader>
              <CardTitle className="text-white">Enterprise</CardTitle>
              <div className="text-4xl font-bold text-slate-500 mt-4 mb-2">
                2027
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              <ul className="text-slate-500 text-sm space-y-3 mb-8 text-left flex-1">
                <li>⏳ Full commercial feature set</li>
                <li>⏳ 24/7 SLA & Support</li>
                <li>⏳ Custom CMMS integrations</li>
                <li>⏳ Official training & onboarding</li>
              </ul>
              <Button variant="secondary" disabled className="w-full">
                Coming in 2027
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Pilot Program Application */}
      <section id="pilot">
        <h2 className="text-2xl font-bold text-white mb-6 border-b border-rose-500/30 pb-2">
          🏭 Enterprise Pilot Program
        </h2>

        <Card className="bg-slate-900/60 border-white/10">
          <CardContent className="p-6 md:p-8">
            <p className="text-slate-300 mb-6">
              I am actively looking for{" "}
              <span className="text-emerald-400">industrial research partners</span> to evaluate the NeoFlame prototype in non-critical environments, subject to an agreed pilot scope, to gather
              real-world telemetry and harden the platform.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div>
                <h4 className="text-rose-400 font-bold mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4" /> Requirements
                </h4>
                <ul className="text-slate-400 text-sm space-y-2 list-disc pl-5">
                  <li>Small-to-medium OT environment (5-20 PLCs)</li>
                  <li>Available SPAN port or network TAP</li>
                  <li>Willingness to provide anonymized feedback</li>
                  <li>Minimum 3-month operational commitment</li>
                </ul>
              </div>
              <div>
                <h4 className="text-rose-400 font-bold mb-3 flex items-center gap-2">
                  <Zap className="w-4 h-4" /> Pilot Benefits
                </h4>
                <ul className="text-slate-400 text-sm space-y-2 list-disc pl-5">
                  <li>Free hardware appliance & deployment</li>
                  <li>Direct input and priority on product roadmap</li>
                  <li>Tailored integration with your existing SIEM</li>
                  <li>Co-authorship on follow-up academic research</li>
                </ul>
              </div>
            </div>

            <a
              href="mailto:cristian.iacob@neoflame.tech?subject=Pilot%20Program%20Application"
              className="bg-rose-600 hover:bg-rose-700 text-white w-full md:w-auto px-6 py-2 rounded-md font-medium text-sm inline-flex justify-center items-center"
            >
              Submit Pilot Application Request
            </a>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
