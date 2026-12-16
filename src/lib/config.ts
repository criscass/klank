export const GOOGLE_TRANSLATE_FREE_TIER_CHARS = 500_000;
export const GOOGLE_TTS_FREE_TIER_CHARS = 1_000_000;
export const DEFAULT_USER_MONTHLY_TRANSLATE_LIMIT = 10_000;
export const DEFAULT_GLOBAL_TRANSLATE_MONTHLY_CAP = 450_000;

export const APP_CONFIG = {
  name: "Klank",
  shortName: "Klank",
  tagline: "Your personal Dutch phrasebook",
  description:
    "A minimal, mobile-first Dutch learning notebook with instant translation and native pronunciation.",
  targetLanguage: {
    code: "nl",
    name: "Dutch",
    nativeName: "Nederlands",
  },
} as const;
