import React, { useState, useId } from 'react';
import {
  X,
  Sliders,
  Check,
  Sparkles,
  Volume2,
  FileText,
  AlertCircle,
  HelpCircle,
  Zap,
} from 'lucide-react';
import { BatchTask, VoiceName } from '../types/tts';
import { AVAILABLE_VOICES, VOCAL_BURSTS, STYLE_SUGGESTIONS } from '../data/voices';

export interface BulkEditApplyParams {
  updateVoice: boolean;
  voice: VoiceName;
  updateStyle: boolean;
  styleMode: 'replace' | 'append' | 'clear';
  styleValue: string;
  targetScope: 'all-selected' | 'pending-only';
  resetCompletedToPending?: boolean;
}

interface BatchBulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTasks: BatchTask[];
  onApply: (params: BulkEditApplyParams) => void;
}

export const BatchBulkEditModal: React.FC<BatchBulkEditModalProps> = ({
  isOpen,
  onClose,
  selectedTasks,
  onApply,
}) => {
  const updateVoiceCheckboxId = useId();
  const updateStyleCheckboxId = useId();
  const resetCompletedCheckboxId = useId();

  // Voice update state
  const [updateVoice, setUpdateVoice] = useState<boolean>(true);
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>('Kore');

  // Style update state
  const [updateStyle, setUpdateStyle] = useState<boolean>(false);
  const [styleMode, setStyleMode] = useState<'replace' | 'append' | 'clear'>('replace');
  const [styleValue, setStyleValue] = useState<string>('');

  // Scope filter state
  const [targetScope, setTargetScope] = useState<'pending-only' | 'all-selected'>('pending-only');
  const [resetCompleted, setResetCompleted] = useState<boolean>(false);

  // Preview toggle
  const [showPreview, setShowPreview] = useState<boolean>(true);

  if (!isOpen) return null;

  const pendingCount = selectedTasks.filter(
    (t) => t.status === 'pending' || t.status === 'error'
  ).length;
  const completedCount = selectedTasks.filter((t) => t.status === 'completed').length;

  const targetTasks =
    targetScope === 'pending-only'
      ? selectedTasks.filter((t) => t.status === 'pending' || t.status === 'error')
      : selectedTasks;

  const canApply = (updateVoice || updateStyle) && targetTasks.length > 0;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApply) return;

    onApply({
      updateVoice,
      voice: selectedVoice,
      updateStyle,
      styleMode,
      styleValue: styleValue.trim(),
      targetScope,
      resetCompletedToPending: resetCompleted && targetScope === 'all-selected',
    });

    onClose();
  };

  const handleInsertTag = (tag: string) => {
    setStyleValue((prev) => (prev ? `${prev} ${tag}` : tag));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800/80 bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-sm">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-neutral-100">
                  Bulk Edit Tasks
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                  {selectedTasks.length} selected
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Batch configure voice profiles and style instructions for queue items simultaneously.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Target Scope Selection */}
          <div className="p-3.5 rounded-xl bg-neutral-950/80 border border-neutral-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
                Target Queue Items
              </span>
              <span className="text-[11px] text-neutral-500 font-mono">
                {pendingCount} Pending/Error · {completedCount} Completed
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                  targetScope === 'pending-only'
                    ? 'bg-cyan-950/30 border-cyan-500/60 text-neutral-100'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <input
                  type="radio"
                  name="targetScope"
                  value="pending-only"
                  checked={targetScope === 'pending-only'}
                  onChange={() => setTargetScope('pending-only')}
                  className="mt-0.5 text-cyan-500 focus:ring-cyan-500"
                />
                <div>
                  <div className="font-semibold text-neutral-200">
                    Pending & Failed Tasks Only ({pendingCount})
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                    Recommended. Safely modifies only un-synthesized items.
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                  targetScope === 'all-selected'
                    ? 'bg-cyan-950/30 border-cyan-500/60 text-neutral-100'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <input
                  type="radio"
                  name="targetScope"
                  value="all-selected"
                  checked={targetScope === 'all-selected'}
                  onChange={() => setTargetScope('all-selected')}
                  className="mt-0.5 text-cyan-500 focus:ring-cyan-500"
                />
                <div>
                  <div className="font-semibold text-neutral-200">
                    All Selected Tasks ({selectedTasks.length})
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                    Includes completed audio tasks.
                  </div>
                </div>
              </label>
            </div>

            {targetScope === 'all-selected' && completedCount > 0 && (
              <label
                htmlFor={resetCompletedCheckboxId}
                className="flex items-center gap-2 pt-1 text-[11px] text-amber-300/90 font-medium cursor-pointer"
              >
                <input
                  id={resetCompletedCheckboxId}
                  type="checkbox"
                  checked={resetCompleted}
                  onChange={(e) => setResetCompleted(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-amber-500 bg-neutral-900 border-neutral-700"
                />
                <span>
                  Reset completed tasks back to &quot;pending&quot; status for re-synthesis with new profile
                </span>
              </label>
            )}
          </div>

          {/* Section 1: Voice Profile Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor={updateVoiceCheckboxId}
                className="flex items-center gap-2 cursor-pointer select-none"
              >
                <input
                  id={updateVoiceCheckboxId}
                  type="checkbox"
                  checked={updateVoice}
                  onChange={(e) => setUpdateVoice(e.target.checked)}
                  className="w-4 h-4 rounded text-cyan-500 focus:ring-cyan-500 bg-neutral-900 border-neutral-700"
                />
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                  Update Voice Profile
                </span>
              </label>
              {updateVoice && (
                <span className="text-[11px] text-cyan-400 font-mono">
                  Target: {selectedVoice}
                </span>
              )}
            </div>

            {updateVoice && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {AVAILABLE_VOICES.map((v) => {
                  const isSelected = selectedVoice === v.name;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => setSelectedVoice(v.name)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-md shadow-cyan-950/40 ring-1 ring-cyan-500/40'
                          : 'bg-neutral-950/60 border-neutral-800 text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-neutral-100">
                          {v.name}
                        </span>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-cyan-500 text-neutral-950 flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <div className="text-[10px] text-cyan-400/80 font-mono mb-1">
                        {v.gender}
                      </div>
                      <p className="text-[11px] text-neutral-400 line-clamp-1 leading-tight">
                        {v.tone}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Style Direction Setting */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor={updateStyleCheckboxId}
                className="flex items-center gap-2 cursor-pointer select-none"
              >
                <input
                  id={updateStyleCheckboxId}
                  type="checkbox"
                  checked={updateStyle}
                  onChange={(e) => setUpdateStyle(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-500 focus:ring-indigo-500 bg-neutral-900 border-neutral-700"
                />
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Update Style Direction & Persona
                </span>
              </label>
              {updateStyle && (
                <span className="text-[11px] text-indigo-400 font-mono capitalize">
                  Mode: {styleMode}
                </span>
              )}
            </div>

            {updateStyle && (
              <div className="space-y-3 p-4 rounded-xl bg-neutral-950/60 border border-neutral-800">
                {/* Mode selector */}
                <div className="flex items-center gap-1.5 p-1 bg-neutral-900 rounded-lg border border-neutral-800/80">
                  <button
                    type="button"
                    onClick={() => setStyleMode('replace')}
                    className={`flex-1 py-1 text-xs font-medium rounded transition-colors ${
                      styleMode === 'replace'
                        ? 'bg-neutral-800 text-neutral-100 shadow-sm font-semibold'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Replace Style
                  </button>
                  <button
                    type="button"
                    onClick={() => setStyleMode('append')}
                    className={`flex-1 py-1 text-xs font-medium rounded transition-colors ${
                      styleMode === 'append'
                        ? 'bg-neutral-800 text-neutral-100 shadow-sm font-semibold'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Append to Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setStyleMode('clear')}
                    className={`flex-1 py-1 text-xs font-medium rounded transition-colors ${
                      styleMode === 'clear'
                        ? 'bg-neutral-800 text-neutral-100 shadow-sm font-semibold text-rose-300'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Clear Style
                  </button>
                </div>

                {styleMode !== 'clear' ? (
                  <>
                    <div>
                      <input
                        type="text"
                        value={styleValue}
                        onChange={(e) => setStyleValue(e.target.value)}
                        placeholder={
                          styleMode === 'replace'
                            ? 'e.g. Enthusiastic podcast narrator with crisp pacing...'
                            : 'e.g. Speak with warm cadence and natural pauses...'
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-900 border border-neutral-700/80 text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    {/* Quick Style presets */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-semibold">
                        Quick Preset Directions
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {STYLE_SUGGESTIONS.slice(0, 6).map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setStyleValue(preset)}
                            className="px-2 py-0.5 text-[11px] rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/60 text-neutral-300 hover:text-white transition-colors truncate max-w-xs"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Vocal burst tags */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-semibold flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5 text-amber-400" />
                        Speech Bursts &amp; Backchannels
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {VOCAL_BURSTS.slice(0, 5).map((vb) => (
                          <button
                            key={vb.tag}
                            type="button"
                            onClick={() => handleInsertTag(vb.tag)}
                            className="px-2 py-0.5 text-[10px] font-mono rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-indigo-300 transition-colors"
                            title={vb.description}
                          >
                            {vb.icon} {vb.tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-neutral-400 italic">
                    This will remove custom style direction from all {targetTasks.length} targeted tasks, reverting them to neutral delivery.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Section 3: Live Preview Table */}
          <div className="border border-neutral-800/80 rounded-xl overflow-hidden bg-neutral-950/40">
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-neutral-900/60 text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>Impact Preview ({targetTasks.length} tasks will update)</span>
              </div>
              <span className="text-[11px] font-mono text-cyan-400">
                {showPreview ? 'Hide' : 'Show'}
              </span>
            </button>

            {showPreview && (
              <div className="max-h-44 overflow-y-auto divide-y divide-neutral-800/50 p-1">
                {targetTasks.length === 0 ? (
                  <div className="p-4 text-center text-xs text-neutral-500">
                    No tasks match the selected target scope.
                  </div>
                ) : (
                  targetTasks.map((t, idx) => {
                    const newVoice = updateVoice ? selectedVoice : t.voice;
                    let newStyle = t.style;
                    if (updateStyle) {
                      if (styleMode === 'replace') newStyle = styleValue;
                      else if (styleMode === 'append')
                        newStyle = t.style ? `${t.style}; ${styleValue}` : styleValue;
                      else if (styleMode === 'clear') newStyle = undefined;
                    }

                    return (
                      <div
                        key={t.id}
                        className="px-3 py-2 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-neutral-500">
                              #{idx + 1}
                            </span>
                            <span className="font-medium text-neutral-200 truncate">
                              {t.title || t.text.slice(0, 24)}
                            </span>
                            <span
                              className={`text-[9px] font-mono px-1 rounded ${
                                t.status === 'completed'
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                  : t.status === 'error'
                                  ? 'bg-rose-950 text-rose-400'
                                  : 'bg-neutral-800 text-neutral-400'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                            {t.text}
                          </p>
                        </div>

                        <div className="text-right shrink-0 font-mono text-[11px] space-y-0.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-neutral-500">{t.voice}</span>
                            <span className="text-neutral-600">→</span>
                            <span
                              className={
                                updateVoice
                                  ? 'text-cyan-300 font-semibold'
                                  : 'text-neutral-400'
                              }
                            >
                              {newVoice}
                            </span>
                          </div>
                          {updateStyle && (
                            <div className="text-[10px] text-indigo-300 truncate max-w-[140px]">
                              {styleMode === 'clear' ? '(cleared)' : newStyle || '(none)'}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-800 bg-neutral-950/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={!canApply}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-cyan-950/40 transition-all active:scale-95"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Apply to {targetTasks.length} Tasks</span>
          </button>
        </div>
      </div>
    </div>
  );
};
