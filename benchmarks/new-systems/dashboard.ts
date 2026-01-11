/**
 * Performance Dashboard Generator
 *
 * Aggregates benchmark results and generates visual performance reports.
 * Creates comparison charts and metrics summaries.
 */

import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

// ============================================================================
// TYPES
// ============================================================================

export interface BenchmarkSummary {
  system: string;
  benchmarkCount: number;
  passed: number;
  failed: number;
  avgLatency: number;
  minLatency: number;
  maxLatency: number;
  p95Latency: number;
  p99Latency: number;
  targetMet: boolean;
}

export interface SystemMetrics {
  system: string;
  systemType: string;
  targets: Record<string, number>;
  results: BenchmarkResult[];
  summary: BenchmarkSummary;
  recommendations: string[];
}

export interface BenchmarkResult {
  name: string;
  mean: number;
  standardDeviation: number;
  min: number;
  max: number;
  p50: number;
  p95: number;
  p99: number;
  samples: number;
  target?: number;
  passed?: boolean;
}

export interface PerformanceReport {
  generatedAt: string;
  systems: SystemMetrics[];
  overallSummary: {
    totalBenchmarks: number;
    totalPassed: number;
    totalFailed: number;
    passRate: number;
  };
  bottlenecks: string[];
  criticalRecommendations: string[];
}

// ============================================================================
// DASHBOARD GENERATOR
// ============================================================================

export class PerformanceDashboard {
  private results: Map<string, BenchmarkResult[]> = new Map();

  /**
   * Add benchmark results for a system
   */
  addResults(system: string, results: BenchmarkResult[]): void {
    this.results.set(system, results);
  }

  /**
   * Get all results
   */
  getAllResults(): Map<string, BenchmarkResult[]> {
    return this.results;
  }

  /**
   * Generate summary for a system
   */
  generateSystemSummary(system: string, results: BenchmarkResult[], targets: Record<string, number>): BenchmarkSummary {
    const benchmarkCount = results.length;
    let passed = 0;
    let failed = 0;

    for (const result of results) {
      let target = Infinity;
      for (const [key, value] of Object.entries(targets)) {
        if (result.name.toLowerCase().includes(key.toLowerCase()) ||
            result.name.toLowerCase().includes(key.replace(/([A-Z])/g, '_$1').toLowerCase())) {
          target = value;
          break;
        }
      }

      if (result.p95 <= target) {
        passed++;
      } else {
        failed++;
      }
    }

    const latencies = results.map(r => r.mean);
    const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const minLatency = Math.min(...latencies);
    const maxLatency = Math.max(...latencies);
    const p95Latency = this.percentile(latencies, 0.95);
    const p99Latency = this.percentile(latencies, 0.99);

    return {
      system,
      benchmarkCount,
      passed,
      failed,
      avgLatency,
      minLatency,
      maxLatency,
      p95Latency,
      p99Latency,
      targetMet: passed > failed,
    };
  }

  /**
   * Generate complete performance report
   */
  async generateReport(outputDir: string): Promise<PerformanceReport> {
    const systems: SystemMetrics[] = [];
    const allPassed: number[] = [];
    const allFailed: number[] = [];

    for (const [system, results] of this.results.entries()) {
      const targets = this.getTargetsForSystem(system);
      const summary = this.generateSystemSummary(system, results, targets);
      const recommendations = this.generateRecommendations(system, results, targets);

      systems.push({
        system,
        systemType: this.getSystemType(system),
        targets,
        results,
        summary,
        recommendations,
      });

      allPassed.push(summary.passed);
      allFailed.push(summary.failed);
    }

    const totalBenchmarks = systems.reduce((sum, s) => sum + s.summary.benchmarkCount, 0);
    const totalPassed = allPassed.reduce((a, b) => a + b, 0);
    const totalFailed = allFailed.reduce((a, b) => a + b, 0);

    const bottlenecks = this.identifyBottlenecks(systems);
    const criticalRecommendations = this.getCriticalRecommendations(systems);

    const report: PerformanceReport = {
      generatedAt: new Date().toISOString(),
      systems,
      overallSummary: {
        totalBenchmarks,
        totalPassed,
        totalFailed,
        passRate: totalPassed / totalBenchmarks,
      },
      bottlenecks,
      criticalRecommendations,
    };

    // Write reports
    await this.writeReports(report, outputDir);

    return report;
  }

  /**
   * Get targets for a system
   */
  private getTargetsForSystem(system: string): Record<string, number> {
    const targets: Record<string, Record<string, number>> = {
      'flecs-ecs': {
        'entity creation': 0.1,
        'entity destruction': 0.05,
        'query': 1.0,
        'system execution': 8.0,
        'frame time': 8.0,
        'component': 0.01,
      },
      'langgraph': {
        'simple workflow': 100,
        'node execution': 50,
        'router': 5,
        'multi-agent': 150,
        'complex workflow': 200,
        'state': 20,
      },
      'lora-training': {
        'data preparation': 100,
        'dataset validation': 50,
        'job creation': 200,
        'status check': 100,
        'caption': 1,
      },
      'preference-learning': {
        'interest vector': 50,
        'weight calculation': 10,
        'ranking': 100,
        'similarity': 50,
        'aggregation': 200,
        'high-weight': 30,
      },
      'asset-generation': {
        'create': 100,
        'status': 50,
        'result': 200,
        'batch': 500,
        'cancel': 50,
        'process': 50,
      },
    };

    return targets[system] || {};
  }

  /**
   * Get system type
   */
  private getSystemType(system: string): string {
    const types: Record<string, string> = {
      'flecs-ecs': 'Real-time Simulation',
      'langgraph': 'Workflow Orchestration',
      'lora-training': 'ML Training Pipeline',
      'preference-learning': 'Personalization',
      'asset-generation': 'Generative AI',
    };
    return types[system] || 'Unknown';
  }

  /**
   * Generate recommendations for a system
   */
  private generateRecommendations(
    system: string,
    results: BenchmarkResult[],
    targets: Record<string, number>
  ): string[] {
    const recommendations: string[] = [];

    const failedResults = results.filter(r => {
      let target = Infinity;
      for (const [key, value] of Object.entries(targets)) {
        if (r.name.toLowerCase().includes(key.toLowerCase())) {
          target = value;
          break;
        }
      }
      return r.p95 > target;
    });

    for (const result of failedResults) {
      let target = Infinity;
      let targetKey = '';
      for (const [key, value] of Object.entries(targets)) {
        if (result.name.toLowerCase().includes(key.toLowerCase())) {
          target = value;
          targetKey = key;
          break;
        }
      }

      if (target !== Infinity) {
        const ratio = (result.p95 / target).toFixed(1);
        recommendations.push(`${result.name}: ${ratio}x slower than target (${result.p95.toFixed(1)}ms vs ${target}ms)`);
      }
    }

    // System-specific recommendations
    if (system === 'flecs-ecs') {
      if (failedResults.some(r => r.name.includes('query'))) {
        recommendations.push('Consider using archetype-based storage for faster queries');
      }
      if (failedResults.some(r => r.name.includes('frame time'))) {
        recommendations.push('Use multithreading for parallel system execution');
      }
    } else if (system === 'langgraph') {
      if (failedResults.some(r => r.name.includes('multi-agent'))) {
        recommendations.push('Implement agent pooling for faster multi-agent coordination');
      }
      if (failedResults.some(r => r.name.includes('state'))) {
        recommendations.push('Use in-memory caching for frequently accessed workflow states');
      }
    } else if (system === 'lora-training') {
      if (failedResults.some(r => r.name.includes('data preparation'))) {
        recommendations.push('Cache prepared datasets to avoid repeated processing');
      }
    } else if (system === 'preference-learning') {
      if (failedResults.some(r => r.name.includes('similarity'))) {
        recommendations.push('Implement vector indexing (HNSW) for faster similarity search');
      }
      if (failedResults.some(r => r.name.includes('aggregation'))) {
        recommendations.push('Use incremental aggregation instead of full recalculation');
      }
    } else if (system === 'asset-generation') {
      if (failedResults.some(r => r.name.includes('batch'))) {
        recommendations.push('Process batch requests in parallel using worker queues');
      }
    }

    return recommendations;
  }

  /**
   * Identify performance bottlenecks
   */
  private identifyBottlenecks(systems: SystemMetrics[]): string[] {
    const bottlenecks: string[] = [];

    for (const system of systems) {
      if (system.summary.passed < system.summary.failed) {
        bottlenecks.push(`${system.system} (${system.systemType}): Critical performance issues detected`);
      }

      // Find slowest benchmarks
      const sorted = [...system.results].sort((a, b) => b.p95 - a.p95);
      const slowest = sorted.slice(0, 3);

      for (const result of slowest) {
        let target = Infinity;
        for (const [key, value] of Object.entries(system.targets)) {
          if (result.name.toLowerCase().includes(key.toLowerCase())) {
            target = value;
            break;
          }
        }

        if (target !== Infinity && result.p95 > target * 2) {
          bottlenecks.push(`${system.system}: ${result.name} is ${(result.p95 / target).toFixed(1)}x slower than target`);
        }
      }
    }

    return bottlenecks;
  }

  /**
   * Get critical recommendations
   */
  private getCriticalRecommendations(systems: SystemMetrics[]): string[] {
    const critical: string[] = [];

    // Common patterns
    const allRecommendations = systems.flatMap(s => s.recommendations);
    const recommendationCounts = new Map<string, number>();

    for (const rec of allRecommendations) {
      const key = rec.split(':')[0];
      recommendationCounts.set(key, (recommendationCounts.get(key) || 0) + 1);
    }

    // Find recommendations that appear multiple times
    for (const [rec, count] of recommendationCounts.entries()) {
      if (count >= 2) {
        critical.push(`PRIORITY: ${rec} (affects ${count} systems)`);
      }
    }

    return critical;
  }

  /**
   * Calculate percentile
   */
  private percentile(values: number[], p: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;

    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  /**
   * Write report files
   */
  private async writeReports(report: PerformanceReport, outputDir: string): Promise<void> {
    await mkdir(outputDir, { recursive: true });

    // Write JSON report
    await writeFile(
      join(outputDir, 'performance-report.json'),
      JSON.stringify(report, null, 2),
      'utf-8'
    );

    // Write Markdown report
    const markdown = this.generateMarkdownReport(report);
    await writeFile(
      join(outputDir, 'performance-report.md'),
      markdown,
      'utf-8'
    );

    // Write HTML dashboard
    const html = this.generateHTMLDashboard(report);
    await writeFile(
      join(outputDir, 'performance-dashboard.html'),
      html,
      'utf-8'
    );

    // Write CSV summary
    const csv = this.generateCSVSummary(report);
    await writeFile(
      join(outputDir, 'performance-summary.csv'),
      csv,
      'utf-8'
    );
  }

  /**
   * Generate Markdown report
   */
  private generateMarkdownReport(report: PerformanceReport): string {
    let md = '# Performance Benchmark Report\n\n';
    md += `Generated: ${new Date(report.generatedAt).toLocaleString()}\n\n`;

    // Overall Summary
    md += '## Overall Summary\n\n';
    md += '| Metric | Value |\n';
    md += '|--------|-------|\n';
    md += `| Total Benchmarks | ${report.overallSummary.totalBenchmarks} |\n`;
    md += `| Passed | ${report.overallSummary.totalPassed} |\n`;
    md += `| Failed | ${report.overallSummary.totalFailed} |\n`;
    md += `| Pass Rate | ${(report.overallSummary.passRate * 100).toFixed(1)}% |\n\n`;

    // System Summaries
    md += '## System Performance\n\n';

    for (const system of report.systems) {
      const status = system.summary.targetMet ? '✅' : '❌';
      md += `### ${status} ${system.system} (${system.systemType})\n\n`;
      md += '| Metric | Value |\n';
      md += '|--------|-------|\n';
      md += `| Benchmarks | ${system.summary.benchmarkCount} |\n`;
      md += `| Passed | ${system.summary.passed} |\n`;
      md += `| Failed | ${system.summary.failed} |\n`;
      md += `| Avg Latency | ${system.summary.avgLatency.toFixed(2)}ms |\n`;
      md += `| Min Latency | ${system.summary.minLatency.toFixed(2)}ms |\n`;
      md += `| Max Latency | ${system.summary.maxLatency.toFixed(2)}ms |\n`;
      md += `| P95 Latency | ${system.summary.p95Latency.toFixed(2)}ms |\n`;
      md += `| P99 Latency | ${system.summary.p99Latency.toFixed(2)}ms |\n\n`;

      if (system.recommendations.length > 0) {
        md += '**Recommendations:**\n\n';
        for (const rec of system.recommendations) {
          md += `- ${rec}\n`;
        }
        md += '\n';
      }
    }

    // Bottlenecks
    if (report.bottlenecks.length > 0) {
      md += '## Performance Bottlenecks\n\n';
      for (const bottleneck of report.bottlenecks) {
        md += `- ${bottleneck}\n`;
      }
      md += '\n';
    }

    // Critical Recommendations
    if (report.criticalRecommendations.length > 0) {
      md += '## Critical Recommendations\n\n';
      for (const rec of report.criticalRecommendations) {
        md += `- ${rec}\n`;
      }
      md += '\n';
    }

    return md;
  }

  /**
   * Generate HTML dashboard
   */
  private generateHTMLDashboard(report: PerformanceReport): string {
    const styles = `
      <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1400px; margin: 0 auto; }
        h1 { color: #333; border-bottom: 3px solid #4CAF50; padding-bottom: 10px; }
        h2 { color: #555; margin-top: 30px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .summary-card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .summary-card h3 { margin: 0 0 10px 0; color: #666; font-size: 14px; text-transform: uppercase; }
        .summary-card .value { font-size: 32px; font-weight: bold; color: #333; }
        .summary-card.pass .value { color: #4CAF50; }
        .summary-card.fail .value { color: #f44336; }
        .system-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(400px, 1fr)); gap: 20px; }
        .system-card { background: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); overflow: hidden; }
        .system-card.pass { border-left: 4px solid #4CAF50; }
        .system-card.fail { border-left: 4px solid #f44336; }
        .system-header { padding: 15px 20px; background: #f9f9f9; border-bottom: 1px solid #eee; }
        .system-header h3 { margin: 0; }
        .system-type { font-size: 12px; color: #888; }
        .system-body { padding: 20px; }
        .metric { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
        .metric:last-child { border-bottom: none; }
        .metric-name { color: #666; }
        .metric-value { font-weight: 500; }
        .recommendations { background: #fff3cd; padding: 15px; border-radius: 4px; margin-top: 15px; }
        .recommendations h4 { margin: 0 0 10px 0; color: #856404; }
        .recommendations ul { margin: 0; padding-left: 20px; }
        .recommendations li { margin: 5px 0; color: #856404; }
        .bottlenecks { background: #f8d7da; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .bottlenecks h3 { margin: 0 0 15px 0; color: #721c24; }
        .bottlenecks ul { margin: 0; padding-left: 20px; }
        .bottlenecks li { color: #721c24; margin: 8px 0; }
        .chart-container { margin: 30px 0; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .bar-chart { display: flex; flex-direction: column; gap: 15px; }
        .bar-item { display: flex; align-items: center; gap: 15px; }
        .bar-label { width: 150px; font-size: 12px; color: #666; text-align: right; }
        .bar-track { flex: 1; height: 30px; background: #f0f0f0; border-radius: 4px; overflow: hidden; position: relative; }
        .bar-fill { height: 100%; transition: width 0.3s; display: flex; align-items: center; padding-left: 10px; color: white; font-size: 12px; font-weight: 500; }
        .bar-fill.pass { background: linear-gradient(90deg, #4CAF50, #66BB6A); }
        .bar-fill.fail { background: linear-gradient(90deg, #f44336, #EF5350); }
        .bar-value { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 11px; color: #666; }
      </style>
    `;

    const summaryCards = `
      <div class="summary">
        <div class="summary-card">
          <h3>Total Benchmarks</h3>
          <div class="value">${report.overallSummary.totalBenchmarks}</div>
        </div>
        <div class="summary-card pass">
          <h3>Passed</h3>
          <div class="value">${report.overallSummary.totalPassed}</div>
        </div>
        <div class="summary-card fail">
          <h3>Failed</h3>
          <div class="value">${report.overallSummary.totalFailed}</div>
        </div>
        <div class="summary-card ${report.overallSummary.passRate >= 0.8 ? 'pass' : 'fail'}">
          <h3>Pass Rate</h3>
          <div class="value">${(report.overallSummary.passRate * 100).toFixed(1)}%</div>
        </div>
      </div>
    `;

    const systemCards = report.systems.map(system => {
      const statusClass = system.summary.targetMet ? 'pass' : 'fail';
      const statusIcon = system.summary.targetMet ? '✅' : '❌';

      return `
        <div class="system-card ${statusClass}">
          <div class="system-header">
            <h3>${statusIcon} ${system.system}</h3>
            <div class="system-type">${system.systemType}</div>
          </div>
          <div class="system-body">
            <div class="metric"><span class="metric-name">Benchmarks</span><span class="metric-value">${system.summary.benchmarkCount}</span></div>
            <div class="metric"><span class="metric-name">Passed</span><span class="metric-value">${system.summary.passed}</span></div>
            <div class="metric"><span class="metric-name">Failed</span><span class="metric-value">${system.summary.failed}</span></div>
            <div class="metric"><span class="metric-name">Avg Latency</span><span class="metric-value">${system.summary.avgLatency.toFixed(2)}ms</span></div>
            <div class="metric"><span class="metric-name">P95 Latency</span><span class="metric-value">${system.summary.p95Latency.toFixed(2)}ms</span></div>
            <div class="metric"><span class="metric-name">P99 Latency</span><span class="metric-value">${system.summary.p99Latency.toFixed(2)}ms</span></div>
            ${system.recommendations.length > 0 ? `
              <div class="recommendations">
                <h4>Recommendations</h4>
                <ul>
                  ${system.recommendations.map(r => `<li>${r}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('\n');

    const bottlenecksSection = report.bottlenecks.length > 0 ? `
      <div class="bottlenecks">
        <h3>Performance Bottlenecks</h3>
        <ul>
          ${report.bottlenecks.map(b => `<li>${b}</li>`).join('')}
        </ul>
      </div>
    ` : '';

    const chartSection = `
      <div class="chart-container">
        <h2>Performance Comparison (P95 Latency)</h2>
        <div class="bar-chart">
          ${report.systems.map(system => {
            const statusClass = system.summary.targetMet ? 'pass' : 'fail';
            const width = Math.min(100, (system.summary.p95Latency / 200) * 100);
            return `
              <div class="bar-item">
                <div class="bar-label">${system.system}</div>
                <div class="bar-track">
                  <div class="bar-fill ${statusClass}" style="width: ${width}%">
                    ${width > 20 ? system.summary.p95Latency.toFixed(1) + 'ms' : ''}
                  </div>
                  ${width <= 20 ? `<span class="bar-value">${system.summary.p95Latency.toFixed(1)}ms</span>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SuperInstance.AI Performance Dashboard</title>
  ${styles}
</head>
<body>
  <div class="container">
    <h1>SuperInstance.AI Performance Dashboard</h1>
    <p style="color: #666; margin-top: -10px;">
      Generated: ${new Date(report.generatedAt).toLocaleString()}
    </p>

    ${summaryCards}

    ${chartSection}

    <h2>System Performance Details</h2>
    <div class="system-grid">
      ${systemCards}
    </div>

    ${bottlenecksSection}

    ${report.criticalRecommendations.length > 0 ? `
      <div class="recommendations" style="margin: 20px 0;">
        <h3 style="color: #856404; margin-top: 0;">Critical Recommendations</h3>
        <ul>
          ${report.criticalRecommendations.map(r => `<li>${r}</li>`).join('')}
        </ul>
      </div>
    ` : ''}
  </div>
</body>
</html>`;
  }

  /**
   * Generate CSV summary
   */
  private generateCSVSummary(report: PerformanceReport): string {
    let csv = 'System,Type,Benchmarks,Passed,Failed,Avg Latency,P95 Latency,P99 Latency,Status\n';

    for (const system of report.systems) {
      csv += [
        system.system,
        system.systemType,
        system.summary.benchmarkCount,
        system.summary.passed,
        system.summary.failed,
        system.summary.avgLatency.toFixed(2),
        system.summary.p95Latency.toFixed(2),
        system.summary.p99Latency.toFixed(2),
        system.summary.targetMet ? 'PASS' : 'FAIL',
      ].join(',') + '\n';
    }

    return csv;
  }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate mock benchmark results for testing
 */
export function generateMockResults(system: string, count: number): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];

  const baseLatencies: Record<string, number> = {
    'flecs-ecs': 5,
    'langgraph': 75,
    'lora-training': 50,
    'preference-learning': 30,
    'asset-generation': 80,
  };

  const baseLatency = baseLatencies[system] || 50;

  for (let i = 0; i < count; i++) {
    const variance = 0.3; // 30% variance
    const mean = baseLatency * (1 + (Math.random() - 0.5) * variance);
    const stdDev = mean * 0.15;

    results.push({
      name: `${system} benchmark ${i + 1}`,
      mean,
      standardDeviation: stdDev,
      min: mean * 0.5,
      max: mean * 2,
      p50: mean * 0.9,
      p95: mean * 1.5,
      p99: mean * 1.8,
      samples: 100 + Math.floor(Math.random() * 100),
    });
  }

  return results;
}

/**
 * Compare two sets of benchmark results
 */
export function compareBenchmarkResults(
  baseline: Map<string, BenchmarkResult[]>,
  current: Map<string, BenchmarkResult[]>
): {
  system: string;
  improvements: string[];
  regressions: string[];
  unchanged: string[];
}[] {
  const comparisons: {
    system: string;
    improvements: string[];
    regressions: string[];
    unchanged: string[];
  }[] = [];

  for (const [system, currentResults] of current.entries()) {
    const baselineResults = baseline.get(system);
    if (!baselineResults) continue;

    const improvements: string[] = [];
    const regressions: string[] = [];
    const unchanged: string[] = [];

    for (const currentResult of currentResults) {
      const baselineResult = baselineResults.find(r => r.name === currentResult.name);
      if (!baselineResult) continue;

      const threshold = 0.1; // 10% threshold
      const ratio = currentResult.p95 / baselineResult.p95;

      if (ratio < 1 - threshold) {
        improvements.push(`${currentResult.name}: ${(1 - ratio).toFixed(1)}x faster`);
      } else if (ratio > 1 + threshold) {
        regressions.push(`${currentResult.name}: ${ratio.toFixed(1)}x slower`);
      } else {
        unchanged.push(currentResult.name);
      }
    }

    comparisons.push({
      system,
      improvements,
      regressions,
      unchanged,
    });
  }

  return comparisons;
}
