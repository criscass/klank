"use client";

import { useEffect, useState, type FormEvent } from "react";
import { HardDrive, Languages, X } from "lucide-react";
import { GOOGLE_TRANSLATE_FREE_TIER_CHARS } from "@/lib/config";
import { NATIVE_LANGUAGES } from "@/lib/languages";
import {
  getAudioStorageStats,
  getCurrentMonthTranslationUsage,
  saveProfile,
} from "@/lib/storage";
import type {
  AudioStorageStats,
  MonthlyTranslationUsage,
  UserProfile,
} from "@/lib/types";

interface SettingsModalProps {
  profile: UserProfile;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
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
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function SettingsModal({
  profile,
  onClose,
  onUpdated,
}: SettingsModalProps) {
  const [name, setName] = useState(profile.name);
  const [nativeLang, setNativeLang] = useState(profile.nativeLang);
  const [isSaving, setIsSaving] = useState(false);

  const [audioStats, setAudioStats] = useState<AudioStorageStats | null>(null);
  const [translationUsage, setTranslationUsage] =
    useState<MonthlyTranslationUsage | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getAudioStorageStats(),
      getCurrentMonthTranslationUsage(),
    ]).then(([stats, usage]) => {
      if (cancelled) return;
      setAudioStats(stats);
      setTranslationUsage(usage);
    });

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
      onUpdated(updated);
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  const translatedChars = translationUsage?.translatedChars ?? 0;
  const usageRatio = Math.min(
    translatedChars / GOOGLE_TRANSLATE_FREE_TIER_CHARS,
    1
  );
  const usagePercent =
    (translatedChars / GOOGLE_TRANSLATE_FREE_TIER_CHARS) * 100;
  const formattedPercent =
    translatedChars === 0
      ? "0%"
      : usagePercent < 0.1
        ? "< 0.1%"
        : `${usagePercent.toFixed(1)}%`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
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

          {/* Monthly Translation Usage */}
          <div className="rounded-2xl border border-border bg-background p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent">
                  <Languages className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Translated characters
                  </p>
                  <p className="text-xs text-muted">
                    {translationUsage
                      ? formatMonthLabel(translationUsage.month)
                      : "This month"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium tabular-nums text-muted">
                {translationUsage === null ? "—" : formattedPercent}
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
                {translationUsage === null
                  ? "—"
                  : `${translatedChars.toLocaleString()} / ${GOOGLE_TRANSLATE_FREE_TIER_CHARS.toLocaleString()} chars`}
              </span>
              <span>Free tier</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
