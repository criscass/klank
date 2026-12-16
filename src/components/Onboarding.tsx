"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, ChevronDown, Sparkles } from "lucide-react";
import { OnboardingConcepts } from "./OnboardingConcepts";
import { APP_CONFIG } from "@/lib/config";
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
  const [phase, setPhase] = useState<"profile" | "concepts">("profile");
  const [isSaving, setIsSaving] = useState(false);

  function handleProfileContinue(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setPhase("concepts");
  }

  async function handleFinishOnboarding() {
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

  if (phase === "concepts") {
    return (
      <main className="min-h-dvh flex flex-col justify-between px-6 py-8 max-w-md mx-auto">
        <OnboardingConcepts
          onBackFromFirst={() => setPhase("profile")}
          onFinish={handleFinishOnboarding}
          isFinishing={isSaving}
          finishLabel="Start learning Dutch"
          finishingLabel="Setting up..."
        />
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex flex-col justify-between px-6 py-10 max-w-md mx-auto">
      <div className="pt-6 space-y-8">
        <div className="space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight">
              Welcome to {APP_CONFIG.name}
            </h1>
            <p className="text-muted text-base leading-relaxed">
              Your personal Dutch phrasebook with native pronunciation.
            </p>
          </div>
        </div>

        <form
          id="onboarding-form"
          onSubmit={handleProfileContinue}
          className="space-y-5"
        >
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
            <div className="relative">
              <select
                id="native-lang"
                value={nativeLang}
                onChange={(e) => setNativeLang(e.target.value)}
                className="w-full appearance-none rounded-2xl border border-border bg-surface pl-4 pr-10 py-3.5 text-base text-foreground outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
              >
                {NATIVE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                    {lang.nativeName !== lang.name
                      ? ` (${lang.nativeName})`
                      : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
              />
            </div>
          </div>
        </form>
      </div>

      <div className="pt-8 pb-4">
        <button
          type="submit"
          form="onboarding-form"
          disabled={!name.trim()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-base font-medium text-accent-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          <span>Continue</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </main>
  );
}
