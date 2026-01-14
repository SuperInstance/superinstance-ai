import { SecurityUtils } from '@superinstance/security';

/**
 * Security Headers and Content Security Policy (CSP) Implementation
 * 
 * Implements comprehensive security headers to prevent various attacks
 */

import { Context } from '../../gateway/src/router';

/**
 * Security Headers Configuration
 */
const SECURITY_HEADERS = {
  // Content Security Policy
  csp: {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'https:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'frame-ancestors': ["'none'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'upgrade-insecure-requests': []
  },

  // Additional Security Headers
  headers: {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  }
};

/**
 * HTTP Strict Transport Security (HSTS) Configuration
 */
const HSTS_CONFIG = {
  maxAge: 31536000, // 1 year
  includeSubDomains: true,
  preload: true,
  preloadList: [
    'https://studylog.ai',
    'https://dmlog.ai',
    'https://app.studylog.ai',
    'https://app.dmlog.ai'
  ]
};

/**
 * Content Security Policy Builder
 */
export class CSPBuilder {
  private directives: Map<string, string[]> = new Map();

  constructor(baseDirectives: Record<string, string[]> = {}) {
    Object.entries(baseDirectives).forEach(([directive, values]) => {
      this.directives.set(directive, values);
    });
  }

  /**
   * Add or override a directive
   */
  addDirective(directive: string, ...values: string[]): this {
    const existing = this.directives.get(directive) || [];
    this.directives.set(directive, [...existing, ...values]);
    return this;
  }

  /**
   * Remove a value from a directive
   */
  removeDirective(directive: string, value: string): this {
    const existing = this.directives.get(directive) || [];
    this.directives.set(
      directive,
      existing.filter(v => v !== value)
    );
    return this;
  }

  /**
   * Build CSP header value
   */
  build(): string {
    return Array.from(this.directives.entries())
      .map(([directive, values]) => {
        const value = values.length > 0 ? values.join(' ') : '';
        return \`\${directive} \${value}\`;
      })
      .join('; ');
  }

  /**
   * Build report-only CSP header
   */
  buildReportOnly(): string {
    return this.build() + '; report-uri /csp-violation-report';
  }
}

/**
 * Security Headers Manager
 */
export class SecurityHeadersManager {
  private cspBuilder: CSPBuilder;

  constructor() {
    this.cspBuilder = new CSPBuilder(SECURITY_HEADERS.csp);
  }

  /**
   * Apply security headers to response
   */
  applySecurityHeaders(response: Response, options: {
    enableCSP?: boolean;
    enableHSTS?: boolean;
    enableFrameProtection?: boolean;
    enableClickjackingProtection?: boolean;
    enableXSSProtection?: boolean;
    enableContentSniffingProtection?: boolean;
    enableReferrerPolicy?: boolean;
    enablePermissionsPolicy?: boolean;
    cacheControl?: 'no-cache' | 'private' | 'public';
  } = {}): Response {
    const headers = new Headers(response.headers);
    const isProduction = process.env.ENVIRONMENT === 'production';

    // Content Security Policy
    if (options.enableCSP !== false) {
      // Add development-specific directives if not in production
      if (!isProduction) {
        this.cspBuilder
          .addDirective('script-src', "'unsafe-eval'")
          .addDirective('connect-src', 'ws:', 'wss:');
      }

      const cspValue = this.cspBuilder.build();
      headers.set('Content-Security-Policy', cspValue);

      // Add report-only header for monitoring
      if (isProduction) {
        headers.set('Content-Security-Policy-Report-Only', this.cspBuilder.buildReportOnly());
      }
    }

    // HTTP Strict Transport Security
    if (options.enableHSTS !== false && isProduction) {
      const hstsValue = [
        \`max-age=\${HSTS_CONFIG.maxAge}\`,
        HSTS_CONFIG.includeSubDomains ? 'includeSubDomains' : '',
        HSTS_CONFIG.preload ? 'preload' : ''
      ].filter(Boolean).join(' ');

      headers.set('Strict-Transport-Security', hstsValue);
    }

    // Content Type Options
    if (options.enableContentSniffingProtection !== false) {
      headers.set('X-Content-Type-Options', 'nosniff');
    }

    // Frame Options
    if (options.enableFrameProtection !== false) {
      headers.set('X-Frame-Options', 'DENY');
    }

    // XSS Protection
    if (options.enableXSSProtection !== false) {
      headers.set('X-XSS-Protection', '1; mode=block');
    }

    // Referrer Policy
    if (options.enableReferrerPolicy !== false) {
      headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    }

    // Permissions Policy
    if (options.enablePermissionsPolicy !== false) {
      headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    }

    // Cache Control
    const cacheControl = options.cacheControl || 'no-cache';
    headers.set('Cache-Control', \`\${cacheControl}, no-store, must-revalidate\`);
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');

    // Additional security headers
    headers.set('X-Powered-By', 'SuperInstance.AI');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  /**
   * Create security-aware response
   */
  createSecurityResponse(
    body: any,
    status: number = 200,
    options: ConstructorParameters<typeof SecurityHeadersManager.prototype.applySecurityHeaders>[0] = {}
  ): Response {
    const response = new Response(
      typeof body === 'string' ? body : JSON.stringify(body),
      {
        status,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    return this.applySecurityHeaders(response, options);
  }

  /**
   * Validate security headers for compliance
   */
  validateHeaders(headers: Headers): { isValid: boolean; issues: string[] } {
    const issues: string[] = [];
    const headerEntries = Array.from(headers.entries());

    // Check for required security headers
    const requiredHeaders = [
      'X-Content-Type-Options',
      'X-Frame-Options',
      'X-XSS-Protection',
      'Content-Security-Policy'
    ];

    requiredHeaders.forEach(header => {
      if (!headers.has(header)) {
        issues.push(\`Missing required security header: \${header}\`);
      }
    });

    // Validate CSP if present
    const csp = headers.get('Content-Security-Policy');
    if (csp) {
      if (!csp.includes("'self'")) {
        issues.push('CSP should include \'self\' in default-src');
      }
      if (csp.includes('eval ') || csp.includes('eval;')) {
        issues.push('CSP should not allow eval() in production');
      }
      if (csp.includes('data:')) {
        issues.push('Be cautious with data: URI in CSP');
      }
    }

    // Check HSTS for HTTPS environments
    const isHttps = headers.get('Strict-Transport-Security') !== null;
    if (isHttps && !headers.has('Strict-Transport-Security')) {
      issues.push('HTTPS in use but HSTS header is missing');
    }

    // Check for overly permissive headers
    const permissiveHeaders = [
      { header: 'Access-Control-Allow-Origin', value: '*' },
      { header: 'X-Frame-Options', value: 'ALLOWALL' }
    ];

    permissiveHeaders.forEach(({ header, value }) => {
      const headerValue = headers.get(header);
      if (headerValue === value) {
        issues.push(\`\${header} is too permissive: \${value}\`);
      }
    });

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * Get recommended security headers for specific endpoint types
   */
  getEndpointSecurityHeaders(endpointType: 'public' | 'api' | 'admin' | 'file-upload'): ConstructorParameters<typeof SecurityHeadersManager.prototype.applySecurityHeaders>[0] {
    switch (endpointType) {
      case 'public':
        return {
          enableCSP: true,
          enableHSTS: true,
          enableFrameProtection: true,
          enableXSSProtection: true,
          enableContentSniffingProtection: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: true,
          cacheControl: 'public'
        };

      case 'api':
        return {
          enableCSP: true,
          enableHSTS: true,
          enableFrameProtection: true,
          enableXSSProtection: true,
          enableContentSniffingProtection: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: true,
          cacheControl: 'no-cache'
        };

      case 'admin':
        return {
          enableCSP: true,
          enableHSTS: true,
          enableFrameProtection: true,
          enableXSSProtection: true,
          enableContentSniffingProtection: true,
          enableReferrerPolicy: 'strict-origin-when-cross-origin',
          enablePermissionsPolicy: true,
          cacheControl: 'private'
        };

      case 'file-upload':
        return {
          enableCSP: true,
          enableHSTS: true,
          enableFrameProtection: true,
          enableXSSProtection: true,
          enableContentSniffingProtection: true,
          enableReferrerPolicy: 'no-referrer',
          enablePermissionsPolicy: true,
          cacheControl: 'no-cache'
        };

      default:
        return {
          enableCSP: true,
          enableHSTS: true,
          enableFrameProtection: true,
          enableXSSProtection: true,
          enableContentSniffingProtection: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: true,
          cacheControl: 'no-cache'
        };
    }
  }

  /**
   * Create CSP violation report endpoint handler
   */
  createCSPViolationHandler(): (request: Request) => Promise<Response> {
    return async (request: Request) => {
      try {
        const body = await request.json();
        
        // Log CSP violation for security monitoring
        console.error('CSP Violation Report:', {
          documentURI: body.documentURI,
          referrer: body.referrer,
          blockedURL: body.blockedURL,
          violationType: body['violated-directive'],
          sourceFile: body.sourceFile,
          lineNumber: body.lineNumber,
          columnNumber: body.columnNumber,
          userAgent: request.headers.get('User-Agent'),
          timestamp: new Date().toISOString()
        });

        return new Response(JSON.stringify({ success: true }), {
          status: 204,
          headers: { 'Content-Type': 'application/json' }
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: 'Invalid report format' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    };
  }
}

/**
 * Initialize security headers manager
 */
export function createSecurityHeadersManager(): SecurityHeadersManager {
  return new SecurityHeadersManager();
}

/**
 * Security headers middleware
 */
export async function securityHeadersMiddleware(
  ctx: Context,
  next: () => Promise<Response>,
  options: ConstructorParameters<typeof SecurityHeadersManager.prototype.applySecurityHeaders>[0] = {}
): Promise<Response> {
  const securityManager = createSecurityHeadersManager();
  const response = await next();
  
  // Determine endpoint type for appropriate security headers
  let endpointType: 'public' | 'api' | 'admin' | 'file-upload' = 'api';
  
  if (ctx.url.pathname.startsWith('/admin/')) {
    endpointType = 'admin';
  } else if (ctx.url.pathname.startsWith('/public/') || ctx.url.pathname === '/') {
    endpointType = 'public';
  } else if (ctx.url.pathname.includes('/upload/') || ctx.url.pathname.includes('/file/')) {
    endpointType = 'file-upload';
  }

  const endpointOptions = securityManager.getEndpointSecurityHeaders(endpointType);
  const mergedOptions = { ...endpointOptions, ...options };

  return securityManager.applySecurityHeaders(response, mergedOptions);
}

/**
 * Security audit for headers
 */
export function auditSecurityHeaders(ctx: Context): void {
  const securityManager = createSecurityHeadersManager();
  const responseHeaders = new Headers();
  
  // Simulate what headers would be set
  const mockResponse = new Response('test');
  securityManager.applySecurityHeaders(mockResponse);
  
  const validation = securityManager.validateHeaders(mockResponse.headers);
  
  if (!validation.isValid) {
    console.error('Security Header Issues Detected:', {
      path: ctx.url.pathname,
      method: ctx.request.method,
      issues: validation.issues,
      userAgent: ctx.request.headers.get('User-Agent'),
      timestamp: new Date().toISOString()
    });
  }
}
