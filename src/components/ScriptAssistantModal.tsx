import React, { useState } from 'react';
import { Sparkles, X, Loader2, ArrowRight } from 'lucide-react';
import { VoiceName } from '../types/tts';

interface ScriptAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'single' | 'dialogue';
  speaker1Name?: string;
  speaker2Name?: string;
  onApplySingle: (text: string, style?: string, voice?: VoiceName) => void;
  onApplyDialogue: (
    dialogue: Array<{ speaker: string; text: string; style?: string }>
  ) => void;
}

export const ScriptAssistantModal: React.FC<ScriptAssistantModalProps> = ({
  isOpen,
  onClose,
  mode,
  speaker1Name = 'Alex',
  speaker2Name = 'Sam',
  onApplySingle,
  onApplyDialogue,
}) => {
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickIdeas =
    mode === 'dialogue'
      ? [
          'A heated tech debate on whether local AI will replace cloud computing',
          'Two nature explorers encountering a rare bioluminescent jellyfish',
          'A humorous coffee shop chat about trying to meditate in a noisy city',
        ]
      : [
          'A cozy bedtime story about an ancient clockmaker living in the stars',
          'A punchy, visionary keynote introduction for a revolutionary audio synth',
          'A guided mindful breathwork session helping a busy professional unwind',
        ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/script-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          mode,
          speaker1Name,
          speaker2Name,
        }),
      });

      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error || 'Failed to generate script');
      }

      if (mode === 'dialogue') {
        const dialogueList = json.data?.dialogue;
        if (Array.isArray(dialogueList) && dialogueList.length > 0) {
          onApplyDialogue(dialogueList);
          onClose();
        } else {
          throw new Error('Dialogue response format was invalid.');
        }
      } else {
        const text = json.data?.text;
        const style = json.data?.suggestedStyle;
        const voice = json.data?.suggestedVoice;
        if (text) {
          onApplySingle(text, style, voice);
          onClose();
        } else {
          throw new Error('Script response text was empty.');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error generating script');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-neutral-100">
                AI Script Crafter
              </h3>
              <p className="text-xs text-neutral-400">
                Generate speech scripts with vocal bursts & backchannels
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              What should this voice script be about?
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'dialogue'
                  ? `e.g. A fast-paced conversation between ${speaker1Name} and ${speaker2Name} discussing space tourism...`
                  : 'e.g. A cinematic opening monologue for an upcoming sci-fi game trailer...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-100 text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none placeholder:text-neutral-600"
              autoFocus
            />
          </div>

          <div>
            <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-2">
              Quick Concept Prompts
            </span>
            <div className="space-y-1.5">
              {quickIdeas.map((idea, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setPrompt(idea)}
                  className="w-full text-left text-xs px-3 py-2 rounded-lg bg-neutral-950/60 hover:bg-neutral-800/80 text-neutral-300 hover:text-white border border-neutral-800/80 transition-colors flex items-center justify-between group"
                >
                  <span className="truncate mr-2">{idea}</span>
                  <ArrowRight className="w-3 h-3 text-neutral-600 group-hover:text-indigo-400 transition-colors shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Drafting with Gemini...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Script</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
