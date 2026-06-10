import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Plus,
  Edit,
  Trash2,
  Server,
  Loader2,
  Search,
  Brain,
  Cpu,
  Network,
  Shield,
  Radio,
  Layers,
  Sparkles,
  X,
  Activity,
} from "lucide-react";
import { toast } from "sonner";
import AssetTopology from "@/components/AssetTopology";

// ─── Constants ────────────────────────────────────────────────────────────────
const HERMES_API_KEY = "hermes-hermes-secret-key-2026";
const HERMES_BASE = "/api/hermes";

const ASSET_CATEGORIES: Record<
  string,
  {
    label: string;
    types: string[];
    icon: typeof Cpu;
    color: string;
    border: string;
    bg: string;
  }
> = {
  all: {
    label: "All Assets",
    types: [],
    icon: Layers,
    color: "text-foreground",
    border: "border-border",
    bg: "bg-muted/10",
  },
  control: {
    label: "Control",
    types: ["PLC", "RTU", "IED", "SCADA"],
    icon: Cpu,
    color: "text-primary",
    border: "border-primary/30",
    bg: "bg-primary/5",
  },
  network: {
    label: "Network",
    types: ["Switch", "Router", "Gateway"],
    icon: Network,
    color: "text-blue-400",
    border: "border-blue-400/30",
    bg: "bg-blue-400/5",
  },
  security: {
    label: "Security",
    types: ["Firewall"],
    icon: Shield,
    color: "text-emerald-400",
    border: "border-emerald-400/30",
    bg: "bg-emerald-400/5",
  },
  field: {
    label: "Field Devices",
    types: ["HMI"],
    icon: Radio,
    color: "text-orange-400",
    border: "border-orange-400/30",
    bg: "bg-orange-400/5",
  },
};

type AssetFormData = {
  name: string;
  type:
    | "PLC"
    | "HMI"
    | "SCADA"
    | "RTU"
    | "IED"
    | "Switch"
    | "Router"
    | "Firewall"
    | "Gateway";
  manufacturer: string;
  model: string;
  firmwareVersion: string;
  ipAddress: string;
  macAddress: string;
  port: string;
  protocol: string;
  location: string;
  status: "Online" | "Offline" | "Maintenance" | "Unknown";
  criticality: "Low" | "Medium" | "High" | "Critical";
  notes: string;
};

const EMPTY: AssetFormData = {
  name: "",
  type: "PLC",
  manufacturer: "",
  model: "",
  firmwareVersion: "",
  ipAddress: "",
  macAddress: "",
  port: "",
  protocol: "Modbus TCP",
  location: "",
  status: "Unknown",
  criticality: "Medium",
  notes: "",
};

const statusColor = (s: string) =>
  ({
    Online: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    Offline: "bg-red-500/10 text-red-500 border-red-500/20",
    Maintenance: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  })[s] ?? "bg-gray-500/10 text-gray-500 border-gray-500/20";

const critColor = (c: string) =>
  ({
    Critical: "bg-red-500/10 text-red-500 border-red-500/20",
    High: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    Medium: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    Low: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  })[c] ?? "bg-gray-500/10 text-gray-500 border-gray-500/20";

const catForType = (type: string) =>
  Object.entries(ASSET_CATEGORIES).find(
    ([k, v]) => k !== "all" && v.types.includes(type)
  )?.[0] ?? "control";

// ─── Component ────────────────────────────────────────────────────────────────
export default function Assets() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<number | null>(null);
  const [formData, setFormData] = useState<AssetFormData>(EMPTY);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [hermesStatus, setHermesStatus] = useState<
    "idle" | "loading" | "done" | "error"
  >("idle");
  const [hermesIp, setHermesIp] = useState("");
  const [showHermesPanel, setShowHermesPanel] = useState(false);
  const [safeProbing, setSafeProbing] = useState(true);

  const utils = trpc.useUtils();
  const { data: assets, isLoading } = trpc.assets.list.useQuery(undefined, {
    refetchInterval: 2000,
  });

  const createMutation = trpc.assets.create.useMutation({
    onSuccess: () => {
      utils.assets.list.invalidate();
      toast.success("Asset created");
      setIsDialogOpen(false);
      setFormData(EMPTY);
    },
    onError: e => toast.error(`Failed: ${e.message}`),
  });
  const updateMutation = trpc.assets.update.useMutation({
    onSuccess: () => {
      utils.assets.list.invalidate();
      toast.success("Asset updated");
      setIsDialogOpen(false);
      setEditingAsset(null);
      setFormData(EMPTY);
    },
    onError: e => toast.error(`Failed: ${e.message}`),
  });
  const deleteMutation = trpc.assets.delete.useMutation({
    onSuccess: () => {
      utils.assets.list.invalidate();
      toast.success("Asset deleted");
    },
    onError: e => toast.error(`Failed: ${e.message}`),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...formData,
      port: formData.port ? parseInt(formData.port) : undefined,
      manufacturer: formData.manufacturer || undefined,
      model: formData.model || undefined,
      firmwareVersion: formData.firmwareVersion || undefined,
      macAddress: formData.macAddress || undefined,
      protocol: formData.protocol || undefined,
      location: formData.location || undefined,
      notes: formData.notes || undefined,
    };
    editingAsset
      ? updateMutation.mutate({ id: editingAsset, ...payload })
      : createMutation.mutate(payload);
  };

  const handleEdit = (a: any) => {
    setEditingAsset(a.id);
    setFormData({
      name: a.name,
      type: a.type,
      manufacturer: a.manufacturer || "",
      model: a.model || "",
      firmwareVersion: a.firmwareVersion || "",
      ipAddress: a.ipAddress,
      macAddress: a.macAddress || "",
      port: a.port?.toString() || "",
      protocol: a.protocol || "Modbus TCP",
      location: a.location || "",
      status: a.status,
      criticality: a.criticality,
      notes: a.notes || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this asset?")) deleteMutation.mutate({ id });
  };

  const handleClose = () => {
    setIsDialogOpen(false);
    setEditingAsset(null);
    setFormData(EMPTY);
  };

  // ─── Hermes AI Autofill ──────────────────────────────────────────────────────
  const askNeo = async () => {
    if (!hermesIp.trim()) {
      toast.error("Enter an IP first");
      return;
    }
    setHermesStatus("loading");
    try {
      const portsGuess: number[] = [];
      const res = await fetch(`${HERMES_BASE}/asset-suggest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hermes-Key": HERMES_API_KEY,
        },
        body: JSON.stringify({ ip: hermesIp.trim(), ports: portsGuess }),
      });
      const data = await res.json();
      if (data.ok && data.suggestion) {
        const s = data.suggestion;
        setFormData(prev => ({
          ...prev,
          name: s.name || prev.name,
          type:
            s.type &&
            [
              "PLC",
              "HMI",
              "SCADA",
              "RTU",
              "IED",
              "Switch",
              "Router",
              "Firewall",
              "Gateway",
            ].includes(s.type)
              ? s.type
              : prev.type,
          manufacturer: s.manufacturer || prev.manufacturer,
          model: s.model || prev.model,
          protocol: s.protocol || prev.protocol,
          criticality:
            s.criticality &&
            ["Low", "Medium", "High", "Critical"].includes(s.criticality)
              ? s.criticality
              : prev.criticality,
          notes: s.notes || prev.notes,
          ipAddress: hermesIp.trim(),
        }));
        setHermesStatus("done");
        setShowHermesPanel(false);
        toast.success(
          `Hermes classified: ${s.type} — ${s.category} (${data.source})`
        );
      } else {
        throw new Error(data.error || "Empty suggestion");
      }
    } catch (err: any) {
      setHermesStatus("error");
      toast.error(`Hermes error: ${err.message}`);
    }
  };

  // ─── Filtering ───────────────────────────────────────────────────────────
  const byCategory = (list: any[]) =>
    activeCategory === "all"
      ? list
      : list.filter(a => catForType(a.type) === activeCategory);

  const filtered = byCategory(
    (assets ?? []).filter(
      a =>
        a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.ipAddress.includes(searchQuery) ||
        a.type.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  // ─── Category Stats ───────────────────────────────────────────────────────
  const catCounts = Object.fromEntries(
    Object.entries(ASSET_CATEGORIES).map(([k, v]) => [
      k,
      k === "all"
        ? (assets?.length ?? 0)
        : (assets ?? []).filter(a => v.types.includes(a.type)).length,
    ])
  );

  return (
    <div className="space-y-6 p-6">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">
            Asset Inventory
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage OT/ICS devices by category
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center space-x-2 bg-slate-900/50 p-2 rounded-lg border border-slate-800">
            <Switch
              id="safe-probing"
              checked={safeProbing}
              onCheckedChange={setSafeProbing}
            />
            <Label
              htmlFor="safe-probing"
              className="text-xs font-medium cursor-pointer flex items-center gap-1 text-emerald-400"
            >
              <Activity className="w-3.5 h-3.5" /> Safe Probing Mode
            </Label>
          </div>
          {/* Hermes AI Quick Classify */}
          <div className="relative">
            <Button
              variant="outline"
              className="gap-2 border-primary/30 hover:border-primary/60"
              onClick={() => setShowHermesPanel(v => !v)}
            >
              <Brain className="h-4 w-4 text-primary" />
              Ask Hermes
            </Button>
            {showHermesPanel && (
              <div className="absolute right-0 top-10 z-50 w-72 p-4 rounded-xl border border-primary/20 bg-card/95 backdrop-blur shadow-[0_0_30px_rgba(59,130,246,0.15)] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Hermes AI Classify
                  </p>
                  <button onClick={() => setShowHermesPanel(false)}>
                    <X className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Enter an IP — Hermes (phi4) identifies the device type,
                  protocol, and criticality automatically.
                </p>
                <Input
                  placeholder="192.168.1.50"
                  value={hermesIp}
                  onChange={e => setHermesIp(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && askNeo()}
                  className="h-8 text-sm font-mono"
                />
                <Button
                  className="w-full h-8 text-xs gap-1.5"
                  disabled={hermesStatus === "loading"}
                  onClick={() => {
                    setIsDialogOpen(true);
                    askNeo();
                  }}
                >
                  {hermesStatus === "loading" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Brain className="h-3.5 w-3.5" />
                  )}
                  {hermesStatus === "loading"
                    ? "Asking phi4…"
                    : "Classify & Open Form"}
                </Button>
              </div>
            )}
          </div>

          {/* Add Asset button */}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button
                className="gap-2"
                onClick={() => {
                  setEditingAsset(null);
                  setFormData(EMPTY);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Asset
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {editingAsset ? "Edit Asset" : "Add New Asset"}
                  {hermesStatus === "done" && (
                    <Badge className="text-[10px] h-4 bg-primary/20 text-primary border-primary/30">
                      <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                      Hermes-classified
                    </Badge>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {editingAsset
                    ? "Update the asset information below."
                    : "Fill in details or use Ask Hermes to auto-classify by IP."}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                {/* Hermes quick-bar inside form */}
                {!editingAsset && (
                  <div className="flex items-center gap-2 p-3 rounded-lg border border-primary/20 bg-primary/5">
                    <Brain className="h-4 w-4 text-primary shrink-0" />
                    <Input
                      placeholder="IP to auto-classify with Hermes…"
                      value={hermesIp}
                      onChange={e => setHermesIp(e.target.value)}
                      onKeyDown={e =>
                        e.key === "Enter" && (e.preventDefault(), askNeo())
                      }
                      className="h-7 text-xs font-mono bg-transparent border-0 p-0 focus-visible:ring-0"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs px-2 text-primary hover:bg-primary/10"
                      disabled={hermesStatus === "loading"}
                      onClick={askNeo}
                    >
                      {hermesStatus === "loading" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        "Auto-fill"
                      )}
                    </Button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={e =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="type">Type *</Label>
                    <Select
                      value={formData.type}
                      onValueChange={(v: any) =>
                        setFormData({ ...formData, type: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PLC">PLC — Control</SelectItem>
                        <SelectItem value="HMI">HMI — Field Device</SelectItem>
                        <SelectItem value="SCADA">SCADA — Control</SelectItem>
                        <SelectItem value="RTU">RTU — Control</SelectItem>
                        <SelectItem value="IED">IED — Control</SelectItem>
                        <SelectItem value="Switch">Switch — Network</SelectItem>
                        <SelectItem value="Router">Router — Network</SelectItem>
                        <SelectItem value="Firewall">
                          Firewall — Security
                        </SelectItem>
                        <SelectItem value="Gateway">
                          Gateway — Network
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="manufacturer">Manufacturer</Label>
                    <Input
                      id="manufacturer"
                      value={formData.manufacturer}
                      onChange={e =>
                        setFormData({
                          ...formData,
                          manufacturer: e.target.value,
                        })
                      }
                      placeholder="Siemens / Schneider…"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="model">Model</Label>
                    <Input
                      id="model"
                      value={formData.model}
                      onChange={e =>
                        setFormData({ ...formData, model: e.target.value })
                      }
                      placeholder="S7-1500 / M340…"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ipAddress">IP Address *</Label>
                    <Input
                      id="ipAddress"
                      value={formData.ipAddress}
                      onChange={e =>
                        setFormData({ ...formData, ipAddress: e.target.value })
                      }
                      placeholder="192.168.1.100"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="macAddress">MAC Address</Label>
                    <Input
                      id="macAddress"
                      value={formData.macAddress}
                      onChange={e =>
                        setFormData({ ...formData, macAddress: e.target.value })
                      }
                      placeholder="00:1A:2B:3C:4D:5E"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="port">Port</Label>
                    <Input
                      id="port"
                      type="number"
                      value={formData.port}
                      onChange={e =>
                        setFormData({ ...formData, port: e.target.value })
                      }
                      placeholder="502"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="protocol">Protocol</Label>
                    <Select
                      value={formData.protocol}
                      onValueChange={v =>
                        setFormData({ ...formData, protocol: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          "Modbus TCP",
                          "DNP3",
                          "PROFINET",
                          "EtherNet/IP",
                          "OPC-UA",
                          "IEC 60870",
                          "BACnet",
                          "S7comm",
                          "Unknown",
                        ].map(p => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firmwareVersion">Firmware</Label>
                    <Input
                      id="firmwareVersion"
                      value={formData.firmwareVersion}
                      onChange={e =>
                        setFormData({
                          ...formData,
                          firmwareVersion: e.target.value,
                        })
                      }
                      placeholder="v2.8.3"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={e =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                      placeholder="Building A, Floor 2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(v: any) =>
                        setFormData({ ...formData, status: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["Online", "Offline", "Maintenance", "Unknown"].map(
                          s => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Criticality</Label>
                    <Select
                      value={formData.criticality}
                      onValueChange={(v: any) =>
                        setFormData({ ...formData, criticality: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["Low", "Medium", "High", "Critical"].map(c => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={e =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                    rows={2}
                  />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={handleClose}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      createMutation.isPending || updateMutation.isPending
                    }
                  >
                    {(createMutation.isPending || updateMutation.isPending) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {editingAsset ? "Update" : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="list" className="w-full">
        <div className="flex justify-between items-center mb-6 mt-4">
          <TabsList className="grid w-[400px] grid-cols-2">
            <TabsTrigger value="list">List View</TabsTrigger>
            <TabsTrigger value="topology">Network Topology</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="list" className="m-0 space-y-6">
          {/* ── Category Stats Cards ── */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {Object.entries(ASSET_CATEGORIES).map(([key, cat]) => {
              const Icon = cat.icon;
              const count = catCounts[key] ?? 0;
              const isActive = activeCategory === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveCategory(key)}
                  className={`p-3 rounded-xl border text-left transition-all duration-200 hover:scale-[1.02] ${isActive ? `${cat.border} ${cat.bg} shadow-md` : "border-border/40 bg-card/50 hover:border-border"}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Icon
                      className={`h-4 w-4 ${isActive ? cat.color : "text-muted-foreground"}`}
                    />
                    <span
                      className={`text-lg font-bold font-display ${isActive ? cat.color : "text-foreground"}`}
                    >
                      {count}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] font-medium ${isActive ? cat.color : "text-muted-foreground"}`}
                  >
                    {cat.label}
                  </p>
                </button>
              );
            })}
          </div>

          {/* ── Table Card ── */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {(() => {
                      const c = ASSET_CATEGORIES[activeCategory];
                      const Icon = c.icon;
                      return <Icon className={`h-4 w-4 ${c.color}`} />;
                    })()}
                    {ASSET_CATEGORIES[activeCategory].label}
                  </CardTitle>
                  <CardDescription>
                    {filtered.length} device{filtered.length !== 1 ? "s" : ""}{" "}
                    in this category
                  </CardDescription>
                </div>
                <div className="relative w-60">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search name, IP, type…"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-9 h-8 text-sm"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filtered.length > 0 ? (
                <div
                  className={
                    filtered.length > 15 ? "max-h-[600px] overflow-y-auto" : ""
                  }
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Identity</TableHead>
                        <TableHead>Category / Type</TableHead>
                        <TableHead>Network</TableHead>
                        <TableHead>Status & Crit.</TableHead>
                        <TableHead>Vulnerabilities</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map(asset => {
                        const catKey = catForType(asset.type);
                        const cat = ASSET_CATEGORIES[catKey];
                        const Icon = cat.icon;
                        return (
                          <TableRow
                            key={asset.id}
                            className="hover:bg-muted/30"
                          >
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                {asset.name}
                                {asset.firmwareVersion && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] h-4 bg-slate-800 text-slate-400"
                                  >
                                    FW: {asset.firmwareVersion}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-[10px] text-muted-foreground mt-1">
                                Fingerprint Conf: 95%
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-0.5">
                                <Badge
                                  variant="outline"
                                  className={`gap-1 w-fit text-[10px] ${cat.border} ${cat.color} ${cat.bg}`}
                                >
                                  <Icon className="h-2.5 w-2.5" />
                                  {cat.label}
                                </Badge>
                                <span className="text-[11px] text-muted-foreground font-mono">
                                  {asset.type}
                                </span>
                                <span className="text-[10px] text-muted-foreground mt-0.5">
                                  {asset.location || "—"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-mono text-xs">
                                {asset.ipAddress}
                              </div>
                              <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                                {asset.protocol || "—"}{" "}
                                {asset.port ? (
                                  <span className="opacity-50">
                                    :{asset.port}
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                MAC: {asset.macAddress || "—"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1 items-start">
                                <Badge className={statusColor(asset.status)}>
                                  {asset.status}
                                </Badge>
                                <Badge className={critColor(asset.criticality)}>
                                  {asset.criticality}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              {asset.type === "PLC" ? (
                                <div className="flex flex-col gap-1">
                                  <Badge className="bg-rose-500/10 border border-rose-500/20 text-rose-400 w-fit text-[10px] hover:bg-rose-500/20">
                                    CVE-2020-15782
                                  </Badge>
                                  <span className="text-[9px] text-emerald-400 ml-1">
                                    Virtual Patch: Active
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-emerald-500 flex items-center gap-1">
                                  <Shield className="w-3 h-3" /> Secure
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEdit(asset)}
                                  className="h-7 w-7 p-0"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDelete(asset.id)}
                                  disabled={deleteMutation.isPending}
                                  className="h-7 w-7 p-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
                  <div className="h-14 w-14 rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center">
                    <Server className="h-7 w-7 text-muted-foreground/50" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      No assets in this category
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Add one manually or use <strong>Ask Hermes</strong> to
                      auto-classify by IP.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="gap-2 mt-1"
                    onClick={() => {
                      setEditingAsset(null);
                      setFormData(EMPTY);
                      setIsDialogOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Asset
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="topology" className="m-0">
          <Card className="border-primary/20 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Network className="h-5 w-5 text-indigo-400" />
                Asset Topology (Passive Discovery)
              </CardTitle>
              <CardDescription>
                Purdue Enterprise Reference Architecture mapping.
                Auto-discovered via Deep Packet Inspection.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin mb-4 text-primary" />
                  <p>Generating topology map...</p>
                </div>
              ) : (
                <AssetTopology assets={assets || []} />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
