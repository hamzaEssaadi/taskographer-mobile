import { describe, expect, test } from 'vitest';

import {
  audioFileExtension,
  isSupportedAudioMime,
  MAX_AUDIO_BYTES,
  normalizeAudioMime,
  validateAudioClip,
} from '@/services/audio';

describe('audio helpers', () => {
  test('normalises codec parameters and casing', () => {
    expect(normalizeAudioMime('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAudioMime('AUDIO/MP4')).toBe('audio/mp4');
    expect(normalizeAudioMime(null)).toBe('');
  });

  test('recognises common audio mime types', () => {
    expect(isSupportedAudioMime('audio/webm')).toBe(true);
    expect(isSupportedAudioMime('audio/mp4')).toBe(true);
    expect(isSupportedAudioMime('audio/x-m4a')).toBe(true);
    expect(isSupportedAudioMime('audio/mpeg')).toBe(true);
    expect(isSupportedAudioMime('video/mp4')).toBe(false);
  });

  test('maps mime types to file extensions', () => {
    expect(audioFileExtension('audio/webm;codecs=opus')).toBe('webm');
    expect(audioFileExtension('audio/mp4')).toBe('m4a');
    expect(audioFileExtension('audio/mpeg')).toBe('mp3');
    expect(audioFileExtension('application/octet-stream')).toBe('m4a');
  });

  test('accepts clips within the size and format limits', () => {
    expect(validateAudioClip(1024, 'audio/mp4')).toBeNull();
    expect(validateAudioClip(MAX_AUDIO_BYTES, 'audio/webm;codecs=opus')).toBeNull();
  });

  test('rejects clips that exceed 20 MB', () => {
    expect(validateAudioClip(MAX_AUDIO_BYTES + 1, 'audio/mp4')).toMatch(/20 MB/);
  });

  test('rejects unsupported formats', () => {
    expect(validateAudioClip(1024, 'video/mp4')).toMatch(/not supported/);
  });
});
