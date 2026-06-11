/**
 * Purdue Model SVG Canvas — #12
 * Interactive topology: Level 0-3, zoom, pan, anomaly pulses, node click
 */
import { useRef, useState, useEffect, useCallback } from "react";

interface TopologyNode {
  id: number;
  ipAddress: string;
  hostname?: string;
  deviceType?: string;
  isActive: boolean;
  isAuthorized: boolean;
  riskScore?: number;
  connectedToSwitch?: string;
  switchPort?: string;
}

interface CanvasNode {
  id: number;
  x: number;
  y: number;
  label: string;
  sublabel: string;
  type:
    | "plc"
    | "hmi"
    | "rtu"
    | "scada"
    | "historian"
    | "firewall"
    | "switch"
    | "sensor"
    | "actuator"
    | "unknown";
  level: 0 | 1 | 2 | 3;
  riskScore: number;
  isActive: boolean;
  isAuthorized: boolean;
  connectedToSwitch?: string;
  switchPort?: string;
}

const LEVEL_CONFIG = [
  {
    y: 680,
    label: "Level 0 — Field Devices",
    bg: "rgba(16,185,129,0.06)",
    border: "#10b981",
  },
  {
    y: 500,
    label: "Level 1 — Basic Control",
    bg: "rgba(59,130,246,0.06)",
    border: "#3b82f6",
  },
  {
    y: 320,
    label: "Level 2 — Supervisory Control",
    bg: "rgba(139,92,246,0.06)",
    border: "#8b5cf6",
  },
  {
    y: 140,
    label: "Level 3 — Operations / DMZ",
    bg: "rgba(245,158,11,0.06)",
    border: "#f59e0b",
  },
];

const DEVICE_ICONS: Record<string, string> = {
  plc: "⚙️",
  hmi: "🖥️",
  rtu: "📡",
  scada: "🏭",
  historian: "💾",
  firewall: "🔥",
  switch: "🔀",
  sensor: "🌡️",
  actuator: "⚡",
  unknown: "❓",
};

const RISK_COLOR = (score: number) =>
  score >= 7
    ? "#ef4444"
    : score >= 4
      ? "#f97316"
      : score >= 1
        ? "#f59e0b"
        : "#10b981";

function classifyDevice(node: TopologyNode): CanvasNode["type"] {
  const t = (node.deviceType ?? "").toLowerCase();
  if (t.includes("plc")) return "plc";
  if (t.includes("hmi")) return "hmi";
  if (t.includes("rtu")) return "rtu";
  if (t.includes("scada")) return "scada";
  if (t.includes("historian")) return "historian";
  if (t.includes("firewall")) return "firewall";
  if (t.includes("switch")) return "switch";
  if (t.includes("sensor")) return "sensor";
  if (t.includes("actuator")) return "actuator";
  return "unknown";
}

function levelForType(type: CanvasNode["type"]): 0 | 1 | 2 | 3 {
  if (type === "sensor" || type === "actuator") return 0;
  if (type === "plc" || type === "rtu") return 1;
  if (type === "hmi") return 2;
  if (type === "scada" || type === "historian") return 3;
  if (type === "firewall" || type === "switch") return 2;
  return 1;
}

// Build static demo topology if no real nodes provided
function buildDemoNodes(): TopologyNode[] {
  return [
    {
      id: 1,
      ipAddress: "192.168.1.10",
      hostname: "PLC-S7-01",
      deviceType: "PLC",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.2,
    },
    {
      id: 2,
      ipAddress: "192.168.1.11",
      hostname: "PLC-S7-02",
      deviceType: "PLC",
      isActive: true,
      isAuthorized: true,
      riskScore: 7.8,
    },
    {
      id: 3,
      ipAddress: "192.168.1.20",
      hostname: "RTU-DNP3-01",
      deviceType: "RTU",
      isActive: true,
      isAuthorized: true,
      riskScore: 1.1,
    },
    {
      id: 4,
      ipAddress: "192.168.1.30",
      hostname: "HMI-SCADA-01",
      deviceType: "HMI",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.5,
    },
    {
      id: 5,
      ipAddress: "192.168.1.31",
      hostname: "HMI-SCADA-02",
      deviceType: "HMI",
      isActive: false,
      isAuthorized: true,
      riskScore: 0.0,
    },
    {
      id: 6,
      ipAddress: "192.168.1.40",
      hostname: "HISTORIAN-01",
      deviceType: "Historian",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.3,
    },
    {
      id: 7,
      ipAddress: "192.168.1.50",
      hostname: "FW-EXTERNAL",
      deviceType: "Firewall",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.1,
    },
    {
      id: 777,
      ipAddress: "192.168.1.51",
      hostname: "FW-INTERNAL",
      deviceType: "Firewall",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.2,
    },
    {
      id: 888,
      ipAddress: "192.168.1.60",
      hostname: "DMZ-BRIDGE",
      deviceType: "Switch",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.0,
    },
    {
      id: 8,
      ipAddress: "192.168.1.77",
      hostname: "UNKNOWN-77",
      deviceType: "Unknown",
      isActive: true,
      isAuthorized: false,
      riskScore: 9.2,
    },
    {
      id: 9,
      ipAddress: "192.168.1.12",
      hostname: "PLC-MB-01",
      deviceType: "PLC",
      isActive: true,
      isAuthorized: true,
      riskScore: 0.4,
    },
    {
      id: 10,
      ipAddress: "192.168.1.21",
      hostname: "RTU-IEC-01",
      deviceType: "RTU",
      isActive: true,
      isAuthorized: true,
      riskScore: 5.1,
    },
  ];
}

function layoutNodes(rawNodes: TopologyNode[], canvasW: number): CanvasNode[] {
  // Group by level
  const byLevel: Record<number, CanvasNode[]> = { 0: [], 1: [], 2: [], 3: [] };

  rawNodes.forEach((n, i) => {
    const type = classifyDevice(n);
    const level = levelForType(type);
    byLevel[level].push({
      id: n.id,
      x: 0,
      y: 0,
      label: n.hostname ?? n.ipAddress,
      sublabel: n.ipAddress,
      type,
      level,
      riskScore: n.riskScore ?? 0,
      isActive: n.isActive,
      isAuthorized: n.isAuthorized,
      connectedToSwitch: n.connectedToSwitch,
      switchPort: n.switchPort,
    });
  });

  // Assign x positions
  const result: CanvasNode[] = [];
  for (let lvl = 0; lvl <= 3; lvl++) {
    const nodes = byLevel[lvl];
    if (!nodes.length) continue;
    const spacing = (canvasW - 100) / Math.max(nodes.length, 1);
    nodes.forEach((n, i) => {
      n.x = 60 + i * spacing + spacing * 0.4;
      n.y = LEVEL_CONFIG[lvl].y;
      result.push(n);
    });
  }
  return result;
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PurdueTopologyCanvas({
  nodes: rawNodes,
}: {
  nodes?: TopologyNode[];
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [selected, setSelected] = useState<CanvasNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [pulseFrame, setPulseFrame] = useState(0);
  const [filterLevel, setFilterLevel] = useState<number | null>(null);

  const W = 1200,
    H = 800;

  useEffect(() => {
    const input = rawNodes && rawNodes.length > 0 ? rawNodes : buildDemoNodes();
    setNodes(layoutNodes(input, W));
  }, [rawNodes]);

  // Pulse animation
  useEffect(() => {
    const id = setInterval(() => setPulseFrame(f => (f + 1) % 60), 50);
    return () => clearInterval(id);
  }, []);

  // Wheel zoom
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom(z => Math.max(0.4, Math.min(3, z - e.deltaY * 0.001)));
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setPanStart({ ...pan });
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setPan({
      x: panStart.x + (e.clientX - dragStart.x),
      y: panStart.y + (e.clientY - dragStart.y),
    });
  };
  const onMouseUp = () => setDragging(false);

  const displayNodes =
    filterLevel !== null ? nodes.filter(n => n.level === filterLevel) : nodes;

  // Draw edges based on physical switch-port connections if available, otherwise draw hierarchy fallback
  const edges: [CanvasNode, CanvasNode, string?][] = [];
  const switchConnectionsMap = new Set<string>();

  // Try physical connections first
  displayNodes.forEach(node => {
    if (node.connectedToSwitch) {
      const swNode = displayNodes.find(
        n =>
          n.label.toLowerCase() === node.connectedToSwitch?.toLowerCase() ||
          n.sublabel === node.connectedToSwitch
      );
      if (swNode) {
        edges.push([node, swNode, node.switchPort]);
        const key = [node.id, swNode.id].sort().join("-");
        switchConnectionsMap.add(key);
      }
    }
  });

  // Fallback connections for nodes that don't have switch connectivity (or if we have very few edges)
  if (edges.length === 0) {
    const firewalls = displayNodes.filter(n => n.type === "firewall");
    const bridges = displayNodes.filter(n => n.type === "switch" || n.label.toLowerCase().includes("bridge"));

    if (firewalls.length >= 1) {
      // Implement Sandwich architecture OT layout
      const fwExternal = firewalls[0];
      const fwInternal = firewalls.length > 1 ? firewalls[1] : firewalls[0];
      const bridge = bridges.length > 0 ? bridges[0] : null;

      // 1. Level 3 nodes connect only to external firewall
      displayNodes.filter(n => n.level === 3 && n.type !== "firewall").forEach(n => edges.push([n, fwExternal, undefined]));

      // 2. External Firewall -> Bridge -> Internal Firewall
      if (fwExternal !== fwInternal) {
        if (bridge) {
          edges.push([fwExternal, bridge, undefined]);
          edges.push([bridge, fwInternal, undefined]);
        } else {
          edges.push([fwExternal, fwInternal, undefined]);
        }
      } else if (bridge) {
        edges.push([fwExternal, bridge, undefined]);
      }

      // 3. Internal Firewall connects to Level 2 (Supervisory)
      const level2 = displayNodes.filter(n => n.level === 2 && n.type !== "firewall" && n.type !== "switch");
      level2.forEach(n => edges.push([fwInternal, n, undefined]));

      // 4. Level 2 connects to Level 1
      const level1 = displayNodes.filter(n => n.level === 1);
      level2.forEach(u => level1.forEach(l => edges.push([u, l, undefined])));

      // 5. Level 1 connects to Level 0
      const level0 = displayNodes.filter(n => n.level === 0);
      level1.forEach(u => level0.forEach(l => edges.push([u, l, undefined])));
    } else {
      // Classic mesh logic if no firewall is present
      for (let lvl = 0; lvl < 3; lvl++) {
        const upper = displayNodes.filter(n => n.level === lvl + 1);
        const lower = displayNodes.filter(n => n.level === lvl);
        upper.forEach(u =>
          lower.forEach(l => {
            const key = [u.id, l.id].sort().join("-");
            if (edges.length < 25 && !switchConnectionsMap.has(key)) {
              edges.push([u, l, undefined]);
            }
          })
        );
      }
    }
  }

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Controls */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 12,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: "rgba(255,255,255,0.4)",
            fontWeight: 600,
          }}
        >
          Level filter:
        </span>
        {[null, 3, 2, 1, 0].map(lvl => (
          <button
            key={String(lvl)}
            onClick={() => setFilterLevel(lvl)}
            style={{
              padding: "4px 12px",
              borderRadius: 8,
              fontSize: 11,
              border: "none",
              cursor: "pointer",
              background:
                filterLevel === lvl
                  ? "rgba(255,255,255,0.12)"
                  : "rgba(255,255,255,0.03)",
              color: filterLevel === lvl ? "#fff" : "rgba(255,255,255,0.4)",
            }}
          >
            {lvl === null ? "All" : `L${lvl}`}
          </button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button
            onClick={() => setZoom(z => Math.min(3, z + 0.2))}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              fontSize: 14,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            +
          </button>
          <button
            onClick={() => setZoom(z => Math.max(0.4, z - 0.2))}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              fontSize: 14,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            −
          </button>
          <button
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              fontSize: 11,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "rgba(255,255,255,0.5)",
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 16 }}>
        {/* SVG Canvas */}
        <div
          style={{
            flex: 1,
            borderRadius: 14,
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.08)",
            background: "#060d1a",
            cursor: dragging ? "grabbing" : "grab",
          }}
        >
          <svg
            ref={svgRef}
            width="100%"
            viewBox={`0 0 ${W} ${H}`}
            onWheel={onWheel}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
            style={{ display: "block", userSelect: "none" }}
          >
            <defs>
              {["#ef4444", "#f97316", "#f59e0b", "#10b981"].map(c => (
                <radialGradient
                  key={c}
                  id={`glow-${c.replace("#", "")}`}
                  r="50%"
                >
                  <stop offset="0%" stopColor={c} stopOpacity="0.6" />
                  <stop offset="100%" stopColor={c} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>

            <g
              transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}
              style={{ transformOrigin: "center" }}
            >
              {/* Level bands */}
              {LEVEL_CONFIG.map((lvl, i) => (
                <g key={i}>
                  <rect
                    x={10}
                    y={lvl.y - 50}
                    width={W - 20}
                    height={80}
                    rx={10}
                    fill={lvl.bg}
                    stroke={lvl.border}
                    strokeWidth={0.5}
                    strokeDasharray="4,4"
                    opacity={0.7}
                  />
                  <text
                    x={20}
                    y={lvl.y - 32}
                    fill={lvl.border}
                    fontSize={9}
                    fontWeight={600}
                    opacity={0.8}
                  >
                    {lvl.label}
                  </text>
                </g>
              ))}

              {/* Edges */}
              {edges.map(([a, b, port], i) => {
                const isPhysical = !!port;
                return (
                  <g key={i}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={
                        isPhysical
                          ? "rgba(59,130,246,0.3)"
                          : "rgba(255,255,255,0.06)"
                      }
                      strokeWidth={isPhysical ? 1.5 : 1}
                      strokeDasharray={isPhysical ? undefined : "3,3"}
                    />
                    {isPhysical && (
                      <g>
                        <rect
                          x={(a.x * 2 + b.x) / 3 - 13}
                          y={(a.y * 2 + b.y) / 3 - 6}
                          width={26}
                          height={10}
                          rx={3}
                          fill="#060d1a"
                          stroke="rgba(59,130,246,0.5)"
                          strokeWidth={0.5}
                        />
                        <text
                          x={(a.x * 2 + b.x) / 3}
                          y={(a.y * 2 + b.y) / 3 + 1.5}
                          fill="#60a5fa"
                          fontSize={6}
                          fontWeight={700}
                          textAnchor="middle"
                          style={{ userSelect: "none" }}
                        >
                          {port}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {displayNodes.map(node => {
                const risk = node.riskScore;
                const color = node.isAuthorized ? RISK_COLOR(risk) : "#ef4444";
                const isAnomalous = risk >= 5;
                const pulse = isAnomalous
                  ? Math.sin(pulseFrame * 0.2) * 0.5 + 0.5
                  : 0;
                const isSelected = selected?.id === node.id;

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelected(isSelected ? null : node)}
                    style={{ cursor: "pointer" }}
                  >
                    {/* Anomaly pulse glow */}
                    {isAnomalous && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={28 + pulse * 14}
                        fill={`url(#glow-${color.replace("#", "")})`}
                        opacity={0.3 + pulse * 0.4}
                      />
                    )}

                    {/* Node circle */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isSelected ? 22 : 18}
                      fill={isSelected ? `${color}33` : "rgba(15,23,42,0.9)"}
                      stroke={color}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      style={{ transition: "r 0.2s" }}
                    />

                    {/* Offline overlay */}
                    {!node.isActive && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={18}
                        fill="rgba(0,0,0,0.6)"
                      />
                    )}

                    {/* Icon */}
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fontSize={13}
                      style={{ userSelect: "none" }}
                    >
                      {DEVICE_ICONS[node.type]}
                    </text>

                    {/* Unauthorized badge */}
                    {!node.isAuthorized && (
                      <circle
                        cx={node.x + 13}
                        cy={node.y - 13}
                        r={6}
                        fill="#ef4444"
                        stroke="#0a0f1e"
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Risk score badge */}
                    {risk >= 5 && (
                      <g>
                        <rect
                          x={node.x - 10}
                          y={node.y + 20}
                          width={20}
                          height={12}
                          rx={4}
                          fill={color}
                          opacity={0.9}
                        />
                        <text
                          x={node.x}
                          y={node.y + 29}
                          textAnchor="middle"
                          fontSize={7}
                          fontWeight={700}
                          fill="#fff"
                        >
                          {risk.toFixed(1)}
                        </text>
                      </g>
                    )}

                    {/* Labels */}
                    <text
                      x={node.x}
                      y={node.y + 38}
                      textAnchor="middle"
                      fontSize={8}
                      fill="rgba(255,255,255,0.8)"
                      fontWeight={600}
                      style={{ userSelect: "none" }}
                    >
                      {node.label.slice(0, 14)}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 47}
                      textAnchor="middle"
                      fontSize={7}
                      fill="rgba(255,255,255,0.4)"
                      style={{ userSelect: "none" }}
                    >
                      {node.sublabel}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Detail panel */}
        {selected && (
          <div
            style={{
              width: 220,
              flexShrink: 0,
              background: "rgba(255,255,255,0.03)",
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.08)",
              padding: 16,
              fontSize: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <span style={{ fontWeight: 700, color: "#fff", fontSize: 14 }}>
                {DEVICE_ICONS[selected.type]} {selected.type.toUpperCase()}
              </span>
              <button
                onClick={() => setSelected(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: "rgba(255,255,255,0.4)",
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                ✕
              </button>
            </div>
            {[
              { label: "Hostname", value: selected.label },
              { label: "IP Address", value: selected.sublabel },
              { label: "Level", value: `Purdue L${selected.level}` },
              {
                label: "Status",
                value: selected.isActive ? "Active" : "Offline",
                color: selected.isActive ? "#10b981" : "#6b7280",
              },
              {
                label: "Authorized",
                value: selected.isAuthorized ? "Yes" : "⚠️ No",
                color: selected.isAuthorized ? "#10b981" : "#ef4444",
              },
              {
                label: "Risk Score",
                value: selected.riskScore.toFixed(1) + " / 10",
                color: RISK_COLOR(selected.riskScore),
              },
              ...(selected.connectedToSwitch
                ? [
                    {
                      label: "Switch Connection",
                      value: `${selected.connectedToSwitch}${selected.switchPort ? ` [Port ${selected.switchPort}]` : ""}`,
                      color: "#60a5fa",
                    },
                  ]
                : []),
            ].map(({ label, value, color }) => (
              <div key={label} style={{ marginBottom: 8 }}>
                <div
                  style={{
                    fontSize: 10,
                    color: "rgba(255,255,255,0.35)",
                    marginBottom: 2,
                  }}
                >
                  {label}
                </div>
                <div
                  style={{
                    fontWeight: 600,
                    color: (color as string | undefined) ?? "#fff",
                  }}
                >
                  {value}
                </div>
              </div>
            ))}
            {selected.riskScore >= 5 && (
              <div
                style={{
                  marginTop: 12,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "rgba(239,68,68,0.1)",
                  border: "1px solid rgba(239,68,68,0.2)",
                  fontSize: 11,
                  color: "#fca5a5",
                  lineHeight: 1.6,
                }}
              >
                ⚠️ High risk detected. Review traffic logs for this asset
                immediately.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div
        style={{
          display: "flex",
          gap: 16,
          marginTop: 10,
          fontSize: 10,
          color: "rgba(255,255,255,0.4)",
          flexWrap: "wrap",
        }}
      >
        {[
          { color: "#10b981", label: "Normal (0-1)" },
          { color: "#f59e0b", label: "Elevated (1-4)" },
          { color: "#f97316", label: "High (4-7)" },
          { color: "#ef4444", label: "Critical (7-10)" },
          { color: "#ef4444", label: "⚡ Unauthorized" },
        ].map(({ color, label }) => (
          <span
            key={label}
            style={{ display: "flex", alignItems: "center", gap: 4 }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: color,
                display: "inline-block",
              }}
            />
            {label}
          </span>
        ))}
        <span style={{ marginLeft: "auto" }}>
          Scroll to zoom · Drag to pan · Click node for details
        </span>
      </div>
    </div>
  );
}
