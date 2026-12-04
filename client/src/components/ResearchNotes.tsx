import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BookOpen,
  Pin,
  Trash2,
  Tag as TagIcon,
  ExternalLink,
  MessageSquare,
  ShieldAlert,
  Search,
  Plus,
  Filter,
  X,
  FileJson,
  Calendar,
  User,
  MoreVertical,
  ChevronRight,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export function ResearchNotes() {
  const utils = trpc.useContext();
  const { data: notes, isLoading } = trpc.research.list.useQuery();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [selectedNote, setSelectedNote] = useState<any>(null);

  const togglePinMutation = trpc.research.togglePin.useMutation({
    onSuccess: () => {
      utils.research.list.invalidate();
    },
  });

  const deleteMutation = trpc.research.delete.useMutation({
    onSuccess: () => {
      utils.research.list.invalidate();
      toast.success("Research note deleted");
    },
  });

  const filteredNotes = useMemo(() => {
    if (!notes) return [];
    return notes.filter((note: any) => {
      const matchesSearch =
        note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        note.content.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesTab = activeTab === "all" || note.sourceType === activeTab;
      return matchesSearch && matchesTab;
    });
  }, [notes, searchQuery, activeTab]);

  const getSourceIcon = (type: string) => {
    switch (type) {
      case "alert":
        return <ShieldAlert className="h-4 w-4 text-destructive" />;
      case "log":
        return <Search className="h-4 w-4 text-blue-500" />;
      case "analysis":
        return <BookOpen className="h-4 w-4 text-primary" />;
      case "attack":
        return <Zap className="h-4 w-4 text-orange-500" />;
      case "manual":
        return <MessageSquare className="h-4 w-4 text-muted-foreground" />;
      default:
        return <FileJson className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getSourceBadge = (type: string) => {
    switch (type) {
      case "alert":
        return (
          <Badge variant="destructive" className="text-[10px]">
            Alert
          </Badge>
        );
      case "log":
        return (
          <Badge
            variant="secondary"
            className="text-[10px] bg-blue-500/10 text-blue-500 border-blue-500/20"
          >
            Log
          </Badge>
        );
      case "analysis":
        return (
          <Badge
            variant="secondary"
            className="text-[10px] bg-primary/10 text-primary border-primary/20"
          >
            Analysis
          </Badge>
        );
      case "attack":
        return (
          <Badge
            variant="secondary"
            className="text-[10px] bg-orange-500/10 text-orange-500 border-orange-500/20"
          >
            Attack
          </Badge>
        );
      case "manual":
        return (
          <Badge variant="outline" className="text-[10px]">
            Manual
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px]">
            {type}
          </Badge>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-4">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-[200px] w-full" />
          <Skeleton className="h-[200px] w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search research notes..."
            className="pl-9 bg-card/50 border-primary/20"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full md:w-auto"
        >
          <TabsList className="bg-muted/50 border border-primary/10">
            <TabsTrigger value="all" className="text-xs">
              All
            </TabsTrigger>
            <TabsTrigger value="log" className="text-xs">
              Logs
            </TabsTrigger>
            <TabsTrigger value="alert" className="text-xs">
              Alerts
            </TabsTrigger>
            <TabsTrigger value="analysis" className="text-xs">
              Analysis
            </TabsTrigger>
            <TabsTrigger value="attack" className="text-xs">
              Attacks
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredNotes.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20 border-2 border-dashed rounded-2xl bg-muted/5 border-primary/10">
            <BookOpen className="h-12 w-12 text-primary/20 mb-4" />
            <h3 className="text-lg font-semibold text-foreground">
              No matches found
            </h3>
            <p className="text-sm text-muted-foreground max-w-xs text-center mt-1">
              Try adjusting your search or filters to find what you're looking
              for.
            </p>
          </div>
        ) : (
          filteredNotes.map((note: any) => (
            <Card
              key={note.id}
              className={`group relative flex flex-col h-full bg-card/40 backdrop-blur-sm border-primary/10 hover:border-primary/40 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.1)] hover:shadow-primary/5 ${note.isPinned ? "ring-1 ring-primary/20 bg-primary/5" : ""}`}
            >
              <CardHeader className="p-5 pb-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-2 mb-1">
                    {getSourceBadge(note.sourceType)}
                    {note.isPinned && (
                      <Badge
                        variant="outline"
                        className="text-[9px] py-0 px-1 border-primary/30 text-primary flex items-center gap-1"
                      >
                        <Pin className="h-2.5 w-2.5 fill-primary" /> Pinned
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 rounded-md hover:bg-primary/10 hover:text-primary"
                      onClick={() =>
                        togglePinMutation.mutate({
                          id: note.id,
                          isPinned: !note.isPinned,
                        })
                      }
                    >
                      <Pin
                        className={`h-3.5 w-3.5 ${note.isPinned ? "fill-primary text-primary" : "text-muted-foreground"}`}
                      />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 rounded-md hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (confirm("Delete this research note?")) {
                          deleteMutation.mutate({ id: note.id });
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <CardTitle className="text-base font-bold leading-tight group-hover:text-primary transition-colors line-clamp-2 mt-1">
                  {note.title}
                </CardTitle>
                <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(note.createdAt), "MMM d, yyyy")}
                  </span>
                  {note.sourceId && (
                    <span className="flex items-center gap-1 font-mono">
                      <TagIcon className="h-3 w-3" />
                      ID: {note.sourceId.substring(0, 8)}
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-5 pt-0 flex-1">
                <p className="text-sm text-muted-foreground/80 line-clamp-3 mb-4 leading-relaxed">
                  {note.content}
                </p>
                {note.tags && (
                  <div className="flex flex-wrap gap-1.5 mt-auto">
                    {note.tags.split(",").map((tag: string, idx: number) => (
                      <Badge
                        key={idx}
                        variant="secondary"
                        className="text-[9px] px-1.5 py-0 bg-muted/50 text-muted-foreground border-none font-normal lowercase"
                      >
                        #{tag.trim()}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter className="p-4 pt-0">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full text-xs gap-2 h-9 border-primary/20 hover:bg-primary/5 hover:border-primary/40 group/btn"
                      onClick={() => setSelectedNote(note)}
                    >
                      Analyse Findings
                      <ChevronRight className="h-3 w-3 group-hover/btn:translate-x-0.5 transition-transform" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl bg-card border-primary/20 max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                      <div className="flex items-center gap-2 mb-2">
                        {getSourceBadge(note.sourceType)}
                        <span className="text-xs text-muted-foreground">
                          Created{" "}
                          {format(new Date(note.createdAt), "PPPP 'at' p")}
                        </span>
                      </div>
                      <DialogTitle className="text-2xl font-bold font-display text-primary">
                        {note.title}
                      </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-6 mt-4">
                      <div className="p-4 rounded-xl bg-muted/30 border border-border/50">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                          <BookOpen className="h-3 w-3" /> Observations
                        </h4>
                        <div className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                          {note.content}
                        </div>
                      </div>

                      {note.metadata &&
                        Object.keys(note.metadata).length > 0 && (
                          <div className="space-y-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                              <FileJson className="h-3 w-3" /> Technical
                              Evidence
                            </h4>
                            <div className="rounded-xl overflow-hidden border border-primary/20 bg-[#0d1117]">
                              <div className="bg-muted/50 px-4 py-2 border-b border-primary/10 flex justify-between items-center">
                                <span className="text-[10px] font-mono text-muted-foreground uppercase">
                                  Extracted Metadata
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 hover:bg-primary/10"
                                  onClick={() => {
                                    navigator.clipboard.writeText(
                                      JSON.stringify(note.metadata, null, 2)
                                    );
                                    toast.success(
                                      "Metadata copied to clipboard"
                                    );
                                  }}
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </Button>
                              </div>
                              <ScrollArea className="h-[200px]">
                                <pre className="p-4 text-[11px] font-mono text-blue-300 leading-tight overflow-x-auto">
                                  {JSON.stringify(note.metadata, null, 2)}
                                </pre>
                              </ScrollArea>
                            </div>
                          </div>
                        )}

                      <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
                        {note.tags &&
                          note.tags
                            .split(",")
                            .map((tag: string, idx: number) => (
                              <Badge
                                key={idx}
                                variant="outline"
                                className="text-[10px] border-primary/20 text-primary"
                              >
                                #{tag.trim()}
                              </Badge>
                            ))}
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
