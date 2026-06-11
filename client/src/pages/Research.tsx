import React from "react";
import {
  BookOpen,
  FileText,
  Download,
  Github,
  Database,
  BarChart,
  GitMerge,
  FileArchive,
  FlaskConical,
  ExternalLink,
  Code,
  Link as LinkIcon,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Brain,
  ArrowRight,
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
import { Link } from "wouter";

export default function Research() {
  return (
    <div className="p-6 space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div id="paper" className="text-center space-y-4 mb-8">
        <Badge
          variant="outline"
          className="text-emerald-400 border-emerald-500/30"
        >
          Academic Research
        </Badge>
        <h1 className="text-4xl font-display font-bold tracking-tight text-white uppercase">
          Anomaly Detection in PLC-HMI Environments Using Automated Machine
          Learning: Design, Implementation, and Critical Evaluation of the
          Hermes Framework
        </h1>
        <p className="text-xl text-muted-foreground">
          Bridging the gap between Machine Learning anomaly detection and
          deterministic safety engineering in ICS environments.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
          <a
            href="/HermesFlame_Cristian-Iacob.pdf"
            target="_blank"
            rel="noreferrer"
          >
            <Button className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-8 shadow-lg shadow-emerald-900/20">
              <Download className="w-4 h-4 mr-2" /> Download PDF
            </Button>
          </a>
          <a
            href="https://github.com/iaki1206/plc-hmi-automl-demo.git"
            target="_blank"
            rel="noreferrer"
          >
            <Button
              variant="outline"
              className="border-slate-700 hover:bg-slate-800 gap-2"
            >
              <Github className="w-4 h-4" /> View GitHub Repository
            </Button>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Abstract */}
        <Card className="bg-slate-900/60 border-white/10 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-400" /> Abstract
            </CardTitle>
          </CardHeader>
          <CardContent className="text-slate-300 leading-relaxed text-sm space-y-4 text-justify">
            <p>
              Industrial control systems (ICS) — especially programmable logic
              controller (PLC) and human-machine interface (HMI) components that
              together constitute the functional heart of most ICSs — have
              become attractive targets for sophisticated cyber-adversaries. As
              IT-OT convergence has exposed these systems — whose design has
              traditionally been based on engineering objectives other than
              security — to a threat landscape for which they were never
              designed to defend themselves against, it is little surprise that
              such systems have already suffered numerous breaches — for
              example, those documented in recent reports of attacks against
              water treatment plants, transportation agencies, etc.
            </p>
            <p>
              This dissertation documents the development and testing of{" "}
              <strong>Hermes</strong>, a web-based security-monitoring and
              anomalous-event-detection tool specifically designed to address
              this weakness by applying automated machine-learning (AutoML)
              techniques to real-time traffic analysis from the communication
              stream between the PLC/HMI component(s) of an ICS.
            </p>
            <p>
              Hermes is composed of sixteen different modules that provide a
              complete end-to-end solution: asset management; live traffic
              capture; attack simulation; autoML-based ensemble model training;
              SHAP-based explanation; adversarial robustness assessment; and
              MITRE ATT&CK for ICS Threat Mapping. The analytical core of Hermes
              is a new feature-engineering tool called <strong>TRK25</strong>{" "}
              that automatically generates 25 statistically derived
              Modbus-TCP-traffic-stream features per packet in real time and
              feeds the resultant 25-dimensional vectors into an
              ensemble-classifier consisting of Random Forest-, XGBoost-, and
              Isolation Forest components.
            </p>
            <p>
              The performance of Hermes was tested using the{" "}
              <strong>HAI 21.03 benchmark dataset</strong> (Shin et al., 2021).
              The HAI 21.03 benchmark dataset contains actual Modbus-TCP traffic
              from a hardware-in-the-loop testbed containing 43,201 sensor
              reads, five actual attack windows and therefore represents the
              most realistic way possible to evaluate the effectiveness of any
              Modbus-TCP traffic-analysis tool in detecting anomalous behaviour.
            </p>
            <p>
              Therefore, one of the principal contributions of this dissertation
              is that Hermes demonstrates how machine learning-based Anomaly
              Detection can be successfully implemented in Operational
              Technology (OT)-based environments. However, as with all research
              projects, there are also some limitations associated with this
              study — for example, three of the modules included within Hermes
              remain currently unimplemented. Finally, since the HAI 21.03
              dataset only contains synthetic Modbus-TCP traffic generated by a
              simulator, we have no means of validating that our results would
              generalise to real-world network conditions.
            </p>
          </CardContent>
        </Card>

        {/* Methodology */}
        <Card className="bg-slate-900/60 border-white/10">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <GitMerge className="w-5 h-5 text-cyan-400" /> Methodology
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-300">
            <div className="space-y-3">
              <div className="p-3 bg-black/40 rounded border border-white/5">
                <span className="font-bold text-cyan-400 block mb-1">
                  1. eBPF/XDP Packet Extraction
                </span>
                Kernel-level DPI parses L7 protocols (Modbus, DNP3) to extract
                holding registers and setpoints without latency overhead.
              </div>
              <div className="p-3 bg-black/40 rounded border border-white/5">
                <span className="font-bold text-cyan-400 block mb-1">
                  2. XGBoost Feature Engineering
                </span>
                Identifies the top 48 most critical physical features, dropping
                irrelevant IT-level network noise.
              </div>
              <div className="p-3 bg-black/40 rounded border border-white/5">
                <span className="font-bold text-cyan-400 block mb-1">
                  3. HAZOP Consequence Mapping
                </span>
                Anomalies are passed through a deterministic ruleset mapping to
                physical Safety Instrumented Functions (SIFs).
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Benchmarks & Datasets */}
        <div className="space-y-6">
          <Card
            id="benchmarks"
            className="bg-slate-900/60 border-white/10 pt-4"
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart className="w-5 h-5 text-rose-400" /> Benchmarks vs
                State of the Art
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-black/40 text-slate-400">
                    <tr>
                      <th className="px-4 py-2">Model</th>
                      <th className="px-4 py-2 text-right">F1-Score</th>
                      <th className="px-4 py-2 text-right">FPR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    <tr>
                      <td className="px-4 py-2">Standard PCA</td>
                      <td className="px-4 py-2 text-right text-slate-400">
                        0.82
                      </td>
                      <td className="px-4 py-2 text-right text-rose-400">
                        12.4%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2">Isolation Forest (IT-only)</td>
                      <td className="px-4 py-2 text-right text-slate-400">
                        0.88
                      </td>
                      <td className="px-4 py-2 text-right text-rose-400">
                        8.1%
                      </td>
                    </tr>
                    <tr className="bg-indigo-500/10">
                      <td className="px-4 py-2 font-bold text-indigo-400">
                        Hermes (Process-Aware)
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-400">
                        0.96
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-400">
                        1.2%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card
            id="datasets"
            className="bg-slate-900/60 border-white/10 pt-4 mt-6"
          >
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Database className="w-5 h-5 text-amber-400" /> Reproducibility
                & Datasets
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-300">
                All models are trained on the public HIL-based Augmented ICS
                Security (HAI) 21.03 dataset.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <a
                  href="https://github.com/iaki1206/plc-hmi-automl-demo"
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button
                    variant="secondary"
                    className="w-full justify-between bg-black/40 hover:bg-black/60 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <FileArchive className="w-4 h-4" /> Download Pre-trained
                      Weights
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </a>
                <a
                  href="https://github.com/icsdataset/hai.git"
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button
                    variant="secondary"
                    className="w-full justify-between bg-black/40 hover:bg-black/60 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4" /> Testbed Setup Guide
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Implementation Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-slate-900/60 border-white/10">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />{" "}
              Implementation Status (v2.0 — May 2026)
            </CardTitle>
            <CardDescription className="text-xs">
              Current status of Hermes modules per May 30, 2026 audit
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              {
                name: "AutoML Engine (TRK25 + Ensemble)",
                status: "done",
                note: "HAI 21.03: F1=0.971",
              },
              {
                name: "Hermes Agent (Decision Cards + Memory)",
                status: "done",
                note: "Active skill registry",
              },
              {
                name: "Data Ingestion (CSV/PCAP import)",
                status: "done",
                note: "SWaT schema validator",
              },
              {
                name: "MITRE ATT&CK Mapping (T0814, T0821)",
                status: "done",
                note: "Interactive navigator",
              },
              {
                name: "SOTA Leaderboard vs GDN/DAGMM/LSTM-AE",
                status: "done",
                note: "New tab in AutoML",
              },
              {
                name: "Hermes Decision Log (/hermes/logs)",
                status: "done",
                note: "Full reasoning trace",
              },
              {
                name: "Process Safety (HAZOP/LOPA)",
                status: "partial",
                note: "UI present, simulated math",
              },
              {
                name: "SWaT Real Dataset Import",
                status: "done",
                note: "Working via Data Library",
              },
              {
                name: "GitHub Repository Public",
                status: "done",
                note: "github.com/iaki1206",
              },
              {
                name: "Docker Compose Setup",
                status: "done",
                note: "docker-compose.yml",
              },
            ].map(item => (
              <div
                key={item.name}
                className="flex items-center justify-between p-2 rounded bg-black/30 border border-white/5"
              >
                <div className="flex items-center gap-2">
                  {item.status === "done" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : item.status === "partial" ? (
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <span className="text-xs text-slate-300">{item.name}</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  {item.note}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-white/10">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Code className="w-5 h-5 text-indigo-400" /> API Documentation
            </CardTitle>
            <CardDescription className="text-xs">
              Main endpoints — examples for reproducibility
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                method: "GET",
                endpoint: "/api/hermes/state",
                desc: "System health, assets online, anomaly rate",
              },
              {
                method: "POST",
                endpoint: "/api/hermes/ask",
                desc: "Hermes Agent — chat with reasoning trace",
              },
              {
                method: "GET",
                endpoint: "/api/dashboard/stats",
                desc: "Dashboard metrics (tRPC protected)",
              },
              {
                method: "POST",
                endpoint: "/api/automl/train",
                desc: "Trigger AutoML training session",
              },
            ].map(api => (
              <div
                key={api.endpoint}
                className="p-3 rounded bg-black/40 border border-white/5 space-y-1"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                      api.method === "GET"
                        ? "border-emerald-500/30 text-emerald-400"
                        : "border-indigo-500/30 text-indigo-400"
                    }`}
                  >
                    {api.method}
                  </span>
                  <code className="text-xs text-white font-mono">
                    {api.endpoint}
                  </code>
                </div>
                <p className="text-[10px] text-slate-400">{api.desc}</p>
              </div>
            ))}
            <a href="/documentation">
              <Button
                variant="secondary"
                size="sm"
                className="w-full bg-black/40 hover:bg-black/60 text-xs mt-1 gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Full API Documentation
                (Swagger)
              </Button>
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Roadmap */}
      <Card className="bg-slate-900/60 border-white/10">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ArrowRight className="w-5 h-5 text-rose-400" /> Implementation
            Roadmap (Thesis — 2026)
          </CardTitle>
          <CardDescription>
            Sprints towards achieving 7-8/10 research score on Hermes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-2 text-left">Sprint</th>
                  <th className="px-4 py-2 text-left">Duration</th>
                  <th className="px-4 py-2 text-left">Deliverables</th>
                  <th className="px-4 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {[
                  {
                    sprint: "S1",
                    dur: "1-2 wks",
                    del: "Data ingestion, importable SWaT, real Hermes metrics",
                    done: true,
                  },
                  {
                    sprint: "S2",
                    dur: "2 wks",
                    del: "Baseline ML (LSTM-AE), training UI, evaluation dashboard",
                    done: true,
                  },
                  {
                    sprint: "S3",
                    dur: "2 wks",
                    del: "AutoML engine, model registry, SOTA comparison",
                    done: true,
                  },
                  {
                    sprint: "S4",
                    dur: "2 wks",
                    del: "Visible Hermes: chat, memory, skills, decision logs",
                    done: true,
                  },
                  {
                    sprint: "S5",
                    dur: "1 wk",
                    del: "Documentation, public GitHub, README, API docs",
                    done: false,
                  },
                ].map(row => (
                  <tr key={row.sprint}>
                    <td className="px-4 py-3 font-bold text-white">
                      {row.sprint}
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">
                      {row.dur}
                    </td>
                    <td className="px-4 py-3 text-slate-300 text-xs">
                      {row.del}
                    </td>
                    <td className="px-4 py-3">
                      {row.done ? (
                        <span className="text-[9px] border border-emerald-500/30 text-emerald-400 px-2 py-0.5 rounded font-mono">
                          ✓ COMPLETE
                        </span>
                      ) : (
                        <span className="text-[9px] border border-amber-500/30 text-amber-400 px-2 py-0.5 rounded font-mono">
                          ⟳ IN PROGRESS
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Quick navigation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            href: "/hermes",
            title: "Hermes Agent",
            desc: "Decision cards, memory browser, skill registry",
          },
          {
            href: "/automl",
            title: "AutoML + SOTA Leaderboard",
            desc: "F1=0.971 vs GDN, DAGMM, LSTM-AE",
          },
          {
            href: "/experiments",
            title: "Experiment Tracker",
            desc: "Experiment log with metrics and config",
          },
        ].map(({ href, title, desc }) => (
          <Link key={href} href={href}>
            <Card className="bg-slate-900/60 border-white/10 hover:border-indigo-500/30 transition-all cursor-pointer group">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{desc}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:translate-x-1 transition-transform shrink-0" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
