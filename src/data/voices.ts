import { VoiceInfo, PresetTemplate } from '../types/tts';
import podcastThumb from '../assets/images/podcast_neural_horizon_1790615457778.jpg';
import documentaryThumb from '../assets/images/documentary_deep_ocean_1790615471228.jpg';
import meditationThumb from '../assets/images/meditation_morning_peace_1790615485226.jpg';
import scifiThumb from '../assets/images/scifi_space_cockpit_1790615497250.jpg';
import keynoteThumb from '../assets/images/keynote_product_stage_1790615512265.jpg';
import fantasyThumb from '../assets/images/fantasy_clockwork_archive_1790615524251.jpg';

export const AVAILABLE_VOICES: VoiceInfo[] = [
  {
    name: 'Kore',
    gender: 'Feminine',
    tone: 'Warm, balanced, articulate',
    description: 'Natural and empathetic voice ideal for narrations, tutorials, and conversational dialogue.',
    recommendedFor: ['Audiobooks', 'Tutorials', 'Conversational AI', 'Meditation'],
  },
  {
    name: 'Puck',
    gender: 'Masculine',
    tone: 'Energetic, youthful, bright',
    description: 'Dynamic and enthusiastic delivery perfect for podcasts, tech reviews, and lively dialogues.',
    recommendedFor: ['Podcasts', 'Commercials', 'Upbeat Narration', 'Youth Content'],
  },
  {
    name: 'Charon',
    gender: 'Masculine',
    tone: 'Deep, resonant, authoritative',
    description: 'Commanding baritone presence suitable for documentaries, cinematic trailers, and formal addresses.',
    recommendedFor: ['Documentaries', 'Cinematic Trailers', 'Corporate Presentations', 'News'],
  },
  {
    name: 'Fenrir',
    gender: 'Masculine',
    tone: 'Grounded, textured, rugged',
    description: 'Distinctive voice with rich texture, great for storytelling, mystery, and character acting.',
    recommendedFor: ['Audio Drama', 'Fantasy Fiction', 'Storytelling', 'Character Voice'],
  },
  {
    name: 'Zephyr',
    gender: 'Feminine',
    tone: 'Smooth, breezy, gentle',
    description: 'Soft-spoken and relaxing cadence for mindful guides, customer support, and ambient audio.',
    recommendedFor: ['Wellness & Sleep', 'Guided Meditation', 'Customer Care', 'Instructional'],
  },
  {
    name: 'Aoede',
    gender: 'Feminine',
    tone: 'Lyrical, expressive, radiant',
    description: 'Vibrant and emotive tone that brings poetry, literature, and creative performances to life.',
    recommendedFor: ['Literature & Poetry', 'Creative Ads', 'Dramatic Readings', 'Kids Stories'],
  },
];

export const VOCAL_BURSTS = [
  { tag: '<breath>', label: 'Breath', icon: '💨', description: 'Natural intake or release of air' },
  { tag: '<laugh>', label: 'Laugh', icon: '😄', description: 'Spontaneous warm laughter' },
  { tag: '<chuckle>', label: 'Chuckle', icon: '🤭', description: 'Subtle light chuckle' },
  { tag: '<gasp>', label: 'Gasp', icon: '😲', description: 'Surprise or dramatic pause' },
  { tag: '<sigh>', label: 'Sigh', icon: '😮‍💨', description: 'Relaxed or weary sigh' },
  { tag: '<cough>', label: 'Cough', icon: '😷', description: 'Short throat clearing or cough' },
  { tag: '<yawn>', label: 'Yawn', icon: '🥱', description: 'Sleepy or relaxed yawn' },
];

export const BACKCHANNELS = [
  { tag: '|yeah|', label: 'Yeah', description: 'Affirmative natural interjection' },
  { tag: '|mhm|', label: 'Mhm', description: 'Thoughtful agreement nod in voice' },
  { tag: '|right|', label: 'Right', description: 'Attentive conversational confirmation' },
  { tag: '|uh-huh|', label: 'Uh-huh', description: 'Casual validation' },
  { tag: '|oh|', label: 'Oh', description: 'Subtle realization or surprise' },
];

export const STYLE_SUGGESTIONS = [
  'Enthusiastic, bright podcast host',
  'Clear, professional news anchor',
  'Warm, soothing meditation guide with gentle pacing',
  'Dramatic, cinematic film narrator with solemn gravity',
  'Fast-paced, witty tech gadget reviewer',
  'Intimate, cozy bedtime audiobook narrator',
  'Crisp, reassuring medical educator',
];

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    id: 'podcast-dual',
    title: 'The Silicon Frontier',
    tagline: 'Lively co-host dialogue with backchannels and spontaneous laughs',
    category: 'Podcast',
    mode: 'dialogue',
    thumbnailUrl: podcastThumb,
    speaker1: {
      name: 'Alex',
      voice: 'Puck',
      style: 'Enthusiastic, curious tech podcast host',
    },
    speaker2: {
      name: 'Sam',
      voice: 'Kore',
      style: 'Thoughtful, articulate AI researcher co-host',
    },
    dialogue: [
      {
        speaker: 'Alex',
        text: 'Welcome back to the show everyone! <breath> Today we are diving headfirst into what might be the single biggest breakthrough in generative audio.',
        style: 'High energy, welcoming opening',
      },
      {
        speaker: 'Sam',
        text: "That's right Alex. |yeah| When you hear speech synthesis that actually understands human cadence, it just completely recalibrates your expectations.",
        style: 'Warm, collaborative, engaging',
      },
      {
        speaker: 'Alex',
        text: 'And honestly, <laugh> hearing backchanneling and natural sighs... it gives me genuine chills.',
        style: 'Playful chuckle, animated',
      },
      {
        speaker: 'Sam',
        text: 'Right! |mhm| It bridges that uncanny valley by letting the voice breathe like a living person.',
        style: 'Affirmative, resonant agreement',
      },
    ],
  },
  {
    id: 'documentary-single',
    title: 'Wonders of the Deep',
    tagline: 'Deep authoritative documentary voice with solemn atmosphere',
    category: 'Documentary',
    mode: 'single',
    thumbnailUrl: documentaryThumb,
    voice: 'Charon',
    style: 'Deep, resonant, reverent nature documentary narrator',
    text: 'Beneath two thousand meters of crushed black abyss, the ocean maintains an eerie silence. <breath> Here, creatures produce their own bioluminescent lanterns—flickering like solitary stars in a nocturnal sky.',
  },
  {
    id: 'meditation-guide',
    title: 'Morning Mindfulness',
    tagline: 'Soothing cadence with intentional breathing pauses',
    category: 'Wellness & Sleep',
    mode: 'single',
    thumbnailUrl: meditationThumb,
    voice: 'Zephyr',
    style: 'Calm, soft-spoken meditation guide with spacious pauses',
    text: 'Take a slow, gentle breath in through your nose... <breath> and gently let it go. <sigh> Feel the weight of the morning melt into stillness, recognizing this moment as entirely your own.',
  },
  {
    id: 'scifi-thriller',
    title: 'Emergency Protocol 9',
    tagline: 'Dual radio communication between mission control and spacecraft',
    category: 'Cinematic',
    mode: 'dialogue',
    thumbnailUrl: scifiThumb,
    speaker1: {
      name: 'Commander',
      voice: 'Fenrir',
      style: 'Tense, focused astronaut under pressure',
    },
    speaker2: {
      name: 'Control',
      voice: 'Charon',
      style: 'Calm, steady ground station director',
    },
    dialogue: [
      {
        speaker: 'Commander',
        text: 'Ground Control, this is Vanguard One. <gasp> We just detected a massive heat signature beyond orbital marker four.',
        style: 'Urgent, breathless realization',
      },
      {
        speaker: 'Control',
        text: 'Vanguard, copy. |right| Maintain current heading. Do not engage secondary thrusters until we verify the trajectory.',
        style: 'Strict, collected, authoritative',
      },
      {
        speaker: 'Commander',
        text: 'Understood Control, but whatever it is... <breath> it just changed course directly toward our solar array.',
        style: 'Whispered tension, alarmed',
      },
    ],
  },
  {
    id: 'product-keynote',
    title: 'The Next Leap',
    tagline: 'Confident, inspiring product reveal speech',
    category: 'Commercial',
    mode: 'single',
    thumbnailUrl: keynoteThumb,
    voice: 'Puck',
    style: 'Charismatic, visionary keynote speaker with upbeat momentum',
    text: 'Every once in a decade, a tool arrives that doesn’t just speed up work—it transforms how we communicate. <breath> Today, we aren’t just announcing an update. We are reimagining the spoken word.',
  },
  {
    id: 'fantasy-story',
    title: 'The Clockwork Archive',
    tagline: 'Enchanting literary narration with lyrical pauses',
    category: 'Storytelling',
    mode: 'single',
    thumbnailUrl: fantasyThumb,
    voice: 'Aoede',
    style: 'Expressive, magical fairy-tale narrator with luminous warmth',
    text: 'At the heart of the library stood the Great Astrarium, its brass gears whispering secrets in forgotten tongues. <breath> Little Elia stepped inside, <gasp> marveling as thousand upon thousand of paper birds took flight into the domed ceiling.',
  },
];
