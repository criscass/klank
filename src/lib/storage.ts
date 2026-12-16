import { db, getMonthKey } from "./db";
import type {
  AudioStorageStats,
  MonthlyTranslationUsage,
  PhraseEntry,
  UserProfile,
} from "./types";

const LOCAL_PROFILE_ID = "local-user";

export async function getProfile(): Promise<UserProfile | null> {
  const profile = await db.profile.get(LOCAL_PROFILE_ID);
  return profile ?? null;
}

export async function saveProfile(input: {
  name: string;
  nativeLang: string;
}): Promise<UserProfile> {
  const now = new Date().toISOString();
  const existing = await db.profile.get(LOCAL_PROFILE_ID);

  const profile: UserProfile = {
    id: LOCAL_PROFILE_ID,
    name: input.name.trim(),
    nativeLang: input.nativeLang,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await db.profile.put(profile);
  return profile;
}

export async function listEntries(): Promise<PhraseEntry[]> {
  return db.entries.orderBy("createdAt").reverse().toArray();
}

export async function createEntry(input: {
  sourceText: string;
  sourceLang: string;
  dutchText: string;
  preloadedAudio?: Blob | null;
}): Promise<PhraseEntry> {
  const now = new Date().toISOString();
  const entry: PhraseEntry = {
    id: crypto.randomUUID(),
    sourceText: input.sourceText.trim(),
    sourceLang: input.sourceLang,
    dutchText: input.dutchText.trim(),
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction("rw", db.entries, db.audioCache, async () => {
    await db.entries.add(entry);
    if (input.preloadedAudio) {
      await db.audioCache.put({
        entryId: entry.id,
        blob: input.preloadedAudio,
        mimeType: input.preloadedAudio.type || "audio/mpeg",
        createdAt: now,
      });
    }
  });

  return entry;
}

export async function updateEntry(input: {
  id: string;
  sourceText: string;
  sourceLang?: string;
  dutchText: string;
  preloadedAudio?: Blob | null;
}): Promise<PhraseEntry> {
  const now = new Date().toISOString();
  const nextSourceText = input.sourceText.trim();
  const nextDutchText = input.dutchText.trim();

  return db.transaction("rw", db.entries, db.audioCache, async () => {
    const existing = await db.entries.get(input.id);
    if (!existing) {
      throw new Error("Phrase not found.");
    }

    const dutchChanged = nextDutchText !== existing.dutchText;
    const updated: PhraseEntry = {
      ...existing,
      sourceText: nextSourceText,
      sourceLang: input.sourceLang ?? existing.sourceLang,
      dutchText: nextDutchText,
      updatedAt: now,
    };

    await db.entries.put(updated);

    if (input.preloadedAudio) {
      await db.audioCache.put({
        entryId: updated.id,
        blob: input.preloadedAudio,
        mimeType: input.preloadedAudio.type || "audio/mpeg",
        createdAt: now,
      });
    } else if (dutchChanged) {
      await db.audioCache.delete(updated.id);
    }

    return updated;
  });
}

export async function deleteEntry(id: string): Promise<void> {
  await db.transaction("rw", db.entries, db.audioCache, async () => {
    await db.entries.delete(id);
    await db.audioCache.delete(id);
  });
}

export async function getCachedAudio(entryId: string): Promise<Blob | null> {
  const record = await db.audioCache.get(entryId);
  return record?.blob ?? null;
}

export async function saveCachedAudio(
  entryId: string,
  blob: Blob
): Promise<void> {
  await db.audioCache.put({
    entryId,
    blob,
    mimeType: blob.type || "audio/mpeg",
    createdAt: new Date().toISOString(),
  });
}

export async function getAudioStorageStats(): Promise<AudioStorageStats> {
  let totalBytes = 0;
  let clipCount = 0;

  await db.audioCache.each((record) => {
    totalBytes += record.blob.size;
    clipCount += 1;
  });

  return { totalBytes, clipCount };
}

export async function recordTranslationUsage(
  text: string
): Promise<MonthlyTranslationUsage> {
  const chars = Array.from(text.trim()).length;
  const month = getMonthKey();
  const now = new Date().toISOString();

  return db.transaction("rw", db.translationUsage, async () => {
    const existing = await db.translationUsage.get(month);
    const updated: MonthlyTranslationUsage = {
      month,
      translatedChars: (existing?.translatedChars ?? 0) + chars,
      translationCount: (existing?.translationCount ?? 0) + 1,
      updatedAt: now,
    };
    await db.translationUsage.put(updated);
    return updated;
  });
}

export async function getCurrentMonthTranslationUsage(): Promise<MonthlyTranslationUsage> {
  const month = getMonthKey();
  const existing = await db.translationUsage.get(month);

  if (existing) {
    return existing;
  }

  return {
    month,
    translatedChars: 0,
    translationCount: 0,
    updatedAt: new Date().toISOString(),
  };
}
