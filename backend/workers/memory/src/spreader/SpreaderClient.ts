/**
 * Spreader-Tool API Client
 *
 * HTTP client for communicating with the spreader-tool API.
 * Provides methods to fetch spread results, configuration, and status.
 *
 * @module spreader/SpreaderClient
 */

import type {
  SpreaderSpreadData,
  SpreaderSpecialistResult,
  KnowledgeSourceType,
  ExtractedKnowledge,
} from './types';

/**
 * Spreader client configuration
 */
export interface SpreaderClientConfig {
  /** API endpoint base URL */
  apiEndpoint: string;

  /** API key for authentication */
  apiKey?: string;

  /** Request timeout in milliseconds */
  timeout?: number;

  /** Maximum retries for failed requests */
  maxRetries?: number;

  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Spreader tool configuration response
 */
interface SpreaderConfigResponse {
  providers: Record<string, unknown>;
  defaults: {
    specialists: string[];
    provider: string;
    outputDirectory: string;
  };
}

/**
 * Spread metadata response
 */
interface SpreadMetadataResponse {
  id: string;
  request: string;
  status: string;
  createdAt: string;
  completedAt?: string;
  specialistCount: number;
  totalTokens: number;
  duration: number;
}

/**
 * Specialist result from API
 */
interface SpecialistResultResponse {
  specialistId: string;
  role: string;
  content: string;
  summary: string;
  tokensUsed: number;
  duration: number;
  status: string;
}

/**
 * Spread detail response
 */
interface SpreadDetailResponse {
  metadata: SpreadMetadataResponse;
  results: SpecialistResultResponse[];
  summary: string;
}

/**
 * API error response
 */
interface ApiErrorResponse {
  error: string;
  message?: string;
  statusCode?: number;
}

/**
 * Spreader Client
 *
 * HTTP client for the spreader-tool API.
 */
export class SpreaderClient {
  private config: Required<Omit<SpreaderClientConfig, 'apiKey' | 'debug'>> & {
    apiKey?: string;
    debug: boolean;
  };

  constructor(config: SpreaderClientConfig) {
    this.config = {
      apiEndpoint: config.apiEndpoint.replace(/\/$/, ''), // Remove trailing slash
      timeout: config.timeout || 30000,
      maxRetries: config.maxRetries || 3,
      apiKey: config.apiKey,
      debug: config.debug || false,
    };
  }

  // ========================================================================
  // Spread Operations
  // ========================================================================

  /**
   * Fetch recent spread results
   *
   * @param limit - Maximum number of spreads to fetch
   * @param status - Filter by status (optional)
   * @returns Array of spread data
   */
  async fetchRecentSpreads(
    limit = 10,
    status?: string
  ): Promise<SpreaderSpreadData[]> {
    const params = new URLSearchParams({
      limit: limit.toString(),
    });

    if (status) {
      params.set('status', status);
    }

    const response = await this.request<SpreadMetadataResponse[]>(
      `/api/spreads?${params.toString()}`
    );

    // Fetch full details for each spread
    const spreads = await Promise.all(
      response.map((meta) => this.fetchSpreadDetail(meta.id))
    );

    return spreads;
  }

  /**
   * Fetch a specific spread by ID
   *
   * @param spreadId - Spread ID
   * @returns Complete spread data
   */
  async fetchSpreadDetail(spreadId: string): Promise<SpreaderSpreadData> {
    const response = await this.request<SpreadDetailResponse>(
      `/api/spreads/${spreadId}`
    );

    return this.convertSpreadDetail(response);
  }

  /**
   * Fetch spreads by request topic
   *
   * @param topic - Topic or keyword
   * @param limit - Maximum results
   * @returns Array of matching spreads
   */
  async fetchSpreadsByTopic(
    topic: string,
    limit = 10
  ): Promise<SpreaderSpreadData[]> {
    const response = await this.request<SpreadMetadataResponse[]>(
      `/api/spreads/search?q=${encodeURIComponent(topic)}&limit=${limit}`
    );

    const spreads = await Promise.all(
      response.slice(0, limit).map((meta) => this.fetchSpreadDetail(meta.id))
    );

    return spreads;
  }

  /**
   * Fetch spreads within a date range
   *
   * @param startDate - Start date (ISO string or timestamp)
   * @param endDate - End date (ISO string or timestamp)
   * @param limit - Maximum results
   * @returns Array of spreads in range
   */
  async fetchSpreadsByDateRange(
    startDate: string | number,
    endDate: string | number,
    limit = 50
  ): Promise<SpreaderSpreadData[]> {
    const start = typeof startDate === 'number' ? new Date(startDate).toISOString() : startDate;
    const end = typeof endDate === 'number' ? new Date(endDate).toISOString() : endDate;

    const response = await this.request<SpreadMetadataResponse[]>(
      `/api/spreads?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&limit=${limit}`
    );

    const spreads = await Promise.all(
      response.slice(0, limit).map((meta) => this.fetchSpreadDetail(meta.id))
    );

    return spreads;
  }

  // ========================================================================
  // Configuration
  // ========================================================================

  /**
   * Fetch spreader tool configuration
   *
   * @returns Spreader configuration
   */
  async fetchConfig(): Promise<SpreaderConfigResponse> {
    return this.request<SpreaderConfigResponse>('/api/config');
  }

  /**
   * Fetch available specialist roles
   *
   * @returns Array of specialist role names
   */
  async fetchAvailableSpecialists(): Promise<string[]> {
    const config = await this.fetchConfig();
    return config.defaults.specialists;
  }

  // ========================================================================
  // Health & Status
  // ========================================================================

  /**
   * Check API health
   *
   * @returns Health status
   */
  async healthCheck(): Promise<{ healthy: boolean; version?: string; error?: string }> {
    try {
      const response = await this.request<{ status: string; version: string }>('/health');
      return {
        healthy: response.status === 'ok',
        version: response.version,
      };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get API status information
   *
   * @returns Status information
   */
  async getStatus(): Promise<{
    status: string;
    uptime: number;
    activeSpreads?: number;
    completedSpreads?: number;
  }> {
    return this.request<{
      status: string;
      uptime: number;
      activeSpreads: number;
      completedSpreads: number;
    }>('/api/status');
  }

  // ========================================================================
  // HTTP Request Handling
  // ========================================================================

  /**
   * Make an authenticated API request
   */
  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.config.apiEndpoint}${path}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    let lastError: Error | null = null;
    let attempt = 0;

    while (attempt <= this.config.maxRetries) {
      try {
        if (this.config.debug) {
          console.log(`[SpreaderClient] ${options.method || 'GET'} ${url}`);
        }

        const response = await fetch(url, {
          ...options,
          headers,
          signal: AbortSignal.timeout(this.config.timeout),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({})) as ApiErrorResponse;
          throw new SpreaderApiError(
            errorData.error || errorData.message || `HTTP ${response.status}`,
            response.status,
            errorData
          );
        }

        return await response.json();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry on authentication errors or 4xx (except 429)
        if (error instanceof SpreaderApiError) {
          if (error.statusCode === 401 || error.statusCode === 403) {
            throw error;
          }
          if (error.statusCode !== 429 && error.statusCode < 500) {
            throw error;
          }
        }

        attempt++;

        // Wait before retry with exponential backoff
        if (attempt <= this.config.maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
          await this.sleep(delay);
        }
      }
    }

    throw lastError || new Error('Request failed after retries');
  }

  /**
   * Make a POST request
   */
  protected async post<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Make a PUT request
   */
  protected async put<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  /**
   * Make a DELETE request
   */
  protected async del<T>(path: string): Promise<T> {
    return this.request<T>(path, {
      method: 'DELETE',
    });
  }

  /**
   * Sleep for a specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ========================================================================
  // Conversion Helpers
  // ========================================================================

  /**
   * Convert API response to SpreaderSpreadData
   */
  private convertSpreadDetail(response: SpreadDetailResponse): SpreaderSpreadData {
    return {
      spreadId: response.metadata.id,
      request: response.metadata.request,
      results: response.results.map((r) => this.convertSpecialistResult(r)),
      summary: response.summary,
      timestamp: new Date(response.metadata.createdAt).getTime(),
      metadata: {
        specialistCount: response.metadata.specialistCount,
        totalTokens: response.metadata.totalTokens,
        duration: response.metadata.duration,
        status: response.metadata.status,
      },
    };
  }

  /**
   * Convert specialist result API response
   */
  private convertSpecialistResult(
    response: SpecialistResultResponse
  ): SpreaderSpecialistResult {
    return {
      specialistId: response.specialistId,
      role: response.role,
      content: response.content,
      summary: response.summary,
      tokensUsed: response.tokensUsed,
      duration: response.duration,
    };
  }

  /**
   * Convert spread data to extracted knowledge format
   *
   * This allows spread results to be indexed alongside code knowledge
   */
  spreadToKnowledge(spread: SpreaderSpreadData): ExtractedKnowledge[] {
    const knowledge: ExtractedKnowledge[] = [];

    // Main summary as a knowledge chunk
    knowledge.push({
      id: `spread-${spread.spreadId}-summary`,
      sourcePath: `spreader://${spread.spreadId}/summary.md`,
      sourceType: 'markdown',
      language: 'markdown',
      content: spread.summary,
      summary: spread.request,
      tags: ['spreader', 'summary', 'synthesis'],
      confidence: 0.9,
      extractedAt: spread.timestamp,
      sourceHash: this.hashSpread(spread),
    });

    // Each specialist result as a knowledge chunk
    for (const result of spread.results) {
      knowledge.push({
        id: `spread-${spread.spreadId}-${result.specialistId}`,
        sourcePath: `spreader://${spread.spreadId}/${result.specialistId}.md`,
        sourceType: 'markdown',
        language: 'markdown',
        content: result.content,
        summary: result.summary,
        tags: ['spreader', 'specialist', result.role.toLowerCase()],
        dependencies: this.extractReferences(result.content),
        confidence: 0.85,
        extractedAt: spread.timestamp,
        sourceHash: this.hashSpread(spread) + result.specialistId,
      });
    }

    return knowledge;
  }

  /**
   * Extract file/code references from specialist content
   */
  private extractReferences(content: string): string[] {
    const references: string[] = [];

    // Match file paths like src/file.ts, "path/to/file", etc.
    const filePathPattern = /(?:["'`]?)([\w\-./]+\.(?:ts|tsx|js|jsx|gd|tscn|md|json))\1?/g;
    let match;

    while ((match = filePathPattern.exec(content)) !== null) {
      const path = match[1];
      if (!references.includes(path)) {
        references.push(path);
      }
    }

    return references;
  }

  /**
   * Generate a simple hash for spread data
   */
  private hashSpread(spread: SpreaderSpreadData): string {
    const data = `${spread.spreadId}-${spread.request}-${spread.timestamp}`;
    let hash = 0;

    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(36);
  }
}

/**
 * Spreader API Error
 */
export class SpreaderApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public responseData?: ApiErrorResponse
  ) {
    super(message);
    this.name = 'SpreaderApiError';
  }
}
