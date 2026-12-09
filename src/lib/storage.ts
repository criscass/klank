import { db } from "./db";
import type { PhraseEntry, UserProfile } from "./types";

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

export async function getCachedAudioIds(): Promise<Set<string>> {
  const keys = await db.audioCache.toCollection().primaryKeys();
  return new Set(keys);
}
