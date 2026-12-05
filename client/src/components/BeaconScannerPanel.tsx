import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Copy, Loader2, Radio, Scan, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const emptyUuid = "00000000-0000-4000-8000-000000000000";

export default function BeaconScannerPanel() {
  const utils = trpc.useUtils();
  const beaconsQuery = trpc.beacon.list.useQuery(undefined, { refetchInterval: 10_000 });
  const [beaconId, setBeaconId] = useState("");
  const [targetIp, setTargetIp] = useState("");
  const [authorised, setAuthorised] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [enrolment, setEnrolment] = useState<{ beaconId: string; enrollmentToken: string; expiresInSeconds: number } | null>(null);
  const [beaconName, setBeaconName] = useState("");
  const [site, setSite] = useState("");
  const scan = trpc.beacon.startIpScan.useMutation({
    onSuccess: result => { setJobId(result.jobId); toast.success("Scan queued for Beacon"); },
    onError: error => toast.error(error.message),
  });
  const createEnrollment = trpc.beacon.createEnrollment.useMutation({
    onSuccess: result => { setEnrolment(result); utils.beacon.list.invalidate(); toast.success("One-time Beacon code created"); },
    onError: error => toast.error(error.message),
  });
  const revokeBeacon = trpc.beacon.revoke.useMutation({
    onSuccess: () => { utils.beacon.list.invalidate(); toast.success("Beacon revoked"); },
    onError: error => toast.error(error.message),
  });
  const jobQuery = trpc.beacon.getScan.useQuery(
    { jobId: jobId ?? emptyUuid },
    { enabled: Boolean(jobId), refetchInterval: query => {
      const status = query.state.data?.status;
      return status === "completed" || status === "failed" || status === "cancelled" ? false : 2000;
    } }
  );
  const onlineBeacons = useMemo(() => beaconsQuery.data?.filter(item => item.online && item.nmapAvailable) ?? [], [beaconsQuery.data]);
  useEffect(() => {
    if (onlineBeacons.length && !onlineBeacons.some(item => item.id === beaconId)) setBeaconId(onlineBeacons[0].id);
  }, [onlineBeacons, beaconId]);

  const copy = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };
  const installCommand = enrolment
    ? `curl -fsSLo /tmp/neoflame-beacon-install.sh https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/scripts/install_neoflame_beacon.sh && sudo bash /tmp/neoflame-beacon-install.sh --server https://neoflame.tech --beacon-id ${enrolment.beaconId}`
    : "";

  return (
    <div className="space-y-4">
      <Alert className="border-blue-500/30 bg-blue-500/5">
        <Radio className="h-4 w-4 text-blue-400" />
        <AlertTitle>On-premise Beacon scanner</AlertTitle>
        <AlertDescription>
          The Beacon runs Nmap inside the factory network and connects to NeoFlame over outbound HTTPS. It scans one IP at a time using a bounded OT port profile. Keep its firewall rules limited to the approved target network.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Scan className="h-4 w-4" />Scan an IP through a Beacon</CardTitle>
          <CardDescription>Enter one authorised IPv4 or IPv6 address reachable from the selected Beacon. CIDR ranges and hostnames are not accepted here.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="beacon-picker">Beacon</Label>
              <Select value={beaconId} onValueChange={setBeaconId}>
                <SelectTrigger id="beacon-picker"><SelectValue placeholder="Choose an online Beacon" /></SelectTrigger>
                <SelectContent>
                  {onlineBeacons.map(item => <SelectItem key={item.id} value={item.id}>{item.name} — {item.site}{item.hostname ? ` (${item.hostname})` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
              {!onlineBeacons.length && <p className="text-xs text-muted-foreground">No online Beacon with Nmap is registered yet. Create an enrolment below, then install the Beacon on an authorised Linux host inside the factory network.</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="beacon-target-ip">Target IP address</Label>
              <Input id="beacon-target-ip" value={targetIp} onChange={event => setTargetIp(event.target.value.trim())} placeholder="192.168.1.50" autoComplete="off" />
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-3">
            <Checkbox id="beacon-authorised" checked={authorised} onCheckedChange={value => setAuthorised(value === true)} />
            <Label htmlFor="beacon-authorised" className="text-sm leading-relaxed">I am authorised by the site owner to actively scan this IP, and the OT/network team has approved this check.</Label>
          </div>
          <Button disabled={!beaconId || !targetIp || !authorised || scan.isPending} onClick={() => scan.mutate({ beaconId, targetIp, authorised: true })}>
            {scan.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Scan className="mr-2 h-4 w-4" />}
            Queue OT basic scan
          </Button>
          <p className="text-xs text-muted-foreground">This profile checks common OT TCP ports at a controlled rate. It does not run OS detection, version probes, NSE scripts, writes, or protocol commands.</p>
        </CardContent>
      </Card>

      {jobId && <Card>
        <CardHeader><CardTitle className="flex items-center gap-2">Scan job <code className="text-xs text-muted-foreground">{jobId}</code><Badge variant="outline">{jobQuery.data?.status ?? "queued"}</Badge></CardTitle></CardHeader>
        <CardContent>
          {jobQuery.isLoading && <p className="text-sm text-muted-foreground">Waiting for the Beacon…</p>}
          {jobQuery.data?.status === "failed" && <p className="text-sm text-red-400">{jobQuery.data.errorMessage ?? "The scan failed."}</p>}
          {jobQuery.data?.status === "completed" && <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-emerald-400"><CheckCircle2 className="h-4 w-4" />Scan result received from the selected Beacon.</div>
            {jobQuery.data.result && <>
              <p className="text-sm">Target: <code>{jobQuery.data.result.targetIp}</code> · Reachability: <strong>{jobQuery.data.result.hostState}</strong> · Duration: {jobQuery.data.result.durationMs} ms</p>
              {jobQuery.data.result.openPorts.length ? <div className="flex flex-wrap gap-2">{jobQuery.data.result.openPorts.map(port => <Badge key={`${port.protocol}-${port.port}`} variant="secondary">{port.port}/{port.protocol}{port.service ? ` · ${port.service}` : ""}</Badge>)}</div> : <p className="text-sm text-muted-foreground">No open ports were identified in the selected profile. With host discovery disabled, this does not prove the device is offline.</p>}
            </>}
          </div>}
          {jobQuery.data?.status === "running" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />The Beacon is scanning locally and will send the result over HTTPS.</p>}
        </CardContent>
      </Card>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Register a NeoFlame Beacon</CardTitle>
          <CardDescription>Admin access is required. The one-time enrolment code expires after 15 minutes and is exchanged for a unique Beacon credential.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!enrolment ? <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="beacon-name">Beacon name</Label><Input id="beacon-name" value={beaconName} onChange={event => setBeaconName(event.target.value)} placeholder="Plant A scanner" maxLength={128} /></div>
              <div className="space-y-2"><Label htmlFor="beacon-site">Factory / site</Label><Input id="beacon-site" value={site} onChange={event => setSite(event.target.value)} placeholder="Plant A" maxLength={128} /></div>
            </div>
            <Button variant="outline" disabled={!beaconName.trim() || !site.trim() || createEnrollment.isPending} onClick={() => createEnrollment.mutate({ name: beaconName.trim(), site: site.trim() })}>
              {createEnrollment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Generate one-time install code
            </Button>
          </> : <div className="space-y-3 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-4">
            <p className="text-sm font-medium">Install code — copy it now; it will not be shown again.</p>
            <div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all rounded bg-background p-2 text-xs">{enrolment.enrollmentToken}</code><Button size="sm" variant="outline" onClick={() => copy(enrolment.enrollmentToken, "Enrollment code")}><Copy className="h-4 w-4" /></Button></div>
            <p className="text-xs text-muted-foreground">Beacon ID: <code>{enrolment.beaconId}</code> · Expires in 15 minutes. On an Ubuntu/Debian monitoring host, run this command. The installer sets up and starts the service, then asks for the code below without displaying it:</p>
            <div className="flex items-start gap-2 rounded-md bg-background p-2">
              <code className="min-w-0 flex-1 break-all text-xs">{installCommand}</code>
              <Button size="sm" variant="outline" onClick={() => copy(installCommand, "Install command")}><Copy className="h-4 w-4" /></Button>
            </div>
            <p className="text-xs text-muted-foreground">The code is one-use: copy it now, paste it only at the installer's hidden prompt, and never include it in the shell command. See the <a className="text-primary underline" href="https://github.com/iaki1206/plc-hmi-automl-demo/blob/main/docs-neoflame-beacon.md" target="_blank" rel="noreferrer">full Linux guide</a>.</p>
            <Button size="sm" variant="ghost" onClick={() => setEnrolment(null)}>Done</Button>
          </div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Registered Beacons</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {beaconsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading Beacons…</p>}
          {beaconsQuery.data?.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
            <div><strong>{item.name}</strong><span className="text-muted-foreground"> · {item.site}{item.hostname ? ` · ${item.hostname}` : ""}</span><div className="font-mono text-xs text-muted-foreground">{item.id}</div><div className="text-xs text-muted-foreground">{item.platform ?? "Awaiting first connection"} · Nmap {item.nmapAvailable ? "available" : "not detected"}</div></div>
            <div className="flex items-center gap-2">
              <Badge variant={item.online ? "default" : "outline"}>{item.status === "revoked" ? "Revoked" : item.online ? "Online" : item.status === "pending" ? "Pending install" : "Offline"}</Badge>
              {item.status !== "revoked" && <Button size="sm" variant="outline" disabled={revokeBeacon.isPending} onClick={() => {
                if (window.confirm(`Revoke Beacon ${item.name}? Its saved credential will stop working.`)) revokeBeacon.mutate({ beaconId: item.id });
              }}>Revoke</Button>}
            </div>
          </div>)}
          {!beaconsQuery.isLoading && !beaconsQuery.data?.length && <p className="text-sm text-muted-foreground">No Beacons registered yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
