/**
 * StudyLoG.AI - G-Assist Command Parser
 *
 * Natural language command parser using regex patterns and fuzzy matching.
 * Extracts intent, parameters, and entities from voice transcripts.
 */

import {
  VoiceIntent,
  ParsedCommand,
  CommandPattern,
  CommandCategory,
  ParseResult,
  Entity,
  FuzzyMatch,
  CommandParameter,
  VoiceCommand,
} from '../common';

// ============================================================================
// Command Patterns Definition
// ============================================================================

const COMMAND_PATTERNS: CommandPattern[] = [
  // Code Generation Commands
  {
    intent: 'generate_function',
    category: 'code',
    patterns: [
      '(?:generate|create|write|make)(?:\\s+a)?(?:\\s+new)?\\s+function\\s+(?:called|named)?\\s*"(?:(?:\\w+\\s*)+)"?(?:\\s+that\\s+(?:\\w+\\s*)*)?',
      '(?:generate|create|write|make)(?:\\s+a)?\\s+function\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      '(?:build|code)\\s+(?:a )?function\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      'function\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)\\s+that\\s+(\\w+)',
    ],
    examples: [
      'Generate a function called sortByAge',
      'Create a function that sorts an array',
      'Write a function named calculateTotal',
      'Make a function that validates email',
    ],
    parameters: [
      { name: 'functionName', type: 'string', required: false, description: 'Name of the function' },
      { name: 'description', type: 'string', required: false, description: 'What the function does' },
      { name: 'language', type: 'string', required: false, description: 'Programming language', defaultValue: 'typescript' },
    ],
    handler: 'handleGenerateFunction',
  },
  {
    intent: 'generate_class',
    category: 'code',
    patterns: [
      '(?:generate|create|write|make)(?:\\s+a)?\\s+class\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      '(?:build|code)\\s+(?:a )?class\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      'class\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)\\s+that\\s+(\\w+)',
    ],
    examples: [
      'Generate a class called User',
      'Create a class for managing todos',
      'Write a class named TaskManager',
    ],
    parameters: [
      { name: 'className', type: 'string', required: false, description: 'Name of the class' },
      { name: 'description', type: 'string', required: false, description: 'What the class does' },
      { name: 'language', type: 'string', required: false, description: 'Programming language', defaultValue: 'typescript' },
    ],
    handler: 'handleGenerateClass',
  },
  {
    intent: 'generate_component',
    category: 'code',
    patterns: [
      '(?:generate|create|write|make)(?:\\s+a)?\\s+(?:React )?component\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      'create\\s+(?:a )?(?:React )?component\\s+(?:called|named)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
    ],
    examples: [
      'Generate a React component called Button',
      'Create a component for the header',
      'Make a form component',
    ],
    parameters: [
      { name: 'componentName', type: 'string', required: false, description: 'Name of the component' },
      { name: 'props', type: 'array', required: false, description: 'Component props' },
      { name: 'framework', type: 'string', required: false, description: 'UI framework', defaultValue: 'react' },
    ],
    handler: 'handleGenerateComponent',
  },
  {
    intent: 'generate_test',
    category: 'testing',
    patterns: [
      '(?:generate|create|write|make)(?:\\s+a)?\\s+test\\s+(?:for|of)?\\s*([A-Za-z_][A-Za-z0-9_]*)',
      '(?:add|create)\\s+(?:unit )?tests?\\s+for\\s+([A-Za-z_][A-Za-z0-9_]*)',
      'test\\s+(?:the\\s+)?(?:function|class|component)\\s+([A-Za-z_][A-Za-z0-9_]*)',
    ],
    examples: [
      'Generate tests for the User class',
      'Create a test for validateEmail function',
      'Write tests for the Button component',
    ],
    parameters: [
      { name: 'target', type: 'string', required: false, description: 'Function/class/component to test' },
      { name: 'testType', type: 'string', required: false, description: 'Type of test', defaultValue: 'unit' },
    ],
    handler: 'handleGenerateTest',
  },
  {
    intent: 'refactor_code',
    category: 'code',
    patterns: [
      'refactor\\s+(?:the\\s+)?(?:code|function|class|component)?\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
      'clean\\s+up\\s+(?:the\\s+)?(?:code|function|class)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
      'improve\\s+(?:the\\s+)?(?:code|function|class)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
    ],
    examples: [
      'Refactor this code',
      'Clean up the sortByAge function',
      'Improve the User class',
    ],
    parameters: [
      { name: 'target', type: 'string', required: false, description: 'Code to refactor' },
      { name: 'improvement', type: 'string', required: false, description: 'Type of improvement' },
    ],
    handler: 'handleRefactorCode',
  },
  {
    intent: 'optimize_code',
    category: 'code',
    patterns: [
      'optimize\\s+(?:the\\s+)?(?:code|function|class)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
      'make\\s+(?:the\\s+)?(?:code|function)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?\\s+more\\s+efficient',
      'speed\\s+up\\s+(?:the\\s+)?(?:code|function)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
    ],
    examples: [
      'Optimize this code',
      'Make the sort function more efficient',
      'Speed up the data processing',
    ],
    parameters: [
      { name: 'target', type: 'string', required: false, description: 'Code to optimize' },
      { name: 'metric', type: 'string', required: false, description: 'Performance metric', defaultValue: 'speed' },
    ],
    handler: 'handleOptimizeCode',
  },

  // Explanation Commands
  {
    intent: 'explain_code',
    category: 'explanation',
    patterns: [
      'explain\\s+(?:the\\s+)?(?:code|function|class|component)?\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
      'what\\s+does\\s+(?:the\\s+)?(?:code|function|class)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?\\s+do',
      'how\\s+does\\s+(?:the\\s+)?(?:code|function)\\s*(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?\\s+work',
    ],
    examples: [
      'Explain this code',
      'What does the sortByAge function do',
      'How does the User class work',
    ],
    parameters: [
      { name: 'target', type: 'string', required: false, description: 'Code to explain' },
      { name: 'detail', type: 'string', required: false, description: 'Level of detail', defaultValue: 'medium' },
    ],
    handler: 'handleExplainCode',
  },
  {
    intent: 'explain_concept',
    category: 'explanation',
    patterns: [
      'explain\\s+(?:(?:the\\s+)?(?:concept\\s+of\\s+)?)?(\\w+(?:\\s+\\w+)*)',
      'what\\s+is\\s+(?:(?:the\\s+)?)?(\\w+(?:\\s+\\w+)*)',
      'tell\\s+me\\s+about\\s+(\\w+(?:\\s+\\w+)*)',
    ],
    examples: [
      'Explain recursion',
      'What is a closure',
      'Tell me about async/await',
    ],
    parameters: [
      { name: 'concept', type: 'string', required: true, description: 'Concept to explain' },
      { name: 'detail', type: 'string', required: false, description: 'Level of detail', defaultValue: 'medium' },
    ],
    handler: 'handleExplainConcept',
  },
  {
    intent: 'explain_transformers',
    category: 'explanation',
    patterns: [
      'explain\\s+transformers?(?:\\s+architecture)?',
      'how\\s+do\\s+transformers?\\s+work',
      'what\\s+is\\s+(?:a\\s+)?transformer',
    ],
    examples: [
      'Explain transformers',
      'How do transformers work',
      'What is a transformer model',
    ],
    parameters: [
      { name: 'aspect', type: 'string', required: false, description: 'Specific aspect to explain' },
    ],
    handler: 'handleExplainTransformers',
  },
  {
    intent: 'explain_attention',
    category: 'explanation',
    patterns: [
      'explain\\s+attention(?:\\s+mechanism)?',
      'how\\s+does\\s+attention\\s+work',
      'what\\s+is\\s+(?:the\\s+)?attention\\s+mechanism',
    ],
    examples: [
      'Explain attention mechanism',
      'How does attention work',
      'What is self-attention',
    ],
    parameters: [
      { name: 'type', type: 'string', required: false, description: 'Type of attention', defaultValue: 'self' },
    ],
    handler: 'handleExplainAttention',
  },

  // Godot Commands
  {
    intent: 'create_godot_scene',
    category: 'godot',
    patterns: [
      '(?:create|make|generate)(?:\\s+a)?\\s+Godot\\s+scene',
      '(?:create|make)(?:\\s+a)?\\s+new\\s+scene\\s+in\\s+Godot',
      'add\\s+a\\s+scene\\s+to\\s+Godot',
    ],
    examples: [
      'Create a Godot scene',
      'Make a new scene in Godot',
      'Add a scene to Godot',
    ],
    parameters: [
      { name: 'sceneType', type: 'string', required: false, description: 'Type of scene', defaultValue: 'Node2D' },
      { name: 'name', type: 'string', required: false, description: 'Scene name' },
    ],
    handler: 'handleCreateGodotScene',
  },
  {
    intent: 'create_godot_script',
    category: 'godot',
    patterns: [
      '(?:create|make|generate)(?:\\s+a)?\\s+Godot\\s+script',
      '(?:create|make)(?:\\s+a)?\\s+new\\s+GDScript',
      'add\\s+a\\s+script\\s+to\\s+Godot',
    ],
    examples: [
      'Create a Godot script',
      'Make a new GDScript',
      'Add a script to Godot',
    ],
    parameters: [
      { name: 'scriptType', type: 'string', required: false, description: 'Type of script', defaultValue: 'gdscript' },
      { name: 'extends', type: 'string', required: false, description: 'Base class to extend', defaultValue: 'Node' },
    ],
    handler: 'handleCreateGodotScript',
  },
  {
    intent: 'add_godot_node',
    category: 'godot',
    patterns: [
      'add\\s+(?:a\\s+)?([A-Za-z]+)\\s+node\\s+to\\s+Godot',
      'create\\s+(?:a\\s+)?([A-Za-z]+)\\s+node',
    ],
    examples: [
      'Add a Sprite node to Godot',
      'Create an Area2D node',
      'Add a Camera2D node',
    ],
    parameters: [
      { name: 'nodeType', type: 'string', required: false, description: 'Type of node' },
      { name: 'parent', type: 'string', required: false, description: 'Parent node' },
    ],
    handler: 'handleAddGodotNode',
  },
  {
    intent: 'create_shader',
    category: 'godot',
    patterns: [
      '(?:create|make|write)(?:\\s+a)?\\s+shader',
      '(?:create|make)(?:\\s+a)?\\s+new\\s+(?:vertex|fragment)\\s+shader',
    ],
    examples: [
      'Create a shader',
      'Make a new vertex shader',
      'Write a fragment shader',
    ],
    parameters: [
      { name: 'shaderType', type: 'string', required: false, description: 'Type of shader', defaultValue: 'spatial' },
    ],
    handler: 'handleCreateShader',
  },

  // Testing Commands
  {
    intent: 'run_tests',
    category: 'testing',
    patterns: [
      'run\\s+(?:all\\s+)?(?:the\\s+)?tests?',
      'execute\\s+(?:all\\s+)?tests?',
      'start\\s+(?:the\\s+)?tests?',
      'run\\s+test\\s+suite',
    ],
    examples: [
      'Run the tests',
      'Execute all tests',
      'Run test suite',
    ],
    parameters: [
      { name: 'scope', type: 'string', required: false, description: 'Test scope', defaultValue: 'all' },
      { name: 'filter', type: 'string', required: false, description: 'Test filter' },
    ],
    handler: 'handleRunTests',
  },
  {
    intent: 'run_specific_test',
    category: 'testing',
    patterns: [
      'run\\s+(?:the\\s+)?test\\s+(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)',
      'execute\\s+(?:the\\s+)?test\\s+(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)',
      'test\\s+(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)',
    ],
    examples: [
      'Run the test called validateEmail',
      'Execute the User tests',
      'Test the login function',
    ],
    parameters: [
      { name: 'testName', type: 'string', required: true, description: 'Name of test to run' },
    ],
    handler: 'handleRunSpecificTest',
  },
  {
    intent: 'debug_test',
    category: 'testing',
    patterns: [
      'debug\\s+(?:the\\s+)?test\\s+(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?',
      'fix\\s+(?:the\\s+)?failing\\s+test',
      'why\\s+is\\s+(?:the\\s+)?test\\s+(?:called\\s+)?([A-Za-z_][A-Za-z0-9_]*)?\\s+failing',
    ],
    examples: [
      'Debug the failing test',
      'Fix the User tests',
      'Why is the validateEmail test failing',
    ],
    parameters: [
      { name: 'testName', type: 'string', required: false, description: 'Name of test to debug' },
    ],
    handler: 'handleDebugTest',
  },

  // Navigation Commands
  {
    intent: 'open_file',
    category: 'navigation',
    patterns: [
      'open\\s+(?:the\\s+)?file\\s+([A-Za-z0-9_./-]+)',
      'show\\s+(?:me\\s+)?(?:the\\s+)?file\\s+([A-Za-z0-9_./-]+)',
      'go\\s+to\\s+file\\s+([A-Za-z0-9_./-]+)',
    ],
    examples: [
      'Open file User.ts',
      'Show me the file index.html',
      'Go to file package.json',
    ],
    parameters: [
      { name: 'fileName', type: 'string', required: true, description: 'File to open' },
    ],
    handler: 'handleOpenFile',
  },
  {
    intent: 'save_file',
    category: 'navigation',
    patterns: [
      'save\\s+(?:the\\s+)?file',
      'save\\s+(?:the\\s+)?current\\s+file',
    ],
    examples: [
      'Save the file',
      'Save current file',
    ],
    parameters: [],
    handler: 'handleSaveFile',
  },
  {
    intent: 'search_code',
    category: 'navigation',
    patterns: [
      'search\\s+(?:for\\s+)?(.+)',
      'find\\s+(.+)\\s+in\\s+the\\s+code',
      'look\\s+for\\s+(.+)',
    ],
    examples: [
      'Search for User class',
      'Find all references to apiUrl',
      'Look for TODO comments',
    ],
    parameters: [
      { name: 'query', type: 'string', required: true, description: 'Search query' },
    ],
    handler: 'handleSearchCode',
  },
  {
    intent: 'find_references',
    category: 'navigation',
    patterns: [
      'find\\s+(?:all\\s+)?references?\\s+(?:to\\s+)?([A-Za-z_][A-Za-z0-9_]*)',
      'where\\s+is\\s+([A-Za-z_][A-Za-z0-9_]*)\\s+used',
      'show\\s+usages?\\s+of\\s+([A-Za-z_][A-Za-z0-9_]*)',
    ],
    examples: [
      'Find references to User',
      'Where is apiUrl used',
      'Show usages of calculateTotal',
    ],
    parameters: [
      { name: 'target', type: 'string', required: true, description: 'Target to find references for' },
    ],
    handler: 'handleFindReferences',
  },
  {
    intent: 'go_to_definition',
    category: 'navigation',
    patterns: [
      'go\\s+to\\s+definition\\s+of\\s+([A-Za-z_][A-Za-z0-9_]*)',
      'show\\s+definition\\s+of\\s+([A-Za-z_][A-Za-z0-9_]*)',
      'where\\s+is\\s+([A-Za-z_][A-Za-z0-9_]*)\\s+defined',
    ],
    examples: [
      'Go to definition of User',
      'Show definition of apiUrl',
      'Where is calculateTotal defined',
    ],
    parameters: [
      { name: 'target', type: 'string', required: true, description: 'Target to find definition for' },
    ],
    handler: 'handleGoToDefinition',
  },

  // Analytics Commands
  {
    intent: 'show_cost_analytics',
    category: 'analytics',
    patterns: [
      'show\\s+(?:me\\s+)?(?:the\\s+)?cost\\s+analytics',
      'open\\s+(?:the\\s+)?cost\\s+analytics',
      'display\\s+(?:the\\s+)?cost\\s+dashboard',
      'view\\s+cost\\s+analytics',
    ],
    examples: [
      'Show cost analytics',
      'Open the cost analytics',
      'View cost dashboard',
    ],
    parameters: [],
    handler: 'handleShowCostAnalytics',
  },
  {
    intent: 'show_outcome_tracker',
    category: 'analytics',
    patterns: [
      'show\\s+(?:me\\s+)?(?:the\\s+)?outcome\\s+tracker',
      'open\\s+(?:the\\s+)?outcome\\s+tracker',
      'display\\s+(?:the\\s+)?progress\\s+tracker',
    ],
    examples: [
      'Show outcome tracker',
      'Open progress tracker',
    ],
    parameters: [],
    handler: 'handleShowOutcomeTracker',
  },
  {
    intent: 'show_agent_director',
    category: 'analytics',
    patterns: [
      'show\\s+(?:me\\s+)?(?:the\\s+)?agent\\s+director',
      'open\\s+(?:the\\s+)?agent\\s+director',
      'display\\s+(?:the\\s+)?agent\\s+dashboard',
    ],
    examples: [
      'Show agent director',
      'Open agent dashboard',
    ],
    parameters: [],
    handler: 'handleShowAgentDirector',
  },

  // Marketplace Commands
  {
    intent: 'open_bazaar',
    category: 'marketplace',
    patterns: [
      'open\\s+(?:the\\s+)?bazaar',
      'show\\s+(?:me\\s+)?(?:the\\s+)?bazaar',
      'go\\s+to\\s+(?:the\\s+)?bazaar',
    ],
    examples: [
      'Open bazaar',
      'Show the bazaar',
    ],
    parameters: [],
    handler: 'handleOpenBazaar',
  },
  {
    intent: 'search_bazaar',
    category: 'marketplace',
    patterns: [
      'search\\s+(?:the\\s+)?bazaar\\s+for\\s+(.+)',
      'find\\s+(.+)\\s+in\\s+(?:the\\s+)?bazaar',
      'look\\s+for\\s+(.+)\\s+in\\s+bazaar',
    ],
    examples: [
      'Search bazaar for Godot scenes',
      'Find shaders in the bazaar',
    ],
    parameters: [
      { name: 'query', type: 'string', required: true, description: 'Search query' },
    ],
    handler: 'handleSearchBazaar',
  },
  {
    intent: 'publish_to_bazaar',
    category: 'marketplace',
    patterns: [
      'publish\\s+(?:this\\s+)?(?:file|project|asset)\\s+to\\s+(?:the\\s+)?bazaar',
      'upload\\s+(?:this\\s+)?(?:file|project|asset)\\s+to\\s+(?:the\\s+)?bazaar',
      'share\\s+(?:this\\s+)?(?:file|project|asset)\\s+on\\s+(?:the\\s+)?bazaar',
    ],
    examples: [
      'Publish this to bazaar',
      'Upload to bazaar',
    ],
    parameters: [],
    handler: 'handlePublishToBazaar',
  },

  // General Commands
  {
    intent: 'ask_question',
    category: 'general',
    patterns: [
      '.+\\?',
      'tell\\s+me\\s+.+',
      'what\\s+(?:is|are)\\s+.+',
      'how\\s+(?:do|does|to)\\s+.+',
      'why\\s+.+',
      'when\\s+.+',
      'where\\s+.+',
    ],
    examples: [
      'What is the best practice for X',
      'How do I implement Y',
      'Tell me about Z',
    ],
    parameters: [
      { name: 'question', type: 'string', required: true, description: 'The question' },
    ],
    handler: 'handleAskQuestion',
  },
  {
    intent: 'get_help',
    category: 'general',
    patterns: [
      '(?:show\\s+)?help',
      'what\\s+can\\s+(?:you|I)\\s+do',
      'what\\s+commands?\\s+(?:are\\s+)?available',
      'list\\s+commands?',
    ],
    examples: [
      'Help',
      'What can you do',
      'List commands',
    ],
    parameters: [],
    handler: 'handleGetHelp',
  },
  {
    intent: 'repeat_command',
    category: 'general',
    patterns: [
      'repeat',
      'again',
      'do\\s+it\\s+again',
    ],
    examples: [
      'Repeat',
      'Again',
    ],
    parameters: [],
    handler: 'handleRepeatCommand',
  },
  {
    intent: 'cancel',
    category: 'general',
    patterns: [
      'cancel',
      'stop',
      'never\\s+mind',
      'forget\\s+it',
    ],
    examples: [
      'Cancel',
      'Stop',
      'Never mind',
    ],
    parameters: [],
    handler: 'handleCancel',
  },
];

// ============================================================================
// Command Parser Class
// ============================================================================

export class CommandParser {
  private patterns: CommandPattern[] = COMMAND_PATTERNS;
  private language = 'en';
  private confidenceThreshold = 0.6;

  constructor(customPatterns?: CommandPattern[]) {
    if (customPatterns) {
      this.patterns = [...this.patterns, ...customPatterns];
    }
  }

  // ========================================================================
  // Main Parse Method
  // ========================================================================

  parse(transcript: string): ParsedCommand {
    const normalizedTranscript = this.normalize(transcript);
    const results: Array<{ intent: VoiceIntent; confidence: number; parameters: Record<string, unknown>; matchedPattern: string }> = [];

    // Try each pattern
    for (const pattern of this.patterns) {
      for (const patternStr of pattern.patterns) {
        const result = this.matchPattern(patternStr, normalizedTranscript, pattern);
        if (result) {
          results.push({
            intent: pattern.intent,
            confidence: result.confidence,
            parameters: result.parameters,
            matchedPattern: patternStr,
          });
        }
      }
    }

    // Sort by confidence and return best match
    if (results.length > 0) {
      results.sort((a, b) => b.confidence - a.confidence);
      const best = results[0];

      if (best.confidence >= this.confidenceThreshold) {
        return {
          intent: best.intent,
          confidence: best.confidence,
          parameters: best.parameters,
          matchedPattern: best.matchedPattern,
          originalTranscript: transcript,
        };
      }
    }

    // No match found, return unknown intent
    return {
      intent: 'unknown',
      confidence: 0,
      parameters: { query: transcript },
      matchedPattern: '',
      originalTranscript: transcript,
    };
  }

  // ========================================================================
  // Pattern Matching
  // ========================================================================

  private matchPattern(
    patternStr: string,
    transcript: string,
    pattern: CommandPattern
  ): { confidence: number; parameters: Record<string, unknown> } | null {
    try {
      const regex = new RegExp(patternStr, 'i');
      const match = transcript.match(regex);

      if (!match) {
        return null;
      }

      // Calculate confidence based on match quality
      const confidence = this.calculateConfidence(match, transcript, patternStr);

      // Extract parameters
      const parameters = this.extractParameters(match, pattern);

      return { confidence, parameters };
    } catch (error) {
      console.warn('Invalid regex pattern:', patternStr, error);
      return null;
    }
  }

  private calculateConfidence(match: RegExpMatchArray, transcript: string, pattern: string): number {
    // Base confidence from full match
    let confidence = 0.7;

    // Increase confidence if the match covers most of the transcript
    const matchLength = match[0].length;
    const transcriptLength = transcript.length;
    const coverageRatio = matchLength / transcriptLength;

    confidence += Math.min(coverageRatio * 0.2, 0.2);

    // Increase confidence for exact word matches
    const words = transcript.split(/\s+/);
    const matchedWords = match[0].split(/\s+/);
    const wordMatchRatio = matchedWords.length / words.length;
    confidence += Math.min(wordMatchRatio * 0.1, 0.1);

    return Math.min(confidence, 1.0);
  }

  private extractParameters(match: RegExpMatchArray, pattern: CommandPattern): Record<string, unknown> {
    const parameters: Record<string, unknown> = {};

    // Extract named groups from regex match
    for (let i = 1; i < match.length; i++) {
      if (match[i] !== undefined) {
        const paramDef = pattern.parameters[i - 1];
        if (paramDef) {
          parameters[paramDef.name] = this.coerceType(match[i], paramDef.type);
        }
      }
    }

    // Add default values for missing required parameters
    for (const param of pattern.parameters) {
      if (!(param.name in parameters) && param.defaultValue !== undefined) {
        parameters[param.name] = param.defaultValue;
      }
    }

    return parameters;
  }

  private coerceType(value: string, type: CommandParameter['type']): unknown {
    switch (type) {
      case 'number':
        const num = parseFloat(value);
        return isNaN(num) ? value : num;
      case 'boolean':
        return value.toLowerCase() === 'true' || value === '1';
      case 'array':
        return value.split(',').map((s) => s.trim());
      case 'object':
        try {
          return JSON.parse(value);
        } catch {
          return { value };
        }
      default:
        return value;
    }
  }

  // ========================================================================
  // Text Normalization
  // ========================================================================

  private normalize(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s]/g, ' '); // Replace punctuation with spaces
  }

  // ========================================================================
  // Fuzzy Matching
  // ========================================================================

  fuzzyMatch(input: string, targets: string[]): FuzzyMatch {
    const normalizedInput = this.normalize(input);
    let bestMatch: string | null = null;
    let bestScore = 0;
    const suggestions: string[] = [];

    for (const target of targets) {
      const normalizedTarget = this.normalize(target);
      const score = this.calculateSimilarity(normalizedInput, normalizedTarget);

      if (score > bestScore) {
        bestScore = score;
        bestMatch = target;
      }

      if (score > 0.5) {
        suggestions.push(target);
      }
    }

    suggestions.sort((a, b) => {
      const scoreA = this.calculateSimilarity(normalizedInput, this.normalize(a));
      const scoreB = this.calculateSimilarity(normalizedInput, this.normalize(b));
      return scoreB - scoreA;
    });

    return {
      matched: bestScore >= this.confidenceThreshold,
      score: bestScore,
      correctedText: bestMatch || undefined,
      suggestions: suggestions.slice(0, 5),
    };
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Levenshtein distance-based similarity
    const distance = this.levenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : 1 - distance / maxLength;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  // ========================================================================
  // Entity Extraction
  // ========================================================================

  extractEntities(transcript: string): Entity[] {
    const entities: Entity[] = [];
    const lowerTranscript = transcript.toLowerCase();

    // Common programming keywords
    const keywords = ['function', 'class', 'component', 'interface', 'type', 'const', 'let', 'var'];
    for (const keyword of keywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      let match;
      while ((match = regex.exec(transcript)) !== null) {
        entities.push({
          text: match[0],
          type: 'keyword',
          start: match.index,
          end: match.index + match[0].length,
          confidence: 0.9,
        });
      }
    }

    // Programming languages
    const languages = ['javascript', 'typescript', 'python', 'java', 'csharp', 'go', 'rust', 'gdscript', 'c\\+\\+'];
    for (const lang of languages) {
      const regex = new RegExp(`\\b${lang}\\b`, 'gi');
      let match;
      while ((match = regex.exec(transcript)) !== null) {
        entities.push({
          text: match[0],
          type: 'language',
          start: match.index,
          end: match.index + match[0].length,
          confidence: 0.85,
        });
      }
    }

    // File extensions
    const fileRegex = /\b\w+\.(ts|tsx|js|jsx|py|java|go|rs|gd|cs|cpp|c|h|html|css|json|md)\b/gi;
    let fileMatch;
    while ((fileMatch = fileRegex.exec(transcript)) !== null) {
      entities.push({
        text: fileMatch[0],
        type: 'file',
        start: fileMatch.index,
        end: fileMatch.index + fileMatch[0].length,
        confidence: 0.95,
      });
    }

    return entities;
  }

  // ========================================================================
  // Getters and Setters
  // ========================================================================

  getPatterns(): CommandPattern[] {
    return [...this.patterns];
  }

  addPattern(pattern: CommandPattern): void {
    this.patterns.push(pattern);
  }

  removePattern(intent: VoiceIntent): void {
    this.patterns = this.patterns.filter((p) => p.intent !== intent);
  }

  getPatternsByCategory(category: CommandCategory): CommandPattern[] {
    return this.patterns.filter((p) => p.category === category);
  }

  getIntentExamples(intent: VoiceIntent): string[] {
    const pattern = this.patterns.find((p) => p.intent === intent);
    return pattern?.examples || [];
  }

  setConfidenceThreshold(threshold: number): void {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
  }

  getConfidenceThreshold(): number {
    return this.confidenceThreshold;
  }

  // ========================================================================
  // Advanced Parse with Alternatives
  // ========================================================================

  parseWithAlternatives(transcript: string): ParseResult {
    const normalizedTranscript = this.normalize(transcript);
    const results: Array<{
      intent: VoiceIntent;
      confidence: number;
      parameters: Record<string, unknown>;
      matchedPattern: string;
    }> = [];

    for (const pattern of this.patterns) {
      for (const patternStr of pattern.patterns) {
        const result = this.matchPattern(patternStr, normalizedTranscript, pattern);
        if (result) {
          results.push({
            intent: pattern.intent,
            confidence: result.confidence,
            parameters: result.parameters,
            matchedPattern: patternStr,
          });
        }
      }
    }

    results.sort((a, b) => b.confidence - a.confidence);

    const entities = this.extractEntities(transcript);

    if (results.length > 0 && results[0].confidence >= this.confidenceThreshold) {
      const best = results[0];
      return {
        intent: best.intent,
        confidence: best.confidence,
        parameters: best.parameters,
        entities,
        alternatives: results.slice(1, 5).map((r) => ({
          intent: r.intent,
          confidence: r.confidence,
          parameters: r.parameters,
          entities,
        })),
      };
    }

    return {
      intent: 'unknown',
      confidence: 0,
      parameters: { query: transcript },
      entities,
      alternatives: results.slice(0, 3).map((r) => ({
        intent: r.intent,
        confidence: r.confidence,
        parameters: r.parameters,
        entities,
      })),
    };
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createCommandParser(customPatterns?: CommandPattern[]): CommandParser {
  return new CommandParser(customPatterns);
}

// ============================================================================
// Exports
// ============================================================================

export { COMMAND_PATTERNS };
export type { CommandPattern, CommandParameter };
