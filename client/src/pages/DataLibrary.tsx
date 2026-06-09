import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Database,
  Server,
  Cpu,
  HardDrive,
  Network,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";

// Real data from datasetLibrary TRPC

let persistedLibraryState = {
  trainingDataset: null as string | null,
  selectedDataset: null as string | null,
  downloadingDataset: null as string | null,
  cachedDatasets: [
    { id: "Batadal", name: "BATADAL Water System", description: "Cyber-Physical Water Distribution Dataset", tags: ["ICS", "Water"], size: "4.5 MB", status: "Condensing (Cloud)" },
    { id: "Blaq_0", name: "Blaq Botnet", description: "IoT malware network traffic captures", tags: ["IoT", "Malware"], size: "104 MB", status: "Condensing (Cloud)" },
    { id: "CISS", name: "CISS Power Grid", description: "SCADA Power Grid testbed data", tags: ["ICS", "Power"], size: "1.2 GB", status: "Condensing (Cloud)" },
    { id: "EPIC", name: "EPIC Power Generation", description: "Electric Power Generation Dataset", tags: ["ICS", "Power"], size: "259 MB", status: "Condensing (Cloud)" },
    { id: "IoT", name: "IoT Network Captures", description: "General IoT Network Traffic", tags: ["IoT", "Network"], size: "3.3 GB", status: "Condensing (Cloud)" },
    { id: "Swat", name: "SWaT Water Treatment", description: "Singapore Water Trust dataset (Full)", tags: ["ICS", "Water"], size: "7.9 GB", status: "Condensing (Cloud)" },
    { id: "WADI", name: "WADI Water Distribution", description: "Water Distribution (WADI) dataset", tags: ["ICS", "Water"], size: "1.7 GB", status: "Condensing (Cloud)" }
  ] as any[] | null
};

export default function DataLibrary() {
  const { data: nodeData, isLoading } = trpc.system.checkLocalNode.useQuery(
    undefined,
    {
      refetchInterval: 60000, // verifica din 60 in 60 secunde pentru a nu bloca CPU-ul
      staleTime: Infinity,
    }
  );

  const {
    data: fetchedDatasets,
    refetch,
    isLoading: isDatasetsLoading,
  } = trpc.datasetLibrary.listAvailable.useQuery(undefined, {
    refetchInterval: 60000,
    staleTime: Infinity,
  });

  const downloadMutation = trpc.datasetLibrary.download.useMutation();
  const trainMutation = trpc.agenticAutoml.trainDataset.useMutation();
  const deleteMutation = trpc.datasetLibrary.deleteDataset.useMutation();

  const [trainingDataset, setTrainingDataset] = useState<string | null>(persistedLibraryState.trainingDataset);
  const [selectedDataset, setSelectedDataset] = useState<string | null>(persistedLibraryState.selectedDataset);
  const [downloadingDataset, setDownloadingDataset] = useState<string | null>(persistedLibraryState.downloadingDataset);

  // Pre-index cache strategy
  const libraryDatasets = fetchedDatasets || persistedLibraryState.cachedDatasets;
  if (fetchedDatasets) {
    persistedLibraryState.cachedDatasets = fetchedDatasets;
  }

  useEffect(() => {
    return () => {
      persistedLibraryState.trainingDataset = trainingDataset;
      persistedLibraryState.selectedDataset = selectedDataset;
      persistedLibraryState.downloadingDataset = downloadingDataset;
    };
  }, [trainingDataset, selectedDataset, downloadingDataset]);

  const localNodeStatus = isLoading
    ? "checking"
    : nodeData?.status || "offline";

  const handleStartAgent = async () => {
    if (!selectedDataset) return;
    try {
      setTrainingDataset(selectedDataset);
      persistedLibraryState.trainingDataset = selectedDataset;
      await trainMutation.mutateAsync({ datasetName: selectedDataset });
      // The mutation returns immediately while Python runs in the background.
    } catch (err) {
      console.error("Failed to start training", err);
      setTrainingDataset(null);
      persistedLibraryState.trainingDataset = null;
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2 flex items-center gap-3">
            <Database className="w-8 h-8 text-primary" />
            Universal ICS Data Library
          </h1>
          <p className="text-muted-foreground">
            Manage and train models across Cloud and Local Desktop datasets.
          </p>
        </div>

        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 min-w-[280px]">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-full ${localNodeStatus === "online" ? "bg-green-500/20 text-green-500" : "bg-destructive/20 text-destructive"}`}
              >
                {localNodeStatus === "checking" ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <Server className="w-5 h-5" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium">Local Desktop Node</p>
                <p className="text-xs text-muted-foreground">Tailscale VPN</p>
              </div>
            </div>
            <Badge
              variant={localNodeStatus === "online" ? "default" : "destructive"}
              className={
                localNodeStatus === "online"
                  ? "bg-green-500 hover:bg-green-600"
                  : ""
              }
            >
              {localNodeStatus.toUpperCase()}
            </Badge>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="w-5 h-5" /> Available Datasets
              </CardTitle>
              <CardDescription>
                <div className="text-sm text-slate-400">
                  <span className="text-emerald-400 font-bold">Cold-Data</span>
                  <br />
                  Massive ICS security datasets available for AutoML Training.
                </div>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {isDatasetsLoading && !libraryDatasets ? (
                  <div className="space-y-4">
                    {[1, 2].map(i => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-4 rounded-lg border bg-card animate-pulse"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10" />
                          <div className="space-y-2">
                            <div className="h-4 w-48 bg-primary/20 rounded" />
                            <div className="h-3 w-64 bg-muted rounded" />
                            <div className="h-3 w-32 bg-muted rounded" />
                          </div>
                        </div>
                        <div className="h-8 w-24 bg-primary/20 rounded" />
                      </div>
                    ))}
                  </div>
                ) : (
                  (libraryDatasets || persistedLibraryState.cachedDatasets)?.map((ds, i) => (
                    <div
                      key={ds.id}
                      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2"
                      style={{
                        animationDelay: `${i * 100}ms`,
                        animationFillMode: "both",
                      }}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Database className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <h4 className="font-semibold">{ds.name}</h4>
                          <p className="text-xs text-muted-foreground">
                            {ds.description}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1 font-mono">
                            {ds.tags.join(" • ")} • {ds.size}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge
                          variant="outline"
                          className={
                            ds.status === "Local"
                              ? "border-green-500 text-green-500"
                              : "border-amber-500 text-amber-500"
                          }
                        >
                          {downloadingDataset === ds.id
                            ? "Downloading..."
                            : ds.status}
                        </Badge>

                        {ds.status === "Local" ? (
                          <Button
                            size="sm"
                            variant={
                              selectedDataset === ds.name
                                ? "default"
                                : "secondary"
                            }
                            className="gap-2"
                            onClick={() => {
                               setSelectedDataset(ds.name);
                               persistedLibraryState.selectedDataset = ds.name;
                            }}
                            disabled={trainingDataset !== null}
                          >
                            {trainingDataset === ds.name ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                            {trainingDataset === ds.name
                              ? "Agent Coding..."
                              : selectedDataset === ds.name
                                ? "Selected"
                                : "Select"}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDownloadingDataset(ds.id);
                              persistedLibraryState.downloadingDataset = ds.id;
                              downloadMutation.mutateAsync({ id: ds.id }).then(() => {
                                setDownloadingDataset(null);
                                persistedLibraryState.downloadingDataset = null;
                                refetch();
                              }).catch(() => {
                                setDownloadingDataset(null);
                                persistedLibraryState.downloadingDataset = null;
                              });
                            }}
                            disabled={downloadingDataset === ds.id}
                          >
                            {downloadingDataset === ds.id ? (
                              <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                            ) : null}
                            Pull to VPS
                          </Button>
                        )}
                        
                        {/* DELETE BUTTON */}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-500/70 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          disabled={deleteMutation.isPending}
                          onClick={async () => {
                            if (window.confirm(`Are you sure you want to permanently delete the ${ds.name} dataset? This will remove it from the database and the application folder.`)) {
                               await deleteMutation.mutateAsync({ id: ds.id });
                               refetch();
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-gradient-to-br from-primary/10 via-card to-card border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-primary" /> AutoML Agent
              </CardTitle>
              <CardDescription>AI-driven model generation.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">
                The agent will automatically parse the datasets and write the
                Python training code for Random Forest & Isolation Forest
                ensembles.
              </p>

              <div className="p-4 rounded-lg bg-black/40 border border-white/10 font-mono text-xs text-green-400">
                {trainingDataset ? (
                  <>
                    <p>{`> [Agent] Generating Python script for ${trainingDataset}...`}</p>
                    <p>{`> Connecting to Tailscale (100.103.7.46:8080) for data streaming...`}</p>
                    <p>{`> Initializing IsolationForest ensemble...`}</p>
                    <p className="animate-pulse">{`> Compiling..._`}</p>
                  </>
                ) : (
                  <>
                    <p>{">"} Waiting for dataset selection...</p>
                    <p className="animate-pulse">{"_"}</p>
                  </>
                )}
              </div>

              <Button
                className="w-full gap-2 mt-4"
                size="lg"
                disabled={!selectedDataset || trainingDataset !== null}
                onClick={handleStartAgent}
              >
                {trainingDataset !== null ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" /> Agent is
                    Running...
                  </>
                ) : (
                  <>
                    <Network className="w-5 h-5" /> Start AutoML Agent
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
