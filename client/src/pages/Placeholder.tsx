import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-md bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader className="text-center">
          <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 mb-4">
            <Construction className="h-8 w-8 text-primary animate-pulse" />
          </div>
          <CardTitle className="font-display text-2xl">{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-center text-muted-foreground">
          <p>This module is currently under development.</p>
          <p className="text-sm mt-2 font-mono">STATUS: INITIALIZING...</p>
        </CardContent>
      </Card>
    </div>
  );
}
