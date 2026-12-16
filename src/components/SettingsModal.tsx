"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ChevronRight,
  CircleHelp,
  HardDrive,
  Languages,
  LogOut,
  ShieldCheck,
  X,
} from "lucide-react";
import { OnboardingConcepts } from "./OnboardingConcepts";
import {
  APP_CONFIG,
  DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT,
} from "@/lib/config";
import { NATIVE_LANGUAGES } from "@/lib/languages";
import {
  getAudioStorageStats,
  getCurrentMonthTranslationUsage,
  saveProfile,
} from "@/lib/storage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AudioStorageStats,
  MonthlyTranslationUsage,
  ServerUsageResponse,
  UserProfile,
} from "@/lib/types";

interface SettingsModalProps {
  profile: UserProfile;
  userId?: string | null;
  userEmail?: string | null;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
  onSignOut: () => void;
}

function formatMegabytes(bytes: number): string {
  if (bytes <= 0) return "0.00 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 0.01) return "< 0.01 MB";
  return `${mb.toFixed(2)} MB`;
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex)) return monthKey;
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatPercent(used: number, limit: number): string {
  if (used <= 0 || limit <= 0) return "0%";
  const pct = (used / limit) * 100;
  if (pct < 0.1) return "< 0.1%";
  return `${pct.toFixed(1)}%`;
}

export function SettingsModal({
  profile,
  userId,
  userEmail,
  onClose,
  onUpdated,
  onSignOut,
}: SettingsModalProps) {
  const [name, setName] = useState(profile.name);
  const [nativeLang, setNativeLang] = useState(profile.nativeLang);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [audioStats, setAudioStats] = useState<AudioStorageStats | null>(null);
  const [localUsage, setLocalUsage] = useState<MonthlyTranslationUsage | null>(
    null
  );
  const [serverUsage, setServerUsage] = useState<ServerUsageResponse | null>(
    null
  );
  const [usageLoaded, setUsageLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadStats() {
      const [stats, local, server] = await Promise.all([
        getAudioStorageStats(),
        getCurrentMonthTranslationUsage(),
        fetch("/api/usage", { cache: "no-store" })
          .then(async (res) => {
            if (!res.ok) return null;
            return (await res.json()) as ServerUsageResponse;
          })
          .catch(() => null),
      ]);

      if (cancelled) return;
      setAudioStats(stats);
      setLocalUsage(local);
      setServerUsage(server);
      setUsageLoaded(true);
    }

    void loadStats();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isSaving) return;

    setIsSaving(true);
    try {
      const updated = await saveProfile({ name: trimmed, nativeLang });

      if (userId) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("profiles")
            .update({
              display_name: trimmed,
              native_lang: nativeLang,
              updated_at: new Date().toISOString(),
            })
            .eq("id", userId);
        }
      }

      onUpdated(updated);
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      onClose();
      onSignOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  const translatedChars =
    serverUsage?.translateChars ?? localUsage?.translatedChars ?? 0;
  const translateLimit =
    serverUsage?.translateLimit ?? DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT;
  const usageMonth = serverUsage?.month ?? localUsage?.month ?? null;
  const usageRatio =
    translateLimit > 0 ? Math.min(translatedChars / translateLimit, 1) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {showGuide ? (
          <OnboardingConcepts
            onClose={() => setShowGuide(false)}
            onFinish={() => setShowGuide(false)}
            finishLabel="Got it"
          />
        ) : (
          <>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Preferences</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-subtle text-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="settings-name" className="block text-sm font-medium">
              Your name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settings-lang" className="block text-sm font-medium">
              Your language
            </label>
            <select
              id="settings-lang"
              value={nativeLang}
              onChange={(e) => setNativeLang(e.target.value)}
              className="w-full appearance-none rounded-xl border border-border bg-background px-3.5 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            >
              {NATIVE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                  {lang.nativeName !== lang.name ? ` (${lang.nativeName})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-border bg-background py-3 text-sm font-medium text-foreground active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || isSaving}
              className="flex-1 rounded-xl bg-accent py-3 text-sm font-medium text-accent-foreground active:scale-[0.98] disabled:opacity-40"
            >
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>

        <section className="mt-6 pt-5 border-t border-border space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Storage &amp; usage
          </h3>

          {/* Offline Audio Storage */}
          <div className="rounded-2xl border border-border bg-background p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent">
                <HardDrive className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Offline audio
                </p>
                <p className="text-xs text-muted">
                  {audioStats === null
                    ? "Calculating..."
                    : audioStats.clipCount === 0
                      ? "No clips cached yet"
                      : `${audioStats.clipCount} ${
                          audioStats.clipCount === 1 ? "clip" : "clips"
                        } cached on device`}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {audioStats === null
                ? "—"
                : formatMegabytes(audioStats.totalBytes)}
            </span>
          </div>

          {/* Personal Monthly Translation Usage */}
          <div className="rounded-2xl border border-border bg-background p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent">
                  <Languages className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Your translation quota
                  </p>
                  <p className="text-xs text-muted">
                    {usageMonth ? formatMonthLabel(usageMonth) : "This month"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium tabular-nums text-muted">
                {!usageLoaded
                  ? "—"
                  : formatPercent(translatedChars, translateLimit)}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className={`h-full rounded-full transition-all ${
                  usageRatio >= 0.9 ? "bg-red-500" : "bg-accent"
                }`}
                style={{ width: `${usageRatio * 100}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted">
              <span className="font-medium tabular-nums text-foreground">
                {!usageLoaded
                  ? "—"
                  : `${translatedChars.toLocaleString()} / ${translateLimit.toLocaleString()} chars`}
              </span>
              <span>
                {serverUsage ? "Resets on the 1st" : "Local estimate"}
              </span>
            </div>
          </div>

          {/* Admin Global Usage Summary */}
          {serverUsage?.isAdmin && serverUsage.global && (
            <div className="rounded-2xl border border-accent/30 bg-background p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      All users (admin)
                    </p>
                    <p className="text-xs text-muted">
                      {serverUsage.global.activeUsers}{" "}
                      {serverUsage.global.activeUsers === 1 ? "user" : "users"}{" "}
                      active this month
                    </p>
                  </div>
                </div>
              </div>

              {/* Global Translate Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Google Translate</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {serverUsage.global.translateChars.toLocaleString()} /{" "}
                    {serverUsage.global.freeTierLimit.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full rounded-full transition-all ${
                      serverUsage.global.translateChars /
                        serverUsage.global.translateCap >=
                      0.9
                        ? "bg-red-500"
                        : "bg-accent"
                    }`}
                    style={{
                      width: `${Math.min(
                        (serverUsage.global.translateChars /
                          serverUsage.global.freeTierLimit) *
                          100,
                        100
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-muted">
                  Safety cap: {serverUsage.global.translateCap.toLocaleString()}{" "}
                  chars
                </p>
              </div>

              {/* Global TTS Bar */}
              <div className="space-y-1.5 pt-1 border-t border-border/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Google TTS (audio)</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {serverUsage.global.ttsChars.toLocaleString()} /{" "}
                    {serverUsage.global.ttsFreeTierLimit.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{
                      width: `${Math.min(
                        (serverUsage.global.ttsChars /
                          serverUsage.global.ttsFreeTierLimit) *
                          100,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* How Klank Works Guide */}
        <section className="mt-5 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="w-full rounded-2xl border border-border bg-background p-3.5 flex items-center justify-between gap-3 text-left transition hover:border-accent/40 active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent">
                <CircleHelp className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  How {APP_CONFIG.name} works
                </p>
                <p className="text-xs text-muted">
                  Install guide, phone storage &amp; translation tips
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </button>
        </section>

        {/* Account Section */}
        <section className="mt-4 pt-4 border-t border-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Signed in as</p>
            <p className="text-sm text-foreground truncate">
              {userEmail || "Invited user"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground transition hover:border-red-500/40 hover:text-red-500 active:scale-95 disabled:opacity-40"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isSigningOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </section>
          </>
        )}
      </div>
    </div>
  );
}
