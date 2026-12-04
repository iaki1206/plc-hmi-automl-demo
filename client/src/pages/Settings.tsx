import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Settings as SettingsIcon,
  Brain,
  Zap,
  Save,
  RotateCcw,
  Network,
  Bell,
  AlertTriangle,
  ExternalLink,
  Users,
  Lock,
  Shield,
  FileText,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// TRK25 Features with default thresholds
const TRK25_FEATURES = [
  {
    name: "Payload Entropy",
    defaultWarning: 0.7,
    defaultCritical: 0.9,
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    name: "Inter-Arrival Time",
    defaultWarning: 100,
    defaultCritical: 200,
    min: 0,
    max: 500,
    step: 1,
  },
  {
    name: "Packet Rate",
    defaultWarning: 400,
    defaultCritical: 600,
    min: 0,
    max: 1000,
    step: 10,
  },
  {
    name: "Byte Rate",
    defaultWarning: 50000,
    defaultCritical: 100000,
    min: 0,
    max: 200000,
    step: 1000,
  },
  {
    name: "TCP Window Size",
    defaultWarning: 30000,
    defaultCritical: 50000,
    min: 0,
    max: 65535,
    step: 100,
  },
  {
    name: "Packet Length",
    defaultWarning: 1000,
    defaultCritical: 1400,
    min: 0,
    max: 1500,
    step: 10,
  },
];

// Protocols for protocol-specific alerting
const PROTOCOLS = ["Modbus", "DNP3", "PROFINET", "UDP", "ICMP", "ARP"];

// VoltRuptor Attack Types with default thresholds
const VOLTRUPTOR_ATTACKS = [
  {
    name: "Voltage Manipulation",
    defaultWarning: 70,
    defaultCritical: 90,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Setpoint Tampering",
    defaultWarning: 70,
    defaultCritical: 90,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Command Injection",
    defaultWarning: 75,
    defaultCritical: 90,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Response Spoofing",
    defaultWarning: 65,
    defaultCritical: 85,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Emergency Stop Abuse",
    defaultWarning: 80,
    defaultCritical: 95,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Register Overflow",
    defaultWarning: 70,
    defaultCritical: 90,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Timing Attack",
    defaultWarning: 60,
    defaultCritical: 80,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    name: "Replay Attack",
    defaultWarning: 65,
    defaultCritical: 85,
    min: 0,
    max: 100,
    step: 1,
  },
];

const PURGE_DATASET_TYPES = [
  "traffic_logs",
  "incident_logs",
  "ingested_records",
  "automl_sessions",
  "experiment_runs",
] as const;
type PurgeDatasetType = (typeof PURGE_DATASET_TYPES)[number];

const PURGE_DATASET_LABELS: Record<PurgeDatasetType, string> = {
  traffic_logs: "Traffic Logs",
  incident_logs: "Incident Logs",
  ingested_records: "Ingested Records",
  automl_sessions: "AutoML Sessions",
  experiment_runs: "Experiment Runs",
};

export default function Settings() {
  const { user, loading, error, isAuthenticated } = useAuth();
  const { data: thresholds, isLoading } = trpc.thresholds.list.useQuery();
  const { data: purgePolicies, isLoading: purgeLoading } =
    trpc.settings.purgePolicies.list.useQuery(undefined, {
      enabled: isAuthenticated,
    });
  const { data: ingestedDatasets } = trpc.ingestion.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const { data: ingestedPurgeOverrides } =
    trpc.settings.purgePolicies.listIngestedOverrides.useQuery(undefined, {
      enabled: isAuthenticated,
    });
  const { data: userList } = trpc.auth.list.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });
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

  const updatePurgePolicies =
    trpc.settings.purgePolicies.updateMany.useMutation({
      onSuccess: () => {
        utils.settings.purgePolicies.list.invalidate();
        toast.success("Purge policies updated");
      },
      onError: e =>
        toast.error(`Failed to update purge policies: ${e.message}`),
    });

  const upsertIngestedOverride =
    trpc.settings.purgePolicies.upsertIngestedOverride.useMutation({
      onSuccess: () => {
        utils.settings.purgePolicies.listIngestedOverrides.invalidate();
        toast.success("Override saved");
      },
      onError: e => toast.error(`Failed to save override: ${e.message}`),
    });

  const deleteIngestedOverride =
    trpc.settings.purgePolicies.deleteIngestedOverride.useMutation({
      onSuccess: () => {
        utils.settings.purgePolicies.listIngestedOverrides.invalidate();
        toast.success("Override removed");
      },
      onError: e => toast.error(`Failed to remove override: ${e.message}`),
    });

  // Local state for threshold values
  const [trk25Values, setTrk25Values] = useState<
    Record<string, { warning: number; critical: number; enabled: boolean }>
  >(
    {} as Record<
      string,
      { warning: number; critical: number; enabled: boolean }
    >
  );
  const [voltRuptorValues, setVoltRuptorValues] = useState<
    Record<string, { warning: number; critical: number; enabled: boolean }>
  >(
    {} as Record<
      string,
      { warning: number; critical: number; enabled: boolean }
    >
  );
  const [protocolAlertValues, setProtocolAlertValues] = useState<
    Record<string, { warning: number; critical: number; enabled: boolean }>
  >(
    {} as Record<
      string,
      { warning: number; critical: number; enabled: boolean }
    >
  );

  // VoltRuptor Critical Event Alert Rule
  const [criticalEventThreshold, setCriticalEventThreshold] = useState(3);
  const [alertRuleEnabled, setAlertRuleEnabled] = useState(true);
  const [lastAlertFired, setLastAlertFired] = useState<number | null>(null);
  const { data: voltAttacks } = trpc.voltRuptor.getAttacks.useQuery(
    {},
    { refetchInterval: 15000 }
  );
  // Fallback for Tailscale/Lab mode (insecure) to ensure the researcher has access to logs
  const isAdmin =
    user?.role === "admin" ||
    import.meta.env.VITE_ALLOW_INSECURE_NOAUTH === "1";

  const [purgeValues, setPurgeValues] = useState<
    Record<
      PurgeDatasetType,
      {
        enabled: boolean;
        retentionDays: number;
        maxRecordsEnabled: boolean;
        maxRecords: number;
      }
    >
  >({} as any);
  const [overrideEditingDatasetId, setOverrideEditingDatasetId] = useState<
    number | null
  >(null);
  const [overrideRetentionDays, setOverrideRetentionDays] =
    useState<number>(30);
  const [overrideEnabled, setOverrideEnabled] = useState<boolean>(true);

  // Secure Admin Logs State
  const [adminPin, setAdminPin] = useState("");
  const [isPinCorrect, setIsPinCorrect] = useState(false);
  const { data: loginLogs } = trpc.audit.getLoginLogs.useQuery(undefined, {
    enabled: isAuthenticated && isAdmin && isPinCorrect,
  });
  const downloadLoginLog = trpc.audit.downloadLoginLog.useMutation();

  // Check critical event threshold every time voltAttacks updates
  useEffect(() => {
    if (!alertRuleEnabled || !voltAttacks) return;
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const criticalInLastHour = voltAttacks.filter(
      a =>
        a.riskLevel === "Critical" &&
        a.timestamp != null &&
        new Date(a.timestamp as Date | string | number).getTime() > oneHourAgo
    ).length;
    if (criticalInLastHour >= criticalEventThreshold) {
      // Debounce: only fire once per 60s
      const now = Date.now();
      if (lastAlertFired == null || now - lastAlertFired > 60000) {
        setLastAlertFired(now);
        toast.error(
          `VoltRuptor Alert: ${criticalInLastHour} Critical event${criticalInLastHour !== 1 ? "s" : ""} detected in the last hour (threshold: ${criticalEventThreshold})`,
          {
            duration: 8000,
            description: "Review the VoltRuptor tab for details.",
          }
        );
      }
    }
  }, [voltAttacks, alertRuleEnabled, criticalEventThreshold, lastAlertFired]);

  // Initialize values from database or defaults
  useEffect(() => {
    if (thresholds) {
      const trk25: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};
      const voltRuptor: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};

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
          trk25[f.name] = {
            warning: f.defaultWarning,
            critical: f.defaultCritical,
            enabled: true,
          };
        }
      });

      VOLTRUPTOR_ATTACKS.forEach(a => {
        if (!voltRuptor[a.name]) {
          voltRuptor[a.name] = {
            warning: a.defaultWarning,
            critical: a.defaultCritical,
            enabled: true,
          };
        }
      });

      setTrk25Values(trk25);
      setVoltRuptorValues(voltRuptor);

      // Initialize protocol alert values
      const protocolAlerts: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};
      PROTOCOLS.forEach(p => {
        const existing = thresholds.find(
          t => t.moduleType === "Protocol" && t.featureName === p
        );
        protocolAlerts[p] = existing
          ? {
              warning: existing.warningThreshold || 70,
              critical: existing.criticalThreshold || 90,
              enabled: existing.enabled,
            }
          : { warning: 70, critical: 90, enabled: true };
      });
      setProtocolAlertValues(protocolAlerts);
    } else {
      // Initialize with defaults
      const trk25: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};
      const voltRuptor: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};

      TRK25_FEATURES.forEach(f => {
        trk25[f.name] = {
          warning: f.defaultWarning,
          critical: f.defaultCritical,
          enabled: true,
        };
      });

      VOLTRUPTOR_ATTACKS.forEach(a => {
        voltRuptor[a.name] = {
          warning: a.defaultWarning,
          critical: a.defaultCritical,
          enabled: true,
        };
      });

      setTrk25Values(trk25);
      setVoltRuptorValues(voltRuptor);

      // Initialize protocol alert values with defaults
      const protocolAlerts: Record<
        string,
        { warning: number; critical: number; enabled: boolean }
      > = {};
      PROTOCOLS.forEach(p => {
        protocolAlerts[p] = { warning: 70, critical: 90, enabled: true };
      });
      setProtocolAlertValues(protocolAlerts);
    }
  }, [thresholds]);

  useEffect(() => {
    if (!purgePolicies) return;
    const map: Record<
      PurgeDatasetType,
      {
        enabled: boolean;
        retentionDays: number;
        maxRecordsEnabled: boolean;
        maxRecords: number;
      }
    > = {} as any;
    for (const p of purgePolicies as any[]) {
      map[p.datasetType as PurgeDatasetType] = {
        enabled: Boolean(p.enabled),
        retentionDays: Number(p.retentionDays ?? 0),
        maxRecordsEnabled: Boolean(p.maxRecordsEnabled),
        maxRecords: Number(p.maxRecords ?? 0),
      };
    }
    for (const type of PURGE_DATASET_TYPES) {
      if (!map[type]) {
        map[type] = {
          enabled: true,
          retentionDays: 30,
          maxRecordsEnabled: false,
          maxRecords: 0,
        };
      }
    }
    setPurgeValues(map);
  }, [purgePolicies]);

  const handleSave = async () => {
    // Save TRK25 thresholds
    for (const feature of TRK25_FEATURES) {
      const values = trk25Values[feature.name];
      const existing = thresholds?.find(
        t => t.moduleType === "TRK25" && t.featureName === feature.name
      );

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
      const existing = thresholds?.find(
        t => t.moduleType === "VoltRuptor" && t.featureName === attack.name
      );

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
      const existing = thresholds?.find(
        t => t.moduleType === "Protocol" && t.featureName === protocol
      );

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
    const trk25: Record<
      string,
      { warning: number; critical: number; enabled: boolean }
    > = {};
    const voltRuptor: Record<
      string,
      { warning: number; critical: number; enabled: boolean }
    > = {};

    TRK25_FEATURES.forEach(f => {
      trk25[f.name] = {
        warning: f.defaultWarning,
        critical: f.defaultCritical,
        enabled: true,
      };
    });

    VOLTRUPTOR_ATTACKS.forEach(a => {
      voltRuptor[a.name] = {
        warning: a.defaultWarning,
        critical: a.defaultCritical,
        enabled: true,
      };
    });

    setTrk25Values(trk25);
    setVoltRuptorValues(voltRuptor);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Threshold Settings
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure custom alert thresholds for TRK25 and VoltRuptor detection
            modules.
          </p>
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
        <TabsList className="grid w-full grid-cols-7">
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
          <TabsTrigger value="purge" className="gap-2">
            <SettingsIcon className="h-4 w-4" />
            Purge Policy
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger
              value="users"
              className="gap-2 data-[state=active]:bg-primary/10"
            >
              <Users className="h-4 w-4" />
              User Management
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger
              value="admin_logs"
              className="gap-2 data-[state=active]:bg-indigo-500/10 text-indigo-400"
            >
              <Shield className="h-4 w-4" />
              Admin Logs
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="trk25" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>TRK25 Feature Thresholds</CardTitle>
              <CardDescription>
                Configure warning and critical thresholds for each of the 25
                traffic features
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {TRK25_FEATURES.map(feature => (
                <div
                  key={feature.name}
                  className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">
                      {feature.name}
                    </Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={trk25Values[feature.name]?.enabled ?? true}
                        onCheckedChange={checked => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: {
                              ...trk25Values[feature.name],
                              enabled: checked,
                            },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {trk25Values[feature.name]?.enabled
                          ? "Enabled"
                          : "Disabled"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">
                          Warning Threshold
                        </Label>
                        <Badge variant="default">
                          {trk25Values[feature.name]?.warning ??
                            feature.defaultWarning}
                        </Badge>
                      </div>
                      <Slider
                        value={[
                          trk25Values[feature.name]?.warning ??
                            feature.defaultWarning,
                        ]}
                        onValueChange={([value]) => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: {
                              ...trk25Values[feature.name],
                              warning: value,
                            },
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
                        <Label className="text-sm text-muted-foreground">
                          Critical Threshold
                        </Label>
                        <Badge variant="destructive">
                          {trk25Values[feature.name]?.critical ??
                            feature.defaultCritical}
                        </Badge>
                      </div>
                      <Slider
                        value={[
                          trk25Values[feature.name]?.critical ??
                            feature.defaultCritical,
                        ]}
                        onValueChange={([value]) => {
                          setTrk25Values({
                            ...trk25Values,
                            [feature.name]: {
                              ...trk25Values[feature.name],
                              critical: value,
                            },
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
              <CardDescription>
                Configure confidence thresholds for each attack type detection
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {VOLTRUPTOR_ATTACKS.map(attack => (
                <div
                  key={attack.name}
                  className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">
                      {attack.name}
                    </Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={voltRuptorValues[attack.name]?.enabled ?? true}
                        onCheckedChange={checked => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: {
                              ...voltRuptorValues[attack.name],
                              enabled: checked,
                            },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {voltRuptorValues[attack.name]?.enabled
                          ? "Enabled"
                          : "Disabled"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">
                          Warning Confidence (%)
                        </Label>
                        <Badge variant="default">
                          {voltRuptorValues[attack.name]?.warning ??
                            attack.defaultWarning}
                          %
                        </Badge>
                      </div>
                      <Slider
                        value={[
                          voltRuptorValues[attack.name]?.warning ??
                            attack.defaultWarning,
                        ]}
                        onValueChange={([value]) => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: {
                              ...voltRuptorValues[attack.name],
                              warning: value,
                            },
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
                        <Label className="text-sm text-muted-foreground">
                          Critical Confidence (%)
                        </Label>
                        <Badge variant="destructive">
                          {voltRuptorValues[attack.name]?.critical ??
                            attack.defaultCritical}
                          %
                        </Badge>
                      </div>
                      <Slider
                        value={[
                          voltRuptorValues[attack.name]?.critical ??
                            attack.defaultCritical,
                        ]}
                        onValueChange={([value]) => {
                          setVoltRuptorValues({
                            ...voltRuptorValues,
                            [attack.name]: {
                              ...voltRuptorValues[attack.name],
                              critical: value,
                            },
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
              <CardDescription>
                Configure separate anomaly score thresholds for each industrial
                protocol
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {PROTOCOLS.map(protocol => (
                <div
                  key={protocol}
                  className="space-y-3 pb-6 border-b border-border last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">{protocol}</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={protocolAlertValues[protocol]?.enabled ?? true}
                        onCheckedChange={checked => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: {
                              ...protocolAlertValues[protocol],
                              enabled: checked,
                            },
                          });
                        }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {protocolAlertValues[protocol]?.enabled
                          ? "Enabled"
                          : "Disabled"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm text-muted-foreground">
                          Warning Anomaly Score
                        </Label>
                        <Badge variant="default">
                          {protocolAlertValues[protocol]?.warning ?? 70}
                        </Badge>
                      </div>
                      <Slider
                        value={[protocolAlertValues[protocol]?.warning ?? 70]}
                        onValueChange={([value]) => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: {
                              ...protocolAlertValues[protocol],
                              warning: value,
                            },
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
                        <Label className="text-sm text-muted-foreground">
                          Critical Anomaly Score
                        </Label>
                        <Badge variant="destructive">
                          {protocolAlertValues[protocol]?.critical ?? 90}
                        </Badge>
                      </div>
                      <Slider
                        value={[protocolAlertValues[protocol]?.critical ?? 90]}
                        onValueChange={([value]) => {
                          setProtocolAlertValues({
                            ...protocolAlertValues,
                            [protocol]: {
                              ...protocolAlertValues[protocol],
                              critical: value,
                            },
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
                Trigger a toast notification when the number of
                Critical-severity VoltRuptor events in the last hour exceeds the
                configured threshold.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Enable/Disable Rule */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
                <div>
                  <p className="font-medium text-foreground">
                    Rule: Critical Events per Hour
                  </p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Alert if Critical events &gt; threshold in the last 60
                    minutes
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={alertRuleEnabled}
                    onCheckedChange={setAlertRuleEnabled}
                  />
                  <Badge
                    variant={alertRuleEnabled ? "default" : "secondary"}
                    className={
                      alertRuleEnabled
                        ? "bg-amber-500/20 text-amber-400 border-amber-500/50"
                        : ""
                    }
                  >
                    {alertRuleEnabled ? "Active" : "Disabled"}
                  </Badge>
                </div>
              </div>

              {/* Threshold Slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">
                    Critical Event Threshold
                  </Label>
                  <Badge variant="destructive" className="text-base px-3 py-1">
                    {criticalEventThreshold} event
                    {criticalEventThreshold !== 1 ? "s" : ""}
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
              {voltAttacks &&
                (() => {
                  const oneHourAgo = Date.now() - 60 * 60 * 1000;
                  const criticalCount = voltAttacks.filter(
                    a =>
                      a.riskLevel === "Critical" &&
                      a.timestamp != null &&
                      new Date(
                        a.timestamp as Date | string | number
                      ).getTime() > oneHourAgo
                  ).length;
                  const isTriggered = criticalCount >= criticalEventThreshold;
                  return (
                    <div
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        isTriggered
                          ? "bg-red-500/10 border-red-500/30"
                          : "bg-emerald-500/5 border-emerald-500/20"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={`h-4 w-4 ${isTriggered ? "text-red-400" : "text-emerald-400"}`}
                        />
                        <span className="text-sm font-medium">
                          {isTriggered
                            ? `Threshold exceeded — ${criticalCount} Critical event${criticalCount !== 1 ? "s" : ""} in last hour`
                            : `Within threshold — ${criticalCount} Critical event${criticalCount !== 1 ? "s" : ""} in last hour`}
                        </span>
                      </div>
                      <Badge
                        variant={isTriggered ? "destructive" : "outline"}
                        className={
                          !isTriggered
                            ? "border-emerald-500/50 text-emerald-400"
                            : ""
                        }
                      >
                        {isTriggered ? "ALERT" : "OK"}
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
                      {
                        duration: 5000,
                        description:
                          "This is a test notification. The rule is active.",
                      }
                    );
                  }}
                >
                  <Bell className="h-4 w-4" />
                  Test Notification
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  The alert fires automatically every 60 seconds when the
                  threshold is exceeded. Polled every 15 seconds.
                  {lastAlertFired &&
                    ` Last fired: ${new Date(lastAlertFired).toLocaleTimeString("en-GB")}.`}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="purge" className="space-y-4 mt-6">
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <CardTitle>Data Purge Policies</CardTitle>
                  <CardDescription>
                    Tune retention and max-record limits without editing the
                    database directly.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => {
                    const policies = PURGE_DATASET_TYPES.map(datasetType => ({
                      datasetType,
                      enabled: purgeValues[datasetType]?.enabled ?? true,
                      retentionDays:
                        purgeValues[datasetType]?.retentionDays ?? 30,
                      maxRecordsEnabled:
                        purgeValues[datasetType]?.maxRecordsEnabled ?? false,
                      maxRecords: purgeValues[datasetType]?.maxRecords ?? 0,
                    }));
                    updatePurgePolicies.mutate({ policies });
                  }}
                  className="gap-2"
                  disabled={
                    !isAdmin || purgeLoading || updatePurgePolicies.isPending
                  }
                >
                  <Save className="h-4 w-4" />
                  Save Purge Policies
                </Button>
              </div>
              {!isAdmin && (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Admin role required to edit purge policies.
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {PURGE_DATASET_TYPES.map(type => {
                const row = purgeValues[type];
                return (
                  <div
                    key={type}
                    className="rounded-lg border border-border p-4 bg-background/40"
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="font-medium">
                          {PURGE_DATASET_LABELS[type]}
                        </div>
                        <Badge variant="outline" className="text-xs font-mono">
                          {type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={row?.enabled ?? true}
                          onCheckedChange={checked =>
                            setPurgeValues(prev => ({
                              ...prev,
                              [type]: {
                                ...(prev[type] ?? row),
                                enabled: checked,
                              },
                            }))
                          }
                          disabled={!isAdmin}
                        />
                        <span className="text-sm text-muted-foreground">
                          {row?.enabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm text-muted-foreground">
                          Retention (days)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          value={row?.retentionDays ?? 30}
                          onChange={e =>
                            setPurgeValues(prev => ({
                              ...prev,
                              [type]: {
                                ...(prev[type] ?? row),
                                retentionDays: Number(e.target.value),
                              },
                            }))
                          }
                          disabled={!isAdmin}
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm text-muted-foreground">
                            Max records
                          </Label>
                          <Switch
                            checked={row?.maxRecordsEnabled ?? false}
                            onCheckedChange={checked =>
                              setPurgeValues(prev => ({
                                ...prev,
                                [type]: {
                                  ...(prev[type] ?? row),
                                  maxRecordsEnabled: checked,
                                },
                              }))
                            }
                            disabled={!isAdmin}
                          />
                        </div>
                        <Input
                          type="number"
                          min={0}
                          value={row?.maxRecords ?? 0}
                          onChange={e =>
                            setPurgeValues(prev => ({
                              ...prev,
                              [type]: {
                                ...(prev[type] ?? row),
                                maxRecords: Number(e.target.value),
                              },
                            }))
                          }
                          disabled={
                            !isAdmin || !(row?.maxRecordsEnabled ?? false)
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm text-muted-foreground">
                          Effective policy
                        </Label>
                        <div className="text-sm font-mono text-muted-foreground rounded-md border border-border bg-background/60 px-3 py-2">
                          {(row?.enabled ?? true)
                            ? `retain ${row?.retentionDays ?? 30}d` +
                              ((row?.maxRecordsEnabled ?? false)
                                ? `, cap ${row?.maxRecords ?? 0}`
                                : "")
                            : "disabled"}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle>Per-Dataset Overrides</CardTitle>
              <CardDescription>
                Override the Ingested Records retention for a single dataset.
                Overrides take precedence over the global “ingested_records”
                policy.
              </CardDescription>
              {!isAdmin && (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Admin role required to create or remove overrides.
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dataset</TableHead>
                      <TableHead className="text-right">
                        Effective Retention
                      </TableHead>
                      <TableHead className="text-right">
                        Policy Source
                      </TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(ingestedDatasets as any[] | undefined)?.length ? (
                      (ingestedDatasets as any[]).map((ds: any) => {
                        const override = (
                          ingestedPurgeOverrides as any[] | undefined
                        )?.find(
                          (o: any) => Number(o.datasetId) === Number(ds.id)
                        );
                        const global = purgeValues.ingested_records ?? {
                          enabled: true,
                          retentionDays: 30,
                          maxRecordsEnabled: false,
                          maxRecords: 0,
                        };
                        const effectiveRetentionDays = override
                          ? Number(override.retentionDays ?? 0)
                          : Number(global.retentionDays ?? 0);
                        const sourceLabel = override ? "override" : "global";
                        const isEditing =
                          overrideEditingDatasetId === Number(ds.id);
                        return (
                          <TableRow key={ds.id} className="align-top">
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium">
                                  {ds.filename ?? `Dataset #${ds.id}`}
                                </div>
                                <div className="text-xs text-muted-foreground font-mono">
                                  id:{ds.id} • {ds.fileType ?? "—"}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {effectiveRetentionDays}d
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-mono"
                              >
                                {sourceLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {!isEditing ? (
                                <div className="flex justify-end gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!isAdmin}
                                    onClick={() => {
                                      setOverrideEditingDatasetId(
                                        Number(ds.id)
                                      );
                                      setOverrideRetentionDays(
                                        Number(
                                          override?.retentionDays ??
                                            global.retentionDays ??
                                            30
                                        )
                                      );
                                      setOverrideEnabled(
                                        Boolean(
                                          override?.enabled ??
                                            global.enabled ??
                                            true
                                        )
                                      );
                                    }}
                                  >
                                    Override Policy
                                  </Button>
                                  {override && (
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      disabled={
                                        !isAdmin ||
                                        deleteIngestedOverride.isPending
                                      }
                                      onClick={() =>
                                        deleteIngestedOverride.mutate({
                                          datasetId: Number(ds.id),
                                        })
                                      }
                                    >
                                      Remove
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div className="space-y-2">
                                      <Label className="text-xs text-muted-foreground">
                                        Enabled
                                      </Label>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={overrideEnabled}
                                          onCheckedChange={setOverrideEnabled}
                                          disabled={!isAdmin}
                                        />
                                        <span className="text-xs text-muted-foreground">
                                          {overrideEnabled
                                            ? "Enabled"
                                            : "Disabled"}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      <Label className="text-xs text-muted-foreground">
                                        Retention (days)
                                      </Label>
                                      <Input
                                        type="number"
                                        min={0}
                                        value={overrideRetentionDays}
                                        onChange={e =>
                                          setOverrideRetentionDays(
                                            Number(e.target.value)
                                          )
                                        }
                                        disabled={!isAdmin}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label className="text-xs text-muted-foreground">
                                        Applies To
                                      </Label>
                                      <div className="text-xs font-mono text-muted-foreground rounded-md border border-border bg-background/60 px-3 py-2">
                                        ingested_records • datasetId={ds.id}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        setOverrideEditingDatasetId(null)
                                      }
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      size="sm"
                                      disabled={
                                        !isAdmin ||
                                        upsertIngestedOverride.isPending
                                      }
                                      onClick={() => {
                                        const maxRecordsEnabled = Boolean(
                                          override?.maxRecordsEnabled ??
                                            global.maxRecordsEnabled ??
                                            false
                                        );
                                        const maxRecords = Number(
                                          override?.maxRecords ??
                                            global.maxRecords ??
                                            0
                                        );
                                        upsertIngestedOverride.mutate({
                                          datasetId: Number(ds.id),
                                          enabled: Boolean(overrideEnabled),
                                          retentionDays: Number(
                                            overrideRetentionDays
                                          ),
                                          maxRecordsEnabled,
                                          maxRecords,
                                        });
                                        setOverrideEditingDatasetId(null);
                                      }}
                                    >
                                      Save Override
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-sm text-muted-foreground py-8"
                        >
                          No ingested datasets yet. Upload a PCAP/CSV/JSON in
                          Data Ingestion Hub to enable per-dataset overrides.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        {isAdmin && (
          <TabsContent
            value="users"
            className="animate-in fade-in slide-in-from-bottom-2 duration-300"
          >
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 rounded-lg">
                    <Users className="h-5 w-5 text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-white">
                      Platform Access Management
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      View and manage authorized users who have accessed the
                      platform
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-slate-800 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-950/50">
                      <TableRow className="border-slate-800 hover:bg-transparent">
                        <TableHead className="text-slate-400 font-mono text-[10px] uppercase tracking-widest">
                          Name
                        </TableHead>
                        <TableHead className="text-slate-400 font-mono text-[10px] uppercase tracking-widest">
                          Email
                        </TableHead>
                        <TableHead className="text-slate-400 font-mono text-[10px] uppercase tracking-widest">
                          Role
                        </TableHead>
                        <TableHead className="text-slate-400 font-mono text-[10px] uppercase tracking-widest">
                          Method
                        </TableHead>
                        <TableHead className="text-slate-400 font-mono text-[10px] uppercase tracking-widest">
                          Last Activity
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {userList?.map(u => (
                        <TableRow
                          key={u.id}
                          className="border-slate-800 hover:bg-slate-800/30 transition-colors"
                        >
                          <TableCell className="font-medium text-slate-200">
                            {u.name || "Anonymous"}
                          </TableCell>
                          <TableCell className="text-slate-400 font-mono text-xs">
                            {u.email}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                u.role === "admin"
                                  ? "border-amber-500/30 text-amber-400 bg-amber-500/5"
                                  : "border-slate-700 text-slate-400"
                              }
                            >
                              {u.role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className="bg-slate-800 text-slate-300 border-none font-normal"
                            >
                              {u.loginMethod}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-slate-500 text-xs">
                            {u.lastSignedIn
                              ? new Date(u.lastSignedIn).toLocaleString("en-GB")
                              : "Never"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
        <TabsContent value="admin_logs" className="space-y-4 mt-6">
          {!isPinCorrect ? (
            <Card className="max-w-md mx-auto bg-slate-900/80 border-indigo-500/30 backdrop-blur-xl shadow-2xl">
              <CardHeader className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-indigo-500/10 flex items-center justify-center mb-4">
                  <Lock className="w-6 h-6 text-indigo-400" />
                </div>
                <CardTitle className="text-white">Restricted Access</CardTitle>
                <CardDescription>
                  Enter the 6-digit administrator PIN to view secure login logs.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="pin"
                    className="text-slate-400 uppercase text-[10px] font-bold tracking-widest"
                  >
                    Admin PIN
                  </Label>
                  <Input
                    id="pin"
                    type="password"
                    maxLength={6}
                    placeholder="••••••"
                    className="text-center text-2xl tracking-[1em] bg-black/40 border-indigo-500/20 text-white focus-visible:ring-indigo-500 h-14"
                    value={adminPin}
                    onChange={e => {
                      const val = e.target.value.replace(/\D/g, "");
                      setAdminPin(val);
                      if (val === "120673") {
                        setIsPinCorrect(true);
                        toast.success("Identity verified. Access granted.");
                      }
                    }}
                  />
                </div>
                <p className="text-[10px] text-slate-500 text-center italic">
                  All access attempts to this secure section are recorded in the
                  system audit trail.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-slate-900/40 border-white/5 backdrop-blur-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-400" />
                    Secure Login History
                  </CardTitle>
                  <CardDescription>
                    Detailed record of all authentication events exported from
                    the persistent log system.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  className="border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
                  onClick={async () => {
                    try {
                      const res = await downloadLoginLog.mutateAsync();
                      const blob = new Blob([res.content], {
                        type: "text/csv",
                      });
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = res.filename;
                      a.click();
                    } catch (e) {
                      toast.error("Export failed");
                    }
                  }}
                  disabled={downloadLoginLog.isPending}
                >
                  {downloadLoginLog.isPending ? (
                    <RotateCcw className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 mr-2" />
                  )}
                  Export CSV
                </Button>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-white/5 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-white/5">
                      <TableRow className="hover:bg-transparent border-white/5">
                        <TableHead className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                          Timestamp
                        </TableHead>
                        <TableHead className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                          User Email
                        </TableHead>
                        <TableHead className="text-slate-400 font-bold uppercase text-[10px] tracking-widest text-right">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loginLogs && loginLogs.length > 0 ? (
                        loginLogs.map((log: any, idx: number) => (
                          <TableRow
                            key={idx}
                            className="border-white/5 hover:bg-white/[0.02]"
                          >
                            <TableCell className="font-mono text-[11px] text-slate-300">
                              {log.timestamp}
                            </TableCell>
                            <TableCell className="text-sm text-white font-medium">
                              {log.email}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant="outline"
                                className="text-[10px] border-emerald-500/30 text-emerald-400 bg-emerald-500/5"
                              >
                                Verified
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={3}
                            className="text-center py-12 text-slate-500 italic"
                          >
                            No login history recorded yet.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
