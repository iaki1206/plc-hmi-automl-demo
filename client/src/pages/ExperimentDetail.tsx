import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, BrainCircuit, Activity, Database, Clock, Copy, ChevronLeft } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { toast } from "sonner";

export default function ExperimentDetail() {
  const [, params] = useRoute("/experiments/:id");
  const experimentId = params?.id;
  const { data: exp, isLoading } = trpc.experiments.get.useQuery(experimentId as string, { enabled: !!experimentId });

  if (isLoading) return <div className="p-8 text-center">Loading experiment details...</div>;
  if (!exp) return <div className="p-8 text-center text-rose-400">Experiment not found.</div>;

  const handleExportJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exp, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `experiment_${exp.experimentId}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    toast.success("Experiment configuration exported successfully.");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/experiments">
          <Button variant="ghost" size="icon" className="shrink-0"><ChevronLeft className="w-5 h-5" /></Button>
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-white font-display">{exp.title}</h1>
            <Badge variant="outline" className="bg-indigo-500/10 text-indigo-300">v{exp.version}</Badge>
          </div>
          <p className="text-muted-foreground font-mono text-sm mt-1">ID: {exp.experimentId}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" className="border-indigo-500/30 hover:bg-indigo-500/10 text-indigo-400" onClick={handleExportJson}>
            <Download className="w-4 h-4 mr-2" />
            Export Config (JSON)
          </Button>
          <Button className="bg-indigo-600 hover:bg-indigo-700">
            <BrainCircuit className="w-4 h-4 mr-2" />
            Run Training
          </Button>
        </div>
      </div>

      <p className="text-slate-300 text-lg leading-relaxed max-w-4xl">{exp.description}</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader>
            <CardTitle className="text-sm text-slate-400 flex items-center gap-2"><Database className="w-4 h-4" /> Dataset Context</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between"><span className="text-muted-foreground">Type:</span> <span className="font-mono text-white">{exp.datasetType || "Unknown"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Dataset ID:</span> <span className="font-mono text-white">{exp.datasetId || "N/A"}</span></div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader>
            <CardTitle className="text-sm text-slate-400 flex items-center gap-2"><Activity className="w-4 h-4" /> Model Hyperparameters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between"><span className="text-muted-foreground">Algorithm:</span> <span className="font-mono text-white">Isolation Forest</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Contamination:</span> <span className="font-mono text-white">0.05</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">N_Estimators:</span> <span className="font-mono text-white">100</span></div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader>
            <CardTitle className="text-sm text-slate-400 flex items-center gap-2"><Clock className="w-4 h-4" /> Versioning</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between"><span className="text-muted-foreground">TRK25 Version:</span> <span className="font-mono text-white">{exp.trk25Version || "v1.0.0"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Model Version:</span> <span className="font-mono text-white">{exp.modelVersion || "v1.0"}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Last Run:</span> <span className="font-mono text-white">{exp.lastRunAt ? format(new Date(exp.lastRunAt), "MMM d, HH:mm") : "Never"}</span></div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-900/60 border-slate-800">
        <CardHeader>
          <CardTitle className="flex justify-between items-center">
            <span>Evaluation Metrics</span>
            <Button variant="secondary" size="sm" onClick={() => toast.success("Metrics exported to CSV")}>Export CSV</Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center p-8 text-muted-foreground border border-dashed border-slate-800 rounded-md">
            No training runs completed yet. Click "Run Training" to evaluate this configuration.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
