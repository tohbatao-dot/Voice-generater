/**
 * Audio Normalization Utilities
 * Applies professional peak normalization (default: -1.0 dBFS) to ensure
 * consistent loudness across different voices, vocal bursts, and trimmed segments.
 */

export interface NormalizationStats {
  originalPeakLinear: number;
  originalPeakDb: number;
  targetPeakDb: number;
  scaleApplied: number;
}

/**
 * Calculates peak decibels full scale (dBFS) for an AudioBuffer.
 */
export function calculatePeakDbfs(buffer: AudioBuffer): number {
  let maxPeak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }
  if (maxPeak <= 0.00001) return -96;
  return Number((20 * Math.log10(maxPeak)).toFixed(1));
}

/**
 * Normalizes an AudioBuffer to target peak dBFS (default -1.0 dBFS).
 */
export function normalizeAudioBuffer(
  buffer: AudioBuffer,
  targetPeakDb = -1.0
): { buffer: AudioBuffer; stats: NormalizationStats } {
  const targetLinear = Math.pow(10, targetPeakDb / 20); // ~0.89125
  let maxPeak = 0;

  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }

  const originalPeakDb = maxPeak > 0 ? 20 * Math.log10(maxPeak) : -96;

  // Don't amplify pure silence or near-zero background noise
  if (maxPeak <= 0.005) {
    return {
      buffer,
      stats: {
        originalPeakLinear: maxPeak,
        originalPeakDb: Number(originalPeakDb.toFixed(1)),
        targetPeakDb,
        scaleApplied: 1.0,
      },
    };
  }

  const scale = targetLinear / maxPeak;

  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.max(-1, Math.min(1, data[i] * scale));
    }
  }

  return {
    buffer,
    stats: {
      originalPeakLinear: Number(maxPeak.toFixed(3)),
      originalPeakDb: Number(originalPeakDb.toFixed(1)),
      targetPeakDb,
      scaleApplied: Number(scale.toFixed(3)),
    },
  };
}
