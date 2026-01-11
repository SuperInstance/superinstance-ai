#!/usr/bin/env -S node --loader ts-node/esm
/**
 * Security Report Generator
 *
 * Aggregates results from all security scanners and generates comprehensive reports:
 * - JSON format for CI/CD integration
 * - SARIF format for GitHub/GitLab integration
 * - Markdown format for documentation
 * - HTML format for visual reporting
 * - JUnit format for test reporting
 *
 * Combines results from:
 * - Dependency scanning
 * - Secret detection
 * - Code analysis
 * - Authentication testing
 * - API security testing
 * - Container scanning
 */

import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import type { SeverityLevel } from './config.js';

interface SecurityFinding {
  type: 'dependency' | 'secret' | 'code' | 'auth' | 'api' | 'container';
  severity: SeverityLevel;
  title: string;
  description: string;
  file?: string;
  line?: number;
  column?: number;
  recommendation: string;
  cwe?: string;
  owaspCategory?: string;
  details?: any;
}

interface ScanReport {
  timestamp: string;
  scanType: string;
  findings: SecurityFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
  };
}

interface AggregatedSecurityReport {
  timestamp: string;
  projectPath: string;
  scanResults: ScanReport[];
  summary: {
    totalFindings: number;
    bySeverity: Record<SeverityLevel, number>;
    byType: Record<string, number>;
    byFile: Record<string, number>;
  };
  trends?: {
    critical: number;
    high: number;
    moderate: number;
    low: number;
    comparedTo: string;
  };
}

/**
 * Colors for terminal output
 */
const COLORS = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

/**
 * Severity order for sorting
 */
const SEVERITY_ORDER: Record<SeverityLevel, number> = {
  critical: 5,
  high: 4,
  moderate: 3,
  low: 2,
  info: 1,
};

/**
 * Find all scan result files
 */
function findScanResults(reportsDir: string): string[] {
  const files: string[] = [];

  try {
    const entries = readdirSync(reportsDir, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.json')) {
        files.push(join(reportsDir, entry.name));
      }
    }
  } catch {
    // Directory doesn't exist
  }

  return files;
}

/**
 * Parse a scan result file
 */
function parseScanResult(filePath: string): ScanReport | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);

    // Determine scan type from filename or content
    let scanType = 'unknown';
    if (filePath.includes('dependency')) {
      scanType = 'dependency';
    } else if (filePath.includes('secret')) {
      scanType = 'secret';
    } else if (filePath.includes('code')) {
      scanType = 'code';
    } else if (filePath.includes('auth')) {
      scanType = 'auth';
    } else if (filePath.includes('api')) {
      scanType = 'api';
    } else if (filePath.includes('container')) {
      scanType = 'container';
    }

    // Convert findings to SecurityFinding format
    const findings: SecurityFinding[] = [];

    if (data.results) {
      // Dependency scan format
      for (const result of data.results) {
        if (result.findings) {
          for (const finding of result.findings) {
            findings.push({
              type: 'dependency',
              severity: finding.severity,
              title: finding.package || finding.title || 'Vulnerability',
              description: finding.description || '',
              file: finding.filePath,
              recommendation: finding.recommendation || 'Update to patched version',
              cwe: 'CWE-502',
              owaspCategory: 'A06:2021 - Vulnerable and Outdated Components',
              details: finding,
            });
          }
        }
      }
    } else if (data.findings) {
      // Direct findings format
      for (const finding of data.findings) {
        findings.push({
          type: scanType as any,
          severity: finding.severity,
          title: finding.ruleName || finding.type || finding.testName || 'Finding',
          description: finding.description || '',
          file: finding.file || finding.endpoint,
          line: finding.line,
          column: finding.column,
          recommendation: finding.recommendation || 'Review and fix',
          cwe: finding.cwe,
          owaspCategory: finding.owaspCategory,
          details: finding,
        });
      }
    } else if (data.vulnerabilities) {
      // Alternative format
      for (const [pkg, vulnData] of Object.entries(data.vulnerabilities)) {
        findings.push({
          type: 'dependency',
          severity: 'high',
          title: pkg,
          description: 'Package vulnerability detected',
          recommendation: 'Update package',
          details: vulnData,
        });
      }
    }

    return {
      timestamp: data.timestamp || new Date().toISOString(),
      scanType,
      findings,
      summary: calculateSummary(findings),
    };
  } catch {
    return null;
  }
}

/**
 * Calculate summary statistics
 */
function calculateSummary(findings: SecurityFinding[]) {
  return {
    total: findings.length,
    critical: findings.filter((f) => f.severity === 'critical').length,
    high: findings.filter((f) => f.severity === 'high').length,
    moderate: findings.filter((f) => f.severity === 'moderate').length,
    low: findings.filter((f) => f.severity === 'low').length,
  };
}

/**
 * Load previous report for trend analysis
 */
function loadPreviousReport(reportsDir: string): AggregatedSecurityReport | null {
  const files = findScanResults(reportsDir)
    .filter((f) => f.includes('aggregated') || f.includes('summary'))
    .sort()
    .reverse();

  for (const file of files) {
    try {
      const content = readFileSync(file, 'utf-8');
      const data = JSON.parse(content);
      if (data.summary) {
        return data;
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Calculate trends
 */
function calculateTrends(
  current: AggregatedSecurityReport['summary'],
  previous: AggregatedSecurityReport['summary']
) {
  return {
    critical: (current.bySeverity.critical || 0) - (previous.bySeverity.critical || 0),
    high: (current.bySeverity.high || 0) - (previous.bySeverity.high || 0),
    moderate: (current.bySeverity.moderate || 0) - (previous.bySeverity.moderate || 0),
    low: (current.bySeverity.low || 0) - (previous.bySeverity.low || 0),
    comparedTo: previous.timestamp || 'unknown',
  };
}

/**
 * Generate aggregated report
 */
function generateAggregatedReport(scanResults: ScanReport[]): AggregatedSecurityReport {
  const allFindings: SecurityFinding[] = [];

  for (const scan of scanResults) {
    allFindings.push(...scan.findings);
  }

  const bySeverity: Record<SeverityLevel, number> = {
    critical: 0,
    high: 0,
    moderate: 0,
    low: 0,
    info: 0,
  };

  const byType: Record<string, number> = {};
  const byFile: Record<string, number> = {};

  for (const finding of allFindings) {
    bySeverity[finding.severity]++;
    byType[finding.type] = (byType[finding.type] || 0) + 1;
    if (finding.file) {
      byFile[finding.file] = (byFile[finding.file] || 0) + 1;
    }
  }

  return {
    timestamp: new Date().toISOString(),
    projectPath: process.cwd(),
    scanResults,
    summary: {
      totalFindings: allFindings.length,
      bySeverity,
      byType,
      byFile,
    },
  };
}

/**
 * Generate SARIF report
 */
function generateSarifReport(report: AggregatedSecurityReport) {
  const ruleMap = new Map<string, any>();

  // Collect unique rules
  for (const scan of report.scanResults) {
    for (const finding of scan.findings) {
      const ruleId = `${finding.type}-${finding.severity}-${finding.title.substring(0, 30)}`;
      if (!ruleMap.has(ruleId)) {
        ruleMap.set(ruleId, {
          id: ruleId,
          name: finding.title,
          shortDescription: { text: finding.description },
          fullDescription: { text: finding.recommendation },
          properties: {
            category: finding.type,
            cwe: finding.cwe,
            owaspCategory: finding.owaspCategory,
          },
        });
      }
    }
  }

  // Build results
  const results: any[] = [];
  for (const scan of report.scanResults) {
    for (const finding of scan.findings) {
      const ruleId = `${finding.type}-${finding.severity}-${finding.title.substring(0, 30)}`;
      results.push({
        ruleId,
        level: getSeverityLevel(finding.severity),
        message: { text: finding.description },
        locations: finding.file ? [
          {
            physicalLocation: {
              artifactLocation: { uri: finding.file },
              region: finding.line ? {
                startLine: finding.line,
                startColumn: finding.column,
              } : undefined,
            },
          },
        ] : undefined,
      });
    }
  }

  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'security-scanner',
            version: '1.0.0',
            informationUri: 'https://github.com/SuperInstance/cognitivemill',
            rules: Array.from(ruleMap.values()),
          },
        },
        results,
      },
    ],
  };
}

/**
 * Generate Markdown report
 */
function generateMarkdownReport(report: AggregatedSecurityReport): string {
  const lines: string[] = [];

  lines.push('# Security Scan Report');
  lines.push('');
  lines.push(`**Generated:** ${report.timestamp}`);
  lines.push(`**Project:** ${report.projectPath}`);
  lines.push('');

  // Summary
  lines.push('## Summary');
  lines.push('');
  lines.push('| Severity | Count |');
  lines.push('|----------|-------|');
  lines.push(`| Critical | ${report.summary.bySeverity.critical || 0} |`);
  lines.push(`| High | ${report.summary.bySeverity.high || 0} |`);
  lines.push(`| Moderate | ${report.summary.bySeverity.moderate || 0} |`);
  lines.push(`| Low | ${report.summary.bySeverity.low || 0} |`);
  lines.push(`| **Total** | **${report.summary.totalFindings}** |`);
  lines.push('');

  // Trends
  if (report.trends) {
    lines.push('## Trends');
    lines.push('');
    lines.push(`Compared to: ${report.trends.comparedTo}`);
    lines.push('');
    const trend = (name: string, value: number) => {
      const emoji = value > 0 ? '🔴' : value < 0 ? '🟢' : '⚪';
      return `${emoji} ${name}: ${value > 0 ? '+' : ''}${value}`;
    };
    lines.push(`- ${trend('Critical', report.trends.critical)}`);
    lines.push(`- ${trend('High', report.trends.high)}`);
    lines.push(`- ${trend('Moderate', report.trends.moderate)}`);
    lines.push(`- ${trend('Low', report.trends.low)}`);
    lines.push('');
  }

  // By Type
  lines.push('## Findings by Type');
  lines.push('');
  for (const [type, count] of Object.entries(report.summary.byType).sort(
    (a, b) => b[1] - a[1]
  )) {
    lines.push(`- ${type}: ${count}`);
  }
  lines.push('');

  // Top Files
  lines.push('## Top Files with Findings');
  lines.push('');
  const topFiles = Object.entries(report.summary.byFile)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);

  for (const [file, count] of topFiles) {
    lines.push(`${count} - \`${file}\``);
  }
  lines.push('');

  // Detailed findings
  lines.push('## Detailed Findings');
  lines.push('');

  const allFindings: SecurityFinding[] = [];
  for (const scan of report.scanResults) {
    allFindings.push(...scan.findings);
  }

  // Sort by severity
  allFindings.sort((a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity]);

  for (const finding of allFindings.slice(0, 100)) {
    const emoji = getSeverityEmoji(finding.severity);
    lines.push(`### ${emoji} ${finding.title}`);
    lines.push('');
    lines.push(`**Type:** ${finding.type} | **Severity:** ${finding.severity.toUpperCase()}`);
    lines.push('');
    if (finding.file) {
      lines.push(`**Location:** \`${finding.file}${finding.line ? `:${finding.line}` : ''}\``);
      lines.push('');
    }
    lines.push(finding.description);
    lines.push('');
    lines.push(`**Recommendation:** ${finding.recommendation}`);
    if (finding.cwe) {
      lines.push(`**CWE:** ${finding.cwe}`);
    }
    if (finding.owaspCategory) {
      lines.push(`**OWASP:** ${finding.owaspCategory}`);
    }
    lines.push('');
  }

  if (allFindings.length > 100) {
    lines.push(`*... and ${allFindings.length - 100} more findings. See JSON report for complete list.*`);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Generate HTML report
 */
function generateHtmlReport(report: AggregatedSecurityReport): string {
  const allFindings: SecurityFinding[] = [];
  for (const scan of report.scanResults) {
    allFindings.push(...scan.findings);
  }

  allFindings.sort((a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity]);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Scan Report</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            line-height: 1.6;
            color: #333;
            background: #f5f5f5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }
        header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            border-radius: 8px;
            margin-bottom: 30px;
        }
        h1 { font-size: 2em; margin-bottom: 10px; }
        .meta { opacity: 0.9; }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .summary-card {
            background: white;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .summary-card h3 {
            font-size: 0.9em;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #666;
            margin-bottom: 10px;
        }
        .summary-card .count {
            font-size: 2.5em;
            font-weight: bold;
        }
        .critical { color: #dc3545; }
        .high { color: #fd7e14; }
        .moderate { color: #ffc107; }
        .low { color: #17a2b8; }
        .info { color: #6c757d; }
        .findings {
            background: white;
            border-radius: 8px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .finding {
            padding: 20px;
            border-bottom: 1px solid #eee;
        }
        .finding:last-child { border-bottom: none; }
        .finding-header {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 10px;
        }
        .badge {
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.75em;
            font-weight: bold;
            text-transform: uppercase;
        }
        .badge.critical { background: #dc3545; color: white; }
        .badge.high { background: #fd7e14; color: white; }
        .badge.moderate { background: #ffc107; color: #333; }
        .badge.low { background: #17a2b8; color: white; }
        .badge.info { background: #6c757d; color: white; }
        .finding-title {
            font-size: 1.1em;
            font-weight: 600;
        }
        .finding-location {
            color: #666;
            font-size: 0.9em;
            margin-bottom: 10px;
        }
        .finding-description {
            margin-bottom: 10px;
        }
        .finding-recommendation {
            background: #e7f3ff;
            border-left: 4px solid #2196f3;
            padding: 10px 15px;
            font-size: 0.9em;
        }
        .finding-recommendation strong {
            color: #1976d2;
        }
        .filter {
            margin-bottom: 20px;
            display: flex;
            gap: 10px;
        }
        .filter button {
            padding: 10px 20px;
            border: 1px solid #ddd;
            background: white;
            border-radius: 20px;
            cursor: pointer;
            transition: all 0.2s;
        }
        .filter button:hover {
            background: #f0f0f0;
        }
        .filter button.active {
            background: #667eea;
            color: white;
            border-color: #667eea;
        }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <h1>Security Scan Report</h1>
            <div class="meta">
                Generated: ${new Date(report.timestamp).toLocaleString()}<br>
                Project: ${report.projectPath}
            </div>
        </header>

        <div class="summary">
            <div class="summary-card">
                <h3>Total Findings</h3>
                <div class="count">${report.summary.totalFindings}</div>
            </div>
            <div class="summary-card">
                <h3>Critical</h3>
                <div class="count critical">${report.summary.bySeverity.critical || 0}</div>
            </div>
            <div class="summary-card">
                <h3>High</h3>
                <div class="count high">${report.summary.bySeverity.high || 0}</div>
            </div>
            <div class="summary-card">
                <h3>Moderate</h3>
                <div class="count moderate">${report.summary.bySeverity.moderate || 0}</div>
            </div>
            <div class="summary-card">
                <h3>Low</h3>
                <div class="count low">${report.summary.bySeverity.low || 0}</div>
            </div>
        </div>

        <div class="findings">
            ${allFindings.map(finding => `
            <div class="finding" data-severity="${finding.severity}">
                <div class="finding-header">
                    <span class="badge ${finding.severity}">${finding.severity}</span>
                    <span class="badge info">${finding.type}</span>
                    <span class="finding-title">${finding.title}</span>
                </div>
                ${finding.file ? `
                <div class="finding-location">
                    Location: <code>${finding.file}${finding.line ? `:${finding.line}` : ''}</code>
                </div>
                ` : ''}
                <div class="finding-description">
                    ${finding.description}
                </div>
                <div class="finding-recommendation">
                    <strong>Recommendation:</strong> ${finding.recommendation}
                </div>
            </div>
            `).join('')}
        </div>
    </div>

    <script>
        // Simple filter functionality
        const buttons = document.querySelectorAll('.filter button');
        const findings = document.querySelectorAll('.finding');

        buttons.forEach(button => {
            button.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                button.classList.add('active');

                const filter = button.dataset.filter;
                findings.forEach(finding => {
                    if (filter === 'all' || finding.dataset.severity === filter) {
                        finding.style.display = '';
                    } else {
                        finding.style.display = 'none';
                    }
                });
            });
        });
    </script>
</body>
</html>`;
}

/**
 * Generate JUnit report
 */
function generateJUnitReport(report: AggregatedSecurityReport): string {
  const allFindings: SecurityFinding[] = [];
  for (const scan of report.scanResults) {
    allFindings.push(...scan.findings);
  }

  // Group by scan type
  const testSuites: any[] = [];

  for (const scan of report.scanResults) {
    const testCases: any[] = [];

    for (const finding of scan.findings) {
      testCases.push({
        '@name': `${finding.type}: ${finding.title}`,
        failure: {
          '@message': `[${finding.severity.toUpperCase()}] ${finding.description}`,
          '#text': `Location: ${finding.file || 'N/A'}\nLine: ${finding.line || 'N/A'}\n\n${finding.recommendation}`,
        },
      });
    }

    testSuites.push({
      '@name': `${scan.scanType} Scan`,
      '@tests': scan.findings.length,
      '@failures': scan.findings.length,
      '@errors': scan.summary.critical + scan.summary.high,
      testcase: testCases,
    });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="Security Scans" tests="${allFindings.length}" failures="${allFindings.length}">
${testSuites.map(ts =>
  `  <testsuite name="${ts['@name']}" tests="${ts['@tests']}" failures="${ts['@failures']}" errors="${ts['@errors']}">
${ts.testcase.map((tc: any) =>
  `    <testcase name="${tc['@name'].replace(/"/g, '&quot;')}">
      <failure message="${tc.failure['@message'].replace(/"/g, '&quot;')}"><![CDATA[${tc.failure['#text']}]]></failure>
    </testcase>`
).join('\n')}
  </testsuite>`
).join('\n')}
</testsuites>`;
}

/**
 * Map severity to SARIF level
 */
function getSeverityLevel(severity: SeverityLevel): string {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'error';
    case 'moderate':
      return 'warning';
    case 'low':
      return 'note';
    case 'info':
      return 'note';
  }
}

/**
 * Get emoji for severity
 */
function getSeverityEmoji(severity: SeverityLevel): string {
  switch (severity) {
    case 'critical':
      return '🔴';
    case 'high':
      return '🟠';
    case 'moderate':
      return '🟡';
    case 'low':
      return '🔵';
    case 'info':
      return '⚪';
  }
}

/**
 * Save all report formats
 */
async function saveReports(
  report: AggregatedSecurityReport,
  outputDir: string,
  formats: string[] = ['json', 'sarif', 'markdown', 'html', 'junit']
): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  const timestamp = Date.now();

  for (const format of formats) {
    let content: string;
    let filename: string;

    switch (format) {
      case 'json':
        content = JSON.stringify(report, null, 2);
        filename = `security-report-${timestamp}.json`;
        break;
      case 'sarif':
        content = JSON.stringify(generateSarifReport(report), null, 2);
        filename = `security-report-${timestamp}.sarif`;
        break;
      case 'markdown':
        content = generateMarkdownReport(report);
        filename = `security-report-${timestamp}.md`;
        break;
      case 'html':
        content = generateHtmlReport(report);
        filename = `security-report-${timestamp}.html`;
        break;
      case 'junit':
        content = generateJUnitReport(report);
        filename = `security-report-${timestamp}.junit.xml`;
        break;
      default:
        continue;
    }

    await writeFile(join(outputDir, filename), content);
  }
}

/**
 * Print summary to console
 */
function printSummary(report: AggregatedSecurityReport): void {
  console.log(`\n${COLORS.cyan}=== Security Report Summary ===${COLORS.reset}\n`);
  console.log(`Generated: ${report.timestamp}`);
  console.log(`Project: ${report.projectPath}\n`);

  console.log(`${COLORS.cyan}Findings by Severity:${COLORS.reset}`);
  console.log(`  ${getSeverityEmoji('critical')} Critical: ${report.summary.bySeverity.critical || 0}`);
  console.log(`  ${getSeverityEmoji('high')} High: ${report.summary.bySeverity.high || 0}`);
  console.log(`  ${getSeverityEmoji('moderate')} Moderate: ${report.summary.bySeverity.moderate || 0}`);
  console.log(`  ${getSeverityEmoji('low')} Low: ${report.summary.bySeverity.low || 0}`);
  console.log(`  ${COLORS.cyan}Total: ${report.summary.totalFindings}${COLORS.reset}`);

  console.log(`\n${COLORS.cyan}Findings by Type:${COLORS.reset}`);
  for (const [type, count] of Object.entries(report.summary.byType).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${type}: ${count}`);
  }

  if (report.trends) {
    console.log(`\n${COLORS.cyan}Trends:${COLORS.reset}`);
    const trend = (name: string, value: number) => {
      const emoji = value > 0 ? '🔴' : value < 0 ? '🟢' : '⚪';
      const sign = value > 0 ? '+' : '';
      return `${emoji} ${name}: ${sign}${value}`;
    };
    console.log(`  ${trend('Critical', report.trends.critical)}`);
    console.log(`  ${trend('High', report.trends.high)}`);
    console.log(`  ${trend('Moderate', report.trends.moderate)}`);
    console.log(`  ${trend('Low', report.trends.low)}`);
  }
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  const reportsDir = args[0] || 'reports/security';
  const outputDir = args[1] || reportsDir;
  const formats = args[2]?.split(',') || ['json', 'sarif', 'markdown', 'html'];

  console.log(`${COLORS.cyan}Generating security report...${COLORS.reset}\n`);

  // Find and parse scan results
  const resultFiles = findScanResults(reportsDir);
  console.log(`Found ${resultFiles.length} scan result files`);

  const scanResults: ScanReport[] = [];
  for (const file of resultFiles) {
    const result = parseScanResult(file);
    if (result && result.findings.length > 0) {
      scanResults.push(result);
    }
  }

  if (scanResults.length === 0) {
    console.log(`${COLORS.yellow}No scan results found to aggregate${COLORS.reset}`);
    console.log(`Run individual scans first, or specify reports directory with: npx ts-node scripts/security/generate-report.ts <reports-dir>`);
    return;
  }

  console.log(`Parsed ${scanResults.length} scan reports`);

  // Generate aggregated report
  const report = generateAggregatedReport(scanResults);

  // Load previous report for trends
  const previousReport = loadPreviousReport(reportsDir);
  if (previousReport) {
    report.trends = calculateTrends(report.summary, previousReport.summary);
  }

  // Print summary
  printSummary(report);

  // Save reports
  await saveReports(report, outputDir, formats);

  console.log(`\n${COLORS.green}Reports saved to: ${outputDir}${COLORS.reset}`);

  // Exit with error if critical/high findings
  const criticalCount = report.summary.bySeverity.critical || 0;
  const highCount = report.summary.bySeverity.high || 0;
  if (criticalCount > 0 || highCount > 0) {
    process.exit(1);
  }
}

main().catch(console.error);
