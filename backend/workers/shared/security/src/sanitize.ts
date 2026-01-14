/**
 * Input Sanitization and Validation System
 * 
 * Comprehensive security for preventing XSS, SQL injection,
 * and other injection attacks
 */

import { SanitizeOptions, ValidationResult } from './types';

/**
 * XSS attack patterns
 */
const XSS_PATTERNS = [
  /<script[^>]*>.*?<\\/script>/gis,
  /javascript:/gi,
  /on\\w+\\s*=\\s*["'][^"']*["']/gi,
  /eval\\s*\\(/gi,
  /alert\\s*\\(/gi,
  /document\\.cookie/gi,
  /window\\.location/gi,
  /document\\.domain/gi,
  /\\<\\?php/gi,
  /\\<\\?=/gi,
  /\\<%\\s*=/gi,
  /\\<%/gi,
  /\\{\\{.*?\\}\\}/gi,
  /\\{\\$.*?\\}\\}/gi,
  /<iframe[^>]*>.*?<\\/iframe>/gis,
  /<object[^>]*>.*?<\\/object>/gis,
  /<embed[^>]*>.*?<\\/embed>/gis,
  /<applet[^>]*>.*?<\\/applet>/gis,
  /<meta[^>]*http-equiv[^>]*refresh[^>]*>/gis,
  /<link[^>]*rel[^>]*stylesheet[^>]*>/gis,
  /@import\\s+url\\(/gi,
  /expression\\s*\\(/gi,
  /-moz-binding\\s*:\\s*url\\(/gi,
  /behavior\\s*:\\s*url\\(/gi,
  /data:\\s*text\\/html/gi,
  /vbscript:/gi,
  /data:\\s*application\\/x-httpd-php/gi
];

/**
 * SQL injection patterns
 */
const SQL_INJECTION_PATTERNS = [
  /union\\s+select/gi,
  /select\\s+.*?from/gi,
  /insert\\s+into/gi,
  /delete\\s+from/gi,
  /update\\s+.*?set/gi,
  /drop\\s+table/gi,
  /alter\\s+table/gi,
  /create\\s+table/gi,
  /exec\\s*\\(/gi,
  /execute/gi,
  /xp_cmdshell/gi,
  /sp_oacreate/gi,
  /sp_adduser/gi,
  /sp_password/gi,
  /--\\s*$/gm,
  /\\/\\*.*?\\*\\//gis,
  /;\\s*$|;\\s+/gm,
  /'[^']*'/g,
  /"[^"]*"/g
];

/**
 * Protocol whitelist
 */
const ALLOWED_PROTOCOLS = ['http:', 'https:', 'ftp:', 'mailto:', 'tel:', 'data:'];

/**
 * Remove potentially dangerous HTML tags
 */
function stripDangerousTags(input: string): string {
  // Remove script tags and their contents
  let sanitized = input.replace(/<script[^>]*>.*?<\\/script>/gis, '');
  
  // Remove other dangerous tags
  const dangerousTags = [
    'iframe', 'object', 'embed', 'applet', 'meta', 
    'link', 'style', 'form', 'input', 'textarea', 
    'select', 'option', 'button'
  ];
  
  dangerousTags.forEach(tag => {
    const pattern = new RegExp(`<\${tag}[^>]*>.*?<\\/\${tag}>`, 'gis');
    sanitized = sanitized.replace(pattern, '');
  });
  
  return sanitized;
}

/**
 * Remove dangerous attributes from HTML
 */
function stripDangerousAttributes(input: string): string {
  const dangerousAttributes = [
    'onload', 'onerror', 'onclick', 'onmouseover', 'onmouseout',
    'onfocus', 'onblur', 'onchange', 'onsubmit', 'onreset',
    'onselect', 'onkeydown', 'onkeyup', 'onkeypress',
    'javascript:', 'vbscript:', 'data:', 'expression'
  ];
  
  // Pattern to match attributes with dangerous values
  let sanitized = input;
  dangerousAttributes.forEach(attr => {
    const pattern = new RegExp(\`\${attr}=["'\\\\][^"'>]*["'\\\\]\`, 'gi');
    sanitized = sanitized.replace(pattern, '');
  });
  
  return sanitized;
}

/**
 * Encode HTML entities to prevent XSS
 */
function encodeHTMLEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Remove JavaScript patterns
 */
function stripJavaScriptPatterns(input: string): string {
  let sanitized = input;
  
  XSS_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '');
  });
  
  return sanitized;
}

/**
 * Validate URL against allowed protocols
 */
function validateUrlProtocol(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ALLOWED_PROTOCOLS.includes(urlObj.protocol);
  } catch {
    return false;
  }
}

/**
 * Sanitize input based on options
 */
export function sanitizeInput(
  input: any,
  options: SanitizeOptions = {}
): string {
  if (typeof input !== 'string') {
    input = String(input);
  }

  let sanitized = input;

  // Apply length limit
  const maxLength = options.maxLength || 10000;
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Strip HTML if requested
  if (options.stripHtml) {
    sanitized = sanitized.replace(/<[^>]*>/g, '');
  }

  // Strip dangerous attributes
  if (options.stripAttributes) {
    sanitized = stripDangerousAttributes(sanitized);
  }

  // Strip JavaScript patterns
  if (options.stripJs) {
    sanitized = stripJavaScriptPatterns(sanitized);
  }

  // Encode HTML entities
  if (options.encodeHtml) {
    sanitized = encodeHTMLEntities(sanitized);
  }

  // Validate URLs
  if (options.allowedProtocols) {
    // Simple URL extraction and validation
    const urlPattern = /https?:\\/\\/[^\\s]+/gi;
    sanitized = sanitized.replace(urlPattern, (url) => {
      if (validateUrlProtocol(url)) {
        return url;
      }
      return '';
    });
  }

  return sanitized;
}

/**
 * Validate input for security threats
 */
export function validateInput(input: any, options: SanitizeOptions = {}): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: []
  };

  if (typeof input !== 'string') {
    input = String(input);
  }

  // Check for XSS patterns
  const xssMatches = XSS_PATTERNS.reduce((matches: string[], pattern) => {
    const matchesFound = input.match(pattern);
    if (matchesFound) {
      matches.push(...matchesFound);
    }
    return matches;
  }, [] as string[]);

  if (xssMatches.length > 0) {
    result.isValid = false;
    const displayMatches = xssMatches.slice(0, 3);
    result.errors.push(\`XSS patterns detected: \${displayMatches.join(', ')}\${xssMatches.length > 3 ? '...' : ''}\`);
  }

  // Check for SQL injection patterns
  const sqlMatches = SQL_INJECTION_PATTERNS.reduce((matches: string[], pattern) => {
    const matchesFound = input.match(pattern);
    if (matchesFound) {
      matches.push(...matchesFound);
    }
    return matches;
  }, [] as string[]);

  if (sqlMatches.length > 0) {
    result.isValid = false;
    const displayMatches = sqlMatches.slice(0, 3);
    result.errors.push(\`SQL injection patterns detected: \${displayMatches.join(', ')}\${sqlMatches.length > 3 ? '...' : ''}\`);
  }

  // Check for length
  const maxLength = options.maxLength || 10000;
  if (input.length > maxLength) {
    result.isValid = false;
    result.errors.push(\`Input exceeds maximum length of \${maxLength} characters\`);
  }

  // Check for protocol violations
  if (options.allowedProtocols) {
    const urlPattern = /https?:\\/\\/[^\\s]+/gi;
    const urls = input.match(urlPattern) || [];
    const invalidUrls = urls.filter(url => !validateUrlProtocol(url));
    
    if (invalidUrls.length > 0) {
      const displayUrls = invalidUrls.slice(0, 3);
      result.warnings.push(\`Invalid protocols in URLs: \${displayUrls.join(', ')}\${invalidUrls.length > 3 ? '...' : ''}\`);
    }
  }

  // Apply sanitization
  if (result.isValid || result.errors.length === 0) {
    result.sanitized = sanitizeInput(input, options);
  }

  return result;
}

/**
 * Request body validation middleware
 */
export async function validateRequestBody(
  request: Request,
  options: SanitizeOptions = {}
): Promise<{ isValid: boolean; sanitizedBody?: any; errors: string[] }> {
  try {
    // Check Content-Length to prevent large requests
    const contentLength = request.headers.get('Content-Length');
    const maxLength = options.maxLength || 10 * 1024 * 1024; // 10MB default
    
    if (contentLength && parseInt(contentLength) > maxLength) {
      return {
        isValid: false,
        errors: ['Request body exceeds maximum size limit']
      };
    }

    // Parse request body
    const contentType = request.headers.get('Content-Type') || '';
    let body: any;

    if (contentType.includes('application/json')) {
      body = await request.json();
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData();
      body = Object.fromEntries(formData);
    } else if (contentType.includes('multipart/form-data')) {
      // File uploads need special handling - validate fields only
      const formData = await request.formData();
      const errors: string[] = [];
      
      for (const [key, value] of formData.entries()) {
        if (value instanceof Blob) {
          // Validate filename for files
          const fileName = value.name || '';
          const validation = validateInput(fileName, options);
          if (!validation.isValid) {
            errors.push(...validation.errors);
          }
        } else {
          const validation = validateInput(value, options);
          if (!validation.isValid) {
            errors.push(\`Field '\${key}': \${validation.errors.join(', ')}\`);
          }
        }
      }
      
      return {
        isValid: errors.length === 0,
        errors
      };
    } else {
      // Text content
      const text = await request.text();
      const validation = validateInput(text, options);
      return {
        isValid: validation.isValid,
        sanitizedBody: validation.sanitized,
        errors: validation.errors
      };
    }

    // Recursively validate JSON body
    const errors: string[] = [];
    function validateObject(obj: any, path = ''): void {
      if (typeof obj === 'string') {
        const validation = validateInput(obj, options);
        if (!validation.isValid) {
          errors.push(\`\${path}: \${validation.errors.join(', ')}\`);
        }
      } else if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
          validateObject(item, \`\${path}[\${index}]\`);
        });
      } else if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach(key => {
          validateObject(obj[key], path ? \`\${path}.\${key}\` : key);
        });
      }
    }

    validateObject(body);

    return {
      isValid: errors.length === 0,
      sanitizedBody: body,
      errors
    };

  } catch (error) {
    return {
      isValid: false,
      errors: ['Invalid request body format']
    };
  }
}

/**
 * Query string validation
 */
export function validateQueryString(url: URL, options: SanitizeOptions = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate each query parameter
  for (const [key, value] of url.searchParams) {
    const paramValue = decodeURIComponent(value);
    const validation = validateInput(paramValue, options);
    
    if (!validation.isValid) {
      errors.push(\`Query parameter '\${key}': \${validation.errors.join(', ')}\`);
    }
    
    if (validation.warnings.length > 0) {
      warnings.push(\`Query parameter '\${key}': \${validation.warnings.join(', ')}\`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * HTTP header validation
 */
export function validateHeaders(request: Request): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Check for suspicious headers
  const suspiciousHeaders = [
    'x-javascript',
    'x-vbscript',
    'x-http-scripting',
    'x-content-type-options'
  ];

  for (const header of suspiciousHeaders) {
    if (request.headers.get(header)) {
      warnings.push(\`Suspicious header detected: \${header}\`);
    }
  }

  // Check for overly long header values
  for (const [name, value] of request.headers) {
    if (value.length > 1000) {
      warnings.push(\`Header '\${name}' value exceeds recommended length\`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}
