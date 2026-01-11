#!/usr/bin/env -S node --loader ts-node/esm
/**
 * Secret Detection Scanner
 *
 * Scans codebase for potential secrets, credentials, and sensitive data:
 * - API keys (AWS, GitHub, OpenAI, etc.)
 * - Database connection strings
 * - JWT tokens
 * - Private keys and certificates
 * - Passwords in configuration
 * - High-entropy strings
 *
 * Uses pattern matching and entropy analysis to identify potential secrets.
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'fs';
import { join, relative, extname } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import type { SecretPattern, SecretConfig, SeverityLevel } from './config.js';

interface SecretFinding {
  file: string;
  line: number;
  column: number;
  type: string;
  pattern: string;
  matchedText: string;
  severity: SeverityLevel;
  description: string;
  recommendation: string;
  entropy?: number;
  context?: string;
}

interface SecretScanResult {
  timestamp: string;
  projectPath: string;
  findings: SecretFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
    byType: Record<string, number>;
  };
  filesScanned: number;
  duration: number;
}

interface SecretScanIgnoreEntry {
  pattern: string;
  reason?: string;
  expires?: string;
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
 * Default secret patterns
 */
const DEFAULT_PATTERNS: SecretPattern[] = [
  {
    name: 'aws-access-key',
    pattern: /(?:A3T[A-Z0-9]|AKIA|ASIA)[A-Z0-9]{16}/,
    description: 'AWS Access Key ID',
    severity: 'critical',
  },
  {
    name: 'aws-secret-key',
    pattern: /(?<![A-Z0-9])[A-Z0-9]{40}(?![A-Z0-9])/,
    description: 'AWS Secret Access Key',
    severity: 'critical',
  },
  {
    name: 'aws-mws-key',
    pattern: /amzn\.mws\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    description: 'Amazon MWS Auth Token',
    severity: 'critical',
  },
  {
    name: 'github-token',
    pattern: /ghp_[a-zA-Z0-9]{36}/,
    description: 'GitHub Personal Access Token',
    severity: 'critical',
  },
  {
    name: 'github-oauth',
    pattern: /gho_[a-zA-Z0-9]{36}/,
    description: 'GitHub OAuth Access Token',
    severity: 'critical',
  },
  {
    name: 'github-app',
    pattern: /(ghu|ghs)_[a-zA-Z0-9]{36}/,
    description: 'GitHub App Token',
    severity: 'critical',
  },
  {
    name: 'github-refresh',
    pattern: /ghr_[a-zA-Z0-9]{36}/,
    description: 'GitHub Refresh Token',
    severity: 'critical',
  },
  {
    name: 'slack-token',
    pattern: /xox[baprs]-[a-zA-Z0-9-]+/,
    description: 'Slack Bot/User Token',
    severity: 'critical',
  },
  {
    name: 'slack-webhook',
    pattern: /hooks\.slack\.com\/services\/[A-Z0-9]{9,}/,
    description: 'Slack Webhook URL',
    severity: 'high',
  },
  {
    name: 'stripe-key',
    pattern: /(?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{24,}/,
    description: 'Stripe API Key',
    severity: 'critical',
  },
  {
    name: 'stripe-webhook',
    pattern: /whsec_[a-zA-Z0-9]{24,}/,
    description: 'Stripe Webhook Secret',
    severity: 'critical',
  },
  {
    name: 'google-api-key',
    pattern: /AIza[a-zA-Z0-9_\-]{35}/,
    description: 'Google API Key',
    severity: 'high',
  },
  {
    name: 'google-oauth',
    pattern: /[0-9]+-[a-zA-Z0-9_]{32}\.apps\.googleusercontent\.com/,
    description: 'Google OAuth Client ID',
    severity: 'high',
  },
  {
    name: 'google-service-account',
    pattern: /"type":\s*"service_account"/,
    description: 'Google Service Account Credentials',
    severity: 'critical',
  },
  {
    name: 'openai-key',
    pattern: /sk-[a-zA-Z0-9]{48}/,
    description: 'OpenAI API Key',
    severity: 'critical',
  },
  {
    name: 'anthropic-key',
    pattern: /sk-ant-[a-zA-Z0-9_\-]{95}/,
    description: 'Anthropic API Key',
    severity: 'critical',
  },
  {
    name: 'cohere-key',
    pattern: /[a-zA-Z0-9]{40}/,
    description: 'Cohere API Key (potential)',
    severity: 'high',
  },
  {
    name: 'huggingface-key',
    pattern: /hf_[a-zA-Z0-9]{34}/,
    description: 'Hugging Face API Token',
    severity: 'high',
  },
  {
    name: 'azure-key',
    pattern: /[a-zA-Z0-9]{32}\.database\.azure\.com/,
    description: 'Azure Database Connection String',
    severity: 'high',
  },
  {
    name: 'azure-storage-key',
    pattern: /[a-zA-Z0-9/+]{88}==/,
    description: 'Azure Storage Account Key',
    severity: 'critical',
  },
  {
    name: 'firebase-key',
    pattern: /AAAA[A-Za-z0-9_-]{7}:[A-Za-z0-9_-]{140}/,
    description: 'Firebase Private Key',
    severity: 'critical',
  },
  {
    name: 'jwt-token',
    pattern: /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/,
    description: 'JWT Token',
    severity: 'moderate',
  },
  {
    name: 'database-url',
    pattern: /(?:postgres|mysql|mongodb|redis|postgresql):\/\/[^\s'"`<>]+@[^\s'"`<>]+/,
    description: 'Database Connection URL with credentials',
    severity: 'critical',
  },
  {
    name: 'connection-string',
    pattern: /(?:Server|Data Source|Host)[a-zA-Z0-9\s=]*;[a-zA-Z0-9\s=]*User Id[a-zA-Z0-9\s=]*;[a-zA-Z0-9\s=]*Password/i,
    description: 'Database Connection String',
    severity: 'critical',
  },
  {
    name: 'private-key',
    pattern: /-----BEGIN[A-Z\s]+PRIVATE KEY-----/,
    description: 'Private Key Header',
    severity: 'critical',
  },
  {
    name: 'rsa-private-key',
    pattern: /-----BEGIN RSA PRIVATE KEY-----/,
    description: 'RSA Private Key',
    severity: 'critical',
  },
  {
    name: 'ec-private-key',
    pattern: /-----BEGIN EC PRIVATE KEY-----/,
    description: 'EC Private Key',
    severity: 'critical',
  },
  {
    name: 'openssh-private-key',
    pattern: /-----BEGIN OPENSSH PRIVATE KEY-----/,
    description: 'OpenSSH Private Key',
    severity: 'critical',
  },
  {
    name: 'pgp-private-key',
    pattern: /-----BEGIN PGP PRIVATE KEY BLOCK-----/,
    description: 'PGP Private Key Block',
    severity: 'critical',
  },
  {
    name: 'api-key-generic',
    pattern: /(?:api[_-]?key|apikey|api-key)\s*[:=]\s*["']?[a-zA-Z0-9_\-]{20,}/i,
    description: 'Generic API Key',
    severity: 'moderate',
  },
  {
    name: 'bearer-token',
    pattern: /bearer\s+[a-zA-Z0-9_\-\.]{20,}/i,
    description: 'Bearer Token',
    severity: 'high',
  },
  {
    name: 'basic-auth',
    pattern: /basic\s+[a-zA-Z0-9_\-]{20,}/i,
    description: 'Basic Auth Token',
    severity: 'moderate',
  },
  {
    name: 'mailchimp-key',
    pattern: /[0-9a-f]{32}-us[0-9]{1,2}/,
    description: 'Mailchimp API Key',
    severity: 'high',
  },
  {
    name: 'mailgun-key',
    pattern: /key-[0-9a-zA-Z]{32}/,
    description: 'Mailgun API Key',
    severity: 'high',
  },
  {
    name: 'twilio-key',
    pattern: /AC[a-zA-Z0-9_\-]{32}/,
    description: 'Twilio Account SID',
    severity: 'high',
  },
  {
    name: 'sendgrid-key',
    pattern: /SG\.[a-zA-Z0-9_\-]{22}\.[a-zA-Z0-9_\-]{43}/,
    description: 'SendGrid API Key',
    severity: 'high',
  },
  {
    name: 'shippo-key',
    pattern: /shippo_(test|live)_[a-zA-Z0-9]{40}/,
    description: 'Shippo API Token',
    severity: 'high',
  },
  {
    name: 'twitter-bearer',
    pattern: /AAAAAAAA[A-zA-Z0-9%]{96}/,
    description: 'Twitter Bearer Token',
    severity: 'high',
  },
  {
    name: 'heroku-key',
    pattern: /[a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12}\.herokuapp\.com/,
    description: 'Heroku App URL',
    severity: 'moderate',
  },
  {
    name: 'atlassian-key',
    pattern: /(?:Bearer\s+)?[a-zA-Z0-9]{24}/,
    description: 'Atlassian API Token (potential)',
    severity: 'moderate',
  },
  {
    name: 'npm-token',
    pattern: /npm_[a-zA-Z0-9_-]{36}/,
    description: 'NPM Access Token',
    severity: 'high',
  },
  {
    name: 'dockerhub-token',
    pattern: /dckr_pat_[a-zA-Z0-9_-]{54}/,
    description: 'Docker Hub Personal Access Token',
    severity: 'high',
  },
  {
    name: 'grafana-key',
    pattern: /eyJrIjoi[a-zA-Z0-9_-]{64}/,
    description: 'Grafana API Key',
    severity: 'moderate',
  },
  {
    name: 'cloudflare-key',
    pattern: /[a-f0-9]{40}|[a-f0-9]{32}/,
    description: 'Cloudflare API Token (potential)',
    severity: 'moderate',
  },
  {
    name: 'datadog-key',
    pattern: /(?:pub|priv)[a-f0-9]{32}/,
    description: 'Datadog API Key',
    severity: 'high',
  },
  {
    name: 'newrelic-key',
    pattern: /NRAK-[A-Z0-9]{27}/,
    description: 'New Relic License Key',
    severity: 'moderate',
  },
  {
    name: 'pagerduty-key',
    pattern: /P[a-zA-Z0-9]{40}/,
    description: 'PagerDuty API Key',
    severity: 'high',
  },
  {
    name: 'auth0-secret',
    pattern: /(?:clientSecret|apiSecret)["']?\s*[:=]\s*["']?[a-zA-Z0-9_\-]{40}/i,
    description: 'Auth0 Client Secret',
    severity: 'critical',
  },
  {
    name: 'shopify-key',
    pattern: /shpat_[a-zA-Z0-9]{32}/,
    description: 'Shopify Custom App Token',
    severity: 'high',
  },
  {
    name: 'square-key',
    pattern: /sq0atp-[a-zA-Z0-9_-]{22}/,
    description: 'Square Access Token',
    severity: 'high',
  },
  {
    name: 'password-in-url',
    pattern: /:\/\/[^\s'"`<>]+:[^\s'"`<>@]+@/,
    description: 'Password in URL',
    severity: 'critical',
  },
  {
    name: 'password-in-code',
    pattern: /(?:password|passwd|pwd)\s*[:=]\s*["'][^"']{8,}["']/i,
    description: 'Hardcoded Password',
    severity: 'moderate',
  },
  {
    name: 'ssh-password',
    pattern: /(?:ssh_pass|sshpassword)\s*[:=]\s*["'][^"']+["']/i,
    description: 'SSH Password in Configuration',
    severity: 'critical',
  },
  {
    name: 'pincode',
    pattern: /(?:pin|pincode|otp)\s*[:=]\s*["']?\d{4,6}["']?/i,
    description: 'Hardcoded PIN/OTP',
    severity: 'high',
  },
  {
    name: 'certificate',
    pattern: /-----BEGIN[A-Z\s]+CERTIFICATE-----/,
    description: 'Certificate',
    severity: 'moderate',
  },
];

/**
 * Calculate Shannon entropy of a string
 */
function calculateEntropy(str: string): number {
  if (!str) return 0;

  const freq: Record<string, number> = {};
  for (const char of str) {
    freq[char] = (freq[char] || 0) + 1;
  }

  let entropy = 0;
  const len = str.length;

  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }

  return entropy;
}

/**
 * Check if a string has high entropy (likely a secret)
 */
function hasHighEntropy(str: string, threshold: number = 4.5): boolean {
  // Only check strings of reasonable length
  if (str.length < 12 || str.length > 100) return false;
  // Skip common patterns that aren't secrets
  if (/^[a-zA-Z\s]+$/.test(str)) return false;
  if (/^[0-9]+$/.test(str)) return false;

  const entropy = calculateEntropy(str);
  return entropy >= threshold;
}

/**
 * Check if path is ignored
 */
function isPathIgnored(
  filePath: string,
  excludePatterns: string[],
  ignoreEntries: SecretScanIgnoreEntry[]
): boolean {
  const normalizedPath = filePath.replace(/\\/g, '/');

  for (const pattern of excludePatterns) {
    const regex = new RegExp(
      pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\?/g, '.')
    );
    if (regex.test(normalizedPath)) {
      return true;
    }
  }

  for (const entry of ignoreEntries) {
    if (entry.expires && new Date(entry.expires) < new Date()) {
      continue; // Expired ignore entry
    }
    const regex = new RegExp(
      entry.pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\?/g, '.')
    );
    if (regex.test(normalizedPath)) {
      return true;
    }
  }

  return false;
}

/**
 * Scan a file for secrets
 */
function scanFile(
  filePath: string,
  rootPath: string,
  patterns: SecretPattern[],
  entropyThreshold: number,
  maxFileSize: number,
  excludePatterns: string[],
  ignoreEntries: SecretScanIgnoreEntry[]
): SecretFinding[] {
  const findings: SecretFinding[] = [];

  // Check if file is ignored
  if (isPathIgnored(filePath, excludePatterns, ignoreEntries)) {
    return findings;
  }

  // Check file size
  let stats;
  try {
    stats = statSync(filePath);
  } catch {
    return findings;
  }

  if (stats.size > maxFileSize) {
    return findings;
  }

  // Read file content
  let content;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return findings;
  }

  const lines = content.split('\n');
  const relativePath = relative(rootPath, filePath).replace(/\\/g, '/');

  // Scan with patterns
  for (const patternConfig of patterns) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const matches = line.matchAll(new RegExp(patternConfig.pattern, 'g'));

      for (const match of matches) {
        if (match.index === undefined) continue;

        const matchedText = match[0] || match.slice(1).join('');

        // Check for false positives
        if (isFalsePositive(matchedText, line)) {
          continue;
        }

        findings.push({
          file: relativePath,
          line: i + 1,
          column: match.index + 1,
          type: patternConfig.name,
          pattern: patternConfig.pattern.toString(),
          matchedText: maskSecret(matchedText),
          severity: patternConfig.severity,
          description: patternConfig.description,
          recommendation: getRecommendation(patternConfig.name),
          context: getContext(lines, i, match.index),
        });
      }
    }
  }

  // Scan for high entropy strings (potential secrets not matched by patterns)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip comment lines
    if (/^\s*(\/\/|#|\*|;|--)/.test(line)) {
      continue;
    }

    // Look for strings that might be secrets
    const stringMatches = [
      ...line.matchAll(/(?:["'])([a-zA-Z0-9_\-]{20,})(?:["'])/g),
      ...line.matchAll(/(?:["'])([a-zA-Z0-9_\-\/=]{40,})(?:["'])/g),
    ];

    for (const match of stringMatches) {
      const candidate = match[1];
      if (!candidate || !hasHighEntropy(candidate, entropyThreshold)) {
        continue;
      }

      // Skip if already matched by a pattern
      const alreadyFound = findings.some(
        (f) => f.line === i + 1 && Math.abs(f.column - (match.index || 0)) < 10
      );
      if (alreadyFound) continue;

      findings.push({
        file: relativePath,
        line: i + 1,
        column: (match.index || 0) + 1,
        type: 'high-entropy-string',
        pattern: 'entropy-analysis',
        matchedText: maskSecret(candidate),
        severity: 'moderate',
        description: 'High entropy string (potential secret)',
        recommendation: 'Review and move to environment variables or secret management',
        entropy: calculateEntropy(candidate),
        context: getContext(lines, i, match.index || 0),
      });
    }
  }

  return findings;
}

/**
 * Check for common false positives
 */
function isFalsePositive(matchedText: string, line: string): boolean {
  // Known safe values
  const safeValues = [
    'null',
    'undefined',
    'true',
    'false',
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '::1',
    'example.com',
    'test.com',
    'development',
    'staging',
    'production',
  ];

  if (safeValues.some((v) => matchedText.toLowerCase().includes(v))) {
    return true;
  }

  // Check if it's in a comment
  const beforeMatch = line.substring(0, line.indexOf(matchedText));
  if (/\s*(\/\/|#|\*|;|--)/.test(beforeMatch)) {
    return true;
  }

  // Check for placeholder patterns
  const placeholderPatterns = [
    /your[_-]?key[_-]?here/i,
    /<[_\w]+>$/,
    /\{[_\w]+\}/,
    /xxx+/i,
    /example[_-]?\w+/i,
    /placeholder/i,
    /change[_-]?me/i,
    /dummy/i,
    /fake/i,
    /test[_-]?token/i,
  ];

  for (const pattern of placeholderPatterns) {
    if (pattern.test(matchedText) || pattern.test(line)) {
      return true;
    }
  }

  return false;
}

/**
 * Mask secret for display
 */
function maskSecret(secret: string): string {
  if (secret.length <= 8) {
    return '*'.repeat(secret.length);
  }
  return secret.substring(0, 4) + '*'.repeat(secret.length - 8) + secret.substring(secret.length - 4);
}

/**
 * Get context around a finding
 */
function getContext(lines: string[], lineIndex: number, column: number): string {
  const startLine = Math.max(0, lineIndex - 1);
  const endLine = Math.min(lines.length, lineIndex + 2);
  const context = lines.slice(startLine, endLine).join('\n');
  return context.substring(0, 200);
}

/**
 * Get recommendation for a secret type
 */
function getRecommendation(type: string): string {
  const recommendations: Record<string, string> = {
    'aws-access-key': 'Remove from code and use AWS IAM roles or environment variables',
    'aws-secret-key': 'Remove from code and use AWS IAM roles or environment variables',
    'github-token': 'Use GitHub Secrets or a secret management service',
    'slack-token': 'Store in environment variables or secret manager',
    'stripe-key': 'Use environment variables or secret management',
    'jwt-token': 'Tokens should not be hardcoded; generate and validate dynamically',
    'database-url': 'Use environment variables for connection strings',
    'private-key': 'Private keys should never be in code; use key management service',
    'api-key-generic': 'Store in environment variables or secret manager',
    'bearer-token': 'Use OAuth flow and store tokens securely',
    'password-in-code': 'Use environment variables or secret management',
    'high-entropy-string': 'Review if this is a secret; move to secure storage',
  };

  return recommendations[type] || 'Move to environment variables or secret management system';
}

/**
 * Load ignore file
 */
function loadIgnoreFile(filePath: string): SecretScanIgnoreEntry[] {
  if (!existsSync(filePath)) {
    return [];
  }

  const content = readFileSync(filePath, 'utf-8');
  const entries: SecretScanIgnoreEntry[] = [];

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    // Parse: pattern # reason expires: YYYY-MM-DD
    const parts = trimmed.split('#');
    const pattern = parts[0].trim();
    if (!pattern) continue;

    const entry: SecretScanIgnoreEntry = { pattern };

    if (parts[1]) {
      const comment = parts.slice(1).join('#').trim();
      const expiresMatch = comment.match(/expires:\s*(\d{4}-\d{2}-\d{2})/i);
      if (expiresMatch) {
        entry.expires = expiresMatch[1];
      } else {
        entry.reason = comment;
      }
    }

    entries.push(entry);
  }

  return entries;
}

/**
 * Recursively scan directory
 */
function scanDirectory(
  dirPath: string,
  rootPath: string,
  patterns: SecretPattern[],
  entropyThreshold: number,
  maxFileSize: number,
  excludePatterns: string[],
  ignoreEntries: SecretScanIgnoreEntry[],
  scanFileExtensions: string[]
): { findings: SecretFinding[]; filesScanned: number } {
  let findings: SecretFinding[] = [];
  let filesScanned = 0;

  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Skip .git and node_modules
        if (
          entry.name === '.git' ||
          entry.name === 'node_modules' ||
          entry.name === '.vscode' ||
          entry.name === '.idea'
        ) {
          continue;
        }
        const subResult = scanDirectory(
          fullPath,
          rootPath,
          patterns,
          entropyThreshold,
          maxFileSize,
          excludePatterns,
          ignoreEntries,
          scanFileExtensions
        );
        findings = findings.concat(subResult.findings);
        filesScanned += subResult.filesScanned;
      } else if (entry.isFile()) {
        const ext = extname(entry.name);
        if (!scanFileExtensions.includes(ext) && !scanFileExtensions.includes('*')) {
          // Check if it's a config file without standard extension
          const name = entry.name.toLowerCase();
          const configFiles = [
            '.env',
            'dockerfile',
            'makefile',
            'gitignore',
            'dockerignore',
          ];
          if (!configFiles.some((cf) => name.includes(cf))) {
            continue;
          }
        }

        filesScanned++;
        const fileFindings = scanFile(
          fullPath,
          rootPath,
          patterns,
          entropyThreshold,
          maxFileSize,
          excludePatterns,
          ignoreEntries
        );
        findings = findings.concat(fileFindings);
      }
    }
  } catch {
    // Directory access error, skip
  }

  return { findings, filesScanned };
}

/**
 * Print results to console
 */
function printResults(result: SecretScanResult): void {
  console.log(`\n${COLORS.cyan}=== Secret Detection Scan Results ===${COLORS.reset}\n`);

  console.log(`Files scanned: ${result.filesScanned}`);
  console.log(`Duration: ${result.duration}ms\n`);

  if (result.findings.length === 0) {
    console.log(`${COLORS.green}No secrets found!${COLORS.reset}\n`);
    return;
  }

  console.log(`${COLORS.yellow}Findings: ${result.summary.total}${COLORS.reset}\n`);

  // Group by file
  const byFile = new Map<string, SecretFinding[]>();
  for (const finding of result.findings) {
    if (!byFile.has(finding.file)) {
      byFile.set(finding.file, []);
    }
    byFile.get(finding.file)!.push(finding);
  }

  for (const [file, fileFindings] of byFile) {
    const maxSeverity = fileFindings.reduce((max, f) => {
      const severityOrder = { critical: 5, high: 4, moderate: 3, low: 2, info: 1 };
      return severityOrder[f.severity] > severityOrder[max] ? f.severity : max;
    }, 'info' as SeverityLevel);

    const color = getSeverityColor(maxSeverity);
    console.log(`\n${color}${file}${COLORS.reset}`);

    for (const finding of fileFindings) {
      const sevColor = getSeverityColor(finding.severity);
      console.log(
        `  ${sevColor}[${finding.severity.toUpperCase()}]${COLORS.reset} Line ${finding.line}: ${finding.type}`
      );
      console.log(`    ${COLORS.gray}${finding.description}${COLORS.reset}`);
      if (finding.context) {
        console.log(`    ${COLORS.gray}Context: ${finding.context.substring(0, 100)}...${COLORS.reset}`);
      }
      console.log(`    ${COLORS.green}Recommendation: ${finding.recommendation}${COLORS.reset}`);
    }
  }

  // Print summary
  console.log(`\n${COLORS.cyan}Summary:${COLORS.reset}`);
  console.log(`  Total: ${result.summary.total}`);
  console.log(`  ${getSeverityColor('critical')}Critical: ${result.summary.critical}${COLORS.reset}`);
  console.log(`  ${getSeverityColor('high')}High: ${result.summary.high}${COLORS.reset}`);
  console.log(
    `  ${getSeverityColor('moderate')}Moderate: ${result.summary.moderate}${COLORS.reset}`
  );

  if (Object.keys(result.summary.byType).length > 0) {
    console.log(`\n${COLORS.cyan}By Type:${COLORS.reset}`);
    for (const [type, count] of Object.entries(result.summary.byType).sort(
      (a, b) => b[1] - a[1]
    )) {
      console.log(`  ${type}: ${count}`);
    }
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
async function saveResults(result: SecretScanResult, outputDir: string): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  // Save JSON report
  await writeFile(
    join(outputDir, `secret-scan-${Date.now()}.json`),
    JSON.stringify(result, null, 2)
  );

  // Save SARIF report
  const sarifReport = generateSarifReport(result);
  await writeFile(
    join(outputDir, `secret-scan-${Date.now()}.sarif`),
    JSON.stringify(sarifReport, null, 2)
  );

  console.log(`\n${COLORS.green}Reports saved to: ${outputDir}${COLORS.reset}`);
}

/**
 * Generate SARIF report
 */
function generateSarifReport(result: SecretScanResult) {
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'secret-scanner',
            version: '1.0.0',
            informationUri: 'https://github.com/SuperInstance/cognitivemill',
            rules: [
              {
                id: 'secret-detected',
                name: 'Secret Detected',
                shortDescription: { text: 'Potential secret or credential found in code' },
                fullDescription: {
                  text: 'A potential secret, credential, or sensitive data was detected in the codebase.',
                },
                helpUri: 'https://cwe.mitre.org/data/definitions/798.html',
                properties: {
                  tags: ['security', 'credentials'],
                  precision: 'medium',
                },
              },
            ],
          },
        },
        results: result.findings.map((finding) => ({
          ruleId: 'secret-detected',
          level: getSeverityLevel(finding.severity),
          message: {
            text: `${finding.type}: ${finding.description}`,
          },
          locations: [
            {
              physicalLocation: {
                artifactLocation: {
                  uri: finding.file,
                },
                region: {
                  startLine: finding.line,
                  startColumn: finding.column,
                },
              },
            },
          ],
          properties: {
            secretType: finding.type,
            matchedText: finding.matchedText,
            entropy: finding.entropy,
            recommendation: finding.recommendation,
          },
        })),
      },
    ],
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
  const scanPath = args[0] || process.cwd();
  const outputDir = args[1] || 'reports/security';

  const config: SecretConfig = {
    enabled: true,
    scanFileTypes: [
      '.js',
      '.ts',
      '.jsx',
      '.tsx',
      '.json',
      '.yml',
      '.yaml',
      '.env',
      '.sh',
      '.py',
      '.go',
      '.rs',
      '.md',
      '.txt',
      '.toml',
      '.conf',
      '*.env*',
    ],
    excludePaths: [
      'node_modules/**',
      'dist/**',
      'build/**',
      '.git/**',
      'coverage/**',
      '**/*.lock',
      '**/*.log',
      '**/pnpm-lock.yaml',
      '**/package-lock.json',
      '**/yarn.lock',
    ],
    entropyThreshold: 4.5,
    customPatterns: [],
    maxFileSize: 1024 * 1024, // 1MB
  };

  // Load ignore file
  const ignoreFilePath = join(scanPath, 'scripts/security/.secretscanignore');
  const ignoreEntries = loadIgnoreFile(ignoreFilePath);

  console.log(`${COLORS.cyan}Scanning for secrets in: ${scanPath}${COLORS.reset}`);

  const startTime = Date.now();

  // Scan directory
  const { findings, filesScanned } = scanDirectory(
    scanPath,
    scanPath,
    DEFAULT_PATTERNS,
    config.entropyThreshold,
    config.maxFileSize,
    config.excludePaths,
    ignoreEntries,
    config.scanFileTypes
  );

  const duration = Date.now() - startTime;

  // Build summary
  const summary = {
    total: findings.length,
    critical: findings.filter((f) => f.severity === 'critical').length,
    high: findings.filter((f) => f.severity === 'high').length,
    moderate: findings.filter((f) => f.severity === 'moderate').length,
    low: findings.filter((f) => f.severity === 'low').length,
    byType: {} as Record<string, number>,
  };

  for (const finding of findings) {
    summary.byType[finding.type] = (summary.byType[finding.type] || 0) + 1;
  }

  const result: SecretScanResult = {
    timestamp: new Date().toISOString(),
    projectPath: scanPath,
    findings,
    summary,
    filesScanned,
    duration,
  };

  // Print results
  printResults(result);

  // Save results
  await saveResults(result, outputDir);

  // Exit with error if critical/high findings
  if (summary.critical > 0 || summary.high > 0) {
    process.exit(1);
  }
}

main().catch(console.error);
