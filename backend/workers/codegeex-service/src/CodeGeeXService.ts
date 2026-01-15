/**
 * CodeGeeX Service - Advanced Code Generation & Automation
 *
 * Provides production-ready code generation, refactoring, and analysis
 * capabilities for SuperInstance.AI platform. Optimized for game building
 * and power users.
 *
 * @module CodeGeeXService
 */

import type {
  CodeGeeXConfig,
  CodeGenerationRequest,
  CodeGenerationResponse,
  BatchGenerationRequest,
  BatchGenerationResponse,
  RefactoringRequest,
  CodeAnalysisRequest,
  CodeAnalysisResponse,
  GameSystemRequest,
  GameSystemResponse,
  ServiceMetrics,
  GenerationMetadata,
  CodeSuggestion,
  AnalysisResult,
  GameSystemCode,
  GameSystemMetadata,
  CodeFile,
  GenerationOptions,
} from './types.js';
import {
  CodeGeeXModel,
  GenerationMode,
  CodeQuality,
  CodeLanguage,
  GameSystemType,
} from './types.js';

// ============================================================================
// Service Configuration
// ============================================================================

const DEFAULT_CONFIG: Partial<CodeGeeXConfig> = {
  defaultModel: CodeGeeXModel.CODEGEEX_4_ALL_9B,
  maxRetries: 3,
  timeout: 60000,
  cacheEnabled: true,
  cacheTTL: 3600000, // 1 hour
  maxConcurrency: 10,
};

// ============================================================================
// Cache Implementation
// ============================================================================

interface CacheEntry {
  data: any;
  timestamp: number;
  expiresAt: number;
}

class SimpleCache {
  private cache: Map<string, CacheEntry> = new Map();

  set(key: string, data: any, ttl: number): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      expiresAt: Date.now() + ttl,
    });
  }

  get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  clear(): void {
    this.cache.clear();
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }
}

// ============================================================================
// Main Service Class
// ============================================================================

export class CodeGeeXService {
  private config: CodeGeeXConfig;
  private cache: SimpleCache;
  private metrics: ServiceMetrics;
  private activeRequests: Set<string> = new Set();

  constructor(config: CodeGeeXConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cache = new SimpleCache();
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      totalTokensGenerated: 0,
      cacheHitRate: 0,
      uptime: 0,
    };

    // Start cache cleanup interval
    setInterval(() => this.cache.cleanup(), 300000); // Every 5 minutes
  }

  // ========================================================================
  // Code Generation
  // ========================================================================

  /**
   * Generate code from description
   */
  async generateCode(request: CodeGenerationRequest): Promise<CodeGenerationResponse> {
    const startTime = Date.now();
    const requestId = this.generateId('gen');

    try {
      this.metrics.totalRequests++;
      this.activeRequests.add(requestId);

      // Check cache
      const cacheKey = this.generateCacheKey('code', request);
      if (this.config.cacheEnabled) {
        const cached = this.cache.get(cacheKey);
        if (cached) {
          this.updateCacheMetrics(true);
          return cached;
        }
      }

      // Prepare API request
      const apiRequest = this.prepareCodeRequest(request);

      // Call CodeGeeX API
      const apiResponse = await this.callCodeGeeXAPI(apiRequest);

      // Process response
      const response = this.processCodeResponse(apiResponse, request, startTime);

      // Cache result
      if (this.config.cacheEnabled && response.success) {
        this.cache.set(cacheKey, response, this.config.cacheTTL);
      }

      this.metrics.successfulRequests++;
      this.updateResponseTimeMetrics(startTime);

      return response;
    } catch (error) {
      this.metrics.failedRequests++;
      return {
        success: false,
        code: '',
        language: request.language,
        metadata: this.createErrorMetadata(startTime),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    } finally {
      this.activeRequests.delete(requestId);
    }
  }

  /**
   * Batch code generation
   */
  async generateBatch(request: BatchGenerationRequest): Promise<BatchGenerationResponse> {
    const startTime = Date.now();
    const maxConcurrency = request.maxConcurrency || this.config.maxConcurrency;

    const results: CodeGenerationResponse[] = [];
    const errors: Array<{ request: CodeGenerationRequest; error: string }> = [];

    // Process requests in batches
    for (let i = 0; i < request.requests.length; i += maxConcurrency) {
      const batch = request.requests.slice(i, i + maxConcurrency);
      const batchResults = await Promise.allSettled(
        batch.map(req => this.generateCode(req))
      );

      for (let j = 0; j < batchResults.length; j++) {
        const result = batchResults[j];
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          errors.push({
            request: batch[j],
            error: result.reason instanceof Error ? result.reason.message : 'Unknown error',
          });
          results.push({
            success: false,
            code: '',
            language: batch[j].language,
            metadata: this.createErrorMetadata(Date.now()),
            error: result.reason instanceof Error ? result.reason.message : 'Unknown error',
          });
        }
      }
    }

    const totalTime = Date.now() - startTime;
    const successful = results.filter(r => r.success).length;

    return {
      success: errors.length === 0,
      results,
      summary: {
        totalRequests: request.requests.length,
        successful,
        failed: errors.length,
        totalTime,
        averageTime: totalTime / request.requests.length,
        totalTokens: results.reduce((sum, r) => sum + (r.metadata?.tokensGenerated || 0), 0),
      },
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  // ========================================================================
  // Code Refactoring
  // ========================================================================

  /**
   * Refactor code according to specified type
   */
  async refactorCode(request: RefactoringRequest): Promise<CodeGenerationResponse> {
    const prompt = this.buildRefactorPrompt(request);
    const generationRequest: CodeGenerationRequest = {
      mode: GenerationMode.REFACTOR,
      language: request.language,
      prompt,
      context: request.code,
      options: {
        includeComments: true,
        includeErrorHandling: true,
        followProjectStyle: true,
      },
    };

    return this.generateCode(generationRequest);
  }

  // ========================================================================
  // Code Analysis
  // ========================================================================

  /**
   * Analyze code for various issues
   */
  async analyzeCode(request: CodeAnalysisRequest): Promise<CodeAnalysisResponse> {
    const startTime = Date.now();

    try {
      this.metrics.totalRequests++;

      const analyses: AnalysisResult[] = [];

      for (const analysisType of request.analysisTypes) {
        const analysis = await this.performAnalysis(request, analysisType);
        analyses.push(analysis);
      }

      const summary = this.calculateAnalysisSummary(analyses);

      return {
        success: true,
        analyses,
        summary,
      };
    } catch (error) {
      return {
        success: false,
        analyses: [],
        summary: {
          overallScore: 0,
          criticalIssues: 0,
          warningIssues: 0,
          infoIssues: 0,
          estimatedFixTime: 0,
        },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // ========================================================================
  // Game System Generation
  // ========================================================================

  /**
   * Generate complete game systems
   */
  async generateGameSystem(request: GameSystemRequest): Promise<GameSystemResponse> {
    const startTime = Date.now();

    try {
      this.metrics.totalRequests++;

      const systemPrompt = this.buildGameSystemPrompt(request);
      const generationRequest: CodeGenerationRequest = {
        mode: GenerationMode.SYSTEM,
        language: request.language,
        prompt: systemPrompt,
        quality: request.quality || CodeQuality.PRODUCTION,
        options: {
          includeComments: true,
          includeTests: true,
          includeErrorHandling: true,
          optimizeFor: 'maintainability',
        },
      };

      const codeResponse = await this.generateCode(generationRequest);

      if (!codeResponse.success) {
        return {
          success: false,
          system: {
            files: [],
            mainFile: '',
            dependencies: [],
            integrationInstructions: '',
          },
          metadata: {
            systemType: request.systemType,
            complexity: 'moderate',
            estimatedLines: 0,
            estimatedTime: 0,
            requiredFeatures: [],
            optionalFeatures: [],
          },
          error: codeResponse.error,
        };
      }

      // Parse generated code into files
      const files = this.parseGeneratedCode(codeResponse.code, request);

      const metadata: GameSystemMetadata = {
        systemType: request.systemType,
        complexity: this.estimateComplexity(codeResponse.code),
        estimatedLines: codeResponse.code.split('\n').length,
        estimatedTime: Date.now() - startTime,
        requiredFeatures: request.features || [],
        optionalFeatures: [],
      };

      return {
        success: true,
        system: {
          files,
          mainFile: this.getMainFileName(request.systemType, request.language),
          dependencies: this.extractDependencies(codeResponse.code),
          integrationInstructions: this.generateIntegrationInstructions(request),
        },
        metadata,
        documentation: codeResponse.documentation,
        tests: codeResponse.tests,
      };
    } catch (error) {
      return {
        success: false,
        system: {
          files: [],
          mainFile: '',
          dependencies: [],
          integrationInstructions: '',
        },
        metadata: {
          systemType: request.systemType,
          complexity: 'moderate',
          estimatedLines: 0,
          estimatedTime: 0,
          requiredFeatures: [],
          optionalFeatures: [],
        },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // ========================================================================
  // Metrics & Monitoring
  // ========================================================================

  /**
   * Get service metrics
   */
  getMetrics(): ServiceMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      totalTokensGenerated: 0,
      cacheHitRate: 0,
      uptime: 0,
    };
  }

  /**
   * Get active request count
   */
  getActiveRequestCount(): number {
    return this.activeRequests.size;
  }

  // ========================================================================
  // Private Methods - API Interaction
  // ========================================================================

  private async callCodeGeeXAPI(request: any): Promise<any> {
    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.defaultModel,
        ...request,
      }),
      signal: AbortSignal.timeout(this.config.timeout),
    });

    if (!response.ok) {
      throw new Error(`CodeGeeX API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  private prepareCodeRequest(request: CodeGenerationRequest): any {
    const prompt = this.buildPrompt(request);

    return {
      prompt,
      max_tokens: request.options?.maxTokens || 2048,
      temperature: request.options?.temperature || 0.7,
      top_p: request.options?.topP || 0.9,
      stream: false,
    };
  }

  private buildPrompt(request: CodeGenerationRequest): string {
    let prompt = '';

    // Add language context
    prompt += `Language: ${request.language}\n`;

    // Add generation mode context
    prompt += `Mode: ${request.mode}\n`;

    // Add quality level
    prompt += `Quality: ${request.quality || CodeQuality.PRODUCTION}\n`;

    // Add context if provided
    if (request.context) {
      prompt += `\nContext:\n${request.context}\n`;
    }

    // Add file contexts if provided
    if (request.files && request.files.length > 0) {
      prompt += '\nFiles:\n';
      for (const file of request.files) {
        prompt += `\n// ${file.path}\n${file.content}\n`;
      }
    }

    // Add main prompt
    prompt += `\nTask:\n${request.prompt}\n`;

    // Add options
    if (request.options) {
      if (request.options.includeComments) {
        prompt += '\nInclude comprehensive comments and documentation.';
      }
      if (request.options.includeTests) {
        prompt += '\nInclude unit tests.';
      }
      if (request.options.includeErrorHandling) {
        prompt += '\nInclude proper error handling.';
      }
      if (request.options.optimizeFor) {
        prompt += `\nOptimize for: ${request.options.optimizeFor}`;
      }
    }

    return prompt;
  }

  private buildRefactorPrompt(request: RefactoringRequest): string {
    return `Refactor the following ${request.language} code to ${request.refactorType}.
${request.preserveBehavior ? 'Preserve the exact behavior of the original code.' : ''}
${request.targetPattern ? `Target pattern: ${request.targetPattern}` : ''}

Original code:
\`\`\`${request.language}
${request.code}
\`\`\`

Provide the refactored code with explanations of changes made.`;
  }

  private buildGameSystemPrompt(request: GameSystemRequest): string {
    let prompt = `Generate a complete ${request.systemType} system for ${request.gameEngine} in ${request.language}.

Description: ${request.description}

`;

    if (request.features && request.features.length > 0) {
      prompt += `Required Features:\n${request.features.map(f => `- ${f}`).join('\n')}\n\n`;
    }

    if (request.constraints && request.constraints.length > 0) {
      prompt += `Constraints:\n${request.constraints.map(c => `- ${c}`).join('\n')}\n\n`;
    }

    prompt += `Provide:
1. Main system implementation
2. Supporting classes and utilities
3. Configuration and initialization
4. Example usage
5. Integration instructions

Format as complete, production-ready code with comprehensive comments and error handling.`;

    return prompt;
  }

  // ========================================================================
  // Private Methods - Response Processing
  // ========================================================================

  private processCodeResponse(
    apiResponse: any,
    request: CodeGenerationRequest,
    startTime: number
  ): CodeGenerationResponse {
    const code = this.extractCodeFromResponse(apiResponse);
    const metadata: GenerationMetadata = {
      model: this.config.defaultModel,
      mode: request.mode,
      tokensGenerated: this.estimateTokens(code),
      timeToFirstToken: 0, // Not available from non-streaming response
      totalTime: Date.now() - startTime,
      confidence: 0.8,
      quality: request.quality || CodeQuality.PRODUCTION,
    };

    const suggestions = this.generateSuggestions(request, code);

    return {
      success: true,
      code,
      language: request.language,
      metadata,
      suggestions,
    };
  }

  private extractCodeFromResponse(apiResponse: any): string {
    // Handle various response formats
    if (apiResponse.choices && apiResponse.choices[0]) {
      return apiResponse.choices[0].text || apiResponse.choices[0].message?.content || '';
    }
    if (apiResponse.text) {
      return apiResponse.text;
    }
    if (apiResponse.content) {
      return apiResponse.content;
    }
    if (apiResponse.code) {
      return apiResponse.code;
    }

    return '';
  }

  private generateSuggestions(request: CodeGenerationRequest, code: string): CodeSuggestion[] {
    const suggestions: CodeSuggestion[] = [];

    // Analyze code and generate suggestions
    if (!code.includes('try')) {
      suggestions.push({
        type: 'warning',
        message: 'Consider adding error handling with try-catch blocks',
        priority: 'medium',
      });
    }

    if (!code.includes('//') && !code.includes('/**') && !code.includes('*')) {
      suggestions.push({
        type: 'improvement',
        message: 'Add documentation comments for better code readability',
        priority: 'low',
      });
    }

    if (request.mode === GenerationMode.FUNCTION && code.length > 100) {
      suggestions.push({
        type: 'improvement',
        message: 'Consider breaking this function into smaller, more focused functions',
        priority: 'low',
      });
    }

    return suggestions;
  }

  // ========================================================================
  // Private Methods - Code Analysis
  // ========================================================================

  private async performAnalysis(
    request: CodeAnalysisRequest,
    analysisType: string
  ): Promise<AnalysisResult> {
    const prompt = `Analyze the following ${request.language} code for ${analysisType}.

Code:
\`\`\`${request.language}
${request.code}
\`\`\`

Provide detailed analysis with:
- Severity levels (info, warning, error, critical)
- Line numbers when applicable
- Specific issues found
- Actionable recommendations
- Code examples for fixes
- Overall score (0-100)`;

    const analysisRequest: CodeGenerationRequest = {
      mode: GenerationMode.AUTO_COMPLETE,
      language: CodeLanguage.ENGLISH,
      prompt,
      context: request.code,
    };

    const response = await this.generateCode(analysisRequest);

    return this.parseAnalysisResult(response.code, analysisType);
  }

  private parseAnalysisResult(analysisText: string, analysisType: string): AnalysisResult {
    // Parse the analysis text and extract findings
    const findings = [];
    let score = 75; // Default score

    // This is a simplified parser - in production, use more sophisticated parsing
    const lines = analysisText.split('\n');
    for (const line of lines) {
      if (line.includes('critical')) {
        findings.push({
          severity: 'critical',
          message: line,
          priority: 'high',
        });
      } else if (line.includes('warning')) {
        findings.push({
          severity: 'warning',
          message: line,
          priority: 'medium',
        });
      }
    }

    return {
      type: analysisType as any,
      findings: findings as any,
      score,
      recommendations: [],
    };
  }

  private calculateAnalysisSummary(analyses: AnalysisResult[]): any {
    const summary = {
      overallScore: 0,
      criticalIssues: 0,
      warningIssues: 0,
      infoIssues: 0,
      estimatedFixTime: 0,
    };

    for (const analysis of analyses) {
      summary.overallScore += analysis.score;
      for (const finding of analysis.findings) {
        if (finding.severity === 'critical') summary.criticalIssues++;
        else if (finding.severity === 'warning') summary.warningIssues++;
        else if (finding.severity === 'info') summary.infoIssues++;
      }
    }

    summary.overallScore = analyses.length > 0 ? summary.overallScore / analyses.length : 0;
    summary.estimatedFixTime = (summary.criticalIssues * 30) + (summary.warningIssues * 15) + (summary.infoIssues * 5);

    return summary;
  }

  // ========================================================================
  // Private Methods - Game System Generation
  // ========================================================================

  private parseGeneratedCode(code: string, request: GameSystemRequest): CodeFile[] {
    const files: CodeFile[] = [];

    // Try to split by file markers
    const fileRegex = /\/\/ File:\s*(.+?)\n([\s\S]*?)(?=\n\/\/ File:|$)/g;
    const matches = Array.from(code.matchAll(fileRegex));

    if (matches.length > 0) {
      for (const match of matches) {
        files.push({
          path: match[1].trim(),
          content: match[2].trim(),
          language: request.language,
        });
      }
    } else {
      // Single file output
      files.push({
        path: this.getMainFileName(request.systemType, request.language),
        content: code,
        language: request.language,
      });
    }

    return files;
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

    const ext = extensions[language] || '.txt';
    return `${systemType}_system${ext}`;
  }

  private extractDependencies(code: string): string[] {
    const dependencies: string[] = [];

    // Extract import statements
    const importRegex = /import\s+.*?\s+from\s+['"](.+?)['"]/g;
    const matches = code.matchAll(importRegex);
    for (const match of matches) {
      dependencies.push(match[1]);
    }

    return dependencies;
  }

  private generateIntegrationInstructions(request: GameSystemRequest): string {
    return `# ${request.systemType} System Integration

## Installation
1. Copy the generated files to your project
2. Ensure all dependencies are installed
3. Initialize the system in your main game file

## Usage Example
\`\`\`${request.language}
// Initialize the ${request.systemType} system
const system = new ${this.toPascalCase(request.systemType)}System();
system.initialize();

// Use the system
system.start();
\`\`\`

## Configuration
Configure the system according to your game requirements:
- Adjust parameters in the config file
- Implement required interfaces
- Connect to your existing game systems

## Testing
Run the included tests to verify functionality:
\`\`\`
npm test
\`\`\``;
  }

  private estimateComplexity(code: string): 'simple' | 'moderate' | 'complex' {
    const lines = code.split('\n').length;
    if (lines < 100) return 'simple';
    if (lines < 300) return 'moderate';
    return 'complex';
  }

  private toPascalCase(str: string): string {
    return str
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
  }

  // ========================================================================
  // Private Methods - Utilities
  // ========================================================================

  private generateCacheKey(type: string, request: any): string {
    const hash = this.simpleHash(JSON.stringify(request));
    return `${type}:${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  private createErrorMetadata(startTime: number): GenerationMetadata {
    return {
      model: this.config.defaultModel,
      mode: GenerationMode.AUTO_COMPLETE,
      tokensGenerated: 0,
      timeToFirstToken: 0,
      totalTime: Date.now() - startTime,
      confidence: 0,
      quality: CodeQuality.PROTOTYPE,
    };
  }

  private updateResponseTimeMetrics(startTime: number): void {
    const duration = Date.now() - startTime;
    const totalResponseTime = this.metrics.averageResponseTime * (this.metrics.totalRequests - 1);
    this.metrics.averageResponseTime = (totalResponseTime + duration) / this.metrics.totalRequests;
  }

  private updateCacheMetrics(hit: boolean): void {
    // Simple moving average of cache hit rate
    const currentRate = this.metrics.cacheHitRate;
    const newRate = hit ? 1 : 0;
    this.metrics.cacheHitRate = (currentRate * 0.9) + (newRate * 0.1);
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createCodeGeeXService(config: CodeGeeXConfig): CodeGeeXService {
  return new CodeGeeXService(config);
}
