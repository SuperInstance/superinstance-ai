export interface JWTPayload {
  userId: string;
  sessionId: string;
  roles: string[];
  permissions: string[];
  iat?: number;
  exp?: number;
  iss?: string;
}

export class JWTUtils {
  static generateToken(payload: any): string;
  static verifyToken(token: string): JWTPayload | null;
  static authErrorResponse(message?: string): Response;
  static authzErrorResponse(message?: string): Response;
}

export function withAuth(requiredPermissions?: string[]): any;
