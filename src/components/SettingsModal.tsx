"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { NATIVE_LANGUAGES } from "@/lib/languages";
import { saveProfile } from "@/lib/storage";
import type { UserProfile } from "@/lib/types";

interface SettingsModalProps {
  profile: UserProfile;
  onClose: () => void;
  onUpdated: (profile: UserProfile) => void;
}

export function SettingsModal({
  profile,
  onClose,
  onUpdated,
}: SettingsModalProps) {
  const [name, setName] = useState(profile.name);
  const [nativeLang, setNativeLang] = useState(profile.nativeLang);
  const [isSaving, setIsSaving] = useState(false);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-border bg-surface p-6 shadow-xl"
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
      </div>
    </div>
  );
}
