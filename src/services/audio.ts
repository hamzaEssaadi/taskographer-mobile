/**
 * Limits and helpers for report audio recordings.
 *
 * These mirror the API validation so oversized or unsupported clips are
 * rejected before they are uploaded.
 */

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

export const AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/x-aac',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/flac',
  'audio/x-flac',
] as const;

const AUDIO_MIME_TYPE_SET = new Set<string>(AUDIO_MIME_TYPES);

const AUDIO_EXTENSIONS: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/x-aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
};

/**
 * Strip codec parameters (e.g. "audio/webm;codecs=opus") and normalise casing.
 */
export function normalizeAudioMime(mimeType: string | null | undefined): string {
  return (mimeType ?? '').split(';')[0].trim().toLowerCase();
}

export function isSupportedAudioMime(mimeType: string | null | undefined): boolean {
  return AUDIO_MIME_TYPE_SET.has(normalizeAudioMime(mimeType));
}

export function audioFileExtension(mimeType: string | null | undefined, fallback = 'm4a'): string {
  return AUDIO_EXTENSIONS[normalizeAudioMime(mimeType)] ?? fallback;
}

/**
 * Returns a user-facing error message when a recording cannot be uploaded.
 */
export function validateAudioClip(size: number, mimeType: string | null | undefined): string | null {
  if (!isSupportedAudioMime(mimeType)) {
    return 'This audio format is not supported. Please record the clip again.';
  }

  if (size > MAX_AUDIO_BYTES) {
    return 'Each recording must be 20 MB or smaller. Please record a shorter clip.';
  }

  return null;
}
