/**
 * Security Scanning Configuration
 *
 * Central configuration for all security scanning tools including
 * dependency scanning, secret detection, code analysis, and API testing.
 */

export interface SecurityConfig {
  // Dependency scanning settings
  dependencies: DependencyConfig;

  // Secret detection settings
  secrets: SecretConfig;

  // Code analysis settings
  codeAnalysis: CodeAnalysisConfig;

  // API security testing settings
  apiSecurity: ApiSecurityConfig;

  // Authentication testing settings
  authTesting: AuthTestingConfig;

  // Container scanning settings
  containers: ContainerConfig;

  // Reporting settings
  reporting: ReportingConfig;
}

export interface DependencyConfig {
  enabled: boolean;
  severityLevels: SeverityLevel[];
  packageManagers: PackageManager[];
  ignorePatterns: string[];
  advisoriesUrl: string;
  timeout: number;
}

export interface SecretConfig {
  enabled: boolean;
  scanFileTypes: string[];
  excludePaths: string[];
  entropyThreshold: number;
  customPatterns: SecretPattern[];
  maxFileSize: number;
}

export interface SecretPattern {
  name: string;
  pattern: RegExp;
  description: string;
  severity: SeverityLevel;
}

export interface CodeAnalysisConfig {
  enabled: boolean;
  languages: string[];
  rulesets: CodeRuleSet[];
  excludePaths: string[];
  maxFileLines: number;
}

export interface CodeRuleSet {
  name: string;
  rules: CodeRule[];
}

export interface CodeRule {
  id: string;
  name: string;
  pattern: RegExp | string;
  severity: SeverityLevel;
  description: string;
  recommendation: string;
}

export interface ApiSecurityConfig {
  enabled: boolean;
  endpoints: ApiEndpoint[];
  testTypes: ApiSecurityTestType[];
  rateLimitThreshold: number;
  timeout: number;
}

export interface ApiEndpoint {
  url: string;
  method: string;
  authRequired: boolean;
  expectsJson: boolean;
}

export type ApiSecurityTestType =
  | 'sql-injection'
  | 'xss'
  | 'csrf'
  | 'path-traversal'
  | 'command-injection'
  | 'auth-bypass'
  | 'rate-limit'
  | 'input-validation';

export interface AuthTestingConfig {
  enabled: boolean;
  endpoints: AuthTestEndpoint[];
  testCredentials: TestCredential[];
  sessionTests: SessionTestType[];
}

export interface AuthTestEndpoint {
  url: string;
  method: string;
  protectedRoute: boolean;
}

export type SessionTestType =
  | 'session-fixation'
  | 'session-hijacking'
  | 'csrf-token'
  | 'jwt-expiration'
  | 'oauth-flow'
  | 'password-strength';

export interface TestCredential {
  username: string;
  password: string;
  role: string;
  expectedAccess: boolean;
}

export interface ContainerConfig {
  enabled: boolean;
  images: ContainerImage[];
  baseImages: string[];
  severityLevels: SeverityLevel[];
  checkRunAsRoot: boolean;
  checkSecrets: boolean;
}

export interface ContainerImage {
  name: string;
  tag: string;
  registry: string;
}

export interface ReportingConfig {
  format: ReportFormat[];
  outputDir: string;
  includeCodeSnippets: boolean;
  maxFindingsPerType: number;
  failOnError: boolean;
  failOnWarning: boolean;
}

export type SeverityLevel = 'critical' | 'high' | 'moderate' | 'low' | 'info';

export type PackageManager = 'npm' | 'yarn' | 'pnpm' | 'go' | 'cargo' | 'pip';

export type ReportFormat = 'json' | 'sarif' | 'markdown' | 'html' | 'junit';

/**
 * Default security configuration
 */
export const DEFAULT_SECURITY_CONFIG: SecurityConfig = {
  dependencies: {
    enabled: true,
    severityLevels: ['critical', 'high', 'moderate'],
    packageManagers: ['npm', 'yarn', 'pnpm', 'go', 'cargo'],
    ignorePatterns: [
      'devDependencies',
      'optionalDependencies',
      'node_modules/**',
      '**/dist/**',
      '**/build/**',
    ],
    advisoriesUrl: 'https://github.com/advisories',
    timeout: 300000, // 5 minutes
  },

  secrets: {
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
    customPatterns: [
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
        name: 'github-token',
        pattern: /ghp_[a-zA-Z0-9]{36}/,
        description: 'GitHub Personal Access Token',
        severity: 'critical',
      },
      {
        name: 'github-oauth',
        pattern: /gho_[a-zA-Z0-9]{36}/,
        description: 'GitHub OAuth Token',
        severity: 'critical',
      },
      {
        name: 'slack-token',
        pattern: /xox[baprs]-[a-zA-Z0-9-]+/,
        description: 'Slack Bot/User Token',
        severity: 'critical',
      },
      {
        name: 'stripe-key',
        pattern: /(?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{24,}/,
        description: 'Stripe API Key',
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
        name: 'jwt-token',
        pattern: /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/,
        description: 'JWT Token',
        severity: 'moderate',
      },
      {
        name: 'database-url',
        pattern: /(?:postgres|mysql|mongodb|redis):\/\/[^\s'"`<>]+@[^\s'"`<>]+/,
        description: 'Database Connection URL',
        severity: 'critical',
      },
      {
        name: 'private-key',
        pattern: /-----BEGIN[A-Z\s]+PRIVATE KEY-----/,
        description: 'Private Key',
        severity: 'critical',
      },
      {
        name: 'api-key-generic',
        pattern: /(?:api[_-]?key|apikey|api-key)["']?\s*[:=]\s*["']?[a-zA-Z0-9_\-]{20,}/i,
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
        name: 'cloudflare-key',
        pattern: /[a-f0-9]{40}|[a-f0-9]{32}/,
        description: 'Cloudflare API Token (potential)',
        severity: 'moderate',
      },
    ],
    maxFileSize: 1024 * 1024, // 1MB
  },

  codeAnalysis: {
    enabled: true,
    languages: ['javascript', 'typescript', 'python', 'go', 'rust'],
    rulesets: [
      {
        name: 'insecure-dependencies',
        rules: [
          {
            id: 'INSECURE_DEP_EVAL',
            name: 'Use of eval()',
            pattern: /eval\s*\(/,
            severity: 'high',
            description: 'Using eval() is dangerous as it allows arbitrary code execution',
            recommendation: 'Use alternative approaches such as JSON.parse() for JSON data',
          },
          {
            id: 'INSECURE_DEP_INNERHTML',
            name: 'Use of innerHTML with user input',
            pattern: /innerHTML\s*=.*[\+\[\]]/,
            severity: 'high',
            description: 'Setting innerHTML with user input can lead to XSS attacks',
            recommendation: 'Use textContent or sanitize the input first',
          },
          {
            id: 'INSECURE_DEP_DOCUMENT_WRITE',
            name: 'Use of document.write()',
            pattern: /document\.write\s*\(/,
            severity: 'moderate',
            description: 'document.write() can be used for XSS attacks',
            recommendation: 'Use DOM manipulation methods instead',
          },
        ],
      },
      {
        name: 'sql-injection',
        rules: [
          {
            id: 'SQL_INJECTION_CONCAT',
            name: 'SQL string concatenation',
            pattern: /(?:query|execute|sql)\s*\([^)]*\+/i,
            severity: 'critical',
            description: 'SQL query built with string concatenation is vulnerable to injection',
            recommendation: 'Use parameterized queries or prepared statements',
          },
          {
            id: 'SQL_INJECTION_TEMPLATE',
            name: 'SQL template literal with variable',
            pattern: /(?:query|execute|sql)\s*\(`[^`]*\$\{/,
            severity: 'critical',
            description: 'SQL query with template literal is vulnerable to injection',
            recommendation: 'Use parameterized queries or prepared statements',
          },
        ],
      },
      {
        name: 'command-injection',
        rules: [
          {
            id: 'CMD_INJECTION_EXEC',
            name: 'Command execution with user input',
            pattern: /(?:exec|spawn|system)\s*\([^)]*\+/i,
            severity: 'critical',
            description: 'Command execution with user input can lead to command injection',
            recommendation: 'Use input validation and parameterized commands',
          },
          {
            id: 'CMD_INJECTION_CHILD_PROCESS',
            name: 'Child process with user input',
            pattern: /child_process\.(?:exec|spawn)\s*\([^)]*[+\[\]]/,
            severity: 'critical',
            description: 'Child process execution with concatenated input',
            recommendation: 'Use input sanitization and allow-list for commands',
          },
        ],
      },
      {
        name: 'path-traversal',
        rules: [
          {
            id: 'PATH_TRAVERSAL_FS',
            name: 'File system access with user input',
            pattern: /(?:readFile|writeFile|unlink)\s*\([^)]*\+/,
            severity: 'high',
            description: 'File system operations with user input can lead to path traversal',
            recommendation: 'Validate and sanitize file paths, use path.resolve()',
          },
          {
            id: 'PATH_TRAVERSAL_JOIN',
            name: 'Path join with user input',
            pattern: /path\.join\s*\([^)]*\.\.\./,
            severity: 'moderate',
            description: 'Path join with user-controlled components may allow directory traversal',
            recommendation: 'Validate paths and ensure they stay within expected directories',
          },
        ],
      },
      {
        name: 'crypto-issues',
        rules: [
          {
            id: 'CRYPTO_WEAK_ALGO',
            name: 'Weak cryptographic algorithm',
            pattern: /(?:createHash|createCipher)\s*\(\s*['"]md5['"]|['"]sha1['"]/i,
            severity: 'moderate',
            description: 'MD5 and SHA1 are considered weak cryptographic hash functions',
            recommendation: 'Use SHA-256 or stronger algorithms',
          },
          {
            id: 'CRYPTO_INSECURE_RANDOM',
            name: 'Insecure random number generation',
            pattern: /Math\.random\s*\(\)/,
            severity: 'low',
            description: 'Math.random() is not cryptographically secure',
            recommendation: 'Use crypto.randomBytes() or crypto.getRandomValues()',
          },
        ],
      },
      {
        name: 'hardcoded-secrets',
        rules: [
          {
            id: 'SECRET_PASSWORD',
            name: 'Hardcoded password',
            pattern: /(?:password|pwd|pass)\s*[:=]\s*['"][^'"]{8,}['"]/i,
            severity: 'high',
            description: 'Hardcoded password found in code',
            recommendation: 'Use environment variables or secret management',
          },
          {
            id: 'SECRET_API_KEY',
            name: 'Hardcoded API key',
            pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*['"][a-zA-Z0-9]{20,}['"]/i,
            severity: 'high',
            description: 'Hardcoded API key found in code',
            recommendation: 'Use environment variables or secret management',
          },
        ],
      },
      {
        name: 'authentication-issues',
        rules: [
          {
            id: 'AUTH_NO_HTTPS',
            name: 'Non-HTTPS authentication URL',
            pattern: /http:\/\/(?:api\.|auth\.|login\.|id\.)/,
            severity: 'critical',
            description: 'Authentication endpoint using HTTP instead of HTTPS',
            recommendation: 'Always use HTTPS for authentication',
          },
          {
            id: 'AUTH_TOKEN_IN_URL',
            name: 'Token in URL parameter',
            pattern: /(?:token|key|auth)=\s*[^&\s]{10,}/,
            severity: 'moderate',
            description: 'Authentication token passed in URL may be logged',
            recommendation: 'Use Authorization header instead',
          },
        ],
      },
    ],
    excludePaths: [
      'node_modules/**',
      'dist/**',
      'build/**',
      '.git/**',
      'coverage/**',
      '**/*.min.js',
      '**/*.bundle.js',
    ],
    maxFileLines: 5000,
  },

  apiSecurity: {
    enabled: true,
    endpoints: [],
    testTypes: [
      'sql-injection',
      'xss',
      'csrf',
      'path-traversal',
      'command-injection',
      'input-validation',
    ],
    rateLimitThreshold: 100, // requests per minute
    timeout: 30000, // 30 seconds
  },

  authTesting: {
    enabled: true,
    endpoints: [],
    testCredentials: [
      {
        username: 'test-admin@example.com',
        password: 'TestAdminPass123!',
        role: 'admin',
        expectedAccess: true,
      },
      {
        username: 'test-user@example.com',
        password: 'TestUserPass123!',
        role: 'user',
        expectedAccess: true,
      },
      {
        username: 'test-invalid@example.com',
        password: 'WrongPassword123!',
        role: 'anonymous',
        expectedAccess: false,
      },
    ],
    sessionTests: [
      'session-fixation',
      'csrf-token',
      'jwt-expiration',
      'password-strength',
    ],
  },

  containers: {
    enabled: true,
    images: [],
    baseImages: [
      'node:',
      'alpine:',
      'debian:',
      'ubuntu:',
      'golang:',
      'rust:',
    ],
    severityLevels: ['critical', 'high', 'moderate'],
    checkRunAsRoot: true,
    checkSecrets: true,
  },

  reporting: {
    format: ['json', 'sarif', 'markdown'],
    outputDir: 'reports/security',
    includeCodeSnippets: true,
    maxFindingsPerType: 100,
    failOnError: true,
    failOnWarning: false,
  },
};

/**
 * Severity scoring for prioritization
 */
export const SEVERITY_SCORES: Record<SeverityLevel, number> = {
  critical: 10,
  high: 7,
  moderate: 4,
  low: 2,
  info: 1,
};

/**
 * OWASP Top 10 (2021) mapping
 */
export const OWASP_CATEGORIES = {
  BROKEN_ACCESS_CONTROL: 'A01:2021 - Broken Access Control',
  CRYPTOGRAPHIC_FAILURES: 'A02:2021 - Cryptographic Failures',
  INJECTION: 'A03:2021 - Injection',
  INSECURE_DESIGN: 'A04:2021 - Insecure Design',
  SECURITY_MISCONFIGURATION: 'A05:2021 - Security Misconfiguration',
  VULNERABLE_COMPONENTS: 'A06:2021 - Vulnerable and Outdated Components',
  AUTHENTICATION_FAILURES: 'A07:2021 - Identification and Authentication Failures',
  DATA_INTEGRITY_FAILURES: 'A08:2021 - Software and Data Integrity Failures',
  LOGGING_FAILURES: 'A09:2021 - Security Logging and Monitoring Failures',
  SSRF: 'A10:2021 - Server-Side Request Forgery',
};

/**
 * Common security headers to check
 */
export const SECURITY_HEADERS = [
  'Strict-Transport-Security',
  'Content-Security-Policy',
  'X-Content-Type-Options',
  'X-Frame-Options',
  'X-XSS-Protection',
  'Referrer-Policy',
  'Permissions-Policy',
];

/**
 * File extensions for different languages
 */
export const LANGUAGE_EXTENSIONS: Record<string, string[]> = {
  javascript: ['.js', '.jsx', '.mjs'],
  typescript: ['.ts', '.tsx'],
  python: ['.py', '.pyi'],
  go: ['.go'],
  rust: ['.rs'],
  java: ['.java'],
  csharp: ['.cs'],
  php: ['.php'],
  ruby: ['.rb'],
};

/**
 * Load configuration from file
 */
export async function loadConfig(configPath?: string): Promise<SecurityConfig> {
  if (!configPath) {
    return DEFAULT_SECURITY_CONFIG;
  }

  try {
    const configModule = await import(configPath);
    return { ...DEFAULT_SECURITY_CONFIG, ...configModule.default };
  } catch (error) {
    console.warn(`Failed to load config from ${configPath}, using defaults`);
    return DEFAULT_SECURITY_CONFIG;
  }
}

/**
 * Merge user config with defaults
 */
export function mergeConfig(
  defaults: SecurityConfig,
  userConfig: Partial<SecurityConfig>
): SecurityConfig {
  return {
    dependencies: { ...defaults.dependencies, ...userConfig.dependencies },
    secrets: { ...defaults.secrets, ...userConfig.secrets },
    codeAnalysis: { ...defaults.codeAnalysis, ...userConfig.codeAnalysis },
    apiSecurity: { ...defaults.apiSecurity, ...userConfig.apiSecurity },
    authTesting: { ...defaults.authTesting, ...userConfig.authTesting },
    containers: { ...defaults.containers, ...userConfig.containers },
    reporting: { ...defaults.reporting, ...userConfig.reporting },
  };
}
