import React, { useState, useEffect, useRef } from 'react';
import { Header, StudioTab } from './components/Header';
import { SoloVoiceStudio } from './components/SoloVoiceStudio';
import { DialogueStudio } from './components/DialogueStudio';
import { BatchQueueStudio } from './components/BatchQueueStudio';
import { PresetGallery } from './components/PresetGallery';
import { GenerationHistory } from './components/GenerationHistory';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { ToastNotificationCenter, ToastNotification } from './components/ToastNotificationCenter';
import { playTaskCompleteChime, playBatchFinishedChime } from './utils/notificationSound';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendDesktopNotification,
  triggerTabAlert,
} from './utils/browserNotifications';
import { AudioGeneration, PresetTemplate, BatchTask, VoiceName } from './types/tts';
import { Radio } from 'lucide-react';

const STORAGE_KEY = 'voxcraft_audio_history';
const BATCH_STORAGE_KEY = 'voxcraft_batch_tasks';
const BATCH_LAST_AUTOSAVE_KEY = 'voxcraft_batch_last_autosave';
const NOTIF_SOUND_KEY = 'voxcraft_notif_sound_enabled';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('solo');
  const [currentAudio, setCurrentAudio] = useState<AudioGeneration | null>(null);
  const [history, setHistory] = useState<AudioGeneration[]>([]);
  const [batchTasks, setBatchTasks] = useState<BatchTask[]>([]);
  const [loadedPreset, setLoadedPreset] = useState<PresetTemplate | null>(null);
  const [isBatchProcessing, setIsBatchProcessing] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(NOTIF_SOUND_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(BATCH_LAST_AUTOSAVE_KEY);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  });

  // Keep a ref to the latest batchTasks for the interval
  const batchTasksRef = useRef<BatchTask[]>(batchTasks);
  useEffect(() => {
    batchTasksRef.current = batchTasks;
  }, [batchTasks]);

  // Check desktop notification permission on mount
  useEffect(() => {
    setDesktopPermission(getNotificationPermission());
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NOTIF_SOUND_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const handleRequestDesktopPermission = async () => {
    const perm = await requestNotificationPermission();
    setDesktopPermission(perm);
    if (perm === 'granted') {
      sendDesktopNotification('VoxCraft Alerts Enabled', {
        body: 'You will receive desktop alerts when batch tasks finish in other tabs.',
      });
    }
  };

  const addToast = (toastData: Omit<ToastNotification, 'id' | 'timestamp'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newToast: ToastNotification = {
      ...toastData,
      id,
      timestamp: Date.now(),
    };
    setToasts((prev) => [newToast, ...prev.slice(0, 3)]);
  };

  // Load history and batch queue from localStorage on initial mount
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(STORAGE_KEY);
      if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory);
        if (Array.isArray(parsedHistory)) {
          setHistory(parsedHistory);
          if (parsedHistory.length > 0) {
            setCurrentAudio(parsedHistory[0]);
          }
        }
      }

      const savedBatch = localStorage.getItem(BATCH_STORAGE_KEY);
      if (savedBatch) {
        const parsedBatch = JSON.parse(savedBatch);
        if (Array.isArray(parsedBatch)) {
          setBatchTasks(parsedBatch);
        }
      }
    } catch (e) {
      console.error('Failed to parse storage data', e);
    }
  }, []);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Save history to localStorage and update sync status
  const saveHistory = (items: AudioGeneration[]) => {
    setHistory(items);
    setIsSyncing(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
      const timestamp = Date.now();
      setLastAutoSavedAt(timestamp);
    } catch (e) {
      console.warn('Failed to save history to localStorage', e);
    } finally {
      setTimeout(() => setIsSyncing(false), 600);
    }
  };

  /**
   * Safely persists batch queue to localStorage with QuotaExceeded fallback protection.
   */
  const persistBatchQueueToStorage = (tasks: BatchTask[]) => {
    const timestamp = Date.now();
    setIsSyncing(true);
    try {
      localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(tasks.slice(0, 50)));
      localStorage.setItem(BATCH_LAST_AUTOSAVE_KEY, String(timestamp));
      setLastAutoSavedAt(timestamp);
    } catch (quotaError) {
      console.warn('LocalStorage quota limit reached, saving slimmed tasks', quotaError);
      try {
        // Fallback: keep heavy audioUrl only for the 3 newest items, but preserve all task metadata
        const slimTasks = tasks.slice(0, 50).map((t, idx) => {
          if (idx >= 3 && t.resultAudio) {
            return {
              ...t,
              resultAudio: {
                ...t.resultAudio,
                audioUrl: '',
              },
            };
          }
          return t;
        });
        localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(slimTasks));
        localStorage.setItem(BATCH_LAST_AUTOSAVE_KEY, String(timestamp));
        setLastAutoSavedAt(timestamp);
      } catch (fallbackError) {
        console.error('Failed to save batch queue even with slim fallback:', fallbackError);
      }
    } finally {
      setTimeout(() => setIsSyncing(false), 600);
    }
  };

  // Save batch tasks state and persist immediately
  const saveBatchTasks = (tasks: BatchTask[]) => {
    setBatchTasks(tasks);
    persistBatchQueueToStorage(tasks);
  };

  // Periodic auto-save mechanism: guarantees save every 30 seconds
  useEffect(() => {
    const AUTO_SAVE_INTERVAL_MS = 30000; // 30 seconds

    const intervalId = setInterval(() => {
      if (batchTasksRef.current && batchTasksRef.current.length > 0) {
        persistBatchQueueToStorage(batchTasksRef.current);
      }
    }, AUTO_SAVE_INTERVAL_MS);

    // Safeguard: flush to localStorage when tab is hidden or closing
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && batchTasksRef.current.length > 0) {
        persistBatchQueueToStorage(batchTasksRef.current);
      }
    };

    const handleBeforeUnload = () => {
      if (batchTasksRef.current.length > 0) {
        persistBatchQueueToStorage(batchTasksRef.current);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const handleAudioGenerated = (audio: AudioGeneration) => {
    setCurrentAudio(audio);
    const updated = [audio, ...history.filter((h) => h.id !== audio.id)].slice(0, 30);
    saveHistory(updated);
  };

  const handleAddToBatchQueue = (item: {
    title: string;
    text: string;
    voice: VoiceName;
    style?: string;
  }) => {
    const newTask: BatchTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: item.title,
      text: item.text,
      voice: item.voice,
      style: item.style,
      status: 'pending',
      createdAt: Date.now(),
    };
    saveBatchTasks([...batchTasks, newTask]);
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = history.filter((h) => h.id !== id);
    saveHistory(updated);
    if (currentAudio?.id === id) {
      setCurrentAudio(updated.length > 0 ? updated[0] : null);
    }
  };

  const handleClearHistory = () => {
    saveHistory([]);
    setCurrentAudio(null);
  };

  const handleTrackCleaned = (
    trackId: string,
    cleanedUrl: string,
    cleanedDuration: number
  ) => {
    setCurrentAudio((prev) =>
      prev && prev.id === trackId
        ? { ...prev, audioUrl: cleanedUrl, duration: cleanedDuration, endingCleaned: true }
        : prev
    );
    setHistory((prev) => {
      const hasTrack = prev.some((item) => item.id === trackId);
      if (!hasTrack) return prev;
      const updated = prev.map((item) =>
        item.id === trackId
          ? { ...item, audioUrl: cleanedUrl, duration: cleanedDuration, endingCleaned: true }
          : item
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated.slice(0, 30)));
      } catch {}
      return updated;
    });
  };

  const handleBatchTaskCompleted = (task: BatchTask, audio: AudioGeneration) => {
    // 1. In-App Rich Toast with Play Preview & Jump to Queue
    addToast({
      type: 'batch_success',
      title: `Synthesized: ${task.title || 'Batch Speech Item'}`,
      message: task.text.length > 90 ? `${task.text.slice(0, 90)}...` : task.text,
      task,
      audio,
      durationMs: 7000,
    });

    // 2. Audible Pleasant Chime
    if (soundEnabled) {
      playTaskCompleteChime();
    }

    // 3. Desktop Native Notification (ideal for users working in other browser tabs/apps)
    sendDesktopNotification(`Speech Synthesized: ${task.title || 'Batch Task'}`, {
      body: `Voice: ${task.voice} • "${task.text.slice(0, 80)}"`,
      tag: `voxcraft-task-${task.id}`,
      onClick: () => {
        setActiveTab('batch');
      },
    });

    // 4. Tab Title alert when browser tab is inactive
    triggerTabAlert(task.title || 'Batch Item');
  };

  const handleBatchTaskFailed = (task: BatchTask, error: string) => {
    addToast({
      type: 'batch_error',
      title: `Synthesis Failed: ${task.title || 'Task'}`,
      message: error,
      task,
      durationMs: 9000,
    });
  };

  const handleBatchAllCompleted = (completedCount: number) => {
    if (completedCount > 0) {
      addToast({
        type: 'batch_complete',
        title: 'Batch Queue Complete! 🎉',
        message: `Successfully synthesized all ${completedCount} speech audio items.`,
        durationMs: 9000,
      });

      if (soundEnabled) {
        playBatchFinishedChime();
      }

      sendDesktopNotification('Batch Queue Finished! 🎉', {
        body: `All ${completedCount} speech tasks have finished synthesizing.`,
        tag: 'voxcraft-batch-complete',
        onClick: () => {
          setActiveTab('batch');
        },
      });
    }
  };

  const handleLoadPreset = (preset: PresetTemplate) => {
    setLoadedPreset(preset);
    if (preset.mode === 'dialogue') {
      setActiveTab('dialogue');
    } else {
      setActiveTab('solo');
    }
  };

  const pendingBatchCount = batchTasks.filter(
    (t) => t.status === 'pending' || t.status === 'processing'
  ).length;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Top App Header */}
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        historyCount={history.length}
        batchCount={pendingBatchCount}
        isBatchProcessing={isBatchProcessing}
        isSyncing={isSyncing}
        lastSyncedAt={lastAutoSavedAt}
      />

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-44 sm:pb-40">
        {/* Model Spec Notice Banner */}
        <div className="mb-6 p-4 rounded-2xl bg-neutral-900/50 border border-neutral-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-neutral-400">
          <div className="flex items-center gap-2.5 text-neutral-300">
            <Radio className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>
              Engineered exclusively with{' '}
              <strong className="text-white font-mono">gemini-3.8-flash-tts</strong>{' '}
              for flagship voice design, sequential batch queues, and natural pacing.
            </span>
          </div>
          <div className="flex items-center gap-3 text-neutral-500 font-mono text-[11px] shrink-0">
            <span>24.0 kHz Master</span>
            <span>·</span>
            <span>Sequential Queue</span>
            <span>·</span>
            <span>WAV Export</span>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'solo' && (
          <SoloVoiceStudio
            onAudioGenerated={handleAudioGenerated}
            loadedPreset={loadedPreset}
            onAddToQueue={handleAddToBatchQueue}
            activeAudio={currentAudio}
          />
        )}

        {activeTab === 'dialogue' && (
          <DialogueStudio
            onAudioGenerated={handleAudioGenerated}
            loadedPreset={loadedPreset}
          />
        )}

        {/* Batch Queue is persistent in DOM so queue execution continues seamlessly in background when user navigates other tabs */}
        <div className={activeTab === 'batch' ? 'block' : 'hidden'}>
          <BatchQueueStudio
            tasks={batchTasks}
            onUpdateTasks={saveBatchTasks}
            onAudioGenerated={handleAudioGenerated}
            onPlayAudio={(audio) => setCurrentAudio(audio)}
            lastAutoSavedAt={lastAutoSavedAt}
            onManualSave={() => persistBatchQueueToStorage(batchTasksRef.current)}
            onTaskCompleted={handleBatchTaskCompleted}
            onTaskFailed={handleBatchTaskFailed}
            onBatchAllCompleted={handleBatchAllCompleted}
            onProcessingStateChange={setIsBatchProcessing}
          />
        </div>

        {activeTab === 'presets' && (
          <PresetGallery
            onLoadPreset={handleLoadPreset}
            onAudioGenerated={handleAudioGenerated}
          />
        )}

        {activeTab === 'history' && (
          <GenerationHistory
            history={history}
            onPlayItem={(item) => setCurrentAudio(item)}
            onDeleteItem={handleDeleteHistoryItem}
            onClearAll={handleClearHistory}
          />
        )}
      </main>

      {/* Floating Toast Notification Center */}
      <ToastNotificationCenter
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onClearAll={() => setToasts([])}
        onPlayAudio={(audio) => setCurrentAudio(audio)}
        onNavigateToBatch={() => setActiveTab('batch')}
        currentAudioTrack={currentAudio}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        desktopPermission={desktopPermission}
        onRequestDesktopPermission={handleRequestDesktopPermission}
      />

      {/* Fixed Studio Audio Player & Big Download MP3 Button */}
      <AudioPlayerBar
        currentTrack={currentAudio}
        onClearTrack={() => setCurrentAudio(null)}
        onTrackCleaned={handleTrackCleaned}
      />
    </div>
  );
}
