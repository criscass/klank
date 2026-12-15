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

export interface MonthlyTranslationUsage {
  /** Local calendar month key in "YYYY-MM" format */
  month: string;
  translatedChars: number;
  translationCount: number;
  updatedAt: string;
}

export interface AudioStorageStats {
  totalBytes: number;
  clipCount: number;
}
