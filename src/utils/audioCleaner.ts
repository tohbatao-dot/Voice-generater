import { bufferToWavBlob } from './audioTrimmer';

/**
 * Converts a Blob into a base64 Data URL string.
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio blob as data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Extracts raw base64 data from either a data: URL or a blob: URL.
 */
export async function audioUrlToBase64(audioUrl: string): Promise<string> {
  if (audioUrl.startsWith('data:')) {
    const commaIdx = audioUrl.indexOf(',');
    return commaIdx >= 0 ? audioUrl.slice(commaIdx + 1) : audioUrl;
  }

  const response = await fetch(audioUrl);
  const blob = await response.blob();
  const dataUrl = await blobToDataUrl(blob);
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

/**
 * Client-side TTS glitch & ending cleaner for legacy/uncleaned audio tracks:
 * 1. Trims the last 0.6s (removes trailing khisir-khisir / click noise)
 * 2. Applies a smooth 0.3s raised-cosine fade-out at the end
 * 3. Adds 0.2s pure digital silence padding at start and end
 * Voice, tone, and speed remain completely untouched.
 */
export async function cleanAudioEndingUrl(
  audioUrl: string
): Promise<{ url: string; duration: number }> {
  const response = await fetch(audioUrl);
  const arrayBuffer = await response.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const sampleRate = decoded.sampleRate;
    const numChannels = decoded.numberOfChannels;
    const totalSamples = decoded.length;

    const trimSamples = Math.round(0.6 * sampleRate);
    const minKeepSamples = Math.round(0.2 * sampleRate);
    const keptSamples =
      totalSamples > trimSamples + minKeepSamples
        ? totalSamples - trimSamples
        : Math.max(1, Math.floor(totalSamples * 0.6));

    const padSamples = Math.round(0.2 * sampleRate);
    const fadeOutSamples = Math.min(keptSamples, Math.round(0.3 * sampleRate));
    const microFadeInSamples = Math.min(keptSamples, Math.round(0.003 * sampleRate));

    const finalLength = padSamples + keptSamples + padSamples;
    const cleanedBuffer = audioCtx.createBuffer(numChannels, finalLength, sampleRate);

    for (let c = 0; c < numChannels; c++) {
      const src = decoded.getChannelData(c);
      const dst = cleanedBuffer.getChannelData(c);

      // Copy kept segment starting after 0.2s start silence padding
      for (let i = 0; i < keptSamples; i++) {
        let sample = src[i];

        // 3ms micro fade-in at speech boundary to prevent start click
        if (i < microFadeInSamples && microFadeInSamples > 1) {
          sample *= i / microFadeInSamples;
        }

        // 0.3s smooth raised-cosine fade-out at the end of trimmed speech
        const distFromEnd = keptSamples - 1 - i;
        if (distFromEnd < fadeOutSamples && fadeOutSamples > 1) {
          const fadeProgress = (fadeOutSamples - 1 - distFromEnd) / (fadeOutSamples - 1); // 0 -> 1
          const gain = 0.5 * (1 + Math.cos(Math.PI * fadeProgress));
          sample *= gain;
        }

        dst[padSamples + i] = sample;
      }
      // Start & end padSamples remain initialized to 0.0 (pure silence)
    }

    const wavBlob = bufferToWavBlob(cleanedBuffer);
    const cleanedDataUrl = await blobToDataUrl(wavBlob);

    return {
      url: cleanedDataUrl,
      duration: Number(cleanedBuffer.duration.toFixed(2)),
    };
  } finally {
    audioCtx.close().catch(() => {});
  }
}
