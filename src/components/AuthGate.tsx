"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Loader2, Mail, Sparkles } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthGateProps {
  initialError?: string | null;
}

export function AuthGate({ initialError }: AuthGateProps) {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || isSending) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local."
      );
      return;
    }

    setError(null);
    setIsSending(true);

    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (otpError) {
        const msg = otpError.message.toLowerCase();
        if (
          msg.includes("signups not allowed") ||
          msg.includes("user not found") ||
          msg.includes("invalid login")
        ) {
          setError(
            "This email isn't on the invite list yet. Ask the app owner to invite you first."
          );
        } else {
          setError(otpError.message);
        }
        return;
      }

      setSentTo(trimmed);
    } catch {
      setError("Could not send sign-in link. Please try again.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col justify-between px-6 py-10 max-w-md mx-auto">
      <div className="pt-8 space-y-8">
        <div className="space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight">
              Sign in to {APP_CONFIG.name}
            </h1>
            <p className="text-muted text-base leading-relaxed">
              Invite-only Dutch phrasebook for friends. Enter your invited email
              and we&apos;ll send you a one-tap sign-in link.
            </p>
          </div>
        </div>

        {sentTo ? (
          <div className="rounded-2xl border border-accent/30 bg-surface p-5 space-y-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">
                  Check your email
                </h2>
                <p className="text-sm text-muted leading-relaxed">
                  We sent a magic sign-in link to{" "}
                  <span className="font-medium text-foreground">{sentTo}</span>.
                  Open it on this device to continue.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
              className="w-full rounded-xl border border-border bg-background py-2.5 text-sm font-medium text-foreground transition active:scale-[0.98]"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form id="auth-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-foreground"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-muted" />
                <input
                  id="auth-email"
                  type="email"
                  autoFocus
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-border bg-surface pl-11 pr-4 py-3.5 text-base text-foreground placeholder:text-muted/60 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                {error}
              </div>
            )}
          </form>
        )}
      </div>

      {!sentTo && (
        <div className="pt-8 pb-4">
          <button
            type="submit"
            form="auth-form"
            disabled={!email.trim() || isSending}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-base font-medium text-accent-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
          >
            {isSending ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Sending link...</span>
              </>
            ) : (
              <>
                <span>Send magic link</span>
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </div>
      )}
    </main>
  );
}
