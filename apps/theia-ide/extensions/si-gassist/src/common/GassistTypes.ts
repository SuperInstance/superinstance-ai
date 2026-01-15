/**
 * StudyLoG.AI - G-Assist Voice Assistant Common Types
 *
 * Comprehensive type definitions for voice-controlled AI assistant with
 * speech-to-text, natural language processing, and command execution.
 */

// ============================================================================
// Voice Command Types
// ============================================================================

export interface VoiceCommand {
  id: string;
  transcript: string;
  timestamp: number;
  intent: string;
  parameters: Record<string, unknown>;
  result?: CommandResult;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  errorMessage?: string;
  language: string;
  confidence: number;
}

export interface CommandResult {
  success: boolean;
  data?: unknown;
  message?: string;
  executionTime: number;
  actionTaken?: string;
}

export interface CommandHistory {
  commands: VoiceCommand[];
  totalCount: number;
  successCount: number;
  failureCount: number;
  lastUpdated: number;
}

// ============================================================================
// Speech Recognition Configuration
// ============================================================================

export interface SpeechRecognitionConfig {
  language: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  sensitivity: number; // 0-1, threshold for considering speech valid
  autoStart: boolean;
  timeout: number; // milliseconds of silence before stopping
}

export interface SpeechRecognitionEvent {
  type: 'start' | 'end' | 'result' | 'error' | 'speechstart' | 'speechend';
  timestamp: number;
  transcript?: string;
  interimTranscript?: string;
  confidence?: number;
  error?: SpeechRecognitionError;
}

export interface SpeechRecognitionError {
  error: string;
  message: string;
}

export type SpeechRecognitionState = 'idle' | 'listening' | 'processing' | 'error';

// ============================================================================
// Voice Command Intents
// ============================================================================

export type VoiceIntent =
  // Code generation
  | 'generate_function'
  | 'generate_class'
  | 'generate_component'
  | 'generate_test'
  | 'refactor_code'
  | 'optimize_code'
  // Code explanation
  | 'explain_code'
  | 'explain_concept'
  | 'explain_transformers'
  | 'explain_attention'
  | 'explain_tokens'
  // Godot operations
  | 'create_godot_scene'
  | 'create_godot_script'
  | 'add_godot_node'
  | 'create_shader'
  // Spatial computing operations
  | 'create_spatial_component'
  | 'position_spatial_object'
  | 'rotate_spatial_object'
  | 'scale_spatial_object'
  | 'connect_spatial_components'
  | 'arrange_spatial_layout'
  | 'enter_xr_mode'
  | 'exit_xr_mode'
  | 'change_spatial_environment'
  | 'add_3d_lighting'
  | 'adjust_camera_position'
  | 'zoom_spatial_view'
  | 'pan_spatial_view'
  | 'reset_spatial_scene'
  | 'create_code_block_3d'
  | 'link_code_to_spatial'
  | 'visualize_code_structure'
  | 'gesture_recognition'
  | 'start_spatial_session'
  | 'invite_collaborator'
  | 'share_annotation_3d'
  | 'create_virtual_avatar'
  // Testing
  | 'run_tests'
  | 'run_specific_test'
  | 'debug_test'
  // IDE operations
  | 'open_file'
  | 'save_file'
  | 'search_code'
  | 'find_references'
  | 'go_to_definition'
  // Analytics
  | 'show_cost_analytics'
  | 'show_outcome_tracker'
  | 'show_agent_director'
  // Marketplace
  | 'open_bazaar'
  | 'search_bazaar'
  | 'publish_to_bazaar'
  // General
  | 'ask_question'
  | 'get_help'
  | 'repeat_command'
  | 'cancel'
  | 'unknown';

// ============================================================================
// Language Support
// ============================================================================

export type SupportedLanguage =
  | 'en-US'
  | 'en-GB'
  | 'es-ES'
  | 'fr-FR'
  | 'de-DE'
  | 'it-IT'
  | 'pt-BR'
  | 'zh-CN'
  | 'ja-JP'
  | 'ko-KR';

// ============================================================================
// Spatial Computing Types
// ============================================================================

export interface SpatialComponent {
  id: string;
  name: string;
  type: 'code' | 'asset' | 'ui' | 'light' | 'camera' | 'collaborator' | 'primitive';
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
  scale: { x: number; y: number; z: number };
  visible: boolean;
  interactive: boolean;
  properties: Record<string, any>;
}

export interface SpatialSession {
  id: string;
  name: string;
  type: 'development' | 'collaboration' | 'presentation' | 'debug';
  users: string[];
  components: SpatialComponent[];
  environment: {
    type: string;
    lighting: any;
    fog: any;
    bounds: any;
  };
}

export interface SpatialCommandContext {
  sessionId?: string;
  componentId?: string;
  position?: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  scale?: { x: number; y: number; z: number };
  environment?: any;
}

export interface VoiceSpatialCommand extends VoiceCommand {
  spatialContext?: SpatialCommandContext;
  spatialAction?: 'create' | 'position' | 'rotate' | 'scale' | 'connect' | 'delete' | 'modify';
  xrMode?: 'desktop' | 'vr' | 'ar';
}

export interface LanguageInfo {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageInfo[] = [
  { code: 'en-US', name: 'English (US)', nativeName: 'English (US)', flag: '🇺🇸' },
  { code: 'en-GB', name: 'English (UK)', nativeName: 'English (UK)', flag: '🇬🇧' },
  { code: 'es-ES', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'fr-FR', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'de-DE', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'it-IT', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Português', flag: '🇧🇷' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文', flag: '🇨🇳' },
  { code: 'ja-JP', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  { code: 'ko-KR', name: 'Korean', nativeName: '한국어', flag: '🇰🇷' },
];

// ============================================================================
// Command Pattern Types
// ============================================================================

export interface CommandPattern {
  intent: VoiceIntent;
  patterns: string[]; // Regex patterns
  examples: string[];
  parameters: CommandParameter[];
  handler: string; // Handler function name
  category: CommandCategory;
}

export type CommandCategory =
  | 'code'
  | 'explanation'
  | 'godot'
  | 'testing'
  | 'navigation'
  | 'analytics'
  | 'marketplace'
  | 'general';

export interface CommandParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  required: boolean;
  description: string;
  extractFrom?: string; // Regex group name or extraction pattern
  defaultValue?: unknown;
}

export interface ParsedCommand {
  intent: VoiceIntent;
  confidence: number;
  parameters: Record<string, unknown>;
  matchedPattern: string;
  originalTranscript: string;
}

// ============================================================================
// Voice Settings
// ============================================================================

export interface VoiceSettings {
  speechRecognition: SpeechRecognitionConfig;
  voiceOutput: {
    enabled: boolean;
    language: SupportedLanguage;
    rate: number; // 0.1 to 10
    pitch: number; // 0 to 2
    volume: number; // 0 to 1
    voiceName?: string;
  };
  commands: {
    historyEnabled: boolean;
    historySize: number;
    autoExecute: boolean;
    confirmBeforeExecute: boolean;
    showInterimResults: boolean;
  };
  ui: {
    theme: 'light' | 'dark' | 'auto';
    position: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
    compactMode: boolean;
    showVisualizer: boolean;
  };
  accessibility: {
    keyboardShortcut: string;
    wakeWord?: string;
    visualFeedbackDuration: number;
  };
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  speechRecognition: {
    language: 'en-US',
    continuous: true,
    interimResults: true,
    maxAlternatives: 3,
    sensitivity: 0.5,
    autoStart: false,
    timeout: 5000,
  },
  voiceOutput: {
    enabled: true,
    language: 'en-US',
    rate: 1,
    pitch: 1,
    volume: 0.8,
  },
  commands: {
    historyEnabled: true,
    historySize: 100,
    autoExecute: false,
    confirmBeforeExecute: true,
    showInterimResults: true,
  },
  ui: {
    theme: 'auto',
    position: 'bottom-right',
    compactMode: false,
    showVisualizer: true,
  },
  accessibility: {
    keyboardShortcut: 'Ctrl+Shift+V',
    visualFeedbackDuration: 2000,
  },
};

// ============================================================================
// Audio Visualization
// ============================================================================

export interface AudioVisualizationData {
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
  volume: number;
  isSpeaking: boolean;
}

export interface VisualizerConfig {
  type: 'waveform' | 'frequency' | 'circular' | 'bars';
  color: string;
  backgroundColor: string;
  barCount: number;
  smoothing: number;
  minDecibels: number;
  maxDecibels: number;
}

export const DEFAULT_VISUALIZER_CONFIG: VisualizerConfig = {
  type: 'waveform',
  color: '#3b82f6',
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  barCount: 32,
  smoothing: 0.8,
  minDecibels: -90,
  maxDecibels: -10,
};

// ============================================================================
// NLP/Command Parser Types
// ============================================================================

export interface ParseResult {
  intent: VoiceIntent;
  confidence: number;
  parameters: Record<string, unknown>;
  entities: Entity[];
  alternatives?: ParseResult[];
}

export interface Entity {
  text: string;
  type: string;
  start: number;
  end: number;
  confidence: number;
}

export interface FuzzyMatch {
  matched: boolean;
  score: number;
  correctedText?: string;
  suggestions?: string[];
}

// ============================================================================
// API Types
// ============================================================================

export interface GassistBackendService {
  executeCommand(command: ParsedCommand): Promise<CommandResult>;
  getCommandHistory(limit?: number): Promise<VoiceCommand[]>;
  clearCommandHistory(): Promise<void>;
  getAvailableCommands(): Promise<CommandPattern[]>;
  registerCustomCommand(pattern: CommandPattern): Promise<void>;
  updateSettings(settings: Partial<VoiceSettings>): Promise<void>;
  getSettings(): Promise<VoiceSettings>;
}

export interface GassistFrontendService {
  startListening(): Promise<void>;
  stopListening(): Promise<void>;
  toggleListening(): Promise<boolean>;
  isListening(): boolean;
  executeCommand(transcript: string): Promise<CommandResult>;
  getCommandHistory(): VoiceCommand[];
  addToHistory(command: VoiceCommand): void;
  clearHistory(): void;
  updateSettings(settings: Partial<VoiceSettings>): void;
  getSettings(): VoiceSettings;
}

// ============================================================================
// Event Types
// ============================================================================

export type GassistEventType =
  | 'listening_started'
  | 'listening_stopped'
  | 'speech_detected'
  | 'transcript_update'
  | 'command_recognized'
  | 'command_executed'
  | 'command_failed'
  | 'error';

export interface GassistEvent {
  type: GassistEventType;
  timestamp: number;
  data?: unknown;
}

export type GassistEventHandler = (event: GassistEvent) => void;

// ============================================================================
// Browser Support Detection
// ============================================================================

export interface BrowserSupport {
  speechRecognition: boolean;
  speechSynthesis: boolean;
  webAudio: boolean;
  webWorkers: boolean;
  localStorage: boolean;
}

export interface SupportInfo {
  supported: boolean;
  features: BrowserSupport;
  message: string;
  recommendations: string[];
}

// ============================================================================
// Keyboard Shortcut Types
// ============================================================================

export interface KeyboardShortcut {
  id: string;
  name: string;
  description: string;
  defaultKeybinding: string;
  keybinding: string;
  action: () => void;
  category: 'global' | 'voice' | 'navigation';
}

// ============================================================================
// Constants
// ============================================================================

export const GASSIST_DEFAULT_SETTINGS: VoiceSettings = DEFAULT_VOICE_SETTINGS;
export const GASSIST_DEFAULT_VISUALIZER: VisualizerConfig = DEFAULT_VISUALIZER_CONFIG;

export const VOICE_COMMAND_CATEGORIES: Record<CommandCategory, string> = {
  code: 'Code Generation & Editing',
  explanation: 'Explanations & Learning',
  godot: 'Godot Engine',
  testing: 'Testing & Debugging',
  navigation: 'Navigation & Search',
  analytics: 'Analytics & Metrics',
  marketplace: 'Bazaar Marketplace',
  general: 'General Commands',
};

export const INTENT_COLORS: Record<VoiceIntent, string> = {
  generate_function: '#22c55e',
  generate_class: '#22c55e',
  generate_component: '#22c55e',
  generate_test: '#22c55e',
  refactor_code: '#eab308',
  optimize_code: '#eab308',
  explain_code: '#3b82f6',
  explain_concept: '#3b82f6',
  explain_transformers: '#3b82f6',
  explain_attention: '#3b82f6',
  explain_tokens: '#3b82f6',
  create_godot_scene: '#a855f7',
  create_godot_script: '#a855f7',
  add_godot_node: '#a855f7',
  create_shader: '#a855f7',
  run_tests: '#f97316',
  run_specific_test: '#f97316',
  debug_test: '#f97316',
  open_file: '#64748b',
  save_file: '#64748b',
  search_code: '#64748b',
  find_references: '#64748b',
  go_to_definition: '#64748b',
  show_cost_analytics: '#ec4899',
  show_outcome_tracker: '#ec4899',
  show_agent_director: '#ec4899',
  open_bazaar: '#14b8a6',
  search_bazaar: '#14b8a6',
  publish_to_bazaar: '#14b8a6',
  ask_question: '#8b5cf6',
  get_help: '#8b5cf6',
  repeat_command: '#8b5cf6',
  cancel: '#ef4444',
  unknown: '#94a3b8',
};

// ============================================================================
// Voice Pipeline Integration Types
// ============================================================================

export type VoiceInputMode = 'push-to-talk' | 'voice-activation' | 'continuous';

export type VoicePipelineState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'interrupted'
  | 'error'
  | 'disconnected';

export interface VoicePipelineConfig {
  url: string;
  token?: string;
  reconnect: boolean;
  reconnectInterval: number;
  maxReconnectAttempts: number;
  sampleRate: number;
  channelCount: number;
  vadEnabled: boolean;
  vadThreshold: number;
  inputMode: VoiceInputMode;
  ttsEnabled: boolean;
  ttsVoiceId?: string;
  enableInterruption: boolean;
}

export interface VoicePipelineMessage {
  type: 'audio' | 'text' | 'command' | 'response' | 'error' | 'interrupt' | 'config' | 'status';
  sessionId: string;
  timestamp: number;
  data: unknown;
}

export interface VoicePipelineTranscriptData {
  text: string;
  confidence?: number;
  command?: VoicePipelineCommandData;
}

export interface VoicePipelineCommandData {
  id: string;
  type: string;
  intent: string;
  parameters: Record<string, unknown>;
  confidence: number;
  rawText: string;
  timestamp: number;
}

export interface VoicePipelineResponseData {
  text: string;
  audioData?: string;
  duration?: number;
}

export interface VoicePipelineStatusData {
  status: 'listening' | 'processing' | 'responding' | 'idle' | 'error';
  sessionActive: boolean;
  config?: unknown;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export const DEFAULT_VOICE_PIPELINE_CONFIG: VoicePipelineConfig = {
  url: 'ws://localhost:8787/ws/voice',
  token: '',
  reconnect: true,
  reconnectInterval: 3000,
  maxReconnectAttempts: 10,
  sampleRate: 16000,
  channelCount: 1,
  vadEnabled: true,
  vadThreshold: 0.5,
  inputMode: 'push-to-talk',
  ttsEnabled: true,
  enableInterruption: true,
};
