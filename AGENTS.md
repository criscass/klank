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

**Klank** (`simple-dutch-learn`) is a mobile-first Dutch learning phrasebook PWA built with Next.js 16 (`App Router`, `Turbopack`), React 19, TypeScript (`strict`), Tailwind CSS v4, and Dexie (IndexedDB). User phrases, profile settings, and synthesized MP3 audio blobs are stored locally on-device in IndexedDB; server routes exist solely to proxy Google Cloud Translation and Text-to-Speech requests.

## Commands

- `npm run dev` — start the Next.js development server
- `npm run build` — production build
- `npm run start` — run the production server
- `npm run lint` — run ESLint (`eslint-config-next` core-web-vitals + typescript)

No automated test runner is configured in `package.json`.

## Environment Variables

Configure these in `.env.local` (never expose them to client components):

- `GOOGLE_CLOUD_API_KEY` (required) — server-side API key used by `/api/translate` and `/api/tts`
- `GOOGLE_TTS_VOICE` (optional) — overrides the default `nl-NL-Wavenet-D` voice in `/api/tts`

## Architecture & Key Files

- **App Routes (`src/app/`)**:
  - `src/app/layout.tsx` — root layout using `LayoutProps<"/">`, Geist fonts, viewport/PWA metadata, and `ServiceWorkerRegistrar`
  - `src/app/page.tsx` — renders `NotebookView` (phrasebook list, search, onboarding, settings)
  - `src/app/add/page.tsx` — renders `ComposerView` (translate to Dutch, preview audio, save phrase)
  - `src/app/manifest.ts` — web app manifest (`APP_CONFIG` from `src/lib/config.ts`)
- **API Routes (`src/app/api/`)**:
  - `src/app/api/translate/route.ts` — `POST { text, sourceLang }` → Google Translate v2 (`target: "nl"`, max 1,000 chars) → `{ dutchText }`
  - `src/app/api/tts/route.ts` — `POST { text }` → Google Cloud TTS v1 (`nl-NL`, MP3, `speakingRate: 0.95`, max 1,000 chars) → `audio/mpeg` binary stream
- **Data, Audio & Config (`src/lib/`)**:
  - `src/lib/db.ts` — Dexie database `klank-dutch-db` (v1) with `profile`, `entries`, and `audioCache` tables
  - `src/lib/storage.ts` — CRUD helpers for the `local-user` profile, `PhraseEntry` records, and `AudioCacheEntry` blobs (uses read-write transactions across `entries` and `audioCache`)
  - `src/lib/audio.ts` — single-channel audio playback (`stopCurrentAudio`, `playAudioBlob`, `playEntryPronunciation`) with IndexedDB cache-first lookup
  - `src/lib/languages.ts` — supported native languages (`NATIVE_LANGUAGES`, `getLanguageByCode`)
  - `src/lib/config.ts` & `src/lib/types.ts` — `APP_CONFIG` and shared TypeScript interfaces
- **UI Components (`src/components/`)**:
  - Client components (`"use client"`) using `lucide-react` icons and `@/*` path aliases (`./src/*`).
- **PWA & Headers**:
  - `public/sw.js` — service worker (`klank-shell-v1`) caching `["/", "/add"]` with network-first navigations, stale-while-revalidate static assets, and `/api/` excluded
  - `next.config.ts` — enables `cacheComponents: true` and `partialPrefetching: true`, configures `@tailwindcss/turbopack`, sets security headers, and serves `/sw.js` with `no-cache, no-store, must-revalidate`

## Conventions & Gotchas

- **Next.js 16 features**: `cacheComponents` and `partialPrefetching` are enabled in `next.config.ts`. Consult `node_modules/next/dist/docs/` before modifying layouts, caching, or route behavior.
- **Client-only storage**: `db` (`dexie`) and `src/lib/storage.ts` rely on browser IndexedDB and `crypto.randomUUID()`; only call them from `"use client"` components after mount/hydration.
- **Tailwind CSS v4**: Semantic theme tokens (`--color-background`, `--color-surface`, `--color-accent`, etc.) are defined via `@theme inline` in `src/app/globals.css` with automatic dark-mode media queries. Prefer these token utilities over hardcoded colors.
- **Service worker cache**: When changing app shell routes (`APP_SHELL`) or caching logic in `public/sw.js`, bump `CACHE_NAME`.
- **Keep Next.js marker blocks**: Do not remove the `<!-- BEGIN:nextjs-agent-rules -->` or `<!-- BEGIN:nextjs-agent-upgrade -->` sections above.
