#!/usr/bin/env node
/**
 * Benchmark Report Generator
 *
 * Generates comprehensive performance reports from benchmark results.
 * Supports HTML, Markdown, and JSON output formats.
 *
 * Usage:
 *   npx tsx scripts/benchmark/report.ts <results-file>
 *   npx tsx scripts/benchmark/report.ts latest-workers.json --format html
 *   npx tsx scripts/benchmark/report.ts latest-all.json --format markdown --output report.md
 */

import { readFileSync, existsSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '../..');
const RESULTS_DIR = join(ROOT_DIR, 'benchmark-results');

interface BenchmarkMetric {
  name: string;
  mean: number;
  min: number;
  max: number;
  p95: number;
  p99: number;
  samples: number;
}

interface BenchmarkFileResult {
  name: string;
  category: string;
  status: 'passed' | 'failed';
  duration: number;
  metrics?: BenchmarkMetric[];
}

interface BenchmarkRun {
  timestamp: string;
  category: string;
  results: BenchmarkFileResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
}

interface PerformanceTarget {
  component: string;
  metric: string;
  target: number;
  unit: string;
}

const PERFORMANCE_TARGETS: PerformanceTarget[] = [
  { component: 'Workers', metric: 'P95 Latency', target: 100, unit: 'ms' },
  { component: 'D1', metric: 'Query Time', target: 50, unit: 'ms' },
  { component: 'KV', metric: 'Cache Hit Rate', target: 80, unit: '%' },
  { component: 'Embeddings WASM', metric: 'Speed vs JS', target: 1000, unit: '%' },
  { component: 'Vector WASM', metric: 'Search vs Linear', target: 10000, unit: '%' },
  { component: 'Go Router', metric: 'vs Node.js', target: 200, unit: '%' },
];

/**
 * Load benchmark results
 */
function loadResults(filepath: string): BenchmarkRun | null {
  const fullPath = filepath.startsWith('/') ? filepath : join(RESULTS_DIR, filepath);

  if (!existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    return null;
  }

  try {
    return JSON.parse(readFileSync(fullPath, 'utf-8'));
  } catch (error) {
    console.error(`Failed to parse file: ${fullPath}`);
    return null;
  }
}

/**
 * Generate markdown report
 */
function generateMarkdownReport(results: BenchmarkRun): string {
  const lines: string[] = [];

  lines.push('# Performance Benchmark Report');
  lines.push('');
  lines.push(`**Generated:** ${new Date(results.timestamp).toLocaleString()}`);
  lines.push(`**Category:** ${results.category}`);
  lines.push('');

  // Summary
  lines.push('## Summary');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|--------|-------|');
  lines.push(`| Total Benchmarks | ${results.summary.total} |`);
  lines.push(`| Passed | ${results.summary.passed} |`);
  lines.push(`| Failed | ${results.summary.failed} |`);
  lines.push(`| Total Duration | ${(results.summary.duration / 1000).toFixed(2)}s |`);
  lines.push('');

  // Performance Targets
  lines.push('## Performance Targets');
  lines.push('');
  lines.push('| Component | Metric | Target | Status |');
  lines.push('|-----------|--------|--------|--------|');

  for (const target of PERFORMANCE_TARGETS) {
    const status = target.component.toLowerCase().includes(results.category.toLowerCase())
      ? '📊 Measured'
      : '⏭️ Skipped';
    lines.push(`| ${target.component} | ${target.metric} | ${target.target}${target.unit} | ${status} |`);
  }
  lines.push('');

  // Detailed Results
  lines.push('## Detailed Results');
  lines.push('');

  // Group by category
  const grouped = new Map<string, BenchmarkFileResult[]>();
  for (const result of results.results) {
    const cat = result.category || 'general';
    if (!grouped.has(cat)) {
      grouped.set(cat, []);
    }
    grouped.get(cat)!.push(result);
  }

  for (const [category, categoryResults] of grouped.entries()) {
    lines.push(`### ${category.charAt(0).toUpperCase() + category.slice(1)}`);
    lines.push('');

    for (const result of categoryResults) {
      const icon = result.status === 'passed' ? '✅' : '❌';
      lines.push(`#### ${icon} ${result.name}`);
      lines.push('');
      lines.push(`- **Duration:** ${result.duration}ms`);
      lines.push(`- **Status:** ${result.status}`);

      if (result.metrics && result.metrics.length > 0) {
        lines.push('');
        lines.push('| Metric | Mean | Min | Max | P95 | P99 |');
        lines.push('|--------|------|-----|-----|-----|-----|');

        for (const metric of result.metrics) {
          lines.push(
            `| ${metric.name} | ${metric.mean.toFixed(2)}ms | ${metric.min.toFixed(2)}ms | ${metric.max.toFixed(2)}ms | ${metric.p95.toFixed(2)}ms | ${metric.p99.toFixed(2)}ms |`
          );
        }
      }

      lines.push('');
    }
  }

  // Failed benchmarks
  const failed = results.results.filter((r) => r.status === 'failed');
  if (failed.length > 0) {
    lines.push('## Failed Benchmarks');
    lines.push('');
    for (const result of failed) {
      lines.push(`- ${result.name}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Generate HTML report
 */
function generateHTMLReport(results: BenchmarkRun): string {
  const passed = results.results.filter((r) => r.status === 'passed');
  const failed = results.results.filter((r) => r.status === 'failed');

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Performance Benchmark Report - ${results.category}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0f172a;
            color: #e2e8f0;
            line-height: 1.6;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 2rem;
        }
        header {
            margin-bottom: 2rem;
            padding-bottom: 1rem;
            border-bottom: 1px solid #334155;
        }
        h1 { font-size: 2rem; font-weight: 700; color: #f8fafc; }
        h2 { font-size: 1.5rem; margin: 2rem 0 1rem; color: #f1f5f9; }
        h3 { font-size: 1.1rem; margin: 1.5rem 0 0.5rem; color: #e2e8f0; }
        .timestamp { color: #94a3b8; font-size: 0.9rem; }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .summary-card {
            background: #1e293b;
            padding: 1.5rem;
            border-radius: 8px;
            border: 1px solid #334155;
        }
        .summary-card .label {
            font-size: 0.85rem;
            color: #94a3b8;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        .summary-card .value {
            font-size: 2rem;
            font-weight: 700;
            color: #f8fafc;
            margin-top: 0.5rem;
        }
        .summary-card.passed .value { color: #22c55e; }
        .summary-card.failed .value { color: #ef4444; }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 1rem 0;
            background: #1e293b;
            border-radius: 8px;
            overflow: hidden;
        }
        th, td {
            padding: 0.75rem 1rem;
            text-align: left;
            border-bottom: 1px solid #334155;
        }
        th {
            background: #334155;
            font-weight: 600;
            color: #f1f5f9;
        }
        tr:last-child td { border-bottom: none; }
        .status-passed { color: #22c55e; }
        .status-failed { color: #ef4444; }
        .metric-bar {
            background: #334155;
            height: 8px;
            border-radius: 4px;
            overflow: hidden;
            margin-top: 0.5rem;
        }
        .metric-bar-fill {
            height: 100%;
            background: linear-gradient(90deg, #3b82f6, #8b5cf6);
            border-radius: 4px;
        }
        .badge {
            display: inline-block;
            padding: 0.25rem 0.5rem;
            border-radius: 4px;
            font-size: 0.8rem;
            font-weight: 600;
        }
        .badge-passed { background: #22c55e20; color: #22c55e; }
        .badge-failed { background: #ef444420; color: #ef4444; }
        footer {
            margin-top: 3rem;
            padding-top: 1rem;
            border-top: 1px solid #334155;
            color: #64748b;
            font-size: 0.9rem;
        }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <h1>Performance Benchmark Report</h1>
            <p class="timestamp">${new Date(results.timestamp).toLocaleString()}</p>
            <p style="color: #64748b;">Category: ${results.category}</p>
        </header>

        <div class="summary">
            <div class="summary-card">
                <div class="label">Total</div>
                <div class="value">${results.summary.total}</div>
            </div>
            <div class="summary-card passed">
                <div class="label">Passed</div>
                <div class="value">${results.summary.passed}</div>
            </div>
            <div class="summary-card failed">
                <div class="label">Failed</div>
                <div class="value">${results.summary.failed}</div>
            </div>
            <div class="summary-card">
                <div class="label">Duration</div>
                <div class="value">${(results.summary.duration / 1000).toFixed(1)}s</div>
            </div>
        </div>

        <h2>Performance Targets</h2>
        <table>
            <thead>
                <tr>
                    <th>Component</th>
                    <th>Metric</th>
                    <th>Target</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                ${PERFORMANCE_TARGETS.map(target => `
                <tr>
                    <td>${target.component}</td>
                    <td>${target.metric}</td>
                    <td>${target.target}${target.unit}</td>
                    <td>${target.component.toLowerCase().includes(results.category.toLowerCase()) ? '<span class="badge badge-passed">Measured</span>' : '<span style="color: #64748b;">Skipped</span>'}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>

        <h2>Benchmark Results</h2>
        ${results.results.map(result => `
        <div style="margin-bottom: 1.5rem; padding: 1rem; background: #1e293b; border-radius: 8px; border: 1px solid #334155;">
            <h3 style="margin-top: 0;">
                <span class="badge badge-${result.status}">${result.status.toUpperCase()}</span>
                ${result.name}
            </h3>
            <p style="color: #94a3b8; margin-top: 0.5rem;">
                Duration: ${result.duration}ms
            </p>
            ${result.metrics && result.metrics.length > 0 ? `
            <table style="margin-top: 1rem;">
                <thead>
                    <tr>
                        <th>Metric</th>
                        <th>Mean</th>
                        <th>Min</th>
                        <th>Max</th>
                        <th>P95</th>
                        <th>P99</th>
                    </tr>
                </thead>
                <tbody>
                    ${result.metrics.map(metric => `
                    <tr>
                        <td>${metric.name}</td>
                        <td>${metric.mean.toFixed(2)}ms</td>
                        <td>${metric.min.toFixed(2)}ms</td>
                        <td>${metric.max.toFixed(2)}ms</td>
                        <td>${metric.p95.toFixed(2)}ms</td>
                        <td>${metric.p99.toFixed(2)}ms</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
            ` : ''}
        </div>
        `).join('')}

        <footer>
            <p>Generated by SuperInstance.AI Benchmark Suite</p>
        </footer>
    </div>
</body>
</html>
  `.trim();

  return html;
}

/**
 * Generate JSON report
 */
function generateJSONReport(results: BenchmarkRun): string {
  return JSON.stringify(
    {
      timestamp: results.timestamp,
      category: results.category,
      summary: results.summary,
      performanceTargets: PERFORMANCE_TARGETS,
      results: results.results.map((r) => ({
        ...r,
        performanceTarget: PERFORMANCE_TARGETS.find(
          (t) => t.component.toLowerCase().includes(r.category.toLowerCase())
        ),
      })),
    },
    null,
    2
  );
}

/**
 * Main execution
 */
function main(): void {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('Usage: npx tsx scripts/benchmark/report.ts <results-file> [options]');
    console.log('');
    console.log('Options:');
    console.log('  --format <format>   Output format: markdown, html, or json (default: markdown)');
    console.log('  --output <file>     Save to file instead of stdout');
    console.log('');
    console.log('Examples:');
    console.log('  npx tsx scripts/benchmark/report.ts latest-workers.json');
    console.log('  npx tsx scripts/benchmark/report.ts latest-all.json --format html --output report.html');
    process.exit(1);
  }

  const inputFile = args[0];
  const formatIndex = args.indexOf('--format');
  const format = formatIndex >= 0 ? args[formatIndex + 1] : 'markdown';
  const outputIndex = args.indexOf('--output');
  const outputFile = outputIndex >= 0 ? args[outputIndex + 1] : null;

  // Load results
  const results = loadResults(inputFile);
  if (!results) {
    process.exit(1);
  }

  // Generate report
  let report: string;
  switch (format.toLowerCase()) {
    case 'html':
      report = generateHTMLReport(results);
      break;
    case 'json':
      report = generateJSONReport(results);
      break;
    case 'markdown':
    case 'md':
    default:
      report = generateMarkdownReport(results);
      break;
  }

  // Output report
  if (outputFile) {
    writeFileSync(outputFile, report, 'utf-8');
    console.log(`Report saved to: ${outputFile}`);
  } else {
    console.log(report);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { generateMarkdownReport, generateHTMLReport, generateJSONReport };
