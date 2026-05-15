import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Database, Clock } from "lucide-react";
import { format } from "date-fns";

export default function ExperimentsList() {
  const { data: experiments, isLoading } = trpc.experiments.list.useQuery();

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading experiments...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white font-display">Research Experiments</h1>
          <p className="text-muted-foreground mt-1">Manage and reproduce AutoML and TRK25 model configurations.</p>
        </div>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="w-4 h-4 mr-2" />
          New Experiment
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {experiments?.map((exp) => (
          <Card key={exp.id} className="bg-slate-900/60 border-slate-800 hover:border-indigo-500/50 transition-all flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <CardTitle className="text-lg font-bold text-white leading-tight">
                  <Link href={`/experiments/${exp.experimentId}`} className="hover:text-indigo-400 transition-colors">
                    {exp.title}
                  </Link>
                </CardTitle>
                <Badge variant="outline" className="bg-slate-800/50 text-xs font-mono">v{exp.version}</Badge>
              </div>
              <p className="text-sm text-slate-400 line-clamp-2 mt-2">{exp.description}</p>
            </CardHeader>
            <CardContent className="mt-auto space-y-4">
              <div className="flex flex-col gap-2 text-sm text-slate-300">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-400" />
                  <span>Dataset: {exp.datasetType || "Custom"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-400" />
                  <span>Created: {format(new Date(exp.createdAt), "MMM d, yyyy")}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-800">
                <Link href={`/experiments/${exp.experimentId}`}>
                  <Button variant="secondary" size="sm" className="w-full">View Details</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
        {experiments?.length === 0 && (
          <div className="col-span-full p-12 text-center border border-dashed border-slate-800 rounded-lg">
            <p className="text-muted-foreground">No experiments found. Create one to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
