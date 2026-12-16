"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  Check,
  Languages,
  Loader2,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { getLanguageByCode } from "@/lib/languages";
import {
  getCachedAudio,
  recordTranslationUsage,
  updateEntry,
} from "@/lib/storage";
import {
  fetchDutchTtsBlob,
  playAudioBlob,
  stopCurrentAudio,
} from "@/lib/audio";
import type { PhraseEntry } from "@/lib/types";

interface EditPhraseModalProps {
  entry: PhraseEntry;
  defaultNativeLang: string;
  onClose: () => void;
  onUpdated: (entry: PhraseEntry) => void;
}

interface TranslateApiResponse {
  dutchText?: string;
  error?: string;
  code?: string;
}

export function EditPhraseModal({
  entry,
  defaultNativeLang,
  onClose,
  onUpdated,
}: EditPhraseModalProps) {
  const sourceLangCode = entry.sourceLang || defaultNativeLang;
  const sourceLang = getLanguageByCode(sourceLangCode);

  const [sourceText, setSourceText] = useState(entry.sourceText);
  const [translatedFromText, setTranslatedFromText] = useState(
    entry.sourceText
  );
  const [dutchText, setDutchText] = useState(entry.dutchText);
  const [previewAudioBlob, setPreviewAudioBlob] = useState<Blob | null>(null);

  const [isTranslating, setIsTranslating] = useState(false);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing">(
    "idle"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape" && !isSaving && !isTranslating) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSaving, isTranslating, onClose]);

  useEffect(() => {
    return () => {
      stopCurrentAudio();
    };
  }, []);

  const trimmedSource = sourceText.trim();
  const trimmedDutch = dutchText.trim();
  const sourceChangedSinceTranslate =
    trimmedSource.length > 0 && trimmedSource !== translatedFromText.trim();
  const hasChanges =
    trimmedDutch !== entry.dutchText.trim() ||
    trimmedSource !== entry.sourceText.trim();
  const canSave = trimmedDutch.length > 0 && hasChanges && !isTranslating;

  async function handleRetranslate(e?: FormEvent) {
    e?.preventDefault();
    if (!trimmedSource || isTranslating) return;

    setError(null);
    setIsTranslating(true);
    stopCurrentAudio();
    setAudioState("idle");

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmedSource,
          sourceLang: sourceLangCode,
        }),
      });

      const data = (await response.json()) as TranslateApiResponse;

      if (
        response.status === 429 &&
        (data.code === "USER_QUOTA_EXCEEDED" ||
          data.code === "GLOBAL_QUOTA_EXCEEDED")
      ) {
        setError(
          data.error ||
            "Monthly translation limit reached. You can still edit the Dutch text directly."
        );
        return;
      }

      if (!response.ok || !data.dutchText) {
        throw new Error(data.error || "Translation failed. Please try again.");
      }

      setDutchText(data.dutchText);
      setTranslatedFromText(trimmedSource);
      setPreviewAudioBlob(null);
      void recordTranslationUsage(trimmedSource).catch(() => {
        // Don't block editing UX if usage tracking fails
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setIsTranslating(false);
    }
  }

  async function handlePreviewAudio() {
    if (!trimmedDutch) return;

    if (audioState === "playing") {
      stopCurrentAudio();
      setAudioState("idle");
      return;
    }

    setError(null);
    setAudioState("loading");

    try {
      let blob = previewAudioBlob;
      if (!blob && trimmedDutch === entry.dutchText.trim()) {
        blob = await getCachedAudio(entry.id);
      }
      if (!blob) {
        blob = await fetchDutchTtsBlob(trimmedDutch);
        setPreviewAudioBlob(blob);
      }

      setAudioState("playing");
      await playAudioBlob(blob);
      setAudioState("idle");
    } catch (err) {
      setAudioState("idle");
      setError(
        err instanceof Error ? err.message : "Could not play pronunciation."
      );
    }
  }

  async function handleSave() {
    if (!canSave || isSaving) return;

    setError(null);
    setIsSaving(true);
    stopCurrentAudio();
    setAudioState("idle");

    try {
      const updated = await updateEntry({
        id: entry.id,
        sourceText: trimmedSource,
        sourceLang: sourceLangCode,
        dutchText: trimmedDutch,
        preloadedAudio: previewAudioBlob,
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setIsSaving(false);
      setError(
        err instanceof Error ? err.message : "Could not update phrase."
      );
    }
  }

  function handleSourceKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (sourceChangedSinceTranslate) {
        void handleRetranslate();
      } else if (canSave) {
        void handleSave();
      }
    }
  }

  function handleDutchKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (canSave) {
        void handleSave();
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => {
        if (!isSaving && !isTranslating) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-phrase-title"
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="edit-phrase-title" className="text-lg font-semibold">
            Edit phrase
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isTranslating}
            aria-label="Close editor"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-subtle text-muted hover:text-foreground disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Source Language Card */}
          <form onSubmit={handleRetranslate} className="space-y-2.5">
            <div className="rounded-2xl border border-border bg-background p-3.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {sourceLang.name}
                </span>
                {sourceText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSourceText("");
                      setError(null);
                    }}
                    className="text-xs text-muted hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                onKeyDown={handleSourceKeyDown}
                placeholder={`Write a word or sentence in ${sourceLang.name}...`}
                aria-label={`${sourceLang.name} phrase`}
                className="w-full resize-none bg-transparent text-base leading-relaxed text-foreground placeholder:text-muted/55 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!trimmedSource || isTranslating || isSaving}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-40 ${
                sourceChangedSinceTranslate
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "border border-border bg-background text-foreground hover:border-accent/40"
              }`}
            >
              {isTranslating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Translating...</span>
                </>
              ) : sourceChangedSinceTranslate ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  <span>Retranslate to Dutch</span>
                </>
              ) : (
                <>
                  <Languages className="h-4 w-4" />
                  <span>Retranslate to Dutch</span>
                </>
              )}
            </button>
          </form>

          {/* Error Banner */}
          {error && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Dutch Card */}
          <section className="rounded-2xl border border-accent/30 bg-background p-3.5 space-y-2.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                Dutch (Nederlands)
              </span>

              <button
                type="button"
                onClick={handlePreviewAudio}
                disabled={!trimmedDutch || audioState === "loading"}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition active:scale-95 disabled:opacity-40 ${
                  audioState === "playing"
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-subtle text-foreground hover:bg-accent/15 hover:text-accent"
                }`}
              >
                {audioState === "loading" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Volume2
                    className={`h-3.5 w-3.5 ${
                      audioState === "playing" ? "animate-pulse" : ""
                    }`}
                  />
                )}
                <span>
                  {audioState === "playing" ? "Playing..." : "Listen"}
                </span>
              </button>
            </div>

            <textarea
              rows={3}
              value={dutchText}
              onChange={(e) => {
                setDutchText(e.target.value);
                setPreviewAudioBlob(null);
              }}
              onKeyDown={handleDutchKeyDown}
              placeholder="Write a Dutch word or sentence..."
              aria-label="Dutch phrase"
              className="w-full resize-none bg-transparent text-lg font-semibold leading-snug text-foreground placeholder:text-muted/55 placeholder:font-normal outline-none"
            />

            <p className="text-xs text-muted">
              Edit Dutch directly without using translation quota.
            </p>
          </section>

          {/* Actions */}
          <div className="pt-1 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isTranslating}
              className="flex-1 rounded-xl border border-border bg-background py-3 text-sm font-medium text-foreground active:scale-[0.98] disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave || isSaving}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent py-3 text-sm font-semibold text-accent-foreground active:scale-[0.98] disabled:opacity-40"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  <span>Save changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
