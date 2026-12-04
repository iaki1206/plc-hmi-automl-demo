import React from "react";
import {
  Calendar,
  Tag,
  ArrowLeft,
  Network,
  Cpu,
  ShieldAlert,
  Database,
  BarChart,
  Eye,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function BlogPostIntentBasedTrafficAnalysis() {
  return (
    <div className="p-6 max-w-4xl mx-auto pb-20">
      <div className="mb-8">
        <Link href="/blog">
          <Button
            variant="ghost"
            className="text-slate-400 hover:text-white mb-6 p-0 hover:bg-transparent"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Blog
          </Button>
        </Link>

        <div className="flex gap-2 mb-4 flex-wrap">
          <Badge
            variant="outline"
            className="border-indigo-500/30 text-indigo-400"
          >
            Traffic Analysis
          </Badge>
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">
            Machine Learning
          </Badge>
          <Badge variant="outline" className="border-rose-500/30 text-rose-400">
            OT Security
          </Badge>
          <Badge variant="outline" className="border-white/10 text-slate-300">
            Architecture
          </Badge>
        </div>

        <h1 className="text-3xl md:text-5xl font-display font-bold tracking-tight text-white mb-6 leading-tight">
          Intent-Based Traffic Analysis for Industrial Control Systems
        </h1>
        <h2 className="text-xl md:text-2xl font-display font-medium text-slate-300 mb-6 leading-tight">
          Beyond Anomaly Detection to Operational Context Understanding
        </h2>

        <div className="flex items-center gap-4 text-sm text-slate-400 mb-8 border-b border-white/10 pb-8">
          <span className="flex items-center gap-2">
            <Calendar className="w-4 h-4" /> May 18, 2026
          </span>
          <span>•</span>
          <span>15 min read</span>
        </div>
      </div>

      <article className="prose prose-invert prose-slate max-w-none space-y-6 text-slate-300 text-lg leading-relaxed">
        <p className="text-xl text-slate-200 font-medium leading-relaxed italic border-l-4 border-indigo-500 pl-6 py-2 bg-indigo-500/5">
          "Current Intrusion Detection Systems (IDS) for Operational Technology (OT) networks rely primarily on signature-based detection or statistical anomaly scoring, producing high volumes of context-free alerts that overwhelm security analysts. This paper introduces <strong>Intent-Based Traffic Analysis (IBTA)</strong>, a novel paradigm that infers the operational intent behind network traffic."
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 flex items-center gap-2">
          <Eye className="w-6 h-6 text-indigo-400" /> The Semantic Gap in ICS Security
        </h2>
        <p>
          Industrial Control Systems (ICS) underpin critical infrastructure across energy, water, manufacturing, and transportation sectors. Current OT security solutions predominantly employ signature-based detection (blind to zero-day attacks) or statistical anomaly detection. However, anomaly detection generates context-free alerts that require extensive manual investigation.
        </p>
        <p>
          Consider a Modbus TCP write operation to a register at 02:30 AM. An anomaly detector flags this due to timing deviation. But without operational context, the analyst cannot determine if it's:
        </p>
        <ul className="list-disc pl-6 space-y-2 mb-6">
          <li>Authorized calibration during scheduled maintenance</li>
          <li>A legitimate remote adjustment by an on-call engineer</li>
          <li>Reconnaissance preceding a process sabotage attack</li>
          <li>An automated control loop responding to process drift</li>
        </ul>
        <p>
          This <em>semantic gap</em> between network observations and operational meaning creates alert fatigue and delays response.
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-emerald-500 pl-4">
          Intent Taxonomy for OT
        </h2>
        <p>
          We formalise <strong>operational intent</strong> as the inferred purpose behind communications, considering protocol semantics, temporal patterns, asset roles, and metadata.
        </p>

        <div className="my-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-900/50 border border-emerald-500/20 p-6 rounded-xl">
            <h3 className="text-lg font-bold text-emerald-400 mb-4">Benign Intents</h3>
            <ul className="text-sm space-y-3">
              <li><strong>SUPERVISION_POLL:</strong> Periodic read, HMI/SCADA source, steady rate.</li>
              <li><strong>MAINTENANCE_READ:</strong> Read holding registers during a scheduled window.</li>
              <li><strong>CALIBRATION_WRITE:</strong> Write to sensor registers by authenticated engineer.</li>
              <li><strong>BACKUP_SYNC:</strong> Bulk read during night window to authorized endpoint.</li>
              <li><strong>PROCESS_CONTROL:</strong> Read-write loop, deterministic, PLC-to-PLC.</li>
            </ul>
          </div>
          <div className="bg-slate-900/50 border border-rose-500/20 p-6 rounded-xl">
            <h3 className="text-lg font-bold text-rose-400 mb-4">Malign Intents</h3>
            <ul className="text-sm space-y-3">
              <li><strong>RECONNAISSANCE:</strong> Sequential register scan, rapid, burst pattern.</li>
              <li><strong>SETPOINT_MANIPULATION:</strong> Write to critical register without authorization.</li>
              <li><strong>LATERAL_MOVEMENT:</strong> PLC-to-PLC communication deviating from topology.</li>
              <li><strong>PROCESS_SABOTAGE:</strong> Rapid multi-actuator writes violating HAZOP.</li>
              <li><strong>DATA_EXFILTRATION:</strong> Bulk read to VPN/cloud endpoint off-hours.</li>
            </ul>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-amber-500 pl-4">
          The Two-Tier Architecture
        </h2>
        <p>
          IBTA is implemented within the NeoFlame framework using a sophisticated 5-layer inference architecture:
        </p>
        
        <div className="space-y-4 my-6">
          <div className="p-4 bg-white/5 rounded border border-white/10 flex gap-4">
            <Network className="w-6 h-6 text-indigo-400 shrink-0" />
            <div>
              <span className="text-indigo-400 font-bold block mb-1">Layer 1 & 2: Ingestion & Aggregation</span>
              Raw packets are captured via eBPF and normalised. Events are aggregated into flows (5-minute windows), extracting features like packet count, TRK25 anomaly score, and entropy.
            </div>
          </div>
          <div className="p-4 bg-white/5 rounded border border-white/10 flex gap-4">
            <Database className="w-6 h-6 text-indigo-400 shrink-0" />
            <div>
              <span className="text-indigo-400 font-bold block mb-1">Layer 3: Context Engine</span>
              Operational context is retrieved: asset metadata (SIL), active work orders, operator schedules, behavioral baselines, and network topology.
            </div>
          </div>
          <div className="p-4 bg-white/5 rounded border border-white/10 flex gap-4">
            <Cpu className="w-6 h-6 text-indigo-400 shrink-0" />
            <div>
              <span className="text-indigo-400 font-bold block mb-1">Layer 4: Inference Engine</span>
              Uses a Rule-Based Fast Path (67 deterministic rules for clear cases in &lt;1ms) and an ML Inference Path (Graph Neural Network via PyTorch Geometric for ambiguous cases).
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-indigo-500 pl-4">
          Evaluation & Operational Impact
        </h2>
        <p>
          We evaluated IBTA on the <strong>HAI 21.03</strong> and <strong>SWaT</strong> datasets. The results demonstrate a significant improvement over traditional anomaly detection:
        </p>

        <div className="bg-indigo-900/20 border border-indigo-500/30 p-6 rounded-lg my-8">
          <h4 className="text-indigo-400 font-bold mb-4 flex items-center gap-2">
            <BarChart className="w-5 h-5" /> Key Performance Metrics
          </h4>
          <ul className="space-y-2 text-sm">
            <li><strong>F1-Scores:</strong> 0.91 (HAI 21.03) and 0.87 (SWaT) for intent classification.</li>
            <li><strong>False Positive Rate:</strong> Reduced from 23.4% to <strong>6.2%</strong> (a 73% reduction).</li>
            <li><strong>Mean Time to Response (MTTR):</strong> Decreased from 34 minutes to <strong>8 minutes</strong>.</li>
            <li><strong>Explainability Score:</strong> Increased from 2.1 to <strong>4.6</strong> (out of 5).</li>
            <li><strong>Operator Confidence:</strong> Reached 89% (up from 61%).</li>
          </ul>
        </div>

        <h3 className="text-xl font-bold text-white mt-8 mb-3">
          Case Study: Stuxnet-like Attack
        </h3>
        <p>
          Simulated on SWaT: reconnaissance (2 hours), setpoint manipulation (gradual), process sabotage (rapid frequency changes). IBTA correctly identified the progression: <code>RECONNAISSANCE</code> $\rightarrow$ <code>SETPOINT_MANIPULATION</code> $\rightarrow$ <code>PROCESS_SABOTAGE</code>, with escalating confidence and early alerting 47 minutes before physical damage.
        </p>

        <h2 className="text-2xl font-bold text-white mt-12 mb-4 border-l-4 border-rose-500 pl-4">
          Conclusion
        </h2>
        <p>
          Intent-Based Traffic Analysis represents a paradigm shift from anomaly detection to operational context understanding in ICS security. By inferring semantic intent from network traffic, operational metadata, and temporal patterns, IBTA significantly reduces false positives and response times. 
        </p>
        <p>
          The two-tier architecture balances stable alerting with forensic granularity, while integration with agentic AI and safety systems enables actionable, explainable security operations. As OT networks grow in complexity, intent-aware security will become essential for protecting critical infrastructure.
        </p>
      </article>
    </div>
  );
}
