import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Gauge,
  Sparkles,
  Loader2,
  FileAudio,
  AlertCircle,
} from 'lucide-react';
import { AudioGeneration } from '../types/tts';
import { CanvasAudioWaveform } from './CanvasAudioWaveform';
import { audioUrlToBase64, cleanAudioEndingUrl } from '../utils/audioCleaner';

interface AudioPlayerBarProps {
  currentTrack: AudioGeneration | null;
  onClearTrack?: () => void;
  onTrackCleaned?: (trackId: string, cleanedUrl: string, cleanedDuration: number) => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  currentTrack,
  onTrackCleaned,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState<boolean>(false);

  // Cleaned audio state (never play or download raw uncleaned audio)
  const [cleanedAudioUrl, setCleanedAudioUrl] = useState<string | null>(null);
  const [isCleaningAudio, setIsCleaningAudio] = useState<boolean>(false);

  // MP3 conversion & download state
  const [isConvertingMp3, setIsConvertingMp3] = useState<boolean>(false);
  const [mp3Error, setMp3Error] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Clean legacy/uncleaned tracks before loading into <audio> element, play only cleaned audio
  useEffect(() => {
    let cancelled = false;
    setMp3Error(null);
    setIsPlaying(false);
    setCurrentTime(0);

    if (!currentTrack) {
      setCleanedAudioUrl(null);
      setIsCleaningAudio(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      return;
    }

    const loadAndPlayCleaned = (playableUrl: string, playableDuration: number) => {
      if (cancelled || !audioRef.current) return;
      setCleanedAudioUrl(playableUrl);
      setDuration(playableDuration);

      audioRef.current.src = playableUrl;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.load();

      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (!cancelled) setIsPlaying(true);
          })
          .catch(() => {
            if (!cancelled) setIsPlaying(false);
          });
      }
    };

    if (currentTrack.endingCleaned) {
      setIsCleaningAudio(false);
      loadAndPlayCleaned(currentTrack.audioUrl, currentTrack.duration || 0);
    } else {
      // Legacy track loaded from storage without server ending cleanup -> clean client-side first
      setIsCleaningAudio(true);
      setCleanedAudioUrl(null);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }

      cleanAudioEndingUrl(currentTrack.audioUrl)
        .then(({ url, duration: cleanedDuration }) => {
          if (cancelled) return;
          setIsCleaningAudio(false);
          onTrackCleaned?.(currentTrack.id, url, cleanedDuration);
          loadAndPlayCleaned(url, cleanedDuration);
        })
        .catch((err) => {
          console.warn('Client audio ending cleanup fallback failed:', err);
          if (cancelled) return;
          setIsCleaningAudio(false);
          loadAndPlayCleaned(currentTrack.audioUrl, currentTrack.duration || 0);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.audioUrl, currentTrack?.endingCleaned]);

  // Audio Context & Analyser Setup
  const setupAudioContext = () => {
    if (!audioRef.current || audioCtxRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;

      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceNodeRef.current = source;
    } catch (e) {
      console.warn('AudioContext setup skipped or restricted by browser:', e);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current || !currentTrack || isCleaningAudio || !cleanedAudioUrl) return;
    setupAudioContext();

    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    setCurrentTime(audioRef.current.currentTime);
    if (!duration && audioRef.current.duration) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    setDuration(audioRef.current.duration || currentTrack?.duration || 0);
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  const handleSeek = (newTime: number) => {
    if (!audioRef.current || !duration) return;
    const clampedTime = Math.max(0, Math.min(duration, newTime));
    audioRef.current.currentTime = clampedTime;
    setCurrentTime(clampedTime);
  };

  const handleSkip = (seconds: number) => {
    if (!audioRef.current) return;
    const newTime = Math.max(0, Math.min(duration, audioRef.current.currentTime + seconds));
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
    if (val === 0) setIsMuted(true);
    else if (isMuted) setIsMuted(false);
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 1;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    setShowSpeedMenu(false);
  };

  const downloadWav = () => {
    if (!currentTrack || isCleaningAudio) return;
    const targetUrl = cleanedAudioUrl || currentTrack.audioUrl;
    const a = document.createElement('a');
    a.href = targetUrl;
    const cleanTitle = (currentTrack.title || 'gemini_tts').toLowerCase().replace(/[^a-z0-9]/g, '_');
    a.download = `${cleanTitle}_${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  /**
   * One-click mobile & desktop MP3 download:
   * 1. Takes cleaned audio (after glitch fix)
   * 2. Converts to MP3, 128kbps, 44100Hz via server FFmpeg
   * 3. Downloads automatically as Sidharth-Audio.mp3
   */
  const handleDownloadMp3 = async () => {
    if (!currentTrack || isConvertingMp3 || isCleaningAudio) return;

    setIsConvertingMp3(true);
    setMp3Error(null);

    try {
      let sourceUrl = cleanedAudioUrl;
      if (!sourceUrl) {
        if (currentTrack.endingCleaned) {
          sourceUrl = currentTrack.audioUrl;
        } else {
          const cleaned = await cleanAudioEndingUrl(currentTrack.audioUrl);
          sourceUrl = cleaned.url;
          setCleanedAudioUrl(cleaned.url);
          onTrackCleaned?.(currentTrack.id, cleaned.url, cleaned.duration);
        }
      }

      const base64Audio = await audioUrlToBase64(sourceUrl);

      const response = await fetch('/api/convert-to-mp3', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64Audio,
          filename: 'Sidharth-Audio.mp3',
          bitrate: '128k',
          sampleRate: 44100,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.audioBase64) {
        throw new Error(data.error || 'MP3 conversion failed');
      }

      // Build binary Blob for reliable one-click download across desktop & mobile browsers
      const binaryStr = atob(data.audioBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const mp3Blob = new Blob([bytes], { type: 'audio/mpeg' });
      const blobUrl = URL.createObjectURL(mp3Blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'Sidharth-Audio.mp3';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
      }, 10000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'MP3 conversion failed';
      setMp3Error(msg);
    } finally {
      setIsConvertingMp3(false);
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!currentTrack) {
    return (
      <div className="border-t border-neutral-800 bg-neutral-900/80 backdrop-blur-md px-4 sm:px-6 py-4 space-y-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-neutral-400 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-neutral-800 flex items-center justify-center text-neutral-500">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="font-medium text-neutral-300">Studio Master Output</p>
              <p className="text-xs text-neutral-500">
                Ready to synthesize speech with Gemini 3.8 Flash TTS
              </p>
            </div>
          </div>
          <div className="text-xs text-neutral-500 font-mono hidden sm:block">
            24.0 kHz · 16-bit PCM
          </div>
        </div>

        {/* Big Download MP3 Button Below Audio Player (Idle / Ready State) */}
        <div className="max-w-7xl mx-auto pt-2 border-t border-neutral-800/70">
          <button
            type="button"
            disabled
            className="w-full min-h-[52px] py-3.5 px-6 rounded-xl bg-neutral-800/80 border border-neutral-700/60 text-neutral-400 font-bold text-base sm:text-lg flex items-center justify-center gap-3 opacity-60 cursor-not-allowed touch-manipulation"
          >
            <Download className="w-5 h-5" />
            <span>Download MP3</span>
            <span className="hidden sm:inline text-xs font-mono font-normal text-neutral-500">
              (Generate audio first · 128kbps · 44100Hz)
            </span>
          </button>
        </div>
      </div>
    );
  }

  const effectiveAudioUrl = cleanedAudioUrl || currentTrack.audioUrl;

  return (
    <div className="border-t border-neutral-800 bg-neutral-950/95 backdrop-blur-xl px-4 sm:px-6 py-3.5 sticky bottom-0 z-50 shadow-2xl">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleAudioEnded}
      />

      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
        {/* Track Info */}
        <div className="flex items-center gap-3 w-full md:w-1/4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-400 font-semibold shadow-inner">
            {currentTrack.mode === 'dialogue' ? '2P' : currentTrack.voice?.charAt(0) || 'V'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-neutral-100 truncate">
                {currentTrack.title}
              </h4>
            </div>
            <p className="text-xs text-neutral-400 truncate">
              {currentTrack.mode === 'dialogue'
                ? `${currentTrack.speaker1?.name} & ${currentTrack.speaker2?.name}`
                : `Voice: ${currentTrack.voice || 'Kore'}`}
              {currentTrack.style ? ` · ${currentTrack.style}` : ''}
            </p>
          </div>
        </div>

        {/* Center Controls & Waveform */}
        <div className="flex flex-col items-center gap-2 w-full md:w-2/4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleSkip(-5)}
              disabled={isCleaningAudio}
              className="p-1.5 text-neutral-400 hover:text-neutral-200 disabled:opacity-40 transition-colors"
              title="Rewind 5s"
              aria-label="Rewind 5s"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlay}
              disabled={isCleaningAudio || !cleanedAudioUrl}
              className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 transition-transform active:scale-95"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isCleaningAudio ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-white" />
              ) : (
                <Play className="w-4 h-4 fill-white translate-x-0.5" />
              )}
            </button>

            <span className="text-xs font-mono text-neutral-400 min-w-[70px] text-center tabular-nums">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          {/* Interactive Lightweight Canvas-Based Studio Waveform Bar */}
          <div className="w-full relative px-0.5">
            <CanvasAudioWaveform
              audioUrl={effectiveAudioUrl}
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying}
              onSeek={handleSeek}
              height={36}
            />
          </div>
        </div>

        {/* Right Tools (Speed, Volume, WAV Download) */}
        <div className="flex items-center justify-between sm:justify-end gap-3 w-full md:w-1/4">
          {/* Playback Speed */}
          <div className="relative">
            <button
              onClick={() => setShowSpeedMenu(!showSpeedMenu)}
              className="flex items-center gap-1 text-xs font-mono text-neutral-400 hover:text-neutral-200 px-2 py-1 rounded bg-neutral-900 border border-neutral-800 transition-colors"
              title="Playback Speed"
            >
              <Gauge className="w-3.5 h-3.5 text-indigo-400" />
              <span>{playbackRate}x</span>
            </button>

            {showSpeedMenu && (
              <div className="absolute right-0 bottom-full mb-2 bg-neutral-900 border border-neutral-800 rounded-lg shadow-xl p-1 z-50 flex flex-col gap-0.5 min-w-[70px]">
                {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => changePlaybackRate(rate)}
                    className={`text-xs px-2.5 py-1 rounded text-left transition-colors ${
                      playbackRate === rate
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Volume Control */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              className="p-1 text-neutral-400 hover:text-neutral-200 transition-colors"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-neutral-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-neutral-300" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="w-16 h-1 accent-indigo-500 bg-neutral-800 rounded-lg cursor-pointer"
              title="Volume"
            />
          </div>

          {/* Secondary WAV Download Button */}
          <button
            onClick={downloadWav}
            disabled={isCleaningAudio}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 text-neutral-200 text-xs font-medium transition-colors border border-neutral-700/60 shadow-sm"
            title="Download Master WAV Audio"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden lg:inline">Download</span>
            <span className="text-[10px] text-neutral-400 font-mono">WAV</span>
          </button>
        </div>
      </div>

      {/* Big Download MP3 Button Directly Below the Audio Player */}
      <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-neutral-800/80 space-y-2">
        {mp3Error && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-950/70 border border-red-800/80 text-xs text-red-200">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>{mp3Error}</span>
            </span>
            <button
              type="button"
              onClick={() => setMp3Error(null)}
              className="text-red-300 hover:text-white font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleDownloadMp3}
          disabled={isConvertingMp3 || isCleaningAudio}
          className="w-full min-h-[52px] sm:min-h-[56px] py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:via-teal-400 hover:to-cyan-400 disabled:opacity-75 disabled:cursor-wait text-neutral-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-3 shadow-xl shadow-emerald-500/20 transition-all active:scale-[0.99] touch-manipulation cursor-pointer"
        >
          {isConvertingMp3 ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>MP3 ban raha hai...</span>
            </>
          ) : isCleaningAudio ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>Cleaning audio...</span>
            </>
          ) : (
            <>
              <FileAudio className="w-5 h-5 shrink-0" />
              <span>Download MP3</span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-950/20 text-neutral-950 text-xs font-mono font-bold">
                Sidharth-Audio.mp3 · 128kbps · 44100Hz
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
