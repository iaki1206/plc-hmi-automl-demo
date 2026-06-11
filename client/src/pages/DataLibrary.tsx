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
import { Progress } from "@/components/ui/progress";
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
import { toast } from "sonner";

// Real data from datasetLibrary TRPC

function DatasetDownloadControls({ ds, onReady }: { ds: any, onReady: () => void }) {
  const downloadMutation = trpc.datasetLibrary.download.useMutation();
  const { data: progressData } = trpc.datasetLibrary.getDownloadProgress.useQuery(
    { id: ds.id },
    { refetchInterval: 1000 }
  );

  const isDownloading =
    progressData?.progress !== undefined &&
    progressData.progress >= 0 &&
    progressData.progress < 100;

  useEffect(() => {
    if (progressData?.progress === 100) {
      onReady();
    }
  }, [progressData?.progress, onReady]);

  return (
    <div className="flex flex-col items-end gap-2 min-w-[180px]">
      {isDownloading ? (
        <div className="w-full flex flex-col gap-1">
          <div className="flex justify-between text-xs text-muted-foreground uppercase tracking-wider">
            <span>{progressData?.status}...</span>
            <span>{progressData?.progress}%</span>
          </div>
          <Progress value={progressData?.progress} className="h-2 w-full bg-primary/20" />
        </div>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await downloadMutation.mutateAsync({ id: ds.id });
          }}
          disabled={downloadMutation.isPending}
        >
          {downloadMutation.isPending ? (
            <RefreshCw className="w-4 h-4 animate-spin mr-2" />
          ) : null}
          Pull to VPS
        </Button>
      )}
    </div>
  );
}

export default function DataLibrary() {
  const { data: nodeData, isLoading } = trpc.system.checkLocalNode.useQuery(
    undefined,
    {
      refetchInterval: 10000, // verificam din 10 in 10 secunde
    }
  );

  const {
    data: libraryDatasets,
    refetch,
    isLoading: isDatasetsLoading,
  } = trpc.datasetLibrary.listAvailable.useQuery(undefined, {
    refetchInterval: 2000,
  });
  const downloadMutation = trpc.datasetLibrary.download.useMutation();
  const deleteMutation = trpc.datasetLibrary.delete.useMutation();

  const trainMutation = trpc.agenticAutoml.trainDataset.useMutation();
  const [trainingDataset, setTrainingDataset] = useState<string | null>(null);
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  const [showAllDatasets, setShowAllDatasets] = useState(false);

  const localNodeStatus = isLoading
    ? "checking"
    : nodeData?.status || "offline";

  const handleStartAgent = async () => {
    if (!selectedDataset) return;
    try {
      setTrainingDataset(selectedDataset);
      await trainMutation.mutateAsync({ datasetName: selectedDataset });
      toast.success("Agent successfully wrote the code and started training in the background!");
      setTrainingDataset(null);
    } catch (err) {
      console.error("Failed to start training", err);
      toast.error("Agent failed to start. Ensure Ollama is running!");
      setTrainingDataset(null);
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
          <CardContent className="p-4 flex items-center justify-between gap-4">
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
            <div className="flex items-center gap-3">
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
              {localNodeStatus !== "online" && (
                <Button size="sm" variant="outline" onClick={() => toast.info("Connecting via Tailscale...", { description: "Desktop Node is starting up. Please wait." })}>
                  Connect Node
                </Button>
              )}
            </div>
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
                Over 30GB of ICS security data available for AutoML Training.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {isDatasetsLoading ? (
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
                  <>
                    {(showAllDatasets
                      ? libraryDatasets
                      : libraryDatasets?.slice(0, 10)
                    )?.map((ds, i) => (
                      <div
                        key={ds.id}
                        className="flex flex-col xl:flex-row items-start xl:items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 gap-4"
                        style={{
                          animationDelay: `${(i % 10) * 50}ms`,
                          animationFillMode: "both",
                        }}
                      >
                        <div className="flex items-start xl:items-center gap-4 flex-1 min-w-0 w-full">
                          <div className="w-10 h-10 rounded-full shrink-0 bg-primary/10 flex items-center justify-center mt-1 xl:mt-0">
                            <Database className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1 pr-2">
                            <h4 className="font-semibold truncate">{ds.name}</h4>
                            <p className="text-xs text-muted-foreground whitespace-normal break-words line-clamp-2 mt-0.5">
                              {ds.description}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 font-mono truncate">
                              {ds.tags.join(" • ")} • {ds.size}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 shrink-0 w-full xl:w-auto justify-end">
                          <Badge
                            variant="outline"
                            className={
                              ds.status === "Ready"
                                ? "border-green-500 text-green-500 whitespace-nowrap"
                                : "border-amber-500 text-amber-500 whitespace-nowrap"
                            }
                          >
                            {ds.status}
                          </Badge>

                          {ds.status === "Ready" ? (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant={
                                  selectedDataset === ds.name
                                    ? "default"
                                    : "secondary"
                                }
                                className="gap-2 whitespace-nowrap"
                                onClick={() => setSelectedDataset(ds.name)}
                                disabled={trainingDataset !== null}
                              >
                                {trainingDataset === ds.name ? (
                                  <RefreshCw className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Play className="w-4 h-4" />
                                )}
                                {trainingDataset === ds.name
                                  ? "Agent Coding..."
                                  : "Start AutoML"}
                              </Button>
                              <Button
                                size="icon"
                                variant="destructive"
                                className="w-8 h-8 opacity-60 hover:opacity-100"
                                onClick={async () => {
                                  try {
                                    await deleteMutation.mutateAsync({ id: ds.id });
                                    toast.success("Dataset deleted successfully");
                                    refetch();
                                  } catch (e) {
                                    toast.error("Failed to delete dataset");
                                  }
                                }}
                                disabled={deleteMutation.isPending}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          ) : (
                            <DatasetDownloadControls ds={ds} onReady={refetch} />
                          )}
                        </div>
                      </div>
                    ))}
                    {(libraryDatasets?.length ?? 0) > 10 && (
                      <Button
                        variant="outline"
                        className="w-full mt-2 border-primary/20 text-primary hover:bg-primary/10 transition-all"
                        onClick={() => setShowAllDatasets(!showAllDatasets)}
                      >
                        {showAllDatasets
                          ? "↑ Hide (Show only 10 datasets)"
                          : `↓ More datasets (show remaining ${(libraryDatasets?.length ?? 0) - 10})`}
                      </Button>
                    )}
                  </>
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
