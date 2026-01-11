/**
 * StudyLoG.AI - G-Assist Voice Command Handlers
 *
 * Implementation of command handlers for all supported voice intents.
 * Each handler processes the parsed command and returns an appropriate result.
 */

import {
  VoiceIntent,
  ParsedCommand,
  CommandResult,
  CommandCategory,
  VoiceCommand,
} from '../common';

// ============================================================================
// Context Interface
// ============================================================================

export interface CommandHandlerContext {
  // IDE Operations
  openFile(fileName: string): Promise<void>;
  saveFile(): Promise<void>;
  searchCode(query: string): Promise<unknown>;
  findReferences(target: string): Promise<unknown>;
  go_to_definition(target: string): Promise<void>;
  insertCode(code: string, position?: 'cursor' | 'end'): Promise<void>;
  getSelectedCode(): Promise<string>;
  getCurrentFile(): Promise<string | null>;

  // AI Operations
  generateCode(prompt: string, language?: string): Promise<string>;
  explainCode(code: string, detail?: string): Promise<string>;
  refactorCode(code: string, improvement?: string): Promise<string>;
  optimizeCode(code: string, metric?: string): Promise<string>;
  askQuestion(question: string): Promise<string>;

  // Godot Operations
  createGodotScene(sceneType: string, name?: string): Promise<string>;
  createGodotScript(scriptType: string, extendsClass?: string): Promise<string>;
  addGodotNode(nodeType: string, parent?: string): Promise<void>;
  createShader(shaderType: string): Promise<string>;

  // Testing Operations
  runTests(scope?: string, filter?: string): Promise<void>;
  runSpecificTest(testName: string): Promise<void>;
  debugTest(testName?: string): Promise<string>;

  // Extension Operations
  openView(viewId: string): Promise<void>;
  searchBazaar(query: string): Promise<void>;
  publishToBazaar(): Promise<void>;

  // Notification
  showMessage(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;
}

// ============================================================================
// Command Result Helpers
// ============================================================================

function successResult(data: unknown, message?: string): CommandResult {
  return {
    success: true,
    data,
    message,
    executionTime: Date.now(),
  };
}

function errorResult(message: string): CommandResult {
  return {
    success: false,
    message,
    executionTime: Date.now(),
  };
}

// ============================================================================
// Main Command Handler Class
// ============================================================================

export class VoiceCommandHandlers {
  private context: CommandHandlerContext;

  constructor(context: CommandHandlerContext) {
    this.context = context;
  }

  // ========================================================================
  // Command Router
  // ========================================================================

  async execute(parsedCommand: ParsedCommand): Promise<CommandResult> {
    const startTime = Date.now();

    try {
      const handler = this.getHandler(parsedCommand.intent);
      if (handler) {
        const result = await handler(parsedCommand);
        result.executionTime = Date.now() - startTime;
        return result;
      }

      return errorResult(`No handler found for intent: ${parsedCommand.intent}`);
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  private getHandler(intent: VoiceIntent): ((command: ParsedCommand) => Promise<CommandResult>) | null {
    const handlers: Record<VoiceIntent, (command: ParsedCommand) => Promise<CommandResult>> = {
      generate_function: this.handleGenerateFunction.bind(this),
      generate_class: this.handleGenerateClass.bind(this),
      generate_component: this.handleGenerateComponent.bind(this),
      generate_test: this.handleGenerateTest.bind(this),
      refactor_code: this.handleRefactorCode.bind(this),
      optimize_code: this.handleOptimizeCode.bind(this),
      explain_code: this.handleExplainCode.bind(this),
      explain_concept: this.handleExplainConcept.bind(this),
      explain_transformers: this.handleExplainTransformers.bind(this),
      explain_attention: this.handleExplainAttention.bind(this),
      create_godot_scene: this.handleCreateGodotScene.bind(this),
      create_godot_script: this.handleCreateGodotScript.bind(this),
      add_godot_node: this.handleAddGodotNode.bind(this),
      create_shader: this.handleCreateShader.bind(this),
      run_tests: this.handleRunTests.bind(this),
      run_specific_test: this.handleRunSpecificTest.bind(this),
      debug_test: this.handleDebugTest.bind(this),
      open_file: this.handleOpenFile.bind(this),
      save_file: this.handleSaveFile.bind(this),
      search_code: this.handleSearchCode.bind(this),
      find_references: this.handleFindReferences.bind(this),
      go_to_definition: this.handleGoToDefinition.bind(this),
      show_cost_analytics: this.handleShowCostAnalytics.bind(this),
      show_outcome_tracker: this.handleShowOutcomeTracker.bind(this),
      show_agent_director: this.handleShowAgentDirector.bind(this),
      open_bazaar: this.handleOpenBazaar.bind(this),
      search_bazaar: this.handleSearchBazaar.bind(this),
      publish_to_bazaar: this.handlePublishToBazaar.bind(this),
      ask_question: this.handleAskQuestion.bind(this),
      get_help: this.handleGetHelp.bind(this),
      repeat_command: this.handleRepeatCommand.bind(this),
      cancel: this.handleCancel.bind(this),
      unknown: this.handleUnknown.bind(this),
    };

    return handlers[intent] || null;
  }

  // ========================================================================
  // Code Generation Handlers
  // ========================================================================

  private async handleGenerateFunction(command: ParsedCommand): Promise<CommandResult> {
    const { functionName, description, language = 'typescript' } = command.parameters as {
      functionName?: string;
      description?: string;
      language?: string;
    };

    const prompt = this.buildFunctionPrompt(functionName, description);
    const code = await this.context.generateCode(prompt, language);

    await this.context.insertCode(code);

    return successResult(
      { code, functionName, language },
      `Generated ${language} function${functionName ? ` '${functionName}'` : ''}`
    );
  }

  private buildFunctionPrompt(functionName?: string, description?: string): string {
    let prompt = 'Generate a ';
    if (functionName) {
      prompt += `function called '${functionName}'`;
    } else {
      prompt += 'function';
    }
    if (description) {
      prompt += ` that ${description}`;
    } else {
      prompt += ' with proper TypeScript typing and documentation';
    }
    return prompt;
  }

  private async handleGenerateClass(command: ParsedCommand): Promise<CommandResult> {
    const { className, description, language = 'typescript' } = command.parameters as {
      className?: string;
      description?: string;
      language?: string;
    };

    const prompt = this.buildClassPrompt(className, description);
    const code = await this.context.generateCode(prompt, language);

    await this.context.insertCode(code);

    return successResult(
      { code, className, language },
      `Generated ${language} class${className ? ` '${className}'` : ''}`
    );
  }

  private buildClassPrompt(className?: string, description?: string): string {
    let prompt = 'Generate a ';
    if (className) {
      prompt += `class called '${className}'`;
    } else {
      prompt += 'class';
    }
    if (description) {
      prompt += ` that ${description}`;
    } else {
      prompt += ' with proper TypeScript typing, constructor, and methods';
    }
    return prompt;
  }

  private async handleGenerateComponent(command: ParsedCommand): Promise<CommandResult> {
    const { componentName, props, framework = 'react' } = command.parameters as {
      componentName?: string;
      props?: string[];
      framework?: string;
    };

    let prompt = `Generate a ${framework} component`;
    if (componentName) {
      prompt += ` called '${componentName}'`;
    }
    if (props && props.length > 0) {
      prompt += ` with props: ${props.join(', ')}`;
    }

    const code = await this.context.generateCode(prompt, 'typescript');
    await this.context.insertCode(code);

    return successResult(
      { code, componentName, framework },
      `Generated ${framework} component${componentName ? ` '${componentName}'` : ''}`
    );
  }

  private async handleGenerateTest(command: ParsedCommand): Promise<CommandResult> {
    const { target, testType = 'unit' } = command.parameters as {
      target?: string;
      testType?: string;
    };

    if (!target) {
      const selectedCode = await this.context.getSelectedCode();
      if (!selectedCode) {
        return errorResult('Please select code to generate tests for, or specify a target');
      }
    }

    const prompt = `Generate ${testType} tests for ${target || 'the selected code'}`;
    const code = await this.context.generateCode(prompt, 'typescript');

    await this.context.insertCode(code);

    return successResult(
      { code, testType },
      `Generated ${testType} tests${target ? ` for '${target}'` : ''}`
    );
  }

  // ========================================================================
  // Refactoring Handlers
  // ========================================================================

  private async handleRefactorCode(command: ParsedCommand): Promise<CommandResult> {
    const { target, improvement } = command.parameters as {
      target?: string;
      improvement?: string;
    };

    const code = target || await this.context.getSelectedCode();
    if (!code) {
      return errorResult('Please select code to refactor');
    }

    const prompt = improvement
      ? `Refactor this code to improve ${improvement}: ${code}`
      : `Refactor this code for better readability and maintainability: ${code}`;

    const refactoredCode = await this.context.refactorCode(code, improvement);

    // TODO: Implement code replacement in editor
    return successResult(
      { original: code, refactored: refactoredCode },
      'Code refactored successfully'
    );
  }

  private async handleOptimizeCode(command: ParsedCommand): Promise<CommandResult> {
    const { target, metric = 'speed' } = command.parameters as {
      target?: string;
      metric?: string;
    };

    const code = target || await this.context.getSelectedCode();
    if (!code) {
      return errorResult('Please select code to optimize');
    }

    const optimizedCode = await this.context.optimizeCode(code, metric);

    return successResult(
      { original: code, optimized: optimizedCode, metric },
      `Code optimized for ${metric}`
    );
  }

  // ========================================================================
  // Explanation Handlers
  // ========================================================================

  private async handleExplainCode(command: ParsedCommand): Promise<CommandResult> {
    const { target, detail = 'medium' } = command.parameters as {
      target?: string;
      detail?: string;
    };

    const code = target || await this.context.getSelectedCode();
    if (!code) {
      return errorResult('Please select code to explain');
    }

    const explanation = await this.context.explainCode(code, detail);

    return successResult(
      { code, explanation, detail },
      explanation
    );
  }

  private async handleExplainConcept(command: ParsedCommand): Promise<CommandResult> {
    const { concept } = command.parameters as {
      concept?: string;
    };

    if (!concept) {
      return errorResult('Please specify a concept to explain');
    }

    const question = `Explain the programming concept: ${concept}`;
    const explanation = await this.context.askQuestion(question);

    return successResult(
      { concept, explanation },
      explanation
    );
  }

  private async handleExplainTransformers(_command: ParsedCommand): Promise<CommandResult> {
    const explanation = await this.context.askQuestion(
      'Explain the transformer architecture used in modern AI models'
    );

    return successResult(
      { topic: 'transformers', explanation },
      explanation
    );
  }

  private async handleExplainAttention(_command: ParsedCommand): Promise<CommandResult> {
    const explanation = await this.context.askQuestion(
      'Explain the attention mechanism in transformer models'
    );

    return successResult(
      { topic: 'attention', explanation },
      explanation
    );
  }

  // ========================================================================
  // Godot Handlers
  // ========================================================================

  private async handleCreateGodotScene(command: ParsedCommand): Promise<CommandResult> {
    const { sceneType = 'Node2D', name } = command.parameters as {
      sceneType?: string;
      name?: string;
    };

    const sceneCode = await this.context.createGodotScene(sceneType, name);

    return successResult(
      { sceneType, name, sceneCode },
      `Created ${sceneType} scene${name ? ` '${name}'` : ''}`
    );
  }

  private async handleCreateGodotScript(command: ParsedCommand): Promise<CommandResult> {
    const { scriptType = 'gdscript', extends: extendsClass = 'Node' } = command.parameters as {
      scriptType?: string;
      extends?: string;
    };

    const scriptCode = await this.context.createGodotScript(scriptType, extendsClass);

    return successResult(
      { scriptType, extendsClass, scriptCode },
      `Created ${scriptType} script extending ${extendsClass}`
    );
  }

  private async handleAddGodotNode(command: ParsedCommand): Promise<CommandResult> {
    const { nodeType, parent } = command.parameters as {
      nodeType?: string;
      parent?: string;
    };

    if (!nodeType) {
      return errorResult('Please specify the type of node to add');
    }

    await this.context.addGodotNode(nodeType, parent);

    return successResult(
      { nodeType, parent },
      `Added ${nodeType} node${parent ? ` to ${parent}` : ''}`
    );
  }

  private async handleCreateShader(command: ParsedCommand): Promise<CommandResult> {
    const { shaderType = 'spatial' } = command.parameters as {
      shaderType?: string;
    };

    const shaderCode = await this.context.createShader(shaderType);

    return successResult(
      { shaderType, shaderCode },
      `Created ${shaderType} shader`
    );
  }

  // ========================================================================
  // Testing Handlers
  // ========================================================================

  private async handleRunTests(command: ParsedCommand): Promise<CommandResult> {
    const { scope = 'all', filter } = command.parameters as {
      scope?: string;
      filter?: string;
    };

    await this.context.runTests(scope, filter);

    return successResult(
      { scope, filter },
      `Running ${scope} tests${filter ? ` matching '${filter}'` : ''}`
    );
  }

  private async handleRunSpecificTest(command: ParsedCommand): Promise<CommandResult> {
    const { testName } = command.parameters as {
      testName?: string;
    };

    if (!testName) {
      return errorResult('Please specify the test name');
    }

    await this.context.runSpecificTest(testName);

    return successResult(
      { testName },
      `Running test: ${testName}`
    );
  }

  private async handleDebugTest(command: ParsedCommand): Promise<CommandResult> {
    const { testName } = command.parameters as {
      testName?: string;
    };

    const debugInfo = await this.context.debugTest(testName);

    return successResult(
      { testName, debugInfo },
      debugInfo
    );
  }

  // ========================================================================
  // Navigation Handlers
  // ========================================================================

  private async handleOpenFile(command: ParsedCommand): Promise<CommandResult> {
    const { fileName } = command.parameters as {
      fileName?: string;
    };

    if (!fileName) {
      return errorResult('Please specify a file name');
    }

    await this.context.openFile(fileName);

    return successResult(
      { fileName },
      `Opened file: ${fileName}`
    );
  }

  private async handleSaveFile(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.saveFile();

    return successResult(
      {},
      'File saved'
    );
  }

  private async handleSearchCode(command: ParsedCommand): Promise<CommandResult> {
    const { query } = command.parameters as {
      query?: string;
    };

    if (!query) {
      return errorResult('Please specify a search query');
    }

    const results = await this.context.searchCode(query);

    return successResult(
      { query, results },
      `Searching for: ${query}`
    );
  }

  private async handleFindReferences(command: ParsedCommand): Promise<CommandResult> {
    const { target } = command.parameters as {
      target?: string;
    };

    if (!target) {
      return errorResult('Please specify a target to find references for');
    }

    const references = await this.context.findReferences(target);

    return successResult(
      { target, references },
      `Found references for: ${target}`
    );
  }

  private async handleGoToDefinition(command: ParsedCommand): Promise<CommandResult> {
    const { target } = command.parameters as {
      target?: string;
    };

    if (!target) {
      return errorResult('Please specify a target to go to definition');
    }

    await this.context.go_to_definition(target);

    return successResult(
      { target },
      `Navigated to definition of: ${target}`
    );
  }

  // ========================================================================
  // Analytics Handlers
  // ========================================================================

  private async handleShowCostAnalytics(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.openView('si-cost-analytics:dashboard');

    return successResult(
      {},
      'Opened Cost Analytics'
    );
  }

  private async handleShowOutcomeTracker(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.openView('si-outcome-tracker:dashboard');

    return successResult(
      {},
      'Opened Outcome Tracker'
    );
  }

  private async handleShowAgentDirector(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.openView('si-agent-director:dashboard');

    return successResult(
      {},
      'Opened Agent Director'
    );
  }

  // ========================================================================
  // Marketplace Handlers
  // ========================================================================

  private async handleOpenBazaar(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.openView('si-bazaar:marketplace');

    return successResult(
      {},
      'Opened Bazaar Marketplace'
    );
  }

  private async handleSearchBazaar(command: ParsedCommand): Promise<CommandResult> {
    const { query } = command.parameters as {
      query?: string;
    };

    if (!query) {
      await this.context.openView('si-bazaar:marketplace');
      return successResult({}, 'Opened Bazaar Marketplace');
    }

    await this.context.searchBazaar(query);

    return successResult(
      { query },
      `Searching Bazaar for: ${query}`
    );
  }

  private async handlePublishToBazaar(_command: ParsedCommand): Promise<CommandResult> {
    await this.context.publishToBazaar();

    return successResult(
      {},
      'Opening Bazaar publish dialog'
    );
  }

  // ========================================================================
  // General Handlers
  // ========================================================================

  private async handleAskQuestion(command: ParsedCommand): Promise<CommandResult> {
    const { question } = command.parameters as {
      question?: string;
    };

    if (!question) {
      return errorResult('Please ask a question');
    }

    const answer = await this.context.askQuestion(question);

    return successResult(
      { question, answer },
      answer
    );
  }

  private async handleGetHelp(_command: ParsedCommand): Promise<CommandResult> {
    const helpText = this.getHelpText();

    return successResult(
      { helpText },
      helpText
    );
  }

  private getHelpText(): string {
    return `G-Assist Voice Assistant Help

Code Generation:
  "Generate a function called [name]" - Create a new function
  "Create a class called [name]" - Create a new class
  "Generate tests for [target]" - Create tests
  "Refactor this code" - Improve code quality

Navigation:
  "Open file [name]" - Open a specific file
  "Search for [query]" - Search codebase
  "Find references to [name]" - Find all references
  "Go to definition of [name]" - Navigate to definition

Analytics:
  "Show cost analytics" - Open cost dashboard
  "Show outcome tracker" - Open progress tracker
  "Show agent director" - Open agent dashboard

Testing:
  "Run tests" - Run all tests
  "Run test called [name]" - Run specific test

General:
  "Explain [concept]" - Get explanation
  "Help" - Show this help message
  "Cancel" - Cancel current operation`;
  }

  private lastCommand: ParsedCommand | null = null;

  private async handleRepeatCommand(_command: ParsedCommand): Promise<CommandResult> {
    if (!this.lastCommand) {
      return errorResult('No previous command to repeat');
    }

    return await this.execute(this.lastCommand);
  }

  setLastCommand(command: ParsedCommand): void {
    this.lastCommand = command;
  }

  private async handleCancel(_command: ParsedCommand): Promise<CommandResult> {
    return successResult(
      {},
      'Operation cancelled'
    );
  }

  private async handleUnknown(command: ParsedCommand): Promise<CommandResult> {
    const { query } = command.parameters as {
      query?: string;
    };

    if (query) {
      // Try to answer as a general question
      const answer = await this.context.askQuestion(query);
      return successResult(
        { query, answer },
        answer
      );
    }

    return errorResult(`I didn't understand that command. Say "Help" for available commands.`);
  }
}

// ============================================================================
// Mock Context for Testing
// ============================================================================

export function createMockContext(): CommandHandlerContext {
  return {
    async openFile(fileName: string): Promise<void> {
      console.log('[Mock] Opening file:', fileName);
    },
    async saveFile(): Promise<void> {
      console.log('[Mock] Saving file');
    },
    async searchCode(query: string): Promise<unknown> {
      console.log('[Mock] Searching for:', query);
      return { results: [] };
    },
    async findReferences(target: string): Promise<unknown> {
      console.log('[Mock] Finding references to:', target);
      return { references: [] };
    },
    async go_to_definition(target: string): Promise<void> {
      console.log('[Mock] Going to definition of:', target);
    },
    async insertCode(code: string): Promise<void> {
      console.log('[Mock] Inserting code:', code);
    },
    async getSelectedCode(): Promise<string> {
      return '// Mock selected code';
    },
    async getCurrentFile(): Promise<string | null> {
      return 'mock-file.ts';
    },
    async generateCode(prompt: string, language?: string): Promise<string> {
      return `// Generated ${language} code for: ${prompt}`;
    },
    async explainCode(code: string): Promise<string> {
      return `// Explanation for: ${code}`;
    },
    async refactorCode(code: string): Promise<string> {
      return `// Refactored: ${code}`;
    },
    async optimizeCode(code: string): Promise<string> {
      return `// Optimized: ${code}`;
    },
    async askQuestion(question: string): Promise<string> {
      return `Answer to: ${question}`;
    },
    async createGodotScene(sceneType: string, name?: string): Promise<string> {
      return `[node]
type = "${sceneType}"
name = "${name || sceneType}"`;
    },
    async createGodotScript(scriptType: string, extendsClass?: string): Promise<string> {
      return `extends ${extendsClass}\n\nfunc _ready():\n\tpass`;
    },
    async addGodotNode(nodeType: string, parent?: string): Promise<void> {
      console.log('[Mock] Adding node:', nodeType, 'to', parent);
    },
    async createShader(shaderType: string): Promise<string> {
      return `shader_type ${shaderType};\n\nvoid fragment() {\n\t// Shader code`;
    },
    async runTests(scope?: string, filter?: string): Promise<void> {
      console.log('[Mock] Running tests:', scope, filter);
    },
    async runSpecificTest(testName: string): Promise<void> {
      console.log('[Mock] Running test:', testName);
    },
    async debugTest(testName?: string): Promise<string> {
      return `Debug info for ${testName || 'tests'}`;
    },
    async openView(viewId: string): Promise<void> {
      console.log('[Mock] Opening view:', viewId);
    },
    async searchBazaar(query: string): Promise<void> {
      console.log('[Mock] Searching bazaar:', query);
    },
    async publishToBazaar(): Promise<void> {
      console.log('[Mock] Opening publish dialog');
    },
    showMessage(message: string, type?: string): void {
      console.log(`[Mock] ${type}:`, message);
    },
  };
}

// ============================================================================
// Exports
// ============================================================================

export { VoiceCommandHandlers };
