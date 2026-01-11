#!/usr/bin/env node
/**
 * Benchmark Visualization Generator
 *
 * Generates visualization charts from benchmark results.
 * Supports ASCII charts, SVG output, and HTML interactive charts.
 *
 * Usage:
 *   npx tsx scripts/benchmark/visualize.ts <results-file>
 *   npx tsx scripts/benchmark/visualize.ts latest-workers.json --format ascii
 *   npx tsx scripts/benchmark/visualize.ts latest-all.json --format svg --output charts/
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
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
 * Generate ASCII bar chart
 */
function generateASCIIBarChart(values: Array<{ label: string; value: number }>, width = 50): string {
  const maxValue = Math.max(...values.map((v) => v.value));
  const lines: string[] = [];

  const labelWidth = Math.max(...values.map((v) => v.label.length));

  for (const item of values) {
    const barLength = Math.round((item.value / maxValue) * width);
    const bar = '█'.repeat(barLength);
    const label = item.label.padEnd(labelWidth);
    lines.push(`${label} │${bar} ${item.value.toFixed(2)}`);
  }

  return lines.join('\n');
}

/**
 * Generate ASCII sparkline
 */
function generateASCIISparkline(values: number[], width = 40): string {
  if (values.length === 0) return '';

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const chars = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
  const sparkline: string[] = [];

  for (const value of values) {
    const normalized = (value - min) / range;
    const index = Math.min(Math.floor(normalized * chars.length), chars.length - 1);
    sparkline.push(chars[index]);
  }

  return sparkline.join('');
}

/**
 * Generate ASCII visualization
 */
function generateASCIIVisualization(results: BenchmarkRun): string {
  const lines: string[] = [];

  lines.push('');
  lines.push('╔' + '═'.repeat(68) + '╗');
  lines.push('║' + ' '.repeat(20) + 'BENCHMARK VISUALIZATION' + ' '.repeat(28) + '║');
  lines.push('╠' + '═'.repeat(68) + '╣');
  lines.push('║' + ` Category: ${results.category}`.padEnd(69) + '║');
  lines.push('║' + ` Date: ${new Date(results.timestamp).toLocaleString()}`.padEnd(69) + '║');
  lines.push('╚' + '═'.repeat(68) + '╝');
  lines.push('');

  // Summary pie chart
  lines.push('SUMMARY');
  lines.push('─'.repeat(70));
  const total = results.summary.total;
  const passed = results.summary.passed;
  const failed = results.summary.failed;

  if (total > 0) {
    const passedRatio = passed / total;
    const passedBar = '█'.repeat(Math.round(passedRatio * 30));
    const failedBar = '█'.repeat(Math.round((failed / total) * 30));

    lines.push(`  Passed:  [${passedBar.padEnd(30)}] ${passed}/${total} (${(passedRatio * 100).toFixed(1)}%)`);
    lines.push(`  Failed:  [${failedBar.padEnd(30)}] ${failed}/${total} (${((failed / total) * 100).toFixed(1)}%)`);
  }
  lines.push('');

  // Duration distribution
  const durations = results.results
    .filter((r) => r.status === 'passed')
    .map((r) => ({ label: r.name.split('/').pop() || r.name, value: r.duration }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  if (durations.length > 0) {
    lines.push('TOP 10 SLOWEST BENCHMARKS (by duration)');
    lines.push('─'.repeat(70));
    lines.push(generateASCIIBarChart(durations, 40));
    lines.push('');
  }

  // Metrics visualization
  const allMetrics = results.results
    .filter((r) => r.metrics && r.metrics.length > 0)
    .flatMap((r) =>
      (r.metrics || []).map((m) => ({
        benchmark: r.name.split('/').pop() || r.name,
        metric: m.name,
        mean: m.mean,
        p95: m.p95,
      }))
    )
    .sort((a, b) => b.mean - a.mean)
    .slice(0, 10);

  if (allMetrics.length > 0) {
    lines.push('TOP 10 SLOWEST METRICS (by mean)');
    lines.push('─'.repeat(70));
    lines.push(
      generateASCIIBarChart(
        allMetrics.map((m) => ({ label: `${m.benchmark}/${m.metric}`, value: m.mean })),
        40
      )
    );
    lines.push('');
  }

  // Performance comparison
  const byCategory = new Map<string, { total: number; count: number }>();
  for (const result of results.results) {
    const cat = result.category || 'general';
    const current = byCategory.get(cat) || { total: 0, count: 0 };
    current.total += result.duration;
    current.count += 1;
    byCategory.set(cat, current);
  }

  if (byCategory.size > 1) {
    lines.push('DURATION BY CATEGORY');
    lines.push('─'.repeat(70));
    const categoryData = Array.from(byCategory.entries()).map(([cat, data]) => ({
      label: cat,
      value: data.total / data.count,
    }));
    lines.push(generateASCIIBarChart(categoryData, 40));
    lines.push('');
  }

  lines.push('═'.repeat(70));

  return lines.join('\n');
}

/**
 * Generate SVG bar chart
 */
function generateSVGBarChart(
  data: Array<{ label: string; value: number }>,
  options: { width?: number; height?: number; title?: string; color?: string } = {}
): string {
  const width = options.width || 800;
  const height = options.height || 400;
  const title = options.title || 'Benchmark Results';
  const color = options.color || '#3b82f6';
  const padding = { top: 60, right: 40, bottom: 60, left: 80 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...data.map((d) => d.value));
  const barHeight = chartHeight / data.length;
  const barGap = barHeight * 0.2;
  const actualBarHeight = barHeight - barGap;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
    <style>
      .title { font-family: sans-serif; font-size: 20px; font-weight: bold; fill: #1e293b; }
      .label { font-family: sans-serif; font-size: 12px; fill: #64748b; }
      .value { font-family: sans-serif; font-size: 12px; font-weight: bold; fill: #334155; }
      .grid { stroke: #e2e8f0; stroke-width: 1; }
      .bar { fill: ${color}; transition: fill 0.2s; }
      .bar:hover { fill: #2563eb; }
      .axis { stroke: #94a3b8; stroke-width: 1; }
    </style>
    <rect width="${width}" height="${height}" fill="#ffffff"/>
    <text x="${width / 2}" y="35" text-anchor="middle" class="title">${title}</text>
  `;

  // Grid lines
  for (let i = 0; i <= 5; i++) {
    const y = padding.top + (chartHeight / 5) * i;
    svg += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" class="grid"/>`;
    svg += `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" class="label">${((maxValue * (5 - i)) / 5).toFixed(1)}ms</text>`;
  }

  // Bars
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    const x = padding.left;
    const y = padding.top + (chartHeight - (item.value / maxValue) * chartHeight) + (i * barHeight) - (data.length - 1) * barHeight;
    const barW = (item.value / maxValue) * chartWidth;

    svg += `<rect x="${x}" y="${padding.top + i * barHeight}" width="${barW}" height="${actualBarHeight}" class="bar" rx="4"/>`;
    svg += `<text x="${x + barW + 10}" y="${padding.top + i * barHeight + actualBarHeight / 2 + 4}" class="value">${item.value.toFixed(2)}ms</text>`;
    svg += `<text x="${x - 10}" y="${padding.top + i * barHeight + actualBarHeight / 2 + 4}" text-anchor="end" class="label">${item.label}</text>`;
  }

  svg += '</svg>';

  return svg;
}

/**
 * Generate HTML interactive chart
 */
function generateHTMLChart(results: BenchmarkRun): string {
  const chartData = results.results
    .filter((r) => r.status === 'passed')
    .map((r) => ({
      name: r.name.split('/').pop() || r.name,
      duration: r.duration,
      metrics: r.metrics || [],
    }))
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 20);

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Benchmark Visualization - ${results.category}</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f8fafc;
            padding: 2rem;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        h1 {
            font-size: 1.8rem;
            margin-bottom: 0.5rem;
            color: #1e293b;
        }
        .meta {
            color: #64748b;
            margin-bottom: 2rem;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .summary-card {
            background: white;
            padding: 1.5rem;
            border-radius: 8px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .summary-card .label {
            font-size: 0.85rem;
            color: #64748b;
            text-transform: uppercase;
        }
        .summary-card .value {
            font-size: 2rem;
            font-weight: bold;
            color: #1e293b;
        }
        .chart-container {
            background: white;
            padding: 1.5rem;
            border-radius: 8px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            margin-bottom: 2rem;
        }
        .chart-container h2 {
            font-size: 1.2rem;
            margin-bottom: 1rem;
            color: #334155;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Benchmark Visualization</h1>
        <p class="meta">${new Date(results.timestamp).toLocaleString()} | Category: ${results.category}</p>

        <div class="summary">
            <div class="summary-card">
                <div class="label">Total</div>
                <div class="value">${results.summary.total}</div>
            </div>
            <div class="summary-card">
                <div class="label">Passed</div>
                <div class="value" style="color: #22c55e;">${results.summary.passed}</div>
            </div>
            <div class="summary-card">
                <div class="label">Failed</div>
                <div class="value" style="color: #ef4444;">${results.summary.failed}</div>
            </div>
            <div class="summary-card">
                <div class="label">Duration</div>
                <div class="value">${(results.summary.duration / 1000).toFixed(1)}s</div>
            </div>
        </div>

        <div class="chart-container">
            <h2>Benchmark Duration (Top 20)</h2>
            <canvas id="durationChart"></canvas>
        </div>

        <div class="chart-container">
            <h2>Performance Summary</h2>
            <canvas id="summaryChart"></canvas>
        </div>
    </div>

    <script>
        // Duration Chart
        new Chart(document.getElementById('durationChart'), {
            type: 'bar',
            data: {
                labels: ${JSON.stringify(chartData.map(d => d.name))},
                datasets: [{
                    label: 'Duration (ms)',
                    data: ${JSON.stringify(chartData.map(d => d.duration))},
                    backgroundColor: 'rgba(59, 130, 246, 0.8)',
                    borderColor: 'rgba(59, 130, 246, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { beginAtZero: true }
                }
            }
        });

        // Summary Chart
        new Chart(document.getElementById('summaryChart'), {
            type: 'doughnut',
            data: {
                labels: ['Passed', 'Failed'],
                datasets: [{
                    data: [${results.summary.passed}, ${results.summary.failed}],
                    backgroundColor: ['#22c55e', '#ef4444']
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });
    </script>
</body>
</html>
  `.trim();

  return html;
}

/**
 * Main execution
 */
function main(): void {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('Usage: npx tsx scripts/benchmark/visualize.ts <results-file> [options]');
    console.log('');
    console.log('Options:');
    console.log('  --format <format>   Output format: ascii, svg, or html (default: ascii)');
    console.log('  --output <file>     Save to file instead of stdout');
    console.log('');
    console.log('Examples:');
    console.log('  npx tsx scripts/benchmark/visualize.ts latest-workers.json');
    console.log('  npx tsx scripts/benchmark/visualize.ts latest-all.json --format html --output charts/benchmarks.html');
    console.log('  npx tsx scripts/benchmark/visualize.ts latest-workers.json --format svg --output charts/duration.svg');
    process.exit(1);
  }

  const inputFile = args[0];
  const formatIndex = args.indexOf('--format');
  const format = formatIndex >= 0 ? args[formatIndex + 1] : 'ascii';
  const outputIndex = args.indexOf('--output');
  const outputFile = outputIndex >= 0 ? args[outputIndex + 1] : null;

  // Load results
  const results = loadResults(inputFile);
  if (!results) {
    process.exit(1);
  }

  // Generate visualization
  let output: string;
  switch (format.toLowerCase()) {
    case 'svg':
      const chartData = results.results
        .filter((r) => r.status === 'passed')
        .map((r) => ({ label: r.name.split('/').pop() || r.name, value: r.duration }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 15);
      output = generateSVGBarChart(chartData, {
        title: `Benchmark Durations - ${results.category}`,
        width: 800,
        height: 600,
      });
      break;

    case 'html':
      output = generateHTMLChart(results);
      break;

    case 'ascii':
    default:
      output = generateASCIIVisualization(results);
      break;
  }

  // Output
  if (outputFile) {
    const dir = dirname(outputFile);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(outputFile, output, 'utf-8');
    console.log(`Visualization saved to: ${outputFile}`);
  } else {
    console.log(output);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { generateASCIIBarChart, generateASCIISparkline, generateSVGBarChart, generateHTMLChart };
