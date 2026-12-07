import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  Plus,
  Trash2,
  Sparkles,
  Check,
  Zap,
  Sliders,
  Volume2,
  Clock,
  Layers,
} from 'lucide-react';
import { VoiceName } from '../types/tts';
import { VOCAL_BURSTS, STYLE_SUGGESTIONS } from '../data/voices';

export interface SavedStylePreset {
  id: string;
  name: string;
  style: string;
  voice: VoiceName;
  tags: string[];
  createdAt: number;
  isCustom?: boolean;
}

const DEFAULT_PRESETS: SavedStylePreset[] = [
  {
    id: 'preset-podcast',
    name: 'Dynamic Tech Podcast',
    style: 'Enthusiastic, bright podcast host with warm cadence and natural pauses',
    voice: 'Puck',
    tags: ['<breath>', '<laugh>', '140 wpm'],
    createdAt: Date.now() - 10000000,
    isCustom: false,
  },
  {
    id: 'preset-documentary',
    name: 'Deep Nature Documentary',
    style: 'Deep, resonant, authoritative baritone with cinematic gravitas and measured tempo',
    voice: 'Charon',
    tags: ['<breath>', 'measured tempo'],
    createdAt: Date.now() - 9000000,
    isCustom: false,
  },
  {
    id: 'preset-meditation',
    name: 'Mindful Sleep & Meditation',
    style: 'Soft-spoken, gentle whispery cadence with peaceful pauses and tranquil breath',
    voice: 'Zephyr',
    tags: ['<breath>', '<sigh>', 'gentle'],
    createdAt: Date.now() - 8000000,
    isCustom: false,
  },
  {
    id: 'preset-storyteller',
    name: 'Rugged Fantasy Storyteller',
    style: 'Grounded, textured character voice with dramatic anticipation and rugged warmth',
    voice: 'Fenrir',
    tags: ['<gasp>', '<chuckle>', 'dramatic'],
    createdAt: Date.now() - 7000000,
    isCustom: false,
  },
  {
    id: 'preset-audiobook',
    name: 'Articulate Literary Narrator',
    style: 'Warm, balanced, articulate narration with expressive tonal shifts for literature',
    voice: 'Kore',
    tags: ['<breath>', 'articulate', 'audiobook'],
    createdAt: Date.now() - 6000000,
    isCustom: false,
  },
  {
    id: 'preset-dramatic',
    name: 'Expressive Poetry & Theater',
    style: 'Lyrical, radiant cadence with high dynamic range, theatrical phrasing, and vivid emotion',
    voice: 'Aoede',
    tags: ['<breath>', '<gasp>', 'expressive'],
    createdAt: Date.now() - 5000000,
    isCustom: false,
  },
];

const STORAGE_KEY = 'voxcraft_custom_style_presets';

interface StylePresetsLibraryProps {
  currentStyle: string;
  currentVoice: VoiceName;
  onApplyPreset: (preset: { style: string; voice: VoiceName; name: string }) => void;
}

export const StylePresetsLibrary: React.FC<StylePresetsLibraryProps> = ({
  currentStyle,
  currentVoice,
  onApplyPreset,
}) => {
  const [presets, setPresets] = useState<SavedStylePreset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return [...parsed, ...DEFAULT_PRESETS];
        }
      }
    } catch {
      // Fallback
    }
    return DEFAULT_PRESETS;
  });

  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [newPresetName, setNewPresetName] = useState<string>('');
  const [newPresetTags, setNewPresetTags] = useState<string>('');
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);

  const saveCustomPresets = (updated: SavedStylePreset[]) => {
    setPresets(updated);
    try {
      const customOnly = updated.filter((p) => p.isCustom);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSaveCurrentAsPreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;

    const tagsArray = newPresetTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const newPreset: SavedStylePreset = {
      id: `custom-${Date.now()}`,
      name: newPresetName.trim(),
      style: currentStyle || 'Neutral balanced delivery',
      voice: currentVoice,
      tags: tagsArray.length > 0 ? tagsArray : ['custom', currentVoice],
      createdAt: Date.now(),
      isCustom: true,
    };

    const updated = [newPreset, ...presets];
    saveCustomPresets(updated);
    setNewPresetName('');
    setNewPresetTags('');
    setIsCreating(false);
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = presets.filter((p) => p.id !== id);
    saveCustomPresets(updated);
  };

  const handleSelect = (preset: SavedStylePreset) => {
    onApplyPreset({
      name: preset.name,
      style: preset.style,
      voice: preset.voice,
    });
    setAppliedPresetId(preset.id);
    setTimeout(() => setAppliedPresetId(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Header and Add Button */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
            <span>Style Direction Presets</span>
          </h4>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Save and reuse your custom combinations of pacing, vocal gestures, and Gemini voice profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Save Current Style</span>
        </button>
      </div>

      {/* Save current form */}
      {isCreating && (
        <form
          onSubmit={handleSaveCurrentAsPreset}
          className="p-3.5 rounded-xl bg-neutral-950 border border-indigo-500/40 space-y-3 animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-300">
            <span>Save Current Configuration as Preset</span>
            <span className="text-[10px] font-mono text-neutral-400">
              Voice: {currentVoice}
            </span>
          </div>

          <div className="space-y-2">
            <div>
              <label className="text-[10px] uppercase font-mono text-neutral-400 block mb-1">
                Preset Name
              </label>
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="e.g. My Warm Interview Host"
                className="w-full px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
                autoFocus
              />
            </div>

            <div>
              <label className="text-[10px] uppercase font-mono text-neutral-400 block mb-1">
                Tags / Pacing notes (comma-separated)
              </label>
              <input
                type="text"
                value={newPresetTags}
                onChange={(e) => setNewPresetTags(e.target.value)}
                placeholder="e.g. <breath>, 130 wpm, warm"
                className="w-full px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="text-[11px] text-neutral-400 bg-neutral-900/60 p-2 rounded border border-neutral-800">
              <span className="font-semibold text-neutral-300">Current style snapshot:</span>{' '}
              <span className="italic">{currentStyle || '(No custom style direction)'}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3 py-1 text-xs text-neutral-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newPresetName.trim()}
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-semibold text-white shadow-md transition-colors"
            >
              Save Preset
            </button>
          </div>
        </form>
      )}

      {/* Preset Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {presets.map((preset) => {
          const isApplied = appliedPresetId === preset.id;
          return (
            <div
              key={preset.id}
              onClick={() => handleSelect(preset)}
              className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                isApplied
                  ? 'bg-emerald-950/40 border-emerald-500 text-white shadow-md'
                  : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-900/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-bold text-neutral-100 truncate">
                    {preset.name}
                  </span>
                  {preset.isCustom && (
                    <span className="text-[9px] font-mono px-1 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/60 shrink-0">
                      custom
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 text-cyan-300 border border-neutral-700/60">
                    {preset.voice}
                  </span>
                  {isApplied && (
                    <div className="w-4 h-4 rounded-full bg-emerald-500 text-neutral-950 flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}
                  {preset.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteCustom(preset.id, e)}
                      className="text-neutral-500 hover:text-rose-400 p-0.5 transition-colors"
                      title="Delete custom preset"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                {preset.style}
              </p>

              {preset.tags && preset.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {preset.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-900/80 text-neutral-400 border border-neutral-800"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
