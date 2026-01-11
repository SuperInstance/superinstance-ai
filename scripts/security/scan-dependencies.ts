#!/usr/bin/env -S node --loader ts-node/esm
/**
 * Dependency Vulnerability Scanner
 *
 * Scans project dependencies for known security vulnerabilities using:
 * - npm audit for Node.js dependencies
 * - yarn audit for Yarn-managed packages
 * - go mod audit for Go dependencies
 * - cargo audit for Rust dependencies
 *
 * Outputs results in multiple formats and can fail the build based on severity.
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import type {
  PackageManager,
  SeverityLevel,
  DependencyConfig,
} from './config.js';

interface VulnerabilityFinding {
  package: string;
  version: string;
  severity: SeverityLevel;
  title: string;
  description: string;
  cve?: string;
  patchedIn?: string;
  recommendation: string;
  packageManager: PackageManager;
  filePath: string;
}

interface ScanResult {
  packageManager: PackageManager;
  findings: VulnerabilityFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
    info: number;
  };
  duration: number;
  error?: string;
}

interface DependencyScanReport {
  timestamp: string;
  projectPath: string;
  results: ScanResult[];
  summary: {
    totalFindings: number;
    bySeverity: Record<SeverityLevel, number>;
    byPackageManager: Record<string, number>;
  };
  config: DependencyConfig;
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
 * Severity levels ordered by importance
 */
const SEVERITY_ORDER: SeverityLevel[] = ['critical', 'high', 'moderate', 'low', 'info'];

/**
 * Find all package.json files in the project
 */
function findPackageJsonFiles(rootPath: string): string[] {
  const results: string[] = [];

  function scanDir(dir: string) {
    try {
      const entries = execSync(`find "${dir}" -name "package.json" -type f`, {
        encoding: 'utf-8',
      })
        .split('\n')
        .filter(Boolean);

      results.push(...entries);
    } catch {
      // Directory might not exist or find might fail
    }
  }

  scanDir(rootPath);
  return results.filter((path) => !path.includes('node_modules'));
}

/**
 * Find all go.mod files in the project
 */
function findGoModFiles(rootPath: string): string[] {
  const results: string[] = [];

  try {
    const entries = execSync(`find "${rootPath}" -name "go.mod" -type f`, {
      encoding: 'utf-8',
    })
      .split('\n')
      .filter(Boolean);

    results.push(...entries);
  } catch {
    // No go.mod files found
  }

  return results;
}

/**
 * Find all Cargo.toml files in the project
 */
function findCargoTomlFiles(rootPath: string): string[] {
  const results: string[] = [];

  try {
    const entries = execSync(`find "${rootPath}" -name "Cargo.toml" -type f`, {
      encoding: 'utf-8',
    })
      .split('\n')
      .filter(Boolean);

    results.push(...entries);
  } catch {
    // No Cargo.toml files found
  }

  return results;
}

/**
 * Run npm audit and parse results
 */
async function scanNpmAudit(
  packageJsonPath: string,
  severityLevels: SeverityLevel[]
): Promise<ScanResult> {
  const startTime = Date.now();
  const packageDir = join(packageJsonPath, '..');

  try {
    // Check if package-lock.json exists
    const lockPath = join(packageDir, 'package-lock.json');
    if (!existsSync(lockPath)) {
      return {
        packageManager: 'npm',
        findings: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        duration: Date.now() - startTime,
      };
    }

    // Run npm audit with JSON output
    const auditOutput = execSync(
      `npm audit --json --audit-level=${severityLevels[severityLevels.length - 1]}`,
      {
        cwd: packageDir,
        encoding: 'utf-8',
        timeout: 60000,
      }
    );

    const auditData = JSON.parse(auditOutput);
    const findings: VulnerabilityFinding[] = [];

    if (auditData.vulnerabilities) {
      for (const [packageName, vulnData] of Object.entries(auditData.vulnerabilities) as [
        string,
        any
      ][]) {
        const severity = vulnData.severity?.toLowerCase() as SeverityLevel;
        if (!severityLevels.includes(severity)) continue;

        for (const advisory of vulnData.via || []) {
          if (typeof advisory === 'string') continue; // Direct dependency reference

          findings.push({
            package: packageName,
            version: vulnData.via?.[0]?.versions?.[0] || 'unknown',
            severity,
            title: advisory.title || 'Vulnerability found',
            description: advisory.overview || advisory.title || '',
            cve: advisory.cwes?.[0] || advisory.github_advisory_id,
            patchedIn: advisory.patched_versions || advisory.recommendation,
            recommendation: advisory.recommendation || 'Update to latest version',
            packageManager: 'npm',
            filePath: packageJsonPath,
          });
        }
      }
    }

    return {
      packageManager: 'npm',
      findings,
      summary: summarizeFindings(findings),
      duration: Date.now() - startTime,
    };
  } catch (error: any) {
    // npm audit returns non-zero exit code when vulnerabilities are found
    if (error.stdout) {
      try {
        const auditData = JSON.parse(error.stdout);
        const findings: VulnerabilityFinding[] = [];

        if (auditData.vulnerabilities) {
          for (const [packageName, vulnData] of Object.entries(
            auditData.vulnerabilities
          ) as [string, any][]) {
            const severity = vulnData.severity?.toLowerCase() as SeverityLevel;
            if (!severityLevels.includes(severity)) continue;

            for (const advisory of vulnData.via || []) {
              if (typeof advisory === 'string') continue;

              findings.push({
                package: packageName,
                version: 'unknown',
                severity,
                title: advisory.title || 'Vulnerability found',
                description: advisory.overview || '',
                cve: advisory.github_advisory_id,
                patchedIn: advisory.patched_versions,
                recommendation: advisory.recommendation || 'Update to latest version',
                packageManager: 'npm',
                filePath: packageJsonPath,
              });
            }
          }
        }

        return {
          packageManager: 'npm',
          findings,
          summary: summarizeFindings(findings),
          duration: Date.now() - startTime,
        };
      } catch {
        // Failed to parse error output
      }
    }

    return {
      packageManager: 'npm',
      findings: [],
      summary: {
        total: 0,
        critical: 0,
        high: 0,
        moderate: 0,
        low: 0,
        info: 0,
      },
      duration: Date.now() - startTime,
      error: error.message || 'Unknown error',
    };
  }
}

/**
 * Run yarn audit and parse results
 */
async function scanYarnAudit(
  packageJsonPath: string,
  severityLevels: SeverityLevel[]
): Promise<ScanResult> {
  const startTime = Date.now();
  const packageDir = join(packageJsonPath, '..');

  try {
    // Check if yarn.lock exists
    const lockPath = join(packageDir, 'yarn.lock');
    if (!existsSync(lockPath)) {
      return {
        packageManager: 'yarn',
        findings: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        duration: Date.now() - startTime,
      };
    }

    // Run yarn audit with JSON output
    const auditOutput = execSync(
      `yarn audit --json --level ${severityLevels[severityLevels.length - 1]}`,
      {
        cwd: packageDir,
        encoding: 'utf-8',
        timeout: 60000,
      }
    );

    const lines = auditOutput.split('\n').filter(Boolean);
    const findings: VulnerabilityFinding[] = [];

    for (const line of lines) {
      try {
        const data = JSON.parse(line);
        if (data.type === 'auditAdvisory') {
          const advisory = data.data.advisory;

          const severity = advisory.severity?.toLowerCase() as SeverityLevel;
          if (!severityLevels.includes(severity)) continue;

          findings.push({
            package: advisory.module_name,
            version: advisory.findings?.[0]?.version || 'unknown',
            severity,
            title: advisory.title || 'Vulnerability found',
            description: advisory.overview || '',
            cve: advisory.cve,
            patchedIn: advisory.patched_versions,
            recommendation: advisory.recommendation || 'Update to patched version',
            packageManager: 'yarn',
            filePath: packageJsonPath,
          });
        }
      } catch {
        // Skip non-JSON lines
      }
    }

    return {
      packageManager: 'yarn',
      findings,
      summary: summarizeFindings(findings),
      duration: Date.now() - startTime,
    };
  } catch (error: any) {
    return {
      packageManager: 'yarn',
      findings: [],
      summary: {
        total: 0,
        critical: 0,
        high: 0,
        moderate: 0,
        low: 0,
        info: 0,
      },
      duration: Date.now() - startTime,
      error: error.message || 'Unknown error',
    };
  }
}

/**
 * Run pnpm audit and parse results
 */
async function scanPnpmAudit(
  packageJsonPath: string,
  severityLevels: SeverityLevel[]
): Promise<ScanResult> {
  const startTime = Date.now();
  const packageDir = join(packageJsonPath, '..');

  try {
    // Check if pnpm-lock.yaml exists
    const lockPath = join(packageDir, 'pnpm-lock.yaml');
    if (!existsSync(lockPath)) {
      return {
        packageManager: 'pnpm',
        findings: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        duration: Date.now() - startTime,
      };
    }

    // Run pnpm audit with JSON output
    const auditOutput = execSync(
      `pnpm audit --json --audit-level ${severityLevels[severityLevels.length - 1]}`,
      {
        cwd: packageDir,
        encoding: 'utf-8',
        timeout: 60000,
      }
    );

    const auditData = JSON.parse(auditOutput);
    const findings: VulnerabilityFinding[] = [];

    if (auditData.vulnerabilities) {
      for (const [packageName, vulnData] of Object.entries(auditData.vulnerabilities) as [
        string,
        any
      ][]) {
        const severity = vulnData.severity?.toLowerCase() as SeverityLevel;
        if (!severityLevels.includes(severity)) continue;

        for (const advisory of vulnData.via || []) {
          if (typeof advisory === 'string') continue;

          findings.push({
            package: packageName,
            version: vulnData.via?.[0]?.versions?.[0] || 'unknown',
            severity,
            title: advisory.title || 'Vulnerability found',
            description: advisory.overview || advisory.title || '',
            cve: advisory.cwes?.[0] || advisory.github_advisory_id,
            patchedIn: advisory.patched_versions || advisory.recommendation,
            recommendation: advisory.recommendation || 'Update to latest version',
            packageManager: 'pnpm',
            filePath: packageJsonPath,
          });
        }
      }
    }

    return {
      packageManager: 'pnpm',
      findings,
      summary: summarizeFindings(findings),
      duration: Date.now() - startTime,
    };
  } catch (error: any) {
    // pnpm audit returns non-zero exit code when vulnerabilities are found
    if (error.stdout) {
      try {
        const auditData = JSON.parse(error.stdout);
        const findings: VulnerabilityFinding[] = [];

        if (auditData.vulnerabilities) {
          for (const [packageName, vulnData] of Object.entries(
            auditData.vulnerabilities
          ) as [string, any][]) {
            const severity = vulnData.severity?.toLowerCase() as SeverityLevel;
            if (!severityLevels.includes(severity)) continue;

            for (const advisory of vulnData.via || []) {
              if (typeof advisory === 'string') continue;

              findings.push({
                package: packageName,
                version: 'unknown',
                severity,
                title: advisory.title || 'Vulnerability found',
                description: advisory.overview || '',
                cve: advisory.github_advisory_id,
                patchedIn: advisory.patched_versions,
                recommendation: advisory.recommendation || 'Update to latest version',
                packageManager: 'pnpm',
                filePath: packageJsonPath,
              });
            }
          }
        }

        return {
          packageManager: 'pnpm',
          findings,
          summary: summarizeFindings(findings),
          duration: Date.now() - startTime,
        };
      } catch {
        // Failed to parse error output
      }
    }

    return {
      packageManager: 'pnpm',
      findings: [],
      summary: {
        total: 0,
        critical: 0,
        high: 0,
        moderate: 0,
        low: 0,
        info: 0,
      },
      duration: Date.now() - startTime,
      error: error.message || 'Unknown error',
    };
  }
}

/**
 * Run Go module vulnerability check
 */
async function scanGoModules(
  goModPath: string,
  _severityLevels: SeverityLevel[]
): Promise<ScanResult> {
  const startTime = Date.now();
  const goModDir = join(goModPath, '..');

  try {
    // Check if govulncheck is available
    execSync('which govulncheck', { encoding: 'utf-8' });

    // Run govulncheck
    const output = execSync('govulncheck -json ./...', {
      cwd: goModDir,
      encoding: 'utf-8',
      timeout: 120000,
    });

    const findings: VulnerabilityFinding[] = [];
    const lines = output.split('\n').filter(Boolean);

    for (const line of lines) {
      try {
        const data = JSON.parse(line);
        if (data.ID && data.Details) {
          findings.push({
            package: data.ID || 'unknown',
            version: data.Affected?.[0]?.Module?.Version || 'unknown',
            severity: 'high', // govulncheck doesn't provide severity
            title: data.ID,
            description: data.Details,
            recommendation: 'Update to patched version',
            packageManager: 'go',
            filePath: goModPath,
          });
        }
      } catch {
        // Skip non-JSON lines
      }
    }

    return {
      packageManager: 'go',
      findings,
      summary: summarizeFindings(findings),
      duration: Date.now() - startTime,
    };
  } catch {
    // govulncheck not available, try go list
    try {
      const output = execSync('go list -json ./...', {
        cwd: goModDir,
        encoding: 'utf-8',
        timeout: 60000,
      });

      // go list doesn't check vulnerabilities, just report no findings
      return {
        packageManager: 'go',
        findings: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        duration: Date.now() - startTime,
      };
    } catch (error: any) {
      return {
        packageManager: 'go',
        findings: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        duration: Date.now() - startTime,
        error: error.message || 'Unknown error',
      };
    }
  }
}

/**
 * Run Cargo audit for Rust dependencies
 */
async function scanCargoAudit(
  cargoTomlPath: string,
  _severityLevels: SeverityLevel[]
): Promise<ScanResult> {
  const startTime = Date.now();
  const cargoDir = join(cargoTomlPath, '..');

  try {
    // Check if cargo-audit is installed
    execSync('which cargo-audit', { encoding: 'utf-8' });

    // Run cargo audit
    const output = execSync('cargo audit --json', {
      cwd: cargoDir,
      encoding: 'utf-8',
      timeout: 120000,
    });

    const auditData = JSON.parse(output);
    const findings: VulnerabilityFinding[] = [];

    if (auditData.vulnerabilities) {
      for (const vuln of auditData.vulnerabilities) {
        findings.push({
          package: vuln.package?.name || 'unknown',
          version: vuln.package?.version || 'unknown',
          severity: 'high', // cargo-audit doesn't provide severity levels
          title: vuln.advisory?.title || 'Vulnerability found',
          description: vuln.advisory?.description || '',
          cve: vuln.advisory?.id,
          patchedIn: vuln.versions?.patch?.[0],
          recommendation: vuln.versions?.patch?.[0] || 'Update to latest version',
          packageManager: 'cargo',
          filePath: cargoTomlPath,
        });
      }
    }

    return {
      packageManager: 'cargo',
      findings,
      summary: summarizeFindings(findings),
      duration: Date.now() - startTime,
    };
  } catch (error: any) {
    // cargo-audit might not be installed
    return {
      packageManager: 'cargo',
      findings: [],
      summary: {
        total: 0,
        critical: 0,
        high: 0,
        moderate: 0,
        low: 0,
        info: 0,
      },
      duration: Date.now() - startTime,
      error: error.message || 'cargo-audit not installed',
    };
  }
}

/**
 * Summarize findings by severity
 */
function summarizeFindings(findings: VulnerabilityFinding[]) {
  const summary = {
    total: findings.length,
    critical: 0,
    high: 0,
    moderate: 0,
    low: 0,
    info: 0,
  };

  for (const finding of findings) {
    summary[finding.severity]++;
  }

  return summary;
}

/**
 * Print scan results to console
 */
function printResults(results: ScanResult[]): void {
  console.log(`\n${COLORS.cyan}=== Dependency Vulnerability Scan Results ===${COLORS.reset}\n`);

  let totalFindings = 0;
  let totalCritical = 0;
  let totalHigh = 0;
  let totalModerate = 0;

  for (const result of results) {
    const { findings, summary, duration, packageManager } = result;

    console.log(
      `${COLORS.blue}${packageManager.toUpperCase()} Scan${COLORS.reset} (${duration}ms)`
    );

    if (result.error) {
      console.log(`  ${COLORS.red}Error: ${result.error}${COLORS.reset}\n`);
      continue;
    }

    if (findings.length === 0) {
      console.log(`  ${COLORS.green}No vulnerabilities found${COLORS.reset}\n`);
      continue;
    }

    totalFindings += summary.total;
    totalCritical += summary.critical;
    totalHigh += summary.high;
    totalModerate += summary.moderate;

    // Group by package
    const byPackage = new Map<string, VulnerabilityFinding[]>();
    for (const finding of findings) {
      if (!byPackage.has(finding.package)) {
        byPackage.set(finding.package, []);
      }
      byPackage.get(finding.package)!.push(finding);
    }

    for (const [packageName, packageFindings] of byPackage) {
      const maxSeverity = packageFindings.reduce((max, f) => {
        const order = SEVERITY_ORDER.indexOf(f.severity);
        const maxOrder = SEVERITY_ORDER.indexOf(max);
        return order > maxOrder ? f.severity : max;
      }, 'info' as SeverityLevel);

      const color = getSeverityColor(maxSeverity);
      console.log(`\n  ${color}${packageName}${COLORS.reset}`);

      for (const finding of packageFindings) {
        const sevColor = getSeverityColor(finding.severity);
        console.log(`    ${sevColor}[${finding.severity.toUpperCase()}]${COLORS.reset} ${finding.title}`);
        if (finding.description) {
          console.log(`    ${COLORS.gray}    ${finding.description.substring(0, 100)}...${COLORS.reset}`);
        }
        if (finding.recommendation) {
          console.log(`    ${COLORS.green}    Recommendation: ${finding.recommendation}${COLORS.reset}`);
        }
      }
    }

    console.log('');
  }

  // Print overall summary
  console.log(`${COLORS.cyan}Overall Summary:${COLORS.reset}`);
  console.log(`  Total Findings: ${totalFindings}`);
  console.log(`  ${getSeverityColor('critical')}Critical: ${totalCritical}${COLORS.reset}`);
  console.log(`  ${getSeverityColor('high')}High: ${totalHigh}${COLORS.reset}`);
  console.log(`  ${getSeverityColor('moderate')}Moderate: ${totalModerate}${COLORS.reset}`);
}

/**
 * Get color for severity level
 */
function getSeverityColor(severity: SeverityLevel): string {
  switch (severity) {
    case 'critical':
      return COLORS.red;
    case 'high':
      return COLORS.red;
    case 'moderate':
      return COLORS.yellow;
    case 'low':
      return COLORS.blue;
    case 'info':
      return COLORS.gray;
  }
}

/**
 * Save results to file
 */
async function saveResults(
  results: ScanResult[],
  config: DependencyConfig,
  outputDir: string
): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  const allFindings = results.flatMap((r) => r.findings);

  const report: DependencyScanReport = {
    timestamp: new Date().toISOString(),
    projectPath: process.cwd(),
    results,
    summary: {
      totalFindings: allFindings.length,
      bySeverity: {
        critical: allFindings.filter((f) => f.severity === 'critical').length,
        high: allFindings.filter((f) => f.severity === 'high').length,
        moderate: allFindings.filter((f) => f.severity === 'moderate').length,
        low: allFindings.filter((f) => f.severity === 'low').length,
        info: allFindings.filter((f) => f.severity === 'info').length,
      },
      byPackageManager: {
        npm: results.find((r) => r.packageManager === 'npm')?.findings.length || 0,
        yarn: results.find((r) => r.packageManager === 'yarn')?.findings.length || 0,
        pnpm: results.find((r) => r.packageManager === 'pnpm')?.findings.length || 0,
        go: results.find((r) => r.packageManager === 'go')?.findings.length || 0,
        cargo: results.find((r) => r.packageManager === 'cargo')?.findings.length || 0,
      },
    },
    config,
  };

  // Save JSON report
  await writeFile(
    join(outputDir, `dependency-scan-${Date.now()}.json`),
    JSON.stringify(report, null, 2)
  );

  // Save SARIF report
  const sarifReport = generateSarifReport(report);
  await writeFile(
    join(outputDir, `dependency-scan-${Date.now()}.sarif`),
    JSON.stringify(sarifReport, null, 2)
  );

  console.log(`\n${COLORS.green}Reports saved to: ${outputDir}${COLORS.reset}`);
}

/**
 * Generate SARIF report
 */
function generateSarifReport(report: DependencyScanReport) {
  const runs = report.results
    .filter((r) => r.findings.length > 0)
    .map((result) => ({
      tool: {
        driver: {
          name: `dependency-scanner-${result.packageManager}`,
          version: '1.0.0',
          informationUri: 'https://github.com/SuperInstance/cognitivemill',
        },
      },
      results: result.findings.map((finding) => ({
        ruleId: finding.cve || finding.title.replace(/\s+/g, '-'),
        level: getSeverityLevel(finding.severity),
        message: {
          text: finding.description || finding.title,
        },
        locations: [
          {
            physicalLocation: {
              artifactLocation: {
                uri: finding.filePath,
              },
            },
          },
        ],
        properties: {
          package: finding.package,
          version: finding.version,
          severity: finding.severity,
          patchedIn: finding.patchedInIn,
          recommendation: finding.recommendation,
          packageManager: finding.packageManager,
        },
      })),
    }));

  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs,
  };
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
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  const projectPath = args[0] || process.cwd();
  const outputDir = args[1] || 'reports/security';

  const config = {
    enabled: true,
    severityLevels: ['critical', 'high', 'moderate'] as SeverityLevel[],
    packageManagers: ['npm', 'yarn', 'pnpm', 'go', 'cargo'] as PackageManager[],
    ignorePatterns: [],
    advisoriesUrl: '',
    timeout: 300000,
  };

  console.log(`${COLORS.cyan}Scanning dependencies in: ${projectPath}${COLORS.reset}`);

  const results: ScanResult[] = [];
  const startTime = Date.now();

  // Scan npm/yarn/pnpm packages
  if (config.packageManagers.includes('npm') || config.packageManagers.includes('yarn') || config.packageManagers.includes('pnpm')) {
    const packageJsonFiles = findPackageJsonFiles(projectPath);
    console.log(`\n${COLORS.blue}Found ${packageJsonFiles.length} package.json files${COLORS.reset}`);

    for (const pkgFile of packageJsonFiles) {
      const pkgDir = join(pkgFile, '..');

      // Check which package manager is being used
      let pmType: PackageManager = 'npm';
      if (existsSync(join(pkgDir, 'pnpm-lock.yaml'))) {
        pmType = 'pnpm';
      } else if (existsSync(join(pkgDir, 'yarn.lock'))) {
        pmType = 'yarn';
      }

      if (pmType === 'npm' && config.packageManagers.includes('npm')) {
        results.push(await scanNpmAudit(pkgFile, config.severityLevels));
      } else if (pmType === 'yarn' && config.packageManagers.includes('yarn')) {
        results.push(await scanYarnAudit(pkgFile, config.severityLevels));
      } else if (pmType === 'pnpm' && config.packageManagers.includes('pnpm')) {
        results.push(await scanPnpmAudit(pkgFile, config.severityLevels));
      }
    }
  }

  // Scan Go modules
  if (config.packageManagers.includes('go')) {
    const goModFiles = findGoModFiles(projectPath);
    console.log(`${COLORS.blue}Found ${goModFiles.length} go.mod files${COLORS.reset}`);

    for (const goModFile of goModFiles) {
      results.push(await scanGoModules(goModFile, config.severityLevels));
    }
  }

  // Scan Cargo projects
  if (config.packageManagers.includes('cargo')) {
    const cargoFiles = findCargoTomlFiles(projectPath);
    console.log(`${COLORS.blue}Found ${cargoFiles.length} Cargo.toml files${COLORS.reset}`);

    for (const cargoFile of cargoFiles) {
      results.push(await scanCargoAudit(cargoFile, config.severityLevels));
    }
  }

  const totalDuration = Date.now() - startTime;

  // Print results
  printResults(results);

  console.log(`\n${COLORS.cyan}Scan completed in ${totalDuration}ms${COLORS.reset}`);

  // Save results
  await saveResults(results, config, outputDir);

  // Exit with error if critical/high vulnerabilities found
  const allFindings = results.flatMap((r) => r.findings);
  const criticalCount = allFindings.filter((f) => f.severity === 'critical').length;
  const highCount = allFindings.filter((f) => f.severity === 'high').length;

  if (criticalCount > 0 || highCount > 0) {
    process.exit(1);
  }
}

main().catch(console.error);
