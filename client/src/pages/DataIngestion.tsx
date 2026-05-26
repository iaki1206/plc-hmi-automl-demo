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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Upload, FileText, Database, Trash2, RefreshCw, Loader2,
  CheckCircle2, AlertTriangle, Clock, Network, ShieldAlert,
  BarChart3, FileJson, Activity, Zap, Eye, Brain,
  DatabaseZap, FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

type Dataset = {
  id: number;
  filename: string;
  fileType: "pcap" | "csv" | "json";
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
    case "error":    return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1"><AlertTriangle className="h-3 w-3" />Error</Badge>;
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
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncOptions, setSyncOptions] = useState({ traffic: true, incidents: true, baseline: false });
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInputRef    = useRef<HTMLInputElement>(null);
  const folderInputRef  = useRef<HTMLInputElement>(null);
  const [uploadQueue, setUploadQueue]     = useState<{ name: string; status: "pending"|"uploading"|"done"|"error"; error?: string }[]>([]);
  const [currentUpload, setCurrentUpload] = useState(0);
  const [totalUpload, setTotalUpload]     = useState(0);
  // WebSocket for real-time parsing progress
  const wsRef = useRef<WebSocket | null>(null);
  const [wsProgress, setWsProgress] = useState<Record<number, { progress: number; message: string }>>({});

  const [automlSyncDialogOpen, setAutomlSyncDialogOpen] = useState(false);
  const [automlSyncDataset, setAutomlSyncDataset] = useState<Dataset | null>(null);
  const [experimentName, setExperimentName] = useState("");
  const [experimentNotes, setExperimentNotes] = useState("");

  const utils = trpc.useUtils();
  const { data: datasets, isLoading, refetch } = trpc.ingestion.list.useQuery(undefined, {
    refetchInterval: () => (document.visibilityState === "visible" && navigator.onLine ? 3000 : false),
  });

  const { data: previewRecords } = trpc.ingestion.getRecords.useQuery(
    { datasetId: previewDataset?.id ?? 0, limit: 50 },
    { enabled: !!previewDataset && previewOpen }
  );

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

  const syncToAutomlMutation = trpc.ingestion.syncToAutoml.useMutation({
    onSuccess: (data) => {
      utils.ingestion.list.invalidate();
      utils.experiments.listAllRuns.invalidate();
      utils.experiments.list.invalidate();
      toast.success(
        data.created
          ? `Synced to AutoML — run created in experiment "${data.experimentId}"`
          : `Already synced — experiment "${data.experimentId}"`
      );
    },
    onError: (e) => toast.error(`Sync to AutoML failed: ${e.message}`),
  });

  const handleOpenAutomlSync = (ds: Dataset) => {
    setAutomlSyncDataset(ds);
    const filenameWithoutExt = ds.filename.substring(0, ds.filename.lastIndexOf('.')) || ds.filename;
    setExperimentName(`Cyber4OT — ${filenameWithoutExt}`);
    setExperimentNotes("");
    setAutomlSyncDialogOpen(true);
  };

  const handleAutomlSyncSubmit = () => {
    if (!automlSyncDataset || !experimentName.trim()) return;
    syncToAutomlMutation.mutate({
      datasetId: automlSyncDataset.id,
      experimentName: experimentName.trim(),
      notes: experimentNotes.trim() || undefined,
    }, {
      onSuccess: () => {
        setAutomlSyncDialogOpen(false);
      }
    });
  };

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

  const seedLabMutation = trpc.system.seedLabScenario.useMutation({
    onSuccess: (result) => {
      utils.assets.list.invalidate();
      utils.incidents.list.invalidate();
      utils.dashboard.stats.invalidate();
      utils.dashboard.trafficMetrics.invalidate();
      utils.dashboard.anomalyTrend.invalidate();
      utils.dashboard.protocolDistribution.invalidate();
      utils.dashboard.trk25LiveMetrics.invalidate();

      if (result.seeded) {
        toast.success(
          `Lab scenario loaded — ${result.counts.assets} assets, ${result.counts.incidents} incidents, ${result.counts.trafficLogs} traffic logs`
        );
      } else {
        toast.message("Lab scenario not loaded", {
          description: "Database already has data. Use an empty DB to seed the lab scenario.",
        });
      }
    },
    onError: (e) => toast.error(`Load Lab Scenario failed: ${e.message}`),
  });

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

  const VALID_EXT = ["pcap", "pcapng", "csv", "json", "ipynb"];
  const MAX_SIZE   = 200 * 1024 * 1024; // 200 MB

  const uploadFile = useCallback(async (file: File): Promise<boolean> => {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!VALID_EXT.includes(ext)) return false;
    if (file.size > MAX_SIZE) {
      toast.error(`"${file.name}" exceeds 200 MB limit — skipped.`);
      return false;
    }
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/ingest/upload", { method: "POST", body: formData, credentials: "include" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(err.error ?? "Upload failed");
      }
      const data = await res.json();
      utils.ingestion.list.invalidate();
      if (data.datasetId) subscribeToDataset(data.datasetId);
      return true;
    } catch (err: any) {
      toast.error(`"${file.name}": ${err.message}`);
      return false;
    }
  }, [utils]);

  // Sequential batch upload with per-file status tracking
  const uploadFiles = useCallback(async (files: File[]) => {
    const valid = files.filter(f => VALID_EXT.includes(f.name.split(".").pop()?.toLowerCase() ?? ""));
    if (valid.length === 0) { toast.error("No supported files found (PCAP, CSV, JSON, IPYNB)."); return; }

    setUploading(true);
    setTotalUpload(valid.length);
    setCurrentUpload(0);
    setUploadQueue(valid.map(f => ({ name: f.name, status: "pending" as const })));

    let done = 0, failed = 0;
    for (let i = 0; i < valid.length; i++) {
      setCurrentUpload(i + 1);
      setUploadProgress(Math.round((i / valid.length) * 100));
      setUploadQueue(q => q.map((x, idx) => idx === i ? { ...x, status: "uploading" } : x));
      const ok = await uploadFile(valid[i]);
      setUploadQueue(q => q.map((x, idx) => idx === i ? { ...x, status: ok ? "done" : "error" } : x));
      if (ok) done++; else failed++;
    }

    setUploadProgress(100);
    toast.success(`${done} file${done !== 1 ? "s" : ""} uploaded${failed ? ` · ${failed} failed` : ""}.`);
    setTimeout(() => {
      setUploading(false);
      setUploadProgress(0);
      setUploadQueue([]);
      setTotalUpload(0);
      setCurrentUpload(0);
    }, 2000);
  }, [uploadFile]);

  // ─── Drag & drop handlers ──────────────────────────────────────────────────

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) uploadFiles(files);
  }, [uploadFiles]);

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) uploadFiles(files);
    e.target.value = "";
  };

  const handleFolderInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) uploadFiles(files);  // filter applied inside uploadFiles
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
            Upload PCAP, CSV, or JSON network captures to train the AutoML model and sync with all modules.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => seedLabMutation.mutate()}
            disabled={seedLabMutation.isPending}
          >
            {seedLabMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseZap className="h-4 w-4" />}
            Load Lab Scenario
          </Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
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

      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            Upload Network Captures
          </CardTitle>
          <CardDescription>
            Upload one or more files — or select an entire folder. Supported: <strong>.pcap</strong>, <strong>.pcapng</strong>, <strong>.csv</strong>, <strong>.json</strong>, <strong>.ipynb</strong> — max 200 MB per file. Files are uploaded sequentially.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`
              relative border-2 border-dashed rounded-xl p-10 text-center transition-all duration-200
              ${isDragging
                ? "border-primary bg-primary/10 scale-[1.01]"
                : "border-border hover:border-primary/50 hover:bg-primary/5"
              }
              ${uploading ? "pointer-events-none opacity-70" : ""}
            `}
          >
            {/* Hidden inputs */}
            <input ref={fileInputRef} type="file" multiple
              accept=".pcap,.pcapng,.csv,.json,.ipynb"
              className="hidden" onChange={handleFileInput} />
            <input ref={folderInputRef} type="file"
              // @ts-ignore — webkitdirectory is non-standard but widely supported
              webkitdirectory="" directory=""
              className="hidden" onChange={handleFolderInput} />

            {uploading ? (
              <div className="space-y-4">
                <Loader2 className="h-10 w-10 mx-auto text-primary animate-spin" />
                <p className="text-sm font-medium">
                  Uploading file {currentUpload} of {totalUpload}...
                </p>
                <div className="max-w-sm mx-auto">
                  <Progress value={uploadProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground mt-1">{uploadProgress}%</p>
                </div>
                {/* Per-file queue */}
                {uploadQueue.length > 0 && (
                  <div className="max-w-sm mx-auto text-left space-y-1 max-h-40 overflow-y-auto">
                    {uploadQueue.map((f, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        {f.status === "pending"   && <span className="w-3 h-3 rounded-full border border-border inline-block" />}
                        {f.status === "uploading" && <Loader2 className="h-3 w-3 text-primary animate-spin" />}
                        {f.status === "done"      && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                        {f.status === "error"     && <AlertTriangle className="h-3 w-3 text-destructive" />}
                        <span className={`truncate max-w-[240px] ${
                          f.status === "done" ? "text-emerald-400" :
                          f.status === "error" ? "text-destructive" :
                          f.status === "uploading" ? "text-foreground" : "text-muted-foreground"
                        }`}>{f.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-center gap-4">
                  <Network  className="h-8 w-8 text-blue-400 opacity-80" />
                  <FileText className="h-8 w-8 text-emerald-400 opacity-80" />
                  <FileJson className="h-8 w-8 text-yellow-400 opacity-80" />
                </div>
                <p className="text-lg font-semibold">
                  {isDragging ? "Drop files here" : "Drag & drop files or folder"}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {["PCAP", "PCAPNG", "CSV", "JSON", "IPYNB"].map(fmt => (
                    <Badge key={fmt} variant="outline" className="text-xs font-mono">{fmt}</Badge>
                  ))}
                </div>
                {/* Action buttons */}
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Button size="sm" variant="outline" className="gap-2"
                    onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                    <Upload className="h-4 w-4" />
                    Select Files
                  </Button>
                  <Button size="sm" variant="outline" className="gap-2 border-primary/40 text-primary hover:bg-primary/10"
                    onClick={e => { e.stopPropagation(); folderInputRef.current?.click(); }}>
                    <Database className="h-4 w-4" />
                    Select Folder
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Multiple files are uploaded sequentially · Max 200 MB per file</p>
              </div>
            )}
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
              <p className="text-sm mt-1">Upload a PCAP, CSV, or JSON file above to get started.</p>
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
                          {getStatusBadge(ds.status)}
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
                          {!!ds.syncedToTraffic && <Badge variant="outline" className="text-xs py-0 text-blue-400 border-blue-400/30">Traffic</Badge>}
                          {!!ds.syncedToIncidents && <Badge variant="outline" className="text-xs py-0 text-orange-400 border-orange-400/30">Incidents</Badge>}
                          {!!ds.syncedToBaseline && <Badge variant="outline" className="text-xs py-0 text-purple-400 border-purple-400/30">Baseline</Badge>}
                          {!!ds.syncedToAutoml && <Badge variant="outline" className="text-xs py-0 text-emerald-400 border-emerald-400/30">AutoML</Badge>}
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
                                className="h-7 w-7 text-pink-400 hover:text-pink-300"
                                title={ds.syncedToAutoml ? "Already synced to AutoML (Experiments)" : "Sync Cyber4OT Capture to ML Experiments"}
                                onClick={() => handleOpenAutomlSync(ds)}
                                disabled={syncToAutomlMutation.isPending || ds.syncedToAutoml}
                              >
                                <FlaskConical className="h-3.5 w-3.5" />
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
                            </>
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

      {/* ── Sync to Experiments (Cyber4OT) Dialog ── */}
      <Dialog open={automlSyncDialogOpen} onOpenChange={setAutomlSyncDialogOpen}>
        <DialogContent className="max-w-md bg-[#161618] border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground font-semibold">
              <FlaskConical className="h-5 w-5 text-[#c084fc]" />
              Sync Cyber4OT Capture to ML Experiments
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm leading-relaxed pt-1">
              Creates an experiment entry in <strong>ML Experiments</strong> with the capture statistics as a reference run. This allows side-by-side comparison with HAI 21.03 and AutoML Pipeline results.
            </DialogDescription>
          </DialogHeader>

          {automlSyncDataset && (
            <div className="space-y-4 pt-2">
              <div className="rounded-xl bg-[#1e1e20] border border-border/50 p-4 space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">File</span>
                  <span className="font-mono text-foreground">{automlSyncDataset.filename}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Total records</span>
                  <span className="font-mono text-foreground">{automlSyncDataset.totalRows.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Attack records</span>
                  <span className="font-mono text-destructive">{automlSyncDataset.attackRows.toLocaleString()}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="exp-name" className="text-sm font-semibold text-foreground">
                  Experiment name
                </Label>
                <Input
                  id="exp-name"
                  value={experimentName}
                  onChange={(e) => setExperimentName(e.target.value)}
                  className="bg-transparent border-border focus-visible:ring-blue-500 rounded-lg"
                  placeholder="Enter experiment name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="exp-notes" className="text-sm font-semibold text-foreground">
                  Notes (optional)
                </Label>
                <textarea
                  id="exp-notes"
                  value={experimentNotes}
                  onChange={(e) => setExperimentNotes(e.target.value)}
                  className="w-full min-h-[80px] p-3 rounded-lg border border-border bg-transparent text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Capture context, network segment, attack scenario..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button
                  variant="ghost"
                  className="hover:bg-muted/50 text-foreground px-6"
                  onClick={() => setAutomlSyncDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-2 px-6 rounded-lg font-medium"
                  onClick={handleAutomlSyncSubmit}
                  disabled={syncToAutomlMutation.isPending || !experimentName.trim()}
                >
                  {syncToAutomlMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FlaskConical className="h-4 w-4" />
                  )}
                  Sync to Experiments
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
              { step: "1", title: "Upload", desc: "Drop a PCAP, CSV, or JSON file. The server stores it in S3 and begins parsing immediately.", color: "text-blue-400 border-blue-400/30" },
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
    </div>
  );
}
