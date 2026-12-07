import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';

interface D3StudioWaveformProps {
  audioUrl: string | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (timeSeconds: number) => void;
  height?: number;
  className?: string;
}

const DEFAULT_PEAKS_COUNT = 72;

export const D3StudioWaveform: React.FC<D3StudioWaveformProps> = ({
  audioUrl,
  currentTime,
  duration,
  isPlaying,
  onSeek,
  height = 36,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(440);

  // Generate fallback speech-like envelope
  const fallbackPeaks = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < DEFAULT_PEAKS_COUNT; i++) {
      // Harmonic voice syllables modulation
      const t = i / DEFAULT_PEAKS_COUNT;
      const syllable1 = Math.sin(t * Math.PI * 6) * 0.4;
      const syllable2 = Math.sin(t * Math.PI * 14) * 0.25;
      const envelope = Math.sin(t * Math.PI) * 0.7 + 0.3;
      const raw = Math.abs(syllable1 + syllable2) * envelope;
      // Ensure audible baseline height
      arr.push(Math.max(0.12, Math.min(0.95, raw + 0.1)));
    }
    return arr;
  }, []);

  // Extract actual audio buffer peaks from audioUrl using Web Audio API
  useEffect(() => {
    if (!audioUrl) {
      setPeaks(fallbackPeaks);
      return;
    }

    let isMounted = true;

    const extractPeaks = async () => {
      try {
        const response = await fetch(audioUrl);
        const arrayBuffer = await response.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const tempCtx = new AudioCtx();
        const audioBuffer = await tempCtx.decodeAudioData(arrayBuffer);

        const channelData = audioBuffer.getChannelData(0);
        const totalSamples = channelData.length;
        const blockSize = Math.floor(totalSamples / DEFAULT_PEAKS_COUNT);
        const extracted: number[] = [];

        let maxVal = 0.001;
        for (let i = 0; i < DEFAULT_PEAKS_COUNT; i++) {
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

        // Normalize
        const normalized = extracted.map((val) =>
          Math.max(0.12, Math.min(0.95, val / maxVal))
        );

        if (isMounted) {
          setPeaks(normalized);
        }
        tempCtx.close().catch(() => {});
      } catch (err) {
        // Fallback to synthetic peaks if decoding fails (e.g. cross-origin)
        if (isMounted) {
          setPeaks(fallbackPeaks);
        }
      }
    };

    extractPeaks();

    return () => {
      isMounted = false;
    };
  }, [audioUrl, fallbackPeaks]);

  // Monitor container width dynamically
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth || 440);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // D3 Rendering & Real-Time Waveform Animation
  useEffect(() => {
    const svgElem = svgRef.current;
    if (!svgElem || peaks.length === 0) return;

    const svg = d3.select(svgElem);
    const width = containerWidth;
    const h = height;
    const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
    const progressX = progress * width;

    svg.attr('viewBox', `0 0 ${width} ${h}`);
    svg.selectAll('*').remove();

    // Defs & Gradients
    const defs = svg.append('defs');

    // Played active gradient: cyan to indigo
    const activeGrad = defs
      .append('linearGradient')
      .attr('id', 'active-wave-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '0%');
    activeGrad.append('stop').attr('offset', '0%').attr('stop-color', '#22d3ee');
    activeGrad.append('stop').attr('offset', '100%').attr('stop-color', '#818cf8');

    // Glow filter for playhead and active peaks
    const filter = defs
      .append('filter')
      .attr('id', 'playhead-glow')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');
    filter
      .append('feDropShadow')
      .attr('dx', '0')
      .attr('dy', '0')
      .attr('stdDeviation', '2')
      .attr('flood-color', '#38bdf8')
      .attr('flood-opacity', '0.7');

    const numBars = peaks.length;
    const barWidth = Math.max(2, (width / numBars) * 0.58);
    const barSpacing = width / numBars;
    const centerY = h / 2;

    const g = svg.append('g').attr('class', 'waveform-bars');

    // Render bars
    peaks.forEach((peakVal, i) => {
      const x = i * barSpacing + (barSpacing - barWidth) / 2;
      const isPast = x <= progressX;

      // When playing, add subtle dynamic harmonic bounce
      const dynamicMultiplier = isPlaying && isPast ? 1 + Math.sin(Date.now() / 140 + i * 0.3) * 0.08 : 1;
      const barHeight = Math.max(3, peakVal * (h - 4) * dynamicMultiplier);
      const y = centerY - barHeight / 2;

      g.append('rect')
        .attr('x', x)
        .attr('y', y)
        .attr('width', barWidth)
        .attr('height', barHeight)
        .attr('rx', barWidth / 2)
        .attr('ry', barWidth / 2)
        .attr('fill', isPast ? 'url(#active-wave-grad)' : '#27272a')
        .attr('opacity', isPast ? 1 : 0.75)
        .attr('class', 'transition-all duration-75');
    });

    // Playhead Needle
    const playheadGroup = svg.append('g').attr('class', 'playhead-indicator');

    // Vertical line
    playheadGroup
      .append('line')
      .attr('x1', progressX)
      .attr('x2', progressX)
      .attr('y1', 1)
      .attr('y2', h - 1)
      .attr('stroke', '#38bdf8')
      .attr('stroke-width', 1.5)
      .attr('filter', 'url(#playhead-glow)');

    // Top playhead cap
    playheadGroup
      .append('circle')
      .attr('cx', progressX)
      .attr('cy', 3)
      .attr('r', 2.5)
      .attr('fill', '#ffffff')
      .attr('filter', 'url(#playhead-glow)');

    // Bottom playhead cap
    playheadGroup
      .append('circle')
      .attr('cx', progressX)
      .attr('cy', h - 3)
      .attr('r', 2.5)
      .attr('fill', '#ffffff')
      .attr('filter', 'url(#playhead-glow)');

    // Hover Scrubbing Needle if mouse is hovering
    if (hoverX !== null) {
      svg
        .append('line')
        .attr('x1', hoverX)
        .attr('x2', hoverX)
        .attr('y1', 0)
        .attr('y2', h)
        .attr('stroke', '#a5b4fc')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '2,2')
        .attr('opacity', 0.85);
    }
  }, [peaks, currentTime, duration, isPlaying, containerWidth, height, hoverX]);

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
      title="Click or drag to scrub position"
    >
      <svg
        ref={svgRef}
        className="w-full h-full block overflow-visible"
        style={{ filter: isPlaying ? 'drop-shadow(0 0 6px rgba(99,102,241,0.25))' : 'none' }}
      />

      {/* Floating Hover Time Tooltip */}
      {hoverX !== null && hoverTime !== null && (
        <div
          className="absolute -top-7 transform -translate-x-1/2 px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-[10px] font-mono font-semibold text-cyan-300 pointer-events-none shadow-md"
          style={{ left: hoverX }}
        >
          {formatTime(hoverTime)}
        </div>
      )}
    </div>
  );
};
