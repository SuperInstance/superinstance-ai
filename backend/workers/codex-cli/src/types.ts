/**
 * Codex CLI Integration - Type Definitions
 *
 * Core types for Codex CLI integration with SuperInstance.AI
 * Supports UI/UX code generation, vibe-coding, and in-game development
 */

// ============================================================================
// Core Request/Response Types
// ============================================================================

export interface CodexRequest {
  id: string;
  type: CodexRequestType;
  prompt: string;
  context?: CodexContext;
  options?: CodexOptions;
  userId?: string;
  sessionId?: string;
}

export type CodexRequestType =
  | 'generate_ui'
  | 'generate_component'
  | 'generate_godot_ui'
  | 'generate_html_css'
  | 'refine_ui'
  | 'fix_ui'
  | 'convert_design';

export interface CodexContext {
  files?: CodeFile[];
  workspace?: WorkspaceInfo;
  designSystem?: DesignSystemInfo;
  previousAttempts?: CodexAttempt[];
  userPreferences?: UserPreferences;
}

export interface CodexOptions {
  language?: 'typescript' | 'javascript' | 'python' | 'gdscript' | 'html';
  framework?: 'react' | 'vue' | 'svelte' | 'godot' | 'angular';
  styling?: 'css' | 'tailwind' | 'styled-components' | 'emotion';
  accessibility?: AccessibilityLevel;
  responsiveness?: ResponsiveLevel;
  theme?: ThemeInfo;
  streaming?: boolean;
  includeTests?: boolean;
  includeDocs?: boolean;
}

export type AccessibilityLevel = 'none' | 'basic' | 'aa' | 'aaa';
export type ResponsiveLevel = 'none' | 'mobile' | 'tablet' | 'desktop' | 'all';

export interface CodexResponse {
  id: string;
  success: boolean;
  code?: string;
  files?: GeneratedFile[];
  preview?: UIPreview;
  errors?: string[];
  warnings?: string[];
  metadata: ResponseMetadata;
}

export interface ResponseMetadata {
  requestId: string;
  generatedAt: number;
  duration: number;
  tokensUsed?: number;
  model: string;
  confidence: number;
}

// ============================================================================
// File Generation Types
// ============================================================================

export interface GeneratedFile {
  path: string;
  content: string;
  type: 'component' | 'style' | 'test' | 'doc' | 'config';
  language: string;
}

export interface CodeFile {
  path: string;
  content: string;
  language: string;
}

// ============================================================================
// UI Preview Types
// ============================================================================

export interface UIPreview {
  type: 'html' | 'screenshot' | 'interactive';
  content: string;
  dimensions?: {
    width: number;
    height: number;
  };
  interactiveElements?: InteractiveElement[];
}

export interface InteractiveElement {
  id: string;
  type: 'button' | 'input' | 'link' | 'dropdown' | 'modal';
  label: string;
  position: { x: number; y: number };
  actions?: string[];
}

// ============================================================================
// Workspace & Design System Types
// ============================================================================

export interface WorkspaceInfo {
  path: string;
  framework: string;
  styling: string;
  components: string[];
  themes: string[];
}

export interface DesignSystemInfo {
  name: string;
  version: string;
  colors: Record<string, string>;
  typography: {
    fontFamily: string;
    sizes: Record<string, string>;
  };
  spacing: Record<string, string>;
  components: ComponentSpec[];
}

export interface ComponentSpec {
  name: string;
  props: Record<string, PropSpec>;
  variants?: string[];
}

export interface PropSpec {
  type: string;
  required: boolean;
  default?: unknown;
  description?: string;
}

export interface ThemeInfo {
  name: string;
  mode: 'light' | 'dark' | 'auto';
  primaryColor?: string;
  customTokens?: Record<string, string>;
}

// ============================================================================
// User Preferences & Attempts
// ============================================================================

export interface UserPreferences {
  language: string;
  framework: string;
  styling: string;
  accessibility: AccessibilityLevel;
  codeStyle: 'functional' | 'class' | 'hooks';
  includeComments: boolean;
  includeTypeSafety: boolean;
}

export interface CodexAttempt {
  id: string;
  prompt: string;
  timestamp: number;
  result: 'success' | 'partial' | 'failed';
  feedback?: string;
}

// ============================================================================
// Godot-Specific Types
// ============================================================================

export interface GodotUIRequest {
  type: 'control' | 'container' | 'dialog' | 'menu' | 'hud';
  scenePath: string;
  rootNode: string;
  elements: GodotUIElement[];
  signals?: GodotSignal[];
  scripts?: boolean;
}

export interface GodotUIElement {
  type: 'Label' | 'Button' | 'LineEdit' | 'TextEdit' | 'Panel' | 'HBoxContainer' | 'VBoxContainer';
  name: string;
  properties: Record<string, unknown>;
  children?: GodotUIElement[];
}

export interface GodotSignal {
  name: string;
  target: string;
  method: string;
}

// ============================================================================
// Voice-to-UI Types
// ============================================================================

export interface VoiceToUIRequest {
  transcript: string;
  intent: UIIntent;
  context?: CodexContext;
  confidence: number;
}

export interface UIIntent {
  action: 'create' | 'modify' | 'fix' | 'refine' | 'delete';
  target: string;
  specifications?: Record<string, unknown>;
}

// ============================================================================
// Real-time Preview Types
// ============================================================================

export interface PreviewUpdate {
  sessionId: string;
  updateId: string;
  type: 'incremental' | 'full' | 'error';
  content: string;
  timestamp: number;
  progress?: number;
}

export interface PreviewSession {
  id: string;
  userId: string;
  createdAt: number;
  lastUpdate: number;
  status: 'active' | 'idle' | 'completed' | 'error';
  updates: PreviewUpdate[];
}

// ============================================================================
// Error Types
// ============================================================================

export interface CodexError {
  code: ErrorCode;
  message: string;
  details?: unknown;
  timestamp: number;
}

export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'CONTEXT_TOO_LARGE'
  | 'GENERATION_FAILED'
  | 'PREVIEW_FAILED'
  | 'TIMEOUT'
  | 'UNKNOWN';

// ============================================================================
// Cloudflare Worker Environment
// ============================================================================

export interface Env {
  CODEX_API_KEY?: string;
  CODEX_API_URL?: string;
  KV: KVNamespace;
  R2: R2Bucket;
  DB?: D1Database;
  MAX_REQUEST_SIZE?: string;
  DEFAULT_TIMEOUT?: string;
  CACHE_TTL?: string;
  ENABLE_PREVIEW?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: number;
}

export interface GenerationStatus {
  id: string;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  progress: number;
  result?: CodexResponse;
  error?: string;
  startedAt: number;
  completedAt?: number;
}
