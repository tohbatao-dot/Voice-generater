import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Activity,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Info,
  Layers,
  Music,
  Maximize2,
} from 'lucide-react';
import {
  PitchAnalysisResult,
  PitchPoint,
  analyzeAudioF0FromUrl,
  hzToNoteName,
} from '../utils/pitchTracker';

interface F0ContourVisualizerProps {
  audioUrl: string | null;
  title?: string;
  voiceName?: string;
  onSeekAudio?: (timeSeconds: number) => void;
}

export const F0ContourVisualizer: React.FC<F0ContourVisualizerProps> = ({
  audioUrl,
  title,
  voiceName,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);

  const [analysis, setAnalysis] = useState<PitchAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);

  // Chart view preferences
  const [showEnergy, setShowEnergy] = useState<boolean>(true);
  const [showVocalBands, setShowVocalBands] = useState<boolean>(true);
  const [unitMode, setUnitMode] = useState<'hz' | 'notes'>('hz');

  // Hover state
  const [hoveredPoint, setHoveredPoint] = useState<PitchPoint | null>(null);

  // Analyze audio when URL changes
  useEffect(() => {
    if (!audioUrl) {
      setAnalysis(null);
      return;
    }

    let isMounted = true;
    setIsAnalyzing(true);
    setError(null);

    analyzeAudioF0FromUrl(audioUrl)
      .then((res) => {
        if (isMounted) {
          setAnalysis(res);
          setIsAnalyzing(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Failed to extract pitch contour from audio.');
          setIsAnalyzing(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [audioUrl]);

  // Sync internal audio player for preview
  useEffect(() => {
    if (audioElemRef.current && audioUrl) {
      audioElemRef.current.src = audioUrl;
      audioElemRef.current.load();
      setIsPlaying(false);
      setCurrentTime(0);
    }
  }, [audioUrl]);

  const togglePlayback = () => {
    const audio = audioElemRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleTimeUpdate = () => {
    if (audioElemRef.current) {
      setCurrentTime(audioElemRef.current.currentTime);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  // Render D3 Pitch Chart
  useEffect(() => {
    if (!analysis || !svgRef.current || !containerRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const containerWidth = containerRef.current.clientWidth || 700;
    const width = Math.max(480, containerWidth);
    const height = 280;
    const margin = { top: 25, right: 55, bottom: 35, left: 55 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', '100%');

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const points = analysis.points;
    const duration = analysis.duration || 1;

    // X-Scale: Time in seconds
    const xScale = d3.scaleLinear().domain([0, duration]).range([0, innerWidth]);

    // Y-Scale: Pitch in Hz
    const voicedPoints = points.filter((p) => p.f0 !== null && p.f0 > 0);
    const minPitch = voicedPoints.length > 0 ? d3.min(voicedPoints, (d) => d.f0!)! : 80;
    const maxPitch = voicedPoints.length > 0 ? d3.max(voicedPoints, (d) => d.f0!)! : 350;

    const yMin = Math.max(50, Math.floor((minPitch - 20) / 20) * 20);
    const yMax = Math.min(600, Math.ceil((maxPitch + 30) / 20) * 20);

    const yScale = d3.scaleLinear().domain([yMin, yMax]).range([innerHeight, 0]);

    // Energy Scale (for bottom envelope)
    const energyScale = d3
      .scaleLinear()
      .domain([0, 0.4])
      .range([innerHeight, innerHeight - 45])
      .clamp(true);

    // Definitions (Gradients & Glow filters)
    const defs = svg.append('defs');

    // Pitch Line Gradient
    const pitchGradient = defs
      .append('linearGradient')
      .attr('id', 'pitch-line-gradient')
      .attr('gradientUnits', 'userSpaceOnUse')
      .attr('x1', 0)
      .attr('y1', innerHeight)
      .attr('x2', 0)
      .attr('y2', 0);

    pitchGradient
      .append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#06b6d4'); // Cyan 500
    pitchGradient
      .append('stop')
      .attr('offset', '50%')
      .attr('stop-color', '#6366f1'); // Indigo 500
    pitchGradient
      .append('stop')
      .attr('offset', '100%')
      .attr('stop-color', '#f59e0b'); // Amber 500

    // Energy Area Gradient
    const energyGradient = defs
      .append('linearGradient')
      .attr('id', 'energy-area-gradient')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', 0)
      .attr('y2', 1);

    energyGradient
      .append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#38bdf8')
      .attr('stop-opacity', 0.25);
    energyGradient
      .append('stop')
      .attr('offset', '100%')
      .attr('stop-color', '#0284c7')
      .attr('stop-opacity', 0.02);

    // Glow filter
    const filter = defs.append('filter').attr('id', 'glow').attr('x', '-20%').attr('y', '-20%').attr('width', '140%').attr('height', '140%');
    filter.append('feGaussianBlur').attr('stdDeviation', '2.5').attr('result', 'coloredBlur');
    const feMerge = filter.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'coloredBlur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Background Reference Vocal Bands (Speech Register Highlights)
    if (showVocalBands) {
      // Typical speaking vocal bands: 85-180 Hz (baritone/masculine register), 165-255 Hz (alto/feminine register)
      const bands = [
        { y1: 85, y2: 180, label: 'Masculine Speech Register (85 - 180 Hz)', color: '#3b82f6' },
        { y1: 165, y2: 260, label: 'Feminine Speech Register (165 - 260 Hz)', color: '#ec4899' },
      ];

      bands.forEach((b) => {
        const top = yScale(Math.min(yMax, b.y2));
        const bottom = yScale(Math.max(yMin, b.y1));
        if (bottom > top) {
          g.append('rect')
            .attr('x', 0)
            .attr('y', top)
            .attr('width', innerWidth)
            .attr('height', bottom - top)
            .attr('fill', b.color)
            .attr('opacity', 0.04)
            .attr('pointer-events', 'none');
        }
      });
    }

    // Horizontal Grid Lines
    const yTicks = yScale.ticks(6);
    g.selectAll('.grid-line-y')
      .data(yTicks)
      .enter()
      .append('line')
      .attr('class', 'grid-line-y')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', '#27272a')
      .attr('stroke-dasharray', '3,3')
      .attr('stroke-width', 1);

    // Vertical Time Grid Lines
    const xTicks = xScale.ticks(Math.min(10, Math.max(4, Math.floor(duration * 2))));
    g.selectAll('.grid-line-x')
      .data(xTicks)
      .enter()
      .append('line')
      .attr('class', 'grid-line-x')
      .attr('x1', (d) => xScale(d))
      .attr('x2', (d) => xScale(d))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#1f1f23')
      .attr('stroke-width', 1);

    // Energy Envelope Area (Bottom Layer)
    if (showEnergy) {
      const areaGen = d3
        .area<PitchPoint>()
        .x((d) => xScale(d.time))
        .y0(innerHeight)
        .y1((d) => energyScale(d.rms))
        .curve(d3.curveBasis);

      g.append('path')
        .datum(points)
        .attr('fill', 'url(#energy-area-gradient)')
        .attr('d', areaGen);

      g.append('text')
        .attr('x', 6)
        .attr('y', innerHeight - 6)
        .attr('fill', '#52525b')
        .attr('font-size', '9px')
        .attr('font-family', 'monospace')
        .text('RMS Vocal Energy Envelope');
    }

    // F0 Intonation Curve
    // We split into contiguous voiced segments so unvoiced gaps do not falsely bridge across pauses
    const lineGen = d3
      .line<PitchPoint>()
      .defined((d) => d.f0 !== null && d.f0 > 0)
      .x((d) => xScale(d.time))
      .y((d) => yScale(d.f0!))
      .curve(d3.curveMonotoneX);

    // Glow background line
    g.append('path')
      .datum(points)
      .attr('fill', 'none')
      .attr('stroke', 'url(#pitch-line-gradient)')
      .attr('stroke-width', 4.5)
      .attr('stroke-linecap', 'round')
      .attr('stroke-linejoin', 'round')
      .attr('opacity', 0.5)
      .attr('filter', 'url(#glow)')
      .attr('d', lineGen);

    // Sharp crisp foreground line
    g.append('path')
      .datum(points)
      .attr('fill', 'none')
      .attr('stroke', 'url(#pitch-line-gradient)')
      .attr('stroke-width', 2.5)
      .attr('stroke-linecap', 'round')
      .attr('stroke-linejoin', 'round')
      .attr('d', lineGen);

    // Subtle voiced pitch nodes on major inflections
    const sampleRateNodes = Math.max(1, Math.floor(points.length / 80));
    const subsampledVoiced = points.filter(
      (p, i) => p.f0 !== null && p.f0 > 0 && i % sampleRateNodes === 0
    );

    g.selectAll('.pitch-dot')
      .data(subsampledVoiced)
      .enter()
      .append('circle')
      .attr('class', 'pitch-dot')
      .attr('cx', (d) => xScale(d.time))
      .attr('cy', (d) => yScale(d.f0!))
      .attr('r', 1.8)
      .attr('fill', '#ffffff')
      .attr('opacity', 0.6);

    // Left Y-Axis (Hz or Semitones)
    const yAxisLeft = d3
      .axisLeft(yScale)
      .ticks(6)
      .tickFormat((d) => `${d} Hz`);

    g.append('g')
      .attr('class', 'axis-left')
      .call(yAxisLeft)
      .call((axis) => axis.select('.domain').attr('stroke', '#27272a'))
      .call((axis) =>
        axis
          .selectAll('.tick text')
          .attr('fill', '#a1a1aa')
          .attr('font-size', '10px')
          .attr('font-family', 'monospace')
      )
      .call((axis) => axis.selectAll('.tick line').attr('stroke', '#27272a'));

    // Right Y-Axis (Musical Notes like C3, E3, A3, C4)
    const musicalNotes = [
      { note: 'C2', hz: 65.4 },
      { note: 'G2', hz: 98.0 },
      { note: 'C3', hz: 130.8 },
      { note: 'E3', hz: 164.8 },
      { note: 'A3', hz: 220.0 },
      { note: 'C4', hz: 261.6 },
      { note: 'E4', hz: 329.6 },
      { note: 'G4', hz: 392.0 },
      { note: 'C5', hz: 523.3 },
    ].filter((n) => n.hz >= yMin && n.hz <= yMax);

    const rightAxisGroup = g
      .append('g')
      .attr('class', 'axis-right')
      .attr('transform', `translate(${innerWidth}, 0)`);

    musicalNotes.forEach((n) => {
      const yPos = yScale(n.hz);
      rightAxisGroup
        .append('text')
        .attr('x', 6)
        .attr('y', yPos + 3)
        .attr('fill', '#71717a')
        .attr('font-size', '9px')
        .attr('font-family', 'monospace')
        .text(n.note);

      rightAxisGroup
        .append('line')
        .attr('x1', 0)
        .attr('x2', 4)
        .attr('y1', yPos)
        .attr('y2', yPos)
        .attr('stroke', '#3f3f46');
    });

    // X-Axis (Time in seconds)
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(Math.min(8, Math.max(4, Math.floor(duration * 2))))
      .tickFormat((d) => `${d}s`);

    g.append('g')
      .attr('class', 'axis-bottom')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((axis) => axis.select('.domain').attr('stroke', '#27272a'))
      .call((axis) =>
        axis
          .selectAll('.tick text')
          .attr('fill', '#a1a1aa')
          .attr('font-size', '10px')
          .attr('font-family', 'monospace')
      )
      .call((axis) => axis.selectAll('.tick line').attr('stroke', '#27272a'));

    // Animated Playhead Line
    const playhead = g
      .append('line')
      .attr('class', 'playhead-line')
      .attr('x1', xScale(currentTime))
      .attr('x2', xScale(currentTime))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#38bdf8') // Sky 400
      .attr('stroke-width', 2)
      .attr('opacity', currentTime > 0 ? 0.9 : 0);

    // Interactive Hover Overlay Rect
    const bisectTime = d3.bisector<PitchPoint, number>((d) => d.time).center;

    const crosshair = g
      .append('line')
      .attr('class', 'crosshair-line')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#a1a1aa')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .attr('opacity', 0);

    const hoverTargetCircle = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#38bdf8')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5)
      .attr('opacity', 0);

    g.append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .attr('cursor', 'crosshair')
      .on('mousemove', function (event) {
        const [mouseX] = d3.pointer(event);
        const timeVal = xScale.invert(mouseX);
        const index = bisectTime(points, timeVal);
        const point = points[index];

        if (point) {
          setHoveredPoint(point);
          const px = xScale(point.time);
          crosshair.attr('x1', px).attr('x2', px).attr('opacity', 0.8);

          if (point.f0 !== null && point.f0 > 0) {
            const py = yScale(point.f0);
            hoverTargetCircle.attr('cx', px).attr('cy', py).attr('opacity', 1);
          } else {
            hoverTargetCircle.attr('opacity', 0);
          }
        }
      })
      .on('mouseleave', function () {
        setHoveredPoint(null);
        crosshair.attr('opacity', 0);
        hoverTargetCircle.attr('opacity', 0);
      })
      .on('click', function (event) {
        const [mouseX] = d3.pointer(event);
        const clickTime = xScale.invert(mouseX);
        if (audioElemRef.current) {
          audioElemRef.current.currentTime = Math.max(0, Math.min(duration, clickTime));
          setCurrentTime(clickTime);
        }
      });
  }, [analysis, showEnergy, showVocalBands, unitMode]);

  // Update playhead on current time change without re-rendering entire chart
  useEffect(() => {
    if (!analysis || !svgRef.current || !containerRef.current) return;
    const svg = d3.select(svgRef.current);
    const containerWidth = containerRef.current.clientWidth || 700;
    const innerWidth = containerWidth - 110;
    const xScale = d3.scaleLinear().domain([0, analysis.duration || 1]).range([0, innerWidth]);

    svg
      .select('.playhead-line')
      .attr('x1', xScale(currentTime))
      .attr('x2', xScale(currentTime))
      .attr('opacity', currentTime > 0 ? 0.9 : 0);
  }, [currentTime, analysis]);

  if (!audioUrl) {
    return (
      <div className="bg-neutral-900/50 border border-neutral-800/80 rounded-2xl p-6 text-center space-y-2">
        <div className="w-10 h-10 rounded-xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
          <Activity className="w-5 h-5" />
        </div>
        <h4 className="text-xs font-semibold text-neutral-300">
          Intonation & Fundamental Frequency (F0) Analyzer
        </h4>
        <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
          Synthesize speech above to visualize the continuous F0 intonation contour, measure cadence rises and falls, and inspect musical pitch.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
      {/* Hidden Audio element for synced contour playback */}
      <audio
        ref={audioElemRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleAudioEnded}
      />

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-neutral-800/80">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Activity className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <span>Fundamental Frequency (F0) Intonation Contour</span>
              <span className="text-[10px] font-mono font-normal px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/50">
                d3.js Visualization
              </span>
            </h3>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            Verify intonation cadence, vocal pitch modulation, and expressive rises or drops across spoken phrases.
          </p>
        </div>

        {/* Playback & View Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlayback}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all active:scale-95"
            title="Play audio synced with pitch playhead"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-white" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white translate-x-0.5" />
                <span>Play Contour</span>
              </>
            )}
          </button>

          <button
            onClick={() => setShowEnergy(!showEnergy)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              showEnergy
                ? 'bg-neutral-800 text-neutral-200 border-neutral-700'
                : 'bg-neutral-950 text-neutral-500 border-neutral-800'
            }`}
            title="Toggle RMS speech energy envelope"
          >
            Energy
          </button>

          <button
            onClick={() => setShowVocalBands(!showVocalBands)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              showVocalBands
                ? 'bg-neutral-800 text-neutral-200 border-neutral-700'
                : 'bg-neutral-950 text-neutral-500 border-neutral-800'
            }`}
            title="Toggle speech register guidelines"
          >
            Registers
          </button>
        </div>
      </div>

      {isAnalyzing && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-neutral-400">
          <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono">Computing YIN pitch contour...</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-800 text-xs text-red-300">
          {error}
        </div>
      )}

      {analysis && !isAnalyzing && (
        <div className="space-y-4">
          {/* Key Intonation Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
              <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider block">
                Mean Pitch (F0)
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-base font-bold text-neutral-100 font-mono">
                  {analysis.stats.meanF0}
                </span>
                <span className="text-xs text-neutral-400">Hz</span>
                <span className="text-xs font-semibold text-cyan-400 ml-1">
                  ({analysis.stats.keyNote})
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
              <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider block">
                Pitch Dynamic Range
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-base font-bold text-neutral-100 font-mono">
                  {analysis.stats.rangeSemitones}
                </span>
                <span className="text-xs text-neutral-400">semitones</span>
              </div>
              <span className="text-[10px] text-neutral-500 font-mono">
                {analysis.stats.minF0} – {analysis.stats.maxF0} Hz
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
              <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider block">
                Intonation Cadence
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs font-semibold text-emerald-400">
                  {analysis.stats.trendLabel}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
              <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider block">
                Voicing Presence
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-base font-bold text-neutral-100 font-mono">
                  {analysis.stats.voicedRatio}%
                </span>
                <span className="text-xs text-neutral-400">harmonic speech</span>
              </div>
            </div>
          </div>

          {/* D3 SVG Chart Container */}
          <div
            ref={containerRef}
            className="relative bg-neutral-950 border border-neutral-800/90 rounded-xl p-2.5 overflow-hidden"
          >
            <svg ref={svgRef} className="w-full h-auto block select-none" />

            {/* Hover Tooltip Overlay */}
            {hoveredPoint && (
              <div className="absolute top-4 right-4 bg-neutral-900/90 backdrop-blur-md border border-neutral-700/80 rounded-lg px-3 py-1.5 shadow-xl text-xs space-y-0.5 pointer-events-none">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-neutral-400">
                    {hoveredPoint.time.toFixed(2)}s
                  </span>
                  <span>·</span>
                  {hoveredPoint.f0 ? (
                    <span className="font-mono font-bold text-cyan-400">
                      {hoveredPoint.f0} Hz ({hoveredPoint.note})
                    </span>
                  ) : (
                    <span className="font-mono text-neutral-500">Unvoiced / Pause</span>
                  )}
                </div>
                <div className="text-[10px] text-neutral-500 font-mono">
                  Energy: {Math.round(hoveredPoint.rms * 100)}%
                </div>
              </div>
            )}
          </div>

          {/* Intonation Legend & Verification Guide */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-neutral-400 bg-neutral-950/60 p-3 rounded-xl border border-neutral-800/60">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-gradient-to-r from-cyan-400 via-indigo-400 to-amber-400 rounded-full" />
                <span>Pitch Contour (F0)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-sky-500/20 border border-sky-500/40" />
                <span>Vocal Energy Envelope</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span>Playhead / Click to Seek</span>
              </span>
            </div>

            <div className="text-neutral-500">
              Pitch verified across <strong className="text-neutral-300">{analysis.points.length}</strong> temporal frames (10ms resolution)
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
