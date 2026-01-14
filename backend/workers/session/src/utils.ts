/**
 * Utility functions for the Session Worker
 */

import type { SessionMetrics } from '@studylog/session-manager';

/**
 * CORS headers for all responses
 */
export const corsHeaders: HeadersInit = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

/**
 * Standard error response format
 */
export interface ErrorResponse {
  error: string;
  message: string;
  details?: string[];
  timestamp: number;
}

/**
 * Handle errors and return consistent response
 */
export function handleError(error: unknown): Response {
  console.error('Error:', error);

  const errorResponse: ErrorResponse = {
    error: 'Internal Server Error',
    message: error instanceof Error ? error.message : 'An unexpected error occurred',
    timestamp: Date.now(),
  };

  return Response.json(errorResponse, {
    status: 500,
    headers: corsHeaders,
  });
}

/**
 * Validate request body against schema
 */
export function validateRequest(
  body: any,
  schema: Record<string, string>
): { valid: boolean; errors?: string[] } {
  const errors: string[] = [];

  for (const [field, type] of Object.entries(schema)) {
    if (body[field] === undefined || body[field] === null) {
      errors.push(`${field} is required`);
      continue;
    }

    if (typeof body[field] !== type) {
      errors.push(`${field} must be of type ${type}`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true };
}

/**
 * Create a success response
 */
export function successResponse<T>(data: T, status: number = 200): Response {
  return Response.json(data, {
    status,
    headers: corsHeaders,
  });
}

/**
 * Create an error response
 */
export function errorResponse(
  error: string,
  message: string,
  status: number = 400,
  details?: string[]
): Response {
  return Response.json({
    error,
    message,
    details,
    timestamp: Date.now(),
  }, {
    status,
    headers: corsHeaders,
  });
}

/**
 * Extract session ID from URL
 */
export function extractSessionId(url: URL): string | undefined {
  const parts = url.pathname.split('/');
  const sessionIndex = parts.indexOf('session');
  if (sessionIndex !== -1 && parts[sessionIndex + 1]) {
    return parts[sessionIndex + 1];
  }
  return undefined;
}

/**
 * Extract student ID from URL
 */
export function extractStudentId(url: URL): string | undefined {
  const parts = url.pathname.split('/');
  const studentIndex = parts.indexOf('student');
  if (studentIndex !== -1 && parts[studentIndex + 1]) {
    return parts[studentIndex + 1];
  }
  return undefined;
}

/**
 * Sanitize session data for client response
 */
export function sanitizeSession(session: SessionMetrics): Partial<SessionMetrics> {
  // Remove sensitive or internal data if needed
  return {
    sessionId: session.sessionId,
    startTime: session.startTime,
    endTime: session.endTime,
    phase: session.phase,
    studentIds: session.studentIds,
    activeStudents: session.activeStudents,
    totalAttempts: session.totalAttempts,
    totalSuccesses: session.totalSuccesses,
    totalFailures: session.totalFailures,
    totalSessionReward: session.totalSessionReward,
    topic: session.topic,
    difficulty: session.difficulty,
    tags: session.tags,
  };
}

/**
 * Calculate success rate
 */
export function calculateSuccessRate(successes: number, failures: number): number {
  const total = successes + failures;
  if (total === 0) return 0;
  return successes / total;
}

/**
 * Format duration in human-readable format
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m ${Math.round(seconds % 60)}s`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}
