"use client";

import { useState } from "react";
import { Check, Loader2, Trash2, Volume2 } from "lucide-react";
import type { PhraseEntry } from "@/lib/types";

interface PhraseCardProps {
  entry: PhraseEntry;
  isAudioCached: boolean;
  audioState: "idle" | "loading" | "playing";
  onPlay: (entry: PhraseEntry) => void;
  onDelete: (id: string) => void;
}

export function PhraseCard({
  entry,
  isAudioCached,
  audioState,
  onPlay,
  onDelete,
}: PhraseCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isLoading = audioState === "loading";
  const isPlaying = audioState === "playing";

  return (
    <article className="group relative rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-[17px] font-semibold leading-snug text-foreground break-words">
            {entry.dutchText}
          </p>
          <p className="text-sm leading-relaxed text-muted break-words">
            {entry.sourceText}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onPlay(entry)}
          disabled={isLoading}
          aria-label={`Listen to ${entry.dutchText}`}
          className={`relative shrink-0 flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
            isPlaying
              ? "bg-accent text-accent-foreground shadow-sm"
              : "bg-surface-subtle text-foreground hover:bg-accent/15 hover:text-accent"
          }`}
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Volume2
              className={`h-5 w-5 ${isPlaying ? "animate-pulse" : ""}`}
            />
          )}
          {isAudioCached && !isLoading && !isPlaying && (
            <span
              title="Audio saved offline"
              className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-surface border border-border text-accent"
            >
              <Check className="h-2.5 w-2.5 stroke-[3]" />
            </span>
          )}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-border/60">
        <span className="text-[11px] font-medium text-muted/80">
          {new Date(entry.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
          {isAudioCached ? " · Offline audio" : ""}
        </span>

        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onDelete(entry.id)}
              className="rounded-lg bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-600 dark:text-red-400 active:scale-95"
            >
              Delete
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete phrase"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted/70 transition hover:text-red-500 active:scale-95"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </article>
  );
}
