/**
 * Voice Command Parser
 *
 * Parses spoken natural language into structured commands for vibe-coding.
 * Extracts code parameters, asset descriptions, and Godot-specific operations.
 *
 * Features:
 * - Natural language to code command parsing
 * - Parameter extraction from speech
 * - Code block detection and formatting
 * - Intent classification with confidence scoring
 * - Context-aware command resolution
 *
 * @module parser/CommandParser
 */

import type {
  VoiceCommand,
  CommandType,
  STTResult,
  VoicePipelineError,
} from '../types.js';
import {
  COMMAND_PATTERNS,
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// Code-Specific Patterns
// ============================================================================

/**
 * Patterns for detecting code-related commands
 */
const CODE_PATTERNS = {
  // Language detection
  languages: {
    gdscript: /\b(gd\s*script|gd|godot\s*script)\b/i,
    python: /\bpython\b/i,
    typescript: /\b(type\s*script|ts|typescript)\b/i,
    javascript: /\b(java\s*script|js|javascript)\b/i,
    csharp: /\b(c\s*sharp|c#)\b/i,
    cpp: /\b(c\s*\+\+|cpp)\b/i,
    rust: /\brust\b/i,
    glsl: /\b(glsl|shader)\b/i,
  },

  // Code structure detection
  structures: {
    function: /\b(function|func|def|method)\b/i,
    class: /\bclass\b/i,
    variable: /\b(var|let|const|variable)\b/i,
    property: /\b(property|prop|attribute)\b/i,
    signal: /\bsignal\b/i,
    enum: /\benum\b/i,
    constant: /\b(constant|const)\b/i,
  },

  // Code actions
  actions: {
    create: /\b(create|make|add|write|generate|build)\b/i,
    modify: /\b(change|update|edit|modify|alter)\b/i,
    delete: /\b(delete|remove|erase|clear)\b/i,
    rename: /\b(rename|rename\s+to|called|named)\b/i,
    move: /\b(move|shift|reposition)\b/i,
    connect: /\b(connect|hook\s+up|link)\b/i,
    disconnect: /\b(disconnect|unlink)\b/i,
  },
} as const;

/**
 * Godot-specific patterns
 */
const GODOT_PATTERNS = {
  // Node types
  nodes: {
    node2d: /\b(node\s*2?d|sprite\s*2?d|area\s*2?d)\b/i,
    node3d: /\b(node\s*3?d|mesh\s*instance\s*3?d)\b/i,
    control: /\b(control|button|label|line\s*edit)\b/i,
    rigidbody: /\b(rigid\s*body\s*2?d|rigid\s*body\s*3?d)\b/i,
    collision: /\b(collision\s*shape\s*2?d|collision\s*shape\s*3?d)\b/i,
    camera: /\b(camera\s*2?d|camera\s*3?d)\b/i,
    light: /\b(light\s*2?d|light\s*3?d|point\s*light|directional\s*light)\b/i,
  },

  // Scene operations
  sceneActions: {
    create: /\b(create|new|add)\s+(a\s+)?scene/i,
    load: /\b(load|open)\s+scene/i,
    save: /\bsave\s+scene/i,
    reload: /\b(reload|refresh)\s+scene/i,
  },

  // Node operations
  nodeActions: {
    add: /\b(add|create|insert)\s+(a\s+)?(child\s+)?node/i,
    remove: /\b(remove|delete)\s+node/i,
    select: /\b(select|focus|go\s+to)\s+node/i,
    parent: /\b(parent|reparent)\s+node/i,
  },
} as const;

/**
 * Asset generation patterns
 */
const ASSET_PATTERNS = {
  types: {
    sprite: /\b(sprite|2d\s*image|texture)\b/i,
    model: /\b(3d\s*model|mesh|obj|gltf|fbx)\b/i,
    texture: /\b(texture|material|image)\b/i,
    sound: /\b(sound|audio|music|sfx|effect)\b/i,
    animation: /\b(animation|anim)\b/i,
    particle: /\b(particle\s*effect|vfx)\b/i,
  },

  styles: {
    pixel: /\b(pixel\s*art|8\s*bit|16\s*bit|retro)\b/i,
    realistic: /\b(realistic|photorealistic)\b/i,
    cartoon: /\b(cartoon|toon|stylized)\b/i,
    lowpoly: /\b(low\s*poly|lowpoly)\b/i,
  },

  subjects: {
    character: /\b(character|npc|player|enemy|boss)\b/i,
    weapon: /\b(weapon|sword|gun|bow|staff)\b/i,
    environment: /\b(environment|terrain|landscape|background)\b/i,
    ui: /\b(ui|interface|icon|button)\b/i,
  },
} as const;

// ============================================================================
// Parameter Extraction
// ============================================================================

/**
 * Extract code parameters from text
 */
interface CodeParameters {
  language?: string;
  structure?: string;
  name?: string;
  description?: string;
  parameters?: string[];
  returnType?: string;
  visibility?: string;
}

function extractCodeParameters(text: string): CodeParameters {
  const params: CodeParameters = {};

  // Detect language
  for (const [lang, pattern] of Object.entries(CODE_PATTERNS.languages)) {
    if (pattern.test(text)) {
      params.language = lang;
      break;
    }
  }

  // Detect structure type
  for (const [structure, pattern] of Object.entries(CODE_PATTERNS.structures)) {
    if (pattern.test(text)) {
      params.structure = structure;
      break;
    }
  }

  // Extract name (called X, named X, etc.)
  const nameMatch = text.match(/(?:called|named|as)\s+(\w+)/i);
  if (nameMatch) {
    params.name = nameMatch[1];
  }

  // Extract function parameters
  const paramMatch = text.match(/(?:with|takes|accepts)\s+(?:parameters?\s+)?(.+?)(?:\s+(?:that|which|return)|$)/i);
  if (paramMatch) {
    params.parameters = paramMatch[1].split(/(?:and|,)\s*/).map(p => p.trim()).filter(Boolean);
  }

  // Extract return type
  const returnMatch = text.match(/(?:return|returns)\s+(\w+)/i);
  if (returnMatch) {
    params.returnType = returnMatch[1];
  }

  // Extract description (the rest after "that/which/to")
  const descMatch = text.match(/(?:that|which|to)\s+(.+)$/i);
  if (descMatch) {
    params.description = descMatch[1].trim();
  }

  return params;
}

/**
 * Extract Godot-specific parameters
 */
interface GodotParameters {
  nodeType?: string;
  nodeName?: string;
  sceneName?: string;
  scriptPath?: string;
  properties?: Record<string, string>;
}

function extractGodotParameters(text: string): GodotParameters {
  const params: GodotParameters = {};

  // Detect node type
  for (const [nodeType, pattern] of Object.entries(GODOT_PATTERNS.nodes)) {
    if (pattern.test(text)) {
      params.nodeType = nodeType;
      break;
    }
  }

  // Extract node/scene name
  const nameMatch = text.match(/(?:called|named)\s+(\w+)/i);
  if (nameMatch) {
    params.nodeName = nameMatch[1];
  }

  // Extract script path
  const scriptMatch = text.match(/(?:script|attached to)\s+(.+)/i);
  if (scriptMatch) {
    params.scriptPath = scriptMatch[1].trim();
  }

  return params;
}

/**
 * Extract asset generation parameters
 */
interface AssetParameters {
  assetType?: string;
  style?: string;
  subject?: string;
  description?: string;
  quantity?: number;
}

function extractAssetParameters(text: string): AssetParameters {
  const params: AssetParameters = {};

  // Detect asset type
  for (const [type, pattern] of Object.entries(ASSET_PATTERNS.types)) {
    if (pattern.test(text)) {
      params.assetType = type;
      break;
    }
  }

  // Detect style
  for (const [style, pattern] of Object.entries(ASSET_PATTERNS.styles)) {
    if (pattern.test(text)) {
      params.style = style;
      break;
    }
  }

  // Detect subject
  for (const [subject, pattern] of Object.entries(ASSET_PATTERNS.subjects)) {
    if (pattern.test(text)) {
      params.subject = subject;
      break;
    }
  }

  // Extract description (what to generate)
  const descMatch = text.match(/(?:of|called|named|showing|depicting)\s+(.+)$/i);
  if (descMatch) {
    params.description = descMatch[1].trim();
  }

  // Extract quantity
  const qtyMatch = text.match(/(\d+)\s+(?:of|images?|models?|assets?)/i);
  if (qtyMatch) {
    params.quantity = parseInt(qtyMatch[1], 10);
  }

  return params;
}

/**
 * Extract code blocks from text (for multi-line code reading)
 */
function extractCodeBlocks(text: string): Array<{
  language: string;
  code: string;
  startLine: number;
  endLine: number;
}> {
  const blocks: Array<{
    language: string;
    code: string;
    startLine: number;
    endLine: number;
  }> = [];

  // Match markdown code blocks
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
  let match;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    blocks.push({
      language: match[1] || 'text',
      code: match[2].trim(),
      startLine: text.substring(0, match.index).split('\n').length,
      endLine: text.substring(0, match.index + match[0].length).split('\n').length,
    });
  }

  return blocks;
}

// ============================================================================
// CommandParser Class
// ============================================================================

export interface ParseOptions {
  context?: {
    currentScene?: string;
    currentNode?: string;
    selectedText?: string;
    projectType?: string;
  };
  confidenceThreshold?: number;
}

export interface ParseResult {
  command: VoiceCommand;
  confidence: number;
  alternatives?: VoiceCommand[];
  codeBlocks?: Array<{
    language: string;
    code: string;
  }>;
}

export class CommandParser {
  private context?: ParseOptions['context'];

  constructor(options: ParseOptions = {}) {
    this.context = options.context;
  }

  /**
   * Parse STT result into structured command
   */
  parse(sttResult: STTResult, options: ParseOptions = {}): ParseResult {
    const text = sttResult.text.trim();
    const context = options.context || this.context;

    // Check for code blocks first
    const codeBlocks = extractCodeBlocks(text);

    // Try each pattern, sorted by priority
    const matches = this.matchPatterns(text, sttResult);

    if (matches.length === 0) {
      // No pattern match - return as chat/unknown
      return {
        command: {
          id: this.generateCommandId(),
          type: this.isConversational(text) ? 'chat' : 'unknown',
          intent: this.isConversational(text) ? 'general_query' : 'unknown',
          parameters: { text },
          confidence: sttResult.confidence * 0.5,
          rawText: text,
          timestamp: Date.now(),
        },
        confidence: sttResult.confidence * 0.5,
        codeBlocks,
      };
    }

    // Get best match
    const bestMatch = matches[0];
    const command: VoiceCommand = {
      id: this.generateCommandId(),
      type: bestMatch.pattern.type,
      intent: bestMatch.pattern.intent,
      parameters: bestMatch.parameters,
      confidence: bestMatch.score * sttResult.confidence,
      rawText: text,
      timestamp: Date.now(),
    };

    // Add context if available
    if (context) {
      command.parameters = {
        ...command.parameters,
        context,
      };
    }

    return {
      command,
      confidence: bestMatch.score * sttResult.confidence,
      alternatives: matches.slice(1).map(m => ({
        id: this.generateCommandId(),
        type: m.pattern.type,
        intent: m.pattern.intent,
        parameters: m.parameters,
        confidence: m.score * sttResult.confidence,
        rawText: text,
        timestamp: Date.now(),
      })),
      codeBlocks,
    };
  }

  /**
   * Match text against all patterns, sorted by score
   */
  private matchPatterns(
    text: string,
    sttResult: STTResult
  ): Array<{
    pattern: CommandPattern;
    parameters: Record<string, string>;
    score: number;
  }> {
    const matches: Array<{
      pattern: CommandPattern;
      parameters: Record<string, string>;
      score: number;
    }> = [];

    for (const pattern of COMMAND_PATTERNS) {
      for (const regex of pattern.patterns) {
        if (regex.test(text)) {
          const parameters = this.extractParametersForPattern(text, pattern);

          // Calculate confidence score
          let score = pattern.priority / 100;

          // Boost score if multiple patterns match
          const patternMatches = pattern.patterns.filter(r => r.test(text)).length;
          score += patternMatches * 0.1;

          // Boost score based on STT confidence
          score *= sttResult.confidence;

          matches.push({ pattern, parameters, score: Math.min(score, 1) });
          break; // Use first matching regex for this pattern
        }
      }
    }

    // Sort by score descending
    return matches.sort((a, b) => b.score - a.score);
  }

  /**
   * Extract parameters based on pattern
   */
  private extractParametersForPattern(
    text: string,
    pattern: CommandPattern
  ): Record<string, string> {
    const parameters: Record<string, string> = {};

    // Use pattern's extractors
    for (const [key, extractor] of Object.entries(pattern.extractors)) {
      const match = text.match(extractor);
      if (match) {
        parameters[key] = match[1] || match[0];
      }
    }

    // Add type-specific parameters
    switch (pattern.type) {
      case 'code':
        return { ...parameters, ...extractCodeParameters(text) };
      case 'godot':
        return { ...parameters, ...extractGodotParameters(text) };
      case 'asset':
        return { ...parameters, ...extractAssetParameters(text) };
    }

    return parameters;
  }

  /**
   * Check if text is conversational
   */
  private isConversational(text: string): boolean {
    const conversationalPatterns = [
      /^(hi|hello|hey|greetings|good morning|good afternoon)/i,
      /^(thank|thanks|thx|thank you)/i,
      /^(how|what|why|when|where|who|which|can|could|would|should|will|is|are|do|does)/i,
      /^(ok|okay|sure|alright|got it|understood)/i,
      /^(yes|no|yeah|nah|yep|nope)/i,
      /^(sorry|apologize|my bad)/i,
    ];

    return conversationalPatterns.some(pattern => pattern.test(text.trim()));
  }

  /**
   * Generate unique command ID
   */
  private generateCommandId(): string {
    return `cmd-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Update context
   */
  updateContext(context: ParseOptions['context']): void {
    this.context = context;
  }

  /**
   * Get current context
   */
  getContext(): ParseOptions['context'] {
    return this.context;
  }

  /**
   * Parse multiple speech segments into a coherent command
   */
  parseSegments(segments: STTResult['segments']): ParseResult {
    // Combine segments into full text
    const fullText = segments.map(s => s.text).join(' ').trim();

    // Create STT result from segments
    const sttResult: STTResult = {
      text: fullText,
      language: segments[0]?.language || 'en',
      confidence: segments.reduce((sum, s) => sum + s.confidence, 0) / segments.length,
      duration: segments.reduce((sum, s) => sum + (s.endTime - s.startTime), 0),
      segments,
    };

    return this.parse(sttResult);
  }

  /**
   * Suggest completions for partial input
   */
  suggestCompletions(partialText: string): string[] {
    const suggestions: string[] = [];
    const lower = partialText.toLowerCase().trim();

    // Check pattern prefixes
    for (const pattern of COMMAND_PATTERNS) {
      for (const regex of pattern.patterns) {
        const patternStr = regex.source;
        // Find common prefixes
        if (patternStr.toLowerCase().startsWith(lower.slice(0, 10))) {
          suggestions.push(...pattern.examples);
        }
      }
    }

    // Add common action completions
    if (lower.length < 10) {
      if (lower.startsWith('cr')) {
        suggestions.push('create a new scene', 'create a function', 'create a 3D model');
      } else if (lower.startsWith('m')) {
        suggestions.push('make a sprite', 'move the player', 'modify the script');
      } else if (lower.startsWith('g')) {
        suggestions.push('generate a texture', 'go to settings', 'get the player position');
      } else if (lower.startsWith('s')) {
        suggestions.push('save the scene', 'select the player node', 'show the console');
      }
    }

    return suggestions.slice(0, 5);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new CommandParser instance
 */
export function createCommandParser(options?: ParseOptions): CommandParser {
  return new CommandParser(options);
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type {
  VoiceCommand,
  CommandType,
  STTResult,
  CodeParameters,
  GodotParameters,
  AssetParameters,
};
