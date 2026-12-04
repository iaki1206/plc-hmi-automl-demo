import React, { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ClipboardPen, Clock, Trash2, Plus, RefreshCw } from "lucide-react";

export interface WhiteboardNote {
  id: string;
  text: string;
  createdAt: number;
  expiresAt: number;
  isExtended: boolean;
}

const STORAGE_KEY = "neoflame_whiteboard_notes";

export function useWhiteboardNotes() {
  const [notes, setNotes] = useState<WhiteboardNote[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setNotes(JSON.parse(stored));
      }
    } catch (err) {
      console.error("Failed to parse whiteboard notes", err);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }, [notes]);

  const addNote = (text: string) => {
    const newNote: WhiteboardNote = {
      id: crypto.randomUUID(),
      text,
      createdAt: Date.now(),
      expiresAt: Date.now() + 48 * 60 * 60 * 1000, // 48 hours
      isExtended: false,
    };
    setNotes(prev => [newNote, ...prev]);
  };

  const removeNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  const extendNote = (id: string) => {
    setNotes(prev =>
      prev.map(n => {
        if (n.id === id && !n.isExtended) {
          return {
            ...n,
            expiresAt: n.expiresAt + 24 * 60 * 60 * 1000, // +24 hours
            isExtended: true,
          };
        }
        return n;
      })
    );
  };

  // Auto-remove expired notes on mount/update
  useEffect(() => {
    const now = Date.now();
    const hasExpired = notes.some(n => n.expiresAt < now);
    if (hasExpired) {
      setNotes(prev => prev.filter(n => n.expiresAt >= now));
    }
  }, [notes]);

  return { notes, addNote, removeNote, extendNote };
}

function formatTimeRemaining(ms: number) {
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${mins}m`;
}

export function Whiteboard() {
  const { notes, addNote, removeNote, extendNote } = useWhiteboardNotes();
  const [newText, setNewText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => setNow(Date.now()), 60000); // update every minute
    return () => clearInterval(interval);
  }, [isOpen]);

  const handleAdd = () => {
    if (newText.trim()) {
      addNote(newText.trim());
      setNewText("");
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="bg-slate-900 border-indigo-500/50 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300 transition-colors"
        >
          <ClipboardPen className="w-4 h-4 mr-2" />
          WHITEBOARD
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px] bg-slate-950 border-l border-border flex flex-col h-full overflow-hidden">
        <SheetHeader className="mb-4">
          <SheetTitle className="flex items-center gap-2">
            <ClipboardPen className="w-5 h-5 text-indigo-400" />
            Active Whiteboard & Handover
          </SheetTitle>
          <SheetDescription>
            Saved messages and custom notes. Items expire automatically after
            48h.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {notes.length === 0 ? (
            <div className="text-center text-slate-500 text-sm mt-10">
              No active notes on the whiteboard.
            </div>
          ) : (
            notes.map(note => {
              const timeRemaining = note.expiresAt - now;
              const isNearExpiry =
                timeRemaining > 0 && timeRemaining < 24 * 60 * 60 * 1000; // less than 24h left
              return (
                <div
                  key={note.id}
                  className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 space-y-2"
                >
                  <div className="text-sm text-slate-300 whitespace-pre-wrap">
                    {note.text}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 font-mono">
                        Added: {new Date(note.createdAt).toLocaleString("en-GB")}
                      </span>
                      <span
                        className={`text-[10px] font-mono flex items-center gap-1 ${isNearExpiry ? "text-amber-400" : "text-emerald-400"}`}
                      >
                        <Clock className="w-3 h-3" />
                        Deletes in: {formatTimeRemaining(timeRemaining)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isNearExpiry && !note.isExtended && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[10px] bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20"
                          onClick={() => extendNote(note.id)}
                          title="Extend for 24 hours"
                        >
                          <RefreshCw className="w-3 h-3 mr-1" /> +24h
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                        onClick={() => removeNote(note.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-4 border-t border-border mt-auto space-y-3">
          <Textarea
            placeholder="Add a new note for handover..."
            value={newText}
            onChange={e => setNewText(e.target.value)}
            className="min-h-[80px] bg-slate-900 border-slate-800 resize-none text-sm"
          />
          <Button
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white"
            onClick={handleAdd}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add to Whiteboard
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
