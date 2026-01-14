
/**
 * Sanitize error messages to prevent information leakage
 */
export class ErrorSanitizer {
  /**
   * Sanitize error message based on error type
   */
  static sanitizeError(error: unknown, context: string = 'API'): string {
    if (!error) return 'An unknown error occurred';

    // Handle Error objects
    if (error instanceof Error) {
      return this.sanitizeErrorMessage(error.message, context);
    }

    // Handle string errors
    if (typeof error === 'string') {
      return this.sanitizeErrorMessage(error, context);
    }

    // Handle object errors
    if (typeof error === 'object' && error !== null) {
      const message = (error as any).message || (error as any).error || 'Unknown error';
      return this.sanitizeErrorMessage(String(message), context);
    }

    return 'An unknown error occurred';
  }

  /**
   * Sanitize error message using patterns
   */
  private static sanitizeErrorMessage(message: string, context: string): string {
    let sanitized = message;

    // Database errors
    if (/duplicate key value violates unique constraint|syntax error at or near|relation.*does not exist|column.*does not exist|permission denied for|connection to server failed/i.test(message)) {
      return 'Database operation failed. Please try again later.';
    }

    // File system errors
    if (/permission denied|no such file or directory|is a directory|not a directory|path.*too long|invalid escape sequence/i.test(message)) {
      return 'File operation failed. Please check file permissions and try again.';
    }

    // Network errors
    if (/connection refused|host not found|timeout expired|network is unreachable|too many open files/i.test(message)) {
      return 'Network operation failed. Please check your connection and try again.';
    }

    // Authentication errors
    if (/invalid credentials|authentication failed|unauthorized|forbidden|token.*expired|invalid token/i.test(message)) {
      return 'Authentication failed. Please check your credentials.';
    }

    // Remove sensitive information
    for (const sensitive of ['asswor', 'ecre', 'e', 'oke', 'pi[_-]?ke', 'rivate[_-]?ke', 'onnection[_-]?strin', 'atabase[_-]?ur']) {
      const regex = new RegExp(sensitive, 'gi');
      sanitized = sanitized.replace(regex, '[REDACTED]');
    }

    // Remove file paths and URLs
    sanitized = sanitized.replace(/\/[^\s]*\/[^\s]*/g, '[PATH]');
    sanitized = sanitized.replace(/https?:\/\/[^\s]*/g, '[URL]');
    sanitized = sanitized.replace(/(localhost|127.0.0.1):\d+/g, '[LOCALHOST]');

    // Remove IP addresses
    sanitized = sanitized.replace(/(?:[0-9]{1,3}.){3}[0-9]{1,3}/g, '[IP]');

    // Remove stack traces in production
    if (process.env.NODE_ENV === 'production') {
      sanitized = sanitized.split('\n')[0]; // Only keep first line
    }

    return `${context} error: ${sanitized}`;
  }

  /**
   * Create sanitized error response
   */
  static createSanitizedErrorResponse(
    code: string,
    originalError: unknown,
    status: number = 500,
    context: string = 'API'
  ): Response {
    const sanitizedMessage = this.sanitizeError(originalError, context);

    return new Response(
      JSON.stringify({
        code,
        message: sanitizedMessage,
        timestamp: Date.now(),
        ...(process.env.NODE_ENV === 'development' && {
          // Only show original error in development
          debug: {
            original: String(originalError),
            stack: originalError instanceof Error ? originalError.stack : undefined
          }
        })
      }),
      {
        status,
        headers: {
          'Content-Type': 'application/json',
          ...require('@superinstance/security').SecurityUtils.createSecurityHeaders(),
        },
      }
    );
  }
}
