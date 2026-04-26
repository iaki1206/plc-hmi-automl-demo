import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <div className="w-full flex items-center justify-center py-16">
      <Card className="w-full max-w-2xl border border-border bg-card/50 backdrop-blur-sm">
        <CardContent className="pt-10 pb-10 text-center">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-destructive/15 animate-pulse" />
              <AlertCircle className="relative h-16 w-16 text-destructive" />
            </div>
          </div>

          <div className="text-sm font-mono text-muted-foreground mb-2 tracking-widest">
            NEOFLAME ROUTER
          </div>
          <h1 className="text-4xl font-bold text-foreground mb-2">404</h1>
          <h2 className="text-lg font-semibold text-muted-foreground mb-4">
            Module not registered in the NeoFlame pipeline
          </h2>

          <p className="text-muted-foreground mb-8 leading-relaxed">
            The requested route is not available in this deployment profile.
          </p>

          <div id="not-found-button-group" className="flex justify-center">
            <Button onClick={handleGoHome} className="gap-2">
              <Home className="w-4 h-4" />
              Back to Command Center
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
