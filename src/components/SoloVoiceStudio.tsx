import React, { useRef, useState, useEffect } from 'react';
import {
  Mic,
  Sparkles,
  Sliders,
  RotateCcw,
  Loader2,
  Check,
  Zap,
  Activity,
  Layers,
  Bookmark,
  Volume2,
  Split,
  Scissors,
  Play,
  Pause,
  Download,
  Music,
  Eye,
} from 'lucide-react';
import { VoiceName, AudioGeneration, PresetTemplate } from '../types/tts';
import { AVAILABLE_VOICES, VOCAL_BURSTS, BACKCHANNELS, STYLE_SUGGESTIONS } from '../data/voices';
import { ScriptAssistantModal } from './ScriptAssistantModal';
import { F0ContourVisualizer } from './F0ContourVisualizer';
import { VoiceCloningStudio } from './VoiceCloningStudio';
import { StylePresetsLibrary } from './StylePresetsLibrary';
import { VoiceComparisonStudio } from './VoiceComparisonStudio';
import { AudioTrimTool } from './AudioTrimTool';
import { useLanguage } from '../i18n/LanguageContext';
import { cleanAudioEndingUrl } from '../utils/audioCleaner';

interface SoloVoiceStudioProps {
  onAudioGenerated: (audio: AudioGeneration) => void;
  loadedPreset?: PresetTemplate | null;
  onAddToQueue?: (task: { title: string; text: string; voice: VoiceName; style?: string; pitch?: number }) => void;
  activeAudio?: AudioGeneration | null;
}

export const SoloVoiceStudio: React.FC<SoloVoiceStudioProps> = ({
  onAudioGenerated,
  loadedPreset,
  onAddToQueue,
  activeAudio,
}) => {
  const { t } = useLanguage();
  const [text, setText] = useState<string>(
    'Welcome to VoxCraft. <breath> By utilizing advanced speech modeling, you can shape tone, cadence, and vocal gestures <laugh> with astonishing realism.'
  );
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>('Kore');
  const [style, setStyle] = useState<string>('Warm, engaging and natural storyteller');
  const [globalPitch, setGlobalPitch] = useState<number>(0); // fine-tuning pitch shift in semitones (-6 to +6)
  const [showPhraseHighlight, setShowPhraseHighlight] = useState<boolean>(true);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [addedQueueNotice, setAddedQueueNotice] = useState<boolean>(false);
  const [latestAudio, setLatestAudio] = useState<AudioGeneration | null>(null);
  const [voiceTab, setVoiceTab] = useState<'personas' | 'cloning' | 'presets'>('personas');
  const [studioMode, setStudioMode] = useState<'standard' | 'compare'>('standard');
  const [trimBeforeSaving, setTrimBeforeSaving] = useState<boolean>(false);
  const [showTrimmer, setShowTrimmer] = useState<boolean>(false);
  const [pendingUnsavedAudio, setPendingUnsavedAudio] = useState<AudioGeneration | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Audio Processing Pipeline - Auto-Normalize toggle (persisted)
  const [autoNormalize, setAutoNormalize] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('voxcraft_auto_normalize');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const toggleAutoNormalize = () => {
    setAutoNormalize((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('voxcraft_auto_normalize', String(next));
      } catch {}
      return next;
    });
  };

  // Sync activeAudio if it is a single voice generation
  useEffect(() => {
    if (activeAudio && activeAudio.mode === 'single') {
      setLatestAudio(activeAudio);
    }
  }, [activeAudio]);

  // Sync when a preset is loaded from showcase
  useEffect(() => {
    if (loadedPreset && loadedPreset.mode === 'single') {
      if (loadedPreset.text) setText(loadedPreset.text);
      if (loadedPreset.voice) setSelectedVoice(loadedPreset.voice);
      if (loadedPreset.style) setStyle(loadedPreset.style);
      if (typeof loadedPreset.pitch === 'number') setGlobalPitch(loadedPreset.pitch);
    }
  }, [loadedPreset]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Character and word counts
  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estimatedSeconds = Math.max(1, Math.round((wordCount / 140) * 60));

  // Visual phrase highlighter parser: detects punctuation, vocal burst tags, and backchannels
  const highlightedTokens = React.useMemo(() => {
    if (!text) return [];
    // Tokenize text into words, punctuation pauses, burst tags, and backchannels
    const regex = /(<[a-z]+>|\|[a-z-]+\||[.!?:;,-]+|\n|[^\s<|.!?:;,-]+|\s+)/gi;
    const parts = text.match(regex) || [];

    return parts.map((part, i) => {
      if (part === '\n') {
        return <br key={i} />;
      }
      if (/^\s+$/.test(part)) {
        return <span key={i}>{part}</span>;
      }
      // Vocal burst tag e.g. <breath>, <laugh>
      if (/^<[a-z]+>$/i.test(part)) {
        return (
          <span
            key={i}
            className="px-1.5 py-0.5 mx-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono text-[13px] font-semibold"
            title="Vocal Burst Tag"
          >
            {part}
          </span>
        );
      }
      // Backchannel tag e.g. |yeah|, |mhm|
      if (/^\|[a-z-]+\|$/i.test(part)) {
        return (
          <span
            key={i}
            className="px-1.5 py-0.5 mx-0.5 rounded bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 font-mono text-[13px] font-semibold"
            title="Conversational Backchannel"
          >
            {part}
          </span>
        );
      }
      // Major sentence boundaries (strong pause cadence): . ! ?
      if (/^[.!?]+$/.test(part)) {
        return (
          <span
            key={i}
            className="px-1 py-0.2 mx-0.5 rounded bg-rose-500/25 text-rose-300 font-bold border border-rose-500/40"
            title="Major cadence pause"
          >
            {part}
          </span>
        );
      }
      // Minor clause boundaries (soft pause cadence): , ; : -
      if (/^[,;:-]+$/.test(part)) {
        return (
          <span
            key={i}
            className="px-1 py-0.2 mx-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30"
            title="Soft clause pause"
          >
            {part}
          </span>
        );
      }
      // Standard spoken word
      return (
        <span key={i} className="text-neutral-100">
          {part}
        </span>
      );
    });
  }, [text]);

  const insertTag = (tag: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setText((prev) => prev + ' ' + tag);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = text.substring(0, start) + ' ' + tag + ' ' + text.substring(end);
    setText(newText);

    // Restore focus and cursor position after insertion
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length + 2, start + tag.length + 2);
    }, 10);
  };

  const handleGenerate = async () => {
    if (!text.trim() || isSynthesizing) return;

    setIsSynthesizing(true);
    setError(null);

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          text: text.trim(),
          voice: selectedVoice,
          style: style.trim() || undefined,
          pitch: globalPitch !== 0 ? globalPitch : undefined,
          autoNormalize,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to synthesize speech');
      }

      const audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
      const newGeneration: AudioGeneration = {
        id: `gen-${Date.now()}`,
        title: text.slice(0, 36) + (text.length > 36 ? '...' : ''),
        mode: 'single',
        text: text.trim(),
        voice: selectedVoice,
        style: style.trim(),
        pitch: globalPitch !== 0 ? globalPitch : undefined,
        audioUrl,
        duration: data.duration || estimatedSeconds,
        createdAt: Date.now(),
        normalized: data.normalized,
        originalPeakDb: data.originalPeakDb,
        targetPeakDb: data.targetPeakDb,
        endingCleaned: Boolean(data.endingCleaned ?? true),
      };

      if (trimBeforeSaving) {
        setPendingUnsavedAudio(newGeneration);
        setLatestAudio(newGeneration);
        setShowTrimmer(true);
      } else {
        onAudioGenerated(newGeneration);
        setLatestAudio(newGeneration);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error generating speech');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleSavePendingFull = () => {
    if (!pendingUnsavedAudio) return;
    onAudioGenerated(pendingUnsavedAudio);
    setLatestAudio(pendingUnsavedAudio);
    setPendingUnsavedAudio(null);
    setShowTrimmer(false);
  };

  const handleTogglePreviewPlay = async () => {
    if (!latestAudio) return;

    let playableAudio = latestAudio;
    if (!latestAudio.endingCleaned) {
      try {
        const cleaned = await cleanAudioEndingUrl(latestAudio.audioUrl);
        playableAudio = {
          ...latestAudio,
          audioUrl: cleaned.url,
          duration: cleaned.duration,
          endingCleaned: true,
        };
        setLatestAudio(playableAudio);
      } catch (err) {
        console.warn('Preview audio ending cleanup skipped:', err);
      }
    }

    if (!previewAudioRef.current || previewAudioRef.current.src !== playableAudio.audioUrl) {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      const audio = new Audio(playableAudio.audioUrl);
      audio.onended = () => setIsPlayingPreview(false);
      audio.onerror = () => setIsPlayingPreview(false);
      previewAudioRef.current = audio;
    }

    if (isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current
        .play()
        .then(() => setIsPlayingPreview(true))
        .catch(() => setIsPlayingPreview(false));
    }
  };

  const handleApplyAiScript = (aiText: string, aiStyle?: string, aiVoice?: VoiceName) => {
    setText(aiText);
    if (aiStyle) setStyle(aiStyle);
    if (aiVoice && AVAILABLE_VOICES.some((v) => v.name === aiVoice)) {
      setSelectedVoice(aiVoice);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Concept Info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800/80">
        <div>
          <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>Solo Voice Synthesis</span>
            <span className="text-[11px] font-mono font-normal px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              gemini-3.8-flash-tts
            </span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Prompt nuanced voice styles, insert human vocal bursts (<code className="text-indigo-300 font-mono">&lt;breath&gt;</code>, <code className="text-indigo-300 font-mono">&lt;laugh&gt;</code>), and direct delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Studio Mode Selector */}
          <div className="flex items-center gap-1 p-1 bg-neutral-950 border border-neutral-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setStudioMode('standard')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                studioMode === 'standard'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.studioModeStandard}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('compare')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                studioMode === 'compare'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Split className="w-3.5 h-3.5" />
              <span>{t.studioModeCompare}</span>
            </button>
          </div>

          <button
            onClick={() => setIsAssistantOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 text-xs font-medium border border-neutral-800 transition-colors shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>{t.aiScriptAssistant}</span>
          </button>
        </div>
      </div>

      {studioMode === 'standard' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Script Editor & Bursts */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-3 shadow-lg">
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-200">{t.speechScriptEditor}</span>
                <button
                  type="button"
                  onClick={() => setShowPhraseHighlight(!showPhraseHighlight)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-colors ${
                    showPhraseHighlight
                      ? 'bg-indigo-950/70 text-indigo-300 border-indigo-700/60 shadow-sm'
                      : 'bg-neutral-950 text-neutral-500 border-neutral-800 hover:text-neutral-300'
                  }`}
                  title="Toggle visual colored phrase highlights for script read-through"
                >
                  <Eye className="w-3 h-3 text-indigo-400" />
                  <span>{t.scriptHighlightToggle}</span>
                </button>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-neutral-500">
                <span>{charCount} {t.charsLabel}</span>
                <span>·</span>
                <span>{wordCount} {t.wordsLabel}</span>
                <span>·</span>
                <span>~{estimatedSeconds}s {t.estDurationLabel}</span>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={() => {
                textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              placeholder={t.scriptPlaceholder}
              style={{
                backgroundColor: '#1A1A2E',
                color: '#FFFFFF',
                fontSize: '18px',
                minHeight: '180px',
                padding: '16px',
                zIndex: 10,
                position: 'relative',
              }}
              className="w-full border border-neutral-700/80 rounded-xl leading-relaxed resize-none font-sans focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-neutral-500"
            />

            {/* Visual phrase guide read-through panel */}
            {showPhraseHighlight && text.trim().length > 0 && (
              <div className="p-3 rounded-xl bg-neutral-950/90 border border-indigo-900/40 space-y-2">
                <div className="flex items-center justify-between text-[11px] border-b border-neutral-800 pb-1.5 text-neutral-400">
                  <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Script Read-Through Visual Guide</span>
                  </span>
                  <div className="flex items-center gap-2 text-[10px] font-mono">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                      <span className="text-neutral-400">Full stop (.!?)</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                      <span className="text-neutral-400">Soft clause (,;-)</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                      <span className="text-neutral-400">Bursts &lt;&gt;</span>
                    </span>
                  </div>
                </div>

                <div className="text-sm leading-relaxed font-sans max-h-36 overflow-y-auto pr-1 select-text">
                  {highlightedTokens}
                </div>
              </div>
            )}

            {/* Vocal Bursts Toolbar */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-neutral-400 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>{t.vocalBurstsTitle}</span>
                </span>
                <span className="text-[10px] text-neutral-500">{t.vocalBurstsHint}</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {VOCAL_BURSTS.map((burst) => (
                  <button
                    key={burst.tag}
                    type="button"
                    onClick={() => insertTag(burst.tag)}
                    title={burst.description}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 text-xs font-mono transition-colors group"
                  >
                    <span>{burst.icon}</span>
                    <span className="group-hover:text-indigo-300">{burst.tag}</span>
                  </button>
                ))}

                {BACKCHANNELS.map((bc) => (
                  <button
                    key={bc.tag}
                    type="button"
                    onClick={() => insertTag(bc.tag)}
                    title={bc.description}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 text-xs font-mono transition-colors group"
                  >
                    <span className="text-indigo-400 text-[10px]">{t.interjectLabel}</span>
                    <span className="group-hover:text-indigo-300">{bc.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Style Direction */}
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-3 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <label className="text-xs font-semibold text-neutral-200">
                  {t.styleDirectionTitle}
                </label>
              </div>
              <button
                type="button"
                onClick={() => setStyle('')}
                className="text-[11px] text-neutral-500 hover:text-neutral-300 transition-colors flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.styleReset}</span>
              </button>
            </div>

            <input
              type="text"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              placeholder={t.stylePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-sm focus:outline-none focus:border-indigo-500/80 transition-colors placeholder:text-neutral-600"
            />

            <div>
              <span className="text-[10px] uppercase font-semibold text-neutral-500 block mb-1.5">
                {t.stylePresetsLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STYLE_SUGGESTIONS.slice(0, 4).map((sug, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStyle(sug)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 border border-neutral-800/80 transition-colors truncate max-w-xs"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            {/* Global Pitch Adjustment Fine-Tuning Slider */}
            <div className="pt-3 border-t border-neutral-800/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="font-semibold text-neutral-200">{t.globalPitchTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-cyan-300 font-bold">
                    {globalPitch > 0 ? `+${globalPitch}` : globalPitch} {t.globalPitchSemitones}
                  </span>
                  {globalPitch !== 0 && (
                    <button
                      type="button"
                      onClick={() => setGlobalPitch(0)}
                      className="text-[10px] text-neutral-400 hover:text-neutral-200 underline transition-colors"
                    >
                      {t.styleReset}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={-6}
                  max={6}
                  step={1}
                  value={globalPitch}
                  onChange={(e) => setGlobalPitch(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer h-1.5 bg-neutral-800 rounded-lg"
                  aria-label="Global Pitch Adjustment"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 px-0.5">
                  <span>-6 st (Deeper)</span>
                  <span className={globalPitch === 0 ? 'text-cyan-400 font-semibold' : ''}>
                    {t.globalPitchDefault}
                  </span>
                  <span>+6 st (Higher)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Voice Selection & Action */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-3.5 shadow-lg">
            {/* Sub-Tabs: Prebuilt Personas | Voice Cloning | Style Presets */}
            <div className="flex items-center gap-1 p-1 bg-neutral-950 border border-neutral-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setVoiceTab('personas')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                  voiceTab === 'personas'
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{t.voicePersonasTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setVoiceTab('cloning')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                  voiceTab === 'cloning'
                    ? 'bg-neutral-800 text-cyan-300 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t.voiceCloningTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setVoiceTab('presets')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                  voiceTab === 'presets'
                    ? 'bg-neutral-800 text-indigo-300 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
                <span>{t.stylePresetsTab}</span>
              </button>
            </div>

            {/* Tab 1: Prebuilt Voices */}
            {voiceTab === 'personas' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Gemini 3.8 Flash TTS Personas</span>
                  </span>
                  <span className="text-[11px] font-mono text-neutral-500">6 Available</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                  {AVAILABLE_VOICES.map((v) => {
                    const isSelected = selectedVoice === v.name;
                    return (
                      <div
                        key={v.name}
                        onClick={() => setSelectedVoice(v.name)}
                        className={`cursor-pointer p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-indigo-950/40 border-indigo-500/60 shadow-md shadow-indigo-950/20'
                            : 'bg-neutral-950/60 border-neutral-800 hover:border-neutral-700/80 hover:bg-neutral-950'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-neutral-800 text-neutral-300'
                              }`}
                            >
                              {v.name.charAt(0)}
                            </div>
                            <div>
                              <h4 className="text-xs font-semibold text-neutral-100 flex items-center gap-1.5">
                                {v.name}
                                <span className="text-[10px] font-normal text-neutral-400">
                                  ({v.gender})
                                </span>
                              </h4>
                            </div>
                          </div>

                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] text-neutral-400 line-clamp-1">{v.tone}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {v.recommendedFor.slice(0, 2).map((tag, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] text-neutral-500"
                            >
                              {tag} {idx === 0 ? '·' : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Voice Cloning & Audio Reference */}
            {voiceTab === 'cloning' && (
              <VoiceCloningStudio
                currentVoice={selectedVoice}
                onApplyVoiceClone={({ voice, style }) => {
                  setSelectedVoice(voice);
                  setStyle(style);
                }}
              />
            )}

            {/* Tab 3: Style Presets Library */}
            {voiceTab === 'presets' && (
              <StylePresetsLibrary
                currentStyle={style}
                currentVoice={selectedVoice}
                onApplyPreset={({ style: newStyle, voice: newVoice }) => {
                  setStyle(newStyle);
                  setSelectedVoice(newVoice);
                }}
              />
            )}
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/80 text-xs text-red-300 leading-relaxed shadow-lg">
              {error}
            </div>
          )}

          {/* Action CTAs */}
          <div className="space-y-2">
            <button
              onClick={handleGenerate}
              disabled={isSynthesizing || !text.trim()}
              className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-indigo-600/30 transition-all active:scale-[0.99]"
            >
              {isSynthesizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.synthesizingProgress}</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>{t.synthesizeButton}</span>
                </>
              )}
            </button>

            {onAddToQueue && (
              <button
                type="button"
                onClick={() => {
                  if (!text.trim()) return;
                  onAddToQueue({
                    title: text.slice(0, 32) + (text.length > 32 ? '...' : ''),
                    text: text.trim(),
                    voice: selectedVoice,
                    style: style.trim() || undefined,
                    pitch: globalPitch !== 0 ? globalPitch : undefined,
                  });
                  setAddedQueueNotice(true);
                  setTimeout(() => setAddedQueueNotice(false), 2200);
                }}
                disabled={!text.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  {addedQueueNotice ? t.addedToBatchNotice : t.addToBatchQueue}
                </span>
              </button>
            )}

            {/* Audio Processing Pipeline Controls */}
            <div className="pt-2 border-t border-neutral-800/80 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-neutral-400 px-0.5">
                <span className="font-semibold flex items-center gap-1.5 text-neutral-300">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t.audioPipelineTitle}</span>
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${
                    autoNormalize
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                      : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                  }`}
                >
                  {autoNormalize ? t.autoNormalizePeakCeiling : t.autoNormalizeRaw}
                </span>
              </div>

              {/* Auto-Normalize Output Toggle */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 hover:border-neutral-700/80 transition-colors">
                <div className="space-y-0.5 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-neutral-200">{t.autoNormalizeLabel}</span>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/60 px-1.5 py-0.2 rounded border border-cyan-800/50">
                      -1.0 dBFS
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400 leading-tight">
                    {t.autoNormalizeDesc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={toggleAutoNormalize}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    autoNormalize ? 'bg-cyan-500' : 'bg-neutral-800'
                  }`}
                  role="switch"
                  aria-checked={autoNormalize}
                  title="Toggle Peak Volume Auto-Normalization"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      autoNormalize ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Review & Trim Before Saving Toggle */}
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-950/80 border border-neutral-800 hover:border-neutral-700/80 cursor-pointer transition-colors group">
                <span className="text-xs text-neutral-300 flex items-center gap-2 select-none font-medium">
                  <Scissors className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{t.reviewTrimLabel}</span>
                </span>
                <input
                  type="checkbox"
                  checked={trimBeforeSaving}
                  onChange={(e) => setTrimBeforeSaving(e.target.checked)}
                  className="accent-indigo-500 rounded w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
      ) : (
        <div className="space-y-6">
          {/* Audit Speech Script Editor */}
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-3 shadow-lg">
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span className="font-semibold text-neutral-200">
                Audit Script (Shared Input for Both Voice Variants)
              </span>
              <div className="flex items-center gap-3 font-mono text-[11px] text-neutral-500">
                <span>{charCount} chars</span>
                <span>·</span>
                <span>{wordCount} words</span>
                <span>·</span>
                <span>~{estimatedSeconds}s</span>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={() => {
                textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              placeholder="Enter text to synthesize and compare across two voice presets..."
              style={{
                backgroundColor: '#1A1A2E',
                color: '#FFFFFF',
                fontSize: '18px',
                minHeight: '180px',
                padding: '16px',
                zIndex: 10,
                position: 'relative',
              }}
              className="w-full border border-neutral-700/80 rounded-xl leading-relaxed resize-none font-sans focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-neutral-500"
            />

            {/* Vocal Bursts Toolbar */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-neutral-400 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Insert Vocal Bursts &amp; Backchannels</span>
                </span>
                <span className="text-[10px] text-neutral-500">Click to insert at cursor</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {VOCAL_BURSTS.map((burst) => (
                  <button
                    key={burst.tag}
                    type="button"
                    onClick={() => insertTag(burst.tag)}
                    title={burst.description}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 text-xs font-mono transition-colors group"
                  >
                    <span>{burst.icon}</span>
                    <span className="group-hover:text-indigo-300">{burst.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Voice Comparison Studio */}
          <VoiceComparisonStudio
            text={text}
            initialVoice={selectedVoice}
            initialStyle={style}
            onAdoptPreset={(chosenVoice, chosenStyle) => {
              setSelectedVoice(chosenVoice);
              setStyle(chosenStyle);
            }}
            onAudioGenerated={onAudioGenerated}
          />
        </div>
      )}

      {/* Pending Review & Trim Card (When review & trim before saving is enabled) */}
      {pendingUnsavedAudio && (
        <div className="p-4.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/60 shadow-xl space-y-3.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-indigo-900/60 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-indigo-500/20 text-cyan-300 border border-indigo-500/30">
                <Scissors className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-100 flex items-center gap-2">
                  <span>{t.pendingReviewTitle}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                    Pending History Commit
                  </span>
                </h4>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  {t.pendingReviewDesc}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSavePendingFull}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 transition-colors"
            >
              {t.saveFullDirectly}
            </button>
          </div>

          <AudioTrimTool
            audio={pendingUnsavedAudio}
            onSaveTrimmed={(trimmed) => {
              onAudioGenerated(trimmed);
              setLatestAudio(trimmed);
              setPendingUnsavedAudio(null);
              setShowTrimmer(false);
            }}
            onCancel={() => {
              handleSavePendingFull();
            }}
          />
        </div>
      )}

      {/* Generated Speech Output Station & Trim Tool (When audio is available and not pending) */}
      {!pendingUnsavedAudio && latestAudio && (
        <div className="p-4.5 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-xl space-y-3.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-xs">
                {latestAudio.voice?.charAt(0) || 'V'}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs font-bold text-neutral-100">{latestAudio.title}</h4>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-950 text-cyan-300 border border-neutral-800">
                    {latestAudio.voice}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">
                    {typeof latestAudio.duration === 'number' ? `${latestAudio.duration}s` : ''}
                  </span>
                  {latestAudio.normalized && (
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/80"
                      title={
                        latestAudio.originalPeakDb
                          ? `Auto-Normalized from ${latestAudio.originalPeakDb} dBFS to -1.0 dBFS Peak`
                          : 'Auto-Normalized to -1.0 dBFS Peak'
                      }
                    >
                      {t.normalizedBadge}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-400 line-clamp-1 mt-0.5">
                  {latestAudio.text}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleTogglePreviewPlay}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-medium border border-neutral-700 transition-colors"
              >
                {isPlayingPreview ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>{t.pauseAudio}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t.playAudio}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowTrimmer(!showTrimmer)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  showTrimmer
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-sm'
                    : 'bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>{showTrimmer ? t.hideTrimmer : t.trimAudio}</span>
              </button>

              <a
                href={latestAudio.audioUrl}
                download={`${latestAudio.title.replace(/[^a-z0-9]/gi, '_')}.wav`}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-medium border border-neutral-700 transition-colors"
                title="Download Audio (.wav)"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.exportWav}</span>
              </a>
            </div>
          </div>

          {/* Expanded Trim Station */}
          {showTrimmer && (
            <div className="pt-2">
              <AudioTrimTool
                audio={latestAudio}
                onSaveTrimmed={(trimmed) => {
                  onAudioGenerated(trimmed);
                  setLatestAudio(trimmed);
                  setShowTrimmer(false);
                }}
                onCancel={() => setShowTrimmer(false)}
              />
            </div>
          )}
        </div>
      )}

      {/* D3-Powered Fundamental Frequency (F0) Intonation Contour Visualizer */}
      <F0ContourVisualizer
        audioUrl={latestAudio?.audioUrl || null}
        title={latestAudio?.title}
        voiceName={latestAudio?.voice || selectedVoice}
      />

      <ScriptAssistantModal
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        mode="single"
        onApplySingle={(aiText, aiStyle, aiVoice) => handleApplyAiScript(aiText, aiStyle, aiVoice)}
        onApplyDialogue={() => {}}
      />
    </div>
  );
};
