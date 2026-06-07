import React from "react";
import {
  BookOpen,
  Users,
  Code,
  Award,
  ExternalLink,
  ChevronRight,
  GraduationCap,
  Github,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Ecosystem() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">
            Hermes Ecosystem & Community
          </h1>
          <p className="text-muted-foreground mt-1">
            Access developer portals, open-source integrations, certifications,
            and our technical community.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Developer Portal */}
        <Card className="bg-slate-900/60 border-white/10 hover:border-indigo-500/50 transition-colors group">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 mb-4 group-hover:bg-indigo-500/20 transition-colors">
              <Code className="w-6 h-6 text-indigo-400" />
            </div>
            <CardTitle>Developer Portal</CardTitle>
            <CardDescription>
              REST API documentation, Swagger UI, and SDKs for Python, Go, and
              .NET.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 mb-6">
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-indigo-400" /> Interactive
                API Reference (Swagger)
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-indigo-400" /> Quick
                Start: "Splunk Integration in 5 Minutes"
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-indigo-400" /> Custom
                Parser SDK for proprietary ICS protocols
              </li>
            </ul>
            <Button
              variant="outline"
              className="w-full justify-between hover:bg-indigo-500/10 hover:text-indigo-400 border-white/10"
            >
              Access Dev Portal <ExternalLink className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Training & Certification */}
        <Card className="bg-slate-900/60 border-white/10 hover:border-emerald-500/50 transition-colors group">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 mb-4 group-hover:bg-emerald-500/20 transition-colors">
              <GraduationCap className="w-6 h-6 text-emerald-400" />
            </div>
            <CardTitle>Hermes Academy</CardTitle>
            <CardDescription>
              Certified training programs for operators, SOC analysts, and
              auditors.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 mb-6">
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <Badge className="bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 w-16 justify-center">
                  FREE
                </Badge>
                OT Security Fundamentals (8h)
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <Badge
                  variant="outline"
                  className="w-16 justify-center border-slate-600 text-slate-400"
                >
                  LAB
                </Badge>
                Platform Administration (16h)
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <Badge
                  variant="outline"
                  className="w-16 justify-center border-rose-500/30 text-rose-400"
                >
                  SOC
                </Badge>
                Incident Response for OT (24h)
              </li>
            </ul>
            <Button
              variant="outline"
              className="w-full justify-between hover:bg-emerald-500/10 hover:text-emerald-400 border-white/10"
            >
              Go to Learning Portal <ExternalLink className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Community & GitHub */}
        <Card className="bg-slate-900/60 border-white/10 hover:border-cyan-500/50 transition-colors group">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20 mb-4 group-hover:bg-cyan-500/20 transition-colors">
              <Github className="w-6 h-6 text-cyan-400" />
            </div>
            <CardTitle>Open-Source Community</CardTitle>
            <CardDescription>
              Public GitHub repositories, community forums, and crowdsourced
              threat intel.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 mb-6">
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-cyan-400" />{" "}
                <a
                  href="https://github.com/iaki1206/plc-hmi-automl-demo"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-cyan-400 hover:underline"
                >
                  github.com/iaki1206/plc-hmi-automl-demo
                </a>
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-cyan-400" /> Technical
                Forums & Best Practices
              </li>
              <li className="flex items-center gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-cyan-400" /> Public Issue
                Tracker & Feature Requests
              </li>
            </ul>
            <a
              href="https://github.com/iaki1206/plc-hmi-automl-demo"
              target="_blank"
              rel="noreferrer"
            >
              <Button
                variant="outline"
                className="w-full justify-between hover:bg-cyan-500/10 hover:text-cyan-400 border-white/10"
              >
                View on GitHub <ExternalLink className="w-4 h-4" />
              </Button>
            </a>
          </CardContent>
        </Card>

        {/* Industry Certifications */}
        <Card className="bg-slate-900/60 border-white/10 hover:border-amber-500/50 transition-colors group">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 mb-4 group-hover:bg-amber-500/20 transition-colors">
              <Award className="w-6 h-6 text-amber-400" />
            </div>
            <CardTitle>Compliance Alignment</CardTitle>
            <CardDescription>
              Architectural alignment with industry standards for future
              certification pathways.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 mb-6">
              <li className="flex items-center justify-between text-sm text-slate-300">
                <span className="flex items-center gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400" /> ISA/IEC
                  62443 SL2/SL3
                </span>
                <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20">
                  Architecturally Aligned
                </Badge>
              </li>
              <li className="flex items-center justify-between text-sm text-slate-300">
                <span className="flex items-center gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400" /> Common
                  Criteria EAL2+
                </span>
                <Badge
                  variant="outline"
                  className="text-slate-400 border-white/10"
                >
                  Roadmap (2027)
                </Badge>
              </li>
              <li className="flex items-center justify-between text-sm text-slate-300">
                <span className="flex items-center gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400" /> FIPS 140-2
                  (Crypto)
                </span>
                <Badge className="bg-slate-800 text-slate-400 border-slate-700">
                  Targeting
                </Badge>
              </li>
            </ul>
            <Button
              variant="outline"
              className="w-full justify-between hover:bg-amber-500/10 hover:text-amber-400 border-white/10"
            >
              Read Compliance Guidelines <ExternalLink className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
