import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Gemini Client with proper User-Agent header for telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

/**
 * Wraps raw 16-bit PCM audio in a RIFF/WAVE header so browsers can natively
 * decode and play it via <audio> tags and standard audio elements.
 */
function pcmToWav(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitDepth = 16
): Buffer {
  // If the buffer already starts with RIFF header, return untouched
  if (pcmBuffer.length >= 4 && pcmBuffer.toString('ascii', 0, 4) === 'RIFF') {
    return pcmBuffer;
  }

  const byteRate = sampleRate * numChannels * (bitDepth / 8);
  const blockAlign = numChannels * (bitDepth / 8);
  const wavHeader = Buffer.alloc(44);

  wavHeader.write('RIFF', 0);
  wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4);
  wavHeader.write('WAVE', 8);
  wavHeader.write('fmt ', 12);
  wavHeader.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  wavHeader.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  wavHeader.writeUInt16LE(numChannels, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(byteRate, 28);
  wavHeader.writeUInt16LE(blockAlign, 32);
  wavHeader.writeUInt16LE(bitDepth, 34);
  wavHeader.write('data', 36);
  wavHeader.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([wavHeader, pcmBuffer]);
}

/**
 * Normalizes 16-bit PCM audio samples to a target peak level (default -1.0 dBFS).
 * Avoids clipping while bringing quiet model outputs to a consistent studio level.
 */
function normalizePcmBuffer(
  pcmBuffer: Buffer,
  targetPeakDb = -1.0
): { buffer: Buffer; originalPeakDb: number; scale: number } {
  // Target peak in linear amplitude (16-bit signed int max is 32767)
  // -1.0 dBFS => 10^(-1/20) ≈ 0.89125 => ~29204
  const targetPeak = Math.floor(32767 * Math.pow(10, targetPeakDb / 20));

  let maxPeak = 0;
  const numSamples = Math.floor(pcmBuffer.length / 2);

  for (let i = 0; i < numSamples; i++) {
    const val = Math.abs(pcmBuffer.readInt16LE(i * 2));
    if (val > maxPeak) {
      maxPeak = val;
    }
  }

  const originalPeakDb =
    maxPeak > 0 ? Number((20 * Math.log10(maxPeak / 32767)).toFixed(1)) : -96;

  // If essentially silent, return untouched
  if (maxPeak <= 100) {
    return { buffer: pcmBuffer, originalPeakDb, scale: 1.0 };
  }

  const scale = targetPeak / maxPeak;
  const normalizedBuffer = Buffer.alloc(pcmBuffer.length);

  for (let i = 0; i < numSamples; i++) {
    const sample = pcmBuffer.readInt16LE(i * 2);
    const scaledSample = Math.max(-32768, Math.min(32767, Math.round(sample * scale)));
    normalizedBuffer.writeInt16LE(scaledSample, i * 2);
  }

  return { buffer: normalizedBuffer, originalPeakDb, scale };
}

/**
 * Extracts raw 16-bit PCM payload and stream metadata if a RIFF/WAVE header is present.
 */
function extractPcmFromBuffer(inputBuffer: Buffer): {
  pcm: Buffer;
  sampleRate: number;
  numChannels: number;
} {
  if (
    inputBuffer.length >= 44 &&
    inputBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    inputBuffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    let sampleRate = 24000;
    let numChannels = 1;
    let offset = 12;
    while (offset + 8 <= inputBuffer.length) {
      const chunkId = inputBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = inputBuffer.readUInt32LE(offset + 4);
      if (chunkId === 'fmt ' && offset + 8 + 16 <= inputBuffer.length) {
        numChannels = inputBuffer.readUInt16LE(offset + 10) || 1;
        sampleRate = inputBuffer.readUInt32LE(offset + 12) || 24000;
      } else if (chunkId === 'data') {
        const dataStart = offset + 8;
        const dataEnd = Math.min(inputBuffer.length, dataStart + chunkSize);
        return {
          pcm: inputBuffer.subarray(dataStart, dataEnd),
          sampleRate,
          numChannels,
        };
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return {
      pcm: inputBuffer.subarray(44),
      sampleRate,
      numChannels,
    };
  }

  return { pcm: inputBuffer, sampleRate: 24000, numChannels: 1 };
}

/**
 * Fixes trailing TTS synthesis glitch ("khisir-khisir" / click noise):
 * 1. Trims the last 0.6 second of audio (with safety guard for very short clips)
 * 2. Applies a smooth 0.3 second raised-cosine fade-out at the new end so zero click remains
 * Preserves voice, tone, and speed completely untouched.
 */
function cleanTtsPcmEnding(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  numChannels = 1
): Buffer {
  const bytesPerSample = 2; // 16-bit signed LE
  const bytesPerFrame = bytesPerSample * numChannels;
  const totalFrames = Math.floor(pcmBuffer.length / bytesPerFrame);

  if (totalFrames <= 1) {
    return pcmBuffer;
  }

  // 1. Trim last 0.6 second (keeping at least 0.2s for ultra-short clips)
  const trimFrames = Math.round(0.6 * sampleRate);
  const minKeepFrames = Math.round(0.2 * sampleRate);
  const keptFrames =
    totalFrames > trimFrames + minKeepFrames
      ? totalFrames - trimFrames
      : Math.max(1, Math.floor(totalFrames * 0.6));

  const trimmedByteLength = keptFrames * bytesPerFrame;
  const cleanedBuffer = Buffer.alloc(trimmedByteLength);
  pcmBuffer.copy(cleanedBuffer, 0, 0, trimmedByteLength);

  // Micro fade-in (3ms) at start boundary to ensure zero DC click after start padding
  const microFadeInFrames = Math.min(keptFrames, Math.round(0.003 * sampleRate));
  if (microFadeInFrames > 1) {
    for (let f = 0; f < microFadeInFrames; f++) {
      const gain = f / microFadeInFrames;
      for (let ch = 0; ch < numChannels; ch++) {
        const byteOffset = (f * numChannels + ch) * bytesPerSample;
        const sample = cleanedBuffer.readInt16LE(byteOffset);
        cleanedBuffer.writeInt16LE(Math.round(sample * gain), byteOffset);
      }
    }
  }

  // 2. Apply smooth 0.3 second raised-cosine fade-out at the end
  const fadeOutFrames = Math.min(keptFrames, Math.round(0.3 * sampleRate));
  if (fadeOutFrames > 1) {
    const fadeStartFrame = keptFrames - fadeOutFrames;
    for (let i = 0; i < fadeOutFrames; i++) {
      const progress = i / (fadeOutFrames - 1); // 0 -> 1
      const gain = 0.5 * (1 + Math.cos(Math.PI * progress)); // smooth 1 -> 0
      const frameIndex = fadeStartFrame + i;
      for (let ch = 0; ch < numChannels; ch++) {
        const byteOffset = (frameIndex * numChannels + ch) * bytesPerSample;
        const sample = cleanedBuffer.readInt16LE(byteOffset);
        cleanedBuffer.writeInt16LE(Math.round(sample * gain), byteOffset);
      }
    }
  }

  return cleanedBuffer;
}

/**
 * Adds pure digital silence padding at both start and end of PCM audio.
 */
function padPcmSilence(
  pcmBuffer: Buffer,
  padSeconds = 0.2,
  sampleRate = 24000,
  numChannels = 1
): Buffer {
  const bytesPerFrame = 2 * numChannels;
  const padFrames = Math.round(padSeconds * sampleRate);
  const silenceBuffer = Buffer.alloc(padFrames * bytesPerFrame); // zero-filled
  return Buffer.concat([silenceBuffer, pcmBuffer, silenceBuffer]);
}

interface SynthesisParams {
  mode: 'single' | 'dialogue';
  text?: string;
  style?: string;
  voice?: string;
  pitch?: number;
  speaker1?: { name: string; voice: string };
  speaker2?: { name: string; voice: string };
  dialogueParts?: Array<{ speaker: string; text: string; style?: string }>;
}

function parseApiError(err: unknown): {
  isRateLimit: boolean;
  isDailyQuota: boolean;
  retryDelaySeconds: number;
  message: string;
} {
  const errStr = err instanceof Error ? err.message : String(err);
  let isRateLimit = false;
  let isDailyQuota = false;
  let retryDelaySeconds = 8;

  if (
    errStr.includes('429') ||
    errStr.includes('RESOURCE_EXHAUSTED') ||
    errStr.includes('Quota exceeded') ||
    errStr.includes('rate-limit') ||
    errStr.includes('rate limit')
  ) {
    isRateLimit = true;
  }

  if (
    errStr.includes('GenerateRequestsPerDay') ||
    errStr.includes('limit: 10') ||
    errStr.includes('FreeTier')
  ) {
    isDailyQuota = true;
  }

  const retryMatch =
    errStr.match(/retry in ([0-9.]+)s/i) ||
    errStr.match(/"retryDelay":"([0-9]+)s"/i) ||
    errStr.match(/retryDelay[:\s]+"([0-9]+)s"/i);

  if (retryMatch && retryMatch[1]) {
    retryDelaySeconds = Math.ceil(parseFloat(retryMatch[1]));
  }

  return { isRateLimit, isDailyQuota, retryDelaySeconds, message: errStr };
}

async function executeGeminiTtsCall(model: string, params: SynthesisParams) {
  if (params.mode === 'dialogue') {
    const s1Name = params.speaker1?.name || 'Alex';
    const s1Voice = params.speaker1?.voice || 'Puck';
    const s2Name = params.speaker2?.name || 'Sam';
    const s2Voice = params.speaker2?.voice || 'Kore';

    const contents = [
      {
        role: 'user',
        parts: params.dialogueParts!.map((item) => {
          const partText = `${item.speaker}: ${item.text}`;
          const speechMeta: { speaker: string; style?: string } = {
            speaker: item.speaker,
          };
          if (item.style && item.style.trim()) {
            speechMeta.style = item.style.trim();
          }
          return {
            text: partText,
            speechMetadata: speechMeta,
          };
        }),
      },
    ];

    return await ai.models.generateContent({
      model,
      contents,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: s1Name,
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: s1Voice },
                },
              },
              {
                speaker: s2Name,
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: s2Voice },
                },
              },
            ],
          },
        },
      },
    });
  } else {
    const speechMetadata: { style?: string } = {};
    const styleParts: string[] = [];
    if (params.style && params.style.trim()) {
      styleParts.push(params.style.trim());
    }
    if (typeof params.pitch === 'number' && params.pitch !== 0) {
      const sign = params.pitch > 0 ? `+${params.pitch}` : `${params.pitch}`;
      const direction = params.pitch > 0 ? 'higher' : 'deeper / lower';
      styleParts.push(`Pitch shift: ${sign} semitones (${direction} vocal pitch tone)`);
    }
    if (styleParts.length > 0) {
      speechMetadata.style = styleParts.join('. ');
    }

    return await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: params.text!.trim(),
              speechMetadata: Object.keys(speechMetadata).length > 0 ? speechMetadata : undefined,
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: params.voice || 'Kore' },
          },
        },
      },
    });
  }
}

// Track quota cooldown for primary TTS model to route directly without failing requests
let primaryModelQuotaExhaustedUntil = 0;

async function synthesizeSpeechWithAutoFallback(params: SynthesisParams) {
  const PRIMARY_MODEL = 'gemini-3.8-flash-tts';
  const FALLBACK_MODEL = 'gemini-3.8-flash-lite-tts';

  // If primary model has recently exceeded its quota, route directly to the high-throughput engine
  const isPrimaryInCooldown = Date.now() < primaryModelQuotaExhaustedUntil;
  const initialModel = isPrimaryInCooldown ? FALLBACK_MODEL : PRIMARY_MODEL;

  try {
    const response = await executeGeminiTtsCall(initialModel, params);
    const rawData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (rawData) {
      return {
        rawData,
        modelUsed: initialModel,
        fallbackUsed: isPrimaryInCooldown,
      };
    }
  } catch (initialErr: unknown) {
    // If we were trying the primary model and hit rate/quota limit, switch to fallback model
    if (!isPrimaryInCooldown) {
      const { isRateLimit, isDailyQuota, retryDelaySeconds } = parseApiError(initialErr);

      if (isRateLimit) {
        // Set cooldown so subsequent requests don't repeatedly hit the exhausted endpoint
        const cooldownMs = isDailyQuota ? 60 * 60 * 1000 : retryDelaySeconds * 1000;
        primaryModelQuotaExhaustedUntil = Date.now() + cooldownMs;

        try {
          const fallbackResponse = await executeGeminiTtsCall(FALLBACK_MODEL, params);
          const rawData = fallbackResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (rawData) {
            return { rawData, modelUsed: FALLBACK_MODEL, fallbackUsed: true };
          }
        } catch (fallbackErr: unknown) {
          throw fallbackErr;
        }
      } else {
        throw initialErr;
      }
    } else {
      throw initialErr;
    }
  }

  throw new Error('No audio data received from speech synthesis model');
}

async function generateScriptWithFallback(prompt: string, systemInstruction: string) {
  const models = ['gemini-3.1-flash-lite', 'gemini-flash-latest'];
  let lastError: unknown;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.8,
        },
      });
      if (response.text) {
        return JSON.parse(response.text);
      }
    } catch (err: unknown) {
      lastError = err;
      const { isRateLimit } = parseApiError(err);
      if (!isRateLimit) {
        throw err;
      }
    }
  }

  throw lastError || new Error('Failed to generate script with available models');
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '15mb' }));

  // TTS Endpoint with Dual-Engine Fallback (gemini-3.8-flash-tts -> gemini-3.8-flash-lite-tts)
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in the server environment.',
        });
      }

      const {
        mode,
        text,
        style,
        voice,
        pitch,
        speaker1,
        speaker2,
        dialogueParts,
        autoNormalize = true,
      } = req.body;

      if (mode === 'dialogue') {
        if (!dialogueParts || !Array.isArray(dialogueParts) || dialogueParts.length === 0) {
          return res.status(400).json({ error: 'Dialogue mode requires dialogueParts array.' });
        }
      } else {
        if (!text || typeof text !== 'string' || !text.trim()) {
          return res.status(400).json({ error: 'Text prompt is required.' });
        }
      }

      const { rawData, modelUsed, fallbackUsed } = await synthesizeSpeechWithAutoFallback({
        mode,
        text,
        style,
        voice,
        pitch: typeof pitch === 'number' ? pitch : undefined,
        speaker1,
        speaker2,
        dialogueParts,
      });

      const rawBuffer: Buffer = Buffer.from(rawData, 'base64');
      const { pcm: extractedPcm, sampleRate, numChannels } = extractPcmFromBuffer(rawBuffer);

      // Step 1 & 2: Trim last 0.6s and apply smooth 0.3s fade-out before normalization/padding
      let finalPcm: Buffer = cleanTtsPcmEnding(extractedPcm, sampleRate, numChannels);

      let normalizationMeta: {
        normalized: boolean;
        originalPeakDb?: number;
        targetPeakDb?: number;
      } = { normalized: false };

      if (autoNormalize) {
        const { buffer: normBuffer, originalPeakDb } = normalizePcmBuffer(finalPcm, -1.0);
        finalPcm = normBuffer;
        normalizationMeta = {
          normalized: true,
          originalPeakDb,
          targetPeakDb: -1.0,
        };
      }

      // Step 3: Add 0.2s pure silence padding at both start and end
      finalPcm = padPcmSilence(finalPcm, 0.2, sampleRate, numChannels);

      const wavBuffer = pcmToWav(finalPcm, sampleRate, numChannels, 16);
      const duration = Number((finalPcm.length / (sampleRate * numChannels * 2)).toFixed(2));

      return res.json({
        success: true,
        audioBase64: wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        duration,
        model: modelUsed,
        fallbackUsed,
        endingCleaned: true,
        ...normalizationMeta,
      });
    } catch (err: unknown) {
      console.error('Error generating TTS:', err);
      const { isRateLimit, isDailyQuota, retryDelaySeconds } = parseApiError(err);

      if (isRateLimit) {
        const errorMsg = isDailyQuota
          ? `Gemini Free Tier daily quota (10 requests) reached. Please retry in ${retryDelaySeconds}s or configure a billing-enabled API key in Settings > Secrets for unlimited quota.`
          : `Gemini API rate limit reached. Please retry in ${retryDelaySeconds}s.`;

        return res.status(429).json({
          error: errorMsg,
          status: 'RESOURCE_EXHAUSTED',
          code: 429,
          retryDelay: retryDelaySeconds,
          isQuotaExhausted: true,
        });
      }

      const message = err instanceof Error ? err.message : 'Unknown server error while generating audio';
      return res.status(500).json({ error: message });
    }
  });

  // AI Script Assistant using gemini-3.8-flash
  app.post('/api/script-assist', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in the server environment.',
        });
      }

      const { prompt, mode, speaker1Name, speaker2Name } = req.body;

      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Prompt is required.' });
      }

      const systemInstruction =
        mode === 'dialogue'
          ? `You are an expert dialogue and script writer for realistic voice generation using Gemini 3.8 Flash TTS.
Write a natural 2-speaker conversation between ${speaker1Name || 'Alex'} and ${speaker2Name || 'Sam'}.
Incorporate natural human speech tags supported by Gemini 3.8 Flash TTS:
- Vocal bursts: <breath>, <laugh>, <gasp>, <sigh>, <chuckle>
- Backchanneling: |yeah|, |mhm|, |right|, |uh-huh|
Return JSON matching schema:
{
  "dialogue": [
    { "speaker": "${speaker1Name || 'Alex'}", "text": "...", "style": "brief tone description" },
    { "speaker": "${speaker2Name || 'Sam'}", "text": "...", "style": "brief tone description" }
  ]
}
Keep it lively, natural, 3 to 6 turns total.`
          : `You are a voice director writing speech scripts tailored for Gemini 3.8 Flash TTS.
Write engaging, natural text for text-to-speech. You can weave in vocal bursts (<breath>, <laugh>, <gasp>, <sigh>, <chuckle>) and backchanneling (|yeah|, |mhm|) where natural.
Also provide a suggested voice style description (e.g. "Warm, thoughtful podcast narrator").
Return JSON matching schema:
{
  "text": "The spoken script content",
  "suggestedStyle": "Suggested speaking style description",
  "suggestedVoice": "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr" | "Aoede"
}`;

      const parsed = await generateScriptWithFallback(prompt, systemInstruction);
      return res.json({ success: true, data: parsed });
    } catch (err: unknown) {
      const { isRateLimit, retryDelaySeconds } = parseApiError(err);
      if (isRateLimit) {
        return res.status(429).json({
          error: `Script Assistant quota/rate limit reached. Please retry in ${retryDelaySeconds}s or attach a billing key in Settings > Secrets.`,
          code: 429,
          retryDelay: retryDelaySeconds,
        });
      }

      const message = err instanceof Error ? err.message : 'Error assisting with script';
      return res.status(500).json({ error: message });
    }
  });

  // MP3 Audio Conversion Endpoint for individual task export & front-page MP3 download
  app.post('/api/convert-to-mp3', async (req: Request, res: Response) => {
    try {
      const { audioBase64, filename, bitrate, sampleRate } = req.body;
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'audioBase64 string is required.' });
      }

      const allowedBitrates = new Set(['128k', '192k', '256k', '320k']);
      const targetBitrate =
        typeof bitrate === 'string' && allowedBitrates.has(bitrate) ? bitrate : '192k';
      const allowedSampleRates = new Set([24000, 44100, 48000]);
      const targetSampleRate =
        typeof sampleRate === 'number' && allowedSampleRates.has(sampleRate)
          ? String(sampleRate)
          : '44100';

      const base64Data = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const inputWavBuffer = Buffer.from(base64Data, 'base64');

      const ffmpeg = spawn('ffmpeg', [
        '-y',
        '-i', 'pipe:0',
        '-f', 'mp3',
        '-codec:a', 'libmp3lame',
        '-b:a', targetBitrate,
        '-ar', targetSampleRate,
        'pipe:1',
      ]);

      const chunks: Buffer[] = [];
      let errorLogs = '';
      let responseSent = false;

      ffmpeg.stdout.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      ffmpeg.stderr.on('data', (data: Buffer) => {
        errorLogs += data.toString();
      });

      ffmpeg.stdin.on('error', (stdinErr: Error) => {
        console.warn('FFmpeg stdin pipe warning:', stdinErr.message);
      });

      ffmpeg.on('close', (code: number | null) => {
        if (responseSent) return;
        responseSent = true;

        if (code !== 0) {
          console.error('FFmpeg MP3 transcoding failed with exit code:', code, errorLogs);
          return res.status(500).json({ error: 'Audio MP3 conversion failed' });
        }

        const mp3Buffer = Buffer.concat(chunks);
        const mp3Base64 = mp3Buffer.toString('base64');

        const cleanFilename = filename
          ? `${filename.replace(/\.(wav|mp3)$/i, '')}.mp3`
          : 'audio.mp3';

        return res.json({
          success: true,
          mimeType: 'audio/mpeg',
          audioBase64: mp3Base64,
          filename: cleanFilename,
        });
      });

      ffmpeg.on('error', (err: Error) => {
        if (responseSent) return;
        responseSent = true;
        console.error('Failed to run FFmpeg process:', err);
        return res.status(500).json({ error: 'FFmpeg process execution failed.' });
      });

      ffmpeg.stdin.write(inputWavBuffer);
      ffmpeg.stdin.end();
    } catch (err: unknown) {
      console.error('Error during MP3 conversion endpoint:', err);
      const message = err instanceof Error ? err.message : 'Server error converting audio';
      return res.status(500).json({ error: message });
    }
  });

  // Mount Vite middleware in development or serve static files in production
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VoxCraft server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
