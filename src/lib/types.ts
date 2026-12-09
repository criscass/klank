export interface UserProfile {
  id: string;
  name: string;
  nativeLang: string;
  createdAt: string;
  updatedAt: string;
}

export interface PhraseEntry {
  id: string;
  sourceText: string;
  sourceLang: string;
  dutchText: string;
  createdAt: string;
  updatedAt: string;
}

export interface AudioCacheEntry {
  entryId: string;
  blob: Blob;
  mimeType: string;
  createdAt: string;
}
