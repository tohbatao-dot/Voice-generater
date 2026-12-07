import React, { useState, useRef, useEffect } from 'react';
import JSZip from 'jszip';
import {
  Layers,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Scissors,
  Sparkles,
  Volume2,
  Sliders,
  ArrowUp,
  ArrowDown,
  Copy,
  FolderDown,
  FileArchive,
  Save,
  Check,
  GripVertical,
  ChevronsUp,
  ChevronDown,
  FileAudio,
  Music,
} from 'lucide-react';
import { BatchTask, BatchTaskStatus, VoiceName, AudioGeneration } from '../types/tts';
import { AVAILABLE_VOICES, VOCAL_BURSTS, STYLE_SUGGESTIONS } from '../data/voices';
import { BatchBulkEditModal, BulkEditApplyParams } from './BatchBulkEditModal';

interface BatchQueueStudioProps {
  tasks: BatchTask[];
  onUpdateTasks: (tasks: BatchTask[]) => void;
  onAudioGenerated: (audio: AudioGeneration) => void;
  onPlayAudio: (audio: AudioGeneration) => void;
  lastAutoSavedAt?: number | null;
  onManualSave?: () => void;
  onTaskCompleted?: (task: BatchTask, audio: AudioGeneration) => void;
  onTaskFailed?: (task: BatchTask, error: string) => void;
  onBatchAllCompleted?: (completedCount: number) => void;
  onProcessingStateChange?: (isProcessing: boolean) => void;
}

export const BatchQueueStudio: React.FC<BatchQueueStudioProps> = ({
  tasks,
  onUpdateTasks,
  onAudioGenerated,
  onPlayAudio,
  lastAutoSavedAt,
  onManualSave,
  onTaskCompleted,
  onTaskFailed,
  onBatchAllCompleted,
  onProcessingStateChange,
}) => {
  // Input form state for adding individual tasks
  const [singleTitle, setSingleTitle] = useState<string>('');
  const [singleText, setSingleText] = useState<string>('');
  const [singleVoice, setSingleVoice] = useState<VoiceName>('Kore');
  const [singleStyle, setSingleStyle] = useState<string>('');

  // Bulk splitter form state
  const [bulkText, setBulkText] = useState<string>('');
  const [splitMethod, setSplitMethod] = useState<'paragraph' | 'line' | 'chunk'>('paragraph');
  const [bulkVoice, setBulkVoice] = useState<VoiceName>('Kore');
  const [bulkStyle, setBulkStyle] = useState<string>('Clear, professional delivery');
  const [bulkPrefix, setBulkPrefix] = useState<string>('Item');

  // Active creator tab: 'single' | 'bulk' | 'presets'
  const [creatorTab, setCreatorTab] = useState<'single' | 'bulk' | 'presets'>('single');

  // Execution state
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [zipProgress, setZipProgress] = useState<number>(0);
  const [saveNotice, setSaveNotice] = useState<boolean>(false);
  const [nowTick, setNowTick] = useState<number>(Date.now());
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Individual task audio export dropdown state
  const [openExportMenuTaskId, setOpenExportMenuTaskId] = useState<string | null>(null);
  const [exportingTaskId, setExportingTaskId] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'wav' | 'mp3' | null>(null);
  const exportDropdownRef = useRef<HTMLDivElement | null>(null);

  // Voice Preview state
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);
  const voiceAudioCacheRef = useRef<Record<string, string>>({});
  const previewAudioElementRef = useRef<HTMLAudioElement | null>(null);

  // Play short voice sample before batch processing begins
  const handlePreviewVoice = async (voice: VoiceName, e?: React.MouseEvent) => {
    e?.stopPropagation();

    // If currently previewing this voice, stop it
    if (previewingVoice === voice) {
      if (previewAudioElementRef.current) {
        previewAudioElementRef.current.pause();
        previewAudioElementRef.current = null;
      }
      setPreviewingVoice(null);
      return;
    }

    // Stop any existing playback
    if (previewAudioElementRef.current) {
      previewAudioElementRef.current.pause();
      previewAudioElementRef.current = null;
    }

    setPreviewingVoice(voice);

    try {
      let audioUrl = voiceAudioCacheRef.current[voice];

      if (!audioUrl) {
        const sampleText = `Hello, this is ${voice} speaking. Previewing speech synthesis.`;
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'single',
            text: sampleText,
            voice,
            style: 'Clear, natural preview',
            autoNormalize: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to generate voice preview');
        }
        audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
        voiceAudioCacheRef.current[voice] = audioUrl;
      }

      const audio = new Audio(audioUrl);
      previewAudioElementRef.current = audio;

      audio.onended = () => {
        setPreviewingVoice(null);
        previewAudioElementRef.current = null;
      };

      audio.onerror = () => {
        setPreviewingVoice(null);
        previewAudioElementRef.current = null;
      };

      await audio.play();
    } catch (err) {
      console.warn('Voice preview error:', err);
      setPreviewingVoice(null);
      previewAudioElementRef.current = null;
    }
  };

  // Bulk selection and edit modal state
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState<boolean>(false);

  const toggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllPending = () => {
    const pendingIds = tasks
      .filter((t) => t.status === 'pending' || t.status === 'error')
      .map((t) => t.id);
    setSelectedTaskIds(pendingIds);
  };

  const selectAll = () => {
    setSelectedTaskIds(tasks.map((t) => t.id));
  };

  const deselectAll = () => {
    setSelectedTaskIds([]);
  };

  const deleteSelected = () => {
    if (selectedTaskIds.length === 0) return;
    const remaining = tasks.filter((t) => !selectedTaskIds.includes(t.id));
    onUpdateTasks(remaining);
    setSelectedTaskIds([]);
  };

  const handleApplyBulkEdit = (params: BulkEditApplyParams) => {
    const updated = tasks.map((task) => {
      if (!selectedTaskIds.includes(task.id)) return task;
      if (params.targetScope === 'pending-only' && task.status === 'completed') {
        return task;
      }

      let newVoice = task.voice;
      if (params.updateVoice) {
        newVoice = params.voice;
      }

      let newStyle = task.style;
      if (params.updateStyle) {
        if (params.styleMode === 'replace') {
          newStyle = params.styleValue || undefined;
        } else if (params.styleMode === 'append') {
          newStyle = task.style ? `${task.style}; ${params.styleValue}` : params.styleValue;
        } else if (params.styleMode === 'clear') {
          newStyle = undefined;
        }
      }

      let newStatus = task.status;
      let resultAudio = task.resultAudio;
      if (task.status === 'completed' && params.resetCompletedToPending) {
        newStatus = 'pending';
        resultAudio = undefined;
      }

      return {
        ...task,
        voice: newVoice,
        style: newStyle,
        status: newStatus,
        resultAudio,
      };
    });

    onUpdateTasks(updated);
  };

  // Cancellation ref for pausing queue
  const isCancelledRef = useRef<boolean>(false);

  // Click outside listener to dismiss export menu
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(e.target as Node)
      ) {
        setOpenExportMenuTaskId(null);
      }
    };
    if (openExportMenuTaskId) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openExportMenuTaskId]);

  // Periodic tick for relative auto-save time display
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const formatAutoSaveTime = (timestamp?: number | null) => {
    if (!timestamp) return 'Waiting for interval';
    const diffSec = Math.max(0, Math.floor((nowTick - timestamp) / 1000));
    if (diffSec < 5) return 'just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const m = Math.floor(diffSec / 60);
    return `${m}m ago`;
  };

  // Stats calculation
  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const processingCount = tasks.filter((t) => t.status === 'processing').length;
  const errorCount = tasks.filter((t) => t.status === 'error').length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isCancelledRef.current = true;
    };
  }, []);

  // Sequential queue processor
  const startProcessingQueue = async () => {
    if (isProcessing) return;

    isCancelledRef.current = false;
    setIsProcessing(true);
    onProcessingStateChange?.(true);

    // Find all items that are pending or need processing
    let currentTasks = [...tasks];

    for (let i = 0; i < currentTasks.length; i++) {
      if (isCancelledRef.current) break;

      const current = currentTasks[i];
      if (current.status !== 'pending' && current.status !== 'error') {
        continue;
      }

      setActiveTaskId(current.id);

      // Mark current task as processing
      currentTasks = currentTasks.map((t) =>
        t.id === current.id ? { ...t, status: 'processing', error: undefined } : t
      );
      onUpdateTasks(currentTasks);

      try {
        let response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'single',
            text: current.text.trim(),
            voice: current.voice,
            style: current.style?.trim() || undefined,
          }),
        });

        let data = await response.json();

        // If 429 rate limit or retry requested, automatically back off and retry once
        if (response.status === 429 || data.status === 'RESOURCE_EXHAUSTED') {
          const waitMs = Math.min((data.retryDelay || 8) * 1000, 15000);
          console.warn(`[BatchQueue] Rate limit reached. Backing off ${waitMs / 1000}s before automatic retry...`);
          await new Promise((r) => setTimeout(r, waitMs));

          if (isCancelledRef.current) break;

          response = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'single',
              text: current.text.trim(),
              voice: current.voice,
              style: current.style?.trim() || undefined,
            }),
          });
          data = await response.json();
        }

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Speech synthesis failed');
        }

        const audioUrl = `data:${data.mimeType};base64,${data.audioBase64}`;
        const newAudio: AudioGeneration = {
          id: `gen-batch-${current.id}-${Date.now()}`,
          title: current.title || current.text.slice(0, 30),
          mode: 'single',
          text: current.text.trim(),
          voice: current.voice,
          style: current.style?.trim(),
          audioUrl,
          duration: data.duration || 5,
          createdAt: Date.now(),
          endingCleaned: Boolean(data.endingCleaned ?? true),
        };

        // Emit to global audio player & history
        onAudioGenerated(newAudio);

        const completedTask: BatchTask = {
          ...current,
          status: 'completed',
          resultAudio: newAudio,
          completedAt: Date.now(),
        };

        // Mark as completed
        currentTasks = currentTasks.map((t) =>
          t.id === current.id ? completedTask : t
        );
        onUpdateTasks(currentTasks);

        // Alert user via toast & notification callback
        onTaskCompleted?.(completedTask, newAudio);

        // 1-second pacing delay between batch tasks to avoid burst rate-limiting
        await new Promise((r) => setTimeout(r, 1000));
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : 'Unknown processing error';
        currentTasks = currentTasks.map((t) =>
          t.id === current.id ? { ...t, status: 'error', error: errMsg } : t
        );
        onUpdateTasks(currentTasks);
        onTaskFailed?.(current, errMsg);
      }
    }

    setActiveTaskId(null);
    setIsProcessing(false);
    onProcessingStateChange?.(false);

    if (!isCancelledRef.current) {
      const completedCount = currentTasks.filter((t) => t.status === 'completed').length;
      onBatchAllCompleted?.(completedCount);
    }
  };

  const pauseProcessing = () => {
    isCancelledRef.current = true;
    setIsProcessing(false);
    onProcessingStateChange?.(false);
    setActiveTaskId(null);
    // Reset currently processing items back to pending
    const updated = tasks.map((t) =>
      t.status === 'processing' ? { ...t, status: 'pending' as BatchTaskStatus } : t
    );
    onUpdateTasks(updated);
  };

  const handleRetrySingle = async (taskId: string) => {
    const updated = tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'pending' as BatchTaskStatus, error: undefined } : t
    );
    onUpdateTasks(updated);
  };

  const handleRetryAllFailed = () => {
    const updated = tasks.map((t) =>
      t.status === 'error' ? { ...t, status: 'pending' as BatchTaskStatus, error: undefined } : t
    );
    onUpdateTasks(updated);
  };

  const handleAddSingleTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleText.trim()) return;

    const newTask: BatchTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: singleTitle.trim() || `Task ${tasks.length + 1}`,
      text: singleText.trim(),
      voice: singleVoice,
      style: singleStyle.trim() || undefined,
      status: 'pending',
      createdAt: Date.now(),
    };

    onUpdateTasks([...tasks, newTask]);
    setSingleText('');
    setSingleTitle('');
  };

  const handleBulkSplit = () => {
    if (!bulkText.trim()) return;

    let parts: string[] = [];
    if (splitMethod === 'paragraph') {
      parts = bulkText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
    } else if (splitMethod === 'line') {
      parts = bulkText
        .split(/\n+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
    } else {
      // Chunk by ~250 characters on sentence boundaries
      const sentences = bulkText.match(/[^.!?]+[.!?]+/g) || [bulkText];
      let currentChunk = '';
      for (const sentence of sentences) {
        if ((currentChunk + ' ' + sentence).length > 250 && currentChunk) {
          parts.push(currentChunk.trim());
          currentChunk = sentence;
        } else {
          currentChunk = currentChunk ? `${currentChunk} ${sentence}` : sentence;
        }
      }
      if (currentChunk.trim()) {
        parts.push(currentChunk.trim());
      }
    }

    if (parts.length === 0) return;

    const newTasks: BatchTask[] = parts.map((chunk, idx) => ({
      id: `task-bulk-${Date.now()}-${idx}`,
      title: `${bulkPrefix.trim() || 'Item'} ${tasks.length + idx + 1}`,
      text: chunk,
      voice: bulkVoice,
      style: bulkStyle.trim() || undefined,
      status: 'pending',
      createdAt: Date.now() + idx,
    }));

    onUpdateTasks([...tasks, ...newTasks]);
    setBulkText('');
  };

  const loadPresetBatch = (type: 'audiobook' | 'notifications' | 'commercials') => {
    let sampleItems: Array<{ title: string; text: string; voice: VoiceName; style: string }> = [];

    if (type === 'audiobook') {
      sampleItems = [
        {
          title: 'Scene 1: The Departure',
          text: 'The morning mist clung to the cobblestones as Marcus strapped his pack to the saddle. <breath> It was time to leave.',
          voice: 'Charon',
          style: 'Deep, atmospheric fantasy narrative',
        },
        {
          title: 'Scene 2: Into the Whispering Forest',
          text: 'Within an hour, the stone road surrendered to pine needles. <gasp> A sudden branch snapped nearby.',
          voice: 'Fenrir',
          style: 'Tense, watchful suspense',
        },
        {
          title: 'Scene 3: The Sanctuary',
          text: 'Through the clearing, warm candlelight flickered behind high arches. <sigh> Safe at last.',
          voice: 'Kore',
          style: 'Relieved, gentle, peaceful',
        },
      ];
    } else if (type === 'notifications') {
      sampleItems = [
        {
          title: 'Notification: Incoming Call',
          text: 'Incoming voice call from Doctor Evans. Would you like to connect?',
          voice: 'Zephyr',
          style: 'Calm, crisp assistant',
        },
        {
          title: 'Notification: Goal Reached',
          text: 'Congratulations! <laugh> You have officially hit your ten thousand steps target for today.',
          voice: 'Puck',
          style: 'Upbeat, joyful celebration',
        },
        {
          title: 'Notification: Storm Alert',
          text: 'Weather warning: Severe thunderstorm approaching your area in fifteen minutes. Please take shelter.',
          voice: 'Charon',
          style: 'Serious, authoritative broadcast',
        },
        {
          title: 'Notification: Meditation Reminder',
          text: 'Time to pause and take three deep breaths with me. <breath> Inhale deeply...',
          voice: 'Zephyr',
          style: 'Soothing mindful guide',
        },
      ];
    } else {
      sampleItems = [
        {
          title: 'Promo 1: Hook',
          text: 'Are you ready to transform how your audience listens? <breath> Meet the future of vocal intelligence.',
          voice: 'Puck',
          style: 'High energy, magnetic commercial opening',
        },
        {
          title: 'Promo 2: Feature Highlight',
          text: 'With natural vocal bursts and breathing cues, every sentence feels handcrafted and alive.',
          voice: 'Kore',
          style: 'Clear, articulate product demonstration',
        },
        {
          title: 'Promo 3: Call to Action',
          text: 'Start crafting your audio project today. <breath> Visit the studio now.',
          voice: 'Charon',
          style: 'Inspiring, resonant brand outro',
        },
      ];
    }

    const batchTasks: BatchTask[] = sampleItems.map((item, idx) => ({
      id: `task-sample-${Date.now()}-${idx}`,
      title: item.title,
      text: item.text,
      voice: item.voice,
      style: item.style,
      status: 'pending',
      createdAt: Date.now() + idx,
    }));

    onUpdateTasks([...tasks, ...batchTasks]);
  };

  const removeTask = (id: string) => {
    onUpdateTasks(tasks.filter((t) => t.id !== id));
  };

  const clearCompleted = () => {
    onUpdateTasks(tasks.filter((t) => t.status !== 'completed'));
  };

  const clearAll = () => {
    if (isProcessing) pauseProcessing();
    onUpdateTasks([]);
  };

  const moveTask = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= tasks.length) return;
    const newTasks = [...tasks];
    const temp = newTasks[index];
    newTasks[index] = newTasks[targetIndex];
    newTasks[targetIndex] = temp;
    onUpdateTasks(newTasks);
  };

  const reorderTask = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= tasks.length ||
      toIndex >= tasks.length
    ) {
      return;
    }
    const newTasks = [...tasks];
    const [moved] = newTasks.splice(fromIndex, 1);
    newTasks.splice(toIndex, 0, moved);
    onUpdateTasks(newTasks);
  };

  const moveToTop = (index: number) => {
    if (index <= 0 || index >= tasks.length) return;
    const newTasks = [...tasks];
    const [item] = newTasks.splice(index, 1);

    // If there are already completed tasks, prioritize this right at the top of pending items
    const firstPendingIdx = newTasks.findIndex(
      (t) => t.status === 'pending' || t.status === 'error'
    );
    if (firstPendingIdx !== -1 && firstPendingIdx < index) {
      newTasks.splice(firstPendingIdx, 0, item);
    } else {
      newTasks.unshift(item);
    }
    onUpdateTasks(newTasks);
  };

  /**
   * Aggregates all successfully generated audio files from the queue
   * into a single ZIP archive containing .wav files and an index manifest.
   */
  const downloadAllAsZip = async () => {
    const completedTasks = tasks.filter((t) => t.status === 'completed' && t.resultAudio);
    if (completedTasks.length === 0 || isZipping) return;

    setIsZipping(true);
    setZipProgress(5);

    try {
      const zip = new JSZip();
      const audioFolder = zip.folder('audio_files');

      const manifest: Array<{
        index: number;
        filename: string;
        title: string;
        voice: string;
        style?: string;
        text: string;
        durationSeconds: number;
      }> = [];

      for (let i = 0; i < completedTasks.length; i++) {
        const task = completedTasks[i];
        if (!task.resultAudio) continue;

        const cleanTitle = (task.title || `track_${i + 1}`)
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '_')
          .slice(0, 40);
        const filename = `${String(i + 1).padStart(2, '0')}_${cleanTitle}.wav`;

        let arrayBuffer: ArrayBuffer;
        if (task.resultAudio.audioUrl.startsWith('data:')) {
          const base64Part = task.resultAudio.audioUrl.split(',')[1];
          const binaryString = atob(base64Part);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let b = 0; b < len; b++) {
            bytes[b] = binaryString.charCodeAt(b);
          }
          arrayBuffer = bytes.buffer;
        } else {
          const res = await fetch(task.resultAudio.audioUrl);
          arrayBuffer = await res.arrayBuffer();
        }

        (audioFolder || zip).file(filename, arrayBuffer);

        manifest.push({
          index: i + 1,
          filename: `audio_files/${filename}`,
          title: task.title,
          voice: task.voice,
          style: task.style,
          text: task.text,
          durationSeconds: Number(task.resultAudio.duration.toFixed(2)),
        });

        // Update progress through file bundling phase (5% -> 80%)
        const progressVal = 5 + Math.round(((i + 1) / completedTasks.length) * 75);
        setZipProgress(progressVal);
      }

      // Add a structured JSON manifest
      zip.file(
        'manifest.json',
        JSON.stringify(
          {
            generator: 'VoxCraft - Studio AI Text to Speech',
            model: 'gemini-3.8-flash-tts',
            exportedAt: new Date().toISOString(),
            totalRecordings: completedTasks.length,
            recordings: manifest,
          },
          null,
          2
        )
      );

      // Add a human-readable README.txt
      const readmeContent = [
        '===========================================================',
        'VoxCraft Audio Batch Export',
        'Model: gemini-3.8-flash-tts',
        `Exported: ${new Date().toLocaleString()}`,
        `Total Tracks: ${completedTasks.length}`,
        '===========================================================',
        '',
        'Track Index:',
        ...manifest.map(
          (m) =>
            `[${m.index}] ${m.filename} (${m.durationSeconds}s) - Voice: ${m.voice}\n    Prompt: "${m.text.slice(0, 90)}${m.text.length > 90 ? '...' : ''}"`
        ),
        '',
        '===========================================================',
      ].join('\n');
      zip.file('README.txt', readmeContent);

      // Generate the ZIP blob with compression and progress tracking
      const zipBlob = await zip.generateAsync(
        {
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        },
        (metadata) => {
          setZipProgress(80 + Math.round((metadata.percent / 100) * 20));
        }
      );

      // Trigger user download
      const downloadUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      a.download = `voxcraft_batch_${timestamp}_${Date.now().toString().slice(-4)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => URL.revokeObjectURL(downloadUrl), 20000);
    } catch (err) {
      console.error('Error generating batch ZIP archive:', err);
    } finally {
      setIsZipping(false);
      setZipProgress(0);
    }
  };

  const exportIndividualTask = async (
    task: BatchTask,
    format: 'wav' | 'mp3',
    index?: number
  ) => {
    if (!task.resultAudio) return;

    const prefix = index !== undefined ? `${String(index + 1).padStart(2, '0')}_` : '';
    const cleanTitle = (task.title || 'audio_task')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .slice(0, 40);
    const baseFilename = `${prefix}${cleanTitle}`;

    if (format === 'wav') {
      const a = document.createElement('a');
      a.href = task.resultAudio.audioUrl;
      a.download = `${baseFilename}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setOpenExportMenuTaskId(null);
      return;
    }

    if (format === 'mp3') {
      setExportingTaskId(task.id);
      setExportingFormat('mp3');
      try {
        const response = await fetch('/api/convert-to-mp3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: task.resultAudio.audioUrl,
            filename: `${baseFilename}.mp3`,
          }),
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to convert audio to MP3');
        }

        const mp3Url = `data:${data.mimeType};base64,${data.audioBase64}`;
        const a = document.createElement('a');
        a.href = mp3Url;
        a.download = `${baseFilename}.mp3`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch (err: unknown) {
        console.error('Error exporting individual MP3:', err);
        const msg = err instanceof Error ? err.message : 'Conversion error';
        alert(`Could not export MP3: ${msg}`);
      } finally {
        setExportingTaskId(null);
        setExportingFormat(null);
        setOpenExportMenuTaskId(null);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800/80">
        <div>
          <h2 className="text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>Batch Generation Queue</span>
            <span className="text-[11px] font-mono font-normal px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              Sequential Processing
            </span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Add multiple voice prompts to a queue, process them sequentially via <code className="text-indigo-300 font-mono">gemini-3.8-flash-tts</code>, monitor live progress, and batch export.
          </p>
        </div>

        {/* Master Queue Action Buttons */}
        <div className="flex items-center gap-2.5">
          {isProcessing ? (
            <button
              onClick={pauseProcessing}
              className="px-4 py-2 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-amber-600/20 transition-all active:scale-95"
            >
              <Pause className="w-3.5 h-3.5 fill-white" />
              <span>Pause Queue</span>
            </button>
          ) : (
            <button
              onClick={startProcessingQueue}
              disabled={tasks.length === 0 || pendingCount + errorCount === 0}
              className="px-4.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Process Queue ({pendingCount + errorCount} ready)</span>
            </button>
          )}

          {completedCount > 0 && (
            <button
              onClick={downloadAllAsZip}
              disabled={isZipping}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold border border-cyan-500/40 transition-all flex items-center gap-2 shadow-lg shadow-cyan-950/30 active:scale-95"
              title="Download all completed audio files in a single ZIP archive"
            >
              {isZipping ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Packaging ZIP ({zipProgress}%)...</span>
                </>
              ) : (
                <>
                  <FileArchive className="w-3.5 h-3.5" />
                  <span>Download All (ZIP · {completedCount})</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Progress & Metric Bar */}
      <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-3 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-neutral-200">Queue Status</span>
            <div className="flex items-center gap-2 text-neutral-400 font-mono text-[11px]">
              <span>Total: {totalCount}</span>
              <span>·</span>
              <span className="text-emerald-400">Completed: {completedCount}</span>
              <span>·</span>
              <span className="text-cyan-400">Pending: {pendingCount}</span>
              {errorCount > 0 && (
                <>
                  <span>·</span>
                  <span className="text-rose-400 font-bold">Failed: {errorCount}</span>
                </>
              )}
            </div>

            {/* 30-Second Auto-Save Status Indicator */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-[10px] font-mono text-neutral-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Periodic 30-second auto-save active" />
              <span className="text-neutral-300">Auto-save (30s):</span>
              <span className="text-neutral-400">{formatAutoSaveTime(lastAutoSavedAt)}</span>
              {onManualSave && (
                <button
                  type="button"
                  onClick={() => {
                    onManualSave();
                    setSaveNotice(true);
                    setTimeout(() => setSaveNotice(false), 2000);
                  }}
                  className="ml-1 text-[10px] text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-1 font-sans transition-colors"
                  title="Force immediate save to localStorage"
                >
                  <Save className="w-2.5 h-2.5" />
                  <span>{saveNotice ? 'Saved!' : 'Save'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {errorCount > 0 && (
              <button
                onClick={handleRetryAllFailed}
                className="text-[11px] text-rose-400 hover:text-rose-300 font-medium transition-colors flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry Failed ({errorCount})</span>
              </button>
            )}
            {completedCount > 0 && (
              <button
                onClick={clearCompleted}
                className="text-[11px] text-neutral-500 hover:text-neutral-300 transition-colors"
              >
                Clear Completed
              </button>
            )}
            {tasks.length > 0 && (
              <button
                onClick={clearAll}
                className="text-[11px] text-neutral-500 hover:text-red-400 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full h-2 rounded-full bg-neutral-950 overflow-hidden border border-neutral-800/80">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
            <span>
              {isProcessing ? (
                <span className="text-cyan-400 flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Processing task sequentially with Gemini TTS...
                </span>
              ) : completedCount === totalCount && totalCount > 0 ? (
                <span className="text-emerald-400">All tasks completed successfully</span>
              ) : (
                'Idle'
              )}
            </span>
            <span className="tabular-nums">{progressPercent}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Creator / Importer */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4.5 space-y-4 shadow-lg">
            {/* Creator Sub-Tabs */}
            <div className="flex items-center gap-1 p-1 bg-neutral-950 border border-neutral-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setCreatorTab('single')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  creatorTab === 'single'
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Single Item
              </button>
              <button
                type="button"
                onClick={() => setCreatorTab('bulk')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  creatorTab === 'bulk'
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Text Splitter
              </button>
              <button
                type="button"
                onClick={() => setCreatorTab('presets')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  creatorTab === 'presets'
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Sample Packs
              </button>
            </div>

            {/* Mode 1: Single Task Creator */}
            {creatorTab === 'single' && (
              <form onSubmit={handleAddSingleTask} className="space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                    Task Title / Label
                  </label>
                  <input
                    type="text"
                    value={singleTitle}
                    onChange={(e) => setSingleTitle(e.target.value)}
                    placeholder={`e.g. Prompt ${tasks.length + 1} - Greeting`}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-neutral-400">
                      Speech Text
                    </label>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      {singleText.length} chars
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={singleText}
                    onChange={(e) => setSingleText(e.target.value)}
                    placeholder="Enter spoken text. Supports <breath>, <laugh>, <sigh>, and |yeah|..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-100 focus:outline-none focus:border-indigo-500 resize-none placeholder:text-neutral-600"
                  />
                </div>

                {/* Quick burst inserters */}
                <div className="flex flex-wrap gap-1">
                  {VOCAL_BURSTS.slice(0, 4).map((b) => (
                    <button
                      key={b.tag}
                      type="button"
                      onClick={() => setSingleText((prev) => `${prev} ${b.tag}`)}
                      className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800/80 text-[10px] font-mono text-neutral-400 hover:text-indigo-300"
                    >
                      {b.tag}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                      Voice Persona
                    </label>
                    <select
                      value={singleVoice}
                      onChange={(e) => setSingleVoice(e.target.value as VoiceName)}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    >
                      {AVAILABLE_VOICES.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.gender})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                      Style Direction
                    </label>
                    <input
                      type="text"
                      value={singleStyle}
                      onChange={(e) => setSingleStyle(e.target.value)}
                      placeholder="e.g. Warm storyteller"
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!singleText.trim()}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to Batch Queue</span>
                </button>
              </form>
            )}

            {/* Mode 2: Bulk Document Splitter */}
            {creatorTab === 'bulk' && (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                    Paste Long Script or Article
                  </label>
                  <textarea
                    rows={5}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder="Paste a full script or paragraphs here. VoxCraft will split it into sequential tasks automatically..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-100 focus:outline-none focus:border-cyan-500 resize-none placeholder:text-neutral-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                      Split Rules
                    </label>
                    <select
                      value={splitMethod}
                      onChange={(e) =>
                        setSplitMethod(e.target.value as 'paragraph' | 'line' | 'chunk')
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="paragraph">Split by Paragraphs</option>
                      <option value="line">Split by Lines</option>
                      <option value="chunk">Chunk by Sentences (~250c)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                      Default Voice
                    </label>
                    <select
                      value={bulkVoice}
                      onChange={(e) => setBulkVoice(e.target.value as VoiceName)}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-cyan-500"
                    >
                      {AVAILABLE_VOICES.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.gender})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-neutral-400 block mb-1">
                    Style Applied to All Chunks
                  </label>
                  <input
                    type="text"
                    value={bulkStyle}
                    onChange={(e) => setBulkStyle(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleBulkSplit}
                  disabled={!bulkText.trim()}
                  className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-md"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Split & Append to Queue</span>
                </button>
              </div>
            )}

            {/* Mode 3: Presets Sample Packs */}
            {creatorTab === 'presets' && (
              <div className="space-y-2.5">
                <p className="text-xs text-neutral-400">
                  Quickly populate the queue with ready-to-synthesize audio production bundles:
                </p>

                <div
                  onClick={() => loadPresetBatch('audiobook')}
                  className="p-3 rounded-xl bg-neutral-950 hover:bg-neutral-800/80 border border-neutral-800 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="text-xs font-semibold text-neutral-200 group-hover:text-indigo-300">
                      Multi-Scene Audiobook Pack (3 items)
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Narrative chapters with Charon, Fenrir & Kore
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-neutral-500 group-hover:text-indigo-400" />
                </div>

                <div
                  onClick={() => loadPresetBatch('notifications')}
                  className="p-3 rounded-xl bg-neutral-950 hover:bg-neutral-800/80 border border-neutral-800 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="text-xs font-semibold text-neutral-200 group-hover:text-cyan-300">
                      App Voice Prompts Pack (4 items)
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Interactive assistant & celebratory prompts with Zephyr & Puck
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-neutral-500 group-hover:text-cyan-400" />
                </div>

                <div
                  onClick={() => loadPresetBatch('commercials')}
                  className="p-3 rounded-xl bg-neutral-950 hover:bg-neutral-800/80 border border-neutral-800 cursor-pointer transition-all flex items-center justify-between group"
                >
                  <div>
                    <h4 className="text-xs font-semibold text-neutral-200 group-hover:text-emerald-300">
                      Commercial Teaser Trilogy (3 items)
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Hook, product demonstration, and outro
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Queue Items List */}
        <div className="lg:col-span-7 space-y-3">
          {/* Header & Selection Toolbar */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-200">
                  Tasks in Queue ({tasks.length})
                </span>
                {tasks.filter((t) => t.status === 'pending').length > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">
                    {tasks.filter((t) => t.status === 'pending').length} pending
                  </span>
                )}
              </div>

              {tasks.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllPending}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 transition-colors font-medium"
                  >
                    Select All Pending
                  </button>
                  <span className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={selectedTaskIds.length === tasks.length ? deselectAll : selectAll}
                    className="text-[11px] text-neutral-400 hover:text-neutral-200 transition-colors"
                  >
                    {selectedTaskIds.length === tasks.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>
              )}
            </div>

            {/* Active Selection Banner */}
            {selectedTaskIds.length > 0 && (
              <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-gradient-to-r from-cyan-950/80 to-indigo-950/80 border border-cyan-500/50 shadow-lg animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-xs text-neutral-200">
                  <div className="w-5 h-5 rounded-md bg-cyan-500 text-neutral-950 flex items-center justify-center font-mono font-bold text-[11px]">
                    {selectedTaskIds.length}
                  </div>
                  <span className="font-medium text-white">
                    {selectedTaskIds.length} {selectedTaskIds.length === 1 ? 'task' : 'tasks'} selected
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBulkEditModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md shadow-cyan-950/40 transition-all active:scale-95"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Bulk Edit ({selectedTaskIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={deselectAll}
                    className="px-2 py-1.5 text-xs text-neutral-300 hover:text-white transition-colors"
                  >
                    Clear
                  </button>

                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="p-1.5 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors"
                    title="Delete selected tasks"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {tasks.length === 0 ? (
            <div className="py-16 text-center rounded-2xl bg-neutral-900/40 border border-neutral-800/60 p-8 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-200">Queue is empty</h3>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Add individual speech prompts using the form on the left, use the text splitter, or load a sample pack.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((task, index) => {
                const isCurrentActive = activeTaskId === task.id;
                const firstPendingIndex = tasks.findIndex((t) => t.status === 'pending');
                const isFirstPending = task.status === 'pending' && index === firstPendingIndex;
                const canMoveToTop =
                  index > 0 &&
                  (task.status === 'pending' || task.status === 'error') &&
                  (!firstPendingIndex || index > firstPendingIndex);

                return (
                  <div
                    key={task.id}
                    draggable={!isProcessing}
                    onDragStart={(e) => {
                      setDraggedIndex(index);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(index));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverIndex !== index) {
                        setDragOverIndex(index);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === index) {
                        setDragOverIndex(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedIndex !== null && draggedIndex !== index) {
                        reorderTask(draggedIndex, index);
                      }
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`p-4 rounded-xl border transition-all ${
                      selectedTaskIds.includes(task.id)
                        ? 'ring-1 ring-cyan-500/70 bg-neutral-900 border-cyan-500/80 shadow-md shadow-cyan-950/30'
                        : isCurrentActive
                        ? 'bg-neutral-900 border-cyan-500/80 shadow-lg shadow-cyan-950/30'
                        : task.status === 'completed'
                        ? 'bg-neutral-900/70 border-emerald-900/40 hover:border-emerald-700/60'
                        : task.status === 'error'
                        ? 'bg-neutral-900/70 border-rose-900/50 hover:border-rose-700/60'
                        : 'bg-neutral-900/70 border-neutral-800/80 hover:border-neutral-700/80'
                    } ${
                      draggedIndex === index
                        ? 'opacity-40 border-dashed border-cyan-500 scale-[0.99]'
                        : dragOverIndex === index && draggedIndex !== index
                        ? 'border-t-2 border-t-cyan-400 bg-cyan-950/20'
                        : ''
                    } ${!isProcessing ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {/* Task Selection Checkbox */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectTask(task.id);
                          }}
                          className="pt-0.5"
                          title={
                            selectedTaskIds.includes(task.id)
                              ? 'Deselect task'
                              : 'Select task for bulk edit'
                          }
                        >
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                              selectedTaskIds.includes(task.id)
                                ? 'bg-cyan-500 border-cyan-400 text-neutral-950 shadow-sm'
                                : 'bg-neutral-950 border-neutral-700 hover:border-neutral-500'
                            }`}
                          >
                            {selectedTaskIds.includes(task.id) && (
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            )}
                          </div>
                        </button>

                        {!isProcessing && (
                          <div
                            className="text-neutral-600 hover:text-neutral-300 pt-0.5 cursor-grab active:cursor-grabbing"
                            title="Drag to reorder task"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </div>
                        )}

                        <span className="text-xs font-mono text-neutral-500 font-semibold pt-0.5">
                          #{index + 1}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-semibold text-neutral-200 truncate">
                              {task.title}
                            </h4>

                            {/* Status tag */}
                            {task.status === 'completed' && (
                              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                <span>Done · {task.resultAudio?.duration.toFixed(1)}s</span>
                              </span>
                            )}
                            {task.status === 'processing' && (
                              <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/80 border border-cyan-800/80 px-1.5 py-0.5 rounded flex items-center gap-1 animate-pulse">
                                <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />
                                <span>Synthesizing...</span>
                              </span>
                            )}
                            {isFirstPending && (
                              <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/80 border border-cyan-800/80 px-1.5 py-0.5 rounded font-semibold flex items-center gap-1">
                                <span>Next Up</span>
                              </span>
                            )}
                            {task.status === 'pending' && !isFirstPending && (
                              <span className="text-[10px] font-mono text-neutral-400 bg-neutral-800/80 px-1.5 py-0.5 rounded">
                                Queued
                              </span>
                            )}
                            {task.status === 'error' && (
                              <span className="text-[10px] font-mono text-rose-400 bg-rose-950/80 border border-rose-800/80 px-1.5 py-0.5 rounded flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 text-rose-400" />
                                <span>Error</span>
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2">
                            {task.text}
                          </p>

                          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-neutral-500 font-mono pt-0.5">
                            <div className="flex items-center gap-1.5">
                              <span>Voice: <strong className="text-neutral-300 font-medium">{task.voice}</strong></span>
                              <button
                                type="button"
                                onClick={(e) => handlePreviewVoice(task.voice, e)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-sans font-semibold border transition-all ${
                                  previewingVoice === task.voice
                                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm animate-pulse'
                                    : 'bg-neutral-800/90 hover:bg-neutral-700 text-neutral-300 hover:text-white border-neutral-700'
                                }`}
                                title={`Listen to a short voice sample of ${task.voice}`}
                              >
                                {previewingVoice === task.voice ? (
                                  <>
                                    <Pause className="w-2.5 h-2.5 fill-current" />
                                    <span>Playing Sample</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-2.5 h-2.5 text-indigo-400" />
                                    <span>Preview Voice</span>
                                  </>
                                )}
                              </button>
                            </div>
                            {typeof task.pitch === 'number' && task.pitch !== 0 && (
                              <>
                                <span>·</span>
                                <span className="text-cyan-400">
                                  Pitch: {task.pitch > 0 ? `+${task.pitch}` : task.pitch} st
                                </span>
                              </>
                            )}
                            {task.style && (
                              <>
                                <span>·</span>
                                <span className="truncate max-w-[200px]">
                                  {task.style}
                                </span>
                              </>
                            )}
                          </div>

                          {task.error && (
                            <p className="text-[11px] text-rose-300 bg-rose-950/40 p-2 rounded border border-rose-900/40 mt-1">
                              {task.error}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {task.status === 'completed' && task.resultAudio && (
                          <>
                            <button
                              onClick={() => onPlayAudio(task.resultAudio!)}
                              className="p-1.5 text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors"
                              title="Play in studio player"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>

                            {/* Export Dropdown Menu for Individual Task */}
                            <div className="relative">
                              <button
                                onClick={() =>
                                  setOpenExportMenuTaskId(
                                    openExportMenuTaskId === task.id ? null : task.id
                                  )
                                }
                                disabled={exportingTaskId === task.id}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                  openExportMenuTaskId === task.id
                                    ? 'bg-neutral-800 text-cyan-300 border-cyan-500/60 shadow-md shadow-cyan-950/40'
                                    : 'bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 hover:text-white border-neutral-700/70 shadow-sm'
                                }`}
                                title="Export individual task as separate audio file (WAV or MP3)"
                              >
                                {exportingTaskId === task.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                                ) : (
                                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                                )}
                                <span className="text-[11px] font-semibold">
                                  {exportingTaskId === task.id ? 'Exporting...' : 'Export'}
                                </span>
                                <ChevronDown
                                  className={`w-3 h-3 text-neutral-400 transition-transform ${
                                    openExportMenuTaskId === task.id ? 'rotate-180 text-cyan-400' : ''
                                  }`}
                                />
                              </button>

                              {openExportMenuTaskId === task.id && (
                                <div
                                  ref={exportDropdownRef}
                                  className="absolute right-0 top-full mt-1.5 w-64 rounded-xl bg-neutral-900 border border-neutral-700/90 shadow-2xl p-1.5 z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100"
                                >
                                  <div className="px-2.5 py-1.5 text-[10px] font-mono text-neutral-400 uppercase tracking-wider border-b border-neutral-800 mb-1 flex items-center justify-between">
                                    <span>Export Audio File</span>
                                    <span className="text-cyan-400 font-semibold">#{index + 1}</span>
                                  </div>

                                  {/* Option 1: WAV */}
                                  <button
                                    onClick={() => exportIndividualTask(task, 'wav', index)}
                                    className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-neutral-800 text-left transition-colors group cursor-pointer"
                                  >
                                    <div className="p-1.5 rounded-md bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-500/20 group-hover:text-indigo-300 transition-colors mt-0.5">
                                      <FileAudio className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-neutral-200 group-hover:text-white">
                                          Master WAV
                                        </span>
                                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/50">
                                          .WAV
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                                        24.0 kHz lossless PCM master audio
                                      </p>
                                    </div>
                                  </button>

                                  {/* Option 2: MP3 */}
                                  <button
                                    onClick={() => exportIndividualTask(task, 'mp3', index)}
                                    disabled={exportingTaskId === task.id}
                                    className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-neutral-800 text-left transition-colors group disabled:opacity-50 cursor-pointer"
                                  >
                                    <div className="p-1.5 rounded-md bg-cyan-500/10 text-cyan-400 group-hover:bg-cyan-500/20 group-hover:text-cyan-300 transition-colors mt-0.5">
                                      {exportingTaskId === task.id && exportingFormat === 'mp3' ? (
                                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                                      ) : (
                                        <Music className="w-4 h-4" />
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-neutral-200 group-hover:text-white">
                                          Compressed MP3
                                        </span>
                                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/50">
                                          .MP3
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                                        192 kbps universal web/mobile format
                                      </p>
                                    </div>
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {task.status === 'error' && (
                          <button
                            onClick={() => handleRetrySingle(task.id)}
                            className="p-1.5 text-rose-300 hover:text-white bg-rose-950/80 hover:bg-rose-900 border border-rose-800 rounded-lg transition-colors"
                            title="Retry task"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {!isProcessing && (
                          <>
                            {canMoveToTop && (
                              <button
                                onClick={() => moveToTop(index)}
                                className="p-1 text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 rounded transition-colors"
                                title="Move to Top (Prioritize as next to synthesize)"
                              >
                                <ChevronsUp className="w-3.5 h-3.5 text-cyan-400" />
                              </button>
                            )}
                            <button
                              onClick={() => moveTask(index, 'up')}
                              disabled={index === 0}
                              className="p-1 text-neutral-500 hover:text-neutral-300 disabled:opacity-20"
                              title="Move up in queue"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveTask(index, 'down')}
                              disabled={index === tasks.length - 1}
                              className="p-1 text-neutral-500 hover:text-neutral-300 disabled:opacity-20"
                              title="Move down in queue"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => removeTask(task.id)}
                              className="p-1 text-neutral-500 hover:text-rose-400"
                              title="Remove from queue"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bulk Edit Modal */}
      <BatchBulkEditModal
        isOpen={isBulkEditModalOpen}
        onClose={() => setIsBulkEditModalOpen(false)}
        selectedTasks={tasks.filter((t) => selectedTaskIds.includes(t.id))}
        onApply={handleApplyBulkEdit}
      />
    </div>
  );
};
