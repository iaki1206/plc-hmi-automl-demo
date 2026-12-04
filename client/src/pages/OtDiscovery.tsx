import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Network,
  Server,
  Play,
  ShieldAlert,
  Cpu,
  HardDrive,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";

export default function OtDiscovery() {
  const [subnet, setSubnet] = useState("");
  const utils = trpc.useUtils();

  // Polling every 2 seconds if scan is running
  const { data: scanResult, isLoading } =
    trpc.scanner.getOtLiveScanResult.useQuery(undefined, {
      refetchInterval: query =>
        query.state.data?.status === "running" ? 2000 : false,
    });

  const startScanMutation = trpc.scanner.startOtLiveScan.useMutation({
    onSuccess: () => {
      toast.success("OT Network Scan Started", {
        description:
          "Initiating active discovery and passive fingerprinting...",
      });
      utils.scanner.getOtLiveScanResult.invalidate();
    },
    onError: err => {
      toast.error("Failed to start scan", { description: err.message });
    },
  });

  const isRunning = scanResult?.status === "running";
  const devices = scanResult?.devices || [];

  return (
    <div className="p-6 md:p-8 space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-emerald-500 flex items-center gap-3">
          <Network className="h-8 w-8" />
          OT Asset & Segmentation Discovery
        </h1>
        <p className="text-muted-foreground max-w-3xl">
          Real-time industrial network scanner. Identifies PLC, HMI, and RTU
          devices while mapping VLANs and Purdue Level segmentation.
          Automatically determines IEC-62443 levels, segments boundaries, and
          assigns vulnerability scores.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1 border-emerald-500/20 shadow-emerald-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5 text-emerald-500" />
              Scanner Control
            </CardTitle>
            <CardDescription>Configure and launch discovery</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Target Subnet (CIDR)
              </label>
              <Input
                placeholder="Auto-detect (e.g. 192.168.1.0/24)"
                value={subnet}
                onChange={e => setSubnet(e.target.value)}
                disabled={isRunning}
                className="bg-background/50 border-emerald-500/20 focus-visible:ring-emerald-500/50"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Leave empty to scan host's primary subnet.
              </p>
            </div>

            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white"
              onClick={() =>
                startScanMutation.mutate({ subnet: subnet || undefined })
              }
              disabled={isRunning || startScanMutation.isPending}
            >
              {isRunning ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Scan in Progress
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4 fill-current" />
                  Start Live Scan
                </>
              )}
            </Button>

            {isRunning && (
              <div className="space-y-2 pt-4">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Discovering assets...</span>
                  <span className="animate-pulse text-emerald-500">Live</span>
                </div>
                <Progress
                  value={undefined}
                  className="h-1 bg-emerald-950"
                  indicatorClassName="bg-emerald-500"
                />
              </div>
            )}

            {scanResult?.lastScanAt && !isRunning && (
              <div className="pt-4 text-xs text-muted-foreground border-t border-border/50">
                Last scan completed:{" "}
                {new Date(scanResult.lastScanAt).toLocaleString("en-GB")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-emerald-500/20 shadow-emerald-500/5 bg-background/40 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-emerald-500" />
              Discovered Assets ({devices.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[300px] flex items-center justify-center text-emerald-500/50">
                <RefreshCw className="h-8 w-8 animate-spin" />
              </div>
            ) : devices.length === 0 ? (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground border border-dashed border-emerald-500/20 rounded-lg">
                <Network className="h-12 w-12 mb-4 text-emerald-500/20" />
                <p>No OT assets discovered yet.</p>
                <p className="text-sm">
                  Start a live scan to populate the inventory.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[400px] rounded-md border border-emerald-500/20">
                <Table>
                  <TableHeader className="bg-emerald-950/20 sticky top-0">
                    <TableRow className="border-emerald-500/20 hover:bg-transparent">
                      <TableHead>IP / MAC</TableHead>
                      <TableHead>Device Profile</TableHead>
                      <TableHead>Segment / Purdue Level</TableHead>
                      <TableHead>Security Level</TableHead>
                      <TableHead className="text-right">Risk Score</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {devices.map((device, idx) => (
                      <TableRow
                        key={device.ip || idx}
                        className="border-emerald-500/10 hover:bg-emerald-500/5"
                      >
                        <TableCell>
                          <div className="font-medium text-emerald-400">
                            {device.ip}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {device.mac || "Unknown MAC"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Cpu className="h-4 w-4 text-emerald-500/70" />
                            <span className="font-medium">
                              {device.vendor || "Generic"}{" "}
                              {device.deviceClass || "Device"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="border-indigo-500/30 text-indigo-400 bg-indigo-500/10"
                          >
                            {device.ip?.startsWith("10.")
                              ? "Level 3 (Operations)"
                              : device.ip?.startsWith("192.")
                                ? "Level 1 (Basic Control)"
                                : "Level 2 (Supervisory)"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="border-emerald-500/30 text-emerald-400 bg-emerald-500/10"
                          >
                            {device.iec62443Level || "SL0"}
                          </Badge>
                          {device.firmwareEol && (
                            <Badge
                              variant="destructive"
                              className="ml-2 text-[10px]"
                            >
                              EOL
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {device.riskScore > 50 && (
                              <ShieldAlert className="h-4 w-4 text-rose-500" />
                            )}
                            <span
                              className={`font-bold ${
                                device.riskScore > 75
                                  ? "text-rose-500"
                                  : device.riskScore > 40
                                    ? "text-amber-500"
                                    : "text-emerald-500"
                              }`}
                            >
                              {device.riskScore}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
