/**
 * Security Audit Logging System
 * 
 * Comprehensive audit logging for security events with
 * sensitive data sanitization and secure storage
 */

import { SecurityAuditLog, SecurityEventType, SecurityLevel } from './types';

/**
 * Audit Log Configuration
 */
const AUDIT_CONFIG = {
  enabled: true,
  logLevel: 'info',
  sensitiveFields: ['password', 'token', 'key', 'secret', 'credit_card', 'cvv', 'pin'],
  maxLogSize: 1000000, // 1MB per log entry
  retentionDays: 365,
  environmentWhitelist: ['production', 'staging']
};

/**
 * Log severity levels
 */
const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  critical: 4
};

/**
 * Secure Sanitizer for sensitive data
 */
class SecureSanitizer {
  private sensitivePatterns = new RegExp(
    AUDIT_CONFIG.sensitiveFields.join('|'),
    'gi'
  );

  /**
   * Sanitize sensitive data from log entries
   */
  sanitize(data: any): any {
    if (typeof data === 'string') {
      return data.replace(this.sensitivePatterns, '[REDACTED]');
    }

    if (Array.isArray(data)) {
      return data.map(item => this.sanitize(item));
    }

    if (data && typeof data === 'object') {
      const sanitized: any = {};
      
      for (const [key, value] of Object.entries(data)) {
        // Check if key contains sensitive information
        const isSensitiveKey = AUDIT_CONFIG.sensitiveFields.some(field =>
          key.toLowerCase().includes(field.toLowerCase())
        );

        if (isSensitiveKey) {
          sanitized[key] = '[REDACTED]';
        } else {
          sanitized[key] = this.sanitize(value);
        }
      }
      
      return sanitized;
    }

    return data;
  }

  /**
   * Sanitize HTTP headers
   */
  sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
    const sanitized: Record<string, string> = {};
    
    for (const [key, value] of Object.entries(headers)) {
      const isSensitive = AUDIT_CONFIG.sensitiveFields.some(field =>
        key.toLowerCase().includes(field.toLowerCase())
      );

      sanitized[key] = isSensitive ? '[REDACTED]' : value;
    }
    
    return sanitized;
  }
}

/**
 * Audit Log Manager
 */
export class AuditLogManager {
  private static instance: AuditLogManager;
  private sanitizer: SecureSanitizer;
  private logs: SecurityAuditLog[] = [];
  private isProduction: boolean;

  private constructor() {
    this.sanitizer = new SecureSanitizer();
    this.isProduction = process.env.ENVIRONMENT === 'production';
  }

  static getInstance(): AuditLogManager {
    if (!AuditLogManager.instance) {
      AuditLogManager.instance = new AuditLogManager();
    }
    return AuditLogManager.instance;
  }

  /**
   * Log a security event
   */
  async logSecurityEvent(
    eventType: SecurityEventType,
    ctx: Context,
    details: Record<string, any> = {},
    result: 'success' | 'failure' | 'blocked' = 'success',
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'
  ): Promise<void> {
    if (!AUDIT_CONFIG.enabled) {
      return;
    }

    // Check if environment should be logged
    const currentEnv = process.env.ENVIRONMENT || 'development';
    if (!AUDIT_CONFIG.environmentWhitelist.includes(currentEnv)) {
      return;
    }

    // Check log level
    const eventLevel = this.getEventLevel(eventType);
    if (eventLevel < LOG_LEVELS[AUDIT_CONFIG.logLevel as keyof typeof LOG_LEVELS]) {
      return;
    }

    // Create audit log entry
    const auditLog: SecurityAuditLog = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      eventType,
      securityLevel: this.getSecurityLevelForEvent(eventType),
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      requestId: ctx.requestId || 'unknown',
      ipAddress: ctx.ipAddress || 'unknown',
      userAgent: ctx.request.headers.get('User-Agent') || 'unknown',
      path: ctx.url.pathname,
      method: ctx.request.method,
      details: this.sanitizer.sanitize(details),
      result,
      severity
    };

    // Add to in-memory logs (for demonstration)
    this.logs.push(auditLog);

    // In production, this would write to secure storage
    await this.persistAuditLog(auditLog);

    // Log critical events immediately
    if (severity === 'critical') {
      console.error('CRITICAL SECURITY EVENT:', auditLog);
    }
  }

  /**
   * Get security events by type and time range
   */
  async getSecurityEvents(
    eventType?: SecurityEventType,
    startTime?: Date,
    endTime?: Date,
    severity?: string
  ): Promise<SecurityAuditLog[]> {
    let filteredLogs = [...this.logs];

    if (eventType) {
      filteredLogs = filteredLogs.filter(log => log.eventType === eventType);
    }

    if (startTime) {
      filteredLogs = filteredLogs.filter(log => 
        new Date(log.timestamp) >= startTime
      );
    }

    if (endTime) {
      filteredLogs = filteredLogs.filter(log => 
        new Date(log.timestamp) <= endTime
      );
    }

    if (severity) {
      filteredLogs = filteredLogs.filter(log => log.severity === severity);
    }

    return filteredLogs.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  /**
   * Generate security report
   */
  async generateSecurityReport(
    startTime: Date,
    endTime: Date
  ): Promise<{
    summary: {
      totalEvents: number;
      criticalEvents: number;
      blockedAttempts: number;
      successEvents: number;
    };
    eventsByType: Record<SecurityEventType, number>;
    eventsBySeverity: Record<string, number>;
    topAttackedPaths: Array<{ path: string; count: number }>;
    topIPs: Array<{ ip: string; count: number; events: SecurityEventType[] }>;
  }> {
    const events = await this.getSecurityEvents(undefined, startTime, endTime);

    const summary = {
      totalEvents: events.length,
      criticalEvents: events.filter(e => e.severity === 'critical').length,
      blockedAttempts: events.filter(e => e.result === 'blocked').length,
      successEvents: events.filter(e => e.result === 'success').length
    };

    const eventsByType: Record<SecurityEventType, number> = {} as any;
    const eventsBySeverity: Record<string, number> = {};
    const pathCounts: Record<string, number> = {};
    const ipCounts: Record<string, { count: number; events: SecurityEventType[] }> = {};

    events.forEach(event => {
      // Count by type
      eventsByType[event.eventType] = (eventsByType[event.eventType] || 0) + 1;

      // Count by severity
      eventsBySeverity[event.severity] = (eventsBySeverity[event.severity] || 0) + 1;

      // Count by path
      pathCounts[event.path] = (pathCounts[event.path] || 0) + 1;

      // Count by IP
      if (!ipCounts[event.ipAddress]) {
        ipCounts[event.ipAddress] = { count: 0, events: [] };
      }
      ipCounts[event.ipAddress].count += 1;
      if (!ipCounts[event.ipAddress].events.includes(event.eventType)) {
        ipCounts[event.ipAddress].events.push(event.eventType);
      }
    });

    return {
      summary,
      eventsByType,
      eventsBySeverity,
      topAttackedPaths: Object.entries(pathCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10)
        .map(([path, count]) => ({ path, count })),
      topIPs: Object.entries(ipCounts)
        .sort(([,a], [,b]) => b.count - a.count)
        .slice(0, 10)
        .map(([ip, data]) => ({ ip, ...data }))
    };
  }

  /**
   * Detect suspicious patterns
   */
  async detectSuspiciousPatterns(): Promise<{
    bruteForceAttempts: Array<{
      ip: string;
      userId?: string;
      attempts: number;
      timeframe: string;
      events: SecurityEventType[];
    }>;
    repeatedFailures: Array<{
      userId: string;
      eventType: SecurityEventType;
      count: number;
      timeframe: string;
    }>;
    suspiciousIPs: Array<{
      ip: string;
      events: SecurityEventType[];
      firstSeen: string;
      lastSeen: string;
      riskScore: number;
    }>;
  }> {
    const recentEvents = await this.getSecurityEvents(
      undefined,
      new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
    );

    // Detect brute force attempts
    const ipAttemptCounts: Record<string, {
      attempts: number;
      events: SecurityEventType[];
      userIds: Set<string>;
      firstAttempt: string;
      lastAttempt: string;
    }> = {};

    recentEvents.forEach(event => {
      if (event.eventType === SecurityEventType.LOGIN_FAILED || 
          event.eventType === SecurityEventType.UNAUTHORIZED_ACCESS) {
        
        if (!ipAttemptCounts[event.ipAddress]) {
          ipAttemptCounts[event.ipAddress] = {
            attempts: 0,
            events: [],
            userIds: new Set(),
            firstAttempt: event.timestamp,
            lastAttempt: event.timestamp
          };
        }

        ipAttemptCounts[event.ipAddress].attempts += 1;
        if (!ipAttemptCounts[event.ipAddress].events.includes(event.eventType)) {
          ipAttemptCounts[event.ipAddress].events.push(event.eventType);
        }
        if (event.userId) {
          ipAttemptCounts[event.ipAddress].userIds.add(event.userId);
        }
        
        const eventTime = new Date(event.timestamp).getTime();
        const firstTime = new Date(ipAttemptCounts[event.ipAddress].firstAttempt).getTime();
        const lastTime = new Date(ipAttemptCounts[event.ipAddress].lastAttempt).getTime();
        
        if (eventTime < firstTime) {
          ipAttemptCounts[event.ipAddress].firstAttempt = event.timestamp;
        }
        if (eventTime > lastTime) {
          ipAttemptCounts[event.ipAddress].lastAttempt = event.timestamp;
        }
      }
    });

    const bruteForceAttempts = Object.entries(ipAttemptCounts)
      .filter(([, data]) => data.attempts >= 5) // 5+ failed attempts
      .map(([ip, data]) => ({
        ip,
        userId: Array.from(data.userIds)[0],
        attempts: data.attempts,
        timeframe: \`\${data.firstAttempt} to \${data.lastAttempt}\`,
        events: data.events
      }));

    // Detect repeated failures by user
    const userFailureCounts: Record<string, {
      eventType: SecurityEventType;
      count: number;
      firstFailure: string;
      lastFailure: string;
    }> = {};

    recentEvents
      .filter(event => event.userId && 
             (event.eventType === SecurityEventType.LOGIN_FAILED ||
              event.eventType === SecurityEventType.UNAUTHORIZED_ACCESS))
      .forEach(event => {
        const key = \`\${event.userId}:\${event.eventType}\`;
        
        if (!userFailureCounts[key]) {
          userFailureCounts[key] = {
            eventType: event.eventType,
            count: 0,
            firstFailure: event.timestamp,
            lastFailure: event.timestamp
          };
        }

        userFailureCounts[key].count += 1;
        
        const eventTime = new Date(event.timestamp).getTime();
        const lastTime = new Date(userFailureCounts[key].lastFailure).getTime();
        if (eventTime > lastTime) {
          userFailureCounts[key].lastFailure = event.timestamp;
        }
      });

    const repeatedFailures = Object.values(userFailureCounts)
      .filter(data => data.count >= 3) // 3+ failures
      .map(data => ({
        userId: data.eventType.toString().split(':')[0],
        eventType: data.eventType,
        count: data.count,
        timeframe: \`\${data.firstFailure} to \${data.lastFailure}\`
      }));

    // Detect suspicious IPs based on various factors
    const suspiciousIPs: Array<{
      ip: string;
      events: SecurityEventType[];
      firstSeen: string;
      lastSeen: string;
      riskScore: number;
    }> = [];

    Object.entries(ipAttemptCounts).forEach(([ip, data]) => {
      let riskScore = 0;

      // Base score for attempts
      riskScore += Math.min(data.attempts * 10, 50);

      // Add score for different types of events
      data.events.forEach(eventType => {
        switch (eventType) {
          case SecurityEventType.CORS_POLICY_VIOLATION:
            riskScore += 20;
            break;
          case SecurityEventType.SQL_INJECTION_DETECTED:
          case SecurityEventType.XSS_DETECTED:
            riskScore += 30;
            break;
          case SecurityEventType.PRIVILEGE_ESCALATION_ATTEMPT:
            riskScore += 40;
            break;
          case SecurityEventType.BRUTE_FORCE_ATTEMPT:
            riskScore += 25;
            break;
          default:
            riskScore += 10;
        }
      });

      // Add score for targeting multiple users
      riskScore += data.userIds.size * 15;

      suspiciousIPs.push({
        ip,
        events: data.events,
        firstSeen: data.firstAttempt,
        lastSeen: data.lastAttempt,
        riskScore
      });
    });

    return {
      bruteForceAttempts,
      repeatedFailures,
      suspiciousIPs: suspiciousIPs.sort((a, b) => b.riskScore - a.riskScore)
    };
  }

  private async persistAuditLog(log: SecurityAuditLog): Promise<void> {
    // In production, this would write to secure storage
    // For now, just log to console for demonstration
    if (this.isProduction) {
      // Would write to secure audit log system
      console.log('AUDIT LOG:', JSON.stringify(log, null, 2));
    }
  }

  private getEventLevel(eventType: SecurityEventType): number {
    const eventToLevel: Record<SecurityEventType, number> = {
      [SecurityEventType.LOGIN_FAILED]: LOG_LEVELS.warn,
      [SecurityEventType.UNAUTHORIZED_ACCESS]: LOG_LEVELS.warn,
      [SecurityEventType.XSS_DETECTED]: LOG_LEVELS.error,
      [SecurityEventType.SQL_INJECTION_DETECTED]: LOG_LEVELS.error,
      [SecurityEventType.CORS_POLICY_VIOLATION]: LOG_LEVELS.info,
      [SecurityEventType.BRUTE_FORCE_ATTEMPT]: LOG_LEVELS.error,
      [SecurityEventType.PRIVILEGE_ESCALATION_ATTEMPT]: LOG_LEVELS.critical,
      [SecurityEventType.CSP_VIOLATION]: LOG_LEVELS.warn,
      [SecurityEventType.VULNERABILITY_DETECTED]: LOG_LEVELS.critical,
      [SecurityEventType.SECURITY_PATCH_APPLIED]: LOG_LEVELS.info,
      [SecurityEventType.LOGIN_SUCCESS]: LOG_LEVELS.debug,
      [SecurityEventType.LOGOUT]: LOG_LEVELS.debug,
      [SecurityEventType.TOKEN_REFRESH]: LOG_LEVELS.debug,
      [SecurityEventType.FORBIDDEN_ACCESS]: LOG_LEVELS.warn,
      [SecurityEventType.SECURITY_SCAN]: LOG_LEVELS.info,
      [SecurityEventType.RATE_LIMIT_EXCEEDED]: LOG_LEVELS.warn
    };

    return eventToLevel[eventType] || LOG_LEVELS.info;
  }

  private getSecurityLevelForEvent(eventType: SecurityEventType): SecurityLevel {
    const eventToLevel: Record<SecurityEventType, SecurityLevel> = {
      [SecurityEventType.LOGIN_SUCCESS]: SecurityLevel.STANDARD,
      [SecurityEventType.LOGOUT]: SecurityLevel.STANDARD,
      [SecurityEventType.TOKEN_REFRESH]: SecurityLevel.STANDARD,
      [SecurityEventType.LOGIN_FAILED]: SecurityLevel.STANDARD,
      [SecurityEventType.UNAUTHORIZED_ACCESS]: SecurityLevel.STANDARD,
      [SecurityEventType.FORBIDDEN_ACCESS]: SecurityLevel.STANDARD,
      [SecurityEventType.RATE_LIMIT_EXCEEDED]: SecurityLevel.STANDARD,
      [SecurityEventType.CORS_POLICY_VIOLATION]: SecurityLevel.STANDARD,
      [SecurityEventType.XSS_DETECTED]: SecurityLevel.HIGH,
      [SecurityEventType.SQL_INJECTION_DETECTED]: SecurityLevel.HIGH,
      [SecurityEventType.MALICIOUS_INPUT_DETECTED]: SecurityLevel.HIGH,
      [SecurityEventType.BRUTE_FORCE_ATTEMPT]: SecurityLevel.HIGH,
      [SecurityEventType.PRIVILEGE_ESCALATION_ATTEMPT]: SecurityLevel.MAXIMUM,
      [SecurityEventType.SECURITY_PATCH_APPLIED]: SecurityLevel.STANDARD,
      [SecurityEventType.SECURITY_SCAN]: SecurityLevel.STANDARD,
      [SecurityEventType.VULNERABILITY_DETECTED]: SecurityLevel.MAXIMUM,
      [SecurityEventType.CSP_VIOLATION]: SecurityLevel.HIGH,
      [SecurityEventType.SECURITY_HEADER_MISSING]: SecurityLevel.STANDARD
    };

    return eventToLevel[eventType] || SecurityLevel.STANDARD;
  }

  private generateId(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(36).padStart(2, '0')).join('');
  }
}

/**
 * Initialize audit log manager
 */
export function createAuditLogManager(): AuditLogManager {
  return AuditLogManager.getInstance();
}

/**
 * Audit logging middleware
 */
export async function auditLoggingMiddleware(
  ctx: Context,
  next: () => Promise<Response>,
  eventType?: SecurityEventType,
  details?: Record<string, any>
): Promise<Response> {
  const auditManager = createAuditLogManager();
  const startTime = Date.now();

  try {
    const response = await next();
    
    // Log successful event
    await auditManager.logSecurityEvent(
      eventType || SecurityEventType.LOGIN_SUCCESS,
      ctx,
      { ...details, responseTime: Date.now() - startTime, responseStatus: response.status },
      'success',
      response.status >= 400 ? 'high' : 'low'
    );

    return response;
  } catch (error) {
    // Log failure event
    await auditManager.logSecurityEvent(
      eventType || SecurityEventType.UNAUTHORIZED_ACCESS,
      ctx,
      { ...details, responseTime: Date.now() - startTime, error: error instanceof Error ? error.message : 'Unknown error' },
      'failure',
      'high'
    );

    throw error;
  }
}
