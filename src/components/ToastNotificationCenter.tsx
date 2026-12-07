import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Layers,
  Play,
  Pause,
  X,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  ExternalLink,
} from 'lucide-react';
import { AudioGeneration, BatchTask } from '../types/tts';

export interface ToastNotification {
  id: string;
  type: 'batch_success' | 'batch_error' | 'batch_complete' | 'info';
  title: string;
  message?: string;
  task?: BatchTask;
  audio?: AudioGeneration;
  timestamp: number;
  durationMs?: number;
}

interface ToastNotificationCenterProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  onPlayAudio: (audio: AudioGeneration) => void;
  onNavigateToBatch: () => void;
  currentAudioTrack?: AudioGeneration | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  desktopPermission: NotificationPermission | 'unsupported';
  onRequestDesktopPermission: () => void;
}

export const ToastNotificationCenter: React.FC<ToastNotificationCenterProps> = ({
  toasts,
  onDismiss,
  onClearAll,
  onPlayAudio,
  onNavigateToBatch,
  currentAudioTrack,
  soundEnabled,
  onToggleSound,
  desktopPermission,
  onRequestDesktopPermission,
}) => {
  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notifications"
      className="fixed bottom-22 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm sm:max-w-md w-full pointer-events-none"
    >
      {/* Quick Settings & Bulk Action Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-neutral-900/90 border border-neutral-800 backdrop-blur-md text-[11px] font-medium text-neutral-300 shadow-xl pointer-events-auto select-none">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 font-semibold text-neutral-200">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            Batch Alerts
          </span>
          <span className="text-neutral-500">·</span>
          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-800 transition-colors ${
              soundEnabled ? 'text-cyan-400' : 'text-neutral-500'
            }`}
            title={soundEnabled ? 'Chime sound is active. Click to mute.' : 'Chime sound is muted. Click to enable.'}
          >
            {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
            <span className="text-[10px]">{soundEnabled ? 'Chime' : 'Muted'}</span>
          </button>

          {/* Desktop Notification Toggle */}
          {desktopPermission !== 'unsupported' && (
            <button
              onClick={onRequestDesktopPermission}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-800 transition-colors ${
                desktopPermission === 'granted'
                  ? 'text-emerald-400'
                  : 'text-amber-400 hover:text-amber-300'
              }`}
              title={
                desktopPermission === 'granted'
                  ? 'Desktop alerts enabled for background tabs'
                  : 'Click to enable desktop alerts when working in other tabs'
              }
            >
              {desktopPermission === 'granted' ? (
                <Bell className="w-3 h-3" />
              ) : (
                <BellOff className="w-3 h-3" />
              )}
              <span className="text-[10px]">
                {desktopPermission === 'granted' ? 'Desktop' : 'Enable OS Alerts'}
              </span>
            </button>
          )}
        </div>

        {toasts.length > 1 && (
          <button
            onClick={onClearAll}
            className="text-[10px] text-neutral-400 hover:text-white transition-colors"
          >
            Clear all ({toasts.length})
          </button>
        )}
      </div>

      {/* Stacked Toast Cards */}
      <div className="flex flex-col gap-2 pointer-events-auto">
        {toasts.slice(0, 4).map((toast) => (
          <ToastCard
            key={toast.id}
            toast={toast}
            onDismiss={() => onDismiss(toast.id)}
            onPlayAudio={onPlayAudio}
            onNavigateToBatch={onNavigateToBatch}
            isPlayingThisTrack={currentAudioTrack?.id === toast.audio?.id}
          />
        ))}
      </div>
    </aside>
  );
};

interface ToastCardProps {
  toast: ToastNotification;
  onDismiss: () => void;
  onPlayAudio: (audio: AudioGeneration) => void;
  onNavigateToBatch: () => void;
  isPlayingThisTrack: boolean;
}

const ToastCard: React.FC<ToastCardProps> = ({
  toast,
  onDismiss,
  onPlayAudio,
  onNavigateToBatch,
  isPlayingThisTrack,
}) => {
  const duration = toast.durationMs || 7000;
  const [timeLeft, setTimeLeft] = useState(duration);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isHovered) return;

    const interval = 50;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= interval) {
          clearInterval(timerRef.current!);
          onDismiss();
          return 0;
        }
        return prev - interval;
      });
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isHovered, onDismiss]);

  const progressPercent = Math.max(0, Math.min(100, (timeLeft / duration) * 100));

  const isSuccess = toast.type === 'batch_success';
  const isComplete = toast.type === 'batch_complete';
  const isError = toast.type === 'batch_error';

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden rounded-2xl p-3.5 backdrop-blur-xl transition-all shadow-2xl ${
        isSuccess
          ? 'bg-neutral-900/95 border border-emerald-500/30 shadow-emerald-950/20'
          : isComplete
          ? 'bg-neutral-900/95 border border-cyan-500/40 shadow-cyan-950/20'
          : isError
          ? 'bg-neutral-900/95 border border-rose-500/40 shadow-rose-950/20'
          : 'bg-neutral-900/95 border border-neutral-700/60 shadow-black/40'
      }`}
    >
      {/* Top Header Row */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2">
          {isSuccess && (
            <div className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          )}
          {isComplete && (
            <div className="p-1 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Sparkles className="w-4 h-4" />
            </div>
          )}
          {isError && (
            <div className="p-1 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertCircle className="w-4 h-4" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-neutral-100">
                {toast.title}
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400">
                Batch
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="text-neutral-500 hover:text-neutral-200 p-0.5 rounded hover:bg-neutral-800 transition-colors"
          title="Dismiss alert"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Task & Audio Details */}
      <div className="mt-2 space-y-1.5">
        {toast.task && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-neutral-400">Voice:</span>
            <span className="font-mono text-cyan-300 font-semibold px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/50">
              {toast.task.voice}
            </span>
            {toast.audio?.duration && (
              <span className="text-neutral-400 font-mono text-[10px]">
                ⏱ {toast.audio.duration.toFixed(1)}s
              </span>
            )}
          </div>
        )}

        {toast.message && (
          <p className="text-xs text-neutral-300 font-sans line-clamp-2 leading-relaxed bg-neutral-950/50 p-2 rounded-lg border border-neutral-800/60">
            "{toast.message}"
          </p>
        )}
      </div>

      {/* Action Buttons */}
      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-neutral-800/60">
        <div className="flex items-center gap-2">
          {toast.audio && (
            <button
              onClick={() => onPlayAudio(toast.audio!)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-md shadow-indigo-600/30 transition-all active:scale-95"
              title="Preview synthesized speech in audio player"
            >
              <Play className="w-3 h-3 fill-white" />
              <span>{isPlayingThisTrack ? 'Listening...' : 'Preview Audio'}</span>
            </button>
          )}

          <button
            onClick={onNavigateToBatch}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-medium transition-colors"
            title="Open Batch Queue tab"
          >
            <Layers className="w-3 h-3 text-cyan-400" />
            <span>Open Queue</span>
          </button>
        </div>

        <span className="text-[10px] text-neutral-500 font-mono">
          {Math.ceil(timeLeft / 1000)}s
        </span>
      </div>

      {/* Bottom Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-800">
        <div
          className={`h-full transition-all duration-75 ${
            isSuccess
              ? 'bg-emerald-400'
              : isComplete
              ? 'bg-cyan-400'
              : isError
              ? 'bg-rose-400'
              : 'bg-neutral-400'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
};
