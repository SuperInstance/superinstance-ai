import { SecurityUtils } from '@superinstance/security';

/**
 * Logging Middleware
 *
 * Request/response logging with correlation IDs
 */

import { Context } from './router';

/**
 * Generate unique request ID
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Extract request metadata
 */
export interface RequestLog {
  requestId: string;
  method: string;
  url: string;
  pathname: string;
  userAgent: string | null;
  ip: string | null;
  userId?: string;
  sessionId?: string;
  timestamp: number;
}

/**
 * Extract response metadata
 */
export interface ResponseLog {
  requestId: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  duration: number;
  timestamp: number;
}

/**
 * Logging middleware
 */
export async function loggingMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const startTime = Date.now();

  // Generate request ID
  const requestId = generateRequestId();
  ctx.requestId = requestId;

  // Extract request metadata
  const requestLog: RequestLog = {
    requestId,
    method: ctx.request.method,
    url: ctx.url.href,
    pathname: ctx.url.pathname,
    userAgent: ctx.request.headers.get('User-Agent'),
    ip: ctx.request.headers.get('CF-Connecting-IP') ||
        ctx.request.headers.get('X-Forwarded-For'),
    userId: ctx.auth?.userId,
    sessionId: ctx.auth?.sessionId,
    timestamp: Date.now()
  };

  // Add request ID to response headers
  const originalResponse = await next();
  const response = new Response(originalResponse.body, originalResponse);
  response.headers.set('X-Request-ID', requestId);

  // Calculate duration
  const duration = Date.now() - startTime;

  // Extract response metadata
  const responseLog: ResponseLog = {
    requestId,
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
    duration,
    timestamp: Date.now()
  };

  // Log the request/response pair
  logRequestResponse(requestLog, responseLog);

  return response;
}

/**
 * Log request/response to console
 * In production, send to logging service (e.g., Cloudflare Analytics)
 */
function logRequestResponse(
  requestLog: RequestLog,
  responseLog: ResponseLog
): void {
  // Structured log for parsing
  const logEntry = {
    level: responseLog.status >= 500 ? 'error' :
            responseLog.status >= 400 ? 'warn' : 'info',
    request: requestLog,
    response: {
      status: responseLog.status,
      duration: responseLog.duration
    },
    timestamp: requestLog.timestamp
  };

  // Console logging (development)
  if (typeof console !== 'undefined') {
    const statusEmoji = responseLog.status >= 500 ? '❌' :
                       responseLog.status >= 400 ? '⚠️' : '✅';

    console.log(JSON.stringify({
      ...logEntry,
      message: `${statusEmoji} ${requestLog.method} ${requestLog.pathname} ${responseLog.status} ${responseLog.duration}ms`
    }));
  }

  // In production, send to logging service
  // await ctx.env.LOGGING_SERVICE.write(logEntry);
}

/**
 * Log level configuration
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

/**
 * Check if log level should be output
 */
export function shouldLog(level: LogLevel, minLevel: LogLevel = LogLevel.INFO): boolean {
  return level >= minLevel;
}

/**
 * Debug logging helper
 */
export function debug(ctx: Context, message: string, data?: any): void {
  if (shouldLog(LogLevel.DEBUG, LogLevel.DEBUG)) {
    console.log(JSON.stringify({
      level: 'debug',
      requestId: ctx.requestId,
      message,
      data,
      timestamp: Date.now()
    }));
  }
}

/**
 * Info logging helper
 */
export function info(ctx: Context, message: string, data?: any): void {
  if (shouldLog(LogLevel.INFO)) {
    console.log(JSON.stringify({
      level: 'info',
      requestId: ctx.requestId,
      message,
      data,
      timestamp: Date.now()
    }));
  }
}

/**
 * Warn logging helper
 */
export function warn(ctx: Context, message: string, data?: any): void {
  if (shouldLog(LogLevel.WARN)) {
    console.warn(JSON.stringify({
      level: 'warn',
      requestId: ctx.requestId,
      message,
      data,
      timestamp: Date.now()
    }));
  }
}

/**
 * Error logging helper
 */
export function error(ctx: Context, message: string, error?: any): void {
  if (shouldLog(LogLevel.ERROR)) {
    console.error(JSON.stringify({
      level: 'error',
      requestId: ctx.requestId,
      message,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack
      } : error,
      timestamp: Date.now()
    }));
  }
}
