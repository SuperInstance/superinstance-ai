/**
 * SuperInstance.AI - Murmur Client
 *
 * HTTP client for interacting with Murmur API/database.
 * Handles authentication, retries, and error handling.
 */

import type {
  MurmurClientConfig,
  MurmurEndpoints,
  MurmurExport,
  MurmurQueryRequest,
  MurmurQueryResponse,
  MurmurSyncRequest,
  MurmurSyncResponse,
} from './types';
import { MurmurError, MurmurErrorCode } from './types';

// ============================================================================
// Murmur Client Class
// ============================================================================

export class MurmurClient {
  private config: Required<MurmurClientConfig>;
  private endpoints: MurmurEndpoints;

  constructor(config: MurmurClientConfig) {
    this.config = {
      baseUrl: config.baseUrl,
      apiKey: config.apiKey || '',
      timeout: config.timeout || 30000,
      maxRetries: config.maxRetries || 3,
      retryDelay: config.retryDelay || 1000,
      debug: config.debug || false,
    };

    this.endpoints = {
      baseUrl: this.config.baseUrl,
      export: `${this.config.baseUrl}/api/murmur/export`,
      import: `${this.config.baseUrl}/api/murmur/import`,
      query: `${this.config.baseUrl}/api/murmur/query`,
      sync: `${this.config.baseUrl}/api/murmur/sync`,
      health: `${this.config.baseUrl}/api/murmur/health`,
    };
  }

  // ========================================================================
  // Health Check
  // ========================================================================

  /**
   * Check if Murmur API is accessible
   */
  async healthCheck(): Promise<{ healthy: boolean; version?: string; error?: string }> {
    try {
      const response = await this.fetchWithTimeout(this.endpoints.health, {
        method: 'GET',
      });

      if (!response.ok) {
        return { healthy: false, error: `HTTP ${response.status}` };
      }

      const data = await response.json();
      return {
        healthy: data.status === 'healthy' || data.healthy === true,
        version: data.version,
      };
    } catch (error) {
      this.debugLog('Health check failed:', error);
      return {
        healthy: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Export Operations
  // ========================================================================

  /**
   * Export traces to Murmur
   */
  async exportToMurmur(data: MurmurExport): Promise<{ job_id?: string; success: boolean }> {
    try {
      this.debugLog('Exporting traces to Murmur:', { traceCount: data.traces.length });

      const response = await this.fetchWithRetry(this.endpoints.export, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await this.parseError(response);
        throw new MurmurError(
          'MURMUR_EXPORT_FAILED',
          `Export failed: ${response.statusText}`,
          { status: response.status, ...errorData }
        );
      }

      const result = await response.json();
      return {
        job_id: result.job_id,
        success: result.success || true,
      };
    } catch (error) {
      if (error instanceof MurmurError) {
        throw error;
      }
      throw new MurmurError(
        'MURMUR_EXPORT_FAILED',
        error instanceof Error ? error.message : 'Unknown export error'
      );
    }
  }

  /**
   * Get export status
   */
  async getExportStatus(jobId: string): Promise<{
    status: 'pending' | 'processing' | 'completed' | 'failed';
    result?: any;
  }> {
    try {
      const response = await this.fetchWithTimeout(
        `${this.endpoints.export}/status/${jobId}`,
        { method: 'GET' }
      );

      if (!response.ok) {
        throw new Error(`Failed to get export status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      this.debugLog('Failed to get export status:', error);
      return { status: 'failed' };
    }
  }

  // ========================================================================
  // Import Operations
  // ========================================================================

  /**
   * Import traces from Murmur
   */
  async importFromMurmur(source: string): Promise<MurmurExport> {
    try {
      this.debugLog('Importing traces from Murmur:', { source });

      // If source is a URL, fetch from it
      if (source.startsWith('http://') || source.startsWith('https://')) {
        const response = await this.fetchWithTimeout(source, {
          method: 'GET',
          headers: this.getHeaders(),
        });

        if (!response.ok) {
          throw new MurmurError(
            'MURMUR_IMPORT_FAILED',
            `Failed to fetch from URL: ${response.statusText}`
          );
        }

        return await response.json();
      }

      // Otherwise, fetch via Murmur API
      const response = await this.fetchWithRetry(
        `${this.endpoints.import}/${encodeURIComponent(source)}`,
        {
          method: 'GET',
          headers: this.getHeaders(),
        }
      );

      if (!response.ok) {
        const errorData = await this.parseError(response);
        throw new MurmurError(
          'MURMUR_IMPORT_FAILED',
          `Import failed: ${response.statusText}`,
          { status: response.status, ...errorData }
        );
      }

      return await response.json();
    } catch (error) {
      if (error instanceof MurmurError) {
        throw error;
      }
      throw new MurmurError(
        'MURMUR_IMPORT_FAILED',
        error instanceof Error ? error.message : 'Unknown import error'
      );
    }
  }

  // ========================================================================
  // Query Operations
  // ========================================================================

  /**
   * Query Murmur database for traces
   */
  async query(request: MurmurQueryRequest): Promise<MurmurQueryResponse> {
    try {
      this.debugLog('Querying Murmur:', request);

      // Build query parameters
      const params = new URLSearchParams();
      if (request.query) params.set('query', request.query);
      if (request.action_type) {
        params.set('action_type', Array.isArray(request.action_type) ? request.action_type.join(',') : request.action_type);
      }
      if (request.agent_type) {
        params.set('agent_type', Array.isArray(request.agent_type) ? request.agent_type.join(',') : request.agent_type);
      }
      if (request.file_path) params.set('file_path', request.file_path);
      if (request.session_id) params.set('session_id', request.session_id);
      if (request.project_id) params.set('project_id', request.project_id);
      if (request.start_time) params.set('start_time', request.start_time.toString());
      if (request.end_time) params.set('end_time', request.end_time.toString());
      if (request.limit) params.set('limit', request.limit.toString());
      if (request.offset) params.set('offset', request.offset.toString());
      if (request.sort) params.set('sort', request.sort);
      if (request.semantic !== undefined) params.set('semantic', request.semantic.toString());
      if (request.threshold !== undefined) params.set('threshold', request.threshold.toString());

      const queryString = params.toString();
      const url = `${this.endpoints.query}${queryString ? `?${queryString}` : ''}`;

      const response = await this.fetchWithRetry(url, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        const errorData = await this.parseError(response);
        throw new MurmurError(
          'MURMUR_QUERY_FAILED',
          `Query failed: ${response.statusText}`,
          { status: response.status, ...errorData }
        );
      }

      return await response.json();
    } catch (error) {
      if (error instanceof MurmurError) {
        throw error;
      }
      throw new MurmurError(
        'MURMUR_QUERY_FAILED',
        error instanceof Error ? error.message : 'Unknown query error'
      );
    }
  }

  /**
   * Search for past actions by natural language query
   */
  async searchPastActions(
    query: string,
    options?: Partial<MurmurQueryRequest>
  ): Promise<MurmurQueryResponse> {
    return this.query({
      query,
      semantic: true,
      limit: 10,
      ...options,
    });
  }

  /**
   * Get traces for a specific file
   */
  async getFileHistory(filePath: string, limit = 50): Promise<MurmurQueryResponse> {
    return this.query({
      file_path: filePath,
      limit,
      sort: 'time_desc',
    });
  }

  /**
   * Get traces for a specific session
   */
  async getSessionTraces(sessionId: string, limit = 100): Promise<MurmurQueryResponse> {
    return this.query({
      session_id: sessionId,
      limit,
      sort: 'time_asc',
    });
  }

  // ========================================================================
  // Sync Operations
  // ========================================================================

  /**
   * Synchronize traces with Murmur
   */
  async sync(request: MurmurSyncRequest): Promise<MurmurSyncResponse> {
    try {
      this.debugLog('Syncing with Murmur:', { direction: request.direction });

      const response = await this.fetchWithRetry(this.endpoints.sync, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const errorData = await this.parseError(response);
        throw new MurmurError(
          'MURMUR_SYNC_FAILED',
          `Sync failed: ${response.statusText}`,
          { status: response.status, ...errorData }
        );
      }

      return await response.json();
    } catch (error) {
      if (error instanceof MurmurError) {
        throw error;
      }
      throw new MurmurError(
        'MURMUR_SYNC_FAILED',
        error instanceof Error ? error.message : 'Unknown sync error'
      );
    }
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Get standard headers for requests
   */
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'User-Agent': 'SuperInstance-Tracing/1.0',
    };

    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    return headers;
  }

  /**
   * Fetch with timeout
   */
  private async fetchWithTimeout(
    url: string,
    options: RequestInit
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new MurmurError('MURMUR_CONNECTION_FAILED', 'Request timeout');
      }
      throw error;
    }
  }

  /**
   * Fetch with retry logic
   */
  private async fetchWithRetry(
    url: string,
    options: RequestInit,
    attempt = 1
  ): Promise<Response> {
    try {
      return await this.fetchWithTimeout(url, options);
    } catch (error) {
      if (attempt < this.config.maxRetries) {
        this.debugLog(`Retry ${attempt}/${this.config.maxRetries} for ${url}`);
        await this.delay(this.config.retryDelay * attempt);
        return this.fetchWithRetry(url, options, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Parse error response
   */
  private async parseError(response: Response): Promise<Record<string, unknown>> {
    try {
      const data = await response.json();
      return data;
    } catch {
      return {};
    }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Debug logging
   */
  private debugLog(...args: unknown[]): void {
    if (this.config.debug) {
      console.log('[MurmurClient]', ...args);
    }
  }

  // ========================================================================
  // Static Factory Methods
  // ========================================================================

  /**
   * Create client from environment variables
   */
  static fromEnv(env: {
    MURMUR_API_URL?: string;
    MURMUR_API_KEY?: string;
    MURMUR_TIMEOUT?: string;
    MURMUR_DEBUG?: string;
  }): MurmurClient {
    return new MurmurClient({
      baseUrl: env.MURMUR_API_URL || 'https://api.murmur.example.com',
      apiKey: env.MURMUR_API_KEY,
      timeout: env.MURMUR_TIMEOUT ? parseInt(env.MURMUR_TIMEOUT) : undefined,
      debug: env.MURMUR_DEBUG === 'true',
    });
  }

  /**
   * Create client for local Murmur instance
   */
  static local(port = 3000): MurmurClient {
    return new MurmurClient({
      baseUrl: `http://localhost:${port}`,
      debug: true,
    });
  }
}

// ============================================================================
// Cloudflare Worker Integration
// ============================================================================

/**
 * Murmur client configured for Cloudflare Workers
 */
export class WorkerMurmurClient extends MurmurClient {
  constructor(
    private env: {
      MURMUR_API_URL?: string;
      MURMUR_API_KEY?: string;
      MURMUR_TIMEOUT?: string;
    }
  ) {
    super({
      baseUrl: env.MURMUR_API_URL || 'https://api.murmur.example.com',
      apiKey: env.MURMUR_API_KEY,
      timeout: env.MURMUR_TIMEOUT ? parseInt(env.MURMUR_TIMEOUT) : undefined,
      debug: false, // Disable debug in workers
    });
  }
}
