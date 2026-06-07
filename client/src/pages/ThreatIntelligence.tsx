import React from "react";
import { trpc } from "../lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Switch } from "../components/ui/switch";
import { Label } from "../components/ui/label";
import {
  Globe,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { format } from "date-fns";
import MitreAttackNavigator from "../components/MitreAttackNavigator";

export default function ThreatIntelligence() {
  const queryClient = trpc.useContext();

  const { data: advisories, isLoading } = trpc.threatIntel.list.useQuery();
  const { data: isAutoFetchEnabled } = trpc.threatIntel.getAutoFetch.useQuery();

  const syncMutation = trpc.threatIntel.sync.useMutation({
    onSuccess: data => {
      queryClient.threatIntel.list.invalidate();
    },
  });

  const toggleAutoFetch = trpc.threatIntel.setAutoFetch.useMutation({
    onSuccess: () => {
      queryClient.threatIntel.getAutoFetch.invalidate();
    },
  });

  const markAsRead = trpc.threatIntel.markAsRead.useMutation({
    onSuccess: () => {
      queryClient.threatIntel.list.invalidate();
    },
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-display tracking-tight text-primary flex items-center gap-2">
            <Globe className="h-8 w-8 text-primary" />
            Threat Intelligence (OSINT)
          </h1>
          <p className="text-muted-foreground mt-2">
            Live OT/ICS vulnerabilities and advisories collected from trusted
            counterparts.
          </p>
        </div>

        <div className="flex items-center gap-4 bg-card/50 p-3 rounded-lg border border-primary/20 backdrop-blur-sm">
          <div className="flex items-center space-x-2">
            <Switch
              id="auto-fetch"
              checked={isAutoFetchEnabled ?? false}
              onCheckedChange={checked =>
                toggleAutoFetch.mutate({ enabled: checked })
              }
              disabled={
                toggleAutoFetch.isPending || isAutoFetchEnabled === undefined
              }
            />
            <Label htmlFor="auto-fetch" className="font-medium cursor-pointer">
              Auto-Collect (12h)
            </Label>
          </div>
          <div className="w-px h-6 bg-border mx-2"></div>
          <Button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            variant="outline"
            size="sm"
            className="border-primary/50"
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`}
            />
            Sync Now
          </Button>
        </div>
      </div>

      {syncMutation.error && (
        <Card className="bg-destructive/5 border-destructive/30">
          <CardContent className="py-3 text-sm text-destructive">
            {syncMutation.error.message}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="md:col-span-1 bg-card/50 backdrop-blur-sm border-primary/20 h-fit">
          <CardHeader>
            <CardTitle className="text-lg">Sources</CardTitle>
            <CardDescription>Trusted counterparts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">CISA ICS-CERT</span>
              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
              >
                Active
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">NVD (ICS CVEs)</span>
              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
              >
                Active
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                MITRE ATT&CK for ICS
              </span>
              <Badge
                variant="outline"
                className="bg-primary/10 text-primary border-primary/20"
              >
                Active
              </Badge>
            </div>
          </CardContent>
        </Card>

        <div className="md:col-span-3 space-y-4">
          {isLoading ? (
            <div className="flex justify-center p-12">
              <RefreshCw className="h-8 w-8 animate-spin text-primary/50" />
            </div>
          ) : advisories?.length === 0 ? (
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Globe className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium text-foreground">
                  No Intelligence Feeds
                </h3>
                <p className="text-muted-foreground max-w-sm mt-2">
                  Click 'Sync Now' or enable Auto-Collect to fetch the latest
                  vulnerabilities from trusted counterparts.
                </p>
                <Button
                  onClick={() => syncMutation.mutate()}
                  disabled={syncMutation.isPending}
                  className="mt-6"
                >
                  Fetch Initial Data
                </Button>
              </CardContent>
            </Card>
          ) : (
            advisories?.map(advisory => (
              <Card
                key={advisory.id}
                className={`transition-all duration-200 ${advisory.isRead ? "bg-card/30 opacity-80" : "bg-card/80 border-l-4 border-l-primary shadow-sm"} backdrop-blur-sm`}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                          {advisory.source}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(
                            new Date(advisory.publishedAt),
                            "MMM dd, yyyy HH:mm"
                          )}
                        </span>
                        {advisory.severity === "Critical" && (
                          <Badge variant="destructive" className="ml-2">
                            Critical
                          </Badge>
                        )}
                        {advisory.severity === "High" && (
                          <Badge
                            variant="default"
                            className="bg-orange-500 hover:bg-orange-600 ml-2"
                          >
                            High
                          </Badge>
                        )}
                      </div>
                      <h3
                        className={`text-lg font-semibold ${advisory.isRead ? "text-foreground/80" : "text-foreground"}`}
                      >
                        {advisory.title}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                        {advisory.description}
                      </p>

                      <div className="flex items-center gap-4 mt-4 pt-2">
                        {advisory.cveId && (
                          <span className="inline-flex items-center text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded">
                            <ShieldAlert className="w-3 h-3 mr-1" />
                            {advisory.cveId}
                          </span>
                        )}
                        {advisory.url && (
                          <a
                            href={advisory.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline inline-flex items-center"
                          >
                            Read Full Advisory{" "}
                            <ExternalLink className="w-3 h-3 ml-1" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="ml-4 flex flex-col items-end">
                      {!advisory.isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsRead.mutate({ id: advisory.id })}
                          className="text-muted-foreground hover:text-emerald-500"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Mark Read
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      <div className="pt-10 mt-10 border-t border-border">
        <MitreAttackNavigator />
      </div>
    </div>
  );
}

// Temporary Badge component inline until imported
function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "secondary" | "destructive" | "outline";
}) {
  const baseStyle =
    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";
  const variants = {
    default:
      "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
    secondary:
      "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
    destructive:
      "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
    outline: "text-foreground",
  };
  return (
    <div
      className={`${baseStyle} ${variants[variant || "default"]} ${className || ""}`}
      {...props}
    />
  );
}
