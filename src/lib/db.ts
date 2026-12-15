import Dexie, { type EntityTable } from "dexie";
import type {
  AudioCacheEntry,
  MonthlyTranslationUsage,
  PhraseEntry,
  UserProfile,
} from "./types";

export function getMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

class KlankDatabase extends Dexie {
  profile!: EntityTable<UserProfile, "id">;
  entries!: EntityTable<PhraseEntry, "id">;
  audioCache!: EntityTable<AudioCacheEntry, "entryId">;
  translationUsage!: EntityTable<MonthlyTranslationUsage, "month">;

  constructor() {
    super("klank-dutch-db");
    this.version(1).stores({
      profile: "id",
      entries: "id, createdAt, sourceLang",
      audioCache: "entryId, createdAt",
    });
    this.version(2)
      .stores({
        profile: "id",
        entries: "id, createdAt, sourceLang",
        audioCache: "entryId, createdAt",
        translationUsage: "month",
      })
      .upgrade(async (tx) => {
        const entries = await tx.table<PhraseEntry>("entries").toArray();
        if (entries.length === 0) return;

        const now = new Date().toISOString();
        const byMonth = new Map<string, MonthlyTranslationUsage>();

        for (const entry of entries) {
          const parsed = new Date(entry.createdAt);
          if (Number.isNaN(parsed.getTime())) continue;
          const month = getMonthKey(parsed);
          const chars = Array.from(entry.sourceText.trim()).length;
          const current = byMonth.get(month);
          if (current) {
            current.translatedChars += chars;
            current.translationCount += 1;
          } else {
            byMonth.set(month, {
              month,
              translatedChars: chars,
              translationCount: 1,
              updatedAt: now,
            });
          }
        }

        if (byMonth.size > 0) {
          await tx
            .table<MonthlyTranslationUsage>("translationUsage")
            .bulkPut(Array.from(byMonth.values()));
        }
      });
  }
}

export const db = new KlankDatabase();
