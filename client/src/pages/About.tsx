import React from "react";
import {
  User,
  Mail,
  Linkedin,
  Github,
  GraduationCap,
  Building,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function About() {
  return (
    <div className="p-6 space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Profile Sidebar */}
        <div className="w-full md:w-1/3 space-y-6">
          <Card className="bg-slate-900/60 border-white/10 overflow-hidden">
            <div className="h-32 bg-gradient-to-br from-indigo-600 to-purple-700" />
            <div className="px-6 pb-6 relative">
              <div className="w-24 h-24 rounded-full bg-slate-800 border-4 border-slate-900 absolute -top-12 flex items-center justify-center overflow-hidden">
                <img
                  src="/profile.jpg"
                  alt="Cristian Iacob"
                  className="w-full h-full object-cover"
                  onError={e => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.nextElementSibling?.classList.remove(
                      "hidden"
                    );
                  }}
                />
                <User className="w-12 h-12 text-slate-400 hidden" />
              </div>
              <div className="pt-16 space-y-1">
                <h2 className="text-xl font-bold text-white">Cristian Iacob</h2>
                <p className="text-sm text-indigo-400 font-medium">
                  Security Researcher & Developer
                </p>
                <p className="text-xs text-slate-400 pt-2 flex items-center gap-2">
                  <Building className="w-3 h-3" /> Romania
                </p>
              </div>
              <div className="flex flex-col gap-2 mt-6">
                <a
                  href="https://www.linkedin.com/in/cristianiacob/"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full"
                >
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-slate-700"
                  >
                    <Linkedin className="w-4 h-4 text-blue-400" /> LinkedIn
                  </Button>
                </a>
                <a
                  href="https://github.com/iaki1206"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full"
                >
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-slate-700"
                  >
                    <Github className="w-4 h-4" /> GitHub
                  </Button>
                </a>
                <a href="mailto:cristian.iacob@hermes.tech" className="w-full">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-slate-700"
                  >
                    <Mail className="w-4 h-4 text-rose-400" /> Contact
                  </Button>
                </a>
              </div>
            </div>
          </Card>
        </div>

        {/* Main Content */}
        <div className="w-full md:w-2/3 space-y-6">
          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader>
              <CardTitle>About The Project</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-slate-300 leading-relaxed">
              <p>
                NeoFlame started out as my MSc research project — basically an
                attempt to bridge AI and old-school engineering safety without
                overcomplicating things. The idea we kept coming back to was
                pretty straightforward: anomalies only matter if they can
                actually break physics. Everything else is just noise.
              </p>
              <p>
                We spent months building the core tech from scratch — writing
                eBPF probes and DPI parsers, then running everything against the
                HAI 21.03 dataset to see if the theory held up in practice. What
                began as a narrow research experiment gradually evolved into the
                full platform we’re working with now.
              </p>
              <p>
                Right now, NeoFlame sits in two worlds at once. It’s still a
                rigorously tested academic testbed that underpins our research,
                but it’s also becoming a real product that we’re preparing to
                pilot with industrial partners.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/60 border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-400" /> Academic
                Background
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative pl-6 border-l border-white/10 space-y-6">
                {/* 1 — BSc */}
                <div className="relative">
                  <div className="absolute -left-[29px] top-1 w-3 h-3 rounded-full bg-slate-500 ring-4 ring-slate-900" />
                  <h4 className="text-white font-bold text-sm">
                    BSc in Cybersecurity
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Undergraduate degree — foundations in network security,
                    cryptography, and digital forensics.
                  </p>
                </div>

                {/* 2 — MSc */}
                <div className="relative">
                  <div className="absolute -left-[29px] top-1 w-3 h-3 rounded-full bg-slate-500 ring-4 ring-slate-900" />
                  <h4 className="text-white font-bold text-sm">
                    M.Sc. Cybersecurity
                  </h4>

                  {/* Sub-point — Research */}
                  <div className="mt-4 ml-4 pl-4 border-l border-emerald-500/30 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <h5 className="text-emerald-400 font-bold text-xs">
                        Research: Process-Aware ICS Security
                      </h5>
                    </div>
                    <p className="text-[11px] text-slate-500">2025 – 2026</p>
                    <ul className="space-y-1.5 mt-1">
                      <li className="flex gap-2 text-sm text-slate-300 leading-relaxed">
                        <span className="text-emerald-500/60 shrink-0 mt-0.5">
                          –
                        </span>
                        Focus on Critical Infrastructure Protection &amp;
                        Applied Machine Learning.
                      </li>
                      <li className="flex gap-2 text-sm text-slate-300 leading-relaxed">
                        <span className="text-emerald-500/60 shrink-0 mt-0.5">
                          —
                        </span>
                        Developing the NeoFlame platform, combining Isolation
                        Forests with HAZOP/LOPA safety correlations to eliminate
                        false positives in OT anomaly detection.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
