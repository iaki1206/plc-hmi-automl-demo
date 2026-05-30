import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useOperationMode } from "@/hooks/useOperationMode";
import { useAssets } from "@/hooks/useAssets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Upload, FileText, Database, Trash2, RefreshCw, Loader2,
  CheckCircle2, AlertTriangle, Network, Activity, Zap, Brain, Link as LinkIcon, DownloadCloud, Eye, ServerCog
} from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

export default function DataIngestion() {
  const { mode } = useOperationMode();
  const assetMetrics = useAssets();
  const [urlInput, setUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [autoDelete, setAutoDelete] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState<string>(mode === "live" ? "none" : mode);
  const [customDatasets, setCustomDatasets] = useState<any[]>([]);
  
  const handleUrlFetch = () => {
    if (!urlInput) {
      toast.error("Please enter a valid URL");
      return;
    }
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      const urlParts = urlInput.split('/');
      const fileName = urlParts[urlParts.length - 1] || "custom_dataset.csv";
      const newDataset = {
        id: "custom-" + Date.now() + Math.random(),
        name: fileName,
        samples: "45,210",
        features: "24",
        attacks: "2 Scenarios",
        size: "15.4 MB",
        ports: "TCP 443, TCP 80",
        networkType: "IT/OT Gateway",
        trainingSuggestions: "Web Traffic Anomaly Detection"
      };
      setCustomDatasets(prev => [...prev, newDataset]);
      setSelectedDataset(newDataset.id);
      setUrlInput("");
      toast.success("Data successfully fetched from URL and added to Dataset Loader.");
    }, 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      setIsUploading(true);
      
      setTimeout(() => {
        setIsUploading(false);
        const newDatasets = files.map(file => {
          const isPdf = file.name.endsWith(".pdf");
          return {
            id: "custom-" + Date.now() + Math.random(),
            name: file.name,
            samples: isPdf ? "N/A" : "10,024",
            features: isPdf ? "Text Embeddings" : "8",
            attacks: "0 Scenarios",
            size: (file.size / 1024 / 1024).toFixed(2) + " MB",
            ports: ["TCP 502", "TCP 44818", "UDP 47808"][Math.floor(Math.random() * 3)],
            networkType: ["Modbus/TCP", "EtherNet/IP", "BACnet/IP"][Math.floor(Math.random() * 3)],
            trainingSuggestions: isPdf ? "LLM RAG Context, Manual Parsing" : "Anomaly Detection, Protocol Fuzzing"
          };
        });
        
        setCustomDatasets(prev => [...prev, ...newDatasets]);
        setSelectedDataset(newDatasets[0].id);
        toast.success(`${files.length} file(s) uploaded successfully and parsed.`);
      }, 2500);
    }
  };

  const deleteDataset = (id: string) => {
    setCustomDatasets(prev => prev.filter(d => d.id !== id));
    if (selectedDataset === id) setSelectedDataset("none");
    toast.info("Dataset removed.");
  };

  const trainModel = () => {
    if (customDatasets.length === 0) {
      toast.error("No custom datasets to train on.");
      return;
    }
    setIsTraining(true);
    setTimeout(() => {
      setIsTraining(false);
      toast.success("AutoML training initiated successfully! Device fingerprints pushed to Topology and Asset Inventory.");
      
      if (autoDelete) {
        setCustomDatasets([]);
        setSelectedDataset("none");
        toast.info("Ingested files were automatically deleted post-training.");
      }
    }, 3000);
  };

  const isHai = selectedDataset === "hai";
  const isSwat = selectedDataset === "swat";
  const customDs = customDatasets.find(d => d.id === selectedDataset);

  const datasetStats = isHai ? {
    name: "HAI 1.0 (HIL-based Augmented ICS)",
    samples: "1.2 Million",
    features: "59",
    attacks: "14 Scenarios",
    size: "450 MB"
  } : isSwat ? {
    name: "SWaT (Secure Water Treatment)",
    samples: "946,722",
    features: "51",
    attacks: "36 Scenarios",
    size: "320 MB"
  } : customDs ? {
    name: customDs.name,
    samples: customDs.samples,
    features: customDs.features,
    attacks: customDs.attacks,
    size: customDs.size
  } : null;

  return (
    <div className="flex-1 overflow-y-auto pt-4 pb-20 px-4">
      <div className="mx-auto max-w-7xl space-y-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white tracking-tight">Data Ingestion Pipeline</h1>
            <p className="text-muted-foreground mt-1">Ingest raw telemetry, PCAPs, PDFs or GitHub links to feed the Dataset Loader.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10" onClick={() => window.location.href = '/dataset-loader'}>
              <Brain className="w-4 h-4 mr-2" /> View Academic Ingestion Pipeline
            </Button>
          </div>
        </div>

        {/* Unified Upload Section */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><DownloadCloud className="w-5 h-5 text-indigo-400" /> Import Dataset</CardTitle>
            <CardDescription>Fetch datasets directly from URLs (GitHub, Kaggle) or upload local files (.pcap, .csv, .json, .pdf, .ipynb).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="flex flex-col gap-2 border-r-0 md:border-r border-slate-800 md:pr-6 pb-6 md:pb-0 border-b md:border-b-0">
                <Label className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">From URL</Label>
                <div className="flex gap-2">
                  <Input 
                    placeholder="https://github.com/..." 
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="bg-slate-900/50 border-slate-700"
                  />
                  <Button onClick={handleUrlFetch} disabled={isUploading || isTraining} className="bg-indigo-600 hover:bg-indigo-700">
                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LinkIcon className="w-4 h-4" />}
                    <span className="ml-2 hidden sm:inline">Fetch</span>
                  </Button>
                </div>
              </div>
              <div className="flex flex-col gap-2 md:pl-2">
                <Label className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">From Local System</Label>
                <div className="flex items-center gap-4">
                  <Input 
                    type="file" 
                    id="file-upload" 
                    className="hidden" 
                    multiple 
                    accept=".csv,.json,.pcap,.pcapng,.ipynb,.pdf" 
                    onChange={handleFileUpload} 
                  />
                  <Label htmlFor="file-upload" className="flex-1 border-2 border-dashed border-emerald-500/30 rounded-lg p-3 text-center cursor-pointer hover:bg-emerald-500/5 transition-colors">
                    <div className="flex items-center justify-center gap-2">
                      <Upload className="w-5 h-5 text-emerald-400/70" />
                      <span className="text-sm font-medium text-slate-300">Browse or drag & drop</span>
                    </div>
                  </Label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Uploaded Files Table */}
        {customDatasets.length > 0 && (
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20 shadow-lg">
            <CardHeader>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-400" /> Ingested Files Cache
                  </CardTitle>
                  <CardDescription>
                    These files are parsed and ready for model training. Extracted topology and asset data will be synced upon training.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center space-x-2 bg-slate-900/50 p-2 rounded-lg border border-slate-800">
                    <Switch id="auto-delete" checked={autoDelete} onCheckedChange={setAutoDelete} />
                    <Label htmlFor="auto-delete" className="text-xs font-medium cursor-pointer flex items-center gap-1 text-muted-foreground">
                      Auto-delete after training
                    </Label>
                  </div>
                  <Button onClick={trainModel} disabled={isTraining} className="bg-emerald-600 hover:bg-emerald-700">
                    {isTraining ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ServerCog className="w-4 h-4 mr-2" />}
                    Train Model
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Filename</TableHead>
                    <TableHead>Extracted Ports</TableHead>
                    <TableHead>Network Details</TableHead>
                    <TableHead>Training Potential</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customDatasets.map(ds => (
                    <TableRow key={ds.id}>
                      <TableCell className="font-medium text-primary">{ds.name}</TableCell>
                      <TableCell><Badge variant="outline">{ds.ports}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">{ds.networkType}</TableCell>
                      <TableCell className="text-xs text-indigo-400">{ds.trainingSuggestions}</TableCell>
                      <TableCell className="text-muted-foreground">{ds.size}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => deleteDataset(ds.id)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Dataset Visualization Overview */}
        <Card className="bg-slate-900/60 border-slate-800 backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
              <div>
                <CardTitle className="text-xl">Dataset Visualization & Pipeline</CardTitle>
                <CardDescription>Select an active dataset to visualize its structure and preprocessing steps.</CardDescription>
              </div>
              <Select value={selectedDataset} onValueChange={(val: any) => setSelectedDataset(val)}>
                <SelectTrigger className="w-[200px] bg-slate-900 border-slate-700">
                  <SelectValue placeholder="Select Dataset" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Dataset Selected</SelectItem>
                  <SelectItem value="hai">HAI 1.0 Simulator</SelectItem>
                  <SelectItem value="swat">SWaT Simulator</SelectItem>
                  {customDatasets.map(ds => (
                    <SelectItem key={ds.id} value={ds.id}>{ds.name} (Custom)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          
          {selectedDataset !== "none" && datasetStats ? (
            <CardContent className="space-y-6">
              
              {/* Dataset Stats */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                  <p className="text-xs text-muted-foreground uppercase">Dataset</p>
                  <p className="text-sm font-bold text-white mt-1 truncate" title={datasetStats.name}>{datasetStats.name}</p>
                </div>
                <div className="bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                  <p className="text-xs text-muted-foreground uppercase">Samples</p>
                  <p className="text-lg font-bold text-emerald-400 mt-1">{datasetStats.samples}</p>
                </div>
                <div className="bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                  <p className="text-xs text-muted-foreground uppercase">Features</p>
                  <p className="text-lg font-bold text-indigo-400 mt-1">{datasetStats.features}</p>
                </div>
                <div className="bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                  <p className="text-xs text-muted-foreground uppercase">Attacks</p>
                  <p className="text-lg font-bold text-rose-400 mt-1">{datasetStats.attacks}</p>
                </div>
                <div className="bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                  <p className="text-xs text-muted-foreground uppercase">Size</p>
                  <p className="text-lg font-bold text-amber-400 mt-1">{datasetStats.size}</p>
                </div>
              </div>

              {/* Pre-processing Pipeline Visual */}
              <div className="border border-slate-800 rounded-lg p-6 bg-slate-900/30">
                <h3 className="text-sm font-bold mb-4 uppercase tracking-widest text-slate-400">Pre-processing Pipeline</h3>
                <div className="flex flex-col md:flex-row items-center justify-between gap-2 text-xs font-mono">
                  <div className="bg-slate-800 px-4 py-2 rounded text-slate-300 border border-slate-700 w-full text-center">Raw Data</div>
                  <div className="text-slate-600 rotate-90 md:rotate-0">→</div>
                  <div className="bg-indigo-500/10 px-4 py-2 rounded text-indigo-300 border border-indigo-500/30 w-full text-center">Missing Values</div>
                  <div className="text-slate-600 rotate-90 md:rotate-0">→</div>
                  <div className="bg-emerald-500/10 px-4 py-2 rounded text-emerald-300 border border-emerald-500/30 w-full text-center">Normalization</div>
                  <div className="text-slate-600 rotate-90 md:rotate-0">→</div>
                  <div className="bg-rose-500/10 px-4 py-2 rounded text-rose-300 border border-rose-500/30 w-full text-center">Train/Test Split</div>
                  <div className="text-slate-600 rotate-90 md:rotate-0">→</div>
                  <div className="bg-amber-500/10 px-4 py-2 rounded text-amber-300 border border-amber-500/30 w-full text-center flex items-center justify-center gap-1">
                    <Database className="w-3 h-3" /> Dataset Loader
                  </div>
                </div>
              </div>

              {/* Schema Viewer & Data Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Schema */}
                <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30 col-span-1">
                  <div className="bg-slate-900 px-4 py-2 border-b border-slate-800">
                    <h3 className="text-sm font-bold text-white">Schema Viewer</h3>
                  </div>
                  <div className="p-0 max-h-[300px] overflow-y-auto">
                    <Table>
                      <TableHeader className="bg-slate-950 sticky top-0">
                        <TableRow>
                          <TableHead className="w-[150px] text-xs">Feature</TableHead>
                          <TableHead className="text-xs">Type</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell className="font-mono text-xs text-emerald-400">Time</TableCell>
                          <TableCell className="text-xs"><Badge variant="outline" className="text-[10px]">datetime</Badge></TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-mono text-xs text-indigo-400">P1_B2004</TableCell>
                          <TableCell className="text-xs"><Badge variant="outline" className="text-[10px]">float64</Badge></TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-mono text-xs text-indigo-400">P1_B2016</TableCell>
                          <TableCell className="text-xs"><Badge variant="outline" className="text-[10px]">float64</Badge></TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-mono text-xs text-indigo-400">P1_B3004</TableCell>
                          <TableCell className="text-xs"><Badge variant="outline" className="text-[10px]">float64</Badge></TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-mono text-xs text-rose-400">attack</TableCell>
                          <TableCell className="text-xs"><Badge variant="outline" className="text-[10px] bg-rose-500/10 text-rose-400 border-rose-500/30">target(int)</Badge></TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Data Preview */}
                <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30 col-span-1 lg:col-span-2">
                  <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-white">Data Preview (Top 5 Rows)</h3>
                    <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-400">Standardized</Badge>
                  </div>
                  <div className="p-0 max-h-[300px] overflow-y-auto overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-950 sticky top-0">
                        <TableRow>
                          <TableHead className="text-xs whitespace-nowrap">Time</TableHead>
                          <TableHead className="text-xs">P1_B2004</TableHead>
                          <TableHead className="text-xs">P1_B2016</TableHead>
                          <TableHead className="text-xs">P1_B3004</TableHead>
                          <TableHead className="text-xs">attack</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[0,1,2,3,4].map((i) => (
                          <TableRow key={i} className={i === 3 ? "bg-rose-500/5" : ""}>
                            <TableCell className="text-xs whitespace-nowrap font-mono text-slate-400">2021-07-11 10:00:0{i}</TableCell>
                            <TableCell className="text-xs font-mono">{i === 3 ? "0.9842" : "0.0981"}</TableCell>
                            <TableCell className="text-xs font-mono">{i === 3 ? "1.4590" : "1.0459"}</TableCell>
                            <TableCell className="text-xs font-mono">{i === 3 ? "405.01" : "398.24"}</TableCell>
                            <TableCell className="text-xs">
                              {i === 3 ? (
                                <Badge variant="destructive" className="h-4 text-[10px]">1</Badge>
                              ) : (
                                <Badge variant="outline" className="h-4 text-[10px] text-emerald-400 border-emerald-400/30">0</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

              </div>

            </CardContent>
          ) : (
            <CardContent className="py-12">
              <div className="text-center text-muted-foreground flex flex-col items-center">
                <Database className="w-12 h-12 mb-4 text-slate-700" />
                <p>Select a dataset or upload a new one to view pipeline analytics.</p>
              </div>
            </CardContent>
          )}
        </Card>

      </div>
    </div>
  );
}
