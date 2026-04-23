import React, { useState } from "react";
import { trpc } from "../lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Slider } from "../components/ui/slider";
import { Label } from "../components/ui/label";
import { Cpu, Zap, HardDrive, BarChart3, Activity, Server, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";

export default function EdgePerformance() {
  const [pruningAmount, setPruningAmount] = useState<number>(30); // 30% by default
  
  const runBenchmark = trpc.edge.runOptimizationBenchmark.useMutation({
    onSuccess: () => {
      console.log("Optimization Complete");
    },
    onError: (error) => {
      console.error("Benchmark Failed", error.message);
    }
  });

  const data = runBenchmark.data as any;

  // Transform data for Recharts
  const chartData = data ? [
    {
      name: "FP32 Baseline",
      Latency: data.baseline.latencyMs,
      Size: data.baseline.sizeKb / 1024, // Convert to MB
      Accuracy: data.baseline.accuracy,
    },
    {
      name: "INT8 Quantized",
      Latency: data.quantized.latencyMs,
      Size: data.quantized.sizeKb / 1024,
      Accuracy: data.quantized.accuracy,
    },
    {
      name: "L1 Pruned",
      Latency: data.pruned.latencyMs,
      Size: data.pruned.sizeKb / 1024,
      Accuracy: data.pruned.accuracy,
    }
  ] : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-display tracking-tight text-primary">Edge Optimization</h1>
          <p className="text-muted-foreground mt-2">
            Model quantization and pruning for sub-10ms inference latency on edge devices.
          </p>
        </div>
        <Button 
          onClick={() => runBenchmark.mutate({ pruningAmount: pruningAmount / 100 })}
          disabled={runBenchmark.isPending}
          size="lg"
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {runBenchmark.isPending ? (
            <><Activity className="mr-2 h-5 w-5 animate-spin" /> Benchmarking...</>
          ) : (
            <><Zap className="mr-2 h-5 w-5" /> Run Edge Optimization</>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls Card */}
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20 lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              Optimization Settings
            </CardTitle>
            <CardDescription>Configure pruning sparsity</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="pruning-slider">Target Sparsity (L1 Pruning)</Label>
                <span className="font-mono text-sm">{pruningAmount}%</span>
              </div>
              <Slider
                id="pruning-slider"
                min={0}
                max={90}
                step={5}
                value={[pruningAmount]}
                onValueChange={(val) => setPruningAmount(val[0])}
                disabled={runBenchmark.isPending}
              />
              <p className="text-xs text-muted-foreground">
                Higher sparsity reduces model size and latency, but may significantly degrade accuracy if pushed too high.
              </p>
            </div>

            <div className="rounded-lg bg-primary/5 p-4 border border-primary/10">
              <h4 className="text-sm font-semibold flex items-center gap-2 mb-2">
                <Server className="h-4 w-4" />
                Target Edge Hardware
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li>Architecture: ARM Cortex-A53 / x86</li>
                <li>Memory Target: &lt; 50MB</li>
                <li>Latency Target: &lt; 10ms</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Overview Metric Cards */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6 flex flex-col justify-center items-center text-center h-full">
              <Zap className={`h-10 w-10 mb-4 ${data?.quantized.latencyMs < 10 ? 'text-emerald-500' : 'text-primary/50'}`} />
              <h3 className="text-sm font-medium text-muted-foreground">Best Inference Latency</h3>
              <p className="text-4xl font-bold font-display mt-2">
                {data ? `${Math.min(data.quantized.latencyMs, data.pruned.latencyMs).toFixed(2)}` : '--'}
                <span className="text-xl text-muted-foreground ml-1">ms</span>
              </p>
              {data && (
                <p className="text-xs mt-2 text-emerald-500 font-medium">
                  {Math.max(data.quantized.latencyReductionPercent, data.pruned.latencyReductionPercent).toFixed(1)}% faster than baseline
                </p>
              )}
            </CardContent>
          </Card>
          
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardContent className="p-6 flex flex-col justify-center items-center text-center h-full">
              <HardDrive className="h-10 w-10 text-primary/50 mb-4" />
              <h3 className="text-sm font-medium text-muted-foreground">Model Compression</h3>
              <p className="text-4xl font-bold font-display mt-2">
                {data ? `${Math.max(data.quantized.sizeReductionPercent, data.quantized.sizeReductionPercent).toFixed(1)}` : '--'}
                <span className="text-xl text-muted-foreground ml-1">%</span>
              </p>
              {data && (
                <p className="text-xs mt-2 text-muted-foreground">
                  Reduced from {(data.baseline.sizeKb / 1024).toFixed(2)}MB to {(data.quantized.sizeKb / 1024).toFixed(2)}MB
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Latency Chart */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  Inference Latency (ms)
                </CardTitle>
                <CardDescription>Lower is better. Sub-10ms required for ICS edge processing.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
                      />
                      <Bar dataKey="Latency" name="Latency (ms)" radius={[4, 4, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.Latency < 10 ? '#10b981' : 'hsl(var(--primary))'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Model Size Chart */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HardDrive className="h-5 w-5 text-primary" />
                  Model Size (MB)
                </CardTitle>
                <CardDescription>Memory footprint reduction (FP32 vs INT8/Pruned).</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
                      />
                      <Bar dataKey="Size" name="Size (MB)" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Accuracy Trade-off */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Accuracy Trade-off Analysis
              </CardTitle>
              <CardDescription>Evaluating the impact of optimization on detection accuracy.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-secondary/50 text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 rounded-tl-lg">Model Variant</th>
                      <th className="px-6 py-3">Accuracy</th>
                      <th className="px-6 py-3">Latency</th>
                      <th className="px-6 py-3">Size</th>
                      <th className="px-6 py-3 rounded-tr-lg">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-border/50 bg-background/50">
                      <td className="px-6 py-4 font-medium">FP32 Baseline</td>
                      <td className="px-6 py-4">{data.baseline.accuracy.toFixed(2)}%</td>
                      <td className="px-6 py-4">{data.baseline.latencyMs.toFixed(2)} ms</td>
                      <td className="px-6 py-4">{(data.baseline.sizeKb / 1024).toFixed(2)} MB</td>
                      <td className="px-6 py-4 text-muted-foreground">High accuracy, poor edge latency.</td>
                    </tr>
                    <tr className="border-b border-border/50 bg-background/50">
                      <td className="px-6 py-4 font-medium text-emerald-500">INT8 Quantized</td>
                      <td className="px-6 py-4">
                        {data.quantized.accuracy.toFixed(2)}% 
                        <span className="text-destructive ml-2 text-xs">(-{(data.baseline.accuracy - data.quantized.accuracy).toFixed(2)}%)</span>
                      </td>
                      <td className="px-6 py-4 text-emerald-500">{data.quantized.latencyMs.toFixed(2)} ms</td>
                      <td className="px-6 py-4 text-emerald-500">{(data.quantized.sizeKb / 1024).toFixed(2)} MB</td>
                      <td className="px-6 py-4 text-emerald-500 font-medium">Recommended for Edge Devices</td>
                    </tr>
                    <tr className="bg-background/50">
                      <td className="px-6 py-4 font-medium">L1 Pruned ({pruningAmount}%)</td>
                      <td className="px-6 py-4">
                        {data.pruned.accuracy.toFixed(2)}%
                        <span className="text-destructive ml-2 text-xs">(-{(data.baseline.accuracy - data.pruned.accuracy).toFixed(2)}%)</span>
                      </td>
                      <td className="px-6 py-4">{data.pruned.latencyMs.toFixed(2)} ms</td>
                      <td className="px-6 py-4">{(data.pruned.sizeKb / 1024).toFixed(2)} MB</td>
                      <td className="px-6 py-4 text-muted-foreground">Use if memory is extremely constrained.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
