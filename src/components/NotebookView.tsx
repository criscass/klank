"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Plus, Search, Settings, X } from "lucide-react";
import { AuthGate } from "./AuthGate";
import { EditPhraseModal } from "./EditPhraseModal";
import { Onboarding } from "./Onboarding";
import { PhraseCard } from "./PhraseCard";
import { SettingsModal } from "./SettingsModal";
import { APP_CONFIG } from "@/lib/config";
import { getLanguageByCode } from "@/lib/languages";
import { deleteEntry, getProfile, listEntries } from "@/lib/storage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { playEntryPronunciation, stopCurrentAudio } from "@/lib/audio";
import type { PhraseEntry, UserProfile } from "@/lib/types";

export function NotebookView() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<{
    id: string;
    email: string | null;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [entries, setEntries] = useState<PhraseEntry[]>([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PhraseEntry | null>(null);

  const [activeAudio, setActiveAudio] = useState<{
    id: string;
    state: "loading" | "playing";
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseBrowserClient();

    const params = new URLSearchParams(window.location.search);
    const urlAuthError = params.get("auth_error");
    let parsedAuthError: string | null = null;
    if (urlAuthError === "invalid_link") {
      parsedAuthError =
        "That sign-in link expired or was already used. Request a fresh one below.";
      window.history.replaceState({}, "", "/");
    } else if (urlAuthError === "not_configured") {
      parsedAuthError =
        "Supabase is not configured yet. Add your Supabase keys to .env.local.";
      window.history.replaceState({}, "", "/");
    }

    const sessionPromise = supabase
      ? supabase.auth
          .getSession()
          .then(({ data }) =>
            data.session?.user
              ? {
                  id: data.session.user.id,
                  email: data.session.user.email ?? null,
                }
              : null
          )
          .catch(() => null)
      : Promise.resolve(null);

    Promise.all([sessionPromise, getProfile(), listEntries()]).then(
      ([sessionUser, loadedProfile, loadedEntries]) => {
        if (cancelled) return;
        if (parsedAuthError) {
          setAuthError(parsedAuthError);
        }
        setAuthUser(sessionUser);
        setProfile(loadedProfile);
        setEntries(loadedEntries);
        setIsHydrated(true);
      }
    );

    const subscription = supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          if (cancelled) return;
          setAuthUser(
            session?.user
              ? {
                  id: session.user.id,
                  email: session.user.email ?? null,
                }
              : null
          );
        }).data.subscription
      : null;

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
      stopCurrentAudio();
    };
  }, []);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        item.dutchText.toLowerCase().includes(q) ||
        item.sourceText.toLowerCase().includes(q)
    );
  }, [entries, query]);

  async function handlePlay(entry: PhraseEntry) {
    setErrorMessage(null);

    if (activeAudio?.id === entry.id && activeAudio.state === "playing") {
      stopCurrentAudio();
      setActiveAudio(null);
      return;
    }

    setActiveAudio({ id: entry.id, state: "loading" });

    try {
      await playEntryPronunciation(entry.id, entry.dutchText, {
        onLoaded: () => {
          setActiveAudio({ id: entry.id, state: "playing" });
        },
      });
      setActiveAudio((current) => (current?.id === entry.id ? null : current));
    } catch (err) {
      setActiveAudio((current) => (current?.id === entry.id ? null : current));
      setErrorMessage(
        err instanceof Error ? err.message : "Could not play audio."
      );
    }
  }

  function handleEdit(entry: PhraseEntry) {
    if (activeAudio) {
      stopCurrentAudio();
      setActiveAudio(null);
    }
    setErrorMessage(null);
    setEditingEntry(entry);
  }

  function handleUpdatedEntry(updated: PhraseEntry) {
    setEntries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  async function handleDelete(id: string) {
    if (activeAudio?.id === id) {
      stopCurrentAudio();
      setActiveAudio(null);
    }
    await deleteEntry(id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }

  if (!isHydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-border border-t-accent animate-spin" />
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate initialError={authError} />;
  }

  if (!profile) {
    return (
      <Onboarding
        userId={authUser.id}
        onComplete={(newProfile) => {
          setProfile(newProfile);
        }}
      />
    );
  }

  const nativeLang = getLanguageByCode(profile.nativeLang);

  return (
    <div className="min-h-dvh flex flex-col max-w-xl mx-auto">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md px-5 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">
              {APP_CONFIG.name} · {nativeLang.name} → Dutch
            </p>
            <h1 className="text-xl font-semibold tracking-tight truncate">
              Hi, {profile.name}
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => {
                    if (prev) setQuery("");
                    return !prev;
                  });
                }}
                aria-label="Search phrases"
                className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 ${
                  searchOpen
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-subtle text-foreground"
                }`}
              >
                {searchOpen ? (
                  <X className="h-4.5 w-4.5" />
                ) : (
                  <Search className="h-4.5 w-4.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Preferences"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle text-foreground transition active:scale-95"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="mt-3">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Dutch or your language..."
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
        )}
      </header>

      {/* Error Toast */}
      {errorMessage && (
        <div className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-5 py-5 pb-28">
        {entries.length === 0 ? (
          <div className="mt-14 flex flex-col items-center text-center px-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-subtle text-accent mb-4">
              <BookOpen className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold">Your notebook is empty</h2>
            <p className="mt-1.5 text-sm text-muted max-w-xs leading-relaxed">
              Add a word or sentence in {nativeLang.name}, check the Dutch
              translation, and save it here to read and listen anytime.
            </p>
            <Link
              href="/add"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-sm font-medium text-accent-foreground shadow-sm transition active:scale-[0.98]"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>Add your first phrase</span>
            </Link>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="mt-16 text-center space-y-1">
            <p className="text-sm font-medium">No matching phrases</p>
            <p className="text-xs text-muted">
              Try searching for a different word.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-medium text-muted px-1">
              {filteredEntries.length}{" "}
              {filteredEntries.length === 1 ? "phrase" : "phrases"}
              {query.trim() ? ` matching "${query.trim()}"` : " saved"}
            </p>
            {filteredEntries.map((entry) => (
              <PhraseCard
                key={entry.id}
                entry={entry}
                audioState={
                  activeAudio?.id === entry.id ? activeAudio.state : "idle"
                }
                onPlay={handlePlay}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </main>

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-5 z-40 sm:right-[calc(50%-18rem+1.25rem)]">
        <Link
          href="/add"
          aria-label="Add new phrase"
          className="inline-flex h-14 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/25 transition hover:brightness-105 active:scale-95"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
          <span>Add</span>
        </Link>
      </div>

      {editingEntry && (
        <EditPhraseModal
          entry={editingEntry}
          defaultNativeLang={profile.nativeLang}
          onClose={() => setEditingEntry(null)}
          onUpdated={handleUpdatedEntry}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          profile={profile}
          userId={authUser.id}
          userEmail={authUser.email}
          onClose={() => setSettingsOpen(false)}
          onUpdated={(updated) => setProfile(updated)}
          onSignOut={() => setAuthUser(null)}
        />
      )}
    </div>
  );
}
