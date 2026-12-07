import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Scissors,
  Play,
  Pause,
  RotateCcw,
  Check,
  Save,
  Download,
  Clock,
  Sliders,
  Volume2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Info,
} from 'lucide-react';
import { AudioGeneration } from '../types/tts';
import { trimAudioBuffer } from '../utils/audioTrimmer';
import { useLanguage } from '../i18n/LanguageContext';

interface AudioTrimToolProps {
  audio: AudioGeneration;
  onSaveTrimmed: (trimmedAudio: AudioGeneration) => void;
  onCancel?: () => void;
  autoOpen?: boolean;
}

export const AudioTrimTool: React.FC<AudioTrimToolProps> = ({
  audio,
  onSaveTrimmed,
  onCancel,
}) => {
  const { t } = useLanguage();
  const [totalDuration, setTotalDuration] = useState<number>(audio.duration || 5);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(audio.duration || 5);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [loopPreview, setLoopPreview] = useState<boolean>(false);
  const [autoNormalize, setAutoNormalize] = useState<boolean>(true);
  const [peaks, setPeaks] = useState<number[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<'start' | 'end' | null>(null);

  // Load actual duration and extract waveform peaks from audio
  useEffect(() => {
    let isMounted = true;
    const tempAudio = new Audio(audio.audioUrl);

    tempAudio.onloadedmetadata = () => {
      if (!isMounted) return;
      const dur = tempAudio.duration || audio.duration || 5;
      setTotalDuration(dur);
      setStartTime(0);
      setEndTime(dur);
    };

    // Extract peaks using Web Audio API
    const extractPeaks = async () => {
      try {
        const response = await fetch(audio.audioUrl);
        const arrayBuffer = await response.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuffer);

        if (!isMounted) {
          ctx.close().catch(() => {});
          return;
        }

        const dur = decoded.duration;
        setTotalDuration(dur);
        setStartTime(0);
        setEndTime(dur);

        const channel = decoded.getChannelData(0);
        const numBars = 96;
        const blockSize = Math.floor(channel.length / numBars);
        const peakList: number[] = [];

        let maxVal = 0.001;
        for (let i = 0; i < numBars; i++) {
          let sum = 0;
          const start = i * blockSize;
          for (let j = 0; j < blockSize; j++) {
            const val = channel[start + j] || 0;
            sum += val * val;
          }
          const rms = Math.sqrt(sum / blockSize);
          peakList.push(rms);
          if (rms > maxVal) maxVal = rms;
        }

        const normalized = peakList.map((p) => Math.max(0.12, Math.min(0.95, p / maxVal)));
        setPeaks(normalized);
        ctx.close().catch(() => {});
      } catch {
        // Fallback synthetic envelope
        const fakePeaks: number[] = [];
        for (let i = 0; i < 96; i++) {
          const t = i / 96;
          const s = Math.sin(t * Math.PI * 4) * 0.4 + Math.sin(t * Math.PI * 9) * 0.3;
          fakePeaks.push(Math.max(0.15, Math.min(0.9, Math.abs(s) + 0.15)));
        }
        if (isMounted) setPeaks(fakePeaks);
      }
    };

    extractPeaks();

    return () => {
      isMounted = false;
      tempAudio.pause();
    };
  }, [audio.audioUrl, audio.duration]);

  // Handle audio playback loop within trim boundaries
  useEffect(() => {
    const audioElement = audioRef.current;
    if (!audioElement) return;

    const handleTimeUpdate = () => {
      const cur = audioElement.currentTime;
      setCurrentTime(cur);

      // Stop or loop when end marker is reached
      if (cur >= endTime) {
        if (loopPreview) {
          audioElement.currentTime = startTime;
          audioElement.play().catch(() => setIsPlaying(false));
        } else {
          audioElement.pause();
          setIsPlaying(false);
          audioElement.currentTime = startTime;
          setCurrentTime(startTime);
        }
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      audioElement.currentTime = startTime;
      setCurrentTime(startTime);
    };

    audioElement.addEventListener('timeupdate', handleTimeUpdate);
    audioElement.addEventListener('ended', handleEnded);

    return () => {
      audioElement.removeEventListener('timeupdate', handleTimeUpdate);
      audioElement.removeEventListener('ended', handleEnded);
    };
  }, [startTime, endTime, loopPreview]);

  // Toggle trimmed playback
  const handleTogglePlay = () => {
    const audioElement = audioRef.current;
    if (!audioElement) return;

    if (isPlaying) {
      audioElement.pause();
      setIsPlaying(false);
    } else {
      if (audioElement.currentTime < startTime || audioElement.currentTime >= endTime) {
        audioElement.currentTime = startTime;
      }
      audioElement
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  // Play full original audio from 0
  const handlePlayFull = () => {
    const audioElement = audioRef.current;
    if (!audioElement) return;
    audioElement.currentTime = 0;
    audioElement
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  // Render interactive waveform with start/end dimming & handles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const dur = Math.max(0.1, totalDuration);
    const startX = (startTime / dur) * width;
    const endX = (endTime / dur) * width;
    const curX = (currentTime / dur) * width;

    // Draw background grid lines
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Draw bars
    const numBars = peaks.length;
    const barWidth = Math.max(2, (width / numBars) * 0.65);
    const spacing = width / numBars;
    const centerY = height / 2;

    peaks.forEach((peak, i) => {
      const x = i * spacing + (spacing - barWidth) / 2;
      const barHeight = peak * (height - 8);
      const y = centerY - barHeight / 2;
      const isInside = x >= startX && x <= endX;

      if (isInside) {
        const isPastPlayhead = x <= curX;
        ctx.fillStyle = isPastPlayhead ? '#38bdf8' : '#818cf8';
      } else {
        ctx.fillStyle = '#27272a'; // Dimmed outside region
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1.5);
      ctx.fill();
    });

    // Draw shaded inactive regions
    ctx.fillStyle = 'rgba(9, 9, 11, 0.68)';
    // Left inactive
    if (startX > 0) {
      ctx.fillRect(0, 0, startX, height);
    }
    // Right inactive
    if (endX < width) {
      ctx.fillRect(endX, 0, width - endX, height);
    }

    // Draw active trim boundary frame
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2;
    ctx.strokeRect(startX, 1, Math.max(1, endX - startX), height - 2);

    // Start handle
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX - 2, 0, 4, height);

    // End handle
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(endX - 2, 0, 4, height);

    // Current playhead line
    if (curX >= 0 && curX <= width) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(curX, 0);
      ctx.lineTo(curX, height);
      ctx.stroke();

      // Top dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(curX, 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [peaks, totalDuration, startTime, endTime, currentTime]);

  // Dragging logic for start and end handles
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || totalDuration <= 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickRatio = clickX / rect.width;
    const clickTime = clickRatio * totalDuration;

    const distToStart = Math.abs(clickTime - startTime);
    const distToEnd = Math.abs(clickTime - endTime);

    if (distToStart < 0.4 || clickTime < startTime) {
      isDraggingRef.current = 'start';
      setStartTime(Math.max(0, Math.min(clickTime, endTime - 0.1)));
    } else if (distToEnd < 0.4 || clickTime > endTime) {
      isDraggingRef.current = 'end';
      setEndTime(Math.max(startTime + 0.1, Math.min(clickTime, totalDuration)));
    } else {
      // Seek within trim region
      if (audioRef.current) {
        audioRef.current.currentTime = clickTime;
        setCurrentTime(clickTime);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || !canvasRef.current || totalDuration <= 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const targetTime = (mouseX / rect.width) * totalDuration;

    if (isDraggingRef.current === 'start') {
      const newStart = Math.max(0, Math.min(targetTime, endTime - 0.1));
      setStartTime(Number(newStart.toFixed(2)));
    } else if (isDraggingRef.current === 'end') {
      const newEnd = Math.max(startTime + 0.1, Math.min(targetTime, totalDuration));
      setEndTime(Number(newEnd.toFixed(2)));
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = null;
  };

  // Nudge helpers
  const nudgeStart = (delta: number) => {
    setStartTime((prev) => {
      const next = Math.max(0, Math.min(prev + delta, endTime - 0.1));
      return Number(next.toFixed(2));
    });
  };

  const nudgeEnd = (delta: number) => {
    setEndTime((prev) => {
      const next = Math.max(startTime + 0.1, Math.min(prev + delta, totalDuration));
      return Number(next.toFixed(2));
    });
  };

  const handleReset = () => {
    setStartTime(0);
    setEndTime(totalDuration);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
    }
  };

  // Perform trimming and save to history
  const handleCommitTrim = async () => {
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const trimmedResult = await trimAudioBuffer(audio.audioUrl, startTime, endTime, autoNormalize);

      const trimmedAudioItem: AudioGeneration = {
        ...audio,
        id: `gen-trimmed-${Date.now()}`,
        title: `${audio.title} (Trimmed)`,
        audioUrl: trimmedResult.url,
        duration: Number(trimmedResult.duration.toFixed(2)),
        createdAt: Date.now(),
        normalized: trimmedResult.normalized,
        targetPeakDb: trimmedResult.normalized ? -1.0 : undefined,
        endingCleaned: true,
      };

      onSaveTrimmed(trimmedAudioItem);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2400);
    } catch (err) {
      console.warn('Trim commit error', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const trimmedSpan = Math.max(0.01, endTime - startTime);

  return (
    <div className="p-4.5 rounded-2xl bg-neutral-900 border border-indigo-500/40 shadow-2xl space-y-4 animate-in fade-in duration-200">
      <audio ref={audioRef} src={audio.audioUrl} preload="auto" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Scissors className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-neutral-100 flex items-center gap-2">
              <span>{t.trimmerTitle}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                {t.trimmerBadge}
              </span>
            </h4>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              {t.trimmerDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-neutral-400 hover:text-white px-2.5 py-1 rounded-lg hover:bg-neutral-800 transition-colors"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Interactive Visualizer Trimmer Track */}
      <div
        ref={containerRef}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="space-y-1.5"
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400 px-0.5">
          <span className="text-cyan-400">{t.trimmerStartLabel}: {startTime.toFixed(2)}s</span>
          <span className="text-indigo-300 font-semibold">
            {t.trimmerDurationLabel}: {trimmedSpan.toFixed(2)}s / {totalDuration.toFixed(2)}s
          </span>
          <span className="text-purple-400">{t.trimmerEndLabel}: {endTime.toFixed(2)}s</span>
        </div>

        <div className="relative h-20 w-full rounded-xl bg-neutral-950 border border-neutral-800 overflow-hidden cursor-crosshair group shadow-inner">
          <canvas
            ref={canvasRef}
            width={720}
            height={80}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            className="w-full h-full block"
          />

          {/* Time markers floating labels */}
          <div
            className="absolute top-1 transform -translate-x-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-800 text-[10px] font-mono text-cyan-300 shadow"
            style={{
              left: `${Math.max(4, Math.min(96, (startTime / totalDuration) * 100))}%`,
            }}
          >
            {startTime.toFixed(2)}s
          </div>

          <div
            className="absolute top-1 transform -translate-x-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-purple-950 border border-purple-800 text-[10px] font-mono text-purple-300 shadow"
            style={{
              left: `${Math.max(4, Math.min(96, (endTime / totalDuration) * 100))}%`,
            }}
          >
            {endTime.toFixed(2)}s
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 px-1">
          <span>0.00s</span>
          <span>{t.trimmerScrubHint}</span>
          <span>{totalDuration.toFixed(2)}s</span>
        </div>
      </div>

      {/* Timestamp Inputs & Nudge Steppers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {/* Start Point Controller */}
        <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{t.trimmerStartLabel}</span>
            </span>
            <span className="text-[11px] font-mono text-neutral-400">
              {startTime.toFixed(2)}s
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(0.1, endTime - 0.1)}
              step={0.05}
              value={startTime}
              onChange={(e) => setStartTime(Number(e.target.value))}
              className="flex-1 accent-cyan-500 cursor-pointer h-1.5 bg-neutral-800 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between gap-1 pt-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => nudgeStart(-0.2)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Subtract 0.2s"
              >
                -0.2s
              </button>
              <button
                type="button"
                onClick={() => nudgeStart(-0.05)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Subtract 0.05s"
              >
                -0.05s
              </button>
              <button
                type="button"
                onClick={() => nudgeStart(0.05)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Add 0.05s"
              >
                +0.05s
              </button>
              <button
                type="button"
                onClick={() => nudgeStart(0.2)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Add 0.2s"
              >
                +0.2s
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStartTime(0)}
              className="text-[10px] text-neutral-400 hover:text-white transition-colors"
            >
              {t.trimmerZeroStart}
            </button>
          </div>
        </div>

        {/* End Point Controller */}
        <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{t.trimmerEndLabel}</span>
            </span>
            <span className="text-[11px] font-mono text-neutral-400">
              {endTime.toFixed(2)}s
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="range"
              min={Math.min(totalDuration, startTime + 0.1)}
              max={totalDuration}
              step={0.05}
              value={endTime}
              onChange={(e) => setEndTime(Number(e.target.value))}
              className="flex-1 accent-purple-500 cursor-pointer h-1.5 bg-neutral-800 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between gap-1 pt-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => nudgeEnd(-0.2)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Subtract 0.2s"
              >
                -0.2s
              </button>
              <button
                type="button"
                onClick={() => nudgeEnd(-0.05)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Subtract 0.05s"
              >
                -0.05s
              </button>
              <button
                type="button"
                onClick={() => nudgeEnd(0.05)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Add 0.05s"
              >
                +0.05s
              </button>
              <button
                type="button"
                onClick={() => nudgeEnd(0.2)}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-300 transition-colors"
                title="Add 0.2s"
              >
                +0.2s
              </button>
            </div>

            <button
              type="button"
              onClick={() => setEndTime(totalDuration)}
              className="text-[10px] text-neutral-400 hover:text-white transition-colors"
            >
              {t.trimmerMaxEnd}
            </button>
          </div>
        </div>
      </div>

      {/* Action Controls & Preview Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          {/* Preview Play/Pause button */}
          <button
            type="button"
            onClick={handleTogglePlay}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-950/40 transition-all active:scale-95"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>{t.trimmerPauseAudition}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t.trimmerAudition}</span>
              </>
            )}
          </button>

          {/* Loop toggle */}
          <button
            type="button"
            onClick={() => setLoopPreview(!loopPreview)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
              loopPreview
                ? 'bg-indigo-950/70 border-indigo-500 text-indigo-300'
                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
            }`}
            title="Loop preview indefinitely"
          >
            {loopPreview ? t.trimmerLoopOn : t.trimmerLoopOff}
          </button>

          {/* Reset button */}
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 border border-neutral-800 text-xs font-medium transition-colors"
            title="Reset markers to full duration"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.trimmerReset}</span>
          </button>

          {/* Auto-Normalize toggle in Trimmer */}
          <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 cursor-pointer select-none text-xs text-neutral-300 transition-colors">
            <input
              type="checkbox"
              checked={autoNormalize}
              onChange={(e) => setAutoNormalize(e.target.checked)}
              className="accent-indigo-500 rounded w-3.5 h-3.5 cursor-pointer"
            />
            <span className="flex items-center gap-1 font-medium">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t.trimmerAutoNormalize}</span>
            </span>
          </label>
        </div>

        {/* Commit / Save to History CTA */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCommitTrim}
            disabled={isProcessing}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-lg transition-all active:scale-95 ${
              savedSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-indigo-950/40'
            }`}
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>{t.trimmerSavedSuccess}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t.trimmerSaveHistory}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
