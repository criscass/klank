<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Overview

**Klank** (`simple-dutch-learn`) is a mobile-first, invite-only Dutch learning phrasebook PWA built with Next.js 16 (`App Router`, `Turbopack`), React 19, TypeScript (`strict`), Tailwind CSS v4, Dexie (IndexedDB), and Supabase (`@supabase/supabase-js`, `@supabase/ssr`). User phrases, local profile settings, and synthesized MP3 audio blobs are stored locally on-device in IndexedDB for offline access; Supabase handles invite-only Magic Link authentication and server-side monthly translation/TTS usage tracking, while server routes proxy Google Cloud Translation and Text-to-Speech requests.

## Commands

- `npm run dev` — start the Next.js development server
- `npm run build` — production build
- `npm run start` — run the production server
- `npm run lint` — run ESLint (`eslint-config-next` core-web-vitals + typescript)

No automated test runner is configured in `package.json`.

## Environment Variables

Configure these in `.env.local` (and hosting env vars; see `.env.example`):

- **Server-only (never prefix with `NEXT_PUBLIC_` or expose to client components)**:
  - `GOOGLE_CLOUD_API_KEY` (required) — server-side API key used by `/api/translate` and `/api/tts`
  - `GOOGLE_TTS_VOICE` (optional) — overrides the default `nl-NL-Wavenet-D` voice in `/api/tts`
  - `SUPABASE_SECRET_KEY` (required, falls back to legacy `SUPABASE_SERVICE_ROLE_KEY`) — server-side Supabase key used by API routes for quota RPCs and usage queries
  - `GLOBAL_TRANSLATE_MONTHLY_CAP` (optional) — shared monthly Google Translate character ceiling across all users (defaults to `450000`)
- **Public (browser-safe, protected by Supabase RLS)**:
  - `NEXT_PUBLIC_SUPABASE_URL` (required) — Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (required, falls back to legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — Supabase publishable key for browser Magic Link auth

## Architecture & Key Files

- **App Routes (`src/app/`)**:
  - `src/app/layout.tsx` — root layout using `LayoutProps<"/">`, Geist fonts, viewport/PWA metadata, and `ServiceWorkerRegistrar`
  - `src/app/page.tsx` — renders `NotebookView` (auth gate, onboarding, phrasebook list, search, settings)
  - `src/app/add/page.tsx` — renders `ComposerView` (Translate mode or direct "Write in Dutch" mode, preview audio, save phrase)
  - `src/app/auth/callback/route.ts` — Supabase Magic Link / invite callback handler (supports both PKCE `code` and `token_hash` + `type`)
  - `src/app/manifest.ts` — web app manifest (`APP_CONFIG` from `src/lib/config.ts`)
- **Proxy (`src/proxy.ts`)**:
  - Next.js 16 proxy calling `updateSession` (`src/lib/supabase/proxy.ts`) to refresh Supabase Auth cookies via `getClaims()` (excludes static files, `sw.js`, and `manifest.webmanifest`)
- **API Routes (`src/app/api/`)**:
  - `src/app/api/translate/route.ts` — authenticated `POST { text, sourceLang }` → atomically reserves per-user (`10,000` chars/month default) & global (`450,000` cap) translation quota via Supabase RPC → Google Translate v2 (`target: "nl"`, max 1,000 chars; refunds quota on upstream failure) → `{ dutchText, usage }`
  - `src/app/api/tts/route.ts` — authenticated `POST { text }` → Google Cloud TTS v1 (`nl-NL`, MP3, `speakingRate: 0.95`, max 1,000 chars) → logs `tts_chars` via Supabase RPC → `audio/mpeg` binary stream
  - `src/app/api/usage/route.ts` — authenticated `GET` → returns current UTC month personal translation/TTS usage and limits (plus `global` Translate & TTS totals when `profiles.is_admin = true`)
- **Supabase (`supabase/` & `src/lib/supabase/`)**:
  - `supabase/schema.sql` — Postgres schema (`public.profiles`, `public.monthly_usage`), RLS policies, column-level `UPDATE` grants, `on_auth_user_created` trigger, and `service_role`-only RPCs (`reserve_translation_quota`, `refund_translation_quota`, `record_tts_usage`)
  - `src/lib/supabase/env.ts` — env var helpers (supporting both publishable/secret and legacy anon/service_role names) and UTC month helpers
  - `src/lib/supabase/client.ts` — browser `SupabaseClient` singleton (`createBrowserClient`)
  - `src/lib/supabase/server.ts` — server cookie client (`createServerClient`), admin client (`SUPABASE_SECRET_KEY`), and `getAuthenticatedSession()` (`getClaims()`)
  - `src/lib/supabase/proxy.ts` — session refresh helper for `src/proxy.ts`
- **Data, Audio & Config (`src/lib/`)**:
  - `src/lib/db.ts` — Dexie database `klank-dutch-db` (v2) with `profile`, `entries`, `audioCache`, and `translationUsage` tables
  - `src/lib/storage.ts` — CRUD helpers for the `local-user` profile, `PhraseEntry` records (allowing empty `sourceText` for direct Dutch entries), `AudioCacheEntry` blobs, and local `MonthlyTranslationUsage` fallback stats
  - `src/lib/audio.ts` — single-channel audio playback (`stopCurrentAudio`, `playAudioBlob`, `playEntryPronunciation`) with IndexedDB cache-first lookup
  - `src/lib/languages.ts` — supported native languages (`NATIVE_LANGUAGES`, `getLanguageByCode`)
  - `src/lib/config.ts` & `src/lib/types.ts` — `APP_CONFIG`, quota/free-tier constants, and shared TypeScript interfaces (`ServerUsageResponse`, etc.)
- **UI Components (`src/components/`)**:
  - Client components (`"use client"`) using `lucide-react` icons and `@/*` path aliases (`./src/*`): `AuthGate`, `Onboarding`, `NotebookView`, `ComposerView`, `PhraseCard`, `SettingsModal`, `ServiceWorkerRegistrar`.
- **PWA & Headers**:
  - `public/sw.js` — service worker (`klank-shell-v3`) caching `["/", "/add"]` with network-first navigations, stale-while-revalidate static assets, and `/api/`, `/auth/`, and Next.js RSC requests excluded
  - `next.config.ts` — enables `cacheComponents: true` and `partialPrefetching: true`, configures `@tailwindcss/turbopack`, sets security headers, and serves `/sw.js` with `no-cache, no-store, must-revalidate`

## Conventions & Gotchas

- **Next.js 16 features**: `cacheComponents` and `partialPrefetching` are enabled in `next.config.ts`, and middleware uses `src/proxy.ts` (exporting `proxy`). Consult `node_modules/next/dist/docs/` before modifying layouts, caching, proxy, or route behavior.
- **Supabase Auth & security**: Keep public signups disabled in Supabase (`shouldCreateUser: false` on client). Use `getClaims()` on the server to verify identity; never expose `SUPABASE_SECRET_KEY` to the browser; keep quota RPCs restricted to `service_role`.
- **Client-only storage**: `db` (`dexie`) and `src/lib/storage.ts` rely on browser IndexedDB and `crypto.randomUUID()`; only call them from `"use client"` components after mount/hydration.
- **Tailwind CSS v4**: Semantic theme tokens (`--color-background`, `--color-surface`, `--color-accent`, etc.) are defined via `@theme inline` in `src/app/globals.css` with automatic dark-mode media queries. Prefer these token utilities over hardcoded colors.
- **Service worker cache**: When changing app shell routes (`APP_SHELL`) or caching logic in `public/sw.js`, bump `CACHE_NAME`.
- **Keep Next.js marker blocks**: Do not remove the `<!-- BEGIN:nextjs-agent-rules -->` or `<!-- BEGIN:nextjs-agent-upgrade -->` sections above.
