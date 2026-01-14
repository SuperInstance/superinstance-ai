import { SecurityUtils } from '@superinstance/security';

/**
 * Secure CORS Middleware Implementation
 * 
 * Implements strict CORS policies with origin validation,
 * preventing wildcard origins and enforcing proper headers
 */

import { Context } from '../../gateway/src/router';
import { SecurityEventType, CORSViolation, SecurityLevel } from './types';

/**
 * Allowed origins configuration
 * In production, these should be loaded from environment variables
 */
const PRODUCTION_ORIGINS = [
  'https://studylog.ai',
  'https://dmlog.ai',
  'https://app.studylog.ai', 
  'https://app.dmlog.ai'
];

const DEVELOPMENT_ORIGINS = [
  'http://localhost:3000',
  'https://localhost:3000',
  'http://localhost:3001',
  'https://localhost:3001'
];

/**
 * Get allowed origins based on environment
 */
function getAllowedOrigins(): string[] {
  const isProduction = process.env.ENVIRONMENT === 'production';
  return isProduction ? PRODUCTION_ORIGINS : DEVELOPMENT_ORIGINS;
}

/**
 * Validate CORS origin strictly
 * Rejects null origins and allows only explicitly configured origins
 */
function validateOrigin(origin: string | null): { isValid: boolean; violation?: CORSViolation } {
  if (!origin) {
    return {
      isValid: false,
      violation: {
        origin: 'null',
        requestedMethod: 'unknown',
        requestedHeaders: [],
        allowedOrigins: getAllowedOrigins(),
        violationType: 'origin'
      }
    };
  }

  // Check for wildcard origin - NOT ALLOWED in production
  if (origin === '*' || origin === 'null') {
    return {
      isValid: false,
      violation: {
        origin,
        requestedMethod: 'unknown',
        requestedHeaders: [],
        allowedOrigins: getAllowedOrigins(),
        violationType: 'origin'
      }
    };
  }

  // Check if origin is in allowed list
  const allowedOrigins = getAllowedOrigins();
  const isAllowed = allowedOrigins.some(allowed => {
    // Exact match
    if (origin === allowed) return true;
    
    // Subdomain matching for production (e.g., sub.studylog.ai)
    if (process.env.ENVIRONMENT === 'production') {
      const baseDomain = allowed.replace(/^https?:\/\//, '').replace(/^www\./, '');
      if (origin.endsWith(\`.\${baseDomain}\`)) {
        return true;
      }
    }
    
    return false;
  });

  if (!isAllowed) {
    return {
      isValid: false,
      violation: {
        origin,
        requestedMethod: 'unknown',
        requestedHeaders: [],
        allowedOrigins,
        violationType: 'origin'
      }
    };
  }

  return { isValid: true };
}

/**
 * Validate CORS methods
 */
function validateMethod(method: string, allowedMethods: string[]): boolean {
  return allowedMethods.includes(method);
}

/**
 * Validate CORS headers
 */
function validateHeaders(
  requestedHeaders: string[],
  allowedHeaders: string[]
): { isValid: boolean; invalidHeaders?: string[] } {
  const lowercasedAllowed = allowedHeaders.map(h => h.toLowerCase());
  const invalidHeaders = requestedHeaders.filter(header => 
    !lowercasedAllowed.includes(header.toLowerCase())
  );

  return {
    isValid: invalidHeaders.length === 0,
    invalidHeaders
  };
}

/**
 * Security audit logging for CORS violations
 */
function logCORSViolation(
  ctx: Context,
  violation: CORSViolation,
  eventType: SecurityEventType
): void {
  // This would be integrated with the audit logging system
  console.error('CORS Violation Detected:', {
    event: eventType,
    origin: violation.origin,
    ip: ctx.ipAddress,
    path: ctx.url.pathname,
    method: ctx.request.method,
    allowedOrigins: violation.allowedOrigins,
    violationType: violation.violationType
  });
}

/**
 * Secure CORS middleware implementation
 * 
 * Features:
 * - Strict origin validation (no wildcards in production)
 * - Method header validation
 * - Comprehensive security headers
 * - Audit logging for violations
 * - Environment-specific configuration
 */
export async function secureCORS(
  ctx: Context,
  next: () => Promise<Response>,
  options: {
    allowedMethods?: string[];
    allowedHeaders?: string[];
    credentials?: boolean;
    maxAge?: number;
  } = {}
): Promise<Response> {
  const origin = ctx.request.headers.get('Origin');
  const method = ctx.request.method;
  const requestedHeaders = ctx.request.headers.get('Access-Control-Request-Headers')?.split(',').map(h => h.trim()) || [];

  const securityHeaders = new Headers();
  const isProduction = process.env.ENVIRONMENT === 'production';

  // 1. Validate origin (most critical)
  const originValidation = validateOrigin(origin);
  if (!originValidation.isValid) {
    logCORSViolation(ctx, originValidation.violation!, SecurityEventType.CORS_POLICY_VIOLATION);
    
    securityHeaders.set('Content-Type', 'application/json');
    securityHeaders.set('X-Content-Type-Options', 'nosniff');
    
    return new Response(
      JSON.stringify({
        error: 'CORS Policy Violation',
        message: 'Origin not allowed by CORS policy'
      }, null, 2),
      {
        status: 403,
        headers: securityHeaders
      }
    );
  }

  // Handle preflight requests
  if (method === 'OPTIONS') {
    // Validate method for preflight
    const allowedMethods = options.allowedHeaders || ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'];
    if (!validateMethod(ctx.request.headers.get('Access-Control-Request-Method') || '', allowedMethods)) {
      return new Response('Method not allowed', {
        status: 405,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      }));
    }

    // Validate headers for preflight
    const allowedHeaders = options.allowedHeaders || [
      'Content-Type',
      'Authorization',
      'X-API-Key',
      'X-Session-ID',
      'X-Request-ID'
    ];

    const headersValidation = validateHeaders(requestedHeaders, allowedHeaders);
    if (!headersValidation.isValid) {
      const invalidHeaders = headersValidation.invalidHeaders || [];
      return new Response(
        \`Invalid headers: \${invalidHeaders.join(', ')}\`,
        { status: 403 }
      );
    }

    // Set CORS headers for preflight
    securityHeaders.set('Access-Control-Allow-Origin', origin!);
    securityHeaders.set('Access-Control-Allow-Methods', allowedMethods.join(', '));
    securityHeaders.set('Access-Control-Allow-Headers', allowedHeaders.join(', '));
    
    if (options.credentials) {
      securityHeaders.set('Access-Control-Allow-Credentials', 'true');
    }
    
    if (options.maxAge) {
      securityHeaders.set('Access-Control-Max-Age', options.maxAge.toString());
    }

    securityHeaders.set('Vary', 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers');
    securityHeaders.set('Cache-Control', 'no-store');
    securityHeaders.set('X-Frame-Options', 'DENY');
    securityHeaders.set('X-Content-Type-Options', 'nosniff');

    return new Response(null, {
      status: 204,
      headers: securityHeaders
    });
  }

  // Handle actual request
  try {
    const response = await next();

    // Add CORS headers to response
    response.headers.set('Access-Control-Allow-Origin', origin!);
    response.headers.set('Vary', 'Origin');
    
    if (options.credentials) {
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    }

    // Add security headers
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');

    return response;
  } catch (error) {
    // Ensure security headers even on error responses
    const errorResponse = new Response(
      JSON.stringify({
        error: 'Internal Server Error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: securityHeaders
      }
    );

    errorResponse.headers.set('X-Content-Type-Options', 'nosniff');
    errorResponse.headers.set('X-Frame-Options', 'DENY');

    return errorResponse;
  }
}

/**
 * Endpoint-specific CORS configuration
 */
export const ENDPOINT_CORS_CONFIG: Record<string, {
  allowedOrigins?: string[];
  securityLevel: SecurityLevel;
  allowCredentials?: boolean;
}> = {
  // Public endpoints - limited CORS
  '/api/bazaar/public': {
    allowedOrigins: getAllowedOrigins(),
    securityLevel: SecurityLevel.PUBLIC,
    allowCredentials: false
  },
  
  // API endpoints - standard CORS with validation
  '/api/*': {
    allowedOrigins: getAllowedOrigins(),
    securityLevel: SecurityLevel.STANDARD,
    allowCredentials: true
  },
  
  // Admin endpoints - restricted origins
  '/admin/*': {
    allowedOrigins: [getAllowedOrigins()[0]], // Only primary origin
    securityLevel: SecurityLevel.MAXIMUM,
    allowCredentials: true
  }
};

/**
 * Get CORS configuration for specific endpoint
 */
export function getCORSConfig(pathname: string): { allowedOrigins: string[]; securityLevel: SecurityLevel; allowCredentials?: boolean } {
  for (const [path, config] of Object.entries(ENDPOINT_CORS_CONFIG)) {
    if (pathname.startsWith(path.replace('*', ''))) {
      return {
        allowedOrigins: config.allowedOrigins || getAllowedOrigins(),
        securityLevel: config.securityLevel,
        allowCredentials: config.allowCredentials || true
      };
    }
  }
  
  // Default configuration for unknown paths
  return {
    allowedOrigins: getAllowedOrigins(),
    securityLevel: SecurityLevel.STANDARD,
    allowCredentials: true
  };
}
