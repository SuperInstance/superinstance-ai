/**
 * Power User Features for CodeGeeX Service
 *
 * Advanced automation features for power users building complex systems
 */

import type {
  CodeGenerationRequest,
  BatchGenerationRequest,
  CodeAnalysisRequest,
  RefactoringRequest,
  CodeFile,
  CodeSuggestion,
} from './types.js';
import {
  GenerationMode,
  CodeQuality,
  CodeLanguage,
} from './types.js';
import { CodeGeeXService } from './CodeGeeXService.js';

// ============================================================================
// Power User Features
// ============================================================================

export class PowerUserFeatures {
  constructor(private service: CodeGeeXService) {}

  /**
   * Generate entire project structure
   */
  async generateProjectStructure(description: string, options: {
    language: CodeLanguage;
    architecture?: 'mvc' | 'component' | 'microservices' | 'modular';
    layers?: string[];
    quality?: CodeQuality;
  }): Promise<{
    success: boolean;
    files: CodeFile[];
    structure: ProjectStructure;
    error?: string;
  }> {
    try {
      const architecture = options.architecture || 'modular';
      const layers = options.layers || this.getDefaultLayers(architecture);

      const files: CodeFile[] = [];

      // Generate project structure
      const structure: ProjectStructure = {
        name: this.generateProjectName(description),
        architecture,
        layers: [],
        dependencies: [],
      };

      // Generate each layer
      for (const layer of layers) {
        const layerResult = await this.generateLayer(description, layer, options.language, options.quality);
        if (layerResult.success) {
          files.push(...layerResult.files);
          structure.layers.push({
            name: layer,
            files: layerResult.files.map(f => f.path),
          });
        }
      }

      // Generate configuration files
      const configFiles = await this.generateConfigFiles(structure, options.language);
      files.push(...configFiles);

      return {
        success: true,
        files,
        structure,
      };
    } catch (error) {
      return {
        success: false,
        files: [],
        structure: { name: '', architecture: 'modular', layers: [], dependencies: [] },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Automated code review and optimization
   */
  async automatedCodeReview(code: string, language: CodeLanguage): Promise<{
    success: boolean;
    issues: CodeIssue[];
    optimizations: CodeOptimization[];
    metrics: CodeMetrics;
    error?: string;
  }> {
    try {
      // Analyze code
      const analysisRequest: CodeAnalysisRequest = {
        code,
        language,
        analysisTypes: [
          'complexity',
          'security',
          'performance',
          'bugs',
          'code_smells',
          'duplication',
        ],
      };

      const analysis = await this.service.analyzeCode(analysisRequest);

      if (!analysis.success) {
        throw new Error(analysis.error);
      }

      // Extract issues and optimizations
      const issues: CodeIssue[] = [];
      const optimizations: CodeOptimization[] = [];

      for (const result of analysis.analyses) {
        for (const finding of result.findings) {
          if (finding.severity === 'error' || finding.severity === 'critical') {
            issues.push({
              type: 'bug',
              severity: finding.severity,
              line: finding.line,
              message: finding.message,
              suggestion: finding.suggestion,
            });
          } else if (finding.severity === 'warning') {
            optimizations.push({
              type: 'improvement',
              message: finding.message,
              code: finding.code,
              impact: 'medium',
            });
          }
        }
      }

      // Calculate metrics
      const metrics = this.calculateCodeMetrics(code);

      return {
        success: true,
        issues,
        optimizations,
        metrics,
      };
    } catch (error) {
      return {
        success: false,
        issues: [],
        optimizations: [],
        metrics: { lines: 0, complexity: 0, maintainability: 0, testCoverage: 0 },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Batch refactoring with smart grouping
   */
  async batchRefactor(files: CodeFile[], refactorType: 'optimize' | 'modernize' | 'pattern'): Promise<{
    success: boolean;
    results: Array<{
      file: string;
      originalCode: string;
      refactoredCode: string;
      changes: string[];
    }>;
    summary: RefactoringSummary;
    error?: string;
  }> {
    try {
      const results = [];
      const startTime = Date.now();

      for (const file of files) {
        const refactorRequest: RefactoringRequest = {
          code: file.content,
          language: file.language,
          refactorType,
          preserveBehavior: true,
        };

        const response = await this.service.refactorCode(refactorRequest);

        if (response.success) {
          const changes = this.extractChanges(file.content, response.code);
          results.push({
            file: file.path,
            originalCode: file.content,
            refactoredCode: response.code,
            changes,
          });
        }
      }

      const summary: RefactoringSummary = {
        totalFiles: files.length,
        refactoredFiles: results.length,
        totalChanges: results.reduce((sum, r) => sum + r.changes.length, 0),
        timeTaken: Date.now() - startTime,
      };

      return {
        success: true,
        results,
        summary,
      };
    } catch (error) {
      return {
        success: false,
        results: [],
        summary: { totalFiles: 0, refactoredFiles: 0, totalChanges: 0, timeTaken: 0 },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Generate comprehensive test suite
   */
  async generateTestSuite(code: string, language: CodeLanguage): Promise<{
    success: boolean;
    unitTests: string;
    integrationTests: string;
    e2eTests: string;
    mockData: string;
    error?: string;
  }> {
    try {
      // Generate unit tests
      const unitTestRequest: CodeGenerationRequest = {
        mode: GenerationMode.TEST,
        language,
        prompt: `Generate comprehensive unit tests for the following code.
Include edge cases, error conditions, and boundary tests.

Code to test:
\`\`\`${language}
${code}
\`\`\`

Provide complete test suite with setup, teardown, and assertions.`,
        context: code,
        quality: CodeQuality.PRODUCTION,
        options: {
          includeComments: true,
          includeErrorHandling: true,
        },
      };

      const unitTests = await this.service.generateCode(unitTestRequest);

      // Generate integration tests
      const integrationTestRequest: CodeGenerationRequest = {
        ...unitTestRequest,
        prompt: unitTestRequest.prompt.replace('unit tests', 'integration tests'),
      };

      const integrationTests = await this.service.generateCode(integrationTestRequest);

      // Generate E2E tests
      const e2eTestRequest: CodeGenerationRequest = {
        ...unitTestRequest,
        prompt: unitTestRequest.prompt.replace('unit tests', 'end-to-end tests'),
      };

      const e2eTests = await this.service.generateCode(e2eTestRequest);

      // Generate mock data
      const mockDataRequest: CodeGenerationRequest = {
        mode: GenerationMode.AUTO_COMPLETE,
        language,
        prompt: `Generate comprehensive mock data and test fixtures for testing the code.
Include various scenarios and data combinations.`,
        context: code,
      };

      const mockData = await this.service.generateCode(mockDataRequest);

      return {
        success: true,
        unitTests: unitTests.success ? unitTests.code : '',
        integrationTests: integrationTests.success ? integrationTests.code : '',
        e2eTests: e2eTests.success ? e2eTests.code : '',
        mockData: mockData.success ? mockData.code : '',
      };
    } catch (error) {
      return {
        success: false,
        unitTests: '',
        integrationTests: '',
        e2eTests: '',
        mockData: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Smart code completion with context awareness
   */
  async smartCompleteCode(context: {
    currentFile: CodeFile;
    cursorPosition: { line: number; column: number };
    projectFiles: CodeFile[];
    symbolTable?: Record<string, string>;
  }): Promise<{
    success: boolean;
    completions: CodeCompletion[];
    error?: string;
  }> {
    try {
      // Extract context around cursor
      const surroundingContext = this.extractSurroundingContext(
        context.currentFile.content,
        context.cursorPosition
      );

      // Build prompt with rich context
      const prompt = this.buildCompletionPrompt(
        surroundingContext,
        context.projectFiles,
        context.symbolTable
      );

      const request: CodeGenerationRequest = {
        mode: GenerationMode.AUTO_COMPLETE,
        language: context.currentFile.language,
        prompt,
        context: surroundingContext.before + surroundingContext.after,
        files: context.projectFiles.slice(0, 5), // Include up to 5 related files
        options: {
          temperature: 0.3, // Lower temperature for more focused completions
          topP: 0.9,
        },
      };

      const response = await this.service.generateCode(request);

      if (!response.success) {
        throw new Error(response.error);
      }

      // Parse completions
      const completions: CodeCompletion[] = this.parseCompletions(
        response.code,
        surroundingContext.before
      );

      return {
        success: true,
        completions,
      };
    } catch (error) {
      return {
        success: false,
        completions: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Automated bug detection and fixing
   */
  async detectAndFixBugs(code: string, language: CodeLanguage): Promise<{
    success: boolean;
    bugs: DetectedBug[];
    fixedCode?: string;
    fixSummary?: string;
    error?: string;
  }> {
    try {
      // Analyze for bugs
      const analysisRequest: CodeAnalysisRequest = {
        code,
        language,
        analysisTypes: ['bugs', 'security'],
      };

      const analysis = await this.service.analyzeCode(analysisRequest);

      if (!analysis.success) {
        throw new Error(analysis.error);
      }

      const bugs: DetectedBug[] = [];

      // Extract bugs from analysis
      for (const result of analysis.analyses) {
        for (const finding of result.findings) {
          if (finding.severity === 'error' || finding.severity === 'critical') {
            bugs.push({
              type: finding.severity === 'critical' ? 'critical' : 'minor',
              line: finding.line || 0,
              message: finding.message,
              suggestedFix: finding.suggestion || '',
              code: finding.code || '',
            });
          }
        }
      }

      if (bugs.length === 0) {
        return {
          success: true,
          bugs: [],
        };
      }

      // Generate fixed code
      const fixPrompt = `Fix the following bugs in this ${language} code:

Bugs found:
${bugs.map(b => `- Line ${b.line}: ${b.message}`).join('\n')}

Original code:
\`\`\`${language}
${code}
\`\`\`

Provide the fixed code with explanations of the fixes made.`;

      const fixRequest: CodeGenerationRequest = {
        mode: GenerationMode.REFACTOR,
        language,
        prompt: fixPrompt,
        context: code,
      };

      const fixResponse = await this.service.generateCode(fixRequest);

      return {
        success: true,
        bugs,
        fixedCode: fixResponse.success ? fixResponse.code : undefined,
        fixSummary: fixResponse.success ? `Fixed ${bugs.length} bugs` : undefined,
      };
    } catch (error) {
      return {
        success: false,
        bugs: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  private getDefaultLayers(architecture: string): string[] {
    switch (architecture) {
      case 'mvc':
        return ['models', 'views', 'controllers'];
      case 'component':
        return ['components', 'services', 'utils'];
      case 'microservices':
        return ['services', 'api-gateway', 'shared'];
      case 'modular':
        return ['core', 'modules', 'shared'];
      default:
        return ['src', 'lib', 'tests'];
    }
  }

  private async generateLayer(
    description: string,
    layerName: string,
    language: CodeLanguage,
    quality?: CodeQuality
  ): Promise<{
    success: boolean;
    files: CodeFile[];
  }> {
    const request: CodeGenerationRequest = {
      mode: GenerationMode.MODULE,
      language,
      prompt: `Generate the ${layerName} layer for: ${description}

Create complete, production-ready ${layerName} module with:
- Main module file
- Type definitions/interfaces
- Utilities and helpers
- Exports

Include comprehensive comments and error handling.`,
      quality: quality || CodeQuality.PRODUCTION,
    };

    const response = await this.service.generateCode(request);

    if (!response.success) {
      return { success: false, files: [] };
    }

    // Parse generated code into files
    const files = this.parseLayerFiles(response.code, layerName, language);

    return { success: true, files };
  }

  private parseLayerFiles(code: string, layerName: string, language: CodeLanguage): CodeFile[] {
    const files: CodeFile[] = [];

    // Try to extract file sections
    const fileRegex = /\/\/ File:\s*(.+?)\n([\s\S]*?)(?=\n\/\/ File:|$)/g;
    const matches = Array.from(code.matchAll(fileRegex));

    if (matches.length > 0) {
      for (const match of matches) {
        files.push({
          path: `${layerName}/${match[1].trim()}`,
          content: match[2].trim(),
          language,
        });
      }
    } else {
      // Single file
      const ext = this.getFileExtension(language);
      files.push({
        path: `${layerName}/index${ext}`,
        content: code,
        language,
      });
    }

    return files;
  }

  private getFileExtension(language: CodeLanguage): string {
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
    return extensions[language] || '.txt';
  }

  private async generateConfigFiles(structure: ProjectStructure, language: CodeLanguage): Promise<CodeFile[]> {
    const files: CodeFile[] = [];

    // Generate package.json for JS/TS projects
    if (language === CodeLanguage.TYPESCRIPT || language === CodeLanguage.JAVASCRIPT) {
      const packageJson = {
        name: structure.name,
        version: '1.0.0',
        description: `Generated by SuperInstance.AI CodeGeeX service`,
        main: 'dist/index.js',
        scripts: {
          build: 'tsc',
          test: 'jest',
          lint: 'eslint src/',
        },
        dependencies: structure.dependencies,
      };

      files.push({
        path: 'package.json',
        content: JSON.stringify(packageJson, null, 2),
        language: CodeLanguage.JAVASCRIPT,
      });
    }

    // Generate README
    const readme = `# ${structure.name}

Generated by SuperInstance.AI CodeGeeX service

## Architecture
- Type: ${structure.architecture}
- Layers: ${structure.layers.map(l => l.name).join(', ')}

## Setup
\`\`\`bash
npm install
npm run build
\`\`\`

## Usage
\`\`\`typescript
import { ${structure.name} } from './src';
\`\`\`
`;

    files.push({
      path: 'README.md',
      content: readme,
      language: CodeLanguage.TYPESCRIPT,
    });

    return files;
  }

  private generateProjectName(description: string): string {
    const words = description.split(/\s+/).slice(0, 3);
    return words
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('');
  }

  private extractChanges(original: string, refactored: string): string[] {
    const changes: string[] = [];

    // Simple diff - in production, use proper diff library
    if (original.length !== refactored.length) {
      changes.push(`Code length changed from ${original.length} to ${refactored.length} characters`);
    }

    const originalLines = original.split('\n');
    const refactoredLines = refactored.split('\n');

    if (originalLines.length !== refactoredLines.length) {
      changes.push(`Line count changed from ${originalLines.length} to ${refactoredLines.length}`);
    }

    // Look for common refactoring patterns
    if (refactored.includes('async') && !original.includes('async')) {
      changes.push('Converted to async/await pattern');
    }

    if (refactored.includes('const') && original.includes('var')) {
      changes.push('Replaced var with const/let');
    }

    if (refactored.includes('=>') && !original.includes('=>')) {
      changes.push('Converted to arrow functions');
    }

    return changes;
  }

  private extractSurroundingContext(code: string, position: { line: number; column: number }): {
    before: string;
    after: string;
    current: string;
  } {
    const lines = code.split('\n');
    const beforeLines = lines.slice(0, position.line);
    const afterLines = lines.slice(position.line + 1);
    const currentLine = lines[position.line] || '';

    return {
      before: beforeLines.slice(-10).join('\n'), // Last 10 lines before
      after: afterLines.slice(0, 10).join('\n'), // Next 10 lines after
      current: currentLine.slice(0, position.column),
    };
  }

  private buildCompletionPrompt(
    context: { before: string; after: string; current: string },
    projectFiles: CodeFile[],
    symbolTable?: Record<string, string>
  ): string {
    let prompt = 'Complete the code at the cursor position.\n\n';

    prompt += 'Code before cursor:\n```\n' + context.before + '\n```\n\n';
    prompt += 'Code after cursor:\n```\n' + context.after + '\n```\n\n';

    if (symbolTable && Object.keys(symbolTable).length > 0) {
      prompt += 'Available symbols:\n';
      for (const [name, type] of Object.entries(symbolTable)) {
        prompt += `- ${name}: ${type}\n`;
      }
      prompt += '\n';
    }

    prompt += 'Provide the most likely completion based on context and patterns.';

    return prompt;
  }

  private parseCompletions(generated: string, context: string): CodeCompletion[] {
    const completions: CodeCompletion[] = [];

    // Extract the actual completion (text after context)
    if (generated.startsWith(context)) {
      const completion = generated.slice(context.length).split('\n')[0];
      completions.push({
        text: completion,
        type: this.inferCompletionType(completion),
        confidence: 0.9,
      });
    }

    return completions;
  }

  private inferCompletionType(completion: string): string {
    if (completion.includes('(')) return 'function';
    if (completion.includes('=')) return 'assignment';
    if (completion.includes('class')) return 'class';
    if (completion.includes('interface')) return 'interface';
    if (completion.includes('import')) return 'import';
    return 'code';
  }

  private calculateCodeMetrics(code: string): CodeMetrics {
    const lines = code.split('\n').length;
    const functions = (code.match(/\b(function|const.*=.*=>|class)/g) || []).length;
    const complexity = functions > 0 ? Math.ceil(lines / functions) : lines;

    return {
      lines,
      complexity,
      maintainability: Math.max(0, 100 - complexity),
      testCoverage: 0, // Would need test analysis
    };
  }
}

// ============================================================================
// Type Definitions
// ============================================================================

export interface ProjectStructure {
  name: string;
  architecture: string;
  layers: Array<{
    name: string;
    files: string[];
  }>;
  dependencies: string[];
}

export interface CodeIssue {
  type: string;
  severity: string;
  line?: number;
  message: string;
  suggestion?: string;
}

export interface CodeOptimization {
  type: string;
  message: string;
  code?: string;
  impact: string;
}

export interface CodeMetrics {
  lines: number;
  complexity: number;
  maintainability: number;
  testCoverage: number;
}

export interface RefactoringSummary {
  totalFiles: number;
  refactoredFiles: number;
  totalChanges: number;
  timeTaken: number;
}

export interface CodeCompletion {
  text: string;
  type: string;
  confidence: number;
}

export interface DetectedBug {
  type: string;
  line: number;
  message: string;
  suggestedFix: string;
  code: string;
}
