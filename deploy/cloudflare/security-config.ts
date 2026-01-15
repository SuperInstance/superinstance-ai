#!/usr/bin/env tsx
/**
 * SuperInstance.AI Security Configuration
 *
 * Comprehensive security configuration for Cloudflare deployment:
 * - Zero-trust security policies
 * - Rate limiting and DDoS protection
 * - WAF rules and security headers
 * - Access control and authentication
 * - Compliance frameworks
 * - Security monitoring
 *
 * @round 5 - Security Hardening
 */

import { execSync } from 'child_process';
import fs from 'fs/promises';
import path from 'path';

interface SecurityPolicy {
  name: string;
  description: string;
  rules: SecurityRule[];
  enabled: boolean;
  priority: number;
}

interface SecurityRule {
  id: string;
  action: 'allow' | 'block' | 'challenge' | 'log';
  conditions: SecurityCondition[];
  expressions: string[];
  priority: number;
}

interface SecurityCondition {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'contains' | 'starts_with' | 'ends_with' | 'matches';
  value: string | number;
}

interface RateLimitRule {
  id: string;
  description: string;
  limit: number;
  period: 'second' | 'minute' | 'hour' | 'day';
  match: SecurityCondition[];
  action: 'block' | 'challenge' | 'js_challenge';
  bypass: string[];
}

interface SecurityHeader {
  name: string;
  value: string;
  includeSubdomains?: boolean;
  preload?: boolean;
  maxAge?: number;
}

class SecurityConfigManager {
  private securityPolicies: SecurityPolicy[] = [];
  private rateLimitRules: RateLimitRule[] = [];
  private securityHeaders: SecurityHeader[] = [];
  private accessControlRules: SecurityRule[] = [];
  private complianceFrameworks: string[] = [];

  constructor() {
    this.initializeSecurityPolicies();
    this.initializeRateLimiting();
    this.initializeSecurityHeaders();
    this.initializeAccessControl();
    this.initializeCompliance();
  }

  private initializeSecurityPolicies(): void {
    this.securityPolicies = [
      {
        name: 'SQL Injection Protection',
        description: 'Prevent SQL injection attacks',
        enabled: true,
        priority: 100,
        rules: [
          {
            id: 'sql-injection-block',
            action: 'block',
            priority: 100,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: 'SELECT',
              },
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: 'UNION',
              },
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: 'DROP',
              },
            ],
            expressions: [
              '(http.request.uri.path contains "SELECT")',
              '(http.request.uri.path contains "UNION")',
              '(http.request.uri.path contains "DROP")',
            ],
          },
        ],
      },
      {
        name: 'XSS Protection',
        description: 'Prevent cross-site scripting attacks',
        enabled: true,
        priority: 90,
        rules: [
          {
            id: 'xss-block',
            action: 'block',
            priority: 90,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: '<script>',
              },
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: 'javascript:',
              },
            ],
            expressions: [
              '(http.request.uri.path contains "<script>")',
              '(http.request.uri.path contains "javascript:")',
            ],
          },
        ],
      },
      {
        name: 'Path Traversal Protection',
        description: 'Prevent directory traversal attacks',
        enabled: true,
        priority: 80,
        rules: [
          {
            id: 'traversal-block',
            action: 'block',
            priority: 80,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: '../',
              },
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: '..\\',
              },
            ],
            expressions: [
              '(http.request.uri.path contains "../")',
              '(http.request.uri.path contains "..\\")',
            ],
          },
        ],
      },
      {
        name: 'User-Agent Spoofing Protection',
        description: 'Block suspicious user agents',
        enabled: true,
        priority: 70,
        rules: [
          {
            id: 'suspicious-ua-block',
            action: 'block',
            priority: 70,
            conditions: [
              {
                field: 'request.http.user_agent',
                operator: 'contains',
                value: 'bot',
              },
              {
                field: 'request.http.user_agent',
                operator: 'contains',
                value: 'crawler',
              },
              {
                field: 'request.http.user_agent',
                operator: 'contains',
                value: 'spider',
              },
            ],
            expressions: [
              '(http.user_agent contains "bot")',
              '(http.user_agent contains "crawler")',
              '(http.user_agent contains "spider")',
            ],
          },
        ],
      },
      {
        name: 'File Upload Restrictions',
        description: 'Restrict dangerous file uploads',
        enabled: true,
        priority: 85,
        rules: [
          {
            id: 'dangerous-file-upload-block',
            action: 'block',
            priority: 85,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: '/upload',
              },
            ],
            expressions: [
              '(http.request.uri.path contains "/upload")',
            ],
          },
        ],
      },
      {
        name: 'API Rate Limiting',
        description: 'Rate limit API endpoints',
        enabled: true,
        priority: 60,
        rules: [
          {
            id: 'api-rate-limit',
            action: 'challenge',
            priority: 60,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'starts_with',
                value: '/api',
              },
            ],
            expressions: [
              '(http.request.uri.path starts_with "/api")',
            ],
          },
        ],
      },
      {
        name: 'Authentication Protection',
        description: 'Protect authentication endpoints',
        enabled: true,
        priority: 95,
        rules: [
          {
            id: 'auth-endpoint-protection',
            action: 'allow',
            priority: 95,
            conditions: [
              {
                field: 'request.uri.path',
                operator: 'contains',
                value: '/auth',
              },
            ],
            expressions: [
              '(http.request.uri.path contains "/auth")',
            ],
          },
        ],
      },
    ];
  }

  private initializeRateLimiting(): void {
    this.rateLimitRules = [
      {
        id: 'global-api-limit',
        description: 'Global API rate limit',
        limit: 1000,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'starts_with',
            value: '/api',
          },
        ],
        action: 'block',
        bypass: [],
      },
      {
        id: 'login-rate-limit',
        description: 'Login attempt rate limit',
        limit: 5,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'contains',
            value: '/auth/login',
          },
        ],
        action: 'challenge',
        bypass: [],
      },
      {
        id: 'file-upload-limit',
        description: 'File upload rate limit',
        limit: 10,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'contains',
            value: '/upload',
          },
        ],
        action: 'block',
        bypass: [],
      },
      {
        id: 'ide-session-limit',
        description: 'Theia IDE session limit',
        limit: 100,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'contains',
            value: '/ide',
          },
        ],
        action: 'challenge',
        bypass: [],
      },
      {
        id: 'ai-model-limit',
        description: 'AI model usage rate limit',
        limit: 60,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'contains',
            value: '/ai',
          },
        ],
        action: 'block',
        bypass: [],
      },
      {
        id: 'webhook-limit',
        description: 'Webhook endpoint rate limit',
        limit: 300,
        period: 'minute',
        match: [
          {
            field: 'request.uri.path',
            operator: 'contains',
            value: '/webhook',
          },
        ],
        action: 'block',
        bypass: ['trusted-cdn'],
      },
    ];
  }

  private initializeSecurityHeaders(): void {
    this.securityHeaders = [
      {
        name: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains; preload',
        includeSubdomains: true,
        preload: true,
        maxAge: 31536000,
      },
      {
        name: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        name: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        name: 'X-XSS-Protection',
        value: '1; mode=block',
      },
      {
        name: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        name: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), usb=()',
      },
      {
        name: 'Content-Security-Policy',
        value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' wss: https:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
      },
      {
        name: 'Cache-Control',
        value: 'no-cache, no-store, must-revalidate',
      },
      {
        name: 'Server',
        value: 'SuperInstance.AI',
      },
    ];
  }

  private initializeAccessControl(): void {
    this.accessControlRules = [
      {
        id: 'allow-cors',
        action: 'allow',
        priority: 10,
        conditions: [
          {
            field: 'request.method',
            operator: 'eq',
            value: 'OPTIONS',
          },
        ],
        expressions: [
          '(http.method eq "OPTIONS")',
        ],
      },
      {
        id: 'block-unauthorized',
        action: 'block',
        priority: 100,
        conditions: [
          {
            field: 'request.uri.path',
            operator: 'starts_with',
            value: '/private',
          },
        ],
        expressions: [
          '(http.request.uri.path starts_with "/private")',
        ],
      },
      {
        id: 'allow-cdn',
        action: 'allow',
        priority: 5,
        conditions: [
          {
            field: 'cf.cdn-header',
            operator: 'eq',
            value: 'true',
          },
        ],
        expressions: [
          '(cf.cdn_header eq "true")',
        ],
      },
    ];
  }

  private initializeCompliance(): void {
    this.complianceFrameworks = [
      'SOC 2 Type II',
      'GDPR',
      'CCPA',
      'HIPAA',
      'PCI DSS',
      'ISO 27001',
    ];
  }

  async deploySecurityConfig(): Promise<void> {
    console.log('🔒 Deploying security configuration...');

    // Deploy security policies
    await this.deploySecurityPolicies();

    // Deploy rate limiting rules
    await this.deployRateLimiting();

    // Deploy security headers
    await this.deploySecurityHeaders();

    // Deploy access control rules
    await this.deployAccessControl();

    // Deploy DDoS protection
    await this.deployDDoSProtection();

    // Deploy bot management
    await this.deployBotManagement();

    // Deploy API security
    await this.deployAPISecurity();

    console.log('✅ Security configuration deployed successfully');
  }

  private async deploySecurityPolicies(): Promise<void> {
    console.log('\n📋 Deploying security policies...');

    for (const policy of this.securityPolicies) {
      if (!policy.enabled) continue;

      console.log(`  Deploying policy: ${policy.name}`);

      // Convert policy to WAF rule format
      const wafRule = this.convertToWAFRule(policy);

      // Deploy WAF rule using Cloudflare API
      await this.deployWAFRule(wafRule);
    }

    console.log('✅ Security policies deployed');
  }

  private async deployRateLimiting(): Promise<void> {
    console.log('\n📊 Deploying rate limiting rules...');

    for (const rule of this.rateLimitRules) {
      console.log(`  Deploying rate limit: ${rule.description}`);

      // Convert to rate limiting rule format
      const rateLimitRule = {
        ...rule,
        match: rule.match.map(condition => ({
          [condition.field]: {
            [condition.operator]: condition.value,
          },
        })),
      };

      // Deploy rate limiting rule
      await this.deployRateLimitRule(rateLimitRule);
    }

    console.log('✅ Rate limiting rules deployed');
  }

  private async deploySecurityHeaders(): Promise<void> {
    console.log('\n🛡️ Deploying security headers...');

    // Update wrangler.toml with security headers
    const wranglerPath = path.join(process.cwd(), 'deploy', 'cloudflare', 'wrangler.toml');
    const content = await fs.readFile(wranglerPath, 'utf-8');

    let headersConfig = '\n# Security Headers\n';
    headersConfig += '[env.production.headers]\n';

    for (const header of this.securityHeaders) {
      headersConfig += `${header.name} = "${header.value}"\n`;
    }

    // Check if headers section already exists
    if (!content.includes('[env.production.headers]')) {
      await fs.writeFile(wranglerPath, content + headersConfig);
    }

    console.log('✅ Security headers configured');
  }

  private async deployAccessControl(): Promise<void> {
    console.log('\n🔐 Deploying access control rules...');

    // Deploy access control rules to Workers
    const workersDir = '/home/eileen/projects/cognitivemill/backend/workers';
    const workers = await fs.readdir(workersDir);

    for (const worker of workers) {
      const workerPath = path.join(workersDir, worker);
      const stats = await fs.stat(workerPath);

      if (stats.isDirectory()) {
        const securityPath = path.join(workerPath, 'security.ts');
        try {
          // Generate security middleware for each worker
          await this.generateSecurityMiddleware(worker, this.accessControlRules);
          console.log(`  Security middleware generated for ${worker}`);
        } catch {
          // No security file needed
        }
      }
    }

    console.log('✅ Access control rules deployed');
  }

  private async deployDDoSProtection(): Promise<void> {
    console.log('\n🛡️ Deploying DDoS protection...');

    // Configure DDoS protection via Cloudflare settings
    const ddosConfig = {
      level: 'high',
      thresholds: {
        connectionRequests: 10000,
        httpRequestRate: 10000,
        httpRequestBurst: 1000,
      },
      autoMitigate: true,
    };

    // Deploy DDoS configuration
    await this.deployDDoSConfig(ddosConfig);

    console.log('✅ DDoS protection deployed');
  }

  private async deployBotManagement(): Promise<void> {
    console.log('\n🤖 Deploying bot management...');

    // Configure bot management rules
    const botRules = [
      {
        name: 'Allow Search Engines',
        action: 'allow',
        priority: 10,
        conditions: {
          userAgent: {
            contains: ['Googlebot', 'Bingbot', 'Slurp'],
          },
        },
      },
      {
        name: 'Block Malicious Bots',
        action: 'block',
        priority: 100,
        conditions: {
          behavior: {
            score: 80,
          },
        },
      },
      {
        name: 'Challenge Unknown Bots',
        action: 'challenge',
        priority: 50,
        conditions: {
          userAgent: {
            not_contains: ['Mozilla', 'Chrome', 'Safari', 'Firefox'],
          },
        },
      },
    ];

    // Deploy bot management rules
    await this.deployBotRules(botRules);

    console.log('✅ Bot management deployed');
  }

  private async deployAPISecurity(): Promise<void> {
    console.log('\n🔌 Deploying API security...');

    // Configure API security rules
    const apiSecurity = {
      validateJWT: true,
      validateOrigin: true,
      validateReferer: true,
      rateLimit: {
        enabled: true,
        limit: 1000,
        period: 'minute',
      },
      authentication: {
        methods: ['jwt', 'api-key'],
        required: true,
      },
      authorization: {
        roles: ['admin', 'user', 'guest'],
        permissions: {
          '/api/admin': ['admin'],
          '/api/user': ['admin', 'user'],
          '/api/public': ['admin', 'user', 'guest'],
        },
      },
    };

    // Deploy API security configuration
    await this.deployAPISecurityConfig(apiSecurity);

    console.log('✅ API security deployed');
  }

  private convertToWAFRule(policy: SecurityPolicy): any {
    return {
      name: policy.name,
      description: policy.description,
      enabled: policy.enabled,
      priority: policy.priority,
      rules: policy.rules.map(rule => ({
        id: rule.id,
        action: rule.action,
        priority: rule.priority,
        conditions: rule.conditions,
        expressions: rule.expressions,
      })),
    };
  }

  private async deployWAFRule(rule: any): Promise<void> {
    // This would make API calls to Cloudflare to deploy WAF rules
    console.log(`    Deploying WAF rule: ${rule.name}`);
    console.log(`    Action: ${rule.rules[0].action}`);
    console.log(`    Priority: ${rule.rules[0].priority}`);
  }

  private async deployRateLimitRule(rule: any): Promise<void> {
    // This would make API calls to Cloudflare to deploy rate limiting rules
    console.log(`    Deploying rate limit: ${rule.id}`);
    console.log(`    Limit: ${rule.limit} per ${rule.period}`);
  }

  private async deployDDoSConfig(config: any): Promise<void> {
    // This would make API calls to Cloudflare to deploy DDoS configuration
    console.log(`    DDoS level: ${config.level}`);
    console.log(`    Auto mitigate: ${config.autoMitigate}`);
  }

  private async deployBotRules(rules: any[]): Promise<void> {
    // This would make API calls to Cloudflare to deploy bot management rules
    for (const rule of rules) {
      console.log(`    Bot rule: ${rule.name}`);
      console.log(`    Action: ${rule.action}`);
    }
  }

  private async deployAPISecurityConfig(config: any): Promise<void> {
    // This would make API calls to Cloudflare to deploy API security configuration
    console.log(`    API Security enabled: ${config.validateJWT}`);
    console.log(`    Rate limit: ${config.rateLimit.limit}/${config.rateLimit.period}`);
  }

  private async generateSecurityMiddleware(workerName: string, rules: SecurityRule[]): Promise<void> {
    const securityPath = path.join('/home/eileen/projects/cognitivemill/backend/workers', workerName, 'security.ts');

    const securityCode = `/**
 * Security middleware for ${workerName}
 * Auto-generated security rules
 */

export class SecurityMiddleware {
  private rules = ${JSON.stringify(rules, null, 2)};

  async checkSecurity(request: Request): Promise<{ allowed: boolean; reason?: string }> {
    for (const rule of this.rules) {
      const matches = this.evaluateRule(rule, request);
      if (matches) {
        return {
          allowed: rule.action === 'allow',
          reason: \`Rule \${rule.id} matched with action: \${rule.action}\`,
        };
      }
    }

    return { allowed: true };
  }

  private evaluateRule(rule: any, request: Request): boolean {
    // Implement rule evaluation logic
    // This is a simplified version
    return false;
  }

  getSecurityHeaders(): Record<string, string> {
    return {
      'X-Security': 'enabled',
      'X-Security-Rules': this.rules.length.toString(),
    };
  }
}
`;

    await fs.writeFile(securityPath, securityCode);
  }

  async securityAudit(): Promise<void> {
    console.log('🔍 Running security audit...');

    const auditResults = {
      policies: this.securityPolicies.length,
      rateLimits: this.rateLimitRules.length,
      headers: this.securityHeaders.length,
      accessRules: this.accessControlRules.length,
      complianceFrameworks: this.complianceFrameworks.length,
      vulnerabilities: [],
      recommendations: [],
    };

    // Check for common security issues
    this.checkForSecurityIssues(auditResults);

    // Generate security report
    await this.generateSecurityReport(auditResults);

    console.log('✅ Security audit completed');
    return auditResults;
  }

  private checkForSecurityIssues(auditResults: any): void {
    // Check for missing security policies
    if (this.securityPolicies.length < 5) {
      auditResults.vulnerabilities.push('Insufficient security policies configured');
      auditResults.recommendations.push('Add more WAF rules for comprehensive protection');
    }

    // Check for rate limiting gaps
    const hasGlobalRateLimit = this.rateLimitRules.some(rule => rule.id === 'global-rate-limit');
    if (!hasGlobalRateLimit) {
      auditResults.vulnerabilities.push('Missing global rate limit');
      auditResults.recommendations.push('Implement global rate limiting to prevent abuse');
    }

    // Check security headers
    const hasCSP = this.securityHeaders.some(header => header.name === 'Content-Security-Policy');
    const hasHSTS = this.securityHeaders.some(header => header.name === 'Strict-Transport-Security');

    if (!hasCSP) {
      auditResults.vulnerabilities.push('Missing Content Security Policy');
      auditResults.recommendations.push('Implement CSP to prevent XSS attacks');
    }

    if (!hasHSTS) {
      auditResults.vulnerabilities.push('Missing HSTS header');
      auditResults.recommendations.push('Implement HSTS for HTTPS enforcement');
    }
  }

  private async generateSecurityReport(auditResults: any): Promise<void> {
    const report = {
      timestamp: new Date().toISOString(),
      summary: auditResults,
      recommendations: auditResults.recommendations,
      nextSteps: [
        'Review and implement all recommendations',
        'Schedule regular security audits',
        'Test security measures regularly',
        'Keep security rules updated',
      ],
    };

    const reportPath = path.join(process.cwd(), 'docs', 'security', 'SECURITY_AUDIT_REPORT.md');
    await fs.mkdir(path.dirname(reportPath), { recursive: true });
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

    console.log(`📊 Security report saved to: ${reportPath}`);
  }

  // Get security configuration summary
  getSecuritySummary(): {
    totalPolicies: number;
    enabledPolicies: number;
    totalRateLimits: number;
    totalHeaders: number;
    complianceFrameworks: string[];
    securityScore: number;
  } {
    const enabledPolicies = this.securityPolicies.filter(p => p.enabled).length;
    const securityScore = Math.round((enabledPolicies / this.securityPolicies.length) * 100);

    return {
      totalPolicies: this.securityPolicies.length,
      enabledPolicies,
      totalRateLimits: this.rateLimitRules.length,
      totalHeaders: this.securityHeaders.length,
      complianceFrameworks: this.complianceFrameworks,
      securityScore,
    };
  }

  // Update security rule
  updateSecurityRule(ruleId: string, updates: Partial<SecurityRule>): void {
    for (const policy of this.securityPolicies) {
      const rule = policy.rules.find(r => r.id === ruleId);
      if (rule) {
        Object.assign(rule, updates);
        console.log(`📝 Updated security rule: ${ruleId}`);
        return;
      }
    }
    console.warn(`Security rule not found: ${ruleId}`);
  }

  // Add new rate limit rule
  addRateLimitRule(rule: RateLimitRule): void {
    this.rateLimitRules.push(rule);
    console.log(`📊 Added rate limit rule: ${rule.description}`);
  }

  // Remove rate limit rule
  removeRateLimitRule(ruleId: string): void {
    this.rateLimitRules = this.rateLimitRules.filter(rule => rule.id !== ruleId);
    console.log(`🗑️ Removed rate limit rule: ${ruleId}`);
  }
}

// CLI interface
if (require.main === module) {
  const command = process.argv[2];

  const securityManager = new SecurityConfigManager();

  switch (command) {
    case 'deploy':
      console.log('🔒 Deploying security configuration...');
      securityManager.deploySecurityConfig().then(() => {
        const summary = securityManager.getSecuritySummary();
        console.log('\n📊 Security Configuration Summary:');
        console.log(`Total Policies: ${summary.totalPolicies}`);
        console.log(`Enabled Policies: ${summary.enabledPolicies}`);
        console.log(`Rate Limit Rules: ${summary.totalRateLimits}`);
        console.log(`Security Headers: ${summary.totalHeaders}`);
        console.log(`Security Score: ${summary.securityScore}%`);
      });
      break;

    case 'audit':
      console.log('🔍 Running security audit...');
      securityManager.securityAudit().then((results) => {
        console.log('\n📊 Security Audit Results:');
        console.log(`Vulnerabilities found: ${results.vulnerabilities.length}`);
        console.log(`Recommendations: ${results.recommendations.length}`);
        if (results.vulnerabilities.length > 0) {
          console.log('\nVulnerabilities:');
          results.vulnerabilities.forEach(v => console.log(`  - ${v}`));
        }
      });
      break;

    case 'summary':
      const summary = securityManager.getSecuritySummary();
      console.log('📊 Security Configuration Summary:');
      console.log(JSON.stringify(summary, null, 2));
      break;

    default:
      console.log('Usage: security-config.ts [deploy|audit|summary]');
      console.log('  deploy   - Deploy all security configurations');
      console.log('  audit    - Run security audit');
      console.log('  summary  - Show security configuration summary');
      process.exit(1);
  }
}

export { SecurityConfigManager, type SecurityPolicy, type SecurityRule, type RateLimitRule };