#!/usr/bin/env -S node --loader ts-node/esm
/**
 * Static Code Security Analysis Scanner
 *
 * Performs static analysis on codebase to identify security issues:
 * - SQL injection vulnerabilities
 * - XSS vulnerabilities
 * - CSRF protection gaps
 * - Path traversal issues
 * - Command injection risks
 * - Insecure cryptographic practices
 * - Hardcoded secrets
 * - Authentication/authorization issues
 *
 * Supports multiple languages: JavaScript, TypeScript, Python, Go, Rust
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'fs';
import { join, relative, extname } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import type {
  CodeRuleSet,
  CodeRule,
  SeverityLevel,
  CodeAnalysisConfig,
} from './config.js';

interface CodeFinding {
  file: string;
  line: number;
  column: number;
  ruleId: string;
  ruleName: string;
  severity: SeverityLevel;
  category: string;
  description: string;
  recommendation: string;
  codeSnippet: string;
  owaspCategory?: string;
  cwe?: string;
}

interface CodeScanResult {
  timestamp: string;
  projectPath: string;
  findings: CodeFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
    byCategory: Record<string, number>;
    byFile: Record<string, number>;
  };
  filesScanned: number;
  duration: number;
}

interface LanguageAnalyzer {
  extensions: string[];
  analyze: (content: string, filePath: string) => CodeFinding[];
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
 * OWASP Top 10 categories
 */
const OWASP_CATEGORIES = {
  INJECTION: 'A03:2021 - Injection',
  BROKEN_ACCESS_CONTROL: 'A01:2021 - Broken Access Control',
  CRYPTOGRAPHIC_FAILURES: 'A02:2021 - Cryptographic Failures',
  INSECURE_DESIGN: 'A04:2021 - Insecure Design',
  SECURITY_MISCONFIGURATION: 'A05:2021 - Security Misconfiguration',
  VULNERABLE_COMPONENTS: 'A06:2021 - Vulnerable and Outdated Components',
  AUTH_FAILURES: 'A07:2021 - Identification and Authentication Failures',
  DATA_INTEGRITY_FAILURES: 'A08:2021 - Software and Data Integrity Failures',
  LOGGING_FAILURES: 'A09:2021 - Security Logging and Monitoring Failures',
  SSRF: 'A10:2021 - Server-Side Request Forgery',
};

/**
 * CWE mappings
 */
const CWE_MAPPING: Record<string, string> = {
  SQL_INJECTION: 'CWE-89',
  XSS: 'CWE-79',
  CSRF: 'CWE-352',
  PATH_TRAVERSAL: 'CWE-22',
  CMD_INJECTION: 'CWE-78',
  CRYPTO_WEAK: 'CWE-327',
  HARDCODED_SECRET: 'CWE-798',
  AUTH_BYPASS: 'CWE-287',
};

/**
 * JavaScript/TypeScript Analyzer
 */
class JavaScriptAnalyzer implements LanguageAnalyzer {
  extensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];

  private rules: CodeRule[] = [
    // SQL Injection
    {
      id: 'SQL_INJECTION_CONCAT',
      name: 'SQL String Concatenation',
      pattern: /(?:query|execute|raw|sql)\s*\(\s*['"`][^'"`]*\+/g,
      severity: 'critical',
      description: 'SQL query built with string concatenation is vulnerable to injection',
      recommendation: 'Use parameterized queries or prepared statements',
    },
    {
      id: 'SQL_INJECTION_TEMPLATE',
      name: 'SQL Template Literal Injection',
      pattern: /(?:query|execute|raw)\s*\(\s*`[^`]*\$\{/g,
      severity: 'critical',
      description: 'SQL query with template literal is vulnerable to injection',
      recommendation: 'Use parameterized queries with placeholders',
    },
    // XSS
    {
      id: 'XSS_INNERHTML_USER_INPUT',
      name: 'XSS via innerHTML with User Input',
      pattern: /innerHTML\s*=\s*(?:[^;]+?[\[\(]|\w+\s*[\+\)])/g,
      severity: 'high',
      description: 'Setting innerHTML with user input can lead to XSS attacks',
      recommendation: 'Use textContent or sanitize input with DOMPurify',
    },
    {
      id: 'XSS_DANGEROUSLY_SET_HTML',
      name: 'React dangerouslySetInnerHTML',
      pattern: /dangerouslySetInnerHTML:\s*\{\s*__html:/g,
      severity: 'moderate',
      description: 'Using dangerouslySetInnerHTML bypasses React XSS protection',
      recommendation: 'Only use with sanitized content or avoid entirely',
    },
    {
      id: 'XSS_DOCUMENT_WRITE',
      name: 'XSS via document.write',
      pattern: /document\.(?:write|writeln)\s*\(/g,
      severity: 'moderate',
      description: 'document.write can be exploited for XSS',
      recommendation: 'Use DOM manipulation methods instead',
    },
    // Command Injection
    {
      id: 'CMD_INJECTION_EXEC',
      name: 'Command Injection via exec',
      pattern: /(?:exec|execSync|spawn)\s*\(\s*[^)]*\+/g,
      severity: 'critical',
      description: 'Command execution with user input can lead to injection',
      recommendation: 'Use input validation and allow-list for commands',
    },
    {
      id: 'CMD_INJECTION_CHILD_PROCESS',
      name: 'Child Process Injection',
      pattern: /child_process\.(?:exec|spawn)\s*\([^)]*[\+\[\]]/g,
      severity: 'critical',
      description: 'Child process execution with concatenated input',
      recommendation: 'Use input sanitization and parameterized commands',
    },
    // Path Traversal
    {
      id: 'PATH_TRAVERSAL_READ_FILE',
      name: 'Path Traversal in File Read',
      pattern: /(?:readFile|readFileSync)\s*\(\s*[^)]*\+/g,
      severity: 'high',
      description: 'File operations with user input can lead to path traversal',
      recommendation: 'Validate and sanitize file paths, use path.resolve() and path.normalize()',
    },
    {
      id: 'PATH_TRAVERSAL_USER_INPUT',
      name: 'Path Traversal with User Input',
      pattern: /path\.join\s*\([^)]*\.\.\./g,
      severity: 'moderate',
      description: 'Path join with user input may allow directory traversal',
      recommendation: 'Validate paths and ensure they stay within expected directories',
    },
    // Cryptography
    {
      id: 'CRYPTO_WEAK_ALGORITHM',
      name: 'Weak Cryptographic Algorithm',
      pattern: /createHash\s*\(\s*['"`](?:md5|sha1)['"`]/gi,
      severity: 'moderate',
      description: 'MD5 and SHA1 are considered weak cryptographic hash functions',
      recommendation: 'Use SHA-256 or stronger algorithms',
    },
    {
      id: 'CRYPTO_INSECURE_IV',
      name: 'Insecure or Static IV',
      pattern: /createCipheriv\s*\(\s*[^,]+,\s*[^,]+,\s*(?:Buffer\.from\s*\(['"`]0{16}/g,
      severity: 'moderate',
      description: 'Static initialization vector weakens encryption',
      recommendation: 'Use a cryptographically random IV for each encryption',
    },
    {
      id: 'CRYPTO_WEAK_KEY_SIZE',
      name: 'Weak Encryption Key Size',
      pattern: /randomBytes\s*\(\s*(?:8|12|16)\s*\)/g,
      severity: 'low',
      description: 'Key size may be too small for secure encryption',
      recommendation: 'Use at least 32 bytes (256 bits) for encryption keys',
    },
    {
      id: 'INSECURE_RANDOM',
      name: 'Insecure Random Number Generation',
      pattern: /Math\.random\s*\(\)/g,
      severity: 'low',
      description: 'Math.random() is not cryptographically secure',
      recommendation: 'Use crypto.randomBytes() or crypto.getRandomValues() for security',
    },
    // Hardcoded Secrets
    {
      id: 'SECRET_PASSWORD',
      name: 'Hardcoded Password',
      pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"`][^'"`]{8,}['"`]/gi,
      severity: 'high',
      description: 'Hardcoded password found in code',
      recommendation: 'Use environment variables or secret management',
    },
    {
      id: 'SECRET_API_KEY',
      name: 'Hardcoded API Key',
      pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*['"`][a-zA-Z0-9_\-]{20,}['"`]/gi,
      severity: 'high',
      description: 'Hardcoded API key found in code',
      recommendation: 'Use environment variables or secret management',
    },
    {
      id: 'SECRET_TOKEN',
      name: 'Hardcoded Token',
      pattern: /(?:token|auth|bearer)\s*[:=]\s*['"`][a-zA-Z0-9_\-]{20,}['"`]/gi,
      severity: 'high',
      description: 'Hardcoded authentication token found',
      recommendation: 'Use environment variables or secret management',
    },
    // Authentication/Authorization
    {
      id: 'AUTH_NO_HTTPS',
      name: 'Non-HTTPS Authentication Endpoint',
      pattern: /http:\/\/(?:api\.|auth\.|login\.|id\.)/gi,
      severity: 'critical',
      description: 'Authentication endpoint using HTTP instead of HTTPS',
      recommendation: 'Always use HTTPS for authentication',
    },
    {
      id: 'AUTH_TOKEN_IN_URL',
      name: 'Token in URL Parameter',
      pattern: /(?:token|key|auth)\s*=\s*[^&\s]{10,}/g,
      severity: 'moderate',
      description: 'Authentication token passed in URL may be logged',
      recommendation: 'Use Authorization header instead',
    },
    {
      id: 'AUTH_WEAK_PASSWORD_REQUIREMENT',
      name: 'Weak Password Requirement',
      pattern: /password\.length\s*[<]\s*(?:6|7|8)/g,
      severity: 'low',
      description: 'Password requirement may be too weak',
      recommendation: 'Require at least 12 characters with complexity',
    },
    // Insecure Dependencies
    {
      id: 'INSECURE_EVAL',
      name: 'Use of eval()',
      pattern: /eval\s*\(/g,
      severity: 'high',
      description: 'Using eval() allows arbitrary code execution',
      recommendation: 'Use alternatives like JSON.parse() for JSON data',
    },
    {
      id: 'INSECURE_FUNCTION',
      name: 'Use of Function() constructor',
      pattern: /new\s+Function\s*\(/g,
      severity: 'high',
      description: 'Function constructor allows arbitrary code execution',
      recommendation: 'Use safer alternatives',
    },
    {
      id: 'INSECURE_SETTIMEOUT',
      name: 'Code in setTimeout/setInterval',
      pattern: /set(?:Timeout|Interval)\s*\(\s*['"`][^'"`]*[\+\(]/g,
      severity: 'moderate',
      description: 'Passing code strings to setTimeout is dangerous',
      recommendation: 'Pass function references instead',
    },
    // CORS/Missing Security Headers
    {
      id: 'CORS_ANY_ORIGIN',
      name: 'Permissive CORS Policy',
      pattern: /origin:\s*['"`]\*['"`]/gi,
      severity: 'moderate',
      description: 'Allowing any origin in CORS is insecure',
      recommendation: 'Specify allowed origins explicitly',
    },
    {
      id: 'MISSING_CSRF_PROTECTION',
      name: 'Potential Missing CSRF Protection',
      pattern: /app\.(?:post|put|patch|delete)\s*\(/g,
      severity: 'low',
      description: 'State-changing routes should have CSRF protection',
      recommendation: 'Implement CSRF tokens for state-changing operations',
    },
    // Session Security
    {
      id: 'SESSION_COOKIE_INSECURE',
      name: 'Insecure Session Cookie',
      pattern: /session\s*[=.]|cookie\s*\([^)]*httpOnly:\s*false/gi,
      severity: 'moderate',
      description: 'Session cookie may not have secure flags set',
      recommendation: 'Set httpOnly, secure, and sameSite flags',
    },
    {
      id: 'SESSION_ID_IN_URL',
      name: 'Session ID in URL',
      pattern: /(?:session|sid)\s*=\s*[^&\s]{20,}/g,
      severity: 'high',
      description: 'Session identifier in URL can be leaked via referer header',
      recommendation: 'Store session IDs in cookies with secure flags',
    },
  ];

  analyze(content: string, filePath: string): CodeFinding[] {
    const findings: CodeFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const rule of this.rules) {
        const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
        let match;

        // Reset regex state
        regex.lastIndex = 0;

        while ((match = regex.exec(line)) !== null) {
          // Skip comment lines
          if (/^\s*(\/\/|\/\*|\*|\s*\/\/)/.test(line)) {
            continue;
          }

          findings.push({
            file: relative(process.cwd(), filePath),
            line: i + 1,
            column: (match.index || 0) + 1,
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            category: this.getCategory(rule.id),
            description: rule.description,
            recommendation: rule.recommendation,
            codeSnippet: line.trim().substring(0, 100),
            owaspCategory: this.getOWASPCategory(rule.id),
            cwe: CWE_MAPPING[this.getCategory(rule.id)],
          });
        }
      }
    }

    return findings;
  }

  private getCategory(ruleId: string): string {
    if (ruleId.startsWith('SQL_')) return 'INJECTION';
    if (ruleId.startsWith('XSS_')) return 'XSS';
    if (ruleId.startsWith('CSRF_')) return 'CSRF';
    if (ruleId.startsWith('CMD_')) return 'CMD_INJECTION';
    if (ruleId.startsWith('PATH_')) return 'PATH_TRAVERSAL';
    if (ruleId.startsWith('CRYPTO_') || ruleId.startsWith('INSECURE_RANDOM')) return 'CRYPTOGRAPHY';
    if (ruleId.startsWith('SECRET_')) return 'HARDCODED_SECRET';
    if (ruleId.startsWith('AUTH_') || ruleId.startsWith('SESSION_')) return 'AUTHENTICATION';
    if (ruleId.startsWith('INSECURE_')) return 'INSECURE_DEPENDENCIES';
    return 'SECURITY_MISCONFIGURATION';
  }

  private getOWASPCategory(ruleId: string): string {
    if (ruleId.startsWith('SQL_') || ruleId.startsWith('CMD_')) return OWASP_CATEGORIES.INJECTION;
    if (ruleId.startsWith('XSS_')) return OWASP_CATEGORIES.SECURITY_MISCONFIGURATION;
    if (ruleId.startsWith('CRYPTO_')) return OWASP_CATEGORIES.CRYPTOGRAPHIC_FAILURES;
    if (ruleId.startsWith('SECRET_')) return OWASP_CATEGORIES.CRYPTOGRAPHIC_FAILURES;
    if (ruleId.startsWith('AUTH_')) return OWASP_CATEGORIES.AUTH_FAILURES;
    return OWASP_CATEGORIES.SECURITY_MISCONFIGURATION;
  }
}

/**
 * Python Analyzer
 */
class PythonAnalyzer implements LanguageAnalyzer {
  extensions = ['.py', '.pyi'];

  private rules: CodeRule[] = [
    {
      id: 'PY_SQL_INJECTION',
      name: 'Python SQL Injection',
      pattern: /(?:execute|executemany)\s*\(\s*['"`][^'"`]*%s/g,
      severity: 'critical',
      description: 'SQL query with string formatting is vulnerable to injection',
      recommendation: 'Use parameterized queries with ? or %s placeholders',
    },
    {
      id: 'PY_SQL_INJECTION_FORMAT',
      name: 'Python SQL Injection via format',
      pattern: /(?:execute|executemany)\s*\(\s*['"`][^'"`]*\.format/g,
      severity: 'critical',
      description: 'SQL query with .format() is vulnerable to injection',
      recommendation: 'Use parameterized queries',
    },
    {
      id: 'PY_SQL_INJECTION_FSTRING',
      name: 'Python SQL Injection via f-string',
      pattern: /(?:execute|executemany)\s*\(\s*f['"`][^'"`]*\{/g,
      severity: 'critical',
      description: 'SQL query with f-string is vulnerable to injection',
      recommendation: 'Use parameterized queries',
    },
    {
      id: 'PY_CMD_INJECTION',
      name: 'Python Command Injection',
      pattern: /(?:os\.system|subprocess\.(?:call|run|Popen))\s*\(\s*[^)]*\+/g,
      severity: 'critical',
      description: 'Command execution with user input can lead to injection',
      recommendation: 'Use subprocess with shell=False and input validation',
    },
    {
      id: 'PY_EVAL',
      name: 'Use of eval() in Python',
      pattern: /eval\s*\(/g,
      severity: 'high',
      description: 'Using eval() allows arbitrary code execution',
      recommendation: 'Use ast.literal_eval() for safe evaluation',
    },
    {
      id: 'PY_PICKLE_UNSAFE',
      name: 'Unsafe Pickle Usage',
      pattern: /pickle\.loads?\s*\(/g,
      severity: 'high',
      description: 'Pickle can execute arbitrary code during deserialization',
      recommendation: 'Use JSON or safer serialization formats',
    },
    {
      id: 'PY_YAML_UNSAFE',
      name: 'Unsafe YAML Loading',
      pattern: /yaml\.load\s*\(/g,
      severity: 'high',
      description: 'yaml.load() can execute arbitrary code',
      recommendation: 'Use yaml.safe_load() instead',
    },
    {
      id: 'PY_WEAK_CRYPTO',
      name: 'Weak Cryptographic Algorithm',
      pattern: /hashlib\.(?:md5|sha1)\s*\(/g,
      severity: 'moderate',
      description: 'MD5 and SHA1 are weak cryptographic hash functions',
      recommendation: 'Use SHA-256 or stronger algorithms',
    },
    {
      id: 'PY_RANDOM',
      name: 'Insecure Random Number Generation',
      pattern: /random\.(?:random|randint|choice)\s*\(/g,
      severity: 'low',
      description: 'random module is not cryptographically secure',
      recommendation: 'Use secrets module for security-critical randomness',
    },
    {
      id: 'PY_HARDcoded_PASSWORD',
      name: 'Hardcoded Password',
      pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"`][^'"`]{8,}['"`]/gi,
      severity: 'high',
      description: 'Hardcoded password found in code',
      recommendation: 'Use environment variables or secret management',
    },
    {
      id: 'PY_SSL_NO_VERIFY',
      name: 'SSL Verification Disabled',
      pattern: /ssl._create_default_https_context\s*=\s*ssl\._create_unverified_context/g,
      severity: 'moderate',
      description: 'SSL certificate verification is disabled',
      recommendation: 'Enable SSL verification for secure connections',
    },
  ];

  analyze(content: string, filePath: string): CodeFinding[] {
    const findings: CodeFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const rule of this.rules) {
        const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
        let match;

        regex.lastIndex = 0;
        while ((match = regex.exec(line)) !== null) {
          // Skip comment lines
          if (/^\s*(#|'''|""")/.test(line)) {
            continue;
          }

          findings.push({
            file: relative(process.cwd(), filePath),
            line: i + 1,
            column: (match.index || 0) + 1,
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            category: this.getCategory(rule.id),
            description: rule.description,
            recommendation: rule.recommendation,
            codeSnippet: line.trim().substring(0, 100),
            owaspCategory: this.getOWASPCategory(rule.id),
            cwe: CWE_MAPPING[this.getCategory(rule.id)],
          });
        }
      }
    }

    return findings;
  }

  private getCategory(ruleId: string): string {
    if (ruleId.includes('SQL')) return 'INJECTION';
    if (ruleId.includes('CMD')) return 'CMD_INJECTION';
    if (ruleId.includes('CRYPTO') || ruleId.includes('RANDOM')) return 'CRYPTOGRAPHY';
    if (ruleId.includes('PASSWORD')) return 'HARDCODED_SECRET';
    if (ruleId.includes('SSL')) return 'CRYPTOGRAPHY';
    return 'SECURITY_MISCONFIGURATION';
  }

  private getOWASPCategory(ruleId: string): string {
    if (ruleId.includes('SQL') || ruleId.includes('CMD')) return OWASP_CATEGORIES.INJECTION;
    if (ruleId.includes('CRYPTO') || ruleId.includes('SSL')) return OWASP_CATEGORIES.CRYPTOGRAPHIC_FAILURES;
    return OWASP_CATEGORIES.SECURITY_MISCONFIGURATION;
  }
}

/**
 * Go Analyzer
 */
class GoAnalyzer implements LanguageAnalyzer {
  extensions = ['.go'];

  private rules: CodeRule[] = [
    {
      id: 'GO_SQL_INJECTION',
      name: 'Go SQL Injection',
      pattern: /(?:db|DB)\.(?:Query|Exec)\s*\(\s*[^)]*fmt\.Sprintf/g,
      severity: 'critical',
      description: 'SQL query built with fmt.Sprintf is vulnerable to injection',
      recommendation: 'Use parameterized queries with $1, $2 placeholders',
    },
    {
      id: 'GO_CMD_INJECTION',
      name: 'Go Command Injection',
      pattern: /exec\.Command\s*\(\s*[^,]+,\s*[^)]*\+/g,
      severity: 'critical',
      description: 'Command execution with user input can lead to injection',
      recommendation: 'Use input validation and allow-list for commands',
    },
    {
      id: 'GO_WEAK_CRYPTO',
      name: 'Weak Cryptographic Algorithm',
      pattern: /crypto\/(?:md5|sha1)\./g,
      severity: 'moderate',
      description: 'MD5 and SHA1 are weak cryptographic hash functions',
      recommendation: 'Use crypto/sha256 or stronger algorithms',
    },
    {
      id: 'GO_HARDcoded_PASSWORD',
      name: 'Hardcoded Password',
      pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"`][^'"`]{8,}['"`]/gi,
      severity: 'high',
      description: 'Hardcoded password found in code',
      recommendation: 'Use environment variables or secret management',
    },
    {
      id: 'GO_INSECURE_TLS',
      name: 'Insecure TLS Configuration',
      pattern: /InsecureSkipVerify:\s*true/g,
      severity: 'moderate',
      description: 'TLS certificate verification is disabled',
      recommendation: 'Enable certificate verification for secure connections',
    },
    {
      id: 'GO_TEMP_FILE',
      name: 'Insecure Temporary File',
      pattern: /ioutil\.WriteFile\s*\(\s*['"`]\/tmp\//g,
      severity: 'low',
      description: 'Using predictable /tmp file paths can be exploitable',
      recommendation: 'Use os.CreateTemp() for secure temporary files',
    },
  ];

  analyze(content: string, filePath: string): CodeFinding[] {
    const findings: CodeFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const rule of this.rules) {
        const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
        let match;

        regex.lastIndex = 0;
        while ((match = regex.exec(line)) !== null) {
          // Skip comment lines
          if (/^\s*(\/\/|\/\*)/.test(line)) {
            continue;
          }

          findings.push({
            file: relative(process.cwd(), filePath),
            line: i + 1,
            column: (match.index || 0) + 1,
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            category: this.getCategory(rule.id),
            description: rule.description,
            recommendation: rule.recommendation,
            codeSnippet: line.trim().substring(0, 100),
            owaspCategory: this.getOWASPCategory(rule.id),
            cwe: CWE_MAPPING[this.getCategory(rule.id)],
          });
        }
      }
    }

    return findings;
  }

  private getCategory(ruleId: string): string {
    if (ruleId.includes('SQL')) return 'INJECTION';
    if (ruleId.includes('CMD')) return 'CMD_INJECTION';
    if (ruleId.includes('CRYPTO') || ruleId.includes('TLS')) return 'CRYPTOGRAPHY';
    if (ruleId.includes('PASSWORD')) return 'HARDCODED_SECRET';
    return 'SECURITY_MISCONFIGURATION';
  }

  private getOWASPCategory(ruleId: string): string {
    if (ruleId.includes('SQL') || ruleId.includes('CMD')) return OWASP_CATEGORIES.INJECTION;
    if (ruleId.includes('CRYPTO') || ruleId.includes('TLS')) return OWASP_CATEGORIES.CRYPTOGRAPHIC_FAILURES;
    return OWASP_CATEGORIES.SECURITY_MISCONFIGURATION;
  }
}

/**
 * Rust Analyzer
 */
class RustAnalyzer implements LanguageAnalyzer {
  extensions = ['.rs'];

  private rules: CodeRule[] = [
    {
      id: 'RS_CMD_INJECTION',
      name: 'Rust Command Injection',
      pattern: /Command::new\s*\([^)]*\)\s*\.arg\s*\([^)]*format!/g,
      severity: 'critical',
      description: 'Command execution with format! can lead to injection',
      recommendation: 'Use explicit args with input validation',
    },
    {
      id: 'RS_PANIC_UNWRAP',
      name: 'Panic on unwrap()',
      pattern: /\.unwrap\s*\(\)/g,
      severity: 'low',
      description: 'unwrap() can cause panics on None/Err',
      recommendation: 'Use proper error handling with ? or match',
    },
    {
      id: 'RS_EXPECT',
      name: 'Panic on expect()',
      pattern: /\.expect\s*\(\s*['"`][^'"`]*['"`]\)/g,
      severity: 'low',
      description: 'expect() can cause panics on None/Err',
      recommendation: 'Use proper error handling for production code',
    },
    {
      id: 'RS_ENV_VAR',
      name: 'Hardcoded Environment Variable Default',
      pattern: /env::var\s*\([^)]+\.unwrap_or\s*\(\s*['"`][^'"`]{8,}['"`]\)/g,
      severity: 'moderate',
      description: 'Hardcoded fallback value may contain sensitive data',
      recommendation: 'Use proper secret management',
    },
  ];

  analyze(content: string, filePath: string): CodeFinding[] {
    const findings: CodeFinding[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      for (const rule of this.rules) {
        const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
        let match;

        regex.lastIndex = 0;
        while ((match = regex.exec(line)) !== null) {
          // Skip comment lines
          if (/^\s*(\/\/|\/\*)/.test(line)) {
            continue;
          }

          findings.push({
            file: relative(process.cwd(), filePath),
            line: i + 1,
            column: (match.index || 0) + 1,
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            category: this.getCategory(rule.id),
            description: rule.description,
            recommendation: rule.recommendation,
            codeSnippet: line.trim().substring(0, 100),
            owaspCategory: this.getOWASPCategory(rule.id),
          });
        }
      }
    }

    return findings;
  }

  private getCategory(ruleId: string): string {
    if (ruleId.includes('CMD')) return 'CMD_INJECTION';
    if (ruleId.includes('ENV')) return 'HARDCODED_SECRET';
    return 'SECURITY_MISCONFIGURATION';
  }

  private getOWASPCategory(ruleId: string): string {
    if (ruleId.includes('CMD')) return OWASP_CATEGORIES.INJECTION;
    return OWASP_CATEGORIES.SECURITY_MISCONFIGURATION;
  }
}

/**
 * All language analyzers
 */
const LANGUAGE_ANALYZERS: LanguageAnalyzer[] = [
  new JavaScriptAnalyzer(),
  new PythonAnalyzer(),
  new GoAnalyzer(),
  new RustAnalyzer(),
];

/**
 * Check if file extension is supported
 */
function isSupportedFile(filePath: string): boolean {
  const ext = extname(filePath);
  return LANGUAGE_ANALYZERS.some((analyzer) => analyzer.extensions.includes(ext));
}

/**
 * Check if path is excluded
 */
function isPathExcluded(filePath: string, excludePatterns: string[]): boolean {
  const normalizedPath = filePath.replace(/\\/g, '/');

  for (const pattern of excludePatterns) {
    const regex = new RegExp(
      pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\?/g, '.')
    );
    if (regex.test(normalizedPath)) {
      return true;
    }
  }

  return false;
}

/**
 * Scan a single file
 */
function scanFile(filePath: string, analyzers: LanguageAnalyzer[]): CodeFinding[] {
  let findings: CodeFinding[] = [];

  try {
    const content = readFileSync(filePath, 'utf-8');

    for (const analyzer of analyzers) {
      if (analyzer.extensions.includes(extname(filePath))) {
        findings = findings.concat(analyzer.analyze(content, filePath));
      }
    }
  } catch {
    // Skip files that can't be read
  }

  return findings;
}

/**
 * Recursively scan directory
 */
function scanDirectory(
  dirPath: string,
  analyzers: LanguageAnalyzer[],
  excludePaths: string[],
  maxFileLines: number
): { findings: CodeFinding[]; filesScanned: number } {
  let findings: CodeFinding[] = [];
  let filesScanned = 0;

  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);

      if (entry.isDirectory()) {
        if (
          entry.name === '.git' ||
          entry.name === 'node_modules' ||
          entry.name === 'dist' ||
          entry.name === 'build' ||
          entry.name === 'coverage' ||
          entry.name === '.vscode' ||
          entry.name === '.idea' ||
          entry.name === 'target' ||
          entry.name === 'vendor'
        ) {
          continue;
        }

        if (isPathExcluded(fullPath, excludePaths)) {
          continue;
        }

        const subResult = scanDirectory(fullPath, analyzers, excludePaths, maxFileLines);
        findings = findings.concat(subResult.findings);
        filesScanned += subResult.filesScanned;
      } else if (entry.isFile()) {
        if (!isSupportedFile(fullPath) || isPathExcluded(fullPath, excludePaths)) {
          continue;
        }

        filesScanned++;
        const fileFindings = scanFile(fullPath, analyzers);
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
function printResults(result: CodeScanResult): void {
  console.log(`\n${COLORS.cyan}=== Static Code Security Analysis Results ===${COLORS.reset}\n`);

  console.log(`Files scanned: ${result.filesScanned}`);
  console.log(`Duration: ${result.duration}ms\n`);

  if (result.findings.length === 0) {
    console.log(`${COLORS.green}No security issues found!${COLORS.reset}\n`);
    return;
  }

  console.log(`${COLORS.yellow}Findings: ${result.summary.total}${COLORS.reset}\n`);

  // Group by category
  const byCategory = new Map<string, CodeFinding[]>();
  for (const finding of result.findings) {
    if (!byCategory.has(finding.category)) {
      byCategory.set(finding.category, []);
    }
    byCategory.get(finding.category)!.push(finding);
  }

  for (const [category, categoryFindings] of byCategory) {
    const maxSeverity = categoryFindings.reduce((max, f) => {
      const severityOrder = { critical: 5, high: 4, moderate: 3, low: 2, info: 1 };
      return severityOrder[f.severity] > severityOrder[max] ? f.severity : max;
    }, 'info' as SeverityLevel);

    const color = getSeverityColor(maxSeverity);
    console.log(`\n${color}${category}${COLORS.reset} (${categoryFindings.length} findings)`);

    // Group by file
    const byFile = new Map<string, CodeFinding[]>();
    for (const finding of categoryFindings) {
      if (!byFile.has(finding.file)) {
        byFile.set(finding.file, []);
      }
      byFile.get(finding.file)!.push(finding);
    }

    for (const [file, fileFindings] of byFile) {
      console.log(`  ${COLORS.gray}${file}${COLORS.reset}`);
      for (const finding of fileFindings.slice(0, 3)) {
        const sevColor = getSeverityColor(finding.severity);
        console.log(
          `    ${sevColor}[${finding.severity.toUpperCase()}]${COLORS.reset} Line ${finding.line}: ${finding.ruleName}`
        );
        console.log(`      ${COLORS.gray}${finding.description}${COLORS.reset}`);
        if (finding.cwe) {
          console.log(`      ${COLORS.gray}${finding.cwe}${COLORS.reset}`);
        }
      }
      if (fileFindings.length > 3) {
        console.log(`    ${COLORS.gray}... and ${fileFindings.length - 3} more${COLORS.reset}`);
      }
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
  console.log(`  ${getSeverityColor('low')}Low: ${result.summary.low}${COLORS.reset}`);

  if (Object.keys(result.summary.byCategory).length > 0) {
    console.log(`\n${COLORS.cyan}By Category:${COLORS.reset}`);
    for (const [category, count] of Object.entries(result.summary.byCategory).sort(
      (a, b) => b[1] - a[1]
    )) {
      console.log(`  ${category}: ${count}`);
    }
  }

  if (Object.keys(result.summary.byFile).length > 0) {
    const topFiles = Object.entries(result.summary.byFile)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    console.log(`\n${COLORS.cyan}Top Files by Findings:${COLORS.reset}`);
    for (const [file, count] of topFiles) {
      console.log(`  ${file}: ${count}`);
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
async function saveResults(result: CodeScanResult, outputDir: string): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  // Save JSON report
  await writeFile(
    join(outputDir, `code-scan-${Date.now()}.json`),
    JSON.stringify(result, null, 2)
  );

  // Save SARIF report
  const sarifReport = generateSarifReport(result);
  await writeFile(
    join(outputDir, `code-scan-${Date.now()}.sarif`),
    JSON.stringify(sarifReport, null, 2)
  );

  console.log(`\n${COLORS.green}Reports saved to: ${outputDir}${COLORS.reset}`);
}

/**
 * Generate SARIF report
 */
function generateSarifReport(result: CodeScanResult) {
  // Collect unique rules
  const ruleMap = new Map<string, any>();
  for (const finding of result.findings) {
    if (!ruleMap.has(finding.ruleId)) {
      ruleMap.set(finding.ruleId, {
        id: finding.ruleId,
        name: finding.ruleName,
        shortDescription: { text: finding.description },
        fullDescription: { text: finding.recommendation },
        properties: {
          category: finding.category,
          owaspCategory: finding.owaspCategory,
          cwe: finding.cwe,
        },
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
            name: 'code-security-scanner',
            version: '1.0.0',
            informationUri: 'https://github.com/SuperInstance/cognitivemill',
            rules: Array.from(ruleMap.values()),
          },
        },
        results: result.findings.map((finding) => ({
          ruleId: finding.ruleId,
          level: getSeverityLevel(finding.severity),
          message: {
            text: finding.description,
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

  const config: CodeAnalysisConfig = {
    enabled: true,
    languages: ['javascript', 'typescript', 'python', 'go', 'rust'],
    rulesets: [],
    excludePaths: [
      'node_modules/**',
      'dist/**',
      'build/**',
      '.git/**',
      'coverage/**',
      '**/*.min.js',
      '**/*.bundle.js',
      '**/*.test.ts',
      '**/*.spec.ts',
      '**/vendor/**',
      'target/**',
    ],
    maxFileLines: 5000,
  };

  console.log(`${COLORS.cyan}Scanning code for security issues in: ${scanPath}${COLORS.reset}`);

  const startTime = Date.now();

  // Filter analyzers by configured languages
  const enabledAnalyzers = LANGUAGE_ANALYZERS.filter((analyzer) => {
    for (const lang of config.languages) {
      if (
        (lang === 'javascript' || lang === 'typescript') &&
        analyzer instanceof JavaScriptAnalyzer
      ) {
        return true;
      }
      if (lang === 'python' && analyzer instanceof PythonAnalyzer) return true;
      if (lang === 'go' && analyzer instanceof GoAnalyzer) return true;
      if (lang === 'rust' && analyzer instanceof RustAnalyzer) return true;
    }
    return false;
  });

  // Scan directory
  const { findings, filesScanned } = scanDirectory(
    scanPath,
    enabledAnalyzers,
    config.excludePaths,
    config.maxFileLines
  );

  const duration = Date.now() - startTime;

  // Build summary
  const summary = {
    total: findings.length,
    critical: findings.filter((f) => f.severity === 'critical').length,
    high: findings.filter((f) => f.severity === 'high').length,
    moderate: findings.filter((f) => f.severity === 'moderate').length,
    low: findings.filter((f) => f.severity === 'low').length,
    byCategory: {} as Record<string, number>,
    byFile: {} as Record<string, number>,
  };

  for (const finding of findings) {
    summary.byCategory[finding.category] = (summary.byCategory[finding.category] || 0) + 1;
    summary.byFile[finding.file] = (summary.byFile[finding.file] || 0) + 1;
  }

  const result: CodeScanResult = {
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
