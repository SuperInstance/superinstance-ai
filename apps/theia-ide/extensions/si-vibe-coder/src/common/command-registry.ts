/**
 * Command Registry System
 *
 * Natural language command processing for the IDE. Maps user intent
 * to IDE actions using pattern matching and intent classification.
 *
 * Like Cline/Cursor - any IDE action accessible through natural language.
 *
 * @module command-registry
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Intent classification for user commands.
 *
 * Represents the high-level category of what the user wants to do.
 * Used to route commands to the appropriate handler.
 */
export type CommandIntent =
  // File operations
  | 'open_file'
  | 'create_file'
  | 'save_file'
  | 'delete_file'
  | 'rename_file'
  | 'search_files'
  // Editing operations
  | 'edit_file'
  | 'refactor'
  | 'format_code'
  | 'find_replace'
  // Project operations
  | 'build_project'
  | 'run_tests'
  | 'debug_project'
  | 'deploy_project'
  | 'install_dependencies'
  // Git operations
  | 'git_commit'
  | 'git_push'
  | 'git_pull'
  | 'git_status'
  | 'git_branch'
  | 'git_merge'
  // Navigation
  | 'go_to_line'
  | 'go_to_symbol'
  | 'go_to_definition'
  | 'find_references'
  // AI/Agent operations
  | 'ask_ai'
  | 'generate_code'
  | 'explain_code'
  | 'fix_error'
  | 'optimize_code'
  // View/UI
  | 'toggle_terminal'
  | 'toggle_sidebar'
  | 'change_theme'
  | 'open_settings'
  // Game Development (SuperInstance-specific)
  | 'create_character'
  | 'create_scene'
  | 'generate_assets'
  | 'hot_reload'
  | 'spawn_entity'
  | 'create_animation'
  | 'create_particle'
  | 'generate_texture'
  | 'generate_sound'
  | 'export_game'
  // Unknown/complex
  | 'complex'
  | 'unknown';

/**
 * Extracted parameters from a natural language command.
 */
export interface CommandParameters {
  /** The primary subject (e.g., filename, symbol name) */
  subject?: string;
  /** File path if mentioned */
  filePath?: string;
  /** Line number if mentioned */
  lineNumber?: number;
  /** Symbol name if mentioned */
  symbolName?: string;
  /** Search query */
  query?: string;
  /** Branch name for git commands */
  branch?: string;
  /** Commit message for git commit */
  commitMessage?: string;
  /** Any additional options or flags */
  options?: Record<string, unknown>;
}

/**
 * Parsed command result containing intent and parameters.
 */
export interface ParsedCommand {
  /** The classified intent */
  intent: CommandIntent;
  /** Extracted parameters */
  parameters: CommandParameters;
  /** Confidence score (0-1) */
  confidence: number;
  /** Original user input */
  originalInput: string;
  /** Suggested Theia command IDs to execute */
  theiaCommands?: string[];
  /** Whether this requires AI processing */
  requiresAI: boolean;
}

/**
 * Command definition for registry.
 */
export interface CommandDefinition {
  /** Unique command identifier */
  id: string;
  /** Display label */
  label: string;
  /** Description for users */
  description: string;
  /** Intent this command handles */
  intent: CommandIntent;
  /** Theia command ID to execute */
  theiaCommand?: string;
  /** Custom handler for complex commands */
  handler?: 'ai' | 'custom';
  /** Example phrases that match this command */
  examples: string[];
  /** Parameter schema */
  parameterSchema?: ParameterSchema;
}

/**
 * Schema for command parameters.
 */
export interface ParameterSchema {
  /** Required parameters */
  required?: string[];
  /** Optional parameters */
  optional?: string[];
  /** Parameter types */
  types?: Record<string, 'string' | 'number' | 'boolean' | 'array'>;
}

/**
 * User pattern for learning.
 */
export interface UserPattern {
  /** Pattern ID */
  id: string;
  /** The phrase the user used */
  phrase: string;
  /** The intent it mapped to */
  intent: CommandIntent;
  /** Timestamp */
  timestamp: number;
  /** Frequency of use */
  frequency: number;
  /** Last used */
  lastUsed: number;
}

/**
 * Command suggestion for autocomplete.
 */
export interface CommandSuggestion {
  /** Suggested command ID */
  commandId: string;
  /** Display label */
  label: string;
  /** Description */
  description: string;
  /** Match score (0-1) */
  score: number;
  /** Matched part of input */
  matchedPart?: string;
}

// ============================================================================
// Command Registry
// ============================================================================

/**
 * Command Registry for natural language command processing.
 *
 * @class CommandRegistry
 * @description Maintains a registry of all available commands and provides
 * natural language parsing to map user input to IDE actions.
 *
 * @example
 * ```ts
 * const registry = new CommandRegistry();
 * const parsed = registry.parse('open the file app.ts');
 * // Returns: { intent: 'open_file', parameters: { filePath: 'app.ts' }, ... }
 * ```
 */
export class CommandRegistry {
  /** All registered commands */
  protected commands: Map<string, CommandDefinition> = new Map();

  /** Intent to command ID mapping */
  protected intentMap: Map<CommandIntent, string[]> = new Map();

  /** User patterns for learning */
  protected userPatterns: Map<string, UserPattern> = new Map();

  /** Pattern keywords for intent matching */
  protected readonly intentKeywords: Record<CommandIntent, string[]> = {
    // File operations
    open_file: ['open', 'show', 'display', 'view', 'goto file', 'navigate to'],
    create_file: ['create', 'new file', 'make', 'add file', 'generate file'],
    save_file: ['save', 'write', 'store'],
    delete_file: ['delete', 'remove', 'erase file', 'trash'],
    rename_file: ['rename', 'change name', 'rename file to'],
    search_files: ['search', 'find files', 'locate', 'where is', 'list files'],
    // Editing operations
    edit_file: ['edit', 'modify', 'change', 'update file'],
    refactor: ['refactor', 'restructure', 'reorganize', 'clean up'],
    format_code: ['format', 'prettier', 'beautify', 'indent'],
    find_replace: ['replace', 'find and replace', 'substitute'],
    // Project operations
    build_project: ['build', 'compile', 'make', 'run build'],
    run_tests: ['test', 'run tests', 'execute tests', 'test suite', 'jest', 'vitest'],
    debug_project: ['debug', 'start debugging', 'debug mode'],
    deploy_project: ['deploy', 'publish', 'release'],
    install_dependencies: ['install', 'npm install', 'yarn add', 'dependencies', 'packages'],
    // Git operations
    git_commit: ['commit', 'git commit', 'save changes'],
    git_push: ['push', 'git push', 'upload'],
    git_pull: ['pull', 'git pull', 'download', 'sync'],
    git_status: ['status', 'git status', 'check status', 'what changed'],
    git_branch: ['branch', 'switch branch', 'checkout', 'new branch'],
    git_merge: ['merge', 'combine'],
    // Navigation
    go_to_line: ['line', 'go to line', 'jump to line'],
    go_to_symbol: ['symbol', 'find symbol', 'go to symbol', 'class', 'function'],
    go_to_definition: ['definition', 'go to definition', 'find definition', 'peek'],
    find_references: ['references', 'find references', 'usages', 'where used'],
    // AI/Agent operations
    ask_ai: ['ask', 'help me', 'how do i', 'explain', 'can you', 'please'],
    generate_code: ['generate', 'write', 'create code', 'implement'],
    explain_code: ['explain', 'what does', 'how does', 'describe'],
    fix_error: ['fix', 'error', 'bug', 'not working', 'broken'],
    optimize_code: ['optimize', 'improve', 'make faster', 'performance'],
    // View/UI
    toggle_terminal: ['terminal', 'console', 'toggle terminal', 'open terminal'],
    toggle_sidebar: ['sidebar', 'panel', 'toggle sidebar'],
    change_theme: ['theme', 'dark mode', 'light mode', 'color'],
    open_settings: ['settings', 'preferences', 'config', 'options'],
    // Game Development
    create_character: ['create character', 'new character', 'make character', 'add character', 'spawn character', 'add npc'],
    create_scene: ['create scene', 'new scene', 'add scene', 'make scene', 'create level', 'add level'],
    generate_assets: ['generate assets', 'create assets', 'make assets', 'generate sprites', 'create textures'],
    hot_reload: ['hot reload', 'reload scene', 'refresh scene', 'reload game'],
    spawn_entity: ['spawn', 'create entity', 'add entity', 'place object'],
    create_animation: ['create animation', 'new animation', 'make animation', 'add animation'],
    create_particle: ['create particles', 'particle effect', 'add particles', 'make particle'],
    generate_texture: ['generate texture', 'create texture', 'make texture', 'generate material'],
    generate_sound: ['generate sound', 'create sound', 'make audio', 'generate music'],
    export_game: ['export game', 'build game', 'package game', 'release game'],
    // Fallback
    complex: ['and then', 'after that', 'also', 'additionally'],
    unknown: [],
  };

  /**
   * Create a new command registry.
   */
  constructor() {
    this.registerDefaultCommands();
  }

  /**
   * Register a new command.
   */
  register(command: CommandDefinition): void {
    this.commands.set(command.id, command);

    // Update intent map
    if (!this.intentMap.has(command.intent)) {
      this.intentMap.set(command.intent, []);
    }
    this.intentMap.get(command.intent)!.push(command.id);
  }

  /**
   * Parse natural language input into a command.
   */
  parse(input: string): ParsedCommand {
    const normalizedInput = input.toLowerCase().trim();

    // Try to match against registered commands
    const { intent, confidence } = this.classifyIntent(normalizedInput);
    const parameters = this.extractParameters(normalizedInput, intent);

    // Get Theia commands for this intent
    const theiaCommands = this.getTheiaCommands(intent);

    // Determine if AI is needed
    const requiresAI = confidence < 0.7 || intent === 'complex' || intent === 'unknown';

    return {
      intent,
      parameters,
      confidence,
      originalInput: input,
      theiaCommands,
      requiresAI,
    };
  }

  /**
   * Get command suggestions based on partial input.
   */
  getSuggestions(input: string, limit = 5): CommandSuggestion[] {
    const normalizedInput = input.toLowerCase().trim();
    const suggestions: CommandSuggestion[] = [];

    for (const command of this.commands.values()) {
      let score = 0;
      let matchedPart = '';

      // Check label match
      if (command.label.toLowerCase().includes(normalizedInput)) {
        score = 0.9;
        matchedPart = command.label;
      }

      // Check description match
      if (command.description.toLowerCase().includes(normalizedInput)) {
        score = Math.max(score, 0.7);
        if (!matchedPart) matchedPart = command.description;
      }

      // Check example phrases
      for (const example of command.examples) {
        if (example.toLowerCase().includes(normalizedInput)) {
          score = Math.max(score, 0.8);
          if (!matchedPart) matchedPart = example;
          break;
        }
      }

      // Check intent keywords
      const keywords = this.intentKeywords[command.intent];
      for (const keyword of keywords) {
        if (normalizedInput.includes(keyword)) {
          score = Math.max(score, 0.6);
          if (!matchedPart) matchedPart = keyword;
          break;
        }
      }

      if (score > 0.3) {
        suggestions.push({
          commandId: command.id,
          label: command.label,
          description: command.description,
          score,
          matchedPart,
        });
      }
    }

    return suggestions
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /**
   * Learn from user patterns.
   */
  learn(phrase: string, intent: CommandIntent): void {
    const patternId = this.generatePatternId(phrase);
    const existing = this.userPatterns.get(patternId);

    if (existing) {
      existing.frequency++;
      existing.lastUsed = Date.now();
    } else {
      this.userPatterns.set(patternId, {
        id: patternId,
        phrase,
        intent,
        timestamp: Date.now(),
        frequency: 1,
        lastUsed: Date.now(),
      });
    }
  }

  /**
   * Get all registered commands.
   */
  getAllCommands(): CommandDefinition[] {
    return Array.from(this.commands.values());
  }

  /**
   * Get command by ID.
   */
  getCommand(id: string): CommandDefinition | undefined {
    return this.commands.get(id);
  }

  /**
   * Get user patterns.
   */
  getUserPatterns(): UserPattern[] {
    return Array.from(this.userPatterns.values())
      .sort((a, b) => b.frequency - a.frequency);
  }

  // ------------------------------------------------------------------------
  // Protected Methods
  // ------------------------------------------------------------------------

  /**
   * Classify the intent from user input.
   */
  protected classifyIntent(input: string): { intent: CommandIntent; confidence: number } {
    let bestIntent: CommandIntent = 'unknown';
    let bestScore = 0;

    // Check for complex sequences
    if (this.hasComplexSequence(input)) {
      return { intent: 'complex', confidence: 0.5 };
    }

    // Check against user patterns first
    for (const pattern of this.userPatterns.values()) {
      if (this.calculateSimilarity(input, pattern.phrase) > 0.8) {
        return { intent: pattern.intent, confidence: 0.95 };
      }
    }

    // Check against intent keywords
    for (const [intent, keywords] of Object.entries(this.intentKeywords)) {
      for (const keyword of keywords) {
        if (input.includes(keyword)) {
          const score = this.calculateKeywordScore(input, keyword);
          if (score > bestScore) {
            bestScore = score;
            bestIntent = intent as CommandIntent;
          }
        }
      }
    }

    return { intent: bestIntent, confidence: Math.min(bestScore + 0.2, 1) };
  }

  /**
   * Extract parameters from input based on intent.
   */
  protected extractParameters(input: string, intent: CommandIntent): CommandParameters {
    const params: CommandParameters = {};

    switch (intent) {
      case 'open_file':
      case 'create_file':
      case 'edit_file':
      case 'delete_file':
      case 'rename_file':
        params.filePath = this.extractFilePath(input);
        break;

      case 'go_to_line':
        params.lineNumber = this.extractLineNumber(input);
        break;

      case 'go_to_symbol':
      case 'find_references':
        params.symbolName = this.extractSymbolName(input);
        break;

      case 'search_files':
        params.query = this.extractSearchQuery(input);
        break;

      case 'git_branch':
        params.branch = this.extractBranchName(input);
        break;

      case 'git_commit':
        params.commitMessage = this.extractCommitMessage(input);
        break;

      case 'run_tests':
      case 'build_project':
        // Check for specific targets
        params.subject = this.extractSubject(input);
        break;
    }

    return params;
  }

  /**
   * Get Theia command IDs for an intent.
   */
  protected getTheiaCommands(intent: CommandIntent): string[] {
    const commandIds = this.intentMap.get(intent) || [];
    const theiaCommands: string[] = [];

    for (const id of commandIds) {
      const command = this.commands.get(id);
      if (command?.theiaCommand) {
        theiaCommands.push(command.theiaCommand);
      }
    }

    return theiaCommands;
  }

  /**
   * Register default commands.
   */
  protected registerDefaultCommands(): void {
    // File operations
    this.register({
      id: 'cmd:open_file',
      label: 'Open File',
      description: 'Open a file in the editor',
      intent: 'open_file',
      theiaCommand: 'openFile',
      examples: ['open app.ts', 'show file main.js', 'goto file src/utils.ts'],
    });

    this.register({
      id: 'cmd:create_file',
      label: 'Create New File',
      description: 'Create a new file',
      intent: 'create_file',
      theiaCommand: 'newFile',
      examples: ['create new file', 'make component.tsx', 'add file helpers.ts'],
    });

    this.register({
      id: 'cmd:save_file',
      label: 'Save File',
      description: 'Save the current file',
      intent: 'save_file',
      theiaCommand: 'saveAll',
      examples: ['save', 'save file', 'save my changes'],
    });

    this.register({
      id: 'cmd:search_files',
      label: 'Search Files',
      description: 'Search for files by name',
      intent: 'search_files',
      theiaCommand: 'workbench.action.quickOpen',
      examples: ['search files', 'find test files', 'where is the config'],
    });

    // Editing operations
    this.register({
      id: 'cmd:format_code',
      label: 'Format Code',
      description: 'Format the current file',
      intent: 'format_code',
      theiaCommand: 'editor.action.formatDocument',
      examples: ['format', 'prettify', 'format this file'],
    });

    // Project operations
    this.register({
      id: 'cmd:build_project',
      label: 'Build Project',
      description: 'Build the project',
      intent: 'build_project',
      theiaCommand: 'workbench.action.tasks.build',
      examples: ['build project', 'run build', 'compile'],
      parameterSchema: {
        optional: ['target'],
      },
    });

    this.register({
      id: 'cmd:run_tests',
      label: 'Run Tests',
      description: 'Run the test suite',
      intent: 'run_tests',
      theiaCommand: 'workbench.action.tasks.test',
      examples: ['run tests', 'test', 'execute tests', 'jest'],
    });

    this.register({
      id: 'cmd:install_dependencies',
      label: 'Install Dependencies',
      description: 'Install project dependencies',
      intent: 'install_dependencies',
      handler: 'custom',
      examples: ['install dependencies', 'npm install', 'install packages'],
    });

    // Git operations
    this.register({
      id: 'cmd:git_status',
      label: 'Git Status',
      description: 'Show git status',
      intent: 'git_status',
      theiaCommand: 'git.status',
      examples: ['git status', 'what changed', 'check status'],
    });

    this.register({
      id: 'cmd:git_commit',
      label: 'Git Commit',
      description: 'Commit changes',
      intent: 'git_commit',
      handler: 'custom',
      examples: ['commit changes', 'git commit', 'save my work'],
    });

    this.register({
      id: 'cmd:git_push',
      label: 'Git Push',
      description: 'Push changes to remote',
      intent: 'git_push',
      handler: 'custom',
      examples: ['push', 'git push', 'upload changes'],
    });

    // Navigation
    this.register({
      id: 'cmd:go_to_line',
      label: 'Go to Line',
      description: 'Navigate to a specific line',
      intent: 'go_to_line',
      theiaCommand: 'editor.action.goToLine',
      examples: ['go to line 42', 'line 100', 'jump to line 5'],
    });

    this.register({
      id: 'cmd:go_to_definition',
      label: 'Go to Definition',
      description: 'Go to symbol definition',
      intent: 'go_to_definition',
      theiaCommand: 'editor.action.goToDeclaration',
      examples: ['go to definition', 'find definition', 'where is this defined'],
    });

    this.register({
      id: 'cmd:find_references',
      label: 'Find References',
      description: 'Find all references to a symbol',
      intent: 'find_references',
      theiaCommand: 'editor.action.goToReferences',
      examples: ['find references', 'where used', 'find usages'],
    });

    // View/UI
    this.register({
      id: 'cmd:toggle_terminal',
      label: 'Toggle Terminal',
      description: 'Show or hide the terminal',
      intent: 'toggle_terminal',
      theiaCommand: 'workbench.action.terminal.toggle',
      examples: ['toggle terminal', 'open terminal', 'show console'],
    });

    this.register({
      id: 'cmd:open_settings',
      label: 'Open Settings',
      description: 'Open settings/preferences',
      intent: 'open_settings',
      theiaCommand: 'workbench.action.openSettings',
      examples: ['open settings', 'preferences', 'config'],
    });

    // AI operations
    this.register({
      id: 'cmd:ask_ai',
      label: 'Ask AI',
      description: 'Ask the AI coding assistant',
      intent: 'ask_ai',
      theiaCommand: 'vibeCoder:open',
      examples: ['ask ai', 'help me with', 'how do i'],
    });

    this.register({
      id: 'cmd:generate_code',
      label: 'Generate Code',
      description: 'Generate code with AI',
      intent: 'generate_code',
      handler: 'ai',
      examples: ['generate a function', 'write code for', 'create a component'],
    });

    this.register({
      id: 'cmd:fix_error',
      label: 'Fix Error',
      description: 'Ask AI to fix an error',
      intent: 'fix_error',
      handler: 'ai',
      examples: ['fix this error', 'debug this', 'help me fix'],
    });

    // Game Development Commands
    this.register({
      id: 'cmd:create_character',
      label: 'Create Character',
      description: 'Create a new game character with AI',
      intent: 'create_character',
      handler: 'ai',
      examples: ['create a character', 'add a new npc', 'make a wizard character'],
      parameterSchema: {
        optional: ['name', 'type', 'personality'],
      },
    });

    this.register({
      id: 'cmd:create_scene',
      label: 'Create Scene',
      description: 'Create a new game scene or level',
      intent: 'create_scene',
      handler: 'ai',
      examples: ['create a forest scene', 'add a dungeon level', 'make a cave area'],
      parameterSchema: {
        optional: ['type', 'name', 'biome'],
      },
    });

    this.register({
      id: 'cmd:generate_assets',
      label: 'Generate Assets',
      description: 'Generate 2D/3D assets with AI',
      intent: 'generate_assets',
      handler: 'ai',
      examples: ['generate sprites', 'create textures', 'make 3D models'],
      parameterSchema: {
        optional: ['type', 'style', 'subject'],
      },
    });

    this.register({
      id: 'cmd:hot_reload',
      label: 'Hot Reload',
      description: 'Reload the game scene with changes applied',
      intent: 'hot_reload',
      theiaCommand: 'godot:hotReload',
      examples: ['hot reload', 'reload scene', 'refresh game'],
    });

    this.register({
      id: 'cmd:spawn_entity',
      label: 'Spawn Entity',
      description: 'Spawn an entity in the game world',
      intent: 'spawn_entity',
      handler: 'ai',
      examples: ['spawn a tree', 'create an enemy', 'place a prop'],
      parameterSchema: {
        optional: ['type', 'position'],
      },
    });

    this.register({
      id: 'cmd:create_animation',
      label: 'Create Animation',
      description: 'Create an animation for a character or object',
      intent: 'create_animation',
      handler: 'ai',
      examples: ['create walk animation', 'make attack animation', 'add idle anim'],
      parameterSchema: {
        optional: ['type', 'target', 'duration'],
      },
    });

    this.register({
      id: 'cmd:create_particle',
      label: 'Create Particles',
      description: 'Create particle effects',
      intent: 'create_particle',
      handler: 'ai',
      examples: ['create fire particles', 'make smoke effect', 'add magic particles'],
      parameterSchema: {
        optional: ['type', 'color', 'count'],
      },
    });

    this.register({
      id: 'cmd:generate_texture',
      label: 'Generate Texture',
      description: 'Generate a texture with AI',
      intent: 'generate_texture',
      handler: 'ai',
      examples: ['generate wood texture', 'create stone texture', 'make grass texture'],
      parameterSchema: {
        optional: ['type', 'resolution', 'style'],
      },
    });

    this.register({
      id: 'cmd:generate_sound',
      label: 'Generate Sound',
      description: 'Generate sound effects or music',
      intent: 'generate_sound',
      handler: 'ai',
      examples: ['generate sword sound', 'create background music', 'make explosion sound'],
      parameterSchema: {
        optional: ['type', 'duration', 'mood'],
      },
    });

    this.register({
      id: 'cmd:export_game',
      label: 'Export Game',
      description: 'Export the game for distribution',
      intent: 'export_game',
      handler: 'custom',
      examples: ['export game', 'build for windows', 'package game'],
      parameterSchema: {
        optional: ['platform', 'outputPath'],
      },
    });
  }

  // ------------------------------------------------------------------------
  // Helper Methods
  // ------------------------------------------------------------------------

  protected hasComplexSequence(input: string): boolean {
    const complexIndicators = [' and then ', ' after that ', ' also ', ' additionally ', ' next '];
    return complexIndicators.some(indicator => input.includes(indicator));
  }

  protected calculateKeywordScore(input: string, keyword: string): number {
    if (input.startsWith(keyword)) return 0.9;
    if (input.includes(keyword)) return 0.7;
    return 0;
  }

  protected calculateSimilarity(str1: string, str2: string): number {
    const normalized1 = str1.toLowerCase();
    const normalized2 = str2.toLowerCase();

    if (normalized1 === normalized2) return 1;
    if (normalized1.includes(normalized2) || normalized2.includes(normalized1)) return 0.8;

    // Simple word overlap
    const words1 = normalized1.split(/\s+/);
    const words2 = normalized2.split(/\s+/);
    const intersection = words1.filter(w => words2.includes(w));
    const union = [...new Set([...words1, ...words2])];

    return union.length > 0 ? intersection.length / union.length : 0;
  }

  protected generatePatternId(phrase: string): string {
    return `pattern_${phrase.toLowerCase().replace(/\s+/g, '_')}`;
  }

  protected extractFilePath(input: string): string | undefined {
    // Look for file extensions or common patterns
    const filePattern = /[\w-]+\.(ts|tsx|js|jsx|py|rs|go|java|cpp|c|json|md|css|html)/i;
    const match = input.match(filePattern);
    return match ? match[0] : undefined;
  }

  protected extractLineNumber(input: string): number | undefined {
    const linePattern = /(?:line|go to)\s*(\d+)/i;
    const match = input.match(linePattern);
    return match ? parseInt(match[1], 10) : undefined;
  }

  protected extractSymbolName(input: string): string | undefined {
    // Look for class/function names
    const symbolPattern = /(?:class|function|symbol|method)\s+([A-Z][a-zA-Z0-9]*)/i;
    const match = input.match(symbolPattern);
    return match ? match[1] : undefined;
  }

  protected extractSearchQuery(input: string): string | undefined {
    // Extract quoted strings or remaining text after keyword
    const quotedPattern = /"([^"]+)"/;
    const match = input.match(quotedPattern);
    if (match) return match[1];

    // Remove common prefixes
    const cleaned = input
      .replace(/^(search|find|locate|look for)\s+(?:files?\s+)?/i, '')
      .replace(/^(?:called|named)\s+/i, '')
      .trim();

    return cleaned || undefined;
  }

  protected extractBranchName(input: string): string | undefined {
    const branchPattern = /(?:branch|checkout|switch to)\s+([a-zA-Z0-9-_]+)/i;
    const match = input.match(branchPattern);
    return match ? match[1] : undefined;
  }

  protected extractCommitMessage(input: string): string | undefined {
    const messagePattern = /(?:commit|message)\s+(?::\s*)?["']?(.+?)["']?$/i;
    const match = input.match(messagePattern);
    return match ? match[1].trim() : undefined;
  }

  protected extractSubject(input: string): string | undefined {
    const subjectPattern = /(?:for|in|target)\s+([\w-]+)/i;
    const match = input.match(subjectPattern);
    return match ? match[1] : undefined;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

/**
 * Global command registry instance.
 */
export const commandRegistry = new CommandRegistry();
