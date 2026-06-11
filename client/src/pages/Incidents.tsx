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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertTriangle,
  Plus,
  Eye,
  Loader2,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Info,
  DatabaseZap,
  ShieldCheck,
  BookOpen,
  ExternalLink,
  Copy,
  FileText,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import RiskScoreBreakdown, {
  computeRiskScore,
  deriveFactorsFromSeverity,
} from "@/components/RiskScoreBreakdown";

type IncidentFormData = {
  title: string;
  description: string;
  type:
    | "Unauthorized Access"
    | "DoS Attack"
    | "MITM Attack"
    | "Malicious Code"
    | "Configuration Error"
    | "Anomaly"
    | "Policy Violation"
    | "Other";
  severity: "Low" | "Medium" | "High" | "Critical";
  sourceIp: string;
  targetIp: string;
  detectionMethod: string;
  affectedProtocol: string;
};

const initialFormData: IncidentFormData = {
  title: "",
  description: "",
  type: "Anomaly",
  severity: "Medium",
  sourceIp: "",
  targetIp: "",
  detectionMethod: "AutoML",
  affectedProtocol: "Modbus TCP",
};

export default function Incidents() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [formData, setFormData] = useState<IncidentFormData>(initialFormData);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [logMessage, setLogMessage] = useState("");

  const utils = trpc.useUtils();
  const { data: incidents, isLoading } = trpc.incidents.list.useQuery();
  const { data: incidentLogs } = trpc.incidents.getLogs.useQuery(
    { incidentId: selectedIncident?.id },
    { enabled: !!selectedIncident }
  );

  const createMutation = trpc.incidents.create.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      toast.success("Incident created successfully");
      setIsCreateDialogOpen(false);
      setFormData(initialFormData);
    },
    onError: error => {
      toast.error(`Failed to create incident: ${error.message}`);
    },
  });

  const updateMutation = trpc.incidents.update.useMutation({
    onSuccess: () => {
      utils.incidents.list.invalidate();
      if (selectedIncident) {
        utils.incidents.getById.invalidate({ id: selectedIncident.id });
      }
      toast.success("Incident updated successfully");
    },
    onError: error => {
      toast.error(`Failed to update incident: ${error.message}`);
    },
  });

  const syncFromHaiMutation = trpc.incidents.syncFromHai.useMutation({
    onSuccess: data => {
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success(
        `Synced ${data.synced} new HAI attack events as incidents (${data.skipped} already existed)`
      );
    },
    onError: error => {
      toast.error(`HAI sync failed: ${error.message}`);
    },
  });

  const resolveOldMutation = trpc.incidents.resolveOld.useMutation({
    onSuccess: data => {
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success("Old incidents resolved", {
        description: `Resolved ${data.resolved} incidents older than 24h`,
      });
    },
    onError: error => {
      toast.error(`Bulk resolve failed: ${error.message}`);
    },
  });

  const clipToResearchMutation = trpc.research.create.useMutation({
    onSuccess: () => {
      toast.success("Clipped to Research Notebook");
    },
    onError: error => {
      toast.error(`Failed to clip: ${error.message}`);
    },
  });

  const handleClipToResearch = (incident: any) => {
    clipToResearchMutation.mutate({
      title: `Analysis: ${incident.title}`,
      content: `Investigation into incident #${incident.id}.\nType: ${incident.type}\nSeverity: ${incident.severity}\nDescription: ${incident.description}\nSource: ${incident.sourceIp} -> Target: ${incident.targetIp}`,
      sourceType: "alert",
      sourceId: String(incident.id),
      tags: `incident,${incident.type.toLowerCase().replace(/\s+/g, "-")},${incident.severity.toLowerCase()}`,
    });
  };

  const addLogMutation = trpc.incidents.addLog.useMutation({
    onSuccess: () => {
      if (selectedIncident) {
        utils.incidents.getLogs.invalidate({ incidentId: selectedIncident.id });
      }
      setLogMessage("");
      toast.success("Log entry added");
    },
    onError: error => {
      toast.error(`Failed to add log: ${error.message}`);
    },
  });

  const copyText = async (text: string, successLabel: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successLabel);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.top = "0";
        textarea.style.left = "0";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        toast.success(successLabel);
      } catch {
        toast.error("Copy failed");
      }
    }
  };

  const buildIncidentSummary = (incident: any) => {
    const lines = [
      `Incident #${incident?.id ?? "—"}: ${incident?.title ?? ""}`.trim(),
      `Type: ${incident?.type ?? "—"}`,
      `Severity: ${incident?.severity ?? "—"}`,
      `Status: ${incident?.status ?? "—"}`,
      incident?.detectedAt
        ? `Detected: ${format(new Date(incident.detectedAt), "yyyy-MM-dd HH:mm")}`
        : null,
      incident?.sourceIp ? `Source IP: ${incident.sourceIp}` : null,
      incident?.targetIp ? `Target IP: ${incident.targetIp}` : null,
      incident?.affectedProtocol
        ? `Protocol: ${incident.affectedProtocol}`
        : null,
      incident?.detectionMethod
        ? `Detection: ${incident.detectionMethod}`
        : null,
      "",
      "Description:",
      String(incident?.description ?? "").trim(),
    ].filter((x): x is string => typeof x === "string" && x.length > 0);
    return lines.join("\n");
  };

  const exportIncidentBoxPdf = async (incident: any) => {
    try {
      toast.info("Generating PDF...", {
        description: "Capturing the incident box exactly as displayed.",
      });
      const el = document.getElementById("incident-pdf-box");
      if (!el) throw new Error("Incident box not found");

      const toHide = Array.from(
        el.querySelectorAll('[data-export-hide="1"]')
      ) as HTMLElement[];
      const prev = toHide.map(node => ({ node, display: node.style.display }));
      for (let i = 0; i < toHide.length; i++) toHide[i].style.display = "none";
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => resolve())
      );

      const canvas = await html2canvas(el, {
        scale: Math.max(2, Math.min(3, window.devicePixelRatio || 2)),
        useCORS: true,
        backgroundColor: null,
        logging: false,
      });

      for (let i = 0; i < prev.length; i++)
        prev[i].node.style.display = prev[i].display;

      const imgData = canvas.toDataURL("image/png", 1.0);
      const w = canvas.width;
      const h = canvas.height;
      const orientation = w >= h ? "landscape" : "portrait";

      const pdf = new jsPDF({
        orientation,
        unit: "px",
        format: [w, h],
        compress: true,
      });

      pdf.addImage(imgData, "PNG", 0, 0, w, h, undefined, "FAST");
      pdf.save(`incident-${String(incident?.id ?? "export")}.pdf`);
      toast.success("PDF exported");
    } catch (e: any) {
      toast.error("PDF export failed", {
        description: String(e?.message ?? e ?? ""),
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    createMutation.mutate({
      ...formData,
      sourceIp: formData.sourceIp || undefined,
      targetIp: formData.targetIp || undefined,
      detectionMethod: formData.detectionMethod || undefined,
      affectedProtocol: formData.affectedProtocol || undefined,
      detectedAt: new Date(),
    });
  };

  const handleViewDetails = (incident: any) => {
    setSelectedIncident(incident);
    try {
      if (incident?.id != null) {
        localStorage.setItem("lastIncidentId", String(incident.id));
      }
    } catch {
      // ignore
    }
    setIsDetailDialogOpen(true);
  };

  const handleStatusChange = (status: string) => {
    if (selectedIncident) {
      updateMutation.mutate({
        id: selectedIncident.id,
        status: status as any,
        resolvedAt: status === "Resolved" ? new Date() : undefined,
      });
    }
  };

  const handleAddLog = () => {
    if (!logMessage.trim() || !selectedIncident) return;

    addLogMutation.mutate({
      incidentId: selectedIncident.id,
      logType: "info",
      message: logMessage,
    });
  };

  const filteredIncidents = incidents?.filter(incident => {
    const matchesSearch =
      incident.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.sourceIp?.includes(searchQuery) ||
      incident.targetIp?.includes(searchQuery);

    const matchesStatus =
      statusFilter === "all" || incident.status === statusFilter;
    const matchesType = typeFilter === "all" || incident.type === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "Critical":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "High":
        return "bg-orange-500/10 text-orange-500 border-orange-500/20";
      case "Medium":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "Low":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/20";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Resolved":
        return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
      case "Mitigated":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "Investigating":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "Open":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "False Positive":
        return "bg-gray-500/10 text-gray-500 border-gray-500/20";
      default:
        return "bg-gray-500/10 text-gray-500 border-gray-500/20";
    }
  };

  const getLogIcon = (logType: string) => {
    switch (logType) {
      case "success":
        return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case "error":
        return <XCircle className="h-4 w-4 text-red-500" />;
      case "warning":
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Incident Management
          </h1>
          <p className="text-muted-foreground mt-1">
            Track and respond to security threats
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => resolveOldMutation.mutate()}
            disabled={resolveOldMutation.isPending}
          >
            {resolveOldMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
            Resolve Old (&gt;24h)
          </Button>
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => syncFromHaiMutation.mutate()}
            disabled={syncFromHaiMutation.isPending}
          >
            {syncFromHaiMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <DatabaseZap className="h-4 w-4 text-blue-400" />
            )}
            Sync from HAI Data
          </Button>
          <Dialog
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
          >
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Create Incident
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Incident</DialogTitle>
                <DialogDescription>
                  Report a security incident or anomaly detected in the system.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={e =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    placeholder="Brief description of the incident"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description *</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={e =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder="Detailed description of what happened..."
                    rows={4}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Type *</Label>
                    <Select
                      value={formData.type}
                      onValueChange={(value: any) =>
                        setFormData({ ...formData, type: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Unauthorized Access">
                          Unauthorized Access
                        </SelectItem>
                        <SelectItem value="DoS Attack">DoS Attack</SelectItem>
                        <SelectItem value="MITM Attack">MITM Attack</SelectItem>
                        <SelectItem value="Malicious Code">
                          Malicious Code
                        </SelectItem>
                        <SelectItem value="Configuration Error">
                          Configuration Error
                        </SelectItem>
                        <SelectItem value="Anomaly">Anomaly</SelectItem>
                        <SelectItem value="Policy Violation">
                          Policy Violation
                        </SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="severity">Severity *</Label>
                    <Select
                      value={formData.severity}
                      onValueChange={(value: any) =>
                        setFormData({ ...formData, severity: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Low">Low</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="sourceIp">Source IP</Label>
                    <Input
                      id="sourceIp"
                      value={formData.sourceIp}
                      onChange={e =>
                        setFormData({ ...formData, sourceIp: e.target.value })
                      }
                      placeholder="192.168.1.100"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="targetIp">Target IP</Label>
                    <Input
                      id="targetIp"
                      value={formData.targetIp}
                      onChange={e =>
                        setFormData({ ...formData, targetIp: e.target.value })
                      }
                      placeholder="192.168.1.50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="detectionMethod">Detection Method</Label>
                    <Input
                      id="detectionMethod"
                      value={formData.detectionMethod}
                      onChange={e =>
                        setFormData({
                          ...formData,
                          detectionMethod: e.target.value,
                        })
                      }
                      placeholder="AutoML"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="affectedProtocol">Affected Protocol</Label>
                    <Input
                      id="affectedProtocol"
                      value={formData.affectedProtocol}
                      onChange={e =>
                        setFormData({
                          ...formData,
                          affectedProtocol: e.target.value,
                        })
                      }
                      placeholder="Modbus TCP"
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Create Incident
                  </Button>
                </DialogFooter>
              </form>{" "}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>All Incidents</CardTitle>
              <CardDescription>
                {incidents?.length || 0} incidents tracked in the system
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search incidents..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Open">Open</SelectItem>
                  <SelectItem value="Investigating">Investigating</SelectItem>
                  <SelectItem value="Mitigated">Mitigated</SelectItem>
                  <SelectItem value="Resolved">Resolved</SelectItem>
                  <SelectItem value="False Positive">False Positive</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-44" id="incidents-type-filter">
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="Unauthorized Access">
                    Unauthorized Access
                  </SelectItem>
                  <SelectItem value="DoS Attack">DoS Attack</SelectItem>
                  <SelectItem value="MITM Attack">MITM Attack</SelectItem>
                  <SelectItem value="Malicious Code">Malicious Code</SelectItem>
                  <SelectItem value="Configuration Error">
                    Configuration Error
                  </SelectItem>
                  <SelectItem value="Anomaly">Anomaly</SelectItem>
                  <SelectItem value="Policy Violation">
                    Policy Violation
                  </SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredIncidents && filteredIncidents.length > 0 ? (
            <div
              className={
                filteredIncidents.length > 15
                  ? "max-h-[600px] overflow-y-auto"
                  : ""
              }
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Detected</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIncidents.map(incident => (
                    <TableRow key={incident.id}>
                      <TableCell className="font-medium">
                        {incident.title}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          {incident.type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getSeverityColor(incident.severity)}>
                          {incident.severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const s = computeRiskScore(
                            deriveFactorsFromSeverity(
                              incident.severity,
                              incident.type
                            )
                          );
                          const color =
                            s.band === "Critical"
                              ? "text-rose-400"
                              : s.band === "High"
                                ? "text-orange-400"
                                : s.band === "Medium"
                                  ? "text-amber-400"
                                  : "text-emerald-400";
                          const bar =
                            s.band === "Critical"
                              ? "bg-rose-500"
                              : s.band === "High"
                                ? "bg-orange-500"
                                : s.band === "Medium"
                                  ? "bg-amber-400"
                                  : "bg-emerald-500";
                          return (
                            <div className="flex items-center gap-2 min-w-[90px]">
                              <span
                                className={`font-mono font-bold text-sm ${color}`}
                              >
                                {s.raw.toFixed(0)}
                              </span>
                              <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${bar}`}
                                  style={{ width: `${s.raw}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(incident.status)}>
                          {incident.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(
                          new Date(incident.detectedAt),
                          "MMM d, yyyy HH:mm"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(incident)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <ShieldCheck className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">
                System Secure
              </h3>
              <p className="text-muted-foreground mb-4">
                System is active and monitoring. No security incidents have been
                detected.
              </p>
              {incidents?.length === 0 && (
                <Button
                  variant="outline"
                  onClick={() => syncFromHaiMutation.mutate()}
                  disabled={syncFromHaiMutation.isPending}
                >
                  {syncFromHaiMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Syncing Historical Data...
                    </>
                  ) : (
                    <>
                      <DatabaseZap className="h-4 w-4 mr-2 text-blue-400" />
                      Load Sample Data
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Incident Detail Dialog */}
      <Dialog open={isDetailDialogOpen} onOpenChange={setIsDetailDialogOpen}>
        <DialogContent className="w-full max-w-[95vw] lg:max-w-5xl xl:max-w-6xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
          {selectedIncident && (
            <>
              <div
                id="incident-pdf-box"
                className="rounded-lg border bg-card p-6 shadow-lg"
              >
                <DialogHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <DialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-destructive" />
                        <span className="truncate">
                          {selectedIncident.title}
                        </span>
                      </DialogTitle>
                      <DialogDescription>
                        Incident #{selectedIncident.id} • Detected{" "}
                        {format(
                          new Date(selectedIncident.detectedAt),
                          "MMM d, yyyy 'at' HH:mm"
                        )}
                      </DialogDescription>
                    </div>
                    <div className="flex gap-2" data-export-hide="1">
                      <Button
                        variant="outline"
                        className="gap-2"
                        onClick={() => exportIncidentBoxPdf(selectedIncident)}
                      >
                        <FileText className="h-4 w-4" />
                        Export PDF
                      </Button>
                    </div>
                  </div>
                </DialogHeader>

                <Tabs defaultValue="details" className="w-full">
                  <TabsList className="grid w-full grid-cols-5">
                    <TabsTrigger value="details">Details</TabsTrigger>
                    <TabsTrigger value="mitre">MITRE ATT&CK</TabsTrigger>
                    <TabsTrigger value="risk">Risk Score</TabsTrigger>
                    <TabsTrigger value="timeline">Timeline</TabsTrigger>
                    <TabsTrigger value="actions">Operator Actions</TabsTrigger>
                  </TabsList>

                  <TabsContent value="details" className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-muted-foreground">Type</Label>
                        <p className="font-medium">{selectedIncident.type}</p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">
                          Severity
                        </Label>
                        <Badge
                          className={getSeverityColor(
                            selectedIncident.severity
                          )}
                        >
                          {selectedIncident.severity}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">Status</Label>
                        <Badge
                          className={getStatusColor(selectedIncident.status)}
                        >
                          {selectedIncident.status}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">
                          Detection Method
                        </Label>
                        <p className="font-medium">
                          {selectedIncident.detectionMethod || "—"}
                        </p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">
                          Source IP
                        </Label>
                        <p className="font-mono text-sm">
                          {selectedIncident.sourceIp || "—"}
                        </p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">
                          Target IP
                        </Label>
                        <p className="font-mono text-sm">
                          {selectedIncident.targetIp || "—"}
                        </p>
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">
                        Description
                      </Label>
                      <p className="mt-2 text-sm">
                        {selectedIncident.description}
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="mitre" className="space-y-4">
                    {(() => {
                      const desc = selectedIncident?.description || "";
                      const mitreMatch = desc.match(
                        /\*\*MITRE Mapping:\*\* (T\d+) - (.*?) \((.*?)\)/
                      );
                      const mitreId = mitreMatch ? mitreMatch[1] : "T0821";
                      const mitreTechnique = mitreMatch
                        ? mitreMatch[2]
                        : "Exploit Public-Facing Application";
                      const mitreTactic = mitreMatch
                        ? mitreMatch[3]
                        : "Initial Access";
                      const impactMatch = desc.match(/\*\*Impact:\*\* (.*)/);
                      const impact = impactMatch
                        ? impactMatch[1]
                        : "VOLTZYTE observed exploiting CVE-2023-XXXX against Modicon PLCs using this technique to gain initial access to the OT perimeter.";

                      return (
                        <div className="bg-slate-900/50 border border-indigo-500/30 rounded-xl p-5">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <Badge
                                  variant="outline"
                                  className="font-mono text-[10px] bg-slate-800 text-slate-300"
                                >
                                  {mitreId}
                                </Badge>
                                <Badge className="bg-rose-500/20 text-rose-400">
                                  DETECTED
                                </Badge>
                              </div>
                              <h3 className="text-lg font-bold text-white">
                                {mitreTechnique}
                              </h3>
                              <p className="text-sm text-slate-400">
                                Tactic: {mitreTactic}
                              </p>
                            </div>
                            <a
                              href={`https://attack.mitre.org/techniques/${mitreId}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                            >
                              MITRE Profile <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div className="bg-slate-800/50 p-4 rounded-lg">
                              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Info className="w-3 h-3" /> Real-World Impact
                              </h4>
                              <p className="text-sm text-slate-300">
                                <strong>{impact}</strong>
                              </p>
                            </div>
                            <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-lg">
                              <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Shield className="w-3 h-3" /> Recommended
                                Mitigations
                              </h4>
                              <ul className="text-sm text-indigo-100 space-y-1 list-disc list-inside">
                                <li>
                                  M0801: Minimize OT Exposure (Isolate from IT)
                                </li>
                                <li>
                                  M0804: Restrict Web-Based Management
                                  Interfaces
                                </li>
                                <li>M0807: Segment Control Network</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </TabsContent>

                  <TabsContent value="risk" className="space-y-4">
                    <RiskScoreBreakdown
                      incidentId={selectedIncident.id}
                      severity={selectedIncident.severity}
                      incidentType={selectedIncident.type}
                    />
                  </TabsContent>

                  <TabsContent value="timeline" className="space-y-4">
                    <div className="space-y-3">
                      {incidentLogs && incidentLogs.length > 0 ? (
                        incidentLogs.map(log => (
                          <div
                            key={log.id}
                            className="flex gap-3 p-3 rounded-md bg-muted/50"
                          >
                            <div className="mt-0.5">
                              {getLogIcon(log.logType)}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm">{log.message}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {format(
                                  new Date(log.timestamp),
                                  "MMM d, yyyy HH:mm:ss"
                                )}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <Clock className="h-8 w-8 mx-auto mb-2" />
                          <p>No timeline entries yet</p>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2" data-export-hide="1">
                      <Input
                        placeholder="Add a timeline entry..."
                        value={logMessage}
                        onChange={e => setLogMessage(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleAddLog();
                          }
                        }}
                      />
                      <Button
                        onClick={handleAddLog}
                        disabled={
                          !logMessage.trim() || addLogMutation.isPending
                        }
                      >
                        Add
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="actions" className="space-y-4">
                    <div className="space-y-3">
                      <Label>Change Status</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          "Open",
                          "Investigating",
                          "Mitigated",
                          "Resolved",
                          "False Positive",
                        ].map(status => (
                          <Button
                            key={status}
                            variant={
                              selectedIncident.status === status
                                ? "default"
                                : "outline"
                            }
                            onClick={() => handleStatusChange(status)}
                            disabled={updateMutation.isPending}
                          >
                            {status}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border">
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-rose-400">
                        <AlertTriangle className="w-4 h-4" />
                        Critical Incident Checklist (Operator Actions)
                      </h3>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2 bg-muted/30 p-2 rounded">
                          <Checkbox id="check1" />
                          <label
                            htmlFor="check1"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            Verify physical process state in SCADA/HMI (Check
                            for active alarms)
                          </label>
                        </div>
                        <div className="flex items-center space-x-2 bg-muted/30 p-2 rounded">
                          <Checkbox id="check2" />
                          <label
                            htmlFor="check2"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            Isolate affected subnet from Enterprise Network (DMZ
                            Firewalls)
                          </label>
                        </div>
                        <div className="flex items-center space-x-2 bg-muted/30 p-2 rounded">
                          <Checkbox id="check3" />
                          <label
                            htmlFor="check3"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            Notify Process Safety Manager & Plant Shift
                            Supervisor
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t">
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="outline"
                          className="w-full gap-2 border-primary/50 text-primary hover:bg-primary/10"
                          onClick={() => handleClipToResearch(selectedIncident)}
                          disabled={clipToResearchMutation.isPending}
                        >
                          {clipToResearchMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <BookOpen className="h-4 w-4" />
                          )}
                          Clip to Research Notebook
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full gap-2"
                          onClick={() =>
                            copyText(
                              buildIncidentSummary(selectedIncident),
                              "Incident summary copied"
                            )
                          }
                          disabled={!selectedIncident}
                        >
                          <Copy className="h-4 w-4" />
                          Copy Summary
                        </Button>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
