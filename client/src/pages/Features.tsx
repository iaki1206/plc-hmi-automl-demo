import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ShieldCheck,
  Cpu,
  Network,
  Zap,
  Brain,
  Gauge,
  Lock,
  Search,
} from "lucide-react";

export default function Features() {
  const capabilities = [
    {
      title: "Astraea ICS-DPI Engine",
      description:
        "Deep Packet Inspection for industrial protocols including Modbus TCP, S7comm, and EtherNet/IP.",
      status: "Active",
      icon: Search,
      metrics: [
        "Function Code Tracking",
        "Register Range Monitoring",
        "Payload Entropy Analysis",
      ],
    },
    {
      title: "Zero-Trust OT Segmentation",
      description:
        "Automated verification of every communication attempt between PLC and HMI nodes.",
      status: "Active",
      icon: Lock,
      metrics: [
        "Unauthorized Source Blocking",
        "MAC Address Pinning",
        "VLAN Integrity Check",
      ],
    },
    {
      title: "Physics-Informed Anomaly Detection",
      description:
        "ML models trained on physical process constraints to prevent sabotage attempts.",
      status: "Operational",
      icon: Brain,
      metrics: [
        "Setpoint Tampering Detection",
        "Actuator State Change Analysis",
        "Cross-Sensor Correlation",
      ],
    },
    {
      title: "Real-time Forensic Auditing",
      description:
        "Cryptographic hash chaining of all network events for rigorous technical compliance (IEC 62443-4-2).",
      status: "Active",
      icon: ShieldCheck,
      metrics: [
        "Immutable Log Storage",
        "Hash-Chain Verification",
        "Automated Compliance Export",
      ],
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Platform Capabilities
          </h1>
          <p className="text-muted-foreground">
            Detailed status of the Astraea Industrial Security stack.
          </p>
        </div>
        <Badge
          variant="outline"
          className="border-indigo-500/30 text-indigo-400 bg-indigo-500/5 px-4 py-1"
        >
          PROFILE: HIGH-AVAILABILITY ICS
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {capabilities.map((cap, idx) => (
          <Card
            key={idx}
            className="bg-slate-900/40 border-white/5 backdrop-blur-md hover:border-indigo-500/30 transition-all"
          >
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 text-indigo-400">
                <cap.icon className="h-6 w-6" />
              </div>
              <div>
                <CardTitle>{cap.title}</CardTitle>
                <CardDescription>{cap.description}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Operational Status</span>
                  <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                    {cap.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    Active Monitoring Layers
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {cap.metrics.map((m, i) => (
                      <Badge
                        key={i}
                        variant="secondary"
                        className="bg-white/5 text-[10px] font-normal border-white/5"
                      >
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
