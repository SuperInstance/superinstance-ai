
/**
 * Theia IDE Security Middleware
 * Apply security headers to Theia IDE responses
 */
import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

export class TheiaSecurityMiddleware {
  /**
   * Apply security headers to Theia responses
   */
  static applySecurityHeaders(response: Response): Response {
    const headers = EnhancedSecurityHeaders.getHeadersForContext('web');

    // Add Theia-specific headers
    headers['X-Theia-Security'] = 'enabled';
    headers['X-Content-Security-Policy'] = headers['Content-Security-Policy']
      .replace("script-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'")
      .replace("object-src 'none'", "object-src 'self'");

    const newResponse = new Response(response.body, {
      status: response.status,
      headers: {
        ...response.headers,
        ...headers
      }
    });

    return newResponse;
  }

  /**
   * Check if request should be blocked due to security
   */
  static shouldBlockRequest(request: Request): boolean {
    // Check for suspicious patterns
    const url = new URL(request.url);
    const suspiciousPatterns = [
      /<script/i,
      /javascript:/i,
      /data:text\/html/i,
      /blob:/i
    ];

    return suspiciousPatterns.some(pattern =>
      pattern.test(url.href) ||
      pattern.test(request.headers.get('User-Agent') || '')
    );
  }
}
