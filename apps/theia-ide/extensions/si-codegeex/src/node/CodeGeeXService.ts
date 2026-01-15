/**
 * CodeGeeX Integration for Theia IDE
 *
 * Advanced code generation and automation features for Theia IDE
 * Integrates CodeGeeX for power user workflows and game building
 */

import { injectable, inject } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import * as fs from 'fs/promises';
import * as path from 'path';

import type {
  CodeGeeXConfig,
  CodeGenerationRequest,
  CodeGenerationResponse,
  BatchGenerationRequest,
  GameSystemRequest,
  GameSystemResponse,
  CodeFile,
} from '@superinstance/codegeex-service';

import {
  CodeGeeXModel,
  GenerationMode,
  CodeQuality,
  CodeLanguage,
  GameSystemType,
} from '@superinstance/codegeex-service';

// ============================================================================
// CodeGeeX IDE Service
// ============================================================================

export interface CodeGeeXIDERequest {
  type: 'generate' | 'refactor' | 'analyze' | 'complete' | 'game_system';
  prompt: string;
  language: string;
  file?: {
    path: string;
    content: string;
  };
  selection?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
  options?: any;
}

export interface CodeGeeXIDEResponse {
  success: boolean;
  type: string;
  code?: string;
  suggestions?: string[];
  errors?: string[];
  metadata?: {
    model: string;
    time: number;
    tokens: number;
  };
}

/**
 * CodeGeeX service for Theia IDE
 *
 * Provides IDE-specific features:
 * - Real-time code completion
 * - Inline code generation
 * - Smart refactoring
 * - Code analysis
 * - Game system generation
 */
@injectable()
export class CodeGeeXIDEGService {
  private config: CodeGeeXConfig;
  private eventEmitter: EventEmitter;

  // IDE-specific state
  private activeDocument: string | null = null;
  private documentCache: Map<string, string> = new Map();

  constructor(
    @inject('CodeGeeXConfig') config: CodeGeeXConfig
  ) {
    this.config = config;
    this.eventEmitter = new EventEmitter();
  }

  /**
   * Handle IDE request
   */
  async handleRequest(request: CodeGeeXIDERequest): Promise<CodeGeeXIDEResponse> {
    const startTime = Date.now();

    try {
      switch (request.type) {
        case 'generate':
          return this.handleGenerate(request, startTime);

        case 'refactor':
          return this.handleRefactor(request, startTime);

        case 'analyze':
          return this.handleAnalyze(request, startTime);

        case 'complete':
          return this.handleComplete(request, startTime);

        case 'game_system':
          return this.handleGameSystem(request, startTime);

        default:
          throw new Error(`Unknown request type: ${request.type}`);
      }
    } catch (error) {
      return {
        success: false,
        type: request.type,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      };
    }
  }

  /**
   * Handle code generation request
   */
  private async handleGenerate(
    request: CodeGeeXIDERequest,
    startTime: number
  ): Promise<CodeGeeXIDEResponse> {
    // Build generation request
    const genRequest: CodeGenerationRequest = {
      mode: this.inferMode(request.prompt),
      language: this.parseLanguage(request.language),
      prompt: request.prompt,
      context: request.file?.content,
      files: request.file ? [{
        path: request.file.path,
        content: request.file.content,
        language: this.parseLanguage(request.language),
      }] : [],
      quality: request.options?.quality || CodeQuality.PRODUCTION,
      options: {
        includeComments: request.options?.comments !== false,
        includeTests: request.options?.tests === true,
        includeErrorHandling: request.options?.errors !== false,
        followProjectStyle: request.options?.style === true,
      },
    };

    // Call CodeGeeX service
    const response = await this.callCodeGeeX(genRequest);

    return {
      success: response.success,
      type: 'generate',
      code: response.code,
      suggestions: response.suggestions?.map(s => s.message),
      metadata: {
        model: response.metadata.model,
        time: response.metadata.totalTime,
        tokens: response.metadata.tokensGenerated,
      },
    };
  }

  /**
   * Handle refactoring request
   */
  private async handleRefactor(
    request: CodeGeeXIDERequest,
    startTime: number
  ): Promise<CodeGeeXIDEResponse> {
    if (!request.file) {
      throw new Error('Refactoring requires a file');
    }

    const refactorRequest: CodeGenerationRequest = {
      mode: GenerationMode.REFACTOR,
      language: this.parseLanguage(request.language),
      prompt: request.prompt,
      context: request.file.content,
      options: {
        includeComments: true,
        includeErrorHandling: true,
      },
    };

    const response = await this.callCodeGeeX(refactorRequest);

    return {
      success: response.success,
      type: 'refactor',
      code: response.code,
      metadata: {
        model: response.metadata.model,
        time: response.metadata.totalTime,
        tokens: response.metadata.tokensGenerated,
      },
    };
  }

  /**
   * Handle code analysis request
   */
  private async handleAnalyze(
    request: CodeGeeXIDERequest,
    startTime: number
  ): Promise<CodeGeeXIDEResponse> {
    if (!request.file) {
      throw new Error('Analysis requires a file');
    }

    // Build analysis prompt
    const analysisPrompt = `Analyze the following ${request.language} code for:
- Code quality issues
- Potential bugs
- Security vulnerabilities
- Performance optimizations
- Best practices violations

Code:
\`\`\`${request.language}
${request.file.content}
\`\`\`

Provide detailed analysis with specific line numbers and actionable recommendations.`;

    const analysisRequest: CodeGenerationRequest = {
      mode: GenerationMode.AUTO_COMPLETE,
      language: CodeLanguage.ENGLISH,
      prompt: analysisPrompt,
      context: request.file.content,
    };

    const response = await this.callCodeGeeX(analysisRequest);

    return {
      success: response.success,
      type: 'analyze',
      code: response.code,
      metadata: {
        model: response.metadata.model,
        time: response.metadata.totalTime,
        tokens: response.metadata.tokensGenerated,
      },
    };
  }

  /**
   * Handle code completion request
   */
  private async handleComplete(
    request: CodeGeeXIDERequest,
    startTime: number
  ): Promise<CodeGeeXIDEResponse> {
    if (!request.file) {
      throw new Error('Completion requires a file');
    }

    // Extract context around cursor
    const context = this.extractCompletionContext(request.file.content, request.selection);

    const completionRequest: CodeGenerationRequest = {
      mode: GenerationMode.AUTO_COMPLETE,
      language: this.parseLanguage(request.language),
      prompt: `Complete the code at the cursor position based on context.

Code before cursor:
\`\`\`
${context.before}
\`\`\`

Provide the most likely completion. Be concise and practical.`,
      context: context.before + context.after,
      options: {
        temperature: 0.3, // Lower temperature for more focused completions
        maxTokens: 100,
      },
    };

    const response = await this.callCodeGeeX(completionRequest);

    // Extract just the completion part
    const completion = this.extractCompletion(response.code, context.before);

    return {
      success: response.success,
      type: 'complete',
      code: completion,
      metadata: {
        model: response.metadata.model,
        time: response.metadata.totalTime,
        tokens: response.metadata.tokensGenerated,
      },
    };
  }

  /**
   * Handle game system generation request
   */
  private async handleGameSystem(
    request: CodeGeeXIDERequest,
    startTime: number
  ): Promise<CodeGeeXIDEResponse> {
    const systemType = this.parseGameSystemType(request.prompt);

    const gameRequest: GameSystemRequest = {
      systemType,
      description: request.prompt,
      gameEngine: request.options?.engine || 'godot',
      language: this.parseLanguage(request.language),
      quality: request.options?.quality || CodeQuality.PRODUCTION,
      features: request.options?.features,
      constraints: request.options?.constraints,
    };

    const response = await this.callCodeGeeXForGameSystem(gameRequest);

    return {
      success: response.success,
      type: 'game_system',
      code: response.system.files.map(f => `// ${f.path}\n${f.content}`).join('\n\n'),
      suggestions: response.system.dependencies,
      metadata: {
        model: response.metadata.systemType,
        time: response.metadata.estimatedTime,
        tokens: response.metadata.estimatedLines,
      },
    };
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  private async callCodeGeeX(request: CodeGenerationRequest): Promise<CodeGenerationResponse> {
    // In production, this would call the backend CodeGeeX service
    // For now, we'll call the API directly

    const apiRequest = {
      model: this.config.defaultModel,
      prompt: this.buildPrompt(request),
      max_tokens: request.options?.maxTokens || 2048,
      temperature: request.options?.temperature || 0.7,
      top_p: request.options?.topP || 0.9,
    };

    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(apiRequest),
    });

    if (!response.ok) {
      throw new Error(`CodeGeeX API error: ${response.status}`);
    }

    const data = await response.json();
    const code = this.extractCodeFromAPIResponse(data);

    return {
      success: true,
      code,
      language: request.language,
      metadata: {
        model: this.config.defaultModel,
        mode: request.mode,
        tokensGenerated: Math.ceil(code.length / 4),
        timeToFirstToken: 0,
        totalTime: 0,
        confidence: 0.9,
        quality: request.quality || CodeQuality.PRODUCTION,
      },
      suggestions: [],
    };
  }

  private async callCodeGeeXForGameSystem(request: GameSystemRequest): Promise<GameSystemResponse> {
    const prompt = this.buildGameSystemPrompt(request);

    const apiRequest = {
      model: this.config.defaultModel,
      prompt,
      max_tokens: 4096,
      temperature: 0.7,
      top_p: 0.9,
    };

    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(apiRequest),
    });

    if (!response.ok) {
      throw new Error(`CodeGeeX API error: ${response.status}`);
    }

    const data = await response.json();
    const code = this.extractCodeFromAPIResponse(data);

    return {
      success: true,
      system: {
        files: [{
          path: this.getMainFileName(request.systemType, request.language),
          content: code,
          language: request.language,
        }],
        mainFile: this.getMainFileName(request.systemType, request.language),
        dependencies: [],
        integrationInstructions: '',
      },
      metadata: {
        systemType: request.systemType,
        complexity: 'moderate',
        estimatedLines: code.split('\n').length,
        estimatedTime: 0,
        requiredFeatures: request.features || [],
        optionalFeatures: [],
      },
    };
  }

  private buildPrompt(request: CodeGenerationRequest): string {
    let prompt = `Generate ${request.language} code for: ${request.prompt}\n\n`;

    if (request.context) {
      prompt += `Context:\n${request.context}\n\n`;
    }

    if (request.files && request.files.length > 0) {
      prompt += `Related files:\n`;
      for (const file of request.files) {
        prompt += `\n// ${file.path}\n${file.content}\n`;
      }
    }

    if (request.options?.includeComments) {
      prompt += '\nInclude comprehensive comments.';
    }

    if (request.options?.includeTests) {
      prompt += '\nInclude unit tests.';
    }

    if (request.options?.includeErrorHandling) {
      prompt += '\nInclude proper error handling.';
    }

    return prompt;
  }

  private buildGameSystemPrompt(request: GameSystemRequest): string {
    let prompt = `Generate a complete ${request.systemType} system for ${request.gameEngine} in ${request.language}.\n\n`;
    prompt += `Description: ${request.description}\n\n`;

    if (request.features && request.features.length > 0) {
      prompt += `Features:\n${request.features.map(f => `- ${f}`).join('\n')}\n\n`;
    }

    prompt += `Provide complete, production-ready code with comprehensive comments and error handling.`;

    return prompt;
  }

  private extractCodeFromAPIResponse(response: any): string {
    if (response.choices && response.choices[0]) {
      return response.choices[0].text || response.choices[0].message?.content || '';
    }
    if (response.text) {
      return response.text;
    }
    if (response.content) {
      return response.content;
    }
    return '';
  }

  private extractCompletion(generated: string, context: string): string {
    // Extract the actual completion (text after context)
    if (generated.startsWith(context)) {
      return generated.slice(context.length).trim();
    }
    return generated.trim();
  }

  private extractCompletionContext(
    content: string,
    selection?: { start: { line: number; column: number }; end: { line: number; column: number } }
  ): { before: string; after: string; current: string } {
    const lines = content.split('\n');

    if (!selection) {
      return {
        before: content,
        after: '',
        current: lines[lines.length - 1] || '',
      };
    }

    const beforeLines = lines.slice(0, selection.start.line);
    const afterLines = lines.slice(selection.end.line + 1);
    const currentLine = lines[selection.start.line] || '';

    return {
      before: beforeLines.join('\n') + '\n' + currentLine.slice(0, selection.start.column),
      after: currentLine.slice(selection.end.column) + '\n' + afterLines.join('\n'),
      current: currentLine.slice(selection.start.column, selection.end.column),
    };
  }

  private parseLanguage(lang: string): CodeLanguage {
    const languageMap: Record<string, CodeLanguage> = {
      'typescript': CodeLanguage.TYPESCRIPT,
      'javascript': CodeLanguage.JAVASCRIPT,
      'python': CodeLanguage.PYTHON,
      'gdscript': CodeLanguage.GDSCRIPT,
      'csharp': CodeLanguage.CSHARP,
      'cpp': CodeLanguage.CPP,
      'rust': CodeLanguage.RUST,
      'go': CodeLanguage.GO,
      'java': CodeLanguage.JAVA,
      'lua': CodeLanguage.LUA,
    };

    return languageMap[lang.toLowerCase()] || CodeLanguage.TYPESCRIPT;
  }

  private inferMode(prompt: string): GenerationMode {
    const lowerPrompt = prompt.toLowerCase();

    if (lowerPrompt.includes('function') || lowerPrompt.includes('method')) {
      return GenerationMode.FUNCTION;
    }
    if (lowerPrompt.includes('class')) {
      return GenerationMode.CLASS;
    }
    if (lowerPrompt.includes('module') || lowerPrompt.includes('package')) {
      return GenerationMode.MODULE;
    }
    if (lowerPrompt.includes('system') || lowerPrompt.includes('architecture')) {
      return GenerationMode.SYSTEM;
    }
    if (lowerPrompt.includes('refactor') || lowerPrompt.includes('improve')) {
      return GenerationMode.REFACTOR;
    }

    return GenerationMode.AUTO_COMPLETE;
  }

  private parseGameSystemType(prompt: string): GameSystemType {
    const lowerPrompt = prompt.toLowerCase();

    if (lowerPrompt.includes('inventory')) return GameSystemType.INVENTORY;
    if (lowerPrompt.includes('dialogue') || lowerPrompt.includes('conversation')) return GameSystemType.DIALOGUE;
    if (lowerPrompt.includes('quest') || lowerPrompt.includes('mission')) return GameSystemType.QUEST;
    if (lowerPrompt.includes('combat') || lowerPrompt.includes('battle')) return GameSystemType.COMBAT;
    if (lowerPrompt.includes('save') || lowerPrompt.includes('load')) return GameSystemType.SAVE_SYSTEM;
    if (lowerPrompt.includes('achievement') || lowerPrompt.includes('trophy')) return GameSystemType.ACHIEVEMENT;
    if (lowerPrompt.includes('progression') || lowerPrompt.includes('leveling')) return GameSystemType.PROGRESSION;
    if (lowerPrompt.includes('multiplayer') || lowerPrompt.includes('network')) return GameSystemType.MULTIPLAYER;
    if (lowerPrompt.includes('ai') || lowerPrompt.includes('behavior')) return GameSystemType.AI_BEHAVIOR;
    if (lowerPrompt.includes('physics')) return GameSystemType.PHYSICS;

    return GameSystemType.PHYSICS; // Default
  }

  private getMainFileName(systemType: GameSystemType, language: CodeLanguage): string {
    const extensions: Record<CodeLanguage, string> = {
      [CodeLanguage.TYPESCRIPT]: '.ts',
      [CodeLanguage.JAVASCRIPT]: '.js',
      [CodeLanguage.PYTHON]: '.py',
      [CodeLanguage.GDSCRIPT]: '.gd',
      [CodeLanguage.CSHARP]: '.cs',
      [CodeLanguage.CPP]: '.cpp',
      [CodeLanguage.RUST]: '.rs',
      [CodeLanguage.GO]: '.go',
      [CodeLanguage.JAVA]: '.java',
      [CodeLanguage.LUA]: '.lua',
    };

    const ext = extensions[language] || '.ts';
    return `${systemType}_system${ext}`;
  }
}
