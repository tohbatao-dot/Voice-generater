import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  Sliders,
  Zap,
} from 'lucide-react';
import { DialogueTurn, VoiceName, AudioGeneration, PresetTemplate } from '../types/tts';
import { AVAILABLE_VOICES, VOCAL_BURSTS, BACKCHANNELS } from '../data/voices';
import { ScriptAssistantModal } from './ScriptAssistantModal';
import { useLanguage } from '../i18n/LanguageContext';

interface DialogueStudioProps {
  onAudioGenerated: (audio: AudioGeneration) => void;
  loadedPreset?: PresetTemplate | null;
}

export const DialogueStudio: React.FC<DialogueStudioProps> = ({
  onAudioGenerated,
  loadedPreset,
}) => {
  const { t } = useLanguage();
  const [speaker1, setSpeaker1] = useState<{ name: string; voice: VoiceName; style: string }>({
    name: 'Alex',
    voice: 'Puck',
    style: 'Enthusiastic, bright podcast host',
  });

  const [speaker2, setSpeaker2] = useState<{ name: string; voice: VoiceName; style: string }>({
    name: 'Sam',
    voice: 'Kore',
    style: 'Curious, articulate co-host',
  });

  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>([
    {
      id: 'turn-1',
      speaker: 'Alex',
      text: 'Welcome back everyone! <breath> Today we are diving into generative speech modeling.',
      style: 'Enthusiastic, welcoming',
    },
    {
      id: 'turn-2',
      speaker: 'Sam',
      text: "That's right, |yeah| it has been a huge week for audio synthesis.",
      style: 'Engaging, thoughtful nod',
    },
    {
      id: 'turn-3',
      speaker: 'Alex',
      text: 'And honestly, <laugh> hearing natural backchanneling and breathing pauses completely changes the feeling.',
      style: 'Spontaneous warm laugh',
    },
    {
      id: 'turn-4',
      speaker: 'Sam',
      text: 'Exactly! |mhm| It sounds like two genuine human beings talking in a studio room.',
      style: 'Affirmative, resonant agreement',
    },
  ]);

  // Sync when a preset is loaded from showcase
  useEffect(() => {
    if (loadedPreset && loadedPreset.mode === 'dialogue') {
      if (loadedPreset.speaker1) setSpeaker1(loadedPreset.speaker1);
      if (loadedPreset.speaker2) setSpeaker2(loadedPreset.speaker2);
      if (loadedPreset.dialogue && loadedPreset.dialogue.length > 0) {
        setDialogueTurns(
          loadedPreset.dialogue.map((d, i) => ({
            id: `turn-preset-${Date.now()}-${i}`,
            speaker: d.speaker,
            text: d.text,
            style: d.style || '',
          }))
        );
      }
    }
  }, [loadedPreset]);

  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);

  const addTurn = (defaultSpeaker?: string) => {
    const nextSpeaker = defaultSpeaker || (dialogueTurns[dialogueTurns.length - 1]?.speaker === speaker1.name ? speaker2.name : speaker1.name);
    const newTurn: DialogueTurn = {
      id: `turn-${Date.now()}`,
      speaker: nextSpeaker,
      text: '',
      style: '',
    };
    setDialogueTurns([...dialogueTurns, newTurn]);
  };

  const removeTurn = (id: string) => {
    if (dialogueTurns.length <= 1) return;
    setDialogueTurns(dialogueTurns.filter((t) => t.id !== id));
  };

  const updateTurn = (id: string, field: 'speaker' | 'text' | 'style', val: string) => {
    setDialogueTurns(
      dialogueTurns.map((t) => (t.id === id ? { ...t, [field]: val } : t))
    );
  };

  const insertTagInTurn = (turnId: string, tag: string) => {
    setDialogueTurns(
      dialogueTurns.map((t) => {
        if (t.id === turnId) {
          return {
            ...t,
            text: t.text ? `${t.text} ${tag}` : tag,
          };
        }
        return t;
      })
    );
  };

  const handleSynthesize = async () => {
    if (dialogueTurns.length === 0 || isSynthesizing) return;

    // Validate that all turns have text
    const emptyTurns = dialogueTurns.filter((t) => !t.text.trim());
    if (emptyTurns.length > 0) {
      setError('Please provide dialogue text for all script lines.');
      return;
    }

    setIsSynthesizing(true);
    setError(null);

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'dialogue',
          speaker1,
          speaker2,
          dialogueParts: dialogueTurns.map((t) => ({
            speaker: t.speaker,
            text: t.text.trim(),
            style: t.style?.trim() || undefined,
          })),
          autoNormalize: true,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to synthesize dialogue');
      }

      const audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
      const newGeneration: AudioGeneration = {
        id: `gen-${Date.now()}`,
        title: `${speaker1.name} & ${speaker2.name}: ${dialogueTurns[0]?.text.slice(0, 30)}...`,
        mode: 'dialogue',
        dialogue: dialogueTurns,
        speaker1,
        speaker2,
        audioUrl,
        duration: data.duration || 12,
        createdAt: Date.now(),
        normalized: data.normalized,
        originalPeakDb: data.originalPeakDb,
        targetPeakDb: data.targetPeakDb,
        endingCleaned: Boolean(data.endingCleaned ?? true),
      };

      onAudioGenerated(newGeneration);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error synthesizing dialogue');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleApplyAiDialogue = (
    aiDialogue: Array<{ speaker: string; text: string; style?: string }>
  ) => {
    if (!aiDialogue || aiDialogue.length === 0) return;
    const newTurns: DialogueTurn[] = aiDialogue.map((item, idx) => ({
      id: `turn-ai-${Date.now()}-${idx}`,
      speaker: item.speaker || (idx % 2 === 0 ? speaker1.name : speaker2.name),
      text: item.text,
      style: item.style || '',
    }));
    setDialogueTurns(newTurns);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800/80">
        <div>
          <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>{t.dialogueTitle}</span>
            <span className="text-[11px] font-mono font-normal px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              gemini-3.8-flash-tts
            </span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {t.dialogueSubtitle}
          </p>
        </div>

        <button
          onClick={() => setIsAssistantOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 text-xs font-medium border border-neutral-800 transition-colors shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>{t.dialogueAiAssistant}</span>
        </button>
      </div>

      {/* Speaker Configuration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Speaker 1 */}
        <div className="p-4 rounded-2xl bg-neutral-900/80 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" />
              <span>Speaker 1</span>
            </span>
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-neutral-400">Voice:</label>
              <select
                value={speaker1.voice}
                onChange={(e) =>
                  setSpeaker1({ ...speaker1, voice: e.target.value as VoiceName })
                }
                className="bg-neutral-950 border border-neutral-800 text-neutral-200 text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-indigo-500"
              >
                {AVAILABLE_VOICES.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-1">
              <label className="text-[11px] text-neutral-500 block mb-1">Name</label>
              <input
                type="text"
                value={speaker1.name}
                onChange={(e) => setSpeaker1({ ...speaker1, name: e.target.value })}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="col-span-2">
              <label className="text-[11px] text-neutral-500 block mb-1">
                Tone / Persona
              </label>
              <input
                type="text"
                value={speaker1.style}
                onChange={(e) => setSpeaker1({ ...speaker1, style: e.target.value })}
                placeholder="e.g. Enthusiastic podcast host"
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Speaker 2 */}
        <div className="p-4 rounded-2xl bg-neutral-900/80 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" />
              <span>Speaker 2</span>
            </span>
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-neutral-400">Voice:</label>
              <select
                value={speaker2.voice}
                onChange={(e) =>
                  setSpeaker2({ ...speaker2, voice: e.target.value as VoiceName })
                }
                className="bg-neutral-950 border border-neutral-800 text-neutral-200 text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-indigo-500"
              >
                {AVAILABLE_VOICES.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-1">
              <label className="text-[11px] text-neutral-500 block mb-1">Name</label>
              <input
                type="text"
                value={speaker2.name}
                onChange={(e) => setSpeaker2({ ...speaker2, name: e.target.value })}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="col-span-2">
              <label className="text-[11px] text-neutral-500 block mb-1">
                Tone / Persona
              </label>
              <input
                type="text"
                value={speaker2.style}
                onChange={(e) => setSpeaker2({ ...speaker2, style: e.target.value })}
                placeholder="e.g. Articulate co-host"
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dialogue Script Turns */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-200">
            Dialogue Script ({dialogueTurns.length} turns)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => addTurn(speaker1.name)}
              className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs font-medium border border-neutral-800 transition-colors flex items-center gap-1"
            >
              <Plus className="w-3 h-3 text-indigo-400" />
              <span>Add {speaker1.name}</span>
            </button>
            <button
              onClick={() => addTurn(speaker2.name)}
              className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs font-medium border border-neutral-800 transition-colors flex items-center gap-1"
            >
              <Plus className="w-3 h-3 text-purple-400" />
              <span>Add {speaker2.name}</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {dialogueTurns.map((turn, index) => {
            const isSpeaker1 = turn.speaker === speaker1.name;
            return (
              <div
                key={turn.id}
                className="p-4 rounded-xl bg-neutral-900/70 border border-neutral-800/80 hover:border-neutral-700/80 transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-neutral-500 w-4">
                      {index + 1}.
                    </span>
                    <select
                      value={turn.speaker}
                      onChange={(e) => updateTurn(turn.id, 'speaker', e.target.value)}
                      className={`text-xs font-semibold px-2 py-1 rounded-lg border focus:outline-none ${
                        isSpeaker1
                          ? 'bg-indigo-950/40 text-indigo-300 border-indigo-500/30'
                          : 'bg-purple-950/40 text-purple-300 border-purple-500/30'
                      }`}
                    >
                      <option value={speaker1.name}>{speaker1.name}</option>
                      <option value={speaker2.name}>{speaker2.name}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <Sliders className="w-3 h-3 text-neutral-500" />
                      <input
                        type="text"
                        value={turn.style || ''}
                        onChange={(e) => updateTurn(turn.id, 'style', e.target.value)}
                        placeholder="Turn delivery style (e.g. laughing, whisper)"
                        className="bg-neutral-950 border border-neutral-800/80 text-[11px] text-neutral-300 rounded px-2 py-0.5 w-44 sm:w-56 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <button
                      onClick={() => removeTurn(turn.id)}
                      disabled={dialogueTurns.length <= 1}
                      className="p-1 text-neutral-500 hover:text-red-400 disabled:opacity-30 disabled:hover:text-neutral-500 transition-colors"
                      title="Remove turn"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={turn.text}
                  onChange={(e) => updateTurn(turn.id, 'text', e.target.value)}
                  placeholder={`What does ${turn.speaker} say? Insert <breath>, <laugh> or |yeah| for natural cadence...`}
                  className="w-full bg-neutral-950/80 border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-indigo-500 transition-colors resize-none leading-relaxed"
                />

                {/* Quick burst inserters for this turn */}
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  <span className="text-neutral-500 text-[10px] flex items-center gap-1 mr-1">
                    <Zap className="w-2.5 h-2.5 text-amber-400" /> Quick tags:
                  </span>
                  {['<breath>', '<laugh>', '<gasp>', '|yeah|', '|mhm|', '|right|'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertTagInTurn(turn.id, tag)}
                      className="px-2 py-0.5 rounded bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-mono text-neutral-400 hover:text-indigo-300 transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/80 text-xs text-red-300 leading-relaxed shadow-lg">
          {error}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={() => addTurn()}
          className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 text-xs font-semibold border border-neutral-800 flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4 text-indigo-400" />
          <span>Add Turn</span>
        </button>

        <button
          onClick={handleSynthesize}
          disabled={isSynthesizing}
          className="py-3 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center gap-2.5 shadow-xl shadow-indigo-600/30 transition-all active:scale-[0.99]"
        >
          {isSynthesizing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Synthesizing Dialogue with Gemini 3.8 Flash TTS...</span>
            </>
          ) : (
            <>
              <Users className="w-4 h-4" />
              <span>Synthesize Dual Dialogue</span>
            </>
          )}
        </button>
      </div>

      <ScriptAssistantModal
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        mode="dialogue"
        speaker1Name={speaker1.name}
        speaker2Name={speaker2.name}
        onApplySingle={() => {}}
        onApplyDialogue={handleApplyAiDialogue}
      />
    </div>
  );
};
