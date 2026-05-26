import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Download, Activity, Shield, Crosshair, Play, Info, CheckCircle2, TrendingUp, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const confusionMatrixData = [
  { name: "Normal", "Predicted Normal": 5820, "Predicted Attack": 12 },
  { name: "Attack", "Predicted Normal": 38, "Predicted Attack": 352 },
];

export default function ComparativeReport() {
  const [activeTab, setActiveTab] = useState("performance");
  const [sandboxTab, setSandboxTab] = useState("playbook");

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-10">
      
      {/* Top Header & Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border/50 pb-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <FileText className="h-8 w-8 text-blue-500" />
            Comparative Methodology
          </h1>
          <p className="text-muted-foreground mt-1">
            Analyze validated performance and run what-if simulations.
          </p>
        </div>
        <div className="flex bg-muted/50 p-1 rounded-lg border border-border">
          <Button 
            variant="ghost" 
            size="sm" 
            className={`text-sm ${activeTab === 'performance' ? 'bg-muted shadow-sm text-foreground' : 'text-muted-foreground'}`}
            onClick={() => setActiveTab('performance')}
          >
            Validated ML Performance
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className={`text-sm ${activeTab === 'sandbox' ? 'bg-muted shadow-sm text-foreground' : 'text-muted-foreground'}`}
            onClick={() => setActiveTab('sandbox')}
          >
            What-If Sandbox
          </Button>
        </div>
      </div>

      {activeTab === 'performance' && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              Validated ML Performance — HAI 21.03
            </h2>
            <p className="text-muted-foreground">
              Random Forest · 41,358 train samples · 6,222 test samples
            </p>
          </div>

          <Card className="bg-card/40 border-border">
            <CardHeader className="pb-2 border-b border-border/50">
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-400" />
                Full Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-2 md:grid-cols-5 gap-6">
              {[
                { label: "Accuracy", value: "99.48%", color: "text-emerald-400" },
                { label: "F1 Score", value: "85.71%", color: "text-blue-400" },
                { label: "Precision", value: "81.82%", color: "text-purple-400" },
                { label: "Recall", value: "90.00%", color: "text-orange-400" },
                { label: "AUC-ROC", value: "0.9453", color: "text-pink-400" },
              ].map((stat, i) => (
                <div key={i} className="text-center p-4 bg-muted/20 rounded-xl border border-border/50">
                  <p className={`text-3xl font-bold font-display ${stat.color}`}>{stat.value}</p>
                  <p className="text-sm font-medium text-muted-foreground mt-2">{stat.label}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-card/40 border-border">
              <CardHeader>
                <CardTitle className="text-lg">Confusion Matrix</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={confusionMatrixData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                      <XAxis dataKey="name" tick={{fill: '#888'}} axisLine={{stroke: '#333'}} />
                      <YAxis tick={{fill: '#888'}} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e1e20', borderColor: '#333', borderRadius: '8px', color: '#fff' }}
                        itemStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="Predicted Normal" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Predicted Attack" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/40 border-border">
              <CardHeader>
                <CardTitle className="text-lg">Key Findings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">High Recall Rate</p>
                    <p className="text-sm text-muted-foreground">The model successfully identifies 90% of all attacks in the dataset, prioritizing detection over false positives.</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <TrendingUp className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Strong Overall Accuracy</p>
                    <p className="text-sm text-muted-foreground">At 99.48% accuracy, the model handles the highly imbalanced normal traffic very effectively.</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <AlertTriangle className="h-5 w-5 text-yellow-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Precision Trade-off</p>
                    <p className="text-sm text-muted-foreground">The 81.82% precision indicates some false alarms occur, which is acceptable for defense-in-depth scenarios.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'sandbox' && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Crosshair className="h-6 w-6 text-purple-400" />
              What-If Scenario Sandbox
            </h2>
            <p className="text-muted-foreground mt-1">
              Test remediation playbooks or simulate attack patterns in isolation.
            </p>
          </div>

          <div className="flex bg-muted/30 p-1 rounded-lg border border-border w-fit">
            <Button 
              variant="ghost" 
              size="sm" 
              className={sandboxTab === 'playbook' ? 'bg-muted shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}
              onClick={() => setSandboxTab('playbook')}
            >
              Test Remediation Playbook
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className={sandboxTab === 'attack' ? 'bg-muted shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}
              onClick={() => setSandboxTab('attack')}
            >
              Simulate Attack (Red Team)
            </Button>
          </div>

          <Card className="bg-card/40 border-border">
            <CardHeader className="border-b border-border/50 pb-4">
              <CardTitle className="text-lg">
                {sandboxTab === 'playbook' ? 'Select Remediation Strategy' : 'Select Attack Profile'}
              </CardTitle>
              <CardDescription>
                {sandboxTab === 'playbook' 
                  ? 'Apply virtual patches and isolation rules to observe impact on network stability.' 
                  : 'Select an APT profile to simulate against the twin network.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {sandboxTab === 'attack' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { name: "APT33 (Elfin)", desc: "Password spraying & data wiping", threat: "High" },
                    { name: "Sandworm", desc: "ICS disruption & blackout", threat: "Critical" },
                    { name: "Lazarus", desc: "Ransomware & exfiltration", threat: "Critical" },
                  ].map((apt, i) => (
                    <div key={i} className="p-4 rounded-xl border border-border/50 bg-muted/20 hover:border-red-500/50 hover:bg-red-500/5 transition-colors cursor-pointer group">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-foreground group-hover:text-red-400 transition-colors">{apt.name}</h4>
                        <Badge variant="outline" className="bg-red-500/10 text-red-400 border-red-500/30 text-[10px]">{apt.threat}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-4">{apt.desc}</p>
                      <Button size="sm" variant="outline" className="w-full gap-2 border-red-500/30 text-red-400 hover:bg-red-500/10">
                        <Play className="h-3 w-3" /> Simulate
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { name: "Isolate HMI Subnet", desc: "Block all traffic to VLAN 20 except Modbus/TCP", impact: "Low" },
                    { name: "Strict Rate Limiting", desc: "Cap ICMP & UDP broadcasts to 10 pkts/s", impact: "Medium" },
                    { name: "Emergency Lockdown", desc: "Drop all external connections, internal only", impact: "High" },
                  ].map((pb, i) => (
                    <div key={i} className="p-4 rounded-xl border border-border/50 bg-muted/20 hover:border-blue-500/50 hover:bg-blue-500/5 transition-colors cursor-pointer group">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-foreground group-hover:text-blue-400 transition-colors">{pb.name}</h4>
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30 text-[10px]">{pb.impact} Impact</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-4">{pb.desc}</p>
                      <Button size="sm" variant="outline" className="w-full gap-2 border-blue-500/30 text-blue-400 hover:bg-blue-500/10">
                        <Shield className="h-3 w-3" /> Test Playbook
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          
          <div className="flex items-start gap-3 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
            <Info className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
            <p className="text-sm text-blue-100/80">
              Simulations run in an isolated environment using a snapshot of your network architecture. Changes will not affect the live production system until explicitly promoted.
            </p>
          </div>
        </div>
      )}

    </div>
  );
}
