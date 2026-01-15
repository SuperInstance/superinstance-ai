/**
 * Codex CLI Extension - Common Types
 *
 * Shared types for frontend and backend
 */

// ============================================================================
// Core Types
// ============================================================================

export interface CodexRequest {
  id: string;
  type: CodexRequestType;
  prompt: string;
  options?: CodexOptions;
  context?: CodexContext;
}

export type CodexRequestType =
  | 'generate_ui'
  | 'generate_component'
  | 'generate_godot_ui'
  | 'generate_html_css'
  | 'refine_ui'
  | 'fix_ui';

export interface CodexOptions {
  language?: 'typescript' | 'javascript' | 'gdscript' | 'html';
  framework?: 'react' | 'vue' | 'svelte' | 'godot';
  styling?: 'css' | 'tailwind' | 'styled-components';
  accessibility?: 'none' | 'basic' | 'aa' | 'aaa';
  responsiveness?: 'none' | 'mobile' | 'tablet' | 'desktop' | 'all';
  theme?: ThemeInfo;
  streaming?: boolean;
}

export interface CodexContext {
  files?: CodeFile[];
  designSystem?: DesignSystemInfo;
}

export interface ThemeInfo {
  name: string;
  mode: 'light' | 'dark' | 'auto';
  primaryColor?: string;
}

export interface CodeFile {
  path: string;
  content: string;
  language: string;
}

export interface DesignSystemInfo {
  name: string;
  colors: Record<string, string>;
  typography: {
    fontFamily: string;
    sizes: Record<string, string>;
  };
}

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

export interface GeneratedFile {
  path: string;
  content: string;
  type: 'component' | 'style' | 'test';
  language: string;
}

export interface UIPreview {
  type: 'html' | 'screenshot';
  content: string;
  dimensions?: {
    width: number;
    height: number;
  };
}

export interface ResponseMetadata {
  requestId: string;
  generatedAt: number;
  duration: number;
  confidence: number;
}

// ============================================================================
// Godot-Specific Types
// ============================================================================

export interface GodotUIRequest {
  type: 'control' | 'container' | 'dialog' | 'menu' | 'hud';
  scenePath: string;
  rootNode: string;
  elements: GodotUIElement[];
  scripts?: boolean;
}

export interface GodotUIElement {
  type: 'Label' | 'Button' | 'LineEdit' | 'Panel' | 'Container';
  name: string;
  properties: Record<string, unknown>;
  children?: GodotUIElement[];
}

// ============================================================================
// Voice-to-UI Types
// ============================================================================

export interface VoiceCommand {
  transcript: string;
  intent: UIIntent;
  confidence: number;
}

export interface UIIntent {
  action: 'create' | 'modify' | 'fix' | 'refine';
  target: string;
  specifications?: Record<string, unknown>;
}

// ============================================================================
// Configuration
// ============================================================================

export interface CodexCLIConfig {
  apiUrl: string;
  apiKey?: string;
  defaultLanguage: string;
  defaultFramework: string;
  defaultStyling: string;
  enablePreview: boolean;
  enableStreaming: boolean;
  accessibilityLevel: string;
  responsivenessLevel: string;
}

export const DEFAULT_CONFIG: CodexCLIConfig = {
  apiUrl: 'http://localhost:8787',
  defaultLanguage: 'typescript',
  defaultFramework: 'react',
  defaultStyling: 'tailwind',
  enablePreview: true,
  enableStreaming: true,
  accessibilityLevel: 'aa',
  responsivenessLevel: 'all',
};
