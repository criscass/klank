import { getCachedAudio, saveCachedAudio } from "./storage";

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

export function stopCurrentAudio(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export async function fetchDutchTtsBlob(text: string): Promise<Blob> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    let message = "Failed to generate pronunciation audio.";
    try {
      const err = (await response.json()) as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }

  return response.blob();
}

export function playAudioBlob(blob: Blob): Promise<void> {
  stopCurrentAudio();

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudio = audio;
    activeObjectUrl = url;

    const cleanup = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      if (activeObjectUrl === url) {
        URL.revokeObjectURL(url);
        activeObjectUrl = null;
      }
    };

    audio.onended = () => {
      cleanup();
      resolve();
    };

    audio.onerror = () => {
      cleanup();
      reject(new Error("Could not play pronunciation audio."));
    };

    audio.play().catch((err) => {
      cleanup();
      reject(err instanceof Error ? err : new Error("Audio playback blocked."));
    });
  });
}

/**
 * Plays pronunciation for a saved phrase entry.
 * Checks IndexedDB cache first; fetches from /api/tts and caches on miss.
 * Returns whether the audio was served from local cache.
 */
export async function playEntryPronunciation(
  entryId: string,
  dutchText: string,
  callbacks?: {
    onLoaded?: (fromCache: boolean) => void;
  }
): Promise<{ fromCache: boolean }> {
  let blob = await getCachedAudio(entryId);
  let fromCache = true;

  if (!blob) {
    fromCache = false;
    blob = await fetchDutchTtsBlob(dutchText);
    await saveCachedAudio(entryId, blob);
  }

  callbacks?.onLoaded?.(fromCache);
  await playAudioBlob(blob);

  return { fromCache };
}
