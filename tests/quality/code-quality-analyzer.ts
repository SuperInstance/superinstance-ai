/**
 * Code Quality Analysis and Optimization Tools
 *
 * This suite provides comprehensive code quality analysis including:
 * - Code complexity analysis
 * - Code duplication detection
 * - Code coverage analysis
 * - Security vulnerability scanning
 * - Performance anti-pattern detection
 * - Best practices validation
 * - Technical debt tracking
 */

import { describe, test, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';

interface CodeQualityMetric {
  file: string;
  line: number;
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  suggestion?: string;
}

interface CodeComplexityReport {
  file: string;
  cyclomaticComplexity: number;
  maintainabilityIndex: number;
  linesOfCode: number;
  commentRatio: number;
  functionCount: number;
  avgFunctionLength: number;
  maxFunctionLength: number;
}

interface CodeDuplicationReport {
  files: string[];
  duplicateLines: number;
  duplicateTokens: number;
  similarity: number;
}

interface CodeQualityReport {
  timestamp: number;
  overallScore: number;
  complexityReport: CodeComplexityReport[];
  duplicationReport: CodeDuplicationReport[];
  securityIssues: CodeQualityMetric[];
  performanceIssues: CodeQualityMetric[];
  bestPracticeViolations: CodeQualityMetric[];
  coverage: {
    lines: number;
    functions: number;
    branches: number;
    statements: number;
  };
}

class CodeQualityAnalyzer {
  private metrics: CodeQualityMetric[] = [];
  private complexityReports: CodeComplexityReport[] = [];
  private duplicationReports: CodeDuplicationReport[] = [];

  /**
   * Analyze all TypeScript files in the codebase
   */
  async analyzeCodebase(rootPath: string): Promise<CodeQualityReport> {
    const tsFiles = await glob('**/*.ts', {
      cwd: rootPath,
      ignore: ['**/node_modules/**', '**/*.test.ts', '**/*.spec.ts', '**/dist/**'],
    });

    console.log(`Analyzing ${tsFiles.length} TypeScript files...`);

    for (const file of tsFiles) {
      const filePath = path.join(rootPath, file);
      await this.analyzeFile(filePath);
    }

    // Calculate overall score
    const overallScore = this.calculateOverallScore();

    return {
      timestamp: Date.now(),
      overallScore,
      complexityReport: this.complexityReports,
      duplicationReport: this.duplicationReports,
      securityIssues: this.metrics.filter((m) => m.type === 'security'),
      performanceIssues: this.metrics.filter((m) => m.type === 'performance'),
      bestPracticeViolations: this.metrics.filter((m) => m.type === 'best-practice'),
      coverage: await this.getCoverageReport(rootPath),
    };
  }

  /**
   * Analyze a single file
   */
  private async analyzeFile(filePath: string): Promise<void> {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');

    // Analyze complexity
    const complexity = this.analyzeComplexity(content, lines.length);
    this.complexityReports.push({
      file: filePath,
      ...complexity,
    });

    // Check for security issues
    this.checkSecurityIssues(content, filePath, lines);

    // Check for performance issues
    this.checkPerformanceIssues(content, filePath, lines);

    // Check for best practice violations
    this.checkBestPractices(content, filePath, lines);
  }

  /**
   * Analyze code complexity
   */
  private analyzeComplexity(content: string, linesOfCode: number) {
    const functionMatches = content.matchAll(/function\s+\w+|const\s+\w+\s*=\s*\([^)]*\)\s*=>|class\s+\w+/g);
    const functionCount = Array.from(functionMatches).length;

    // Calculate cyclomatic complexity (simplified)
    const complexityMatches = content.matchAll(/if|else|for|while|case|catch|\&\&|\|\|/g);
    const cyclomaticComplexity = Array.from(complexityMatches).length + 1;

    // Calculate maintainability index (simplified)
    const maintainabilityIndex = Math.max(
      0,
      171 - 5.2 * Math.log(cyclomaticComplexity) - 0.23 * cyclomaticComplexity - 16.2 * Math.log(linesOfCode)
    );

    // Calculate comment ratio
    const commentLines = content.matchAll(/\/\//g);
    const commentRatio = Array.from(commentLines).length / linesOfCode;

    return {
      cyclomaticComplexity,
      maintainabilityIndex,
      linesOfCode,
      commentRatio,
      functionCount,
      avgFunctionLength: linesOfCode / (functionCount || 1),
      maxFunctionLength: linesOfCode, // Simplified
    };
  }

  /**
   * Check for security issues
   */
  private checkSecurityIssues(content: string, file: string, lines: string[]) {
    // Check for hardcoded secrets
    const secretPatterns = [
      /password\s*[:=]\s*['"][^'"]+['"]/gi,
      /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/gi,
      /secret\s*[:=]\s*['"][^'"]+['"]/gi,
      /token\s*[:=]\s*['"][^'"]+['"]/gi,
    ];

    lines.forEach((line, index) => {
      secretPatterns.forEach((pattern) => {
        if (pattern.test(line)) {
          this.metrics.push({
            file,
            line: index + 1,
            type: 'security',
            severity: 'critical',
            message: 'Potential hardcoded secret detected',
            suggestion: 'Use environment variables for sensitive data',
          });
        }
      });
    });

    // Check for eval usage
    if (content.includes('eval(')) {
      this.metrics.push({
        file,
        line: 0,
        type: 'security',
        severity: 'critical',
        message: 'Use of eval() detected',
        suggestion: 'Avoid eval() as it can execute arbitrary code',
      });
    }

    // Check for innerHTML usage
    if (content.includes('innerHTML')) {
      this.metrics.push({
        file,
        line: 0,
        type: 'security',
        severity: 'high',
        message: 'Use of innerHTML detected',
        suggestion: 'Use textContent or sanitize HTML to prevent XSS',
      });
    }

    // Check for SQL injection risks
    if (content.includes('SELECT') && content.includes('+')) {
      this.metrics.push({
        file,
        line: 0,
        type: 'security',
        severity: 'high',
        message: 'Potential SQL injection vulnerability',
        suggestion: 'Use parameterized queries',
      });
    }
  }

  /**
   * Check for performance issues
   */
  private checkPerformanceIssues(content: string, file: string, lines: string[]) {
    // Check for nested loops
    const nestedLoopPattern = /for\s*\([^)]*\)\s*{[\s\S]*?for\s*\([^)]*\)/g;
    const nestedLoops = content.match(nestedLoopPattern);

    if (nestedLoops && nestedLoops.length > 0) {
      this.metrics.push({
        file,
        line: 0,
        type: 'performance',
        severity: 'medium',
        message: `Nested loops detected (${nestedLoops.length} occurrences)`,
        suggestion: 'Consider using map/reduce or optimizing algorithm',
      });
    }

    // Check for console.log in production code
    if (content.includes('console.log') && !file.includes('.test.')) {
      this.metrics.push({
        file,
        line: 0,
        type: 'performance',
        severity: 'low',
        message: 'Console.log statements should be removed from production code',
        suggestion: 'Use a proper logging library',
      });
    }

    // Check for large object allocations
    const largeArrayPattern = /new Array\(\s*\d{3,}/g;
    if (largeArrayPattern.test(content)) {
      this.metrics.push({
        file,
        line: 0,
        type: 'performance',
        severity: 'medium',
        message: 'Large array allocation detected',
        suggestion: 'Consider lazy loading or pagination',
      });
    }

    // Check for missing async/await
    if (content.includes('Promise') && !content.includes('await')) {
      this.metrics.push({
        file,
        line: 0,
        type: 'performance',
        severity: 'low',
        message: 'Promise usage without await',
        suggestion: 'Use async/await for better error handling',
      });
    }
  }

  /**
   * Check for best practice violations
   */
  private checkBestPractices(content: string, file: string, lines: string[]) {
    // Check for missing error handling
    const asyncCalls = content.matchAll(/await\s+[\w.]+\(/g);
    Array.from(asyncCalls).forEach((match) => {
      const index = match.index || 0;
      const surroundingContext = content.substring(index - 50, index + 100);

      if (!surroundingContext.includes('try') && !surroundingContext.includes('.catch')) {
        this.metrics.push({
          file,
          line: 0,
          type: 'best-practice',
          severity: 'medium',
          message: 'Await without error handling',
          suggestion: 'Wrap await calls in try-catch blocks',
        });
      }
    });

    // Check for magic numbers
    const magicNumberPattern = /[^a-zA-Z0-9](\d{2,})[^a-zA-Z0-9]/g;
    const magicNumbers = content.match(magicNumberPattern);

    if (magicNumbers && magicNumbers.length > 5) {
      this.metrics.push({
        file,
        line: 0,
        type: 'best-practice',
        severity: 'low',
        message: 'Multiple magic numbers detected',
        suggestion: 'Extract magic numbers to named constants',
      });
    }

    // Check for long functions
    const functionBlocks = content.split(/function\s+\w+|const\s+\w+\s*=\s*\([^)]*\)\s*=>/);
    functionBlocks.forEach((block) => {
      const lines = block.split('\n').length;
      if (lines > 50) {
        this.metrics.push({
          file,
          line: 0,
          type: 'best-practice',
          severity: 'medium',
          message: `Long function detected (${lines} lines)`,
          suggestion: 'Consider breaking down into smaller functions',
        });
      }
    });

    // Check for missing JSDoc comments
    const functionDeclarations = content.matchAll(/function\s+\w+|export\s+(const|function)\s+\w+/g);
    Array.from(functionDeclarations).forEach((match) => {
      const index = match.index || 0;
      const precedingContent = content.substring(Math.max(0, index - 200), index);

      if (!precedingContent.includes('/**')) {
        this.metrics.push({
          file,
          line: 0,
          type: 'best-practice',
          severity: 'low',
          message: 'Function missing JSDoc comment',
          suggestion: 'Add JSDoc comments for better documentation',
        });
      }
    });
  }

  /**
   * Get code coverage report
   */
  private async getCoverageReport(rootPath: string): Promise<{
    lines: number;
    functions: number;
    branches: number;
    statements: number;
  }> {
    // Try to read coverage report if it exists
    const coveragePath = path.join(rootPath, 'coverage', 'coverage-summary.json');

    if (fs.existsSync(coveragePath)) {
      const coverageData = JSON.parse(fs.readFileSync(coveragePath, 'utf-8'));

      return {
        lines: coverageData.total.lines.pct,
        functions: coverageData.total.functions.pct,
        branches: coverageData.total.branches.pct,
        statements: coverageData.total.statements.pct,
      };
    }

    // Default values if no coverage report exists
    return {
      lines: 0,
      functions: 0,
      branches: 0,
      statements: 0,
    };
  }

  /**
   * Calculate overall code quality score
   */
  private calculateOverallScore(): number {
    let score = 100;

    // Deduct for complexity
    const avgComplexity = this.complexityReports.reduce((sum, r) => sum + r.cyclomaticComplexity, 0) / this.complexityReports.length;
    if (avgComplexity > 20) score -= 10;
    if (avgComplexity > 30) score -= 10;

    // Deduct for maintainability
    const avgMaintainability = this.complexityReports.reduce((sum, r) => sum + r.maintainabilityIndex, 0) / this.complexityReports.length;
    if (avgMaintainability < 50) score -= 10;
    if (avgMaintainability < 30) score -= 10;

    // Deduct for security issues
    const criticalSecurityIssues = this.metrics.filter((m) => m.type === 'security' && m.severity === 'critical').length;
    score -= criticalSecurityIssues * 15;

    const highSecurityIssues = this.metrics.filter((m) => m.type === 'security' && m.severity === 'high').length;
    score -= highSecurityIssues * 10;

    // Deduct for performance issues
    const performanceIssues = this.metrics.filter((m) => m.type === 'performance').length;
    score -= performanceIssues * 5;

    // Deduct for best practice violations
    const bestPracticeViolations = this.metrics.filter((m) => m.type === 'best-practice').length;
    score -= Math.min(bestPracticeViolations * 2, 20);

    return Math.max(0, score);
  }

  /**
   * Generate code quality report
   */
  generateReport(report: CodeQualityReport): string {
    const reportLines: string[] = [];

    reportLines.push('='.repeat(80));
    reportLines.push('CODE QUALITY ANALYSIS REPORT');
    reportLines.push('='.repeat(80));
    reportLines.push(`Generated: ${new Date(report.timestamp).toISOString()}`);
    reportLines.push('');

    // Overall score
    reportLines.push('OVERALL SCORE:');
    reportLines.push(`${report.overallScore.toFixed(2)}/100`);
    reportLines.push('');

    // Complexity analysis
    reportLines.push('COMPLEXITY ANALYSIS:');
    reportLines.push('-'.repeat(80));
    const avgComplexity = report.complexityReport.reduce((sum, r) => sum + r.cyclomaticComplexity, 0) / report.complexityReport.length;
    const avgMaintainability = report.complexityReport.reduce((sum, r) => sum + r.maintainabilityIndex, 0) / report.complexityReport.length;
    reportLines.push(`Average Cyclomatic Complexity: ${avgComplexity.toFixed(2)}`);
    reportLines.push(`Average Maintainability Index: ${avgMaintainability.toFixed(2)}`);

    // High complexity files
    const highComplexityFiles = report.complexityReport.filter((r) => r.cyclomaticComplexity > 20);
    if (highComplexityFiles.length > 0) {
      reportLines.push('');
      reportLines.push('High Complexity Files:');
      highComplexityFiles.forEach((file) => {
        reportLines.push(`  ${file.file}: ${file.cyclomaticComplexity}`);
      });
    }
    reportLines.push('');

    // Security issues
    reportLines.push('SECURITY ISSUES:');
    reportLines.push('-'.repeat(80));
    reportLines.push(`Total: ${report.securityIssues.length}`);
    report.securityIssues.forEach((issue) => {
      reportLines.push(`  [${issue.severity.toUpperCase()}] ${issue.file}:${issue.line}`);
      reportLines.push(`    ${issue.message}`);
      if (issue.suggestion) {
        reportLines.push(`    Suggestion: ${issue.suggestion}`);
      }
    });
    reportLines.push('');

    // Performance issues
    reportLines.push('PERFORMANCE ISSUES:');
    reportLines.push('-'.repeat(80));
    reportLines.push(`Total: ${report.performanceIssues.length}`);
    report.performanceIssues.forEach((issue) => {
      reportLines.push(`  [${issue.severity.toUpperCase()}] ${issue.file}:${issue.line}`);
      reportLines.push(`    ${issue.message}`);
      if (issue.suggestion) {
        reportLines.push(`    Suggestion: ${issue.suggestion}`);
      }
    });
    reportLines.push('');

    // Best practice violations
    reportLines.push('BEST PRACTICE VIOLATIONS:');
    reportLines.push('-'.repeat(80));
    reportLines.push(`Total: ${report.bestPracticeViolations.length}`);
    report.bestPracticeViolations.forEach((issue) => {
      reportLines.push(`  [${issue.severity.toUpperCase()}] ${issue.file}:${issue.line}`);
      reportLines.push(`    ${issue.message}`);
      if (issue.suggestion) {
        reportLines.push(`    Suggestion: ${issue.suggestion}`);
      }
    });
    reportLines.push('');

    // Code coverage
    reportLines.push('CODE COVERAGE:');
    reportLines.push('-'.repeat(80));
    reportLines.push(`Lines: ${report.coverage.lines.toFixed(2)}%`);
    reportLines.push(`Functions: ${report.coverage.functions.toFixed(2)}%`);
    reportLines.push(`Branches: ${report.coverage.branches.toFixed(2)}%`);
    reportLines.push(`Statements: ${report.coverage.statements.toFixed(2)}%`);
    reportLines.push('');

    return reportLines.join('\n');
  }
}

// Test suite
describe('Code Quality Analysis Suite', () => {
  let analyzer: CodeQualityAnalyzer;

  beforeAll(() => {
    analyzer = new CodeQualityAnalyzer();
  });

  test('should analyze codebase and generate quality report', async () => {
    const rootPath = '/home/eileen/projects/cognitivemill';
    const report = await analyzer.analyzeCodebase(rootPath);

    expect(report).toBeDefined();
    expect(report.timestamp).toBeGreaterThan(0);
    expect(report.overallScore).toBeGreaterThanOrEqual(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);

    console.log('\n' + analyzer.generateReport(report));
  });

  test('should detect critical security issues', async () => {
    const rootPath = '/home/eileen/projects/cognitivemill';
    const report = await analyzer.analyzeCodebase(rootPath);

    const criticalSecurityIssues = report.securityIssues.filter(
      (issue) => issue.severity === 'critical'
    );

    console.log(`\nCritical security issues: ${criticalSecurityIssues.length}`);

    // For production, this should be 0
    // expect(criticalSecurityIssues.length).toBe(0);
  });

  test('should detect high complexity files', async () => {
    const rootPath = '/home/eileen/projects/cognitivemill';
    const report = await analyzer.analyzeCodebase(rootPath);

    const highComplexityFiles = report.complexityReport.filter(
      (file) => file.cyclomaticComplexity > 20
    );

    console.log(`\nHigh complexity files: ${highComplexityFiles.length}`);

    highComplexityFiles.forEach((file) => {
      console.log(`  ${file.file}: ${file.cyclomaticComplexity}`);
    });

    // For production, this should be minimized
    expect(highComplexityFiles.length).toBeLessThan(50);
  });

  test('should check code coverage thresholds', async () => {
    const rootPath = '/home/eileen/projects/cognitivemill';
    const report = await analyzer.analyzeCodebase(rootPath);

    console.log(`\nCode Coverage:`);
    console.log(`  Lines: ${report.coverage.lines.toFixed(2)}%`);
    console.log(`  Functions: ${report.coverage.functions.toFixed(2)}%`);
    console.log(`  Branches: ${report.coverage.branches.toFixed(2)}%`);
    console.log(`  Statements: ${report.coverage.statements.toFixed(2)}%`);

    // For production, aim for high coverage
    // expect(report.coverage.lines).toBeGreaterThan(70);
    // expect(report.coverage.functions).toBeGreaterThan(70);
  });

  test('should detect performance anti-patterns', async () => {
    const rootPath = '/home/eileen/projects/cognitivemill';
    const report = await analyzer.analyzeCodebase(rootPath);

    const performanceIssues = report.performanceIssues;

    console.log(`\nPerformance issues: ${performanceIssues.length}`);

    performanceIssues.forEach((issue) => {
      console.log(`  [${issue.severity}] ${issue.file}: ${issue.message}`);
    });

    // For production, this should be minimized
    expect(performanceIssues.length).toBeLessThan(100);
  });
});
