import React from "react";
import { Calendar, Tag, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const BLOG_POSTS = [
  {
    id: 1,
    title: "Bridging the Gap: Why IT Security Fails in OT Environments",
    date: "May 5, 2026",
    tags: ["Cybersecurity", "Research", "OT/ICS"],
    excerpt: "Traditional SOC tools generate massive amounts of alerts. In an industrial context, an alert for 'Port 502 scanned' is useless unless we know what physical process that PLC controls.",
    readTime: "5 min read"
  },
  {
    id: 2,
    title: "Implementing eBPF for Zero-Latency Deep Packet Inspection",
    date: "April 22, 2026",
    tags: ["Engineering", "eBPF", "Performance"],
    excerpt: "How we bypassed the standard Linux networking stack to decode Modbus and DNP3 packets at 10Gbps line rate using XDP and eBPF in the NeoFlame collector.",
    readTime: "8 min read"
  },
  {
    id: 3,
    title: "The Genesis of NeoFlame: From Thesis to Platform",
    date: "April 10, 2026",
    tags: ["Product", "Journey", "Founding"],
    excerpt: "What started as an academic inquiry into the HAI 21.03 dataset slowly evolved into a full-scale cyber-physical protection platform. Here is the story of the first lines of code.",
    readTime: "4 min read"
  }
];

export default function Blog() {
  return (
    <div className="p-6 space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-4 mb-10">
        <h1 className="text-4xl font-display font-bold tracking-tight text-white">Development Blog</h1>
        <p className="text-xl text-muted-foreground">Thoughts, technical deep-dives, and progress updates on building NeoFlame.</p>
      </div>

      <div className="space-y-6">
        {BLOG_POSTS.map(post => (
          <Card key={post.id} className="bg-slate-900/60 border-white/10 hover:border-indigo-500/30 transition-all cursor-pointer group">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between mb-4">
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {post.date}</span>
                  <span>{post.readTime}</span>
                </div>
                <div className="flex gap-2">
                  {post.tags.map(tag => (
                    <Badge key={tag} variant="outline" className="border-white/10 text-slate-300">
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
        ))}
      </div>
    </div>
  );
}
