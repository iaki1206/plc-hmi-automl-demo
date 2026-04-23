import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  ShieldCheck
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

type IncidentFormData = {
  title: string;
  description: string;
  type: "Unauthorized Access" | "DoS Attack" | "MITM Attack" | "Malicious Code" | "Configuration Error" | "Anomaly" | "Policy Violation" | "Other";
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
    onError: (error) => {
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
    onError: (error) => {
      toast.error(`Failed to update incident: ${error.message}`);
    },
  });

  const syncFromHaiMutation = trpc.incidents.syncFromHai.useMutation({
    onSuccess: (data) => {
      utils.incidents.list.invalidate();
      toast.success(`Synced ${data.synced} new HAI attack events as incidents (${data.skipped} already existed)`);
    },
    onError: (error) => {
      toast.error(`HAI sync failed: ${error.message}`);
    },
  });

  const addLogMutation = trpc.incidents.addLog.useMutation({
    onSuccess: () => {
      if (selectedIncident) {
        utils.incidents.getLogs.invalidate({ incidentId: selectedIncident.id });
      }
      setLogMessage("");
      toast.success("Log entry added");
    },
    onError: (error) => {
      toast.error(`Failed to add log: ${error.message}`);
    },
  });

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

  const filteredIncidents = incidents?.filter((incident) => {
    const matchesSearch = 
      incident.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.sourceIp?.includes(searchQuery) ||
      incident.targetIp?.includes(searchQuery);
    
    const matchesStatus = statusFilter === "all" || incident.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "Critical": return "bg-red-500/10 text-red-500 border-red-500/20";
      case "High": return "bg-orange-500/10 text-orange-500 border-orange-500/20";
      case "Medium": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "Low": return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default: return "bg-gray-500/10 text-gray-500 border-gray-500/20";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Resolved": return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
      case "Mitigated": return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "Investigating": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "Open": return "bg-red-500/10 text-red-500 border-red-500/20";
      case "False Positive": return "bg-gray-500/10 text-gray-500 border-gray-500/20";
      default: return "bg-gray-500/10 text-gray-500 border-gray-500/20";
    }
  };

  const getLogIcon = (logType: string) => {
    switch (logType) {
      case "success": return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case "error": return <XCircle className="h-4 w-4 text-red-500" />;
      case "warning": return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Incident Management</h1>
          <p className="text-muted-foreground mt-1">Track and respond to security threats</p>
        </div>
        <div className="flex gap-2">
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
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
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
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Brief description of the incident"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed description of what happened..."
                  rows={4}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Type *</Label>
                  <Select value={formData.type} onValueChange={(value: any) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Unauthorized Access">Unauthorized Access</SelectItem>
                      <SelectItem value="DoS Attack">DoS Attack</SelectItem>
                      <SelectItem value="MITM Attack">MITM Attack</SelectItem>
                      <SelectItem value="Malicious Code">Malicious Code</SelectItem>
                      <SelectItem value="Configuration Error">Configuration Error</SelectItem>
                      <SelectItem value="Anomaly">Anomaly</SelectItem>
                      <SelectItem value="Policy Violation">Policy Violation</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="severity">Severity *</Label>
                  <Select value={formData.severity} onValueChange={(value: any) => setFormData({ ...formData, severity: value })}>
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
                    onChange={(e) => setFormData({ ...formData, sourceIp: e.target.value })}
                    placeholder="192.168.1.100"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="targetIp">Target IP</Label>
                  <Input
                    id="targetIp"
                    value={formData.targetIp}
                    onChange={(e) => setFormData({ ...formData, targetIp: e.target.value })}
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
                    onChange={(e) => setFormData({ ...formData, detectionMethod: e.target.value })}
                    placeholder="AutoML"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="affectedProtocol">Affected Protocol</Label>
                  <Input
                    id="affectedProtocol"
                    value={formData.affectedProtocol}
                    onChange={(e) => setFormData({ ...formData, affectedProtocol: e.target.value })}
                    placeholder="Modbus TCP"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Incident
                </Button>
              </DialogFooter>
            </form>          </DialogContent>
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
                  onChange={(e) => setSearchQuery(e.target.value)}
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
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredIncidents && filteredIncidents.length > 0 ? (
            <div className={filteredIncidents.length > 15 ? "max-h-[600px] overflow-y-auto" : ""}>
              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Detected</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIncidents.map((incident) => (
                  <TableRow key={incident.id}>
                    <TableCell className="font-medium">{incident.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        {incident.type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getSeverityColor(incident.severity)}>{incident.severity}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(incident.status)}>{incident.status}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(incident.detectedAt), "MMM d, yyyy HH:mm")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewDetails(incident)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <ShieldCheck className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">System Secure</h3>
              <p className="text-muted-foreground mb-4">System is active and monitoring. No security incidents have been detected.</p>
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
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {selectedIncident && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                  {selectedIncident.title}
                </DialogTitle>
                <DialogDescription>
                  Incident #{selectedIncident.id} • Detected {format(new Date(selectedIncident.detectedAt), "MMM d, yyyy 'at' HH:mm")}
                </DialogDescription>
              </DialogHeader>

              <Tabs defaultValue="details" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="timeline">Timeline</TabsTrigger>
                  <TabsTrigger value="actions">Actions</TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground">Type</Label>
                      <p className="font-medium">{selectedIncident.type}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Severity</Label>
                      <Badge className={getSeverityColor(selectedIncident.severity)}>{selectedIncident.severity}</Badge>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Status</Label>
                      <Badge className={getStatusColor(selectedIncident.status)}>{selectedIncident.status}</Badge>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Detection Method</Label>
                      <p className="font-medium">{selectedIncident.detectionMethod || "—"}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Source IP</Label>
                      <p className="font-mono text-sm">{selectedIncident.sourceIp || "—"}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Target IP</Label>
                      <p className="font-mono text-sm">{selectedIncident.targetIp || "—"}</p>
                    </div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Description</Label>
                    <p className="mt-2 text-sm">{selectedIncident.description}</p>
                  </div>
                </TabsContent>

                <TabsContent value="timeline" className="space-y-4">
                  <div className="space-y-3">
                    {incidentLogs && incidentLogs.length > 0 ? (
                      incidentLogs.map((log) => (
                        <div key={log.id} className="flex gap-3 p-3 rounded-md bg-muted/50">
                          <div className="mt-0.5">{getLogIcon(log.logType)}</div>
                          <div className="flex-1">
                            <p className="text-sm">{log.message}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {format(new Date(log.timestamp), "MMM d, yyyy HH:mm:ss")}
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
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add a timeline entry..."
                      value={logMessage}
                      onChange={(e) => setLogMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleAddLog();
                        }
                      }}
                    />
                    <Button onClick={handleAddLog} disabled={!logMessage.trim() || addLogMutation.isPending}>
                      Add
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="actions" className="space-y-4">
                  <div className="space-y-3">
                    <Label>Change Status</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {["Open", "Investigating", "Mitigated", "Resolved", "False Positive"].map((status) => (
                        <Button
                          key={status}
                          variant={selectedIncident.status === status ? "default" : "outline"}
                          onClick={() => handleStatusChange(status)}
                          disabled={updateMutation.isPending}
                        >
                          {status}
                        </Button>
                      ))}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
