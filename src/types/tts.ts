export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' | 'Aoede';

export interface VoiceInfo {
  name: VoiceName;
  gender: string;
  tone: string;
  description: string;
  recommendedFor: string[];
}

export interface DialogueTurn {
  id: string;
  speaker: string;
  text: string;
  style?: string;
}

export interface AudioGeneration {
  id: string;
  title: string;
  mode: 'single' | 'dialogue';
  text?: string;
  voice?: VoiceName;
  style?: string;
  pitch?: number;
  dialogue?: DialogueTurn[];
  speaker1?: { name: string; voice: VoiceName; style: string };
  speaker2?: { name: string; voice: VoiceName; style: string };
  audioUrl: string; // Blob or Data URL
  duration: number;
  createdAt: number;
  normalized?: boolean;
  originalPeakDb?: number;
  targetPeakDb?: number;
  endingCleaned?: boolean;
}

export interface PresetTemplate {
  id: string;
  title: string;
  tagline: string;
  category: 'Podcast' | 'Storytelling' | 'Commercial' | 'Education' | 'Cinematic' | 'Documentary' | 'Wellness & Sleep';
  mode: 'single' | 'dialogue';
  thumbnailUrl?: string;
  text?: string;
  voice?: VoiceName;
  style?: string;
  pitch?: number;
  speaker1?: { name: string; voice: VoiceName; style: string };
  speaker2?: { name: string; voice: VoiceName; style: string };
  dialogue?: Array<{ speaker: string; text: string; style?: string }>;
}

export type BatchTaskStatus = 'pending' | 'processing' | 'completed' | 'error';

export interface BatchTask {
  id: string;
  title: string;
  text: string;
  voice: VoiceName;
  style?: string;
  pitch?: number;
  status: BatchTaskStatus;
  error?: string;
  resultAudio?: AudioGeneration;
  createdAt: number;
  completedAt?: number;
}

