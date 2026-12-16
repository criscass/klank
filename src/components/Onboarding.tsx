"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Languages, PenLine, Sparkles } from "lucide-react";
import {
  APP_CONFIG,
  DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT,
} from "@/lib/config";
import { NATIVE_LANGUAGES } from "@/lib/languages";
import { saveProfile } from "@/lib/storage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/lib/types";

interface OnboardingProps {
  userId?: string | null;
  onComplete: (profile: UserProfile) => void;
}

export function Onboarding({ userId, onComplete }: OnboardingProps) {
  const [name, setName] = useState("");
  const [nativeLang, setNativeLang] = useState("en");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isSaving) return;

    setIsSaving(true);
    try {
      const profile = await saveProfile({ name: trimmed, nativeLang });

      // Best-effort sync of display name & native language to Supabase profile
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

      onComplete(profile);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col justify-between px-6 py-10 max-w-md mx-auto">
      <div className="pt-6 space-y-7">
        <div className="space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight">
              Welcome to {APP_CONFIG.name}
            </h1>
            <p className="text-muted text-base leading-relaxed">
              Build your own Dutch vocabulary from real words and sentences you
              actually want to say.
            </p>
          </div>
        </div>

        <form id="onboarding-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="name"
              className="block text-sm font-medium text-foreground"
            >
              What&apos;s your name?
            </label>
            <input
              id="name"
              type="text"
              autoFocus
              autoComplete="given-name"
              placeholder="e.g. Alex"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-2xl border border-border bg-surface px-4 py-3.5 text-base text-foreground placeholder:text-muted/60 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="native-lang"
              className="block text-sm font-medium text-foreground"
            >
              Which language are you learning from?
            </label>
            <select
              id="native-lang"
              value={nativeLang}
              onChange={(e) => setNativeLang(e.target.value)}
              className="w-full appearance-none rounded-2xl border border-border bg-surface px-4 py-3.5 text-base text-foreground outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
            >
              {NATIVE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                  {lang.nativeName !== lang.name ? ` (${lang.nativeName})` : ""}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted px-1">
              You&apos;ll write words and sentences in this language and
              translate them to Dutch.
            </p>
          </div>
        </form>

        {/* Translation Limits & Direct Dutch Entry Info */}
        <section className="rounded-2xl border border-border bg-surface p-4 space-y-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            How translations work
          </p>

          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent mt-0.5">
              <Languages className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT.toLocaleString()}{" "}
                translated characters / month
              </p>
              <p className="text-xs text-muted leading-relaxed">
                To keep the shared translation service free for everyone, each
                person has a monthly allowance that resets on the 1st.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-accent mt-0.5">
              <PenLine className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                Add Dutch phrases directly anytime
              </p>
              <p className="text-xs text-muted leading-relaxed">
                Already know the Dutch sentence? Switch to{" "}
                <span className="font-medium text-foreground">
                  Write in Dutch
                </span>{" "}
                when adding a phrase—it doesn&apos;t use your translation limit.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="pt-8 pb-4">
        <button
          type="submit"
          form="onboarding-form"
          disabled={!name.trim() || isSaving}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-base font-medium text-accent-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          <span>{isSaving ? "Setting up..." : "Start learning Dutch"}</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </main>
  );
}
