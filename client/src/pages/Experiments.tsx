import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { FlaskConical, Plus, Search, Calendar, Database, Activity, ArrowRight, Settings2 } from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { useState } from "react";

export default function Experiments() {
  const { data: experiments, isLoading } = trpc.experiments.list.useQuery();
  const [search, setSearch] = useState("");

  const filteredExperiments = experiments?.filter(exp => 
    exp.title.toLowerCase().includes(search.toLowerCase()) || 
    exp.experimentId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white tracking-tight flex items-center gap-3">
            <FlaskConical className="w-8 h-8 text-indigo-400" />
            Research Experiments
          </h1>
          <p className="text-muted-foreground mt-1">Organize and track your AutoML runs, datasets, and configurations into coherent research projects.</p>
        </div>
        <Link href="/automl">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
            <Plus className="w-4 h-4" /> New Experiment / Run
          </Button>
        </Link>
      </div>

      <Card className="border-slate-800 bg-slate-900/50 backdrop-blur">
        <CardHeader className="pb-3 border-b border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Experiment Directory</CardTitle>
            <CardDescription>All your saved machine learning experiments.</CardDescription>
          </div>
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search experiments..." 
              className="pl-9 bg-slate-800/50 border-slate-700" 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 flex justify-center text-slate-500">Loading experiments...</div>
          ) : !filteredExperiments || filteredExperiments.length === 0 ? (
            <div className="p-12 flex flex-col items-center justify-center text-center">
              <div className="h-16 w-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
                <FlaskConical className="h-8 w-8 text-slate-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-300 mb-2">No Experiments Found</h3>
              <p className="text-slate-500 max-w-md">You haven't saved any structured experiments yet. Head over to the AutoML Engine to create your first research run.</p>
              <Link href="/automl" className="mt-6">
                <Button variant="outline" className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10">Go to AutoML Engine</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {filteredExperiments.map(exp => (
                <Link key={exp.id} href={`/experiments/${exp.experimentId}`}>
                  <Card className="border-slate-800 bg-slate-900/80 hover:bg-slate-800 hover:border-indigo-500/50 transition-all cursor-pointer h-full flex flex-col group relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                      <FlaskConical className={`w-24 h-24 ${exp.title.toLowerCase().includes("cyber4ot") ? "text-pink-400" : "text-indigo-400"} -mr-6 -mt-6 transform rotate-12`} />
                    </div>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <Badge variant="outline" className={`bg-slate-800/50 ${exp.title.toLowerCase().includes("cyber4ot") ? "text-pink-400 border-pink-500/20" : "text-slate-400 border-slate-700"} font-mono text-[10px] mb-2`}>{exp.experimentId.substring(0, 16)}...</Badge>
                        <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition-colors" />
                      </div>
                      <CardTitle className="text-xl group-hover:text-indigo-300 transition-colors flex items-center gap-2">
                        {exp.title}
                        {exp.title.toLowerCase().includes("cyber4ot") && (
                          <Badge className="bg-pink-500/10 text-pink-400 border border-pink-500/20 text-[10px] py-0">Cyber4OT</Badge>
                        )}
                      </CardTitle>
                      {exp.description && <CardDescription className="line-clamp-2">{exp.description}</CardDescription>}
                    </CardHeader>
                    <CardContent className="mt-auto pt-4 flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-400 bg-slate-950/50 p-2 rounded-md border border-slate-800">
                          <Database className={`w-3.5 h-3.5 ${exp.title.toLowerCase().includes("cyber4ot") ? "text-pink-400" : "text-emerald-400"}`} />
                          <span className="truncate" title={exp.title.toLowerCase().includes("cyber4ot") ? "Cyber4OT Capture" : (exp.datasetId ? `Dataset ID: ${exp.datasetId}` : "Live Telemetry")}>
                            {exp.title.toLowerCase().includes("cyber4ot") ? "Cyber4OT Capture" : (exp.datasetId ? "Custom Dataset" : "Live Baseline")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400 bg-slate-950/50 p-2 rounded-md border border-slate-800">
                          <Settings2 className="w-3.5 h-3.5 text-amber-400" />
                          <span className="truncate">TRK25 Config</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between text-xs text-slate-500 mt-2 border-t border-slate-800/50 pt-3">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{format(new Date(exp.createdAt), "MMM d, yyyy")}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-indigo-400/70 font-mono">
                          <Activity className="w-3.5 h-3.5" />
                          <span>v{exp.modelVersion || '1.0'}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
