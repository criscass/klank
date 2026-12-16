"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Languages,
  Loader2,
  PenLine,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { getLanguageByCode } from "@/lib/languages";
import { createEntry, getProfile, recordTranslationUsage } from "@/lib/storage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  fetchDutchTtsBlob,
  playAudioBlob,
  stopCurrentAudio,
} from "@/lib/audio";
import type { UserProfile } from "@/lib/types";

type ComposerMode = "translate" | "direct";

interface TranslateApiResponse {
  dutchText?: string;
  error?: string;
  code?: string;
  resetsAt?: string;
  usage?: {
    month: string;
    used: number;
    limit: number;
    remaining: number;
  };
}

export function ComposerView() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const [mode, setMode] = useState<ComposerMode>("translate");
  const [sourceText, setSourceText] = useState("");
  const [translatedFromText, setTranslatedFromText] = useState<string | null>(
    null
  );
  const [dutchText, setDutchText] = useState("");
  const [previewAudioBlob, setPreviewAudioBlob] = useState<Blob | null>(null);

  const [isTranslating, setIsTranslating] = useState(false);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing">(
    "idle"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const saveFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const sessionPromise = supabase
      ? supabase.auth
          .getSession()
          .then(({ data }) => data.session)
          .catch(() => null)
      : Promise.resolve(null);

    Promise.all([sessionPromise, getProfile()]).then(([session, loaded]) => {
      if (!session || !loaded) {
        router.replace("/");
        return;
      }
      setProfile(loaded);
      setIsHydrated(true);
    });

    return () => {
      if (saveFallbackTimerRef.current) {
        clearTimeout(saveFallbackTimerRef.current);
      }
      stopCurrentAudio();
    };
  }, [router]);

  const hasTranslation = dutchText.trim().length > 0;
  const sourceChangedAfterTranslate =
    translatedFromText !== null &&
    sourceText.trim() !== translatedFromText.trim();
  const canSave =
    mode === "direct"
      ? dutchText.trim().length > 0
      : sourceText.trim().length > 0 && dutchText.trim().length > 0;

  function switchMode(nextMode: ComposerMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError(null);
    setQuotaBlocked(false);
    stopCurrentAudio();
    setAudioState("idle");
  }

  async function handleTranslate(e?: FormEvent) {
    e?.preventDefault();
    if (!profile) return;

    const trimmed = sourceText.trim();
    if (!trimmed || isTranslating) return;

    setError(null);
    setQuotaBlocked(false);
    setIsTranslating(true);
    stopCurrentAudio();
    setAudioState("idle");

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          sourceLang: profile.nativeLang,
        }),
      });

      const data = (await response.json()) as TranslateApiResponse;

      if (
        response.status === 429 &&
        (data.code === "USER_QUOTA_EXCEEDED" ||
          data.code === "GLOBAL_QUOTA_EXCEEDED")
      ) {
        setQuotaBlocked(true);
        setError(
          data.error ||
            "Monthly translation limit reached. You can still write Dutch phrases directly."
        );
        return;
      }

      if (!response.ok || !data.dutchText) {
        throw new Error(data.error || "Translation failed. Please try again.");
      }

      setDutchText(data.dutchText);
      setTranslatedFromText(trimmed);
      setPreviewAudioBlob(null);
      void recordTranslationUsage(trimmed).catch(() => {
        // Don't block translation UX if usage tracking fails
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setIsTranslating(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (mode === "translate") {
        handleTranslate();
      } else if (canSave) {
        handleSave();
      }
    }
  }

  async function handlePreviewAudio() {
    const trimmedDutch = dutchText.trim();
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
    if (!profile || !canSave || isSaving) return;

    setError(null);
    setIsSaving(true);
    stopCurrentAudio();

    try {
      await createEntry({
        sourceText: sourceText.trim(),
        sourceLang: profile.nativeLang,
        dutchText: dutchText.trim(),
        preloadedAudio: previewAudioBlob,
      });
      router.push("/");

      // If client-side navigation stalls (e.g. offline or stale router state),
      // fall back to a full navigation so the button never stays stuck on "Saving...".
      saveFallbackTimerRef.current = setTimeout(() => {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      }, 2500);
    } catch (err) {
      setIsSaving(false);
      setError(err instanceof Error ? err.message : "Could not save phrase.");
    }
  }

  if (!isHydrated || !profile) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-border border-t-accent animate-spin" />
      </div>
    );
  }

  const nativeLang = getLanguageByCode(profile.nativeLang);

  return (
    <div className="min-h-dvh flex flex-col max-w-xl mx-auto">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/70 bg-background/85 backdrop-blur-md px-4 py-3.5">
        <Link
          href="/"
          aria-label="Back to notebook"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle text-foreground transition active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-base font-semibold">New phrase</h1>
        <div className="w-10" aria-hidden="true" />
      </header>

      <main className="flex-1 flex flex-col justify-between px-5 py-6 gap-6">
        <div className="space-y-5">
          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Phrase entry mode"
            className="grid grid-cols-2 rounded-2xl border border-border bg-surface-subtle p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "translate"}
              onClick={() => switchMode("translate")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                mode === "translate"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <Languages className="h-4 w-4" />
              <span>Translate</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "direct"}
              onClick={() => switchMode("direct")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                mode === "direct"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <PenLine className="h-4 w-4" />
              <span>Write in Dutch</span>
            </button>
          </div>

          {mode === "translate" ? (
            <>
              {/* Source Input Card */}
              <form onSubmit={handleTranslate} className="space-y-3">
                <div className="rounded-2xl border border-border bg-surface p-4 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      {nativeLang.name}
                    </span>
                    {sourceText.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSourceText("");
                          setDutchText("");
                          setTranslatedFromText(null);
                          setPreviewAudioBlob(null);
                          setError(null);
                          setQuotaBlocked(false);
                        }}
                        className="text-xs text-muted hover:text-foreground"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    autoFocus
                    rows={3}
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={`Write a word or sentence in ${nativeLang.name}...`}
                    className="w-full resize-none bg-transparent text-lg leading-relaxed text-foreground placeholder:text-muted/55 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!sourceText.trim() || isTranslating}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-40 ${
                    hasTranslation && !sourceChangedAfterTranslate
                      ? "border border-border bg-surface text-foreground"
                      : "bg-accent text-accent-foreground shadow-sm"
                  }`}
                >
                  {isTranslating ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" />
                      <span>Translating...</span>
                    </>
                  ) : sourceChangedAfterTranslate ? (
                    <>
                      <RotateCcw className="h-4.5 w-4.5" />
                      <span>Update Dutch translation</span>
                    </>
                  ) : (
                    <>
                      <Languages className="h-4.5 w-4.5" />
                      <span>Translate to Dutch</span>
                    </>
                  )}
                </button>
              </form>

              {/* Error / Quota Banner */}
              {error && (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400 space-y-2.5">
                  <p>{error}</p>
                  {quotaBlocked && (
                    <button
                      type="button"
                      onClick={() => switchMode("direct")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground transition active:scale-95"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      <span>Switch to Write in Dutch</span>
                    </button>
                  )}
                </div>
              )}

              {/* Dutch Translation Preview */}
              {hasTranslation && (
                <section className="rounded-2xl border border-accent/30 bg-surface p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                      Dutch (Nederlands)
                    </span>

                    <button
                      type="button"
                      onClick={handlePreviewAudio}
                      disabled={audioState === "loading"}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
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
                    aria-label="Dutch translation"
                    className="w-full resize-none bg-transparent text-xl font-semibold leading-snug text-foreground outline-none"
                  />

                  <p className="text-xs text-muted">
                    Happy with this translation? You can tweak it above or save
                    it straight to your notebook.
                  </p>
                </section>
              )}
            </>
          ) : (
            <>
              {/* Direct Dutch Entry Card */}
              <section className="rounded-2xl border border-accent/30 bg-surface p-4 space-y-3 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Dutch (Nederlands)
                  </span>

                  <div className="flex items-center gap-2">
                    {dutchText.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setDutchText("");
                          setPreviewAudioBlob(null);
                          setError(null);
                        }}
                        className="text-xs text-muted hover:text-foreground"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handlePreviewAudio}
                      disabled={!dutchText.trim() || audioState === "loading"}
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
                </div>

                <textarea
                  autoFocus
                  rows={3}
                  value={dutchText}
                  onChange={(e) => {
                    setDutchText(e.target.value);
                    setPreviewAudioBlob(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Write a Dutch word or sentence..."
                  aria-label="Dutch phrase"
                  className="w-full resize-none bg-transparent text-xl font-semibold leading-snug text-foreground placeholder:text-muted/55 placeholder:font-normal outline-none"
                />

                <p className="text-xs text-muted">
                  Saves directly without using your monthly translation quota.
                </p>
              </section>

              {/* Optional Native Language Meaning */}
              <section className="rounded-2xl border border-border bg-surface p-4 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {nativeLang.name} meaning (optional)
                  </span>
                  {sourceText.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSourceText("")}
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
                  onKeyDown={handleKeyDown}
                  placeholder={`Add a ${nativeLang.name} translation or note if you want...`}
                  className="w-full resize-none bg-transparent text-base leading-relaxed text-foreground placeholder:text-muted/55 outline-none"
                />
              </section>

              {/* Error Banner */}
              {error && (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Submit Action */}
        {(mode === "direct" || hasTranslation) && (
          <div className="pt-2 pb-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !canSave}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-base font-semibold text-accent-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-40"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-5 w-5 stroke-[2.5]" />
                  <span>Save to notebook</span>
                </>
              )}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
