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

export interface ServerUsageResponse {
  month: string;
  translateChars: number;
  translateLimit: number;
  translateRequests: number;
  ttsChars: number;
  ttsRequests: number;
  isAdmin: boolean;
  isActive: boolean;
  resetsAt: string;
  global?: {
    translateChars: number;
    translateCap: number;
    freeTierLimit: number;
    ttsChars: number;
    ttsFreeTierLimit: number;
    activeUsers: number;
  };
}
