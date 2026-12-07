import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Download,
  Volume2,
  Trophy,
  ArrowRight,
  Loader2,
  Layers,
  Sliders,
  Check,
  Split,
  Equal,
} from 'lucide-react';
import { VoiceName, AudioGeneration } from '../types/tts';
import { AVAILABLE_VOICES, STYLE_SUGGESTIONS } from '../data/voices';

interface VoiceComparisonStudioProps {
  text: string;
  initialVoice: VoiceName;
  initialStyle: string;
  onAdoptPreset: (voice: VoiceName, style: string) => void;
  onAudioGenerated: (audio: AudioGeneration) => void;
}

interface ComparisonSlot {
  voice: VoiceName;
  style: string;
  audioUrl: string | null;
  duration: number;
  isSynthesizing: boolean;
  error: string | null;
  generation: AudioGeneration | null;
}

export const VoiceComparisonStudio: React.FC<VoiceComparisonStudioProps> = ({
  text,
  initialVoice,
  initialStyle,
  onAdoptPreset,
  onAudioGenerated,
}) => {
  // Preset A state
  const [slotA, setSlotA] = useState<ComparisonSlot>({
    voice: initialVoice,
    style: initialStyle || 'Warm, articulate, and empathetic narrator',
    audioUrl: null,
    duration: 0,
    isSynthesizing: false,
    error: null,
    generation: null,
  });

  // Preset B state - defaults to a contrasting voice
  const defaultSecondVoice: VoiceName = initialVoice === 'Kore' ? 'Puck' : 'Kore';
  const [slotB, setSlotB] = useState<ComparisonSlot>({
    voice: defaultSecondVoice,
    style: 'Energetic, dynamic tech podcast delivery with bright cadence',
    audioUrl: null,
    duration: 0,
    isSynthesizing: false,
    error: null,
    generation: null,
  });

  // Audio Playback state
  const [activePlayingSlot, setActivePlayingSlot] = useState<'A' | 'B' | null>(null);
  const audioRefA = useRef<HTMLAudioElement | null>(null);
  const audioRefB = useRef<HTMLAudioElement | null>(null);
  const [adoptedSlot, setAdoptedSlot] = useState<'A' | 'B' | null>(null);

  // Stop audios when unmounting
  useEffect(() => {
    return () => {
      if (audioRefA.current) audioRefA.current.pause();
      if (audioRefB.current) audioRefB.current.pause();
    };
  }, []);

  const synthesizeSlot = async (slotKey: 'A' | 'B') => {
    const targetSlot = slotKey === 'A' ? slotA : slotB;
    const setSlot = slotKey === 'A' ? setSlotA : setSlotB;

    if (!text.trim()) {
      setSlot((prev) => ({ ...prev, error: 'Speech text is empty. Enter script above.' }));
      return;
    }

    setSlot((prev) => ({ ...prev, isSynthesizing: true, error: null }));

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          text: text.trim(),
          voice: targetSlot.voice,
          style: targetSlot.style.trim() || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to synthesize speech');
      }

      const audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
      const newGen: AudioGeneration = {
        id: `comp-${slotKey}-${Date.now()}`,
        title: `Audit ${slotKey}: ${targetSlot.voice} (${text.slice(0, 24)}...)`,
        mode: 'single',
        text: text.trim(),
        voice: targetSlot.voice,
        style: targetSlot.style.trim(),
        audioUrl,
        duration: data.duration || 5,
        createdAt: Date.now(),
        endingCleaned: Boolean(data.endingCleaned ?? true),
      };

      setSlot((prev) => ({
        ...prev,
        audioUrl,
        duration: newGen.duration,
        generation: newGen,
        isSynthesizing: false,
      }));

      onAudioGenerated(newGen);
    } catch (err: unknown) {
      setSlot((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Synthesis failed',
        isSynthesizing: false,
      }));
    }
  };

  const synthesizeBoth = async () => {
    await Promise.all([synthesizeSlot('A'), synthesizeSlot('B')]);
  };

  const handlePlayToggle = (slotKey: 'A' | 'B') => {
    const audioA = audioRefA.current;
    const audioB = audioRefB.current;

    if (slotKey === 'A') {
      if (activePlayingSlot === 'A') {
        audioA?.pause();
        setActivePlayingSlot(null);
      } else {
        audioB?.pause();
        if (audioA) {
          audioA.currentTime = 0;
          audioA.play();
          setActivePlayingSlot('A');
        }
      }
    } else {
      if (activePlayingSlot === 'B') {
        audioB?.pause();
        setActivePlayingSlot(null);
      } else {
        audioA?.pause();
        if (audioB) {
          audioB.currentTime = 0;
          audioB.play();
          setActivePlayingSlot('B');
        }
      }
    }
  };

  const handleAdopt = (slotKey: 'A' | 'B') => {
    const chosen = slotKey === 'A' ? slotA : slotB;
    onAdoptPreset(chosen.voice, chosen.style);
    setAdoptedSlot(slotKey);
    setTimeout(() => setAdoptedSlot(null), 2500);
  };

  const isBothSynthesizing = slotA.isSynthesizing || slotB.isSynthesizing;
  const hasBothAudio = Boolean(slotA.audioUrl && slotB.audioUrl);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-neutral-900 via-indigo-950/40 to-neutral-900 border border-neutral-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <Split className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-neutral-100">
              Side-by-Side A/B Voice Audit
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800/60">
              Dual Engine
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            Generate the exact same speech text across two distinct voice models or style directions to audit acoustic timbre, cadence, and persona fit.
          </p>
        </div>

        <button
          type="button"
          onClick={synthesizeBoth}
          disabled={isBothSynthesizing || !text.trim()}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-600 to-indigo-600 hover:from-indigo-500 hover:to-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-indigo-950/40 transition-all active:scale-95 shrink-0"
        >
          {isBothSynthesizing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Synthesizing Both...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Both Audits</span>
            </>
          )}
        </button>
      </div>

      {/* Side-by-Side Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Preset A Card */}
        <div
          className={`p-4.5 rounded-2xl border transition-all ${
            activePlayingSlot === 'A'
              ? 'bg-neutral-900/90 border-cyan-500/80 shadow-lg shadow-cyan-950/30'
              : adoptedSlot === 'A'
              ? 'bg-emerald-950/30 border-emerald-500/80'
              : 'bg-neutral-900/70 border-neutral-800'
          } space-y-4`}
        >
          <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-400 font-mono font-bold text-xs flex items-center justify-center border border-cyan-500/40">
                A
              </span>
              <h4 className="text-xs font-bold text-neutral-200">
                Voice Preset Variant A
              </h4>
            </div>

            {slotA.duration > 0 && (
              <span className="text-[11px] font-mono text-cyan-400">
                {slotA.duration.toFixed(1)}s audio
              </span>
            )}
          </div>

          {/* Voice Picker A */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-mono text-neutral-400 block">
              Gemini Voice Persona
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {AVAILABLE_VOICES.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => setSlotA((prev) => ({ ...prev, voice: v.name }))}
                  className={`p-2 rounded-lg text-left border transition-all ${
                    slotA.voice === v.name
                      ? 'bg-cyan-950/50 border-cyan-500 text-white shadow-sm'
                      : 'bg-neutral-950/60 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{v.name}</div>
                  <div className="text-[9px] text-cyan-400/80 font-mono truncate">{v.gender}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Style Direction A */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-mono text-neutral-400 block">
              Style &amp; Delivery Direction
            </label>
            <input
              type="text"
              value={slotA.style}
              onChange={(e) => setSlotA((prev) => ({ ...prev, style: e.target.value }))}
              placeholder="e.g. Warm, calm, articulate narration..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-cyan-500"
            />

            {/* Quick chips */}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {STYLE_SUGGESTIONS.slice(0, 3).map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlotA((prev) => ({ ...prev, style: sug }))}
                  className="px-2 py-0.5 text-[10px] rounded bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-neutral-200 truncate max-w-[140px]"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Player A */}
          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-3">
            {slotA.audioUrl ? (
              <div className="space-y-2">
                <audio
                  ref={audioRefA}
                  src={slotA.audioUrl}
                  onEnded={() => setActivePlayingSlot(null)}
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handlePlayToggle('A')}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md shadow-cyan-950/30 transition-all active:scale-95"
                  >
                    {activePlayingSlot === 'A' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause A</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Audition Preset A</span>
                      </>
                    )}
                  </button>

                  <a
                    href={slotA.audioUrl}
                    download={`voxcraft-audit-A-${slotA.voice}.wav`}
                    className="p-1.5 text-neutral-400 hover:text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors"
                    title="Download audio A"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="py-2 text-center text-xs text-neutral-500 italic">
                {slotA.isSynthesizing ? 'Synthesizing Variant A...' : 'Audio not yet generated'}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => synthesizeSlot('A')}
                disabled={slotA.isSynthesizing || !text.trim()}
                className="text-xs text-neutral-400 hover:text-cyan-300 transition-colors flex items-center gap-1 disabled:opacity-30"
              >
                {slotA.isSynthesizing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                <span>Regenerate A</span>
              </button>

              <button
                type="button"
                onClick={() => handleAdopt('A')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  adoptedSlot === 'A'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700/80'
                }`}
              >
                {adoptedSlot === 'A' ? (
                  <>
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Adopted to Studio</span>
                  </>
                ) : (
                  <>
                    <Trophy className="w-3 h-3 text-amber-400" />
                    <span>Choose Variant A</span>
                  </>
                )}
              </button>
            </div>

            {slotA.error && (
              <div className="p-2 rounded bg-rose-950/60 border border-rose-900/60 text-[11px] text-rose-300">
                {slotA.error}
              </div>
            )}
          </div>
        </div>

        {/* Preset B Card */}
        <div
          className={`p-4.5 rounded-2xl border transition-all ${
            activePlayingSlot === 'B'
              ? 'bg-neutral-900/90 border-indigo-500/80 shadow-lg shadow-indigo-950/30'
              : adoptedSlot === 'B'
              ? 'bg-emerald-950/30 border-emerald-500/80'
              : 'bg-neutral-900/70 border-neutral-800'
          } space-y-4`}
        >
          <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-400 font-mono font-bold text-xs flex items-center justify-center border border-indigo-500/40">
                B
              </span>
              <h4 className="text-xs font-bold text-neutral-200">
                Voice Preset Variant B
              </h4>
            </div>

            {slotB.duration > 0 && (
              <span className="text-[11px] font-mono text-indigo-400">
                {slotB.duration.toFixed(1)}s audio
              </span>
            )}
          </div>

          {/* Voice Picker B */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-mono text-neutral-400 block">
              Gemini Voice Persona
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {AVAILABLE_VOICES.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => setSlotB((prev) => ({ ...prev, voice: v.name }))}
                  className={`p-2 rounded-lg text-left border transition-all ${
                    slotB.voice === v.name
                      ? 'bg-indigo-950/50 border-indigo-500 text-white shadow-sm'
                      : 'bg-neutral-950/60 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{v.name}</div>
                  <div className="text-[9px] text-indigo-400/80 font-mono truncate">{v.gender}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Style Direction B */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-mono text-neutral-400 block">
              Style &amp; Delivery Direction
            </label>
            <input
              type="text"
              value={slotB.style}
              onChange={(e) => setSlotB((prev) => ({ ...prev, style: e.target.value }))}
              placeholder="e.g. Energetic tech reviewer, dynamic pauses..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-indigo-500"
            />

            {/* Quick chips */}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {STYLE_SUGGESTIONS.slice(3, 6).map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlotB((prev) => ({ ...prev, style: sug }))}
                  className="px-2 py-0.5 text-[10px] rounded bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-neutral-200 truncate max-w-[140px]"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Player B */}
          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-3">
            {slotB.audioUrl ? (
              <div className="space-y-2">
                <audio
                  ref={audioRefB}
                  src={slotB.audioUrl}
                  onEnded={() => setActivePlayingSlot(null)}
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handlePlayToggle('B')}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-950/30 transition-all active:scale-95"
                  >
                    {activePlayingSlot === 'B' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause B</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Audition Preset B</span>
                      </>
                    )}
                  </button>

                  <a
                    href={slotB.audioUrl}
                    download={`voxcraft-audit-B-${slotB.voice}.wav`}
                    className="p-1.5 text-neutral-400 hover:text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors"
                    title="Download audio B"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="py-2 text-center text-xs text-neutral-500 italic">
                {slotB.isSynthesizing ? 'Synthesizing Variant B...' : 'Audio not yet generated'}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => synthesizeSlot('B')}
                disabled={slotB.isSynthesizing || !text.trim()}
                className="text-xs text-neutral-400 hover:text-indigo-300 transition-colors flex items-center gap-1 disabled:opacity-30"
              >
                {slotB.isSynthesizing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                <span>Regenerate B</span>
              </button>

              <button
                type="button"
                onClick={() => handleAdopt('B')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  adoptedSlot === 'B'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700/80'
                }`}
              >
                {adoptedSlot === 'B' ? (
                  <>
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Adopted to Studio</span>
                  </>
                ) : (
                  <>
                    <Trophy className="w-3 h-3 text-amber-400" />
                    <span>Choose Variant B</span>
                  </>
                )}
              </button>
            </div>

            {slotB.error && (
              <div className="p-2 rounded bg-rose-950/60 border border-rose-900/60 text-[11px] text-rose-300">
                {slotB.error}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Summary Bar when both have been generated */}
      {hasBothAudio && (
        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-200 flex items-center gap-1.5">
              <Equal className="w-3.5 h-3.5 text-cyan-400" />
              <span>A/B Audio Comparison Insights</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePlayToggle('A')}
                className="px-2.5 py-1 text-xs rounded bg-neutral-900 hover:bg-neutral-800 text-cyan-300 border border-cyan-800/50"
              >
                Play A ({slotA.voice})
              </button>
              <button
                type="button"
                onClick={() => handlePlayToggle('B')}
                className="px-2.5 py-1 text-xs rounded bg-neutral-900 hover:bg-neutral-800 text-indigo-300 border border-indigo-800/50"
              >
                Play B ({slotB.voice})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-500 uppercase font-mono block">
                Duration Delta
              </span>
              <span className="font-semibold text-neutral-200 text-xs">
                {Math.abs(slotA.duration - slotB.duration).toFixed(2)}s difference
              </span>
              <span className="text-[10px] text-neutral-500 block">
                {slotA.duration < slotB.duration ? 'Preset A is faster' : 'Preset B is faster'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-500 uppercase font-mono block">
                Voice Models
              </span>
              <span className="font-semibold text-neutral-200 text-xs">
                {slotA.voice} vs {slotB.voice}
              </span>
              <span className="text-[10px] text-neutral-500 block">
                {slotA.voice === slotB.voice ? 'Same voice, different style' : 'Dual persona'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800">
              <span className="text-[10px] text-neutral-500 uppercase font-mono block">
                Current Pick
              </span>
              <span className="font-semibold text-emerald-400 text-xs">
                {adoptedSlot ? `Variant ${adoptedSlot} chosen` : 'Select a winner above'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
