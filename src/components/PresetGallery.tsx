import React, { useState } from 'react';
import {
  Play,
  ArrowRight,
  Sparkles,
  Loader2,
  Radio,
  FileText,
  Volume2,
} from 'lucide-react';
import { PRESET_TEMPLATES } from '../data/voices';
import { PresetTemplate, AudioGeneration } from '../types/tts';

interface PresetGalleryProps {
  onLoadPreset: (preset: PresetTemplate) => void;
  onAudioGenerated: (audio: AudioGeneration) => void;
}

export const PresetGallery: React.FC<PresetGalleryProps> = ({
  onLoadPreset,
  onAudioGenerated,
}) => {
  const [synthesizingId, setSynthesizingId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const categories = ['all', 'Podcast', 'Documentary', 'Storytelling', 'Cinematic', 'Commercial', 'Wellness & Sleep'];

  const filteredPresets = PRESET_TEMPLATES.filter((p) => {
    if (filterCategory === 'all') return true;
    return p.category.toLowerCase() === filterCategory.toLowerCase();
  });

  const handleQuickSynthesize = async (preset: PresetTemplate) => {
    setSynthesizingId(preset.id);

    try {
      let bodyPayload: Record<string, unknown>;

      if (preset.mode === 'dialogue') {
        bodyPayload = {
          mode: 'dialogue',
          speaker1: preset.speaker1,
          speaker2: preset.speaker2,
          dialogueParts: preset.dialogue?.map((d) => ({
            speaker: d.speaker,
            text: d.text,
            style: d.style,
          })),
        };
      } else {
        bodyPayload = {
          mode: 'single',
          text: preset.text,
          voice: preset.voice,
          style: preset.style,
        };
      }

      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to synthesize preset');
      }

      const audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
      const newGeneration: AudioGeneration = {
        id: `gen-preset-${Date.now()}`,
        title: preset.title,
        mode: preset.mode,
        text: preset.text,
        voice: preset.voice,
        style: preset.style,
        speaker1: preset.speaker1,
        speaker2: preset.speaker2,
        audioUrl,
        duration: data.duration || 10,
        createdAt: Date.now(),
        endingCleaned: Boolean(data.endingCleaned ?? true),
      };

      onAudioGenerated(newGeneration);
    } catch (err) {
      console.error('Error synthesizing preset:', err);
    } finally {
      setSynthesizingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800/80">
        <div>
          <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>Showcase Gallery & Templates</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Explore curated demonstrations highlighting backchanneling, vocal bursts, dual-speaker drama, and emotional pacing.
          </p>
        </div>

        {/* Clean Interactive Category Filter Buttons */}
        <div className="flex items-center gap-1 p-1 bg-neutral-900 border border-neutral-800 rounded-xl overflow-x-auto max-w-full">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap capitalize ${
                filterCategory === cat
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredPresets.map((preset) => {
          const isSynthesizing = synthesizingId === preset.id;
          return (
            <div
              key={preset.id}
              className="bg-neutral-900/80 border border-neutral-800/90 hover:border-neutral-700/80 rounded-2xl overflow-hidden flex flex-col justify-between transition-all group shadow-xl hover:shadow-2xl hover:shadow-indigo-950/20"
            >
              <div>
                {/* Aesthetic Preset Thumbnail */}
                {preset.thumbnailUrl ? (
                  <div className="relative aspect-video w-full overflow-hidden bg-neutral-950 select-none">
                    <img
                      src={preset.thumbnailUrl}
                      alt={preset.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/30 to-black/40 pointer-events-none" />

                    {/* Badges Overlay */}
                    <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
                      <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg backdrop-blur-md bg-neutral-950/75 border border-white/10 text-[11px] font-medium text-neutral-200 shadow-md">
                        {preset.mode === 'dialogue' ? (
                          <Radio className="w-3 h-3 text-purple-400" />
                        ) : (
                          <Volume2 className="w-3 h-3 text-cyan-400" />
                        )}
                        <span>{preset.mode === 'dialogue' ? 'Dual Dialogue' : 'Solo Narration'}</span>
                      </span>

                      <span className="px-2 py-0.5 rounded-lg backdrop-blur-md bg-neutral-950/75 border border-white/10 text-[10px] font-mono text-neutral-300 uppercase tracking-wider shadow-md">
                        {preset.category}
                      </span>
                    </div>

                    {/* Quick Synthesize Floating Play Button */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 backdrop-blur-[2px]">
                      <button
                        onClick={() => handleQuickSynthesize(preset)}
                        disabled={isSynthesizing}
                        className="p-3 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/40 transform translate-y-1 group-hover:translate-y-0 transition-all active:scale-95 disabled:opacity-50"
                        title="Quick Synthesize Speech"
                      >
                        {isSynthesizing ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Play className="w-5 h-5 fill-white translate-x-0.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Fallback Header if no thumbnail */
                  <div className="p-4 pb-0 flex items-center justify-between text-xs text-neutral-500">
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {preset.mode === 'dialogue' ? (
                        <Radio className="w-3.5 h-3.5 text-purple-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                      <span className="font-medium text-neutral-300">
                        {preset.mode === 'dialogue' ? 'Dual Dialogue' : 'Solo Narration'}
                      </span>
                    </div>
                    <span className="text-[11px]">{preset.category}</span>
                  </div>
                )}

                {/* Card Body */}
                <div className="p-5 space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-neutral-100 group-hover:text-indigo-300 transition-colors">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 line-clamp-2 leading-relaxed">
                      {preset.tagline}
                    </p>
                  </div>

                  {/* Script Snippet */}
                  <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/70 text-xs text-neutral-300 font-sans leading-relaxed line-clamp-3">
                    {preset.mode === 'dialogue' ? (
                      <div className="space-y-1">
                        {preset.dialogue?.slice(0, 2).map((d, i) => (
                          <p key={i} className="truncate">
                            <span className="font-semibold text-neutral-400">
                              {d.speaker}:
                            </span>{' '}
                            {d.text}
                          </p>
                        ))}
                      </div>
                    ) : (
                      preset.text
                    )}
                  </div>

                  {/* Voice & Style Info */}
                  <div className="text-[11px] text-neutral-500 flex items-center gap-2">
                    <span>Voice:</span>
                    <span className="text-neutral-300 font-mono">
                      {preset.mode === 'dialogue'
                        ? `${preset.speaker1?.voice} & ${preset.speaker2?.voice}`
                        : preset.voice}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="px-5 pb-5 pt-3.5 border-t border-neutral-800/60 flex items-center justify-between gap-2">
                <button
                  onClick={() => onLoadPreset(preset)}
                  className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 font-medium transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Load into Studio</span>
                </button>

                <button
                  onClick={() => handleQuickSynthesize(preset)}
                  disabled={isSynthesizing}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50"
                >
                  {isSynthesizing ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-white" />
                      <span>Synthesize</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
