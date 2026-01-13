/**
 * Command Parser - Natural Language Understanding
 *
 * Parses natural language input into structured commands.
 * Uses fuzzy matching and intent classification for robust understanding.
 *
 * @module command-parser
 */

import { commandRegistry, ParsedCommand, CommandIntent, CommandDefinition } from '../common/command-registry';

// ============================================================================
// Types
// ============================================================================

export interface FuzzyMatch {
  command: CommandDefinition;
  parsed: ParsedCommand;
  type: 'theia' | 'ai' | 'custom';
  score: number;
  matchHighlights?: number[];
}

export interface CommandHistoryEntry {
  command: string;
  commandId: string;
  timestamp: number;
  result: 'success' | 'failure';
}

export type CommandHistory = CommandHistoryEntry[];

// ============================================================================
// Constants
// ============================================================================**

const MAX_HISTORY_SIZE = 50;
const HISTORY_STORAGE_KEY = 'si_command_palette_history';

// ============================================================================
// Fuzzy Search Implementation
// ============================================================================

/**
 * Compute Levenshtein distance between two strings.
 */
function levenshtein(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[len1][len2];
}

/**
 * Calculate similarity score between two strings (0-1).
 */
export function similarity(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  const maxLen = Math.max(len1, len2);

  if (maxLen === 0) return 1;

  const distance = levenshtein(str1.toLowerCase(), str2.toLowerCase());
  return 1 - distance / maxLen;
}

/**
 * Fuzzy search for commands matching the query.
 */
export function fuzzySearch(
  commands: CommandDefinition[],
  query: string,
  threshold = 0.3
): Array<{ command: CommandDefinition; score: number }> {
  const results: Array<{ command: CommandDefinition; score: number }> = [];
  const lowerQuery = query.toLowerCase();

  for (const command of commands) {
    let score = 0;
    const lowerLabel = command.label.toLowerCase();
    const lowerDesc = command.description.toLowerCase();

    // Exact match gets highest score
    if (lowerLabel === lowerQuery) {
      score = 1;
    }
    // Starts with query
    else if (lowerLabel.startsWith(lowerQuery)) {
      score = 0.9;
    }
    // Contains query
    else if (lowerLabel.includes(lowerQuery)) {
      score = 0.7;
    }
    // Description contains query
    else if (lowerDesc.includes(lowerQuery)) {
      score = 0.6;
    }
    // Fuzzy match on label
    else {
      const labelScore = similarity(lowerQuery, lowerLabel);
      const descScore = similarity(lowerQuery, lowerDesc);
      score = Math.max(labelScore * 0.8, descScore * 0.5);
    }

    // Boost score based on examples
    for (const example of command.examples) {
      if (example.toLowerCase().includes(lowerQuery)) {
        score = Math.max(score, 0.75);
        break;
      }
    }

    // Subword matching (camelCase, snake_case)
    const subwords = lowerLabel.split(/[\s_-]/);
    for (const subword of subwords) {
      if (subword.startsWith(lowerQuery)) {
        score = Math.max(score, 0.65);
        break;
      }
    }

    if (score >= threshold) {
      results.push({ command, score });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

// ============================================================================
// Command History Management
// ============================================================================

export function getCommandHistory(): CommandHistory {
  try {
    const stored = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Failed to load command history:', e);
  }
  return [];
}

export function saveCommandHistory(entry: CommandHistoryEntry): void {
  const history = getCommandHistory();
  history.unshift(entry);

  // Keep only recent history
  const trimmed = history.slice(0, MAX_HISTORY_SIZE);

  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.error('Failed to save command history:', e);
  }
}

export function clearCommandHistory(): void {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch (e) {
    console.error('Failed to clear command history:', e);
  }
}

// ============================================================================
// Command Parsing
// ============================================================================

/**
 * Main parse function for natural language commands.
 */
export function parseCommand(input: string): ParsedCommand {
  const trimmed = input.trim();

  if (!trimmed) {
    return {
      intent: 'unknown',
      parameters: {},
      confidence: 0,
      originalInput: input,
      requiresAI: false,
    };
  }

  // Use the command registry to parse
  return commandRegistry.parse(trimmed);
}

/**
 * Extract command type from parsed command.
 */
export function getCommandType(parsed: ParsedCommand): 'theia' | 'ai' | 'custom' {
  if (parsed.requiresAI) return 'ai';
  if (parsed.theiaCommands && parsed.theiaCommands.length > 0) return 'theia';
  return 'custom';
}

/**
 * Get fuzzy matches for a query.
 */
export function getFuzzyMatches(query: string, limit = 8): FuzzyMatch[] {
  const allCommands = commandRegistry.getAllCommands();
  const fuzzyResults = fuzzySearch(allCommands, query);

  return fuzzyResults.slice(0, limit).map(result => {
    const parsed = commandRegistry.parse(query);

    return {
      command: result.command,
      parsed,
      type: getCommandType(parsed),
      score: result.score,
    };
  });
}

/**
 * Suggest completions for partial input.
 */
export function getSuggestions(
  input: string,
  limit = 5
): Array<{ text: string; command?: CommandDefinition }> {
  const suggestions: Array<{ text: string; command?: CommandDefinition }> = [];
  const lowerInput = input.toLowerCase();

  // Get command-based suggestions
  const allCommands = commandRegistry.getAllCommands();
  for (const cmd of allCommands) {
    // Check label
    if (cmd.label.toLowerCase().startsWith(lowerInput)) {
      suggestions.push({ text: cmd.label, command: cmd });
    }
    // Check examples
    for (const example of cmd.examples) {
      if (example.toLowerCase().startsWith(lowerInput)) {
        suggestions.push({ text: example, command: cmd });
      }
    }
  }

  // Deduplicate and limit
  const seen = new Set<string>();
  return suggestions
    .filter(s => !seen.has(s.text) && seen.add(s.text))
    .slice(0, limit);
}

// ============================================================================
// Intent Detection Enhancements
// ============================================================================

/**
 * Enhanced intent detection with game-specific patterns.
 */
export const GAME_INTENT_PATTERNS: Record<string, RegExp[]> = {
  create_character: [
    /create\s+(?:a\s+)?(?:new\s+)?character/i,
    /add\s+(?:a\s+)?(?:npc\s+)?character/i,
    /make\s+(?:a\s+)?(?:new\s+)?character/i,
    /spawn\s+(?:a\s+)?character/i,
  ],
  create_scene: [
    /create\s+(?:a\s+)?(?:new\s+)?scene/i,
    /add\s+(?:a\s+)?(?:new\s+)?(?:level|scene|area)/i,
    /make\s+(?:a\s+)?(?:forest|castle|dungeon|scene)/i,
    /build\s+(?:a\s+)?scene/i,
  ],
  generate_assets: [
    /generate\s+(?:\w+\s+)?assets?/i,
    /create\s+(?:\w+\s+)?(?:sprites?|textures?|models?)/i,
    /make\s+(?:\w+\s+)?(?:2d|3d)\s+(?:art|assets?)/i,
  ],
  hot_reload: [
    /hot\s*reload/i,
    /reload\s+scene/i,
    /refresh\s+(?:game|scene|level)/i,
  ],
};

/**
 * Detect game-specific intents from input.
 */
export function detectGameIntent(input: string): CommandIntent | null {
  const lowerInput = input.toLowerCase();

  for (const [intent, patterns] of Object.entries(GAME_INTENT_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(input)) {
        return intent as CommandIntent;
      }
    }
  }

  return null;
}

// ============================================================================
// Parameter Extraction
// ============================================================================

/**
 * Extract character name from input.
 */
export function extractCharacterName(input: string): string | undefined {
  const patterns = [
    /(?:character|npc)\s+(?:named\s+|called\s+)?["']?([a-zA-Z0-9_\- ]+)["']?/i,
    /create\s+(?:a\s+)?character\s+(?:named\s+|called\s+)?["']?([a-zA-Z0-9_\- ]+)["']?/i,
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * Extract scene type/name from input.
 */
export function extractSceneType(input: string): string | undefined {
  const sceneTypes = ['forest', 'castle', 'dungeon', 'cave', 'village', 'city', 'desert', 'snow', 'underwater'];

  for (const type of sceneTypes) {
    if (input.toLowerCase().includes(type)) {
      return type;
    }
  }

  const pattern = /(?:create|add|make)\s+(?:a\s+)?(?:new\s+)?scene\s+(?:called\s+|named\s+)?["']?([a-zA-Z0-9_\- ]+)["']?/i;
  const match = input.match(pattern);
  return match ? match[1].trim() : undefined;
}

/**
 * Extract asset type from input.
 */
export function extractAssetType(input: string): string | undefined {
  const assetTypes = ['sprite', 'texture', 'model', 'mesh', 'audio', 'sound', 'music', 'animation', 'particles'];

  const lowerInput = input.toLowerCase();
  for (const type of assetTypes) {
    if (lowerInput.includes(type)) {
      return type;
    }
  }

  return undefined;
}

// ============================================================================
// Command Templates
// ============================================================================

/**
 * Generate command from template with parameters.
 */
export function generateFromTemplate(template: string, params: Record<string, string>): string {
  let result = template;

  for (const [key, value] of Object.entries(params)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    result = result.replace(regex, value);
  }

  return result;
}

/**
 * Common command templates.
 */
export const COMMAND_TEMPLATES = {
  createCharacter: 'Create a new character named {{name}}',
  createScene: 'Add a {{type}} scene to the game',
  generateAssets: 'Generate {{type}} assets for {{target}}',
  refactorFunction: 'Refactor the {{functionName}} function',
  fixError: 'Fix the error in {{filePath}}',
  goToLine: 'Go to line {{lineNumber}}',
};
