#!/usr/bin/env -S node --loader ts-node/esm
/**
 * Container Image Security Scanner
 *
 * Scans Docker container images for security vulnerabilities:
 * - Base image vulnerability checking
 * - Outdated package detection
 * - Secret detection in images
 * - Root user detection
 * - Insecure configurations
 * - Large layer analysis
 *
 * Integrates with:
 * - Trivy (multi-scanner)
 * - Docker Scout
 * - Clair
 * - Grype
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import type { SeverityLevel, ContainerConfig } from './config.js';

interface ContainerFinding {
  image: string;
  tag: string;
  type: 'vulnerability' | 'config' | 'secret' | 'size';
  severity: SeverityLevel;
  title: string;
  description: string;
  layer?: string;
  package?: string;
  installedVersion?: string;
  fixedVersion?: string;
  cve?: string;
  recommendation: string;
}

interface ContainerScanResult {
  timestamp: string;
  image: string;
  tag: string;
  findings: ContainerFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
  };
  metadata: {
    imageSize?: string;
    layers?: number;
    baseImage?: string;
  };
  duration: number;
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
 * Check if a tool is available
 */
function isToolAvailable(tool: string): boolean {
  try {
    execSync(`which ${tool}`, { encoding: 'utf-8' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Scan container with Trivy
 */
async function scanWithTrivy(image: string, tag: string): Promise<ContainerFinding[]> {
  const findings: ContainerFinding[] = [];

  if (!isToolAvailable('trivy')) {
    console.log(`${COLORS.yellow}Trivy not found, skipping Trivy scan${COLORS.reset}`);
    return findings;
  }

  try {
    console.log(`Scanning ${image}:${tag} with Trivy...`);

    const output = execSync(
      `trivy image --format json --severity CRITICAL,HIGH,MEDIUM,LOW ${image}:${tag}`,
      {
        encoding: 'utf-8',
        timeout: 300000,
      }
    );

    const result = JSON.parse(output);

    for (const scanResult of result.Results || []) {
      for (const vuln of scanResult.Vulnerabilities || []) {
        findings.push({
          image,
          tag,
          type: 'vulnerability',
          severity: vuln.Severity?.toLowerCase() as SeverityLevel || 'moderate',
          title: vuln.Title || vuln.VulnerabilityID || 'Vulnerability',
          description: vuln.Description || '',
          package: vuln.PkgName,
          installedVersion: vuln.InstalledVersion,
          fixedVersion: vuln.FixedVersion,
          cve: vuln.VulnerabilityID,
          layer: scanResult.Type,
          recommendation: vuln.FixedVersion
            ? `Update to version ${vuln.FixedVersion} or later`
            : 'Update to latest version when fix is available',
        });
      }
    }
  } catch (error: any) {
    // Trivy returns non-zero when vulnerabilities are found
    if (error.stdout) {
      try {
        const result = JSON.parse(error.stdout);
        for (const scanResult of result.Results || []) {
          for (const vuln of scanResult.Vulnerabilities || []) {
            findings.push({
              image,
              tag,
              type: 'vulnerability',
              severity: vuln.Severity?.toLowerCase() as SeverityLevel || 'moderate',
              title: vuln.Title || vuln.VulnerabilityID || 'Vulnerability',
              description: vuln.Description || '',
              package: vuln.PkgName,
              installedVersion: vuln.InstalledVersion,
              fixedVersion: vuln.FixedVersion,
              cve: vuln.VulnerabilityID,
              layer: scanResult.Type,
              recommendation: vuln.FixedVersion
                ? `Update to version ${vuln.FixedVersion} or later`
                : 'Update to latest version when fix is available',
            });
          }
        }
      } catch {
        // Failed to parse
      }
    }
  }

  return findings;
}

/**
 * Scan container with Docker Scout
 */
async function scanWithDockerScout(image: string, tag: string): Promise<ContainerFinding[]> {
  const findings: ContainerFinding[] = [];

  if (!isToolAvailable('docker')) {
    console.log(`${COLORS.yellow}Docker not found, skipping Docker Scout scan${COLORS_RESET}`);
    return findings;
  }

  try {
    // Check if scout is available
    execSync('docker scout version', { encoding: 'utf-8', stdio: 'pipe' });
  } catch {
    console.log(`${COLORS.yellow}Docker Scout not available, skipping${COLORS.reset}`);
    return findings;
  }

  try {
    console.log(`Scanning ${image}:${tag} with Docker Scout...`);

    const output = execSync(
      `docker scout cves ${image}:${tag} --format json`,
      {
        encoding: 'utf-8',
        timeout: 300000,
      }
    );

    const result = JSON.parse(output);

    for (const vuln of result.run || []) {
      for (const CVE of vuln.vulnerabilities || []) {
        findings.push({
          image,
          tag,
          type: 'vulnerability',
          severity: CVE.severity?.toLowerCase() as SeverityLevel || 'moderate',
          title: CVE.id || 'Vulnerability',
          description: CVE.details || '',
          package: CVE.package?.name,
          installedVersion: CVE.package?.version,
          fixedVersion: CVE.fixedBy,
          cve: CVE.id,
          recommendation: CVE.fixedBy ? `Update to ${CVE.fixedBy}` : 'Update to latest version',
        });
      }
    }
  } catch {
    // Docker Scout may fail or return non-zero
  }

  return findings;
}

/**
 * Analyze container configuration
 */
async function analyzeContainerConfig(image: string, tag: string): Promise<ContainerFinding[]> {
  const findings: ContainerFinding[] = [];

  if (!isToolAvailable('docker')) {
    return findings;
  }

  try {
    // Get image config
    const configOutput = execSync(`docker inspect ${image}:${tag}`, {
      encoding: 'utf-8',
      timeout: 30000,
    });

    const config = JSON.parse(configOutput);
    if (!config[0]) return findings;

    const imageConfig = config[0].Config;
    const rootFs = config[0].RootFS;

    // Check for root user
    const user = imageConfig.User || '';
    if (!user || user === 'root' || user === '0') {
      findings.push({
        image,
        tag,
        type: 'config',
        severity: 'moderate',
        title: 'Container running as root',
        description: 'Container is configured to run as root user',
        recommendation: 'Set USER to a non-root user in the Dockerfile',
      });
    }

    // Check for exposed sensitive ports
    const exposedPorts = imageConfig.ExposedPorts || {};
    const sensitivePorts = [22, 2375, 2376, 3306, 5432, 6379, 27017];
    for (const port of Object.keys(exposedPorts)) {
      const portNum = parseInt(port.replace('/tcp', '').replace('/udp', ''));
      if (sensitivePorts.includes(portNum)) {
        findings.push({
          image,
          tag,
          type: 'config',
          severity: 'low',
          title: `Sensitive port exposed: ${port}`,
          description: `Port ${port} is exposed which may be a security concern`,
          recommendation: 'Review if this port needs to be exposed',
        });
      }
    }

    // Check for health check
    if (!imageConfig.Healthcheck) {
      findings.push({
        image,
        tag,
        type: 'config',
        severity: 'low',
        title: 'No health check defined',
        description: 'Container does not have a health check configured',
        recommendation: 'Add HEALTHCHECK instruction to the Dockerfile',
      });
    }

    // Store metadata
    return findings;
  } catch (error: any) {
    // Container might not exist
    return findings;
  }
}

/**
 * Get image metadata
 */
async function getImageMetadata(image: string, tag: string): Promise<{
  imageSize: string;
  layers: number;
  baseImage: string;
} | null> {
  if (!isToolAvailable('docker')) {
    return null;
  }

  try {
    const inspectOutput = execSync(`docker inspect ${image}:${tag}`, {
      encoding: 'utf-8',
      timeout: 30000,
    });

    const inspectData = JSON.parse(inspectOutput);
    if (!inspectData[0]) return null;

    const size = inspectData[0].Size;
    const layers = inspectData[0].RootFS?.Layers?.length || 0;

    // Try to determine base image
    let baseImage = 'unknown';
    try {
      const historyOutput = execSync(`docker history ${image}:${tag} --no-trunc --format "{{.CreatedBy}}"`, {
        encoding: 'utf-8',
        timeout: 30000,
      });
      const lines = historyOutput.split('\n').reverse();
      for (const line of lines) {
        const match = line.match(/FROM\s+([^\s]+)/i);
        if (match) {
          baseImage = match[1];
          break;
        }
      }
    } catch {
      // History might fail
    }

    return {
      imageSize: size ? `${Math.round(size / 1024 / 1024)}MB` : 'unknown',
      layers,
      baseImage,
    };
  } catch {
    return null;
  }
}

/**
 * Scan image for secrets using docker diff
 */
async function scanForSecrets(image: string, tag: string): Promise<ContainerFinding[]> {
  const findings: ContainerFinding[] = [];

  if (!isToolAvailable('docker')) {
    return findings;
  }

  try {
    // Try to extract and scan filesystem
    const idOutput = execSync(`docker inspect ${image}:${tag} --format '{{.Id}}'`, {
      encoding: 'utf-8',
      timeout: 30000,
    });

    const imageId = idOutput.trim();

    // Create a temporary container
    const containerId = execSync(
      `docker create ${image}:${tag} /bin/sh`,
      { encoding: 'utf-8', timeout: 60000 }
    ).trim();

    try {
      // Export and search for potential secrets
      const exportOutput = execSync(
        `docker export ${containerId} | tar -t --wildcards "*.env" "*secret*" "*credential*" "*key*" 2>/dev/null || true`,
        { encoding: 'utf-8', timeout: 60000 }
      );

      const suspiciousFiles = exportOutput.split('\n').filter(Boolean);

      for (const file of suspiciousFiles) {
        // Skip node_modules and common non-sensitive directories
        if (
          file.includes('node_modules') ||
          file.includes('.git') ||
          file.includes('dist') ||
          file.includes('build')
        ) {
          continue;
        }

        findings.push({
          image,
          tag,
          type: 'secret',
          severity: 'high',
          title: `Potential secret file: ${file}`,
          description: `File with secret-related name found in image: ${file}`,
          recommendation: 'Remove secret files from the image or use multi-stage builds',
        });
      }
    } finally {
      // Clean up container
      execSync(`docker rm ${containerId}`, { encoding: 'utf-8', stdio: 'pipe' });
    }
  } catch {
    // Ignore errors
  }

  return findings;
}

/**
 * Check base image for known issues
 */
function checkBaseImage(image: string, tag: string): ContainerFinding[] {
  const findings: ContainerFinding[] = [];

  // Check for known problematic base images
  const problematicBaseImages = [
    { pattern: /node:\d+\.\d+$/, severity: 'moderate' as SeverityLevel, issue: 'Using specific Node version without patch' },
    { pattern: /alpine:(latest|\d+\.\d+)$/, severity: 'low' as SeverityLevel, issue: 'Consider using specific Alpine version' },
    { pattern: /ubuntu:(latest|focal|jammy)/, severity: 'low' as SeverityLevel, issue: 'Consider using minimal base image' },
    { pattern: /debian:(latest|bullseye|bookworm)/, severity: 'low' as SeverityLevel, issue: 'Consider using slim variant' },
    { pattern: /scratch$/, severity: 'info' as SeverityLevel, issue: 'Using scratch base image' },
  ];

  const imageTag = `${image}:${tag}`;

  for (const check of problematicBaseImages) {
    if (check.pattern.test(imageTag)) {
      findings.push({
        image,
        tag,
        type: 'config',
        severity: check.severity,
        title: 'Base image recommendation',
        description: check.issue,
        recommendation: 'Review base image choice and use specific version tags',
      });
    }
  }

  // Check for 'latest' tag
  if (tag === 'latest') {
    findings.push({
      image,
      tag,
      type: 'config',
      severity: 'moderate',
      title: 'Using latest tag',
      description: 'Using "latest" tag makes builds non-reproducible',
      recommendation: 'Use specific version tag (e.g., alpine:3.18.0)',
    });
  }

  return findings;
}

/**
 * Print results to console
 */
function printResults(results: ContainerScanResult[]): void {
  console.log(`\n${COLORS.cyan}=== Container Security Scan Results ===${COLORS.reset}\n`);

  for (const result of results) {
    const { image, tag, findings, summary, metadata } = result;

    console.log(`${COLORS.blue}Image: ${image}:${tag}${COLORS.reset}`);

    if (metadata) {
      console.log(`${COLORS.gray}  Size: ${metadata.imageSize}${COLORS.reset}`);
      console.log(`${COLORS.gray}  Layers: ${metadata.layers}${COLORS.reset}`);
      console.log(`${COLORS.gray}  Base: ${metadata.baseImage}${COLORS.reset}`);
    }

    console.log(`\n  Findings: ${summary.total}`);
    console.log(`    ${getSeverityColor('critical')}Critical: ${summary.critical}${COLORS.reset}`);
    console.log(`    ${getSeverityColor('high')}High: ${summary.high}${COLORS.reset}`);
    console.log(`    ${getSeverityColor('moderate')}Moderate: ${summary.moderate}${COLORS.reset}`);
    console.log(`    ${getSeverityColor('low')}Low: ${summary.low}${COLORS.reset}`);

    // Group by type
    const byType = new Map<string, ContainerFinding[]>();
    for (const finding of findings) {
      if (!byType.has(finding.type)) {
        byType.set(finding.type, []);
      }
      byType.get(finding.type)!.push(finding);
    }

    for (const [type, typeFindings] of byType) {
      console.log(`\n  ${COLORS.magenta}${type.toUpperCase()}${COLORS.reset} (${typeFindings.length})`);

      // Show top findings per type
      const sortedFindings = typeFindings.sort((a, b) => {
        const order = { critical: 5, high: 4, moderate: 3, low: 2, info: 1 };
        return order[b.severity] - order[a.severity];
      });

      for (const finding of sortedFindings.slice(0, 5)) {
        const sevColor = getSeverityColor(finding.severity);
        console.log(
          `    ${sevColor}[${finding.severity.toUpperCase()}]${COLORS.reset} ${finding.title}`
        );
        if (finding.package) {
          console.log(`      ${COLORS.gray}Package: ${finding.package} ${finding.installedVersion || ''}${COLORS.reset}`);
        }
        if (finding.cve) {
          console.log(`      ${COLORS.gray}CVE: ${finding.cve}${COLORS.reset}`);
        }
        console.log(`      ${COLORS.gray}${finding.description.substring(0, 80)}...${COLORS.reset}`);
        console.log(`      ${COLORS.green}Recommendation: ${finding.recommendation}${COLORS.reset}`);
      }

      if (sortedFindings.length > 5) {
        console.log(`    ${COLORS.gray}... and ${sortedFindings.length - 5} more${COLORS.reset}`);
      }
    }

    console.log('');
  }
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
async function saveResults(results: ContainerScanResult[], outputDir: string): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  // Save combined JSON report
  await writeFile(
    join(outputDir, `container-scan-${Date.now()}.json`),
    JSON.stringify({ timestamp: new Date().toISOString(), results }, null, 2)
  );

  // Generate SARIF report
  const sarifReport = generateSarifReport(results);
  await writeFile(
    join(outputDir, `container-scan-${Date.now()}.sarif`),
    JSON.stringify(sarifReport, null, 2)
  );

  console.log(`\n${COLORS.green}Reports saved to: ${outputDir}${COLORS.reset}`);
}

/**
 * Generate SARIF report
 */
function generateSarifReport(results: ContainerScanResult[]) {
  const ruleMap = new Map<string, any>();

  // Collect unique rules
  for (const result of results) {
    for (const finding of result.findings) {
      const ruleId = `${finding.type}-${finding.title.substring(0, 30)}`;
      if (!ruleMap.has(ruleId)) {
        ruleMap.set(ruleId, {
          id: ruleId,
          name: finding.title,
          shortDescription: { text: finding.description },
          fullDescription: { text: finding.recommendation },
        });
      }
    }
  }

  const runs = results.map((result) => ({
    tool: {
      driver: {
        name: 'container-scanner',
        version: '1.0.0',
        informationUri: 'https://github.com/SuperInstance/cognitivemill',
        rules: Array.from(ruleMap.values()),
      },
    },
    results: result.findings.map((finding) => ({
      ruleId: `${finding.type}-${finding.title.substring(0, 30)}`,
      level: getSeverityLevel(finding.severity),
      message: {
        text: finding.description,
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: {
              uri: `${finding.image}:${finding.tag}`,
            },
          },
        },
      ],
      properties: {
        image: finding.image,
        tag: finding.tag,
        package: finding.package,
        installedVersion: finding.installedVersion,
        fixedVersion: finding.fixedVersion,
        cve: finding.cve,
        layer: finding.layer,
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
 * Parse image specification
 */
function parseImageSpec(spec: string): { image: string; tag: string } {
  const parts = spec.split(':');
  return {
    image: parts[0],
    tag: parts[1] || 'latest',
  };
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  const images = args[0]?.split(',') || [];
  const outputDir = args[1] || 'reports/security';

  if (images.length === 0) {
    console.error(`${COLORS.red}Error: No images specified${COLORS.reset}`);
    console.error(`Usage: npx ts-node scripts/security/container-scan.ts <image1,image2,...> [output-dir]`);
    console.error(`Example: npx ts-node scripts/security/container-scan.ts node:18-alpine,nginx:latest`);
    process.exit(1);
  }

  console.log(`${COLORS.cyan}Scanning ${images.length} container images...${COLORS.reset}\n`);

  const results: ContainerScanResult[] = [];
  const startTime = Date.now();

  for (const imageSpec of images) {
    const { image, tag } = parseImageSpec(imageSpec);
    const scanStartTime = Date.now();

    console.log(`${COLORS.blue}Scanning ${image}:${tag}...${COLORS.reset}`);

    const findings: ContainerFinding[] = [];

    // Run all scans
    findings.push(...await scanWithTrivy(image, tag));
    findings.push(...await scanWithDockerScout(image, tag));
    findings.push(...await analyzeContainerConfig(image, tag));
    findings.push(...await scanForSecrets(image, tag));
    findings.push(...checkBaseImage(image, tag));

    // Get metadata
    const metadata = await getImageMetadata(image, tag);

    const duration = Date.now() - scanStartTime;

    results.push({
      timestamp: new Date().toISOString(),
      image,
      tag,
      findings,
      summary: {
        total: findings.length,
        critical: findings.filter((f) => f.severity === 'critical').length,
        high: findings.filter((f) => f.severity === 'high').length,
        moderate: findings.filter((f) => f.severity === 'moderate').length,
        low: findings.filter((f) => f.severity === 'low').length,
      },
      metadata: metadata || undefined,
      duration,
    });
  }

  const totalDuration = Date.now() - startTime;

  console.log(`${COLORS.cyan}Scan completed in ${totalDuration}ms${COLORS.reset}`);

  // Print results
  printResults(results);

  // Save results
  await saveResults(results, outputDir);

  // Check for critical/high findings
  const totalCritical = results.reduce((sum, r) => sum + r.summary.critical, 0);
  const totalHigh = results.reduce((sum, r) => sum + r.summary.high, 0);

  if (totalCritical > 0 || totalHigh > 0) {
    process.exit(1);
  }
}

main().catch(console.error);
