/**
 * Audio Trimming & WAV Rendering Utilities
 * Extracts sliced audio segments between startTime and endTime and encodes to 16-bit PCM WAV.
 */

export function bufferToWavBlob(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const out = new DataView(new ArrayBuffer(length));
  const channels: Float32Array[] = [];
  const sampleRate = buffer.sampleRate;
  let offset = 0;
  let pos = 0;

  function writeString(s: string) {
    for (let i = 0; i < s.length; i++) {
      out.setUint8(pos++, s.charCodeAt(i));
    }
  }

  function setUint16(data: number) {
    out.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    out.setUint32(pos, data, true);
    pos += 4;
  }

  // RIFF chunk
  writeString('RIFF');
  setUint32(length - 8);
  writeString('WAVE');

  // fmt chunk
  writeString('fmt ');
  setUint32(16); // sub-chunk size (16 for PCM)
  setUint16(1); // audio format (1 = PCM)
  setUint16(numOfChan);
  setUint32(sampleRate);
  setUint32(sampleRate * 2 * numOfChan); // byte rate
  setUint16(numOfChan * 2); // block align
  setUint16(16); // bits per sample

  // data chunk
  writeString('data');
  setUint32(length - pos - 4);

  for (let i = 0; i < numOfChan; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (offset < buffer.length) {
    for (let i = 0; i < numOfChan; i++) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
      out.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([out.buffer], { type: 'audio/wav' });
}

export async function trimAudioBuffer(
  audioUrl: string,
  startTime: number,
  endTime: number,
  autoNormalize = true
): Promise<{ blob: Blob; url: string; duration: number; normalized: boolean }> {
  const response = await fetch(audioUrl);
  const arrayBuffer = await response.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();

  try {
    const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const sampleRate = decodedBuffer.sampleRate;
    const totalLength = decodedBuffer.length;
    const totalDuration = decodedBuffer.duration;

    const clampedStart = Math.max(0, Math.min(startTime, totalDuration));
    const clampedEnd = Math.max(clampedStart + 0.05, Math.min(endTime, totalDuration));

    const startSample = Math.floor(clampedStart * sampleRate);
    const endSample = Math.min(totalLength, Math.floor(clampedEnd * sampleRate));
    const trimmedLength = Math.max(1, endSample - startSample);

    const trimmedBuffer = audioCtx.createBuffer(
      decodedBuffer.numberOfChannels,
      trimmedLength,
      sampleRate
    );

    // Micro fade-in and fade-out (3ms) to prevent audio clicks/pops at cut boundaries
    const fadeLength = Math.min(Math.floor(sampleRate * 0.003), Math.floor(trimmedLength / 4));

    for (let c = 0; c < decodedBuffer.numberOfChannels; c++) {
      const srcData = decodedBuffer.getChannelData(c);
      const destData = trimmedBuffer.getChannelData(c);

      for (let i = 0; i < trimmedLength; i++) {
        let sample = srcData[startSample + i];

        if (i < fadeLength) {
          sample *= i / fadeLength;
        } else if (i > trimmedLength - fadeLength) {
          sample *= (trimmedLength - i) / fadeLength;
        }

        destData[i] = sample;
      }
    }

    let normalizedApplied = false;
    if (autoNormalize) {
      let maxPeak = 0;
      for (let c = 0; c < trimmedBuffer.numberOfChannels; c++) {
        const data = trimmedBuffer.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          const abs = Math.abs(data[i]);
          if (abs > maxPeak) maxPeak = abs;
        }
      }
      if (maxPeak > 0.005) {
        const targetLinear = Math.pow(10, -1.0 / 20); // -1.0 dBFS
        const scale = targetLinear / maxPeak;
        for (let c = 0; c < trimmedBuffer.numberOfChannels; c++) {
          const data = trimmedBuffer.getChannelData(c);
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.max(-1, Math.min(1, data[i] * scale));
          }
        }
        normalizedApplied = true;
      }
    }

    const wavBlob = bufferToWavBlob(trimmedBuffer);
    const url = URL.createObjectURL(wavBlob);
    const duration = trimmedBuffer.duration;

    return { blob: wavBlob, url, duration, normalized: normalizedApplied };
  } finally {
    audioCtx.close().catch(() => {});
  }
}
