import Dexie, { type EntityTable } from "dexie";
import type { AudioCacheEntry, PhraseEntry, UserProfile } from "./types";

class KlankDatabase extends Dexie {
  profile!: EntityTable<UserProfile, "id">;
  entries!: EntityTable<PhraseEntry, "id">;
  audioCache!: EntityTable<AudioCacheEntry, "entryId">;

  constructor() {
    super("klank-dutch-db");
    this.version(1).stores({
      profile: "id",
      entries: "id, createdAt, sourceLang",
      audioCache: "entryId, createdAt",
    });
  }
}

export const db = new KlankDatabase();
