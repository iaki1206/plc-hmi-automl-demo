import React from "react";
import {
  Book,
  Code,
  Terminal,
  Shield,
  Zap,
  Search,
  ChevronRight,
  FileText,
  Settings,
  Download,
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

export default function Documentation() {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-12">
      <header className="space-y-4">
        <div className="flex items-center gap-2 text-rose-500 font-bold tracking-widest text-xs uppercase">
          <Book className="w-4 h-4" /> Technical Documentation
        </div>
        <h1 className="text-4xl font-display font-bold tracking-tight text-white">
          Hermes Platform Documentation
        </h1>
        <p className="text-xl text-slate-400 max-w-3xl">
          Complete guide to deploying, configuring, and operating the Hermes
          cyber-physical protection engine.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Sidebar Nav */}
        <aside className="hidden md:block space-y-6">
          <div>
            <h4 className="text-white font-bold text-sm mb-4">
              Getting Started
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="text-rose-400 font-medium">Platform Overview</li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Quick Start Guide
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Installation
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-4">
              Core Components
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="hover:text-white cursor-pointer transition-colors">
                Astraea DPI Engine
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Ensemble ML Models
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Deterministic Safety Layer
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-4">API Reference</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li className="hover:text-white cursor-pointer transition-colors">
                REST API V1
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Webhook Integration
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">
                Auth & Security
              </li>
            </ul>
          </div>
        </aside>

        {/* Content */}
        <main className="md:col-span-3 space-y-16">
          {/* Section: Architecture */}
          <section className="space-y-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Zap className="w-6 h-6 text-rose-500" /> System Architecture
            </h2>
            <div className="prose prose-invert prose-slate max-w-none text-slate-400 text-sm leading-relaxed">
              <p>
                Hermes is designed as a multi-layer defence-in-depth platform
                for Industrial Control Systems (ICS). Unlike standard IT
                security tools, it prioritises physical process safety over
                traditional network metrics.
              </p>
              <div className="bg-slate-900/50 border border-white/5 p-6 rounded-xl mt-4">
                <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-rose-400" /> Data Flow
                  Pipeline
                </h3>
                <ol className="space-y-4 list-decimal pl-5">
                  <li>
                    <strong>Ingestion Layer:</strong> High-speed packet capture
                    via eBPF/XDP bypasses the standard Linux stack for
                    sub-microsecond latency.
                  </li>
                  <li>
                    <strong>Astraea DPI:</strong> Deep Packet Inspection parses
                    Modbus, S7Comm, and DNP3 protocols to extract process-level
                    variables (holding registers, coil states).
                  </li>
                  <li>
                    <strong>Ensemble Inference:</strong> Extracted features are
                    passed to the XGBoost and Random Forest models to detect
                    statistical anomalies.
                  </li>
                  <li>
                    <strong>Safety Validation:</strong> Detected anomalies are
                    cross-referenced against a deterministic HAZOP-derived
                    ruleset to prevent false positives in safe operational
                    states.
                  </li>
                </ol>
              </div>
            </div>
          </section>

          {/* Section: Deployment */}
          <section className="space-y-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Settings className="w-6 h-6 text-indigo-500" /> Deployment
              Options
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="bg-slate-900/40 border-white/5 p-4">
                <CardTitle className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400" /> Passive
                  Monitoring
                </CardTitle>
                <CardDescription className="text-xs">
                  Connect Hermes to a SPAN/Mirror port on your industrial
                  switch. Zero disruption to the production network.
                </CardDescription>
              </Card>
              <Card className="bg-slate-900/40 border-white/5 p-4">
                <CardTitle className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" /> Active Inline
                </CardTitle>
                <CardDescription className="text-xs">
                  Deploy as a transparent bridge or proxy to actively block
                  malicious commands in real-time.
                </CardDescription>
              </Card>
            </div>
          </section>

          {/* Section: API */}
          <section className="space-y-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Code className="w-6 h-6 text-cyan-500" /> API V1 Reference
            </h2>
            <div className="bg-slate-950 border border-white/10 rounded-lg p-6 font-mono text-xs">
              <div className="flex items-center gap-2 mb-4 pb-2 border-b border-white/5">
                <Badge className="bg-emerald-500/20 text-emerald-400">
                  GET
                </Badge>
                <span className="text-slate-300">/api/v1/assets/topology</span>
              </div>
              <p className="text-slate-500 mb-4">
                // Returns the discovered OT asset graph with risk scoring
              </p>
              <pre className="text-indigo-400">
                {`{
  "assets": [
    {
      "id": "plc-01",
      "ip": "192.168.1.10",
      "protocol": "ModbusTCP",
      "risk_score": 0.02,
      "status": "SAFE"
    }
  ]
}`}
              </pre>
            </div>
          </section>

          {/* Download Guide */}
          <section className="bg-rose-500/10 border border-rose-500/20 p-8 rounded-2xl text-center">
            <FileText className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">
              Need a PDF Version?
            </h3>
            <p className="text-slate-400 mb-6 text-sm">
              Download our comprehensive "ICS Security Implementation Guide" for
              offline reference.
            </p>
            <div className="flex justify-center">
              <Button
                disabled
                className="bg-rose-600/50 text-white font-bold px-8 cursor-not-allowed"
              >
                <Download className="w-4 h-4 mr-2" /> Download PDF
              </Button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
