import React, { useEffect, useRef, useState, useMemo } from 'react';

interface CanvasAudioWaveformProps {
  audioUrl: string | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (timeSeconds: number) => void;
  height?: number;
  className?: string;
}

const BAR_COUNT = 64;

export const CanvasAudioWaveform: React.FC<CanvasAudioWaveformProps> = ({
  audioUrl,
  currentTime,
  duration,
  isPlaying,
  onSeek,
  height = 36,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  // Fallback harmonic speech envelope
  const fallbackPeaks = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < BAR_COUNT; i++) {
      const t = i / BAR_COUNT;
      const s1 = Math.sin(t * Math.PI * 5) * 0.45;
      const s2 = Math.sin(t * Math.PI * 13) * 0.28;
      const env = Math.sin(t * Math.PI) * 0.75 + 0.25;
      const raw = Math.abs(s1 + s2) * env;
      arr.push(Math.max(0.12, Math.min(0.95, raw + 0.12)));
    }
    return arr;
  }, []);

  // Extract RMS audio peaks from audioUrl using Web Audio API decodeAudioData
  useEffect(() => {
    if (!audioUrl) {
      setPeaks(fallbackPeaks);
      return;
    }

    let isMounted = true;

    const extract = async () => {
      try {
        const response = await fetch(audioUrl);
        const arrayBuffer = await response.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const tempCtx = new AudioCtx();
        const audioBuffer = await tempCtx.decodeAudioData(arrayBuffer);

        const channelData = audioBuffer.getChannelData(0);
        const totalSamples = channelData.length;
        const blockSize = Math.floor(totalSamples / BAR_COUNT);
        const extracted: number[] = [];

        let maxVal = 0.001;
        for (let i = 0; i < BAR_COUNT; i++) {
          const start = i * blockSize;
          let sum = 0;
          for (let j = 0; j < blockSize; j++) {
            const val = channelData[start + j] || 0;
            sum += val * val;
          }
          const rms = Math.sqrt(sum / blockSize);
          extracted.push(rms);
          if (rms > maxVal) maxVal = rms;
        }

        const normalized = extracted.map((val) =>
          Math.max(0.12, Math.min(0.95, val / maxVal))
        );

        if (isMounted) {
          setPeaks(normalized);
        }
        tempCtx.close().catch(() => {});
      } catch {
        if (isMounted) {
          setPeaks(fallbackPeaks);
        }
      }
    };

    extract();

    return () => {
      isMounted = false;
    };
  }, [audioUrl, fallbackPeaks]);

  // Canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Support High-DPI displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 440;
    const h = height;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);

    const activePeaks = peaks.length > 0 ? peaks : fallbackPeaks;
    const count = activePeaks.length;
    const barSpacing = w / count;
    const barWidth = Math.max(2, barSpacing * 0.58);
    const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
    const progressX = progressRatio * w;
    const centerY = h / 2;

    // Render bars
    activePeaks.forEach((peak, i) => {
      const x = i * barSpacing + (barSpacing - barWidth) / 2;
      const isPast = x <= progressX;

      // Dynamic bounce when actively playing
      const bounce = isPlaying && isPast ? 1 + Math.sin(Date.now() / 150 + i * 0.35) * 0.08 : 1;
      const barHeight = Math.max(3, peak * (h - 6) * bounce);
      const y = centerY - barHeight / 2;

      ctx.beginPath();
      const radius = barWidth / 2;

      // Draw rounded rectangle for each audio amplitude bar
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + barWidth - radius, y);
      ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + radius);
      ctx.lineTo(x + barWidth, y + barHeight - radius);
      ctx.quadraticCurveTo(x + barWidth, y + barHeight, x + barWidth - radius, y + barHeight);
      ctx.lineTo(x + radius, y + barHeight);
      ctx.quadraticCurveTo(x, y + barHeight, x, y + barHeight - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();

      if (isPast) {
        // Gradient for played audio progress
        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        grad.addColorStop(0, '#818cf8'); // indigo-400
        grad.addColorStop(0.5, '#38bdf8'); // cyan-400
        grad.addColorStop(1, '#a855f7'); // purple-500
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#27272a'; // neutral-800
      }

      ctx.fill();
    });

    // Draw Playhead needle line
    ctx.beginPath();
    ctx.moveTo(progressX, 1);
    ctx.lineTo(progressX, h - 1);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top playhead cap
    ctx.beginPath();
    ctx.arc(progressX, 3, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Bottom playhead cap
    ctx.beginPath();
    ctx.arc(progressX, h - 3, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Hover Scrubbing line
    if (hoverX !== null) {
      ctx.beginPath();
      ctx.setLineDash([2, 2]);
      ctx.moveTo(hoverX, 0);
      ctx.lineTo(hoverX, h);
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [peaks, currentTime, duration, isPlaying, height, hoverX, fallbackPeaks]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const ratio = mouseX / rect.width;
    setHoverX(mouseX);
    setHoverTime(ratio * duration);
  };

  const handleMouseLeave = () => {
    setHoverX(null);
    setHoverTime(null);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const targetSeconds = (mouseX / rect.width) * duration;
    onSeek(targetSeconds);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`relative w-full cursor-pointer select-none group ${className}`}
      style={{ height }}
      title="Click or scrub waveform to adjust playback time"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block rounded-lg"
        style={{ height }}
      />

      {/* Floating Hover Time Tooltip */}
      {hoverX !== null && hoverTime !== null && (
        <div
          className="absolute -top-7 transform -translate-x-1/2 px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-[10px] font-mono font-semibold text-cyan-300 pointer-events-none shadow-md z-10"
          style={{ left: hoverX }}
        >
          {formatTime(hoverTime)}
        </div>
      )}
    </div>
  );
};
