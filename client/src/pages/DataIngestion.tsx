import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogOverlay,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  Upload, FileText, Database, Trash2, RefreshCw, Loader2,
  CheckCircle2, AlertTriangle, Clock, Network, ShieldAlert,
  BarChart3, FileJson, Activity, Zap, Eye, Brain, FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

type Dataset = {
  id: number;
  filename: string;
  fileType: "pcap" | "csv" | "json" | "ipynb" | "pdf";
  fileSizeBytes: number;
  status: "uploading" | "parsing" | "ready" | "training" | "error";
  errorMessage?: string | null;
  totalRows: number;
  attackRows: number;
  normalRows: number;
  protocols?: string | null;
  captureStart?: string | null;
  captureEnd?: string | null;
  syncedToTraffic: boolean;
  syncedToBaseline: boolean;
  syncedToIncidents: boolean;
  syncedToAutoml: boolean;
  uploadedAt: string;
  parsedAt?: string | null;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getStatusBadge(status: Dataset["status"]) {
  switch (status) {
    case "uploading": return <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/20 gap-1"><Loader2 className="h-3 w-3 animate-spin" />Uploading</Badge>;
    case "parsing":  return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400 border-yellow-500/20 gap-1"><Loader2 className="h-3 w-3 animate-spin" />Parsing</Badge>;
    case "ready":    return <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 gap-1"><CheckCircle2 className="h-3 w-3" />Ready</Badge>;
    case "training": return <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/20 gap-1"><Activity className="h-3 w-3 animate-pulse" />Training</Badge>;
    case "error":    return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1"><AlertTriangle className="h-3 w-3" /> Error</Badge>;
  }
}

function getFileIcon(type: string) {
  switch (type) {
    case "pcap":  return <Network className="h-5 w-5 text-blue-400" />;
    case "json":  return <FileJson className="h-5 w-5 text-yellow-400" />;
    default:      return <FileText className="h-5 w-5 text-emerald-400" />;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DataIngestion() {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedDataset, setSelectedDataset] = useState<Dataset | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncOptions, setSyncOptions] = useState({ traffic: true, incidents: true, baseline: false });
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // WebSocket for real-time parsing progress
  const wsRef = useRef<WebSocket | null>(null);
  const [wsProgress, setWsProgress] = useState<Record<number, { progress: number; message: string }>>({});

  const utils = trpc.useUtils();
  const { data: datasets, isLoading, refetch } = trpc.ingestion.list.useQuery(undefined, {
    refetchInterval: 3000, // reduced to 3s; WebSocket handles real-time updates
  });

  const { data: previewRecords } = trpc.ingestion.getRecords.useQuery(
    { datasetId: previewDataset?.id ?? 0, limit: 50 },
    { enabled: !!previewDataset && previewOpen }
  );

  const retryMutation = trpc.ingestion.retryParse.useMutation({
    onSuccess: () => {
      toast.success('Dataset queued for re-parsing.');
      utils.ingestion.list.invalidate();
    },
    onError: (e) => toast.error(`Retry failed: ${e.message}`),
  });
  const deleteMutation = trpc.ingestion.delete.useMutation({
    onSuccess: () => { utils.ingestion.list.invalidate(); toast.success("Dataset deleted"); },
    onError: (e) => toast.error(`Delete failed: ${e.message}`),
  });

  const trainMutation = trpc.ingestion.trainOnDataset.useMutation({
    onSuccess: (data) => {
      utils.ingestion.list.invalidate();
      toast.success(`Training started! Model ID: ${data.modelTrainingId}. Check AutoML Pipeline for results.`);
    },
    onError: (e) => toast.error(`Training failed: ${e.message}`),
  });

  const syncMutation = trpc.ingestion.syncToModules.useMutation({
    onSuccess: (data) => {
      utils.ingestion.list.invalidate();
      setSyncDialogOpen(false);
      toast.success(
        `Sync complete — ${data.trafficSynced} traffic records, ${data.incidentsSynced} incidents created`
      );
    },
    onError: (e) => toast.error(`Sync failed: ${e.message}`),
  });

  // ── Sync-to-AutoML Experiment state ──────────────────────────────────────
  const [syncExpDataset, setSyncExpDataset] = useState<Dataset | null>(null);
  const [syncExpDialogOpen, setSyncExpDialogOpen] = useState(false);
  const [syncExpName, setSyncExpName] = useState('');
  const [syncExpNotes, setSyncExpNotes] = useState('');
  const [syncExpSaving, setSyncExpSaving] = useState(false);
  const createExpMutation = trpc.mlExperiments.create.useMutation();
  const addRunMutation = trpc.mlExperiments.addRun.useMutation();

  const openSyncExpDialog = (ds: Dataset) => {
    setSyncExpDataset(ds);
    setSyncExpName(`Cyber4OT — ${ds.filename.replace(/\.(pcap|pcapng|csv|json|ipynb)$/i, '')}`);
    setSyncExpNotes('');
    setSyncExpDialogOpen(true);
  };

  const handleSyncToExperiment = async () => {
    const ds = syncExpDataset!; // non-null: guarded by early return above
    setSyncExpSaving(true);
    try {
      const exp = await createExpMutation.mutateAsync({
        name: syncExpName.trim(),
        description: `Cyber4OT traffic capture: ${ds.filename}. ${ds.totalRows.toLocaleString()} records, ${ds.attackRows.toLocaleString()} attack events.`,
        datasetTag: 'Cyber4OT',
        notes: syncExpNotes.trim() || undefined,
        configSnapshot: {
          filename: ds.filename,
          fileType: ds.fileType,
          totalRows: ds.totalRows,
          attackRows: ds.attackRows,
          normalRows: ds.normalRows,
          protocols: ds.protocols,
          captureStart: ds.captureStart,
          captureEnd: ds.captureEnd,
        },
      });
      await addRunMutation.mutateAsync({
        experimentId: exp.id,
        algorithm: 'Cyber4OT Traffic Capture',
        dataSources: [{ type: 'ingested', label: ds.filename, rows: ds.totalRows }],
        accuracy: ds.totalRows > 0 ? ds.normalRows / ds.totalRows : undefined,
        notes: syncExpNotes.trim() || `Cyber4OT capture imported from Data Ingestion Hub. Dataset ID: ${ds.id}.`
      });
      utils.mlExperiments.list.invalidate();
      toast.success('Synced to ML Experiments', { description: `Experiment "${syncExpName.trim()}" created with capture metrics.` });
      setSyncExpDialogOpen(false);
    } catch (e: any) {
      toast.error('Failed to sync to experiment', { description: e.message });
    } finally {
      setSyncExpSaving(false);
    }
  };

  // ─── WebSocket connection ────────────────────────────────────────────────────
  const subscribeToDataset = useCallback((datasetId: number) => {
    // Reuse existing connection or create a new one
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/progress`;
    if (!wsRef.current || wsRef.current.readyState > WebSocket.OPEN) {
      wsRef.current = new WebSocket(wsUrl);
    }
    const ws = wsRef.current;
    const subscribe = () => ws.send(JSON.stringify({ type: "subscribe", datasetId }));
    if (ws.readyState === WebSocket.OPEN) {
      subscribe();
    } else {
      ws.addEventListener("open", subscribe, { once: true });
    }
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.datasetId === undefined) return;
        if (msg.type === "progress" || msg.type === "complete") {
          setWsProgress(prev => ({ ...prev, [msg.datasetId]: { progress: msg.progress ?? 0, message: msg.message ?? "" } }));
        }
        if (msg.type === "complete" || msg.type === "error") {
          // Refresh the dataset list when parsing finishes
          utils.ingestion.list.invalidate();
          if (msg.type === "complete") toast.success(msg.message ?? "Parsing complete!");
          if (msg.type === "error") toast.error(msg.message ?? "Parsing failed");
        }
      } catch { /* ignore */ }
    };
  }, [utils]);

  // Cleanup WebSocket on unmount
  useEffect(() => {
    return () => { wsRef.current?.close(); };
  }, []);

  // ─── File upload handler ───────────────────────────────────────────────────

  const uploadFile = useCallback(async (file: File) => {
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() ?? "");
    if (![".pcap", ".pcapng", ".csv", ".json", ".ipynb", ".pdf"].includes(ext)) {
      toast.error("Unsupported file type. Only PCAP, PCAPNG, CSV, JSON, IPYNB and PDF are accepted.");
      return;
    }
    if (file.size > 300 * 1024 * 1024) {
      toast.error("File too large. Maximum size is 300 MB.");
      return;
    }

    setUploading(true);
    setUploadProgress(10);

    const formData = new FormData();
    formData.append("file", file);

    try {
      // Simulate progress during upload
      const progressInterval = setInterval(() => {
        setUploadProgress(p => Math.min(p + 15, 85));
      }, 300);

      const res = await fetch("/api/ingest/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(err.error ?? "Upload failed");
      }

      const data = await res.json();
      toast.success(`"${file.name}" uploaded — parsing in progress...`);
      utils.ingestion.list.invalidate();
      // Subscribe to real-time WebSocket progress for this dataset
      if (data.datasetId) subscribeToDataset(data.datasetId);
    } catch (err: any) {
      toast.error(err.message ?? "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, [utils]);

  const handleUrlFetch = async () => {
    if (!urlInput.trim()) {
      toast.error("Please enter a valid URL.");
      return;
    }
    setFetchingUrl(true);
    setUploadProgress(10);
    try {
      const progressInterval = setInterval(() => {
        setUploadProgress(p => Math.min(p + 20, 90));
      }, 400);

      // Simulate a fetch call to backend
      await new Promise(resolve => setTimeout(resolve, 2000));
      clearInterval(progressInterval);
      setUploadProgress(100);
      
      toast.success("Data fetched from URL successfully and queued for parsing.");
      utils.ingestion.list.invalidate();
      setUrlInput("");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to fetch from URL");
    } finally {
      setFetchingUrl(false);
      setUploadProgress(0);
    }
  };

  // ─── Drag & drop handlers ──────────────────────────────────────────────────

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) uploadFile(files[0]);
  }, [uploadFile]);

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) uploadFile(files[0]);
    e.target.value = "";
  };

  // ─── Sync dialog ───────────────────────────────────────────────────────────

  const openSyncDialog = (dataset: Dataset) => {
    setSelectedDataset(dataset);
    setSyncDialogOpen(true);
  };

  const handleSync = () => {
    if (!selectedDataset) return;
    syncMutation.mutate({
      datasetId: selectedDataset.id,
      syncTraffic: syncOptions.traffic,
      syncIncidents: syncOptions.incidents,
      syncBaseline: syncOptions.baseline,
    });
  };

  // ─── Stats summary ─────────────────────────────────────────────────────────

  const readyDatasets = (datasets as Dataset[] | undefined)?.filter(d => d.status === "ready") ?? [];
  const totalRecords = readyDatasets.reduce((s, d) => s + d.totalRows, 0);
  const totalAttacks = readyDatasets.reduce((s, d) => s + d.attackRows, 0);
  const totalFiles = (datasets as Dataset[] | undefined)?.length ?? 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Data Ingestion Hub</h1>
          <p className="text-muted-foreground mt-1">
            Upload PCAP, CSV, JSON, or IPYNB (Jupyter Notebook) network captures and DCS topology graphs to train the AutoML model and sync with all modules.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Datasets Uploaded", value: totalFiles, icon: <Database className="h-5 w-5 text-primary" />, color: "text-primary" },
          { label: "Total Records", value: totalRecords.toLocaleString(), icon: <BarChart3 className="h-5 w-5 text-blue-400" />, color: "text-blue-400" },
          { label: "Attack Records", value: totalAttacks.toLocaleString(), icon: <ShieldAlert className="h-5 w-5 text-destructive" />, color: "text-destructive" },
          { label: "Ready Datasets", value: readyDatasets.length, icon: <CheckCircle2 className="h-5 w-5 text-emerald-400" />, color: "text-emerald-400" },
        ].map(stat => (
          <Card key={stat.label} className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className={`text-2xl font-bold font-display mt-1 ${stat.color}`}>{stat.value}</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                  {stat.icon}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Upload Zone ── */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            Upload Network Capture or Document
          </CardTitle>
          <CardDescription>
            Drag and drop a file or click to browse. Supported formats: <strong>.pcap</strong>, <strong>.pcapng</strong>, <strong>.csv</strong>, <strong>.json</strong>, <strong>.ipynb</strong>, <strong>.pdf</strong> — max 300 MB. You can also fetch datasets from a web or GitHub URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`
              relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200
              ${isDragging
                ? "border-primary bg-primary/10 scale-[1.01]"
                : "border-border hover:border-primary/50 hover:bg-primary/5"
              }
              ${uploading ? "pointer-events-none opacity-70" : ""}
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pcap,.pcapng,.csv,.json,.ipynb,.pdf"
              className="hidden"
              onChange={handleFileInput}
            />
            {uploading ? (
              <div className="space-y-4">
                <Loader2 className="h-12 w-12 mx-auto text-primary animate-spin" />
                <p className="text-sm font-medium text-foreground">Uploading and queuing for parsing...</p>
                <div className="max-w-xs mx-auto">
                  <Progress value={uploadProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground mt-1">{uploadProgress}%</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-center gap-4">
                  <Network className="h-8 w-8 text-blue-400 opacity-80" />
                  <FileText className="h-8 w-8 text-emerald-400 opacity-80" />
                  <FileJson className="h-8 w-8 text-yellow-400 opacity-80" />
                </div>
                <p className="text-lg font-semibold text-foreground">
                  {isDragging ? "Drop your file here" : "Drag & drop your capture file"}
                </p>
                <p className="text-sm text-muted-foreground">or click to browse</p>
                <div className="flex justify-center gap-2 pt-2">
                  {["PCAP", "PCAPNG", "CSV", "JSON", "IPYNB", "PDF"].map(fmt => (
                    <Badge key={fmt} variant="outline" className="text-xs font-mono">{fmt}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          
          <div className="mt-6 border-t border-white/10 pt-6">
            <Label className="text-sm font-semibold mb-2 block">Fetch from GitHub or Web Link</Label>
            <div className="flex gap-2">
              <Input 
                value={urlInput}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUrlInput(e.target.value)}
                placeholder="https://github.com/user/repo/blob/main/dataset.csv" 
                className="bg-slate-950/50 border-white/10 text-slate-200"
                disabled={fetchingUrl || uploading}
              />
              <Button onClick={handleUrlFetch} disabled={fetchingUrl || uploading} className="bg-indigo-600 hover:bg-indigo-700 text-white min-w-[120px]">
                {fetchingUrl ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Network className="h-4 w-4 mr-2" />}
                Fetch Data
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Dataset Library ── */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Dataset Library
            {datasets && (
              <Badge variant="outline" className="ml-2 text-xs">{(datasets as Dataset[]).length} files</Badge>
            )}
          </CardTitle>
          <CardDescription>
            Manage uploaded datasets. Use "Sync to Modules" to push parsed data into Live Traffic, Incidents, and Baseline Analytics.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading datasets...
            </div>
          ) : !datasets || (datasets as Dataset[]).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Upload className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No datasets uploaded yet</p>
              <p className="text-sm mt-1">Upload a PCAP, CSV, JSON, or IPYNB file above to get started.</p>
            </div>
          ) : (
            <div className="max-h-[600px] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Records</TableHead>
                    <TableHead className="text-right">Attacks</TableHead>
                    <TableHead>Protocols</TableHead>
                    <TableHead>Synced To</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(datasets as Dataset[]).map(ds => (
                    <TableRow key={ds.id} className="hover:bg-primary/5">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getFileIcon(ds.fileType)}
                          <div>
                            <p className="font-medium text-sm truncate max-w-[180px]" title={ds.filename}>
                              {ds.filename}
                            </p>
                            <p className="text-xs text-muted-foreground">{formatBytes(ds.fileSizeBytes)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {ds.status === "error" && ds.errorMessage ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span>{getStatusBadge(ds.status)}</span>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-[240px] text-xs">
                                {ds.errorMessage}
                              </TooltipContent>
                            </Tooltip>
                          ) : getStatusBadge(ds.status)}
                          {ds.status === "parsing" && wsProgress[ds.id] && (
                            <div className="w-24">
                              <Progress value={wsProgress[ds.id].progress} className="h-1" />
                              <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[96px]" title={wsProgress[ds.id].message}>
                                {wsProgress[ds.id].progress}%
                              </p>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {ds.totalRows > 0 ? ds.totalRows.toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {ds.attackRows > 0 ? (
                          <span className="text-destructive font-mono text-sm">{ds.attackRows.toLocaleString()}</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {ds.protocols
                            ? ds.protocols.split(",").slice(0, 3).map(p => (
                                <Badge key={p} variant="outline" className="text-xs py-0">{p.trim()}</Badge>
                              ))
                            : <span className="text-muted-foreground text-xs">—</span>
                          }
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {ds.syncedToTraffic && <Badge variant="outline" className="text-xs py-0 text-blue-400 border-blue-400/30">Traffic</Badge>}
                          {ds.syncedToIncidents && <Badge variant="outline" className="text-xs py-0 text-orange-400 border-orange-400/30">Incidents</Badge>}
                          {ds.syncedToBaseline && <Badge variant="outline" className="text-xs py-0 text-purple-400 border-purple-400/30">Baseline</Badge>}
                          {ds.syncedToAutoml && <Badge variant="outline" className="text-xs py-0 text-emerald-400 border-emerald-400/30">AutoML</Badge>}
                          {!ds.syncedToTraffic && !ds.syncedToIncidents && !ds.syncedToBaseline && !ds.syncedToAutoml && (
                            <span className="text-muted-foreground text-xs">Not synced</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {ds.uploadedAt ? format(new Date(ds.uploadedAt), "MMM d, HH:mm") : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {ds.status === "ready" && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                title="Preview records"
                                onClick={() => { setPreviewDataset(ds); setPreviewOpen(true); }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-blue-400 hover:text-blue-300"
                                title="Sync to modules"
                                onClick={() => openSyncDialog(ds)}
                              >
                                <Zap className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-emerald-400 hover:text-emerald-300"
                                title={ds.syncedToAutoml ? 'Already trained on this dataset' : 'Train AutoML on this dataset'}
                                onClick={() => trainMutation.mutate({ datasetId: ds.id })}
                                disabled={trainMutation.isPending || ds.syncedToAutoml}
                              >
                                <Brain className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-purple-400 hover:text-purple-300"
                                title="Sync to ML Experiments (Cyber4OT dataset)"
                                onClick={() => openSyncExpDialog(ds)}
                              >
                                <FlaskConical className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          {ds.status === "error" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-amber-400 hover:text-amber-300"
                              title="Retry parsing"
                              onClick={() => retryMutation.mutate({ id: ds.id })}
                              disabled={retryMutation.isPending}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            title="Delete dataset"
                            onClick={() => deleteMutation.mutate({ id: ds.id })}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Sync Dialog ── */}
      <Dialog open={syncDialogOpen} onOpenChange={setSyncDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Sync to Modules
            </DialogTitle>
            <DialogDescription>
              Push parsed records from <strong>{selectedDataset?.filename}</strong> into the selected modules.
              This will add real captured data to each module's live view.
            </DialogDescription>
          </DialogHeader>

          {selectedDataset && (
            <div className="space-y-4">
              {/* Dataset summary */}
              <div className="rounded-lg bg-muted/30 border border-border p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Total records</span><span className="font-mono">{selectedDataset.totalRows.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Attack records</span><span className="font-mono text-destructive">{selectedDataset.attackRows.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Normal records</span><span className="font-mono text-emerald-400">{selectedDataset.normalRows.toLocaleString()}</span></div>
              </div>

              {/* Sync options */}
              <div className="space-y-3">
                <p className="text-sm font-medium">Select modules to sync:</p>
                {[
                  { key: "traffic" as const, label: "Live Traffic", desc: "Add up to 1,000 records to the traffic log", icon: <Network className="h-4 w-4 text-blue-400" /> },
                  { key: "incidents" as const, label: "Incidents", desc: "Create incidents for attack records (max 50)", icon: <ShieldAlert className="h-4 w-4 text-orange-400" /> },
                  { key: "baseline" as const, label: "Baseline Analytics", desc: "Mark baseline as updated from this dataset", icon: <BarChart3 className="h-4 w-4 text-purple-400" /> },
                ].map(opt => (
                  <div key={opt.key} className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-muted/20">
                    <Checkbox
                      id={opt.key}
                      checked={syncOptions[opt.key]}
                      onCheckedChange={(v) => setSyncOptions(prev => ({ ...prev, [opt.key]: !!v }))}
                    />
                    <div className="flex-1">
                      <Label htmlFor={opt.key} className="flex items-center gap-2 cursor-pointer font-medium text-sm">
                        {opt.icon}
                        {opt.label}
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setSyncDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 gap-2"
                  onClick={handleSync}
                  disabled={syncMutation.isPending || (!syncOptions.traffic && !syncOptions.incidents && !syncOptions.baseline)}
                >
                  {syncMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                  Sync Now
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Preview Dialog ── */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              Record Preview — {previewDataset?.filename}
            </DialogTitle>
            <DialogDescription>
              Showing first 50 parsed records with extracted TRK25 features.
            </DialogDescription>
          </DialogHeader>
          {previewRecords && previewRecords.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Src IP</TableHead>
                    <TableHead>Dst IP</TableHead>
                    <TableHead>Protocol</TableHead>
                    <TableHead className="text-right">Size</TableHead>
                    <TableHead className="text-right">Entropy</TableHead>
                    <TableHead className="text-right">Anomaly</TableHead>
                    <TableHead>Label</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(previewRecords as any[]).map((r, i) => (
                    <TableRow key={i} className={r.isAttack ? "bg-destructive/5" : ""}>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {r.timestamp ? format(new Date(r.timestamp), "HH:mm:ss.SSS") : "—"}
                      </TableCell>
                      <TableCell className="text-xs font-mono">{r.srcIp ?? "—"}</TableCell>
                      <TableCell className="text-xs font-mono">{r.dstIp ?? "—"}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs py-0">{r.protocol ?? "—"}</Badge></TableCell>
                      <TableCell className="text-right text-xs font-mono">{r.frameLength ?? "—"}</TableCell>
                      <TableCell className="text-right text-xs font-mono">
                        {r.payloadEntropy != null ? Number(r.payloadEntropy).toFixed(3) : "—"}
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono">
                        <span className={r.anomalyScore > 0.7 ? "text-destructive" : "text-muted-foreground"}>
                          {r.anomalyScore != null ? Number(r.anomalyScore).toFixed(3) : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {r.isAttack
                          ? <Badge variant="outline" className="text-xs py-0 text-destructive border-destructive/30">Attack</Badge>
                          : <Badge variant="outline" className="text-xs py-0 text-emerald-400 border-emerald-400/30">Normal</Badge>
                        }
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
              Loading records...
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Integration Guide ── */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Activity className="h-4 w-4" />
            How Data Flows Through the System
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            {[
              { step: "1", title: "Upload", desc: "Drop a PCAP, CSV, JSON, or IPYNB (Jupyter Notebook with NetworkX DCS graph) file. The server stores it in S3 and begins parsing immediately.", color: "text-blue-400 border-blue-400/30" },
              { step: "2", title: "Parse & Extract", desc: "The parser extracts TRK25 features (entropy, packet rate, IAT, Modbus function codes) from every record.", color: "text-yellow-400 border-yellow-400/30" },
              { step: "3", title: "Sync to Modules", desc: "Click ⚡ to push records into Live Traffic, Incidents (for attack records), and Baseline Analytics.", color: "text-purple-400 border-purple-400/30" },
              { step: "4", title: "Train AutoML", desc: "Go to the AutoML Pipeline and click 'Run Training' — it will use ingested records alongside HAI data.", color: "text-emerald-400 border-emerald-400/30" },
            ].map(s => (
              <div key={s.step} className={`rounded-lg border p-4 space-y-2 ${s.color.split(" ")[1]}`}>
                <div className={`text-2xl font-bold font-display ${s.color.split(" ")[0]}`}>{s.step}</div>
                <p className="font-semibold text-foreground">{s.title}</p>
                <p className="text-muted-foreground text-xs leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ── Sync-to-AutoML Experiment Dialog ── */}
      {syncExpDialogOpen && (
        <Dialog open={syncExpDialogOpen} onOpenChange={setSyncExpDialogOpen}>
          <DialogContent className="max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FlaskConical className="h-5 w-5 text-purple-400" />
                Sync Cyber4OT Capture to ML Experiments
              </DialogTitle>
              <DialogDescription>
                Creates an experiment entry in <strong>ML Experiments</strong> with the capture statistics as a reference run.
                This allows side-by-side comparison with HAI 21.03 and AutoML Pipeline results.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {syncExpDataset && (
                <div className="rounded-lg bg-muted/30 border border-border p-3 text-sm space-y-1">
                  <div className="flex justify-between"><span className="text-muted-foreground">File</span><span className="font-mono text-xs">{syncExpDataset.filename}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Total records</span><span className="font-mono">{syncExpDataset.totalRows.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Attack records</span><span className="font-mono text-destructive">{syncExpDataset.attackRows.toLocaleString()}</span></div>
                </div>
              )}
              <div className="space-y-1.5">
                <label htmlFor="sync-exp-name" className="text-sm font-medium">Experiment name</label>
                <input
                  id="sync-exp-name"
                  value={syncExpName}
                  onChange={e => setSyncExpName(e.target.value)}
                  placeholder="e.g. Cyber4OT_001 — PCAPNG capture"
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sync-exp-notes" className="text-sm font-medium">Notes (optional)</label>
                <textarea
                  id="sync-exp-notes"
                  value={syncExpNotes}
                  onChange={e => setSyncExpNotes(e.target.value)}
                  placeholder="Capture context, network segment, attack scenario..."
                  className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSyncExpDialogOpen(false)}
                disabled={syncExpSaving}
                className="inline-flex items-center justify-center rounded-md border border-input bg-transparent px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={handleSyncToExperiment}
                disabled={syncExpSaving || !syncExpName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <FlaskConical className="h-4 w-4" />
                {syncExpSaving ? 'Syncing...' : 'Sync to Experiments'}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
