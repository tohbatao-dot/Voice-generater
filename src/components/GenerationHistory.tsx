import React, { useState, useMemo } from 'react';
import {
  Play,
  Download,
  Trash2,
  Clock,
  Volume2,
  Users,
  Calendar,
  Search,
  X,
} from 'lucide-react';
import { AudioGeneration } from '../types/tts';
import { useLanguage } from '../i18n/LanguageContext';

interface GenerationHistoryProps {
  history: AudioGeneration[];
  onPlayItem: (item: AudioGeneration) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

export const GenerationHistory: React.FC<GenerationHistoryProps> = ({
  history,
  onPlayItem,
  onDeleteItem,
  onClearAll,
}) => {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredHistory = useMemo(() => {
    if (!searchQuery.trim()) return history;
    const q = searchQuery.toLowerCase().trim();
    return history.filter((item) => {
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchVoice = item.voice?.toLowerCase().includes(q);
      const matchSpeaker1Voice = item.speaker1?.voice?.toLowerCase().includes(q);
      const matchSpeaker2Voice = item.speaker2?.voice?.toLowerCase().includes(q);
      const matchSpeaker1Name = item.speaker1?.name?.toLowerCase().includes(q);
      const matchSpeaker2Name = item.speaker2?.name?.toLowerCase().includes(q);
      const matchText = item.text?.toLowerCase().includes(q);

      return (
        matchTitle ||
        matchVoice ||
        matchSpeaker1Voice ||
        matchSpeaker2Voice ||
        matchSpeaker1Name ||
        matchSpeaker2Name ||
        matchText
      );
    });
  }, [history, searchQuery]);

  const downloadTrack = (track: AudioGeneration) => {
    const a = document.createElement('a');
    a.href = track.audioUrl;
    const cleanTitle = (track.title || 'voxcraft_audio')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_');
    a.download = `${cleanTitle}_${track.createdAt}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800/80">
        <div>
          <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>{t.historyTitle}</span>
            <span className="text-xs font-mono font-normal text-neutral-500">
              ({history.length})
            </span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {t.historySubtitle}
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={onClearAll}
            className="text-xs text-neutral-400 hover:text-red-400 px-3 py-1.5 rounded-lg border border-neutral-800 hover:border-red-900/40 transition-colors flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.clearHistoryButton}</span>
          </button>
        )}
      </div>

      {history.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchHistoryPlaceholder}
              className="w-full pl-9.5 pr-9 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-200 placeholder:text-neutral-500 text-xs focus:outline-none focus:border-indigo-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 transition-colors"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchQuery && (
            <div className="flex items-center gap-2 text-xs text-neutral-400 px-1">
              <span>
                {t.searchFoundCount} <strong className="text-neutral-200">{filteredHistory.length}</strong> /{' '}
                {history.length}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[11px] text-indigo-400 hover:underline"
              >
                {t.searchReset}
              </button>
            </div>
          )}
        </div>
      )}

      {history.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-neutral-900/40 border border-neutral-800/60 p-8 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-200">{t.historyEmpty}</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            {t.historyEmptyDesc}
          </p>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="py-12 text-center rounded-2xl bg-neutral-900/40 border border-neutral-800/60 p-8 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
            <Search className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-200">
            {t.searchNoResults} &ldquo;{searchQuery}&rdquo;
          </h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            {t.searchNoResultsDesc}
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors inline-block"
          >
            {t.clearSearchButton}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredHistory.map((item) => (
            <div
              key={item.id}
              className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-neutral-700/80 transition-all group"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <button
                  onClick={() => onPlayItem(item)}
                  className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-600 hover:text-white flex items-center justify-center shrink-0 transition-colors shadow-sm"
                  title="Play recording"
                >
                  <Play className="w-4 h-4 fill-current translate-x-0.5" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-neutral-200 truncate">
                      {item.title}
                    </h4>
                    {item.normalized && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 shrink-0">
                        Normalized (-1.0 dBFS)
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-neutral-400 truncate mt-0.5">
                    {item.mode === 'dialogue'
                      ? `Dual: ${item.speaker1?.name} & ${item.speaker2?.name}`
                      : `Voice: ${item.voice || 'Kore'}`}
                    {item.style ? ` · ${item.style}` : ''}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-neutral-500 mt-1 font-mono">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.duration.toFixed(1)}s
                    </span>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <button
                  onClick={() => downloadTrack(item)}
                  className="p-2 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-white border border-neutral-700/50 transition-colors"
                  title="Download WAV"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteItem(item.id)}
                  className="p-2 rounded-lg bg-neutral-800/80 hover:bg-red-950/60 hover:border-red-800/60 text-neutral-400 hover:text-red-300 border border-neutral-700/50 transition-colors"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

