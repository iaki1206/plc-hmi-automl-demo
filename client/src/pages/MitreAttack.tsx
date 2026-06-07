import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShieldAlert,
  Download,
  Search,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Zap,
  Network,
  Bug,
  Database,
} from "lucide-react";

// ─── MITRE ATT&CK for ICS Tactic Definitions ─────────────────────────────────
const TACTICS = [
  {
    id: "TA0108",
    name: "Initial Access",
    color: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/20",
  },
  {
    id: "TA0104",
    name: "Execution",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
  },
  {
    id: "TA0110",
    name: "Persistence",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/20",
  },
  {
    id: "TA0111",
    name: "Privilege Escalation",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
  {
    id: "TA0103",
    name: "Evasion",
    color: "text-lime-400",
    bg: "bg-lime-500/10",
    border: "border-lime-500/20",
  },
  {
    id: "TA0102",
    name: "Discovery",
    color: "text-green-400",
    bg: "bg-green-500/10",
    border: "border-green-500/20",
  },
  {
    id: "TA0109",
    name: "Lateral Movement",
    color: "text-teal-400",
    bg: "bg-teal-500/10",
    border: "border-teal-500/20",
  },
  {
    id: "TA0100",
    name: "Collection",
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/20",
  },
  {
    id: "TA0101",
    name: "Command & Control",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
  },
  {
    id: "TA0107",
    name: "Inhibit Response",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    border: "border-violet-500/20",
  },
  {
    id: "TA0106",
    name: "Impair Process Control",
    color: "text-purple-400",
    bg: "bg-purple-500/10",
    border: "border-purple-500/20",
  },
  {
    id: "TA0105",
    name: "Impact",
    color: "text-pink-400",
    bg: "bg-pink-500/10",
    border: "border-pink-500/20",
  },
];

// ─── Technique Definitions ────────────────────────────────────────────────────
interface Technique {
  id: string;
  name: string;
  tactic: string;
  tacticId: string;
  description: string;
  mitigation: string;
  detection: string;
  url: string;
}

const TECHNIQUES: Technique[] = [
  // Modbus Write Coil
  {
    id: "T0836",
    name: "Modify Parameter",
    tactic: "Impair Process Control",
    tacticId: "TA0106",
    description:
      "Adversaries may modify parameters used to instruct industrial control system devices. These parameters may control the speed, pressure, or other operational values of a physical process. Modbus Write Coil/Register commands can alter setpoints, output coils, or holding registers on PLCs without authentication.",
    mitigation:
      "Implement application-layer filtering on Modbus traffic. Enforce read-only access for monitoring systems. Deploy OT-aware IDS (e.g., Claroty, Dragos) to alert on unexpected write commands.",
    detection:
      "Monitor Modbus function codes 05 (Write Single Coil) and 06 (Write Single Register). Baseline normal write frequency and alert on deviations. SentinelGuard AutoML RF model achieves AUC=0.9453 detecting anomalous Modbus write patterns.",
    url: "https://attack.mitre.org/techniques/T0836/",
  },
  {
    id: "T0855",
    name: "Unauthorized Command Message",
    tactic: "Impair Process Control",
    tacticId: "TA0106",
    description:
      "Adversaries may send unauthorized command messages to instruct control system assets to perform actions outside of their intended function. Modbus Write Coil exploits the lack of authentication in the Modbus/TCP protocol to inject arbitrary commands to field devices.",
    mitigation:
      "Deploy Modbus protocol whitelisting. Use encrypted tunnels (TLS) for Modbus/TCP. Implement device-level authentication via IEC 62351.",
    detection:
      "Alert on Modbus commands from unexpected source IPs. Monitor for commands targeting safety-critical coil addresses. Correlate with physical process deviations.",
    url: "https://attack.mitre.org/techniques/T0855/",
  },
  // DoS Attack
  {
    id: "T0814",
    name: "Denial of Service",
    tactic: "Inhibit Response",
    tacticId: "TA0107",
    description:
      "Adversaries may perform Denial-of-Service (DoS) attacks to disrupt the availability of control system devices. Flooding a PLC or HMI with malformed or excessive Modbus/TCP packets can exhaust processing resources, preventing legitimate SCADA polling and operator visibility.",
    mitigation:
      "Rate-limit incoming connections to control system devices. Implement network segmentation (IEC 62443 Zone/Conduit model). Deploy redundant communication paths.",
    detection:
      "Monitor packet rates on OT network segments. Alert on connection floods to PLC ports (502/TCP). SentinelGuard traffic analysis detects abnormal packet volume spikes.",
    url: "https://attack.mitre.org/techniques/T0814/",
  },
  {
    id: "T0816",
    name: "Device Restart/Shutdown",
    tactic: "Inhibit Response",
    tacticId: "TA0107",
    description:
      "Adversaries may forcibly restart or shutdown a device in an ICS environment to disrupt and potentially manipulate its control processes. A sustained DoS attack can trigger watchdog timer resets or force a PLC into fault/stop mode, halting the controlled process.",
    mitigation:
      "Configure PLCs with watchdog timers and safe-state fallback logic. Restrict diagnostic and restart commands to authorised engineering workstations.",
    detection:
      "Monitor PLC status registers for unexpected STOP/FAULT transitions. Alert on watchdog timer resets correlated with network anomalies.",
    url: "https://attack.mitre.org/techniques/T0816/",
  },
  // MITM Attack
  {
    id: "T0830",
    name: "Man in the Middle",
    tactic: "Collection",
    tacticId: "TA0100",
    description:
      "Adversaries with privileged network access may seek to modify network traffic in real time. A MITM attack on OT networks allows the adversary to intercept and manipulate Modbus/DNP3 traffic between HMI and PLC, potentially injecting false sensor readings or suppressing alarms.",
    mitigation:
      "Implement network-level encryption (TLS/DTLS) for all OT communications. Use static ARP entries or 802.1X port authentication to prevent ARP spoofing. Deploy network monitoring to detect ARP cache poisoning.",
    detection:
      "Monitor for ARP spoofing indicators (duplicate IP-MAC mappings). Alert on unexpected changes in network topology. SentinelGuard DCS Topology Viewer highlights nodes with active incidents.",
    url: "https://attack.mitre.org/techniques/T0830/",
  },
  {
    id: "T0869",
    name: "Standard Application Layer Protocol",
    tactic: "Command & Control",
    tacticId: "TA0101",
    description:
      "Adversaries may communicate using application layer protocols associated with ICS/SCADA systems (Modbus, DNP3, EtherNet/IP) to avoid detection. A MITM attacker can relay and modify legitimate protocol traffic, using the trusted protocol as a covert channel for command injection.",
    mitigation:
      "Deploy OT-aware deep packet inspection (DPI) firewalls. Implement protocol anomaly detection to identify malformed or out-of-sequence messages.",
    detection:
      "Baseline normal Modbus/DNP3 transaction sequences. Alert on out-of-sequence function codes or unexpected response delays. Correlate with process historian deviations.",
    url: "https://attack.mitre.org/techniques/T0869/",
  },
  // Ladder Logic Bomb
  {
    id: "T0873",
    name: "Project File Infection",
    tactic: "Persistence",
    tacticId: "TA0110",
    description:
      "Adversaries may attempt to infect project files with malicious code. Ladder Logic Bombs embed malicious rungs within legitimate PLC programs that activate under specific conditions (e.g., a counter reaching a threshold or a specific date/time), causing unintended process behaviour.",
    mitigation:
      "Implement code signing and integrity verification for PLC project files. Restrict engineering workstation access. Maintain offline backups of verified PLC programs. Use change management procedures for all PLC modifications.",
    detection:
      "Perform regular integrity checks of PLC programs against known-good baselines. Monitor for unauthorised connections from engineering workstations. Alert on unexpected PLC program download events.",
    url: "https://attack.mitre.org/techniques/T0873/",
  },
  {
    id: "T0839",
    name: "Module Firmware",
    tactic: "Persistence",
    tacticId: "TA0110",
    description:
      "Adversaries may install malicious or vulnerable firmware on field devices. A Ladder Logic Bomb may be accompanied by firmware modification to ensure persistence across PLC restarts and to hide the malicious logic from standard diagnostic tools.",
    mitigation:
      "Verify firmware integrity using cryptographic hashes before deployment. Restrict firmware update capabilities to authorised personnel. Monitor for unexpected firmware version changes.",
    detection:
      "Maintain a firmware inventory and alert on version changes. Monitor engineering workstation connections to PLCs. Use hardware security modules (HSMs) for firmware signing.",
    url: "https://attack.mitre.org/techniques/T0839/",
  },
];

// ─── Attack Scenario Definitions ─────────────────────────────────────────────
interface AttackScenario {
  name: string;
  icon: React.ReactNode;
  severity: "Critical" | "High" | "Medium";
  protocol: string;
  techniqueIds: string[];
  description: string;
  color: string;
  bgColor: string;
}

const ATTACK_SCENARIOS: AttackScenario[] = [
  {
    name: "Modbus Write Coil",
    icon: <Zap className="h-5 w-5" />,
    severity: "Critical",
    protocol: "Modbus/TCP",
    techniqueIds: ["T0836", "T0855"],
    description:
      "Unauthorised write commands to PLC coils/registers via Modbus/TCP (port 502). Exploits lack of authentication in legacy Modbus protocol to alter process setpoints.",
    color: "text-red-400",
    bgColor: "bg-red-500/10",
  },
  {
    name: "DoS Attack",
    icon: <AlertTriangle className="h-5 w-5" />,
    severity: "High",
    protocol: "TCP/IP Flood",
    techniqueIds: ["T0814", "T0816"],
    description:
      "Packet flooding attack targeting PLC/HMI communication interfaces. Exhausts device resources, disrupts SCADA polling, and may trigger watchdog resets causing process shutdown.",
    color: "text-orange-400",
    bgColor: "bg-orange-500/10",
  },
  {
    name: "MITM Attack",
    icon: <Network className="h-5 w-5" />,
    severity: "Critical",
    protocol: "ARP Spoofing",
    techniqueIds: ["T0830", "T0869"],
    description:
      "ARP cache poisoning to intercept and manipulate OT network traffic between HMI and PLC. Enables injection of false sensor readings and suppression of safety alarms.",
    color: "text-purple-400",
    bgColor: "bg-purple-500/10",
  },
  {
    name: "Ladder Logic Bomb",
    icon: <Bug className="h-5 w-5" />,
    severity: "Critical",
    protocol: "PLC Programming",
    techniqueIds: ["T0873", "T0839"],
    description:
      "Malicious logic embedded within legitimate PLC programs that activates under specific conditions. Achieves persistent access and can cause physical process damage while evading standard monitoring.",
    color: "text-pink-400",
    bgColor: "bg-pink-500/10",
  },
];

const SEVERITY_COLORS: Record<string, string> = {
  Critical: "bg-red-500/20 text-red-400 border-red-500/30",
  High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function MitreAttack() {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedScenario, setExpandedScenario] = useState<string | null>(
    "Modbus Write Coil"
  );
  const [selectedTactic, setSelectedTactic] = useState<string | null>(null);

  // Filter techniques by search query and selected tactic
  const filteredTechniques = TECHNIQUES.filter(t => {
    const matchesSearch =
      !searchQuery ||
      t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.tactic.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTactic = !selectedTactic || t.tacticId === selectedTactic;
    return matchesSearch && matchesTactic;
  });

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      "Attack Scenario",
      "Severity",
      "Protocol",
      "Technique ID",
      "Technique Name",
      "Tactic",
      "Tactic ID",
      "Description",
      "Mitigation",
      "Detection",
      "MITRE URL",
    ];
    const rows: string[][] = [];
    ATTACK_SCENARIOS.forEach(scenario => {
      scenario.techniqueIds.forEach(tid => {
        const tech = TECHNIQUES.find(t => t.id === tid);
        if (!tech) return;
        rows.push([
          scenario.name,
          scenario.severity,
          scenario.protocol,
          tech.id,
          tech.name,
          tech.tactic,
          tech.tacticId,
          tech.description.replace(/,/g, ";"),
          tech.mitigation.replace(/,/g, ";"),
          tech.detection.replace(/,/g, ";"),
          tech.url,
        ]);
      });
    });
    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sentinelguard_mitre_ics_mapping_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getTacticInfo = (tacticId: string) =>
    TACTICS.find(t => t.id === tacticId);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <ShieldAlert className="h-8 w-8 text-primary" />
            MITRE ATT&amp;CK for ICS
          </h1>
          <p className="text-muted-foreground mt-1">
            Mapping of simulated ICS/OT attack scenarios to MITRE ATT&amp;CK for
            ICS techniques (v15). Reference framework for dissertation threat
            modelling and IEC 62443 gap analysis.
          </p>
        </div>
        <Button
          onClick={handleExportCSV}
          variant="outline"
          className="gap-2 shrink-0"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Attack Scenarios",
            value: ATTACK_SCENARIOS.length,
            color: "text-primary",
          },
          {
            label: "Techniques Mapped",
            value: TECHNIQUES.length,
            color: "text-emerald-400",
          },
          {
            label: "Tactics Covered",
            value: new Set(TECHNIQUES.map(t => t.tacticId)).size,
            color: "text-purple-400",
          },
          {
            label: "Critical Scenarios",
            value: ATTACK_SCENARIOS.filter(s => s.severity === "Critical")
              .length,
            color: "text-red-400",
          },
        ].map(stat => (
          <Card
            key={stat.label}
            className="bg-card/50 backdrop-blur-sm border-primary/20"
          >
            <CardContent className="p-4 text-center">
              <p className={`text-3xl font-bold font-display ${stat.color}`}>
                {stat.value}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tactic Navigator */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tactic Navigator</CardTitle>
          <CardDescription>
            Click a tactic to filter techniques. Based on MITRE ATT&amp;CK for
            ICS v15.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedTactic(null)}
              className={`px-3 py-1 text-xs font-medium rounded-full transition-colors border ${
                selectedTactic === null
                  ? "bg-primary/20 text-primary border-primary/30"
                  : "bg-card hover:bg-muted text-muted-foreground border-border"
              }`}
            >
              All Tactics
            </button>
            {TACTICS.map(tactic => (
              <button
                key={tactic.id}
                onClick={() => setSelectedTactic(tactic.id)}
                className={`px-3 py-1 text-xs font-medium rounded-full transition-colors border ${
                  selectedTactic === tactic.id
                    ? `${tactic.bg} ${tactic.color} ${tactic.border}`
                    : "bg-card hover:bg-muted text-muted-foreground border-border"
                }`}
              >
                {tactic.name}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scenarios */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-xl font-display font-semibold flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Attack Scenarios
          </h2>
          <div className="space-y-3">
            {ATTACK_SCENARIOS.map(scenario => (
              <Card
                key={scenario.name}
                className={`cursor-pointer transition-all border ${
                  expandedScenario === scenario.name
                    ? `bg-card shadow-lg shadow-${scenario.color.split("-")[1]}-500/10 border-${scenario.color.split("-")[1]}-500/30`
                    : "bg-card/50 hover:bg-card border-border/50"
                }`}
                onClick={() =>
                  setExpandedScenario(
                    expandedScenario === scenario.name ? null : scenario.name
                  )
                }
              >
                <CardHeader className="p-4 pb-2">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div
                        className={`p-1.5 rounded-md ${scenario.bgColor} ${scenario.color}`}
                      >
                        {scenario.icon}
                      </div>
                      <CardTitle className="text-base">
                        {scenario.name}
                      </CardTitle>
                    </div>
                    {expandedScenario === scenario.name ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </CardHeader>
                {expandedScenario === scenario.name && (
                  <CardContent className="p-4 pt-2 space-y-3 animate-in slide-in-from-top-2 duration-200">
                    <div className="flex gap-2">
                      <Badge
                        variant="outline"
                        className={SEVERITY_COLORS[scenario.severity]}
                      >
                        {scenario.severity}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-xs">
                        {scenario.protocol}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {scenario.description}
                    </p>
                    <div className="pt-2">
                      <p className="text-xs font-semibold mb-2">
                        Mapped Techniques:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {scenario.techniqueIds.map(tid => {
                          const tech = TECHNIQUES.find(t => t.id === tid);
                          return tech ? (
                            <Badge
                              key={tid}
                              variant="secondary"
                              className="text-[10px] font-mono"
                            >
                              {tid}: {tech.name}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </div>

        {/* Techniques List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-end">
            <h2 className="text-xl font-display font-semibold flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              Techniques Mapping
            </h2>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search techniques..."
                className="pl-9 bg-card/50 border-primary/20"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-4">
            {filteredTechniques.length === 0 ? (
              <Card className="bg-card/50 border-dashed border-muted-foreground/30">
                <CardContent className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
                  <Search className="h-8 w-8 mb-2 opacity-20" />
                  <p>No techniques found matching your criteria.</p>
                </CardContent>
              </Card>
            ) : (
              filteredTechniques.map(tech => {
                const tacticInfo = getTacticInfo(tech.tacticId);
                return (
                  <Card
                    key={tech.id}
                    className="bg-card/50 backdrop-blur-sm border-border overflow-hidden"
                  >
                    <div
                      className={`h-1 w-full ${tacticInfo?.bg.replace("/10", "/50") || "bg-primary/50"}`}
                    />
                    <CardHeader className="p-4 pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge
                              variant="outline"
                              className="font-mono text-xs border-primary/30 text-primary"
                            >
                              {tech.id}
                            </Badge>
                            {tacticInfo && (
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${tacticInfo.color} ${tacticInfo.border} ${tacticInfo.bg}`}
                              >
                                {tech.tacticId}: {tacticInfo.name}
                              </Badge>
                            )}
                          </div>
                          <CardTitle className="text-lg">{tech.name}</CardTitle>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          asChild
                        >
                          <a
                            href={tech.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-4 w-4 text-muted-foreground" />
                          </a>
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-2 space-y-4">
                      <div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {tech.description}
                        </p>
                      </div>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="bg-emerald-500/5 p-3 rounded-md border border-emerald-500/10">
                          <p className="text-xs font-semibold text-emerald-500 mb-1 flex items-center gap-1">
                            <ShieldAlert className="h-3 w-3" /> Mitigation
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tech.mitigation}
                          </p>
                        </div>
                        <div className="bg-blue-500/5 p-3 rounded-md border border-blue-500/10">
                          <p className="text-xs font-semibold text-blue-400 mb-1 flex items-center gap-1">
                            <Search className="h-3 w-3" /> Detection
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tech.detection}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
