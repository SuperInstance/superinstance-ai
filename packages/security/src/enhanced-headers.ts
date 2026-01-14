
/**
 * Enhanced Security Headers
 * Comprehensive browser security headers implementation
 */
export class EnhancedSecurityHeaders {
  private static getEnvironment(): string {
    return process.env.NODE_ENV || 'development';
  }

  /**
   * Get Content Security Policy based on environment
   */
  static getCSP(): string {
    const env = this.getEnvironment();
    return (securityHeadersConfig.csp as any)[env] || securityHeadersConfig.csp.default;
  }

  /**
   * Get all security headers
   */
  static getAllHeaders(): Record<string, string> {
    const baseHeaders = require('./index').SecurityUtils.createSecurityHeaders();
    const additionalHeaders = securityHeadersConfig.additionalHeaders;

    // Override CSP with enhanced version
    baseHeaders['Content-Security-Policy'] = this.getCSP();

    // Add additional headers
    return {
      ...baseHeaders,
      ...additionalHeaders,
      // HSTS header only in production
      ...(this.getEnvironment() === 'production' && {
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload'
      })
    };
  }

  /**
   * Get security headers for specific context
   */
  static getHeadersForContext(context: 'api' | 'web' | 'worker' = 'api'): Record<string, string> {
    const headers = this.getAllHeaders();

    // Adjust headers based on context
    switch (context) {
      case 'web':
        // Less restrictive for web content
        headers['Content-Security-Policy'] = headers['Content-Security-Policy']
          .replace("require-trusted-types-for 'script';", "")
          .replace("sandbox allow-forms allow-scripts allow-same-origin allow-popups allow-top-navigation;", "");
        break;
      case 'worker':
        // More restrictive for workers
        headers['Content-Security-Policy'] += " connect-src 'self';";
        break;
      case 'api':
      default:
        // API-specific headers
        headers['X-Content-Type-Options'] = 'nosniff';
        headers['API-Security'] = 'enabled';
        break;
    }

    return headers;
  }

  /**
   * Create secure response with enhanced headers
   */
  static createSecureResponse(
    data: any,
    status: number = 200,
    headers: Record<string, string> = {}
  ): Response {
    const securityHeaders = this.getHeadersForContext();

    return new Response(
      typeof data === 'string' ? data : JSON.stringify(data),
      {
        status,
        headers: {
          ...securityHeaders,
          ...headers,
          'Content-Type': typeof data === 'string' && !headers['Content-Type']
            ? 'text/plain'
            : 'application/json'
        }
      }
    );
  }

  /**
   * Create secure error response
   */
  static createSecureErrorResponse(
    code: string,
    message: string,
    status: number = 500
  ): Response {
    return this.createSecureResponse({
      code,
      message,
      timestamp: Date.now(),
      ...(process.env.NODE_ENV === 'development' && { debug: true })
    }, status);
  }

  /**
   * Validate CSP report
   */
  static validateCSPReport(report: any): boolean {
    // Basic validation for CSP violation reports
    return report &&
           report.violatedDirective &&
           report.originalPolicy &&
           report.documentURI;
  }

  /**
   * Log security events
   */
  static logSecurityEvent(event: {
    type: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    details: Record<string, any>;
    request?: Request;
  }): void {
    console.warn('[SECURITY]', {
      type: event.type,
      severity: event.severity,
      timestamp: new Date().toISOString(),
      userAgent: (event.request as any)?.headers?.get('User-Agent'),
      ip: (event.request as any)?.headers?.get('X-Forwarded-For') || 'unknown',
      ...event.details
    });

    // In production, send to security monitoring service
    if (process.env.NODE_ENV === 'production' && event.severity === 'critical') {
      // TODO: Integrate with security monitoring service
      console.error('🚨 CRITICAL SECURITY EVENT:', event.type);
    }
  }
}

// Security headers configuration
export const securityHeadersConfig = {
  "csp": {
    "default": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https:; font-src 'self' https:; connect-src 'self' wss: ws: https: http:; media-src 'self' blob: https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; sandbox allow-forms allow-scripts allow-same-origin allow-popups allow-top-navigation; require-trusted-types-for 'script';",
    "development": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'unsafe-dynamic'; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https: localhost:*; font-src 'self' https:; connect-src 'self' wss: ws: https: http: localhost:*; media-src 'self' blob: https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';",
    "production": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script';"
  },
  "additionalHeaders": {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-XSS-Protection": "1; mode=block",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=(), payment=(), usb=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
    "Cross-Origin-Resource-Policy": "cross-origin"
  }
};
