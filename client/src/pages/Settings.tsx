import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Settings as SettingsIcon, Brain, Zap, Save, RotateCcw, Network, Bell, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// TRK25 Features with default thresholds
const TRK25_FEATURES = [
  { name: "Payload Entropy", defaultWarning: 0.7, defaultCritical: 0.9, min: 0, max: 1, step: 0.01 },
  { name: "Inter-Arrival Time", defaultWarning: 100, defaultCritical: 200, min: 0, max: 500, step: 1 },
  { name: "Packet Rate", defaultWarning: 400, defaultCritical: 600, min: 0, max: 1000, step: 10 },
  { name: "Byte Rate", defaultWarning: 50000, defaultCritical: 100000, min: 0, max: 200000, step: 1000 },
  { name: "TCP Window Size", defaultWarning: 30000, defaultCritical: 50000, min: 0, max: 65535, step: 100 },
  { name: "Packet Length", defaultWarning: 1000, defaultCritical: 1400, min: 0, max: 1500, step: 10 },
];

// Protocols for protocol-specific alerting
const PROTOCOLS = ["Modbus", "DNP3", "PROFINET", "UDP", "ICMP", "ARP"];

// VoltRuptor Attack Types with default thresholds
const VOLTRUPTOR_ATTACKS = [
  { name: "Voltage Manipulation", defaultWarning: 70, defaultCritical: 90, min: 0, max: 100, step: 1 },
  { name: "Setpoint Tampering", defaultWarning: 70, defaultCritical: 90, min: 0, max: 100, step: 1 },
  { name: "Command Injection", defaultWarning: 75, defaultCritical: 90, min: 0, max: 100, step: 1 },
  { name: "Response Spoofing", defaultWarning: 65, defaultCritical: 85, min: 0, max: 100, step: 1 },
  { name: "Emergency Stop Abuse", defaultWarning: 80, defaultCritical: 95, min: 0, max: 100, step: 1 },
  { name: "Register Overflow", defaultWarning: 70, defaultCritical: 90, min: 0, max: 100, step: 1 },
  { name: "Timing Attack", defaultWarning: 60, defaultCritical: 80, min: 0, max: 100, step: 1 },
  { name: "Replay Attack", defaultWarning: 65, defaultCritical: 85, min: 0, max: 100, step: 1 },
];

export default function Settings() {
  const { user, loading, error, isAuthenticated } = useAuth();
  const { data: thresholds, isLoading } = trpc.thresholds.list.useQuery();
  const utils = trpc.useUtils();
  
  const createThreshold = trpc.thresholds.create.useMutation({
    onSuccess: () => {
      utils.thresholds.list.invalidate();
    },
  });
  
  const updateThreshold = trpc.thresholds.update.useMutation({
    onSuccess: () => {
      utils.thresholds.list.invalidate();
    },
  });
  
  // Local state for threshold values
  const [trk25Values, setTrk25Values] = useState<Record<string, { warning: number; critical: number; enabled: boolean }>>({}  as Record<string, { warning: number; critical: number; enabled: boolean }>);
  const [voltRuptorValues, setVoltRuptorValues] = useState<Record<string, { warning: number; critical: number; enabled: boolean }>>({}  as Record<string, { warning: number; critical: number; enabled: boolean }>);
  const [protocolAlertValues, setProtocolAlertValues] = useState<Record<string, { warning: number; critical: number; enabled: boolean }>>({}  as Record<string, { warning: number; critical: number; enabled: boolean }>);

  // VoltRuptor Critical Event Alert Rule
  const [criticalEventThreshold, setCriticalEventThreshold] = useState(3);
  const [alertRuleEnabled, setAlertRuleEnabled] = useState(true);
  const [lastAlertFired, setLastAlertFired] = useState<number | null>(null);
  const { data: voltAttacks } = trpc.voltRuptor.getAttacks.useQuery({}, { refetchInterval: 15000 });

  // Check critical event threshold every time voltAttacks updates
  useEffect(() => {
    if (!alertRuleEnabled || !voltAttacks) return;
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const criticalInLastHour = voltAttacks.filter(
      (a) =>
        a.riskLevel === 'Critical' &&
        a.timestamp != null &&
        new Date(a.timestamp as Date | string | number).getTime() > oneHourAgo
    ).length;
    if (criticalInLastHour >= criticalEventThreshold) {
      // Debounce: only fire once per 60s
      const now = Date.now();
      if (lastAlertFired == null || now - lastAlertFired > 60000) {
        setLastAlertFired(now);
        toast.error(
          `VoltRuptor Alert: ${criticalInLastHour} Critical event${criticalInLastHour !== 1 ? 's' : ''} detected in the last hour (threshold: ${criticalEventThreshold})`,
          { duration: 8000, description: 'Review the VoltRuptor tab for details.' }
        );
      }
    }
  }, [voltAttacks, alertRuleEnabled, criticalEventThreshold, lastAlertFired]);
  
  // Initialize values from database or defaults
  useEffect(() => {
    if (thresholds) {
      const trk25: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      const voltRuptor: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      
      thresholds.forEach(t => {
        const values = {
          warning: t.warningThreshold || 0,
          critical: t.criticalThreshold || 0,
          enabled: t.enabled,
        };
        
        if (t.moduleType === "TRK25") {
          trk25[t.featureName] = values;
        } else if (t.moduleType === "VoltRuptor") {
          voltRuptor[t.featureName] = values;
        }
      });
      
      // Fill in defaults for missing features
      TRK25_FEATURES.forEach(f => {
        if (!trk25[f.name]) {
          trk25[f.name] = { warning: f.defaultWarning, critical: f.defaultCritical, enabled: true };
        }
      });
      
      VOLTRUPTOR_ATTACKS.forEach(a => {
        if (!voltRuptor[a.name]) {
          voltRuptor[a.name] = { warning: a.defaultWarning, critical: a.defaultCritical, enabled: true };
        }
      });
      
      setTrk25Values(trk25);
      setVoltRuptorValues(voltRuptor);
      
      // Initialize protocol alert values
      const protocolAlerts: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      PROTOCOLS.forEach(p => {
        const existing = thresholds.find(t => t.moduleType === "Protocol" && t.featureName === p);
        protocolAlerts[p] = existing
          ? { warning: existing.warningThreshold || 70, critical: existing.criticalThreshold || 90, enabled: existing.enabled }
          : { warning: 70, critical: 90, enabled: true };
      });
      setProtocolAlertValues(protocolAlerts);
    } else {
      // Initialize with defaults
      const trk25: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      const voltRuptor: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      
      TRK25_FEATURES.forEach(f => {
        trk25[f.name] = { warning: f.defaultWarning, critical: f.defaultCritical, enabled: true };
      });
      
      VOLTRUPTOR_ATTACKS.forEach(a => {
        voltRuptor[a.name] = { warning: a.defaultWarning, critical: a.defaultCritical, enabled: true };
      });
      
      setTrk25Values(trk25);
      setVoltRuptorValues(voltRuptor);
      
      // Initialize protocol alert values with defaults
      const protocolAlerts: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
      PROTOCOLS.forEach(p => {
        protocolAlerts[p] = { warning: 70, critical: 90, enabled: true };
      });
      setProtocolAlertValues(protocolAlerts);
    }
  }, [thresholds]);
  
  const handleSave = async () => {
    // Save TRK25 thresholds
    for (const feature of TRK25_FEATURES) {
      const values = trk25Values[feature.name];
      const existing = thresholds?.find(t => t.moduleType === "TRK25" && t.featureName === feature.name);
      
      if (existing) {
        await updateThreshold.mutateAsync({
          id: existing.id,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      } else {
        await createThreshold.mutateAsync({
          moduleType: "TRK25",
          featureName: feature.name,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      }
    }
    
    // Save VoltRuptor thresholds
    for (const attack of VOLTRUPTOR_ATTACKS) {
      const values = voltRuptorValues[attack.name];
      const existing = thresholds?.find(t => t.moduleType === "VoltRuptor" && t.featureName === attack.name);
      
      if (existing) {
        await updateThreshold.mutateAsync({
          id: existing.id,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      } else {
        await createThreshold.mutateAsync({
          moduleType: "VoltRuptor",
          featureName: attack.name,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      }
    }
    
    // Save Protocol Alert thresholds
    for (const protocol of PROTOCOLS) {
      const values = protocolAlertValues[protocol];
      const existing = thresholds?.find(t => t.moduleType === "Protocol" && t.featureName === protocol);
      
      if (existing) {
        await updateThreshold.mutateAsync({
          id: existing.id,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      } else {
        await createThreshold.mutateAsync({
          moduleType: "Protocol",
          featureName: protocol,
          warningThreshold: values.warning,
          criticalThreshold: values.critical,
          enabled: values.enabled,
        });
      }
    }
  };
  
  const handleReset = () => {
    const trk25: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
    const voltRuptor: Record<string, { warning: number; critical: number; enabled: boolean }> = {};
    
    TRK25_FEATURES.forEach(f => {
      trk25[f.name] = { warning: f.defaultWarning, critical: f.defaultCritical, enabled: true };
    });
    
    VOLTRUPTOR_ATTACKS.forEach(a => {
      voltRuptor[a.name] = { warning: a.defaultWarning, critical: a.defaultCritical, enabled: true };
    });
    
    setTrk25Values(trk25);
    setVoltRuptorValues(voltRuptor);
  };
  
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Threshold Settings</h1>
          <p className="text-muted-foreground mt-1">Configure custom alert thresholds for TRK25 and VoltRuptor detection modules.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleReset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Reset to Defaults
          </Button>
          <Button onClick={handleSave} className="gap-2">
            <Save className="h-4 w-4" />
            Save Changes
          </Button>
        </div>
      </div>
      
      <Tabs defaultValue="trk25" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="trk25" className="gap-2">
            <Brain className="h-4 w-4" />
            TRK25 Features
          </TabsTrigger>
          <TabsTrigger value="voltruptor" className="gap-2">
            <Zap className="h-4 w-4" />
            VoltRuptor Attacks
          </TabsTrigger>
          <TabsTrigger value="protocols" className="gap-2">
            <Network className="h-4 w-4" />
            Protocol Alerts
          </TabsTrigger>
          <TabsTrigger value="alertrules" className="gap-2">
            <Bell className="h-4 w-4" />
            Alert Rules
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="trk25" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>TRK25 Feature Thresholds</CardTitle>
              <CardDescription>Configure warning and critical thresholds for each of the 25 traffic features</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {TRK25_FEATURES.map((feature) => (
                <div key={feature.name} className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">{feature.name}</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={trk25Values[feature.name]?.enabled ?? true}
                        onCheckedChange={(checked) => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: { ...trk25Values[feature.name], enabled: checked },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {trk25Values[feature.name]?.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Warning Threshold</Label>
                        <Badge variant="default">{trk25Values[feature.name]?.warning ?? feature.defaultWarning}</Badge>
                      </div>
                      <Slider
                        value={[trk25Values[feature.name]?.warning ?? feature.defaultWarning]}
                        onValueChange={([value]) => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: { ...trk25Values[feature.name], warning: value },
                          });
                        }}
                        min={feature.min}
                        max={feature.max}
                        step={feature.step}
                        className="w-full"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Critical Threshold</Label>
                        <Badge variant="destructive">{trk25Values[feature.name]?.critical ?? feature.defaultCritical}</Badge>
                      </div>
                      <Slider
                        value={[trk25Values[feature.name]?.critical ?? feature.defaultCritical]}
                        onValueChange={([value]) => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: { ...trk25Values[feature.name], critical: value },
                          });
                        }}
                        min={feature.min}
                        max={feature.max}
                        step={feature.step}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="voltruptor" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>VoltRuptor Attack Thresholds</CardTitle>
              <CardDescription>Configure confidence thresholds for each attack type detection</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {VOLTRUPTOR_ATTACKS.map((attack) => (
                <div key={attack.name} className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">{attack.name}</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={voltRuptorValues[attack.name]?.enabled ?? true}
                        onCheckedChange={(checked) => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: { ...voltRuptorValues[attack.name], enabled: checked },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {voltRuptorValues[attack.name]?.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Warning Confidence (%)</Label>
                        <Badge variant="default">{voltRuptorValues[attack.name]?.warning ?? attack.defaultWarning}%</Badge>
                      </div>
                      <Slider
                        value={[voltRuptorValues[attack.name]?.warning ?? attack.defaultWarning]}
                        onValueChange={([value]) => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: { ...voltRuptorValues[attack.name], warning: value },
                          });
                        }}
                        min={attack.min}
                        max={attack.max}
                        step={attack.step}
                        className="w-full"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Critical Confidence (%)</Label>
                        <Badge variant="destructive">{voltRuptorValues[attack.name]?.critical ?? attack.defaultCritical}%</Badge>
                      </div>
                      <Slider
                        value={[voltRuptorValues[attack.name]?.critical ?? attack.defaultCritical]}
                        onValueChange={([value]) => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: { ...voltRuptorValues[attack.name], critical: value },
                          });
                        }}
                        min={attack.min}
                        max={attack.max}
                        step={attack.step}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="protocols" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>Protocol-Specific Alert Thresholds</CardTitle>
              <CardDescription>Configure separate anomaly score thresholds for each industrial protocol</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {PROTOCOLS.map((protocol) => (
                <div key={protocol} className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">{protocol}</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={protocolAlertValues[protocol]?.enabled ?? true}
                        onCheckedChange={(checked) => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: { ...protocolAlertValues[protocol], enabled: checked },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {protocolAlertValues[protocol]?.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Warning Anomaly Score</Label>
                        <Badge variant="default">{protocolAlertValues[protocol]?.warning ?? 70}</Badge>
                      </div>
                      <Slider
                        value={[protocolAlertValues[protocol]?.warning ?? 70]}
                        onValueChange={([value]) => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: { ...protocolAlertValues[protocol], warning: value },
                          });
                        }}
                        min={0}
                        max={100}
                        step={1}
                        className="w-full"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">Critical Anomaly Score</Label>
                        <Badge variant="destructive">{protocolAlertValues[protocol]?.critical ?? 90}</Badge>
                      </div>
                      <Slider
                        value={[protocolAlertValues[protocol]?.critical ?? 90]}
                        onValueChange={([value]) => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: { ...protocolAlertValues[protocol], critical: value },
                          });
                        }}
                        min={0}
                        max={100}
                        step={1}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Alert Rules Tab */}
        <TabsContent value="alertrules" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-amber-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-400">
                <Bell className="h-5 w-5" />
                VoltRuptor Critical Event Alert
              </CardTitle>
              <CardDescription>
                Trigger a toast notification when the number of Critical-severity VoltRuptor events in the last hour exceeds the configured threshold.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Enable/Disable Rule */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
                <div>
                  <p className="font-medium text-foreground">Rule: Critical Events per Hour</p>
                  <p className="text-sm text-muted-foreground mt-0.5">Alert if Critical events &gt; threshold in the last 60 minutes</p>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={alertRuleEnabled}
                    onCheckedChange={setAlertRuleEnabled}
                  />
                  <Badge
                    variant={alertRuleEnabled ? 'default' : 'secondary'}
                    className={alertRuleEnabled ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : ''}
                  >
                    {alertRuleEnabled ? 'Active' : 'Disabled'}
                  </Badge>
                </div>
              </div>

              {/* Threshold Slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">Critical Event Threshold</Label>
                  <Badge variant="destructive" className="text-base px-3 py-1">
                    {criticalEventThreshold} event{criticalEventThreshold !== 1 ? 's' : ''}
                  </Badge>
                </div>
                <Slider
                  value={[criticalEventThreshold]}
                  onValueChange={([v]) => setCriticalEventThreshold(v)}
                  min={1}
                  max={20}
                  step={1}
                  disabled={!alertRuleEnabled}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>1 (very sensitive)</span>
                  <span>10 (moderate)</span>
                  <span>20 (relaxed)</span>
                </div>
              </div>

              {/* Live Status */}
              {voltAttacks && (() => {
                const oneHourAgo = Date.now() - 60 * 60 * 1000;
                const criticalCount = voltAttacks.filter(
                  (a) => a.riskLevel === 'Critical' && a.timestamp != null &&
                    new Date(a.timestamp as Date | string | number).getTime() > oneHourAgo
                ).length;
                const isTriggered = criticalCount >= criticalEventThreshold;
                return (
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    isTriggered
                      ? 'bg-red-500/10 border-red-500/30'
                      : 'bg-emerald-500/5 border-emerald-500/20'
                  }`}>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className={`h-4 w-4 ${isTriggered ? 'text-red-400' : 'text-emerald-400'}`} />
                      <span className="text-sm font-medium">
                        {isTriggered
                          ? `Threshold exceeded — ${criticalCount} Critical event${criticalCount !== 1 ? 's' : ''} in last hour`
                          : `Within threshold — ${criticalCount} Critical event${criticalCount !== 1 ? 's' : ''} in last hour`
                        }
                      </span>
                    </div>
                    <Badge variant={isTriggered ? 'destructive' : 'outline'} className={!isTriggered ? 'border-emerald-500/50 text-emerald-400' : ''}>
                      {isTriggered ? 'ALERT' : 'OK'}
                    </Badge>
                  </div>
                );
              })()}

              {/* Test Button */}
              <div className="pt-2">
                <Button
                  variant="outline"
                  className="gap-2 border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                  onClick={() => {
                    toast.error(
                      `VoltRuptor Test Alert: ${criticalEventThreshold} Critical event threshold configured`,
                      { duration: 5000, description: 'This is a test notification. The rule is active.' }
                    );
                  }}
                >
                  <Bell className="h-4 w-4" />
                  Test Notification
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  The alert fires automatically every 60 seconds when the threshold is exceeded. Polled every 15 seconds.
                  {lastAlertFired && ` Last fired: ${new Date(lastAlertFired).toLocaleTimeString()}.`}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
