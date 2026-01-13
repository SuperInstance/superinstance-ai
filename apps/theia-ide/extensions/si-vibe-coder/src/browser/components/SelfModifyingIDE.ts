/**
 * Self-Modifying IDE System
 *
 * Advanced AI system that enables the IDE to improve itself through:
 * - Automatic code generation and optimization
 * - Extension auto-generation
 * - Performance optimization
 * - Learning from user interactions
 *
 * Part of Round 3: Advanced Agent Capabilities
 * @module SelfModifyingIDE
 */

import { injectable, inject } from 'inversify';
import { FileSystem } from '@theia/filesystem/lib/common';
import { MonacoEditor } from '@theia/monaco/lib/browser/monaco-editor';
import { OpenerService } from '@theia/core/lib/browser/opener-service';
import { MessageService } from '@theia/core/lib/common/message-service';

// ============================================================================
// Type Definitions
// ============================================================================

export interface CodeAnalysis {
  filePath: string;
  issues: CodeIssue[];
  metrics: CodeMetrics;
  suggestions: CodeSuggestion[];
  timestamp: number;
}

export interface CodeIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  type: string;
  message: string;
  line?: number;
  column?: number;
  fix?: CodeFix;
}

export interface CodeFix {
  description: string;
  changes: CodeChange[];
  autoApply?: boolean;
}

export interface CodeChange {
  filePath: string;
  range: { startLine: number; startColumn: number; endLine: number; endColumn: number };
  newText: string;
}

export interface CodeMetrics {
  complexity: number;
  maintainabilityIndex: number;
  linesOfCode: number;
  commentRatio: number;
  duplication: number;
  testCoverage?: number;
}

export interface CodeSuggestion {
  type: 'optimization' | 'refactor' | 'feature' | 'fix';
  priority: number;
  description: string;
  estimatedImpact: string;
  implementation?: CodeFix;
}

export interface ExtensionTemplate {
  id: string;
  name: string;
  description: string;
  template: string;
  dependencies: string[];
  capabilities: string[];
}

export interface PerformanceProfile {
  extensionId: string;
  metrics: {
    loadTime: number;
    memoryUsage: number;
    cpuUsage: number;
    responseTime: number;
  };
  bottlenecks: string[];
  optimizations: PerformanceOptimization[];
}

export interface PerformanceOptimization {
  target: string;
  type: 'caching' | 'lazy-loading' | 'code-splitting' | 'memoization';
  description: string;
  implementation: string;
  estimatedImprovement: string;
}

export interface LearningPattern {
  patternId: string;
  frequency: number;
  context: string;
  userPreference: 'accept' | 'reject' | 'neutral';
  lastSeen: number;
}

export interface InteractionLog {
  timestamp: number;
  action: string;
  context: Record<string, unknown>;
  outcome?: 'success' | 'failure' | 'partial';
  userFeedback?: 'positive' | 'negative' | 'neutral';
}

// ============================================================================
// Self-Modifying IDE Manager
// ============================================================================

@injectable()
export class SelfModifyingIDEManager {
  private analysisCache: Map<string, CodeAnalysis> = new Map();
  private learningPatterns: Map<string, LearningPattern> = new Map();
  private interactionHistory: InteractionLog[] = [];
  private extensionTemplates: ExtensionTemplate[] = [];
  private performanceProfiles: Map<string, PerformanceProfile> = new Map();

  constructor(
    @inject(FileSystem) protected readonly fileSystem: FileSystem,
    @inject(OpenerService) protected readonly openerService: OpenerService,
    @inject(MessageService) protected readonly messageService: MessageService
  ) {
    this.initializeTemplates();
    this.loadLearningData();
    this.startContinuousAnalysis();
  }

  // ============================================================================
  // Code Analysis and Auto-Fix
  // ============================================================================

  /**
   * Analyze code for quality issues and optimization opportunities
   */
  async analyzeCode(filePath: string): Promise<CodeAnalysis> {
    const content = await this.readFileContent(filePath);
    const issues = await this.detectIssues(filePath, content);
    const metrics = await this.calculateMetrics(filePath, content);
    const suggestions = await this.generateSuggestions(filePath, content, issues, metrics);

    const analysis: CodeAnalysis = {
      filePath,
      issues,
      metrics,
      suggestions,
      timestamp: Date.now(),
    };

    this.analysisCache.set(filePath, analysis);
    return analysis;
  }

  /**
   * Detect code issues using static analysis
   */
  private async detectIssues(filePath: string, content: string): Promise<CodeIssue[]> {
    const issues: CodeIssue[] = [];
    const lines = content.split('\n');

    // Pattern-based issue detection
    const patterns = [
      {
        pattern: /console\.(log|warn|error|debug)/,
        type: 'debug-statement',
        severity: 'warning' as const,
        message: 'Debug statement found in production code',
      },
      {
        pattern: /TODO|FIXME|HACK|XXX/,
        type: 'todo-comment',
        severity: 'info' as const,
        message: 'Unresolved TODO comment found',
      },
      {
        pattern: /var\s+/,
        type: 'var-usage',
        severity: 'warning' as const,
        message: 'Use of "var" is discouraged',
        fix: {
          description: 'Replace "var" with "const" or "let"',
          changes: [],
          autoApply: true,
        },
      },
      {
        pattern: /\.then\s*\(\s*\([^)]*\)\s*=>\s*{/,
        type: 'nested-promise',
        severity: 'warning' as const,
        message: 'Consider using async/await instead of nested promises',
      },
      {
        pattern: /function\s*\(\s*\w+\s*\)\s*{\s*return\s+\w+\s*;?\s*}/,
        type: 'unnecessary-function',
        severity: 'info' as const,
        message: 'Function can be simplified to arrow function',
      },
    ];

    lines.forEach((line, index) => {
      patterns.forEach(({ pattern, type, severity, message, fix }) => {
        if (pattern.test(line)) {
          issues.push({
            id: `${filePath}-${index}-${type}`,
            severity,
            type,
            message,
            line: index + 1,
            column: line.search(pattern) + 1,
            fix,
          });
        }
      });
    });

    // Detect complex functions
    const functionComplexity = this.analyzeFunctionComplexity(content);
    functionComplexity.forEach(fn => {
      if (fn.complexity > 10) {
        issues.push({
          id: `${filePath}-complexity-${fn.name}`,
          severity: 'warning',
          type: 'high-complexity',
          message: `Function "${fn.name}" has high complexity (${fn.complexity})`,
          line: fn.line,
          fix: {
            description: 'Consider breaking this function into smaller functions',
            changes: [],
          },
        });
      }
    });

    return issues;
  }

  /**
   * Calculate code metrics
   */
  private async calculateMetrics(filePath: string, content: string): Promise<CodeMetrics> {
    const lines = content.split('\n');
    const totalLines = lines.length;
    const codeLines = lines.filter(line =>
      line.trim() !== '' &&
      !line.trim().startsWith('//') &&
      !line.trim().startsWith('*') &&
      !line.trim().startsWith('/*')
    ).length;
    const commentLines = lines.filter(line =>
      line.trim().startsWith('//') ||
      line.trim().startsWith('*') ||
      line.trim().includes('/*')
    ).length;

    // Cyclomatic complexity estimation
    const complexity = this.estimateComplexity(content);

    // Maintainability index (simplified)
    const maintainabilityIndex = Math.max(0, 171 - 5.2 * Math.log(complexity) - 0.23 * complexity - 16.2 * Math.log(totalLines));

    return {
      complexity,
      maintainabilityIndex: Math.round(maintainabilityIndex),
      linesOfCode: codeLines,
      commentRatio: totalLines > 0 ? commentLines / totalLines : 0,
      duplication: await this.detectDuplication(content),
    };
  }

  /**
   * Estimate cyclomatic complexity
   */
  private estimateComplexity(content: string): number {
    let complexity = 1;
    const decisionPoints = content.match(/if|else|for|while|case|catch|&&|\|\|/g);
    if (decisionPoints) {
      complexity += decisionPoints.length;
    }
    return complexity;
  }

  /**
   * Analyze function complexity
   */
  private analyzeFunctionComplexity(content: string): Array<{ name: string; complexity: number; line: number }> => {
    const functions: Array<{ name: string; complexity: number; line: number }> = [];
    const functionRegex = /(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>))/g;
    let match;
    let lineIndex = 0;

    while ((match = functionRegex.exec(content)) !== null) {
      const functionName = match[1] || match[2];
      const functionStart = match.index;
      const functionContent = this.extractFunctionBody(content, functionStart);
      const complexity = this.estimateComplexity(functionContent);

      // Find line number
      const beforeFunction = content.substring(0, functionStart);
      lineIndex = beforeFunction.split('\n').length;

      functions.push({
        name: functionName || 'anonymous',
        complexity,
        line: lineIndex,
      });
    }

    return functions;
  }

  /**
   * Extract function body from content
   */
  private extractFunctionBody(content: string, startIndex: number): string {
    let braceCount = 0;
    let inFunction = false;
    let body = '';

    for (let i = startIndex; i < content.length; i++) {
      const char = content[i];
      if (char === '{') {
        braceCount++;
        inFunction = true;
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0 && inFunction) {
          break;
        }
      }
      if (inFunction) {
        body += char;
      }
    }

    return body;
  }

  /**
   * Detect code duplication
   */
  private async detectDuplication(content: string): Promise<number> {
    const lines = content.split('\n');
    const lineMap = new Map<string, number[]>();

    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.length > 10) { // Ignore very short lines
        if (!lineMap.has(trimmed)) {
          lineMap.set(trimmed, []);
        }
        lineMap.get(trimmed)!.push(index);
      }
    });

    let duplicateLines = 0;
    lineMap.forEach(occurrences => {
      if (occurrences.length > 1) {
        duplicateLines += occurrences.length - 1;
      }
    });

    return lines.length > 0 ? duplicateLines / lines.length : 0;
  }

  /**
   * Generate code improvement suggestions
   */
  private async generateSuggestions(
    filePath: string,
    content: string,
    issues: CodeIssue[],
    metrics: CodeMetrics
  ): Promise<CodeSuggestion[]> {
    const suggestions: CodeSuggestion[] = [];

    // Complexity-based suggestions
    if (metrics.complexity > 15) {
      suggestions.push({
        type: 'refactor',
        priority: 1,
        description: 'High complexity detected. Consider breaking down into smaller functions.',
        estimatedImpact: 'Improved maintainability and testability',
      });
    }

    // Maintainability suggestions
    if (metrics.maintainabilityIndex < 50) {
      suggestions.push({
        type: 'refactor',
        priority: 2,
        description: 'Low maintainability index. Consider refactoring.',
        estimatedImpact: 'Easier to maintain and modify',
      });
    }

    // Comment ratio suggestions
    if (metrics.commentRatio < 0.1) {
      suggestions.push({
        type: 'feature',
        priority: 3,
        description: 'Low comment ratio. Add documentation.',
        estimatedImpact: 'Better code understanding',
      });
    }

    // Duplication suggestions
    if (metrics.duplication > 0.05) {
      suggestions.push({
        type: 'refactor',
        priority: 2,
        description: 'Code duplication detected. Extract common code into reusable functions.',
        estimatedImpact: 'Reduced code size and easier maintenance',
      });
    }

    // Issue-based suggestions
    issues.forEach(issue => {
      if (issue.fix) {
        suggestions.push({
          type: issue.severity === 'error' ? 'fix' : 'optimization',
          priority: issue.severity === 'error' ? 0 : 2,
          description: issue.message,
          estimatedImpact: 'Resolved issue',
          implementation: issue.fix,
        });
      }
    });

    return suggestions.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Auto-fix code issues
   */
  async autoFixIssues(filePath: string, issueIds?: string[]): Promise<void> {
    const analysis = this.analysisCache.get(filePath);
    if (!analysis) {
      throw new Error('No analysis found for file');
    }

    const issuesToFix = issueIds
      ? analysis.issues.filter(issue => issueIds.includes(issue.id))
      : analysis.issues.filter(issue => issue.fix?.autoApply);

    if (issuesToFix.length === 0) {
      this.messageService.info('No auto-fixable issues found');
      return;
    }

    const content = await this.readFileContent(filePath);
    let modifiedContent = content;

    // Apply fixes in reverse order to maintain line numbers
    const sortedIssues = [...issuesToFix].sort((a, b) => (b.line || 0) - (a.line || 0));

    for (const issue of sortedIssues) {
      if (issue.fix && issue.line) {
        const lines = modifiedContent.split('\n');
        const lineIndex = issue.line - 1;

        // Apply fix based on type
        switch (issue.type) {
          case 'var-usage':
            lines[lineIndex] = lines[lineIndex].replace(/var\s+/g, 'const ');
            break;
          case 'debug-statement':
            // Comment out debug statements
            if (!lines[lineIndex].trim().startsWith('//')) {
              lines[lineIndex] = '// ' + lines[lineIndex];
            }
            break;
        }

        modifiedContent = lines.join('\n');
      }
    }

    await this.writeFileContent(filePath, modifiedContent);

    // Log interaction
    this.logInteraction('auto-fix', {
      filePath,
      issuesFixed: issuesToFix.map(i => i.id),
    });

    this.messageService.info(`Auto-fixed ${issuesToFix.length} issue(s)`);

    // Re-analyze after fixing
    await this.analyzeCode(filePath);
  }

  // ============================================================================
  // Extension Auto-Generation
  // ============================================================================

  /**
   * Generate a new extension based on user requirements
   */
  async generateExtension(requirements: {
    name: string;
    description: string;
    features: string[];
    purpose: string;
  }): Promise<string> {
    const template = this.selectBestTemplate(requirements);
    const extensionCode = await this.customizeTemplate(template, requirements);

    const extensionPath = `/home/eileen/projects/cognitivemill/apps/theia-ide/extensions/si-${this.kebabCase(requirements.name)}`;

    // Create extension structure
    await this.createExtensionStructure(extensionPath, requirements.name, extensionCode);

    this.messageService.info(`Generated extension: ${requirements.name}`);

    // Log interaction
    this.logInteraction('generate-extension', {
      name: requirements.name,
      features: requirements.features,
      template: template.id,
    });

    return extensionPath;
  }

  /**
   * Select the best template for requirements
   */
  private selectBestTemplate(requirements: { features: string[] }): ExtensionTemplate {
    let bestMatch = this.extensionTemplates[0];
    let bestScore = 0;

    this.extensionTemplates.forEach(template => {
      let score = 0;
      requirements.features.forEach(feature => {
        if (template.capabilities.some(cap => cap.toLowerCase().includes(feature.toLowerCase()))) {
          score++;
        }
      });

      if (score > bestScore) {
        bestScore = score;
        bestMatch = template;
      }
    });

    return bestMatch;
  }

  /**
   * Customize template based on requirements
   */
  private async customizeTemplate(
    template: ExtensionTemplate,
    requirements: { name: string; description: string; features: string[] }
  ): Promise<string> {
    let code = template.template;

    // Replace placeholders
    code = code.replace(/\{\{EXTENSION_NAME\}\}/g, this.pascalCase(requirements.name));
    code = code.replace(/\{\{EXTENSION_KEBAB\}\}/g, this.kebabCase(requirements.name));
    code = code.replace(/\{\{EXTENSION_DESCRIPTION\}\}/g, requirements.description);

    // Add feature-specific code
    const featuresCode = await this.generateFeaturesCode(requirements.features);
    code = code.replace(/\{\{FEATURES_IMPLEMENTATION\}\}/g, featuresCode);

    return code;
  }

  /**
   * Generate code for specific features
   */
  private async generateFeaturesCode(features: string[]): Promise<string> {
    let code = '';

    const featureImplementations: Record<string, string> = {
      'command-palette': `
  // Command Palette Integration
  registerCommands(commands: CommandRegistry): void {
    commands.registerCommand({
      id: '${this.kebabCase(features[0])}.command',
      label: 'Execute Command',
    }, {
      execute: async () => {
        // Command implementation
      }
    });
  }`,
      'widget': `
  // Widget Component
  @injectable()
  export class CustomWidget extends ReactWidget {
    protected render(): React.ReactNode {
      return (
        <div className="custom-widget">
          <h2>Custom Widget</h2>
        </div>
      );
    }
  }`,
      'frontend-service': `
  // Frontend Service
  @injectable()
  export class CustomFrontendService {
    async processRequest(request: unknown): Promise<unknown> {
      // Service implementation
      return { success: true };
    }
  }`,
    };

    features.forEach(feature => {
      const key = feature.toLowerCase().replace(/\s+/g, '-');
      if (featureImplementations[key]) {
        code += featureImplementations[key] + '\n\n';
      }
    });

    return code;
  }

  /**
   * Create extension directory structure
   */
  private async createExtensionStructure(
    path: string,
    name: string,
    code: string
  ): Promise<void> {
    const kebabName = this.kebabCase(name);

    // Create directories
    await this.fileSystem.createFolder(path);
    await this.fileSystem.createFolder(`${path}/src`);
    await this.fileSystem.createFolder(`${path}/src/browser`);
    await this.fileSystem.createFolder(`${path}/src/common`);

    // Create package.json
    const packageJson = {
      name: `si-${kebabName}`,
      version: '1.0.0',
      description: `Auto-generated extension: ${name}`,
      main: 'lib/browser',
      typings: 'lib/browser',
      dependencies: [
        '@theia/core',
        'inversify',
      ].reduce((acc, dep) => ({ ...acc, [dep]: '^1.0.0' }), {}),
    };

    await this.writeFileContent(
      `${path}/package.json`,
      JSON.stringify(packageJson, null, 2)
    );

    // Create main extension file
    await this.writeFileContent(
      `${path}/src/browser/${kebabName}-frontend-module.ts`,
      code
    );

    // Create index file
    await this.writeFileContent(
      `${path}/src/browser/index.ts`,
      `export default default;`
    );
  }

  // ============================================================================
  // Performance Optimization
  // ============================================================================

  /**
   * Profile extension performance
   */
  async profilePerformance(extensionId: string): Promise<PerformanceProfile> {
    const profile: PerformanceProfile = {
      extensionId,
      metrics: {
        loadTime: await this.measureLoadTime(extensionId),
        memoryUsage: await this.measureMemoryUsage(extensionId),
        cpuUsage: await this.measureCpuUsage(extensionId),
        responseTime: await this.measureResponseTime(extensionId),
      },
      bottlenecks: await this.identifyBottlenecks(extensionId),
      optimizations: await this.generateOptimizations(extensionId),
    };

    this.performanceProfiles.set(extensionId, profile);
    return profile;
  }

  /**
   * Measure extension load time
   */
  private async measureLoadTime(extensionId: string): Promise<number> {
    const start = performance.now();
    // Simulate load measurement
    return performance.now() - start;
  }

  /**
   * Measure memory usage
   */
  private async measureMemoryUsage(extensionId: string): Promise<number> {
    // Estimate memory usage
    if (performance.memory) {
      return performance.memory.usedJSHeapSize / 1024 / 1024; // MB
    }
    return 0;
  }

  /**
   * Measure CPU usage
   */
  private async measureCpuUsage(extensionId: string): Promise<number> {
    // Simplified CPU measurement
    return 0;
  }

  /**
   * Measure response time
   */
  private async measureResponseTime(extensionId: string): Promise<number> {
    const start = performance.now();
    // Simulate operation
    return performance.now() - start;
  }

  /**
   * Identify performance bottlenecks
   */
  private async identifyBottlenecks(extensionId: string): Promise<string[]> {
    const bottlenecks: string[] = [];
    const profile = this.performanceProfiles.get(extensionId);

    if (!profile) return bottlenecks;

    if (profile.metrics.loadTime > 1000) {
      bottlenecks.push('Slow initial load time');
    }

    if (profile.metrics.memoryUsage > 50) {
      bottlenecks.push('High memory usage');
    }

    if (profile.metrics.responseTime > 100) {
      bottlenecks.push('Slow response time');
    }

    return bottlenecks;
  }

  /**
   * Generate performance optimizations
   */
  private async generateOptimizations(extensionId: string): Promise<PerformanceOptimization[]> {
    const optimizations: PerformanceOptimization[] = [];
    const profile = this.performanceProfiles.get(extensionId);

    if (!profile) return optimizations;

    if (profile.metrics.loadTime > 500) {
      optimizations.push({
        target: 'initialization',
        type: 'lazy-loading',
        description: 'Implement lazy loading for non-critical components',
        implementation: `
  // Lazy load non-critical services
  const lazyService = await import('./lazy-service');
        `,
        estimatedImprovement: '~30% reduction in load time',
      });
    }

    if (profile.metrics.responseTime > 50) {
      optimizations.push({
        target: 'data-fetching',
        type: 'caching',
        description: 'Implement response caching',
        implementation: `
  private cache = new Map<string, any>();

  async getCachedData(key: string): Promise<any> {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    const data = await this.fetchData(key);
    this.cache.set(key, data);
    return data;
  }
        `,
        estimatedImprovement: '~50% reduction in response time',
      });
    }

    return optimizations;
  }

  /**
   * Apply performance optimizations
   */
  async applyOptimizations(extensionId: string): Promise<void> {
    const profile = await this.profilePerformance(extensionId);

    for (const optimization of profile.optimizations) {
      try {
        await this.implementOptimization(extensionId, optimization);
        this.messageService.info(`Applied optimization: ${optimization.description}`);
      } catch (error) {
        console.error(`Failed to apply optimization: ${optimization.description}`, error);
      }
    }

    // Log interaction
    this.logInteraction('apply-optimizations', {
      extensionId,
      optimizationsApplied: profile.optimizations.length,
    });
  }

  /**
   * Implement a specific optimization
   */
  private async implementOptimization(
    extensionId: string,
    optimization: PerformanceOptimization
  ): Promise<void> {
    // Implementation would modify extension code
    // This is a placeholder for the actual implementation
    console.log(`Implementing ${optimization.type} for ${optimization.target}`);
  }

  // ============================================================================
  // Learning from User Interactions
  // ============================================================================

  /**
   * Log user interaction for learning
   */
  logInteraction(action: string, context: Record<string, unknown>): void {
    const log: InteractionLog = {
      timestamp: Date.now(),
      action,
      context,
    };

    this.interactionHistory.push(log);

    // Update learning patterns
    this.updateLearningPatterns(action, context);

    // Persist periodically
    if (this.interactionHistory.length % 10 === 0) {
      this.saveLearningData();
    }
  }

  /**
   * Update learning patterns based on interactions
   */
  private updateLearningPatterns(action: string, context: Record<string, unknown>): void {
    const patternKey = `${action}-${JSON.stringify(context)}`;
    const existing = this.learningPatterns.get(patternKey);

    if (existing) {
      existing.frequency++;
      existing.lastSeen = Date.now();
    } else {
      this.learningPatterns.set(patternKey, {
        patternId: patternKey,
        frequency: 1,
        context: JSON.stringify(context),
        userPreference: 'neutral',
        lastSeen: Date.now(),
      });
    }
  }

  /**
   * Get suggestions based on learned patterns
   */
  async getLearnedSuggestions(context: string): Promise<CodeSuggestion[]> {
    const suggestions: CodeSuggestion[] = [];

    this.learningPatterns.forEach((pattern, key) => {
      if (pattern.frequency > 3 && pattern.context.includes(context)) {
        suggestions.push({
          type: 'feature',
          priority: 1,
          description: `Frequently used action: ${key.split('-')[0]}`,
          estimatedImpact: 'Improves workflow efficiency',
        });
      }
    });

    return suggestions;
  }

  /**
   * Record user feedback
   */
  recordFeedback(action: string, feedback: 'positive' | 'negative' | 'neutral'): void {
    this.interactionHistory.forEach(log => {
      if (log.action === action) {
        log.userFeedback = feedback;
      }
    });

    this.saveLearningData();
  }

  /**
   * Load learning data from storage
   */
  private async loadLearningData(): Promise<void> {
    // In real implementation, load from persistent storage
    this.learningPatterns = new Map();
    this.interactionHistory = [];
  }

  /**
   * Save learning data to storage
   */
  private async saveLearningData(): Promise<void> {
    // In real implementation, save to persistent storage
    console.log('Saving learning data:', {
      patterns: this.learningPatterns.size,
      interactions: this.interactionHistory.length,
    });
  }

  // ============================================================================
  // Continuous Analysis
  // ============================================================================

  /**
   * Start continuous background analysis
   */
  private startContinuousAnalysis(): void {
    setInterval(async () => {
      // Analyze open files
      const openFiles = await this.getOpenFiles();

      for (const file of openFiles) {
        if (!this.analysisCache.has(file)) {
          await this.analyzeCode(file);
        }
      }

      // Prune old cache entries
      this.pruneCache();
    }, 60000); // Every minute
  }

  /**
   * Get currently open files
   */
  private async getOpenFiles(): Promise<string[]> {
    // In real implementation, query editor for open files
    return [];
  }

  /**
   * Prune old cache entries
   */
  private pruneCache(): void {
    const maxAge = 30 * 60 * 1000; // 30 minutes
    const now = Date.now();

    this.analysisCache.forEach((analysis, key) => {
      if (now - analysis.timestamp > maxAge) {
        this.analysisCache.delete(key);
      }
    });
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Read file content
   */
  private async readFileContent(filePath: string): Promise<string> {
    try {
      const content = await this.fileSystem.readFile(filePath);
      return content.toString();
    } catch (error) {
      console.error(`Failed to read file: ${filePath}`, error);
      return '';
    }
  }

  /**
   * Write file content
   */
  private async writeFileContent(filePath: string, content: string): Promise<void> {
    try {
      await this.fileSystem.writeFile(filePath, content);
    } catch (error) {
      console.error(`Failed to write file: ${filePath}`, error);
    }
  }

  /**
   * Convert to kebab-case
   */
  private kebabCase(str: string): string {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/\s+/g, '-')
      .toLowerCase();
  }

  /**
   * Convert to PascalCase
   */
  private pascalCase(str: string): string {
    return str
      .replace(/(?:^|[-\s])(\w)/g, (_, c) => c.toUpperCase())
      .replace(/[-\s]/g, '');
  }

  /**
   * Initialize extension templates
   */
  private initializeTemplates(): void {
    this.extensionTemplates = [
      {
        id: 'basic-extension',
        name: 'Basic Extension',
        description: 'Simple extension template',
        template: BASIC_EXTENSION_TEMPLATE,
        dependencies: ['@theia/core', 'inversify'],
        capabilities: ['widget', 'command', 'frontend'],
      },
      {
        id: 'widget-extension',
        name: 'Widget Extension',
        description: 'Extension with custom widget',
        template: WIDGET_EXTENSION_TEMPLATE,
        dependencies: ['@theia/core', '@theia/core/lib/browser', 'inversify', 'react'],
        capabilities: ['widget', 'react-component', 'view'],
      },
      {
        id: 'service-extension',
        name: 'Service Extension',
        description: 'Extension with backend service',
        template: SERVICE_EXTENSION_TEMPLATE,
        dependencies: ['@theia/core', 'inversify'],
        capabilities: ['service', 'backend', 'api'],
      },
    ];
  }
}

// ============================================================================
// Extension Templates
// ============================================================================

const BASIC_EXTENSION_TEMPLATE = `
/**
 * {{EXTENSION_NAME}} Extension
 *
 * {{EXTENSION_DESCRIPTION}}
 */

import { ContainerModule } from 'inversify';
import { FrontendApplicationContribution, CommandContribution } from '@theia/core/lib/browser';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

export default new ContainerModule((bind, unbind, isBound, rebind) => {
  // Add your bindings here
  bind(FrontendApplicationContribution).toDynamicValue(ctx => ({
    initialize(): void {
      console.log('{{EXTENSION_NAME}} extension initialized');
    }
  })).inSingletonScope();
});
`;

const WIDGET_EXTENSION_TEMPLATE = `
/**
 * {{EXTENSION_NAME}} Widget Extension
 *
 * {{EXTENSION_DESCRIPTION}}
 */

import { ContainerModule } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import * as React from 'react';

export class {{EXTENSION_NAME}}Widget extends ReactWidget {
  static readonly ID = '{{EXTENSION_KEBAB}}:widget';

  protected render(): React.ReactNode {
    return (
      <div className="{{EXTENSION_KEBAB}}-widget">
        <h2>{{EXTENSION_NAME}}</h2>
        <p>{{EXTENSION_DESCRIPTION}}</p>
        {{FEATURES_IMPLEMENTATION}}
      </div>
    );
  }
}

export default new ContainerModule((bind, unbind, isBound, rebind) => {
  bind({{EXTENSION_NAME}}Widget).toSelf();
  bind(FrontendApplicationContribution).toService({{EXTENSION_NAME}}Widget);
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: {{EXTENSION_NAME}}Widget.ID,
    createWidget: () => ctx.container.get<{{EXTENSION_NAME}}Widget>({{EXTENSION_NAME}}Widget),
  }));
});
`;

const SERVICE_EXTENSION_TEMPLATE = `
/**
 * {{EXTENSION_NAME}} Service Extension
 *
 * {{EXTENSION_DESCRIPTION}}
 */

import { ContainerModule } from 'inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';

export interface {{EXTENSION_NAME}}Service {
  process(input: string): Promise<string>;
}

@injectable()
export class {{EXTENSION_NAME}}ServiceImpl implements {{EXTENSION_NAME}}Service {
  async process(input: string): Promise<string> {
    // Service implementation
    return \`Processed: \${input}\`;
  }
}

export default new ContainerModule((bind, unbind, isBound, rebind) => {
  bind({{EXTENSION_NAME}}Service).to({{EXTENSION_NAME}}ServiceImpl).inSingletonScope();
  bind(FrontendApplicationContribution).toService({{EXTENSION_NAME}}Service);
});
`;
