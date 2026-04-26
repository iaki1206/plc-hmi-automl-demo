import type { ReactNode } from "react";
import { ResearchNotes } from "@/components/ResearchNotes";
import { BookOpen, Share2, Download, Filter, Plus, FileText, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

function PageHeader(props: {
  title: string;
  description?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  const { title, description, icon, children } = props;
  return (
    <div className="rounded-2xl border border-primary/10 bg-card/30 backdrop-blur-sm p-6 shadow-[0_6px_24px_rgba(0,0,0,0.12)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          {icon ? (
            <div className="mt-1 rounded-xl bg-primary/10 p-3 ring-1 ring-primary/10">
              {icon}
            </div>
          ) : null}
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {description ? (
              <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>
            ) : null}
          </div>
        </div>
        {children ? (
          <div className="flex items-center justify-start lg:justify-end">{children}</div>
        ) : null}
      </div>
    </div>
  );
}

export default function Research() {
  const handleExport = () => {
    toast.info("Generating research paper export...", {
      description: "This will compile all pinned notes into a structured PDF/Markdown report."
    });
  };

  const handleShare = () => {
    toast.success("Findings shared with the security team");
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <PageHeader 
        title="Research & Methodology" 
        description="Consolidate ICS security findings, maintain investigation notes, and document threat actor TTPs."
        icon={<BookOpen className="h-8 w-8 text-primary" />}
      >
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2 h-9 border-primary/20 bg-card/50">
                <Download className="h-4 w-4" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 bg-card border-primary/20">
              <DropdownMenuLabel>Export Format</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleExport} className="gap-2">
                <FileText className="h-4 w-4" /> PDF Report
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport} className="gap-2">
                <FileText className="h-4 w-4" /> Markdown Bundle
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport} className="gap-2">
                <FileText className="h-4 w-4" /> CSV Metadata
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="outline" size="sm" className="gap-2 h-9 border-primary/20 bg-card/50" onClick={handleShare}>
            <Share2 className="h-4 w-4" />
            Share
          </Button>
          
          <Button size="sm" className="gap-2 h-9 shadow-lg shadow-primary/20">
            <Plus className="h-4 w-4" />
            New Entry
          </Button>
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 gap-6">
        <ResearchNotes />
      </div>

      <div className="flex items-center justify-between pt-8 border-t border-primary/10 opacity-50">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Settings2 className="h-3 w-3" />
          <span>ClipPaper Engine v1.2.0</span>
        </div>
        <div className="text-xs text-muted-foreground font-mono">
          Last synchronized: {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}
