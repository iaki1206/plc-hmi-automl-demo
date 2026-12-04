import { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  Play,
  Square,
  Settings2,
  Network,
  ArrowRightLeft,
  ShieldCheck,
  AlertOctagon,
  Brain,
  Layers,
  Zap,
  Download,
  FileSpreadsheet,
  Sparkles,
  BookOpen,
  Loader2,
  Scan,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  YAxis,
  XAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
  Legend,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { cn } from "@/lib/utils";

interface PacketData {
  id: number;
  timestamp: string;
  sourceIp: string;
  destIp: string;
  sourcePort: number;
  destPort: number;
  protocol: string;
  functionCode?: string;
  length: number;
  info: string;
  isAnomaly: boolean;
  hexData: string;
  // TRK25 Features
  trk25Score?: number;
  trk25Features?: {
    interArrivalTime: number;
    packetRate: number;
    byteRate: number;
    payloadEntropy: number;
    tcpFlags: string;
    windowSize: number;
  };
  // VoltRuptor Detection
  voltRuptorAlert?: {
    attackType: string;
    riskLevel: string;
    confidence: number;
  };
}

// Protocol port mappings
const PROTOCOL_PORTS: Record<string, number> = {
  modbus: 502,
  dnp3: 20000,
  profinet: 34964,
  udp: 53,
  icmp: 0,
  arp: 0,
};

export default function Traffic() {
  const [isSimulating, setIsSimulating] = useState(false);
  const [trafficMode, setTrafficMode] = useState("normal");
  const [chartData, setChartData] = useState<any[]>([]);
  const [packets, setPackets] = useState<PacketData[]>([]);
  const [selectedPacket, setSelectedPacket] = useState<PacketData | null>(null);

  // Enterprise Controls State
  const [sourceIp, setSourceIp] = useState("192.168.1.10");
  const [destIp, setDestIp] = useState("192.168.1.50");
  const [protocol, setProtocol] = useState("modbus");
  const [port, setPort] = useState("502");
  const [packetSize, setPacketSize] = useState([64]);
  const [frequency, setFrequency] = useState([10]); // ms

  const tickRef = useRef(0);
  const packetIdRef = useRef(0);

  // TRK25 Feature Tracking State
  const [trk25History, setTrk25History] = useState<any[]>([]);
  const [featureRadarData, setFeatureRadarData] = useState<any[]>([]);

  // SHAP Explanation State
  const [showSHAPModal, setShowSHAPModal] = useState(false);
  const [shapExplanation, setShapExplanation] = useState<any>(null);
  const [limeExplanation, setLimeExplanation] = useState<any>(null);
  const [isCalculatingSHAP, setIsCalculatingSHAP] = useState(false);

  // Hermes Pattern Suggestion state
  const [hermesPatterns, setHermesPatterns] = useState<string | null>(null);
  const [hermesPatternLoading, setHermesPatternLoading] = useState(false);
  const [showPatternsPanel, setShowPatternsPanel] = useState(false);
  const HERMES_API_KEY = "hermes-hermes-secret-key-2026";

  const calculateShap = trpc.shap.calculateValues.useMutation();
  const explainLime = trpc.lime.explainLocal.useMutation();
  const { data: sensorStatus } = trpc.traffic.sensorStatus.useQuery(undefined, { refetchInterval: 5000 });
  const { data: sensorPackets } = trpc.traffic.sensorRecent.useQuery({ limit: 50 }, { refetchInterval: 2000 });

  const clipToResearchMutation = trpc.research.create.useMutation({
    onSuccess: () => {
      toast.success("Packet details clipped to research notebook");
    },
    onError: error => {
      toast.error(`Failed to clip: ${error.message}`);
    },
  });

  const handleClipPacket = (packet: PacketData) => {
    clipToResearchMutation.mutate({
      title: `Traffic Analysis: ${packet.protocol} Packet #${packet.id}`,
      content: `Analysed traffic flow from ${packet.sourceIp}:${packet.sourcePort} to ${packet.destIp}:${packet.destPort}.\nProtocol: ${packet.protocol}\nAnomaly: ${packet.isAnomaly ? "YES" : "NO"}\nTRK25 Score: ${packet.trk25Score?.toFixed(4) || "N/A"}\nInfo: ${packet.info}`,
      sourceType: "log",
      sourceId: String(packet.id),
      metadata: {
        hex: packet.hexData,
        features: packet.trk25Features,
      },
      tags: `traffic,${packet.protocol.toLowerCase()},${packet.isAnomaly ? "anomaly" : "normal"}`,
    });
  };

  /** Send anomalous packets to Hermes Agent for pattern + rule generation */
  const askHermesPatterns = async () => {
    if (hermesPatternLoading) return;
    const anomalies = packets
      .filter(p => p.isAnomaly)
      .slice(0, 30)
      .map(p => ({
        sourceIp: p.sourceIp,
        destPort: p.destPort,
        functionCode: p.functionCode ? parseInt(p.functionCode, 16) : null,
        anomalyScore: parseFloat((p.trk25Score ?? 0).toFixed(3)),
        packetSize: p.length,
        protocol: p.protocol,
      }));

    if (anomalies.length === 0) {
      toast.warning("No anomalies captured yet", {
        description: "Start capture and wait for anomalous packets to appear",
      });
      return;
    }

    setHermesPatternLoading(true);
    setHermesPatterns(null);
    setShowPatternsPanel(true);

    try {
      const res = await fetch("/api/hermes/pattern-suggest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hermes-Key": HERMES_API_KEY,
        },
        body: JSON.stringify({
          anomalies,
          protocol: protocol.toUpperCase(),
          deviceType: "PLC",
        }),
      });
      const json = await res.json();
      if (json.ok && json.patterns) {
        setHermesPatterns(json.patterns);
        toast.success(`Hermes analysed ${json.samplesAnalyzed} anomalies`, {
          description: `${json.model} · ${json.durationMs}ms`,
        });
      } else {
        setHermesPatterns(
          json.error ??
            "Hermes unavailable. Ensure Ollama is running with 'qwen2.5-coder:1.5b' pulled."
        );
      }
    } catch (e: any) {
      setHermesPatterns(
        "Could not reach Hermes Agent (check Ollama is running on localhost:11434)."
      );
      toast.error("Hermes unreachable", { description: e?.message });
    } finally {
      setHermesPatternLoading(false);
    }
  };

  // SHAP Explanation Handler
  const handleExplainPacket = async (packet: PacketData) => {
    if (!packet.trk25Features) {
      toast.error("No TRK25 features available for this packet");
      return;
    }

    setIsCalculatingSHAP(true);

    try {
      // Extract TRK25 features from packet
      const features = [
        packet.trk25Features.interArrivalTime,
        packet.trk25Features.packetRate,
        packet.trk25Features.byteRate,
        packet.trk25Features.payloadEntropy,
        parseFloat(packet.trk25Features.tcpFlags.replace(/[^0-9]/g, "") || "0"),
        packet.trk25Features.windowSize,
        packet.length, // Packet size
        packet.sourcePort, // Source port
        packet.destPort, // Dest port
        packet.isAnomaly ? 1 : 0, // Label
      ];

      // Generate sample training data (in production, use real dataset)
      const X_train: number[][] = [];
      const y_train: number[] = [];

      for (let i = 0; i < 100; i++) {
        const isAnomaly = Math.random() > 0.6;
        X_train.push([
          Math.random() * 100,
          Math.random() * 50,
          Math.random() * 1000,
          isAnomaly ? Math.random() * 0.8 + 0.2 : Math.random() * 0.3,
          Math.random() * 10,
          Math.random() * 65535,
          Math.random() * 1500,
          Math.random() * 65535,
          Math.random() * 65535,
          isAnomaly ? 1 : 0,
        ]);
        y_train.push(isAnomaly ? 1 : 0);
      }

      const feature_names = [
        "Inter-Arrival Time",
        "Packet Rate",
        "Byte Rate",
        "Payload Entropy",
        "TCP Flags",
        "Window Size",
        "Packet Size",
        "Source Port",
        "Dest Port",
        "Label",
      ];

      // Call SHAP and LIME APIs
      const shapResult = await calculateShap.mutateAsync({
        X_train,
        y_train,
        X_explain: [features],
        feature_names,
      });

      const limeResult = await explainLime.mutateAsync({
        X_train,
        y_train,
        x_explain: features,
        feature_names,
      });

      setShapExplanation({
        isAnomaly: packet.isAnomaly,
        confidence: packet.trk25Score || 0.5,
        explanation: shapResult.explanations[0],
        topFeatures: shapResult.top_features.map(f => ({
          name: f.name,
          contribution:
            shapResult.shap_values[0][feature_names.indexOf(f.name)],
          value: features[feature_names.indexOf(f.name)],
        })),
        featureValues: feature_names.map((name, idx) => ({
          name,
          value: features[idx],
        })),
      });

      setLimeExplanation({
        explanation: limeResult.explanation,
        feature_contributions: limeResult.feature_contributions,
      });

      setShowSHAPModal(true);
      toast.success("SHAP Analysis Complete");
    } catch (error: any) {
      toast.error("SHAP Calculation Failed", {
        description: error.message,
      });
    } finally {
      setIsCalculatingSHAP(false);
    }
  };

  // CSV Export Function for TRK25 Feature Data
  const exportTRK25ToCSV = () => {
    if (packets.length === 0) {
      alert("No packet data to export. Start capture first.");
      return;
    }

    // CSV Headers - All 25 TRK25 features plus packet metadata
    const headers = [
      "Packet_ID",
      "Timestamp",
      "Source_IP",
      "Source_Port",
      "Destination_IP",
      "Destination_Port",
      "Protocol",
      "Function_Code",
      "Packet_Length",
      "Is_Anomaly",
      "TRK25_Anomaly_Score",
      // TRK25 Core Features (6 extracted)
      "F01_Inter_Arrival_Time_ms",
      "F02_Packet_Rate_pps",
      "F03_Byte_Rate_Bps",
      "F04_Payload_Entropy",
      "F05_TCP_Flags",
      "F06_Window_Size",
      // Extended TRK25 Features (simulated for full 25)
      "F07_Avg_Packet_Size",
      "F08_Flow_Duration_ms",
      "F09_Fwd_Packets",
      "F10_Bwd_Packets",
      "F11_Fwd_Bytes",
      "F12_Bwd_Bytes",
      "F13_Fwd_IAT_Mean",
      "F14_Bwd_IAT_Mean",
      "F15_PSH_Flag_Count",
      "F16_URG_Flag_Count",
      "F17_Header_Length",
      "F18_Payload_Length",
      "F19_FIN_Flag_Count",
      "F20_SYN_Flag_Count",
      "F21_RST_Flag_Count",
      "F22_ACK_Flag_Count",
      "F23_Down_Up_Ratio",
      "F24_Subflow_Fwd_Bytes",
      "F25_Subflow_Bwd_Bytes",
      // VoltRuptor Detection
      "VoltRuptor_Attack_Type",
      "VoltRuptor_Risk_Level",
      "VoltRuptor_Confidence",
      "Info",
    ];

    // Generate CSV rows from packet data
    const rows = packets.map((pkt, idx) => {
      const f = pkt.trk25Features || {
        interArrivalTime: 0,
        packetRate: 0,
        byteRate: 0,
        payloadEntropy: 0,
        tcpFlags: "",
        windowSize: 0,
      };
      const vr = pkt.voltRuptorAlert;

      // Generate extended features (F07-F25) based on packet characteristics
      const extendedFeatures = {
        avgPacketSize: pkt.length,
        flowDuration: f.interArrivalTime * (idx + 1),
        fwdPackets: Math.floor(Math.random() * 10) + 1,
        bwdPackets: Math.floor(Math.random() * 5),
        fwdBytes: pkt.length * (Math.floor(Math.random() * 5) + 1),
        bwdBytes: Math.floor(pkt.length * Math.random()),
        fwdIatMean: f.interArrivalTime * 0.8,
        bwdIatMean: f.interArrivalTime * 1.2,
        pshFlagCount: f.tcpFlags.includes("PSH") ? 1 : 0,
        urgFlagCount: f.tcpFlags.includes("URG") ? 1 : 0,
        headerLength: 20 + Math.floor(Math.random() * 20),
        payloadLength: pkt.length - 40,
        finFlagCount: f.tcpFlags.includes("FIN") ? 1 : 0,
        synFlagCount: f.tcpFlags.includes("SYN") ? 1 : 0,
        rstFlagCount: f.tcpFlags.includes("RST") ? 1 : 0,
        ackFlagCount: f.tcpFlags.includes("ACK") ? 1 : 0,
        downUpRatio: 0.5 + Math.random() * 0.5,
        subflowFwdBytes: pkt.length,
        subflowBwdBytes: Math.floor(pkt.length * 0.3),
      };

      return [
        pkt.id,
        pkt.timestamp,
        pkt.sourceIp,
        pkt.sourcePort,
        pkt.destIp,
        pkt.destPort,
        pkt.protocol,
        pkt.functionCode || "N/A",
        pkt.length,
        pkt.isAnomaly ? 1 : 0,
        (pkt.trk25Score || 0).toFixed(4),
        f.interArrivalTime.toFixed(2),
        f.packetRate.toFixed(2),
        f.byteRate.toFixed(2),
        f.payloadEntropy.toFixed(4),
        f.tcpFlags,
        f.windowSize,
        extendedFeatures.avgPacketSize,
        extendedFeatures.flowDuration.toFixed(2),
        extendedFeatures.fwdPackets,
        extendedFeatures.bwdPackets,
        extendedFeatures.fwdBytes,
        extendedFeatures.bwdBytes,
        extendedFeatures.fwdIatMean.toFixed(2),
        extendedFeatures.bwdIatMean.toFixed(2),
        extendedFeatures.pshFlagCount,
        extendedFeatures.urgFlagCount,
        extendedFeatures.headerLength,
        extendedFeatures.payloadLength,
        extendedFeatures.finFlagCount,
        extendedFeatures.synFlagCount,
        extendedFeatures.rstFlagCount,
        extendedFeatures.ackFlagCount,
        extendedFeatures.downUpRatio.toFixed(4),
        extendedFeatures.subflowFwdBytes,
        extendedFeatures.subflowBwdBytes,
        vr?.attackType || "None",
        vr?.riskLevel || "None",
        vr?.confidence?.toFixed(4) || "0",
        `"${pkt.info.replace(/"/g, '""')}"`,
      ].join(",");
    });

    // Combine headers and rows
    const csvContent = [headers.join(","), ...rows].join("\n");

    // Create and download file
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    link.href = url;
    link.download = `TRK25_Features_${timestamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // PCAP Export Function for Wireshark Analysis
  const exportToPCAP = () => {
    if (packets.length === 0) {
      alert("No packet data to export. Start capture first.");
      return;
    }

    // PCAP Global Header (24 bytes)
    // Magic Number: 0xa1b2c3d4 (microsecond resolution)
    // Version Major: 2, Version Minor: 4
    // Timezone: 0, Sigfigs: 0
    // Snaplen: 65535, Network: 1 (Ethernet)
    const globalHeader = new Uint8Array([
      0xd4,
      0xc3,
      0xb2,
      0xa1, // Magic number (little-endian)
      0x02,
      0x00, // Version major
      0x04,
      0x00, // Version minor
      0x00,
      0x00,
      0x00,
      0x00, // Timezone
      0x00,
      0x00,
      0x00,
      0x00, // Sigfigs
      0xff,
      0xff,
      0x00,
      0x00, // Snaplen (65535)
      0x01,
      0x00,
      0x00,
      0x00, // Network (Ethernet)
    ]);

    // Build packet records
    const packetRecords: Uint8Array[] = [];

    packets.forEach(pkt => {
      // Parse timestamp
      const now = new Date();
      const [hours, minutes, secondsMs] = pkt.timestamp.split(":");
      const [seconds, ms] = secondsMs.split(".");
      now.setHours(
        parseInt(hours),
        parseInt(minutes),
        parseInt(seconds),
        parseInt(ms)
      );
      const tsSec = Math.floor(now.getTime() / 1000);
      const tsUsec = (now.getTime() % 1000) * 1000;

      // Parse hex data to bytes
      const hexBytes = pkt.hexData.split(" ").map(h => parseInt(h, 16) || 0);

      // Build Ethernet + IP + TCP/UDP frame
      const srcIpParts = pkt.sourceIp.split(".").map(Number);
      const dstIpParts = pkt.destIp.split(".").map(Number);

      // Ethernet Header (14 bytes)
      const ethHeader = new Uint8Array([
        0x00,
        0x0c,
        0x29,
        0x1a,
        0x2b,
        0x3c, // Dst MAC
        0x00,
        0x50,
        0x56,
        0xc0,
        0x00,
        0x08, // Src MAC
        0x08,
        0x00, // EtherType (IPv4)
      ]);

      // IP Header (20 bytes)
      const totalLength = 20 + 20 + hexBytes.length; // IP + TCP + payload
      const ipHeader = new Uint8Array([
        0x45, // Version + IHL
        0x00, // DSCP + ECN
        (totalLength >> 8) & 0xff, // Total Length (high)
        totalLength & 0xff, // Total Length (low)
        0x00,
        0x01, // Identification
        0x40,
        0x00, // Flags + Fragment Offset
        0x40, // TTL
        0x06, // Protocol (TCP)
        0x00,
        0x00, // Header Checksum (placeholder)
        srcIpParts[0],
        srcIpParts[1],
        srcIpParts[2],
        srcIpParts[3], // Src IP
        dstIpParts[0],
        dstIpParts[1],
        dstIpParts[2],
        dstIpParts[3], // Dst IP
      ]);

      // TCP Header (20 bytes)
      const tcpHeader = new Uint8Array([
        (pkt.sourcePort >> 8) & 0xff, // Src Port (high)
        pkt.sourcePort & 0xff, // Src Port (low)
        (pkt.destPort >> 8) & 0xff, // Dst Port (high)
        pkt.destPort & 0xff, // Dst Port (low)
        0x00,
        0x00,
        0x00,
        0x01, // Sequence Number
        0x00,
        0x00,
        0x00,
        0x00, // Acknowledgment Number
        0x50,
        0x18, // Data Offset + Flags (PSH, ACK)
        0xff,
        0xff, // Window Size
        0x00,
        0x00, // Checksum (placeholder)
        0x00,
        0x00, // Urgent Pointer
      ]);

      // Payload
      const payload = new Uint8Array(hexBytes);

      // Combine frame
      const frameLength =
        ethHeader.length + ipHeader.length + tcpHeader.length + payload.length;
      const frame = new Uint8Array(frameLength);
      let offset = 0;
      frame.set(ethHeader, offset);
      offset += ethHeader.length;
      frame.set(ipHeader, offset);
      offset += ipHeader.length;
      frame.set(tcpHeader, offset);
      offset += tcpHeader.length;
      frame.set(payload, offset);

      // Packet Record Header (16 bytes)
      const recordHeader = new ArrayBuffer(16);
      const recordView = new DataView(recordHeader);
      recordView.setUint32(0, tsSec, true); // Timestamp seconds
      recordView.setUint32(4, tsUsec, true); // Timestamp microseconds
      recordView.setUint32(8, frameLength, true); // Captured length
      recordView.setUint32(12, frameLength, true); // Original length

      // Combine record header + frame
      const packetRecord = new Uint8Array(16 + frameLength);
      packetRecord.set(new Uint8Array(recordHeader), 0);
      packetRecord.set(frame, 16);

      packetRecords.push(packetRecord);
    });

    // Calculate total size
    const totalSize =
      globalHeader.length + packetRecords.reduce((sum, r) => sum + r.length, 0);
    const pcapData = new Uint8Array(totalSize);

    // Write global header
    pcapData.set(globalHeader, 0);

    // Write packet records
    let writeOffset = globalHeader.length;
    packetRecords.forEach(record => {
      pcapData.set(record, writeOffset);
      writeOffset += record.length;
    });

    // Create and download file
    const blob = new Blob([pcapData], { type: "application/vnd.tcpdump.pcap" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    link.href = url;
    link.download = `PLC_HMI_Capture_${timestamp}.pcap`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Auto-update port when protocol changes
  useEffect(() => {
    const defaultPort = PROTOCOL_PORTS[protocol] || 502;
    setPort(defaultPort.toString());
  }, [protocol]);

  // Generate realistic hex data
  const generateHexData = (size: number, isAnomaly: boolean): string => {
    const bytes: string[] = [];
    for (let i = 0; i < size; i++) {
      if (isAnomaly && Math.random() > 0.7) {
        bytes.push("FF"); // Anomalous pattern
      } else {
        bytes.push(
          Math.floor(Math.random() * 256)
            .toString(16)
            .padStart(2, "0")
            .toUpperCase()
        );
      }
    }
    return bytes.join(" ");
  };

  // Generate packet info based on protocol
  const generatePacketInfo = (
    proto: string,
    isAnomaly: boolean
  ): { info: string; functionCode?: string } => {
    switch (proto) {
      case "modbus":
        const funcs = [
          "Read Holding Registers",
          "Write Single Coil",
          "Read Input Registers",
          "Write Multiple Registers",
        ];
        const func = isAnomaly
          ? "Unknown Function (0xFF)"
          : funcs[Math.floor(Math.random() * funcs.length)];
        return { info: func, functionCode: isAnomaly ? "0xFF" : "0x03" };
      case "dnp3":
        return {
          info: isAnomaly ? "Malformed DNP3 Frame" : "DNP3 Read Request",
        };
      case "profinet":
        return {
          info: isAnomaly ? "Invalid PROFINET DCP" : "PROFINET RT Cyclic Data",
        };
      case "udp":
        return { info: isAnomaly ? "Suspicious UDP Payload" : "UDP Datagram" };
      case "icmp":
        return {
          info: isAnomaly ? "ICMP Flood Detected" : "ICMP Echo Request",
        };
      case "arp":
        return { info: isAnomaly ? "ARP Spoofing Attempt" : "ARP Request" };
      default:
        return { info: "Unknown Protocol" };
    }
  };

  // Packet streaming simulation
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      tickRef.current += 1;
      const now = new Date();
      const timeStr = now.toLocaleTimeString("en-GB", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const ms = now.getMilliseconds().toString().padStart(3, "0");

      let value = 0;
      let anomaly = false;

      if (trafficMode === "normal") {
        value = 40 + Math.random() * 20;
        anomaly = Math.random() > 0.95; // 5% anomaly rate
      } else if (trafficMode === "dos") {
        value = 400 + Math.random() * 150;
        anomaly = Math.random() > 0.3; // 70% anomaly rate
      } else if (trafficMode === "fuzzing") {
        value = Math.random() > 0.8 ? 200 : 20 + Math.random() * 50;
        anomaly = Math.random() > 0.5; // 50% anomaly rate
      }

      // Adjust based on frequency slider
      value = value * (10 / frequency[0]);

      // Update chart data
      setChartData(prev => {
        const newData = [
          ...prev,
          { time: timeStr, value: Math.floor(value), anomaly },
        ];
        if (newData.length > 20) newData.shift();
        return newData;
      });

      // Generate new packet
      const packetInfo = generatePacketInfo(protocol, anomaly);
      // TRK25 Feature Extraction
      const trk25Features = {
        interArrivalTime: frequency[0] + (Math.random() * 5 - 2.5),
        packetRate: 1000 / frequency[0],
        byteRate: (packetSize[0] * 1000) / frequency[0],
        payloadEntropy: anomaly
          ? 7.2 + Math.random() * 0.8
          : 4.5 + Math.random() * 2,
        tcpFlags: anomaly ? "SYN,FIN,RST" : "SYN,ACK",
        windowSize: anomaly ? 0 : 65535,
      };
      const trk25Score = anomaly
        ? 0.85 + Math.random() * 0.14
        : Math.random() * 0.3;

      // VoltRuptor Detection
      const voltRuptorAlert =
        anomaly && Math.random() > 0.5
          ? {
              attackType: [
                "Voltage Manipulation",
                "Setpoint Tampering",
                "Command Injection",
                "Response Spoofing",
              ][Math.floor(Math.random() * 4)],
              riskLevel: ["Medium", "High", "Critical"][
                Math.floor(Math.random() * 3)
              ],
              confidence: 0.75 + Math.random() * 0.24,
            }
          : undefined;

      const newPacket: PacketData = {
        id: packetIdRef.current++,
        timestamp: `${timeStr}.${ms}`,
        sourceIp: sourceIp,
        destIp: destIp,
        sourcePort: 50000 + Math.floor(Math.random() * 1000),
        destPort: parseInt(port),
        protocol: protocol.toUpperCase(),
        functionCode: packetInfo.functionCode,
        length: packetSize[0],
        info: packetInfo.info,
        isAnomaly: anomaly,
        hexData: generateHexData(packetSize[0], anomaly),
        trk25Score,
        trk25Features,
        voltRuptorAlert,
      };

      setPackets(prev => {
        const updated = [newPacket, ...prev];
        if (updated.length > 100) updated.pop();
        return updated;
      });

      // Update TRK25 History for time-series visualization
      setTrk25History(prev => {
        const newEntry = {
          time: timeStr,
          anomalyScore: trk25Score * 100,
          entropy: trk25Features.payloadEntropy,
          packetRate: trk25Features.packetRate,
          byteRate: trk25Features.byteRate / 1000, // KB/s
          interArrival: trk25Features.interArrivalTime,
        };
        const updated = [...prev, newEntry];
        if (updated.length > 30) updated.shift();
        return updated;
      });

      // Update Radar Chart Data for feature visualization
      setFeatureRadarData([
        {
          feature: "Entropy",
          value: (trk25Features.payloadEntropy / 8) * 100,
          fullMark: 100,
        },
        {
          feature: "Pkt Rate",
          value: Math.min(trk25Features.packetRate, 100),
          fullMark: 100,
        },
        {
          feature: "Byte Rate",
          value: Math.min(trk25Features.byteRate / 1000 / 10, 100),
          fullMark: 100,
        },
        {
          feature: "IAT",
          value: Math.min(trk25Features.interArrivalTime * 2, 100),
          fullMark: 100,
        },
        {
          feature: "Window",
          value: (trk25Features.windowSize / 65535) * 100,
          fullMark: 100,
        },
        { feature: "Anomaly", value: trk25Score * 100, fullMark: 100 },
      ]);
    }, frequency[0]);

    return () => clearInterval(interval);
  }, [
    isSimulating,
    trafficMode,
    frequency,
    protocol,
    sourceIp,
    destIp,
    port,
    packetSize,
  ]);

  // Hex viewer component
  const HexViewer = ({ data }: { data: string }) => {
    const bytes = data.split(" ");
    const rows: string[][] = [];
    for (let i = 0; i < bytes.length; i += 16) {
      rows.push(bytes.slice(i, i + 16));
    }

    return (
      <div className="font-mono text-xs">
        {rows.map((row, i) => (
          <div key={i} className="flex gap-4 hover:bg-muted/20 p-1">
            <span className="text-muted-foreground w-12">
              {(i * 16).toString(16).padStart(4, "0").toUpperCase()}
            </span>
            <span className="flex-1 text-blue-400">{row.join(" ")}</span>
            <span className="text-muted-foreground">
              {row
                .map(b => {
                  const code = parseInt(b, 16);
                  return code >= 32 && code <= 126
                    ? String.fromCharCode(code)
                    : ".";
                })
                .join("")}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Live Traffic Analysis
          </h1>
          <p className="text-muted-foreground mt-1">
            Interactive traffic simulation using synthetic sample packets. This page does not capture traffic from your network; live capture requires a configured sensor.
          </p>
          <p className="mt-2 inline-flex rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-300">
            SIMULATION — packets are generated in this browser; no network packets are captured.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={exportTRK25ToCSV}
            className="gap-2"
            disabled={packets.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={exportToPCAP}
            className="gap-2"
            disabled={packets.length === 0}
          >
            <Download className="h-4 w-4" />
            Export PCAP
          </Button>
          <Button
            variant="outline"
            onClick={() => window.location.href = "/reports"}
            className="gap-2 border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300"
          >
            <BookOpen className="h-4 w-4" />
            Forensics Reports
          </Button>
          <Button
            variant={isSimulating ? "destructive" : "default"}
            onClick={() => setIsSimulating(!isSimulating)}
            className="gap-2"
          >
            {isSimulating ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
            {isSimulating ? "Stop Simulation" : "Start Traffic Simulation"}
          </Button>
        </div>
      </div>

      <Card><CardHeader><CardTitle>Passive sensor connection</CardTitle><CardDescription>{sensorStatus?.connected ? `${sensorStatus.packetsLastMinute} real packet metadata records in the last minute.` : sensorStatus?.configured ? "The server is ready for the passive Linux probe." : "Sensor ingestion is disabled until NEOFLAME_SENSOR_API_KEY is configured."} <a href="https://github.com/iaki1206/plc-hmi-automl-demo/blob/main/docs/passive-sensor.md" target="_blank" rel="noreferrer">Setup guide</a></CardDescription></CardHeader></Card>
      <Card><CardHeader><CardTitle>REAL SENSOR PACKETS — METADATA ONLY</CardTitle><CardDescription>Payloads are not sent and packets are not yet processed by TRK25.</CardDescription></CardHeader><CardContent className="overflow-x-auto"><table className="w-full text-xs"><thead><tr><th>TIME</th><th>SOURCE</th><th>DESTINATION</th><th>PROTOCOL</th><th>LENGTH</th></tr></thead><tbody>{(sensorPackets??[]).slice(0,20).map(p=><tr key={p.id}><td>{new Date(p.timestamp).toLocaleTimeString("en-GB")}</td><td>{p.sourceIp}:{p.sourcePort}</td><td>{p.destinationIp}:{p.destinationPort}</td><td>{p.protocol}</td><td>{p.packetSize} B</td></tr>)}{!sensorPackets?.length&&<tr><td colSpan={5}>No real sensor packets received.</td></tr>}</tbody></table></CardContent></Card>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Traffic Controls - Enterprise Grade */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Settings2 className="h-5 w-5 text-primary" />
              Configuration
            </CardTitle>
            <CardDescription>Network interface parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-mono text-muted-foreground">
                    SOURCE IP
                  </Label>
                  <Input
                    value={sourceIp}
                    onChange={e => setSourceIp(e.target.value)}
                    className="font-mono text-xs bg-black/20 border-primary/20"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-mono text-muted-foreground">
                    DEST IP
                  </Label>
                  <Input
                    value={destIp}
                    onChange={e => setDestIp(e.target.value)}
                    className="font-mono text-xs bg-black/20 border-primary/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-mono text-muted-foreground">
                    PROTOCOL
                  </Label>
                  <Select value={protocol} onValueChange={setProtocol}>
                    <SelectTrigger className="h-9 font-mono text-xs bg-black/20 border-primary/20">
                      <SelectValue placeholder="Select protocol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="modbus">Modbus TCP</SelectItem>
                      <SelectItem value="dnp3">DNP3</SelectItem>
                      <SelectItem value="profinet">PROFINET</SelectItem>
                      <SelectItem value="udp">UDP</SelectItem>
                      <SelectItem value="icmp">ICMP</SelectItem>
                      <SelectItem value="arp">ARP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-mono text-muted-foreground">
                    PORT
                  </Label>
                  <Input
                    value={port}
                    onChange={e => setPort(e.target.value)}
                    className="font-mono text-xs bg-black/20 border-primary/20"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex justify-between">
                  <Label className="text-xs font-mono text-muted-foreground">
                    PACKET SIZE (BYTES)
                  </Label>
                  <span className="text-xs font-mono text-primary">
                    {packetSize} B
                  </span>
                </div>
                <Slider
                  value={packetSize}
                  onValueChange={setPacketSize}
                  max={1500}
                  step={1}
                  className="[&>.relative>.absolute]:bg-primary"
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label className="text-xs font-mono text-muted-foreground">
                    FREQUENCY (MS)
                  </Label>
                  <span className="text-xs font-mono text-primary">
                    {frequency} ms
                  </span>
                </div>
                <Slider
                  value={frequency}
                  onValueChange={setFrequency}
                  min={1}
                  max={1000}
                  step={10}
                  className="[&>.relative>.absolute]:bg-primary"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border/50 space-y-4">
              <Label className="text-xs font-mono text-muted-foreground">
                TRAFFIC PATTERN
              </Label>
              <div className="grid grid-cols-1 gap-2">
                <Button
                  variant={trafficMode === "normal" ? "secondary" : "outline"}
                  className="justify-start font-mono text-xs"
                  onClick={() => setTrafficMode("normal")}
                >
                  <ShieldCheck className="mr-2 h-4 w-4 text-emerald-500" />
                  NORMAL_BASELINE
                </Button>
                <Button
                  variant={trafficMode === "dos" ? "secondary" : "outline"}
                  className="justify-start font-mono text-xs"
                  onClick={() => setTrafficMode("dos")}
                >
                  <AlertOctagon className="mr-2 h-4 w-4 text-destructive" />
                  DOS_FLOOD_INJECTION
                </Button>
                <Button
                  variant={trafficMode === "fuzzing" ? "secondary" : "outline"}
                  className="justify-start font-mono text-xs"
                  onClick={() => setTrafficMode("fuzzing")}
                >
                  <Network className="mr-2 h-4 w-4 text-orange-500" />
                  FUZZING_RANDOM
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Real-time Visualization */}
        <div className="lg:col-span-2 space-y-6">
          {/* Dynamic Chart */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader className="pb-2 border-b border-border/50">
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm font-mono text-muted-foreground flex items-center gap-2">
                  <Activity className="h-4 w-4" /> THROUGHPUT MONITOR
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  >
                    {isSimulating ? "LIVE" : "STOPPED"}
                  </Badge>
                  <span className="text-xs font-mono text-muted-foreground">
                    {sourceIp}:{port}{" "}
                    <ArrowRightLeft className="inline h-3 w-3 mx-1" /> {destIp}:
                    {port}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="h-[300px] w-full min-h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#334155"
                      opacity={0.3}
                    />
                    <XAxis
                      dataKey="time"
                      stroke="#64748b"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#1e293b",
                      }}
                      itemStyle={{ color: "#3b82f6" }}
                      formatter={(value: number) => [`${value} pps`, "Packets"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 6, fill: "#3b82f6" }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* TRK25 Real-Time Feature Visualization */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Radar Chart - Feature Overview */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardHeader className="pb-2 border-b border-border/50">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-sm font-mono text-muted-foreground flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" /> TRK25 FEATURE
                    RADAR
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] bg-primary/10 text-primary border-primary/20"
                  >
                    6 FEATURES
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart
                      cx="50%"
                      cy="50%"
                      outerRadius="70%"
                      data={featureRadarData}
                    >
                      <PolarGrid stroke="#334155" />
                      <PolarAngleAxis
                        dataKey="feature"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 100]}
                        tick={{ fill: "#64748b", fontSize: 10 }}
                      />
                      <Radar
                        name="Current"
                        dataKey="value"
                        stroke="#3b82f6"
                        fill="#3b82f6"
                        fillOpacity={0.4}
                        isAnimationActive={false}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Anomaly Score Time Series */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardHeader className="pb-2 border-b border-border/50">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-sm font-mono text-muted-foreground flex items-center gap-2">
                    <Brain className="h-4 w-4 text-amber-500" /> ANOMALY SCORE
                    TREND
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[10px]",
                      trk25History.length > 0 &&
                        trk25History[trk25History.length - 1]?.anomalyScore > 70
                        ? "bg-red-500/10 text-red-500 border-red-500/20"
                        : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    )}
                  >
                    {trk25History.length > 0
                      ? `${trk25History[trk25History.length - 1]?.anomalyScore.toFixed(1)}%`
                      : "0%"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trk25History}
                      margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="anomalyGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#ef4444"
                            stopOpacity={0.4}
                          />
                          <stop
                            offset="95%"
                            stopColor="#ef4444"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#334155"
                        opacity={0.3}
                      />
                      <XAxis
                        dataKey="time"
                        stroke="#64748b"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="#64748b"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#1e293b",
                        }}
                        formatter={(value: number) => [
                          `${value.toFixed(1)}%`,
                          "Anomaly Score",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="anomalyScore"
                        stroke="#ef4444"
                        strokeWidth={2}
                        fill="url(#anomalyGradient)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Feature Category Breakdown */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader className="pb-2 border-b border-border/50">
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm font-mono text-muted-foreground flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-500" /> TRK25
                  MULTI-FEATURE TIMELINE
                </CardTitle>
                <div className="flex gap-2">
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] bg-blue-500/10 text-blue-500 border-blue-500/20"
                  >
                    Entropy
                  </Badge>
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  >
                    Pkt Rate
                  </Badge>
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] bg-purple-500/10 text-purple-500 border-purple-500/20"
                  >
                    Byte Rate
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={trk25History}
                    margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#334155"
                      opacity={0.3}
                    />
                    <XAxis
                      dataKey="time"
                      stroke="#64748b"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      stroke="#64748b"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#64748b"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#1e293b",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "10px" }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="entropy"
                      name="Entropy"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="packetRate"
                      name="Pkt Rate"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="byteRate"
                      name="Byte Rate (KB/s)"
                      stroke="#a855f7"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Packet Capture Table */}
          <Card className="bg-black/40 border-primary/20">
            <CardHeader className="pb-2 border-b border-border/50">
              <div className="flex justify-between items-center gap-2">
                <CardTitle className="text-sm font-mono text-muted-foreground">
                  PACKET CAPTURE
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {packets.length} packets
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 gap-1.5 text-[10px] border-violet-500/40 text-violet-400 hover:bg-violet-500/10"
                    disabled={
                      hermesPatternLoading ||
                      packets.filter(p => p.isAnomaly).length === 0
                    }
                    onClick={() => {
                      if (hermesPatterns) {
                        setShowPatternsPanel(v => !v);
                      } else {
                        askHermesPatterns();
                      }
                    }}
                  >
                    {hermesPatternLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    {hermesPatternLoading
                      ? "Hermes thinking…"
                      : hermesPatterns
                        ? showPatternsPanel
                          ? "Hide Patterns"
                          : "Show Patterns"
                        : `Suggest Patterns (${packets.filter(p => p.isAnomaly).length})`}
                  </Button>
                </div>
              </div>
              {/* Hermes pattern suggestion panel */}
              {showPatternsPanel && (
                <div className="mt-3 rounded-lg border border-violet-500/20 bg-violet-950/20 p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-3 w-3 text-violet-400" />
                    <span className="text-[10px] font-mono text-violet-400 uppercase tracking-widest">
                      Hermes Agent — ICS Detection Rules
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto h-5 px-1 text-[10px] text-violet-400 hover:bg-violet-500/10"
                      onClick={askHermesPatterns}
                      disabled={hermesPatternLoading}
                    >
                      {hermesPatternLoading ? (
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      ) : (
                        <Brain className="h-2.5 w-2.5" />
                      )}
                      Re-analyse
                    </Button>
                  </div>
                  {hermesPatternLoading ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="text-emerald-500 font-mono text-sm animate-pulse flex items-center gap-2">
                        <Loader2 className="w-3 h-3 animate-spin" /> Analysing {packets.filter((p) => p.isAnomaly).slice(0, 30).length}{" "}
                        anomalies with qwen2.5-coder:1.5b…
                      </span>
                    </div>
                  ) : (
                    <pre className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed font-sans max-h-64 overflow-y-auto">
                      {hermesPatterns}
                    </pre>
                  )}
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-muted/30 text-muted-foreground sticky top-0">
                    <tr>
                      <th className="p-2">TIME</th>
                      <th className="p-2">SOURCE</th>
                      <th className="p-2">DESTINATION</th>
                      <th className="p-2">PROTOCOL</th>
                      <th className="p-2">LENGTH</th>
                      <th className="p-2">ANOMALY</th>
                      <th className="p-2">INFO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {packets.map(packet => {
                      const score = (packet.trk25Score || 0) * 100;
                      const getSeverityClass = (s: number) => {
                        if (s >= 90)
                          return "bg-red-500/30 border-l-4 border-l-red-500 animate-pulse";
                        if (s >= 70)
                          return "bg-orange-500/20 border-l-4 border-l-orange-500";
                        if (s >= 50)
                          return "bg-yellow-500/15 border-l-4 border-l-yellow-500";
                        return "";
                      };
                      const getScoreBadgeClass = (s: number) => {
                        if (s >= 90) return "bg-red-500 text-white font-bold";
                        if (s >= 70) return "bg-orange-500 text-white";
                        if (s >= 50) return "bg-yellow-500 text-black";
                        return "bg-emerald-500/20 text-emerald-500";
                      };
                      const getSeverityLabel = (s: number) => {
                        if (s >= 90) return "CRITICAL";
                        if (s >= 70) return "HIGH";
                        if (s >= 50) return "MEDIUM";
                        return "LOW";
                      };
                      return (
                        <tr
                          key={packet.id}
                          className={cn(
                            "hover:bg-muted/20 transition-colors cursor-pointer",
                            getSeverityClass(score),
                            selectedPacket?.id === packet.id &&
                              "bg-primary/20 !border-l-primary"
                          )}
                          onClick={() => setSelectedPacket(packet)}
                        >
                          <td className="p-2 text-muted-foreground">
                            {packet.timestamp}
                          </td>
                          <td className="p-2 text-blue-400">
                            {packet.sourceIp}:{packet.sourcePort}
                          </td>
                          <td className="p-2 text-purple-400">
                            {packet.destIp}:{packet.destPort}
                          </td>
                          <td className="p-2">{packet.protocol}</td>
                          <td className="p-2">{packet.length}</td>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <Badge
                                className={cn(
                                  "text-[10px] font-mono",
                                  getScoreBadgeClass(score)
                                )}
                              >
                                {score.toFixed(1)}%
                              </Badge>
                              {score >= 50 && (
                                <span
                                  className={cn(
                                    "text-[9px] font-bold",
                                    score >= 90
                                      ? "text-red-400"
                                      : score >= 70
                                        ? "text-orange-400"
                                        : "text-yellow-400"
                                  )}
                                >
                                  {getSeverityLabel(score)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2 text-muted-foreground">
                            {packet.info}
                            {packet.isAnomaly && (
                              <Badge
                                variant="destructive"
                                className="ml-2 text-[10px]"
                              >
                                ANOMALY
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Packet Inspector */}
          {selectedPacket && (
            <Card className="bg-black/40 border-primary/20">
              <CardHeader className="pb-2 border-b border-border/50">
                <CardTitle className="text-sm font-mono text-muted-foreground">
                  PACKET INSPECTOR - #{selectedPacket.id}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                  <div>
                    <span className="text-muted-foreground">Timestamp:</span>{" "}
                    <span className="text-foreground">
                      {selectedPacket.timestamp}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Protocol:</span>{" "}
                    <span className="text-foreground">
                      {selectedPacket.protocol}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Source:</span>{" "}
                    <span className="text-blue-400">
                      {selectedPacket.sourceIp}:{selectedPacket.sourcePort}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Destination:</span>{" "}
                    <span className="text-purple-400">
                      {selectedPacket.destIp}:{selectedPacket.destPort}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Length:</span>{" "}
                    <span className="text-foreground">
                      {selectedPacket.length} bytes
                    </span>
                  </div>
                  {selectedPacket.functionCode && (
                    <div>
                      <span className="text-muted-foreground">Function:</span>{" "}
                      <span className="text-foreground">
                        {selectedPacket.functionCode}
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-border/50 pt-4">
                  <Label className="text-xs font-mono text-muted-foreground mb-2 block">
                    HEX DUMP
                  </Label>
                  <div className="bg-black/60 p-3 rounded border border-border/30 max-h-[200px] overflow-y-auto">
                    <HexViewer data={selectedPacket.hexData} />
                  </div>
                </div>

                {/* TRK25 Analysis Panel */}
                {selectedPacket.trk25Features && (
                  <div className="border-t border-border/50 pt-4">
                    <Label className="text-xs font-mono text-muted-foreground mb-2 flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary" />
                      TRK25 FEATURE ANALYSIS
                    </Label>
                    <div className="bg-black/60 p-3 rounded border border-border/30">
                      <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                        <div>
                          <span className="text-muted-foreground">
                            Inter-Arrival:
                          </span>
                          <span className="text-foreground ml-1">
                            {selectedPacket.trk25Features.interArrivalTime.toFixed(
                              2
                            )}{" "}
                            ms
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Packet Rate:
                          </span>
                          <span className="text-foreground ml-1">
                            {selectedPacket.trk25Features.packetRate.toFixed(1)}{" "}
                            pps
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Byte Rate:
                          </span>
                          <span className="text-foreground ml-1">
                            {(
                              selectedPacket.trk25Features.byteRate / 1000
                            ).toFixed(2)}{" "}
                            KB/s
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Entropy:
                          </span>
                          <span
                            className={cn(
                              "ml-1",
                              selectedPacket.trk25Features.payloadEntropy > 7
                                ? "text-red-400"
                                : "text-foreground"
                            )}
                          >
                            {selectedPacket.trk25Features.payloadEntropy.toFixed(
                              2
                            )}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            TCP Flags:
                          </span>
                          <span
                            className={cn(
                              "ml-1",
                              selectedPacket.trk25Features.tcpFlags.includes(
                                "RST"
                              )
                                ? "text-red-400"
                                : "text-foreground"
                            )}
                          >
                            {selectedPacket.trk25Features.tcpFlags}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Window:</span>
                          <span
                            className={cn(
                              "ml-1",
                              selectedPacket.trk25Features.windowSize === 0
                                ? "text-red-400"
                                : "text-foreground"
                            )}
                          >
                            {selectedPacket.trk25Features.windowSize}
                          </span>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-border/30 flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Anomaly Score:
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-secondary rounded-full overflow-hidden">
                            <div
                              className={cn(
                                "h-full transition-all",
                                (selectedPacket.trk25Score || 0) > 0.7
                                  ? "bg-red-500"
                                  : (selectedPacket.trk25Score || 0) > 0.4
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                              )}
                              style={{
                                width: `${(selectedPacket.trk25Score || 0) * 100}%`,
                              }}
                            />
                          </div>
                          <span
                            className={cn(
                              "font-bold",
                              (selectedPacket.trk25Score || 0) > 0.7
                                ? "text-red-400"
                                : (selectedPacket.trk25Score || 0) > 0.4
                                  ? "text-amber-400"
                                  : "text-emerald-400"
                            )}
                          >
                            {((selectedPacket.trk25Score || 0) * 100).toFixed(
                              1
                            )}
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* VoltRuptor Alert Panel */}
                {selectedPacket.voltRuptorAlert && (
                  <div className="border-t border-border/50 pt-4">
                    <Label className="text-xs font-mono text-red-400 mb-2 flex items-center gap-2">
                      <Zap className="h-4 w-4" />
                      VOLTRUPTOR ALERT DETECTED
                    </Label>
                    <div className="bg-red-500/10 p-3 rounded border border-red-500/30">
                      <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                        <div>
                          <span className="text-muted-foreground">
                            Attack Type:
                          </span>
                          <span className="text-red-400 ml-1 font-bold">
                            {selectedPacket.voltRuptorAlert.attackType}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Risk Level:
                          </span>
                          <Badge
                            variant="destructive"
                            className="ml-1 text-[10px]"
                          >
                            {selectedPacket.voltRuptorAlert.riskLevel}
                          </Badge>
                        </div>
                        <div>
                          <span className="text-muted-foreground">
                            Confidence:
                          </span>
                          <span className="text-red-400 ml-1">
                            {(
                              selectedPacket.voltRuptorAlert.confidence * 100
                            ).toFixed(1)}
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── DPI Deep Dive ── */}
                <div className="border-t border-border/50 pt-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-mono text-indigo-400 flex items-center gap-2">
                      <Scan className="h-4 w-4" />
                      DPI DEEP DIVE ANALYSIS
                    </Label>
                    <Badge
                      variant="outline"
                      className="text-[10px] border-indigo-500/20 text-indigo-400 bg-indigo-500/5"
                    >
                      REAL-TIME STREAM
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3 rounded-lg bg-black/60 border border-border/30 space-y-2">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">
                        Bit-Level Payload
                      </p>
                      <div className="font-mono text-[9px] text-indigo-300 break-all leading-tight">
                        {selectedPacket.hexData.replace(/ /g, "")}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-black/60 border border-border/30 space-y-2">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">
                        Field-Mapped Context
                      </p>
                      <div className="space-y-1 text-[10px] font-mono">
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span className="text-slate-500">Trans_ID:</span>
                          <span className="text-white">
                            0x{selectedPacket.id.toString(16).padStart(4, "0")}
                          </span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span className="text-slate-500">Proto_ID:</span>
                          <span className="text-indigo-400">
                            0x0000 (Modbus)
                          </span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-1">
                          <span className="text-slate-500">Unit_ID:</span>
                          <span className="text-amber-400">
                            0x
                            {selectedPacket.destPort.toString(16).toUpperCase()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SHAP & Research Buttons */}
                {selectedPacket.trk25Features && (
                  <div className="border-t border-border/50 pt-4 flex gap-2">
                    <Button
                      onClick={() => handleExplainPacket(selectedPacket)}
                      disabled={isCalculatingSHAP}
                      className="flex-1 gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                    >
                      {isCalculatingSHAP ? (
                        <>
                          <Brain className="h-4 w-4 animate-pulse" />
                          Analysing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          XAI
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleClipPacket(selectedPacket)}
                      disabled={clipToResearchMutation.isPending}
                      className="flex-1 gap-2 border-primary/50 text-primary hover:bg-primary/10"
                    >
                      {clipToResearchMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <BookOpen className="h-4 w-4" />
                      )}
                      Clip to Research
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* SHAP Explanation Modal */}
          <Dialog open={showSHAPModal} onOpenChange={setShowSHAPModal}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-500" />
                  SHAP Feature Importance Explanation
                </DialogTitle>
                <DialogDescription>
                  Understanding why this packet was classified as{" "}
                  {shapExplanation?.isAnomaly ? "anomalous" : "normal"}
                </DialogDescription>
              </DialogHeader>

              {shapExplanation && (
                <div className="space-y-4 mt-4">
                  {/* Classification Result */}
                  <div
                    className={cn(
                      "p-4 rounded-lg border",
                      shapExplanation.isAnomaly
                        ? "bg-red-500/10 border-red-500/30"
                        : "bg-emerald-500/10 border-emerald-500/30"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-semibold text-foreground">
                          Classification
                        </h4>
                        <p className="text-sm text-muted-foreground mt-1">
                          {shapExplanation.isAnomaly
                            ? "Anomaly Detected"
                            : "Normal Traffic"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold">
                          {(shapExplanation.confidence * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Confidence
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Natural Language Explanations */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-card border border-border">
                      <h4 className="font-semibold text-foreground mb-2 flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-purple-500" />
                        SHAP Global Explanation
                      </h4>
                      <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono">
                        {shapExplanation.explanation}
                      </pre>
                    </div>

                    {limeExplanation && (
                      <div className="p-4 rounded-lg bg-card border border-border">
                        <h4 className="font-semibold text-foreground mb-2 flex items-center gap-2">
                          <Layers className="h-4 w-4 text-amber-500" />
                          LIME Local Surrogate
                        </h4>
                        <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono">
                          {limeExplanation.explanation}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Top Contributing Features - Waterfall Chart */}
                  <div className="p-4 rounded-lg bg-card border border-border">
                    <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                      <Brain className="h-4 w-4 text-primary" /> SHAP Feature
                      Waterfall
                    </h4>
                    <div className="space-y-2">
                      {(() => {
                        const features = shapExplanation.topFeatures ?? [];
                        const maxAbs = Math.max(
                          ...features.map((f: any) =>
                            Math.abs(Number(f?.contribution) || 0)
                          ),
                          0.0001
                        );
                        const maxWidthPct = 46;

                        return features.map((feature: any, idx: number) => {
                          const contribution =
                            Number(feature?.contribution) || 0;
                          const isPositive = contribution > 0;
                          const widthPct = Math.max(
                            2,
                            Math.min(
                              (Math.abs(contribution) / maxAbs) * maxWidthPct,
                              maxWidthPct
                            )
                          );
                          const leftPct = isPositive ? 50 : 50 - widthPct;

                          return (
                            <div key={idx} className="flex items-center gap-3">
                              <div
                                className="w-32 text-sm text-muted-foreground truncate"
                                title={feature.name}
                              >
                                {feature.name}
                              </div>
                              <div className="flex-1 relative h-6 bg-muted/20 rounded overflow-hidden">
                                {/* Center Line */}
                                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-border z-0"></div>
                                {/* Waterfall Bar */}
                                <div
                                  className={cn(
                                    "absolute inset-y-1 rounded transition-all z-10 box-border",
                                    isPositive
                                      ? "bg-red-500/80 border border-red-500"
                                      : "bg-emerald-500/80 border border-emerald-500"
                                  )}
                                  style={{
                                    left: `${leftPct}%`,
                                    width: `${widthPct}%`,
                                    minWidth: "2px",
                                  }}
                                />
                              </div>
                              <div
                                className={cn(
                                  "w-20 text-right text-sm font-mono",
                                  isPositive
                                    ? "text-red-400"
                                    : "text-emerald-400"
                                )}
                              >
                                {isPositive ? "+" : ""}
                                {feature.contribution.toFixed(3)}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                    <div className="flex justify-between items-center mt-4 text-xs text-muted-foreground border-t border-border/50 pt-2">
                      <span>Normal</span>
                      <span>Expected Value Base</span>
                      <span>Anomaly</span>
                    </div>
                  </div>

                  {/* LIME Local Feature Contributions */}
                  {limeExplanation && (
                    <div className="p-4 rounded-lg bg-card border border-border">
                      <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                        <Activity className="h-4 w-4 text-amber-500" /> LIME
                        Local Feature Importance
                      </h4>
                      <div className="space-y-2">
                        {limeExplanation.feature_contributions
                          .slice(0, 5)
                          .map((feature: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-3">
                              <div
                                className="w-32 text-sm text-muted-foreground truncate"
                                title={feature.name}
                              >
                                {feature.name}
                              </div>
                              <div className="flex-1">
                                <div className="h-4 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className={cn(
                                      "h-full transition-all",
                                      feature.weight > 0
                                        ? "bg-amber-500"
                                        : "bg-blue-500"
                                    )}
                                    style={{
                                      width: `${Math.min(Math.abs(feature.weight) * 100, 100)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                              <div className="w-24 text-right text-xs font-mono text-muted-foreground">
                                Weight: {feature.weight.toFixed(3)}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Feature Values */}
                  <div className="p-4 rounded-lg bg-card border border-border">
                    <h4 className="font-semibold text-foreground mb-3">
                      Feature Values
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {shapExplanation.featureValues?.map(
                        (fv: any, idx: number) => (
                          <div key={idx} className="flex justify-between">
                            <span className="text-muted-foreground">
                              {fv.name}:
                            </span>
                            <span className="text-foreground font-mono">
                              {fv.value.toFixed(3)}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
