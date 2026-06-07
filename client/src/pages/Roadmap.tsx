import React from "react";
import {
  GitBranch,
  GitCommit,
  CheckCircle,
  Clock,
  Flag,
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

const ROADMAP_ITEMS = [
  {
    version: "v1.0.0 (Current)",
    status: "released",
    title: "The Glass Box Foundation",
    items: [
      "Process-Aware Security (HAZOP/LOPA Integration)",
      "Zero Trust Microsegmentation Engine",
      "Astraea DPI Matrix (450+ Protocol Parsers)",
      "Digital Twin What-If Sandbox",
      "Hermes AI Copilot (Context-Aware LLM Assistant)",
      "Multi-format Data Ingestion Pipeline (PCAP, CSV, JSON, PDF)",
      "Interactive Asset Topology with Live Inspection",
      "Operational Whiteboard & Session Handovers",
    ],
  },
  {
    version: "v1.1.0",
    status: "in-progress",
    title: "Autonomous Response Expansion",
    items: [
      "Bidirectional CMMS Sync (SAP PM, Maximo)",
      "Cloud-Native Hybrid Deployment Mode",
      "Dynamic Virtual Patching (Fortinet API)",
      "Threat Intel TAXII/STIX 2.1 Feed Integration",
    ],
  },
  {
    version: "v2.0.0",
    status: "planned",
    title: "Global Enterprise Convergence",
    items: [
      "Multi-Site Geographic Fleet Management",
      "Common Criteria EAL2+ Certification Completion",
      "LLM-Assisted Automated Playbook Generation",
      "Hardware FPGA Appliance Release (40Gbps DPI)",
    ],
  },
];

export default function Roadmap() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">
            Platform Roadmap & Changelog
          </h1>
          <p className="text-muted-foreground mt-1">
            Strategic milestones for the Hermes Industrial Security Platform.
          </p>
        </div>
      </div>

      <div className="relative">
        <div className="absolute left-[23px] top-6 bottom-6 w-0.5 bg-white/10" />

        <div className="space-y-8">
          {ROADMAP_ITEMS.map((release, idx) => (
            <div key={idx} className="relative pl-14">
              <div
                className={`absolute left-0 top-1.5 w-12 h-12 rounded-full border-4 border-slate-950 flex items-center justify-center ${
                  release.status === "released"
                    ? "bg-emerald-500"
                    : release.status === "in-progress"
                      ? "bg-indigo-500"
                      : "bg-slate-700"
                }`}
              >
                {release.status === "released" ? (
                  <CheckCircle className="w-5 h-5 text-white" />
                ) : release.status === "in-progress" ? (
                  <Clock className="w-5 h-5 text-white animate-pulse" />
                ) : (
                  <Flag className="w-5 h-5 text-white" />
                )}
              </div>

              <Card
                className={`bg-slate-900/40 border-white/5 backdrop-blur-md ${
                  release.status === "in-progress" ? "border-indigo-500/30" : ""
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <Badge
                        variant="outline"
                        className={`mb-2 ${
                          release.status === "released"
                            ? "text-emerald-400 border-emerald-500/30"
                            : release.status === "in-progress"
                              ? "text-indigo-400 border-indigo-500/30"
                              : "text-slate-400 border-slate-700"
                        }`}
                      >
                        {release.version}
                      </Badge>
                      <CardTitle className="text-xl text-white">
                        {release.title}
                      </CardTitle>
                    </div>
                    <Badge
                      className={`uppercase ${
                        release.status === "released"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : release.status === "in-progress"
                            ? "bg-indigo-500/20 text-indigo-400"
                            : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {release.status.replace("-", " ")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {release.items.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-slate-300"
                      >
                        <ArrowRight className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-16 pt-8 border-t border-white/10">
        <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
          💰 Monetization Strategy & Future Pricing
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-emerald-950/20 border-emerald-500/30">
            <CardHeader>
              <CardTitle className="text-lg text-emerald-400">
                Current Phase (Beta)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300 space-y-2">
              <p>
                <strong>100% Free.</strong> Currently, the platform is free for
                academic research, personal testing, and early adopters.
              </p>
              <p>
                We are focused on community feedback, hardening the AutoML
                models, and perfecting the eBPF ingestion pipelines.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-indigo-950/20 border-indigo-500/30">
            <CardHeader>
              <CardTitle className="text-lg text-indigo-400">
                Post-Launch (Traffic-Based)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300 space-y-2">
              <p>
                <strong>Cloud/SaaS Subscription.</strong> Once the platform
                generates stable traffic and the cloud infrastructure scales, a
                basic monthly subscription will be introduced.
              </p>
              <p>
                This covers server bandwidth, database hosting, and LLM API
                costs for the Hermes Copilot.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-rose-950/20 border-rose-500/30">
            <CardHeader>
              <CardTitle className="text-lg text-rose-400">
                Premium / Enterprise
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300 space-y-2">
              <p>
                <strong>Commercial Licenses.</strong> Aimed at factories and ICS
                integrators. Includes hardware appliances (Edge IoT), SLA 24/7
                support, and Custom Protocol Parsers.
              </p>
              <p>
                Special integration with physical SIEM solutions (Fortinet,
                Splunk).
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
