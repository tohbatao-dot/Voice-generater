export type AppLanguage = 'en' | 'hi';

export interface TranslationDictionary {
  // Brand & Header
  brandTagline: string;
  tabSolo: string;
  tabDialogue: string;
  tabBatch: string;
  tabShowcase: string;
  tabHistory: string;
  activeBatchAlert: string;

  // Solo Studio
  soloStudioTitle: string;
  studioModeStandard: string;
  studioModeCompare: string;
  speechScriptEditor: string;
  aiScriptAssistant: string;
  charsLabel: string;
  wordsLabel: string;
  estDurationLabel: string;
  scriptPlaceholder: string;
  vocalBurstsTitle: string;
  vocalBurstsHint: string;
  interjectLabel: string;
  styleDirectionTitle: string;
  styleReset: string;
  stylePlaceholder: string;
  stylePresetsLabel: string;
  voicePersonasTab: string;
  voiceCloningTab: string;
  stylePresetsTab: string;
  globalPitchTitle: string;
  globalPitchSemitones: string;
  globalPitchDefault: string;
  scriptHighlightToggle: string;
  scriptHighlightPunctuation: string;
  scriptHighlightMarkers: string;
  cloudSyncSynced: string;
  cloudSyncSyncing: string;
  previewVoice: string;

  // Audio Processing Pipeline
  audioPipelineTitle: string;
  autoNormalizeLabel: string;
  autoNormalizeDesc: string;
  autoNormalizePeakCeiling: string;
  autoNormalizeRaw: string;
  reviewTrimLabel: string;

  // CTAs
  synthesizeButton: string;
  synthesizingProgress: string;
  addToBatchQueue: string;
  addedToBatchNotice: string;

  // Generated Audio Station
  generatedAudioOutput: string;
  playAudio: string;
  pauseAudio: string;
  trimAudio: string;
  hideTrimmer: string;
  exportWav: string;
  normalizedBadge: string;
  pendingReviewTitle: string;
  pendingReviewDesc: string;
  saveFullDirectly: string;

  // Audio Trim Tool
  trimmerTitle: string;
  trimmerBadge: string;
  trimmerDesc: string;
  trimmerStartLabel: string;
  trimmerEndLabel: string;
  trimmerDurationLabel: string;
  trimmerScrubHint: string;
  trimmerZeroStart: string;
  trimmerMaxEnd: string;
  trimmerAudition: string;
  trimmerPauseAudition: string;
  trimmerLoopOn: string;
  trimmerLoopOff: string;
  trimmerReset: string;
  trimmerSaveHistory: string;
  trimmerSavedSuccess: string;
  trimmerAutoNormalize: string;

  // Dialogue Studio
  dialogueTitle: string;
  dialogueSubtitle: string;
  dialogueAiAssistant: string;
  speaker1Label: string;
  speaker2Label: string;
  speakerNamePlaceholder: string;
  addTurnButton: string;
  synthesizeDialogueButton: string;
  synthesizingDialogueProgress: string;
  speakerLinePlaceholder: string;

  // Batch Queue
  batchTitle: string;
  batchSubtitle: string;
  batchStartProcessing: string;
  batchProcessing: string;
  batchClearAll: string;
  batchAddTask: string;
  batchEmpty: string;

  // Showcase / Presets
  showcaseTitle: string;
  showcaseSubtitle: string;
  categoryAll: string;
  loadPresetButton: string;
  previewPrompt: string;

  // History
  historyTitle: string;
  historySubtitle: string;
  historyEmpty: string;
  historyEmptyDesc: string;
  searchHistoryPlaceholder: string;
  searchFoundCount: string;
  searchReset: string;
  searchNoResults: string;
  searchNoResultsDesc: string;
  clearSearchButton: string;
  clearHistoryButton: string;

  // Audio Player Bar
  nowPlaying: string;
  speedLabel: string;
  closePlayer: string;

  // Notifications & Permissions
  soundToggleOn: string;
  soundToggleOff: string;
  enableDesktopAlerts: string;
  desktopAlertsActive: string;
}

export const translations: Record<AppLanguage, TranslationDictionary> = {
  en: {
    // Brand & Header
    brandTagline: 'High-Fidelity Neural Speech Synthesis Studio',
    tabSolo: 'Solo Studio',
    tabDialogue: 'Dual Screenplay',
    tabBatch: 'Batch Queue',
    tabShowcase: 'Showcase',
    tabHistory: 'History',
    activeBatchAlert: 'Batch queue is actively synthesizing in background',

    // Solo Studio
    soloStudioTitle: 'Solo Voice Studio',
    studioModeStandard: 'Standard Voice Engine',
    studioModeCompare: 'A/B Persona Compare',
    speechScriptEditor: 'Speech Script & Expressive Synthesis',
    aiScriptAssistant: 'AI Script Assistant',
    charsLabel: 'chars',
    wordsLabel: 'words',
    estDurationLabel: 'est.',
    scriptPlaceholder:
      'Enter text to speak. Use tags like <breath>, <laugh>, <gasp>, or |yeah| for realistic human pacing...',
    vocalBurstsTitle: 'Insert Vocal Bursts & Backchannels',
    vocalBurstsHint: 'Click to insert at cursor position',
    interjectLabel: 'interject',
    styleDirectionTitle: 'Voice Style & Persona Direction',
    styleReset: 'Reset',
    stylePlaceholder: 'e.g. Enthusiastic, bright podcast host with warm cadence...',
    stylePresetsLabel: 'Style Suggestions',
    voicePersonasTab: 'Personas',
    voiceCloningTab: 'Clone Profile',
    stylePresetsTab: 'Presets',
    globalPitchTitle: 'Global Pitch Adjustment',
    globalPitchSemitones: 'semitones',
    globalPitchDefault: 'Default (0 st)',
    scriptHighlightToggle: 'Visual Phrase Guide',
    scriptHighlightPunctuation: 'Punctuation pauses',
    scriptHighlightMarkers: 'Bursts & tags',
    cloudSyncSynced: 'Cloud Synced',
    cloudSyncSyncing: 'Syncing to Cloud...',
    previewVoice: 'Preview Voice',

    // Audio Processing Pipeline
    audioPipelineTitle: 'Audio Processing Pipeline',
    autoNormalizeLabel: 'Auto-Normalize Output',
    autoNormalizeDesc: 'Enforces consistent broadcast peak loudness across voices & stops clipping.',
    autoNormalizePeakCeiling: 'Peak -1.0 dBFS',
    autoNormalizeRaw: 'Raw Peak',
    reviewTrimLabel: 'Review & Trim before saving to history',

    // CTAs
    synthesizeButton: 'Synthesize Speech',
    synthesizingProgress: 'Synthesizing with Gemini 3.8 Flash TTS...',
    addToBatchQueue: 'Add to Batch Queue',
    addedToBatchNotice: 'Added to Batch Queue!',

    // Generated Audio Station
    generatedAudioOutput: 'Generated Speech Output',
    playAudio: 'Play Audio',
    pauseAudio: 'Pause',
    trimAudio: 'Trim Audio',
    hideTrimmer: 'Hide Trimmer',
    exportWav: 'Export',
    normalizedBadge: 'Normalized (-1.0 dBFS)',
    pendingReviewTitle: 'Speech Synthesized — Review & Trim Before Saving to History',
    pendingReviewDesc:
      'Adjust start & end timestamps below, then click "Save Trimmed Audio to History" or save full audio directly.',
    saveFullDirectly: 'Save Full Audio Directly',

    // Audio Trim Tool
    trimmerTitle: 'Audio Precision Trimmer',
    trimmerBadge: 'Non-Destructive Slicing',
    trimmerDesc:
      'Adjust start & end timestamps to isolate speech bursts or remove leading/trailing pauses before saving.',
    trimmerStartLabel: 'Start Timestamp',
    trimmerEndLabel: 'End Timestamp',
    trimmerDurationLabel: 'Clip Duration',
    trimmerScrubHint: 'Drag handles or click waveform to scrub playhead',
    trimmerZeroStart: 'Zero Start',
    trimmerMaxEnd: 'Max End',
    trimmerAudition: 'Audition Trimmed Clip',
    trimmerPauseAudition: 'Pause Audition',
    trimmerLoopOn: 'Loop ON',
    trimmerLoopOff: 'Loop OFF',
    trimmerReset: 'Reset',
    trimmerSaveHistory: 'Save Trimmed Audio to History',
    trimmerSavedSuccess: 'Trimmed & Saved to History!',
    trimmerAutoNormalize: 'Auto-Normalize (-1.0 dBFS)',

    // Dialogue Studio
    dialogueTitle: 'Dual-Speaker Screenplay Studio',
    dialogueSubtitle:
      'Orchestrate realistic natural conversations with Gemini 3.8 multi-speaker voice synthesis',
    dialogueAiAssistant: 'AI Screenplay Generator',
    speaker1Label: 'Speaker 1',
    speaker2Label: 'Speaker 2',
    speakerNamePlaceholder: 'Speaker Name',
    addTurnButton: 'Add Dialogue Line',
    synthesizeDialogueButton: 'Synthesize Dual Dialogue',
    synthesizingDialogueProgress: 'Generating multi-speaker audio...',
    speakerLinePlaceholder: 'Enter spoken dialogue for this turn...',

    // Batch Queue
    batchTitle: 'High-Throughput Batch Queue',
    batchSubtitle:
      'Queue multiple voice synthesis tasks with background processing and notifications',
    batchStartProcessing: 'Start Batch Processing',
    batchProcessing: 'Processing Batch...',
    batchClearAll: 'Clear Completed',
    batchAddTask: 'Add Task to Queue',
    batchEmpty: 'No tasks currently in batch queue',

    // Showcase / Presets
    showcaseTitle: 'Studio Presets & Audio Showcase',
    showcaseSubtitle: 'Explore pre-configured neural voice templates across categories',
    categoryAll: 'All Presets',
    loadPresetButton: 'Load into Studio',
    previewPrompt: 'Preview Prompt Script',

    // History
    historyTitle: 'Audio Generation History',
    historySubtitle: 'Access and replay all generated neural voice files from your session',
    historyEmpty: 'No audio generations yet',
    historyEmptyDesc:
      'Synthesize speech in the Solo Studio or Dual Screenplay mode to populate your session history.',
    searchHistoryPlaceholder:
      'Search recordings by title, voice name (e.g. Kore, Puck), or script...',
    searchFoundCount: 'Found',
    searchReset: 'Reset',
    searchNoResults: 'No recordings matching',
    searchNoResultsDesc: 'Try adjusting your search keywords or filter by a different voice persona.',
    clearSearchButton: 'Clear Search',
    clearHistoryButton: 'Clear History',

    // Audio Player Bar
    nowPlaying: 'Now Playing',
    speedLabel: 'Speed',
    closePlayer: 'Close Player',

    // Notifications & Permissions
    soundToggleOn: 'Chimes ON',
    soundToggleOff: 'Chimes OFF',
    enableDesktopAlerts: 'Enable Desktop Alerts',
    desktopAlertsActive: 'Desktop Alerts Active',
  },

  hi: {
    // Brand & Header
    brandTagline: 'उच्च-सटीक न्यूरल वाक संश्लेषण स्टूडियो (High-Fidelity Neural Speech)',
    tabSolo: 'सोलो स्टूडियो',
    tabDialogue: 'संवाद पटकथा',
    tabBatch: 'बैच कतार',
    tabShowcase: 'शोकेस',
    tabHistory: 'इतिहास',
    activeBatchAlert: 'बैच कतार पृष्ठभूमि में आवाज़ तैयार कर रही है',

    // Solo Studio
    soloStudioTitle: 'सोलो वॉइस स्टूडियो',
    studioModeStandard: 'मानक आवाज़ इंजन',
    studioModeCompare: 'ए/बी आवाज़ तुलना',
    speechScriptEditor: 'भाषण पटकथा और अभिव्यंजक आवाज़',
    aiScriptAssistant: 'एआई स्क्रिप्ट सहायक',
    charsLabel: 'अक्षर',
    wordsLabel: 'शब्द',
    estDurationLabel: 'अनुमानित',
    scriptPlaceholder:
      'बोलने के लिए पाठ लिखें। प्राकृतिक मानवीय प्रवाह के लिए <breath>, <laugh>, <gasp> जैसे टैग्स का उपयोग करें...',
    vocalBurstsTitle: 'मुखर प्रभाव और बैकचैनल जोड़ें',
    vocalBurstsHint: 'कर्सर पर जोड़ने के लिए क्लिक करें',
    interjectLabel: 'बोलें',
    styleDirectionTitle: 'आवाज़ की शैली और प्रस्तुति निर्देश',
    styleReset: 'रीसेट',
    stylePlaceholder: 'उदा. ऊर्जावान, सुखद पॉडकास्ट होस्ट, गर्मजोशी से भरा स्वर...',
    stylePresetsLabel: 'शैली सुझाव',
    voicePersonasTab: 'व्यक्तित्व',
    voiceCloningTab: 'क्लोन प्रोफ़ाइल',
    stylePresetsTab: 'प्रीसेट्स',
    globalPitchTitle: 'ग्लोबल पिच समायोजन (Global Pitch)',
    globalPitchSemitones: 'सेमीटोन',
    globalPitchDefault: 'डिफ़ॉल्ट (0 st)',
    scriptHighlightToggle: 'विज़ुअल वाक्यांश गाइड',
    scriptHighlightPunctuation: 'विराम चिह्न विराम',
    scriptHighlightMarkers: 'मुखर टैग व बर्स्ट',
    cloudSyncSynced: 'क्लाउड सिंक संपन्न',
    cloudSyncSyncing: 'क्लाउड सिंक हो रहा है...',
    previewVoice: 'आवाज़ का पूर्वावलोकन',

    // Audio Processing Pipeline
    audioPipelineTitle: 'ऑडियो प्रोसेसिंग पाइपलाइन',
    autoNormalizeLabel: 'ऑटो-नॉर्मलाइज़ आउटपुट',
    autoNormalizeDesc: 'सभी आवाज़ों में एक समान ब्रॉडकास्ट वॉल्यूम सुनिश्चित करता है और क्लिपिंग रोकता है।',
    autoNormalizePeakCeiling: 'पीक -1.0 dBFS',
    autoNormalizeRaw: 'कच्ची पीक',
    reviewTrimLabel: 'इतिहास में सहेजने से पहले समीक्षा और ट्रिम करें',

    // CTAs
    synthesizeButton: 'आवाज़ तैयार करें',
    synthesizingProgress: 'Gemini 3.8 Flash TTS से आवाज़ तैयार हो रही है...',
    addToBatchQueue: 'बैच कतार में जोड़ें',
    addedToBatchNotice: 'बैच कतार में जोड़ा गया!',

    // Generated Audio Station
    generatedAudioOutput: 'तैयार की गई आवाज़',
    playAudio: 'ऑडियो चलाएं',
    pauseAudio: 'रोकें',
    trimAudio: 'ऑडियो ट्रिम करें',
    hideTrimmer: 'ट्रिमर छिपाएं',
    exportWav: 'डाउनलोड',
    normalizedBadge: 'नॉर्मलाइज़्ड (-1.0 dBFS)',
    pendingReviewTitle: 'आवाज़ तैयार — इतिहास में सहेजने से पहले समीक्षा और ट्रिम करें',
    pendingReviewDesc:
      'नीचे शुरू और समाप्त समय सीमा समायोजित करें, फिर "ट्रिम किया ऑडियो इतिहास में सहेजें" पर क्लिक करें।',
    saveFullDirectly: 'सीधे पूरा ऑडियो सहेजें',

    // Audio Trim Tool
    trimmerTitle: 'ऑडियो सूक्ष्म ट्रिमर',
    trimmerBadge: 'गुणवत्ता-सुरक्षित कटाई',
    trimmerDesc:
      'सहेजने से पहले भाषण के हिस्सों को अलग करने या अनावश्यक ठहराव हटाने के लिए शुरुआत और समाप्ति समय समायोजित करें।',
    trimmerStartLabel: 'प्रारंभिक समय',
    trimmerEndLabel: 'समाप्ति समय',
    trimmerDurationLabel: 'क्लिप अवधि',
    trimmerScrubHint: 'प्लेहेड खिसकाने के लिए हैंडल खींचें या वेवफॉर्म पर क्लिक करें',
    trimmerZeroStart: 'शून्य प्रारंभ',
    trimmerMaxEnd: 'अधिकतम समाप्ति',
    trimmerAudition: 'ट्रिम किया क्लिप सुनें',
    trimmerPauseAudition: 'सुनना रोकें',
    trimmerLoopOn: 'लूप चालू',
    trimmerLoopOff: 'लूप बंद',
    trimmerReset: 'रीसेट करें',
    trimmerSaveHistory: 'ट्रिम किया ऑडियो इतिहास में सहेजें',
    trimmerSavedSuccess: 'ट्रिम हुआ और इतिहास में सहेजा गया!',
    trimmerAutoNormalize: 'ऑटो-नॉर्मलाइज़ (-1.0 dBFS)',

    // Dialogue Studio
    dialogueTitle: 'दो-वक्ता संवाद स्टूडियो',
    dialogueSubtitle:
      'Gemini 3.8 बहु-वक्ता संश्लेषण के साथ अत्यंत स्वाभाविक बातचीत रचें',
    dialogueAiAssistant: 'एआई संवाद जनरेटर',
    speaker1Label: 'वक्ता 1',
    speaker2Label: 'वक्ता 2',
    speakerNamePlaceholder: 'वक्ता का नाम',
    addTurnButton: 'नई संवाद पंक्ति जोड़ें',
    synthesizeDialogueButton: 'युगल संवाद तैयार करें',
    synthesizingDialogueProgress: 'बहु-वक्ता ऑडियो बन रहा है...',
    speakerLinePlaceholder: 'इस वक्ता के बोलने के लिए संवाद लिखें...',

    // Batch Queue
    batchTitle: 'उच्च-क्षमता बैच कतार',
    batchSubtitle:
      'पृष्ठभूमि प्रसंस्करण और सूचनाओं के साथ एकाधिक वाक संश्लेषण कार्यों को कतारबद्ध करें',
    batchStartProcessing: 'बैच शुरू करें',
    batchProcessing: 'प्रोसेसिंग जारी है...',
    batchClearAll: 'पूर्ण हुए हटाएं',
    batchAddTask: 'कतार में कार्य जोड़ें',
    batchEmpty: 'वर्तमान में बैच कतार में कोई कार्य नहीं है',

    // Showcase / Presets
    showcaseTitle: 'स्टूडियो प्रीसेट्स और ऑडियो शोकेस',
    showcaseSubtitle: 'विभिन्न श्रेणियों में पूर्व-कॉन्फ़िगर किए गए न्यूरल वॉइस टेम्प्लेट देखें',
    categoryAll: 'सभी प्रीसेट्स',
    loadPresetButton: 'स्टूडियो में लोड करें',
    previewPrompt: 'नमूना स्क्रिप्ट देखें',

    // History
    historyTitle: 'ऑडियो निर्माण इतिहास',
    historySubtitle: 'अपने सत्र से तैयार की गई सभी न्यूरल आवाज़ों को सुनें और प्रबंधित करें',
    historyEmpty: 'अभी तक कोई ऑडियो रिकॉर्डिंग नहीं है',
    historyEmptyDesc:
      'इतिहास भरने के लिए सोलो स्टूडियो या संवाद स्टूडियो में आवाज़ तैयार करें।',
    searchHistoryPlaceholder:
      'शीर्षक, आवाज़ के नाम (उदा. Kore, Puck) या स्क्रिप्ट द्वारा खोजें...',
    searchFoundCount: 'मिले',
    searchReset: 'रीसेट',
    searchNoResults: 'कोई रिकॉर्डिंग नहीं मिली:',
    searchNoResultsDesc: 'कृपया अन्य खोज शब्द आज़माएं या अन्य आवाज़ द्वारा फ़िल्टर करें।',
    clearSearchButton: 'खोज साफ़ करें',
    clearHistoryButton: 'इतिहास साफ़ करें',

    // Audio Player Bar
    nowPlaying: 'वर्तमान में बज रहा है',
    speedLabel: 'गति',
    closePlayer: 'प्लेयर बंद करें',

    // Notifications & Permissions
    soundToggleOn: 'ध्वनि चालू',
    soundToggleOff: 'ध्वनि बंद',
    enableDesktopAlerts: 'डेस्कटॉप अलर्ट चालू करें',
    desktopAlertsActive: 'डेस्कटॉप अलर्ट सक्रिय',
  },
};
