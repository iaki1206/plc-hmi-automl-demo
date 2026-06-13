import React from "react";
import { Calendar, Tag, ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { Link } from "wouter";

const BLOG_POSTS = [
  {
    id: 1,
    title:
      "Anomaly Detection in PLC-HMI Environments Using Automated Machine Learning",
    date: "May 9, 2026",
    tags: ["Research", "Immunology", "Machine Learning"],
    excerpt:
      "How we adapted principles from vertebrate immunology to build a resource-efficient, real-time threat recognition framework (LTR-MF) for Industrial Control Systems.",
    readTime: "10 min read",
    slug: "dissertation",
  },
  {
    id: 2,
    title: "The AI Paradox: Balancing Advanced Defence with Offensive Threats",
    date: "May 10, 2026",
    tags: ["Security Management", "Cyber-Attack", "AI"],
    excerpt:
      "A critical examination of the dual role of AI as both a formidable defensive mechanism and a potent offensive weapon in Information Security Management.",
    readTime: "12 min read",
    slug: "ai-paradox",
  },
  {
    id: 3,
    title:
      "The Coexistence of Intelligent Agents and Inspection Modules in Time-Critical Power Architectures",
    date: "May 12, 2026",
    tags: ["Architecture", "Rust", "Time-Critical Systems"],
    excerpt:
      "Exploring the architectural foundations through Rust and secure serialisation for safely integrating AI and inspection modules in time-critical operational technology.",
    readTime: "15 min read",
    slug: "rust-serialization",
  },
  {
    id: 4,
    title: "A Study on Serialisation as a Mechanism of Coexistence",
    date: "May 15, 2026",
    tags: ["Concurrency", "Architecture", "Serialisation"],
    excerpt:
      "An analysis of how serialisation acts as a mechanism of controlled coexistence, ensuring consistency and predictability in concurrent critical systems.",
    readTime: "8 min read",
    slug: "serialisation-mechanism",
  },
  {
    id: 5,
    title: "Intent-Based Traffic Analysis for Industrial Control Systems",
    date: "May 18, 2026",
    tags: ["Traffic Analysis", "Machine Learning", "OT Security"],
    excerpt:
      "Beyond Anomaly Detection to Operational Context Understanding. Introducing IBTA, a novel paradigm that infers the operational intent behind network traffic in ICS.",
    readTime: "15 min read",
    slug: "intent-based-traffic-analysis",
  },
];

export default function Blog() {
  return (
    <div className="p-6 space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-4 mb-10">
        <h1 className="text-4xl font-display font-bold tracking-tight text-white">
          Development Blog
        </h1>
        <p className="text-xl text-muted-foreground">
          Thoughts, technical deep-dives, and progress updates on building
          Hermes.
        </p>
      </div>

      <div className="space-y-6">
        {BLOG_POSTS.map(post => (
          <Link
            key={post.id}
            href={post.slug === "#" ? "/blog" : `/blog/${post.slug}`}
          >
            <Card className="bg-slate-900/60 border-white/10 hover:border-indigo-500/30 transition-all cursor-pointer group mb-6">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between mb-4">
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {post.date}
                    </span>
                    <span>{post.readTime}</span>
                  </div>
                  <div className="flex gap-2">
                    {post.tags.map(tag => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="border-white/10 text-slate-300"
                      >
                        <Tag className="w-3 h-3 mr-1 text-indigo-400" /> {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <h2 className="text-xl font-bold text-white mb-3 group-hover:text-indigo-400 transition-colors">
                  {post.title}
                </h2>
                <p className="text-slate-400 text-sm leading-relaxed mb-4">
                  {post.excerpt}
                </p>

                <div className="text-indigo-400 text-sm font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                  Read Article <ArrowRight className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
