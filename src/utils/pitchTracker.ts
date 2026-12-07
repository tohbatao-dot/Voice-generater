/**
 * Fundamental Frequency (F0) Pitch Tracker using the YIN Algorithm
 * Optimized for human speech intonation analysis in the browser.
 */

export interface PitchPoint {
  time: number; // Time in seconds
  f0: number | null; // Fundamental frequency in Hz (null if unvoiced / silence)
  rms: number; // Root Mean Square energy (0 to 1)
  probability: number; // Voicing confidence (0 to 1)
  note?: string; // Nearest musical note name (e.g. "A3", "C4")
}

export interface IntonationStats {
  meanF0: number; // Average pitch (Hz)
  minF0: number; // Minimum pitch (Hz)
  maxF0: number; // Maximum pitch (Hz)
  rangeSemitones: number; // Pitch range in musical semitones
  voicedRatio: number; // Percentage of time speech was voiced (0 to 100%)
  trend: 'rising' | 'falling' | 'dynamic' | 'level';
  trendLabel: string;
  keyNote: string;
}

export interface PitchAnalysisResult {
  duration: number;
  points: PitchPoint[];
  stats: IntonationStats;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function hzToNoteName(hz: number): string {
  if (hz <= 0) return '';
  const midi = Math.round(12 * Math.log2(hz / 440) + 69);
  const noteIndex = (midi % 12 + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[noteIndex]}${octave}`;
}

/**
 * Runs the YIN pitch detection algorithm on PCM audio channel data.
 */
export function computeYinPitchContour(
  audioData: Float32Array,
  sampleRate: number
): PitchAnalysisResult {
  const duration = audioData.length / sampleRate;

  // Analysis parameters for speech F0:
  // Typical vocal range: 65 Hz to 500 Hz
  const minFreq = 65;
  const maxFreq = 500;
  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.floor(sampleRate / minFreq);

  // Frame size ~40 ms, Hop size 10 ms (100 Hz tracking rate)
  const frameSize = Math.min(2048, Math.max(1024, Math.floor(sampleRate * 0.04)));
  const hopSize = Math.floor(sampleRate * 0.01); // 10ms hop
  const numFrames = Math.floor((audioData.length - frameSize) / hopSize);

  const threshold = 0.18; // YIN threshold
  const points: PitchPoint[] = [];

  const voicedF0s: number[] = [];

  for (let frameIdx = 0; frameIdx < numFrames; frameIdx++) {
    const startSample = frameIdx * hopSize;
    const time = (startSample + frameSize / 2) / sampleRate;

    // Calculate RMS energy of current frame
    let sumSquares = 0;
    for (let i = 0; i < frameSize; i++) {
      const val = audioData[startSample + i];
      sumSquares += val * val;
    }
    const rms = Math.sqrt(sumSquares / frameSize);

    // If frame energy is very low, treat as silence / unvoiced
    if (rms < 0.008) {
      points.push({ time, f0: null, rms, probability: 0 });
      continue;
    }

    // Step 1: Difference function d(tau)
    const diff = new Float32Array(maxLag + 1);
    for (let tau = 1; tau <= maxLag; tau++) {
      let d = 0;
      for (let j = 0; j < frameSize - tau; j++) {
        const delta = audioData[startSample + j] - audioData[startSample + j + tau];
        d += delta * delta;
      }
      diff[tau] = d;
    }

    // Step 2: Cumulative mean normalized difference function d'(tau)
    const cmndf = new Float32Array(maxLag + 1);
    cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      runningSum += diff[tau];
      cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    // Step 3: Absolute thresholding
    let tauEstimate = -1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmndf[tau] < threshold) {
        // Find local minimum
        while (tau + 1 <= maxLag && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        tauEstimate = tau;
        break;
      }
    }

    // If no tau was under threshold, find global minimum in lag range
    if (tauEstimate === -1) {
      let minVal = 1.0;
      let bestTau = -1;
      for (let tau = minLag; tau <= maxLag; tau++) {
        if (cmndf[tau] < minVal) {
          minVal = cmndf[tau];
          bestTau = tau;
        }
      }
      // If lowest dip is still high (> 0.45), unvoiced
      if (minVal < 0.45 && bestTau !== -1) {
        tauEstimate = bestTau;
      }
    }

    let f0: number | null = null;
    let probability = 0;

    if (tauEstimate >= minLag && tauEstimate <= maxLag) {
      // Step 4: Parabolic interpolation for sub-sample accuracy
      let refinedTau = tauEstimate;
      if (tauEstimate > minLag && tauEstimate < maxLag) {
        const alpha = cmndf[tauEstimate - 1];
        const beta = cmndf[tauEstimate];
        const gamma = cmndf[tauEstimate + 1];
        const denom = 2 * (2 * beta - alpha - gamma);
        if (denom !== 0) {
          refinedTau = tauEstimate + (alpha - gamma) / denom;
        }
      }

      const calculatedF0 = sampleRate / refinedTau;
      if (calculatedF0 >= minFreq && calculatedF0 <= maxFreq) {
        f0 = Math.round(calculatedF0 * 10) / 10;
        probability = Math.max(0, Math.min(1, 1 - cmndf[tauEstimate]));
        voicedF0s.push(f0);
      }
    }

    points.push({
      time,
      f0,
      rms,
      probability,
      note: f0 ? hzToNoteName(f0) : undefined,
    });
  }

  // Calculate intonation statistics
  let meanF0 = 0;
  let minF0 = 0;
  let maxF0 = 0;
  let rangeSemitones = 0;
  let trend: 'rising' | 'falling' | 'dynamic' | 'level' = 'level';
  let trendLabel = 'Level & Measured';
  let keyNote = '--';

  if (voicedF0s.length > 0) {
    const sum = voicedF0s.reduce((acc, v) => acc + v, 0);
    meanF0 = Math.round((sum / voicedF0s.length) * 10) / 10;
    minF0 = Math.min(...voicedF0s);
    maxF0 = Math.max(...voicedF0s);
    rangeSemitones =
      minF0 > 0 ? Math.round(12 * Math.log2(maxF0 / minF0) * 10) / 10 : 0;
    keyNote = hzToNoteName(meanF0);

    // Intonation trend evaluation
    const quarter = Math.max(1, Math.floor(voicedF0s.length / 4));
    const firstQuarter = voicedF0s.slice(0, quarter);
    const lastQuarter = voicedF0s.slice(-quarter);
    const firstMean = firstQuarter.reduce((a, b) => a + b, 0) / firstQuarter.length;
    const lastMean = lastQuarter.reduce((a, b) => a + b, 0) / lastQuarter.length;
    const diffSemitones = 12 * Math.log2(lastMean / firstMean);

    if (diffSemitones > 1.2) {
      trend = 'rising';
      trendLabel = `Rising Cadence ↗ (+${diffSemitones.toFixed(1)} st)`;
    } else if (diffSemitones < -1.2) {
      trend = 'falling';
      trendLabel = `Falling Cadence ↘ (${diffSemitones.toFixed(1)} st)`;
    } else if (rangeSemitones > 8) {
      trend = 'dynamic';
      trendLabel = `Expressive & Dynamic 〰 (${rangeSemitones} st range)`;
    } else {
      trend = 'level';
      trendLabel = `Even & Consistent → (${rangeSemitones} st range)`;
    }
  }

  const voicedRatio =
    points.length > 0
      ? Math.round((voicedF0s.length / points.length) * 100)
      : 0;

  return {
    duration,
    points,
    stats: {
      meanF0,
      minF0,
      maxF0,
      rangeSemitones,
      voicedRatio,
      trend,
      trendLabel,
      keyNote,
    },
  };
}

/**
 * Decodes audio from a URL/Data URL and computes the F0 contour.
 */
export async function analyzeAudioF0FromUrl(
  audioUrl: string
): Promise<PitchAnalysisResult> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  let arrayBuffer: ArrayBuffer;
  if (audioUrl.startsWith('data:')) {
    const base64Part = audioUrl.split(',')[1];
    const binary = atob(base64Part);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    arrayBuffer = bytes.buffer;
  } else {
    const res = await fetch(audioUrl);
    arrayBuffer = await res.arrayBuffer();
  }

  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
  const channelData = audioBuffer.getChannelData(0);
  const result = computeYinPitchContour(channelData, audioBuffer.sampleRate);
  await ctx.close();
  return result;
}
