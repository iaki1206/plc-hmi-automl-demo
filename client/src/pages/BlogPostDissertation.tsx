import React from "react";
import { Calendar, Tag, ArrowLeft, Download, Shield, Cpu, Network } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function BlogPostDissertation() {
  return (
    <div className="p-6 max-w-4xl mx-auto pb-20">
      <div className="mb-8">
        <Link href="/blog">
          <Button variant="ghost" className="text-slate-400 hover:text-white mb-6 p-0 hover:bg-transparent">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Blog
          </Button>
        </Link>
        
        <div className="flex gap-2 mb-4">
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">Research</Badge>
          <Badge variant="outline" className="border-white/10 text-slate-300">Immunology</Badge>
          <Badge variant="outline" className="border-white/10 text-slate-300">Machine Learning</Badge>
        </div>
        
        <h1 className="text-3xl md:text-5xl font-display font-bold tracking-tight text-white mb-6 leading-tight">
          Anomaly Detection in PLC-HMI Environments Using Automated Machine Learning: Design, Implementation, and Critical Evaluation of the NeoFlame Framework
        </h1>
        
        <div className="flex items-center gap-4 text-sm text-slate-400 mb-8 border-b border-white/10 pb-8">
          <span className="flex items-center gap-2"><Calendar className="w-4 h-4" /> May 9, 2026</span>
          <span>•</span>
          <span>10 min read</span>
        </div>
      </div>

      <article className="prose prose-invert prose-slate max-w-none space-y-6 text-slate-300 text-lg leading-relaxed">
        <p className="text-xl text-slate-200 font-medium leading-relaxed">
          Traditional cybersecurity approaches—derived from IT paradigms—have proven inadequate for Operational Technology (OT) environments. Signature-based systems struggle with zero-day exploits and require frequent, operationally challenging updates. Rule-based mechanisms lack the flexibility to adapt to evolving threats. This blog post explores the findings of our latest research: adapting vertebrate immunology principles to secure resource-constrained PLCs.
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-emerald-500 pl-4">The Biological Metaphor</h2>
        <p>
          The vertebrate adaptive immune system, refined through millions of years of evolution, exhibits remarkable capabilities that resonate with industrial cybersecurity requirements:
        </p>
        <ul className="list-disc pl-6 space-y-2 mb-6">
          <li><strong>Immunological Memory:</strong> The ability to recognise and remember specific pathogens.</li>
          <li><strong>Self/Non-Self Discrimination:</strong> Distinguishing the body's own cells from foreign entities.</li>
          <li><strong>Secondary Immune Response:</strong> Mounting rapid, specific responses upon re-exposure to known threats.</li>
        </ul>
        <p>
          Unlike signature-based systems that require manual updates, immune-inspired systems can learn from exposure to threats. Unlike rule-based systems that apply static policies, they adapt responses based on threat characteristics.
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-indigo-500 pl-4">Introducing LTR-MF</h2>
        <p>
          To bridge the gap between biological theory and computational reality, we developed the <strong>Learning-based Threat Recognition and Memory Framework (LTR-MF)</strong>. This framework translates immunological principles into computational mechanisms that execute within the strict resource and timing constraints of PLCs (e.g., 50 KB to 32 MB memory, 1-100ms scan cycles).
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
          <div className="bg-slate-900/50 border border-white/5 p-6 rounded-lg">
            <Cpu className="w-8 h-8 text-rose-400 mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">Innate Layer</h3>
            <p className="text-sm text-slate-400">Rule-based detection using predefined signatures (scan cycle timing, memory integrity). Extremely fast and deterministic, providing sub-millisecond response for known threat classes.</p>
          </div>
          <div className="bg-slate-900/50 border border-white/5 p-6 rounded-lg">
            <Network className="w-8 h-8 text-blue-400 mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">Adaptive Layer</h3>
            <p className="text-sm text-slate-400">Learning-based detection capable of identifying zero-day exploits using lightweight incremental decision trees and Naive Bayes classifiers designed for PLC memory constraints.</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-amber-500 pl-4">Memory Storage and Self-Registry</h2>
        <p>
          How does a PLC "remember" a threat? We structured a highly optimized <strong>Threat Signature Database</strong> acting as immunological memory. A single signature footprint is reduced to just 77 bytes, allowing PLCs like the S7-1500 to store over 3,400 distinct threat profiles directly in retentive memory.
        </p>
        <p>
          For "Self/Non-Self" discrimination, we implemented a <strong>Dynamic Self-Registry</strong>. Instead of static whitelists, the registry adapts to legitimate operational changes (like new equipment or logic updates) through supervised engineer approvals, preventing attackers from gradually poisoning the system.
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-rose-500 pl-4">Key Findings & 360-Degree Analysis</h2>
        <p>
          We rigorously simulated the LTR-MF on platforms like PLCSIM Advanced against a barrage of attacks (Malware, DDoS, Logic Injection, Zero-days).
        </p>
        <ul className="list-none space-y-4 my-6">
          <li className="flex items-start gap-3">
            <Badge className="bg-emerald-500/20 text-emerald-400 mt-1">Accuracy</Badge>
            <span>Achieved an 89% True Positive Rate with a 2.6% False Positive Rate, heavily outperforming traditional signature-based PLCs against unknown attacks.</span>
          </li>
          <li className="flex items-start gap-3">
            <Badge className="bg-blue-500/20 text-blue-400 mt-1">Latency</Badge>
            <span>Sub-millisecond total response time (0.46–1.15 ms), operating well within standard ICS scan cycles to block threats instantly.</span>
          </li>
          <li className="flex items-start gap-3">
            <Badge className="bg-amber-500/20 text-amber-400 mt-1">Overhead</Badge>
            <span>Consumed only ~2.25-5.5% of the total CPU scan cycle, leaving over 90% of PLC resources available for critical automation tasks.</span>
          </li>
        </ul>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4">Conclusion</h2>
        <p>
          The application of biological principles to cybersecurity is both promising and challenging. While we cannot perfectly replicate millions of years of evolutionary stochasticity inside a deterministic safety-critical PLC, the immunological metaphor provides a profound blueprint.
        </p>
        <p>
          The LTR-MF successfully demonstrates that <em>Adaptive Immunity</em> in OT is not just academic theory—it is a technologically viable path forward for the next generation of Cyber-Physical Protection.
        </p>

        <div className="mt-12 p-6 bg-emerald-900/20 border border-emerald-500/30 rounded-lg text-center">
          <h3 className="text-xl font-bold text-white mb-2">Read the Full Research</h3>
          <p className="text-emerald-200/70 mb-6 text-sm">
            For a deep dive into the mathematical models, incremental learning algorithms, and IEC 61508 / 62443 compliance analysis, download the complete dissertation.
          </p>
          <div className="flex justify-center">
            <Button disabled className="bg-emerald-600/50 text-white font-bold px-8 cursor-not-allowed">
              <Download className="w-4 h-4 mr-2" /> Download PDF
            </Button>
          </div>
        </div>
      </article>
    </div>
  );
}
