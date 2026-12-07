import React from 'react';
import { Volume2, Users, LayoutGrid, History, Radio, Layers, Languages, Cloud, Check, Loader2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export type StudioTab = 'solo' | 'dialogue' | 'batch' | 'presets' | 'history';

interface HeaderProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  historyCount: number;
  batchCount?: number;
  isBatchProcessing?: boolean;
  isSyncing?: boolean;
  lastSyncedAt?: number | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  historyCount,
  batchCount = 0,
  isBatchProcessing = false,
  isSyncing = false,
  lastSyncedAt = null,
}) => {
  const { language, setLanguage, t } = useLanguage();

  return (
    <header className="border-b border-neutral-800 bg-neutral-950/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand identity */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-600/25">
            <Radio className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">
                VoxCraft
              </h1>
              <span className="text-[10px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                gemini-3.8-flash-tts
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 hidden sm:block truncate max-w-xs md:max-w-md">
              {t.brandTagline}
            </p>
          </div>
        </div>

        {/* Studio Navigation & Language Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1">
          {/* Studio Navigation Tabs */}
          <nav className="flex items-center gap-1 p-1 bg-neutral-900 border border-neutral-800 rounded-xl shrink-0">
            <button
              onClick={() => onTabChange('solo')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'solo'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>{t.tabSolo}</span>
            </button>

            <button
              onClick={() => onTabChange('dialogue')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'dialogue'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-purple-400" />
              <span>{t.tabDialogue}</span>
            </button>

            <button
              onClick={() => onTabChange('batch')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'batch'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t.tabBatch}</span>
              {isBatchProcessing && (
                <span
                  className="relative flex h-2 w-2"
                  title={t.activeBatchAlert}
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
                </span>
              )}
              {batchCount > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                  {batchCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onTabChange('presets')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'presets'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t.tabShowcase}</span>
            </button>

            <button
              onClick={() => onTabChange('history')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'history'
                  ? 'bg-neutral-800 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>{t.tabHistory}</span>
              {historyCount > 0 && (
                <span className="text-[10px] font-mono px-1 rounded bg-neutral-700/60 text-neutral-300">
                  {historyCount}
                </span>
              )}
            </button>
          </nav>

          {/* Cloud Storage Synchronization Indicator */}
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-xs shrink-0 select-none shadow-sm"
            title={
              isSyncing
                ? 'Saving batch queue & history to persistent cloud storage...'
                : lastSyncedAt
                ? `Batch queue & history synced to persistent storage at ${new Date(
                    lastSyncedAt
                  ).toLocaleTimeString()}`
                : 'Synced to persistent storage'
            }
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                <span className="text-[11px] font-mono text-cyan-300">
                  {t.cloudSyncSyncing}
                </span>
              </>
            ) : (
              <>
                <div className="relative flex items-center justify-center">
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                </div>
                <span className="text-[11px] font-mono text-emerald-300 font-medium flex items-center gap-1">
                  <span>{t.cloudSyncSynced}</span>
                  <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />
                </span>
              </>
            )}
          </div>

          {/* App Language Change Option: English / Hindi */}
          <div
            className="flex items-center gap-1 p-1 bg-neutral-900 border border-neutral-800 rounded-xl shrink-0 shadow-sm"
            role="group"
            aria-label="Language selector"
          >
            <Languages className="w-3.5 h-3.5 text-neutral-400 ml-1 mr-0.5" />
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                language === 'en'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50'
              }`}
              title="Switch app language to English"
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                language === 'hi'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50'
              }`}
              title="ऐप की भाषा हिंदी में बदलें (Switch to Hindi)"
            >
              हिंदी
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
