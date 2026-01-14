import { SecurityUtils } from '@superinstance/security';

/**
 * SuperInstance.AI - Murmur Integration Entry Point
 *
 * Main integration module for Murmur traceability system.
 * Provides API routes for export, import, query, and sync operations.
 *
 * API Routes:
 * - POST /api/murmur/export - Export traces to Murmur format
 * - GET /api/murmur/import - Import traces from Murmur
 * - GET /api/murmur/query - Query Murmur database
 * - POST /api/murmur/sync - Sync with Murmur
 */

import { D1Storage } from '../storage/D1Storage';
import { TraceExporter, type ExporterConfig } from './TraceExporter';
import { TraceImporter, type ImporterConfig } from './TraceImporter';
import { MurmurClient, WorkerMurmurClient } from './MurmurClient';
import type {
  MurmurExportRequest,
  MurmurImportRequest,
  MurmurQueryRequest,
  MurmurSyncRequest,
  MurmurExportResponse,
  MurmurImportResponse,
  MurmurQueryResponse,
  MurmurSyncResponse,
} from './types';
import { MurmurError } from './types';
import type { Trace, TraceSession } from '../types';
import type { Env } from '../types';

// ============================================================================
// Murmur Integration Class
// ============================================================================

export class MurmurIntegration {
  private storage: D1Storage;
  private exporter: TraceExporter;
  private importer: TraceImporter;
  private client: MurmurClient;

  constructor(
    private env: Env,
    config?: {
      exporter?: ExporterConfig;
      importer?: ImporterConfig;
    }
  ) {
    this.storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    // Create Murmur client
    this.client = new WorkerMurmurClient(env);

    // Create exporter
    this.exporter = new TraceExporter(config?.exporter);
    this.exporter.setClient(this.client);

    // Create importer
    this.importer = new TraceImporter(config?.importer);
    this.importer.setClient(this.client);
    this.importer.setStorage(this.storage);
  }

  // ========================================================================
  // Export Operations
  // ========================================================================

  /**
   * Export traces to Murmur format
   */
  async exportTraces(request: MurmurExportRequest): Promise<MurmurExportResponse> {
    try {
      // Get traces based on filters
      const searchResult = await this.storage.searchTraces({
        session_id: request.session_id,
        project_id: request.project_id,
        start_time: request.start_time,
        end_time: request.end_time,
        limit: request.limit || 10000,
      });

      if (!searchResult.success || !searchResult.data) {
        throw new MurmurError('MURMUR_EXPORT_FAILED', 'Failed to fetch traces for export');
      }

      const traces = searchResult.data.traces;

      // Get sessions if exporting by session
      let sessions: TraceSession[] | undefined;
      if (request.session_id) {
        const sessionResult = await this.storage.getSessionById(request.session_id);
        if (sessionResult.success && sessionResult.data) {
          sessions = [sessionResult.data];
        }
      }

      // Export to Murmur
      return await this.exporter.exportToMurmur(request, traces, sessions);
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
   * Get export as JSON string
   */
  async exportAsJson(request: MurmurExportRequest): Promise<string> {
    const searchResult = await this.storage.searchTraces({
      session_id: request.session_id,
      project_id: request.project_id,
      start_time: request.start_time,
      end_time: request.end_time,
      limit: request.limit || 10000,
    });

    if (!searchResult.success || !searchResult.data) {
      throw new MurmurError('MURMUR_EXPORT_FAILED', 'Failed to fetch traces for export');
    }

    return this.exporter.exportToJson(
      searchResult.data.traces,
      [],
      {
        includeState: request.include_state,
        includeMetadata: request.include_metadata,
      }
    );
  }

  // ========================================================================
  // Import Operations
  // ========================================================================

  /**
   * Import traces from Murmur
   */
  async importTraces(request: MurmurImportRequest): Promise<MurmurImportResponse> {
    try {
      return await this.importer.importFromMurmur(request);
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
   * Query Murmur database
   */
  async queryMurmur(request: MurmurQueryRequest): Promise<MurmurQueryResponse> {
    try {
      return await this.client.query(request);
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
   * Search for past actions in Murmur
   */
  async searchPastActions(query: string, options?: Partial<MurmurQueryRequest>): Promise<MurmurQueryResponse> {
    return this.client.searchPastActions(query, options);
  }

  /**
   * Get file history from Murmur
   */
  async getFileHistory(filePath: string, limit = 50): Promise<MurmurQueryResponse> {
    return this.client.getFileHistory(filePath, limit);
  }

  // ========================================================================
  // Sync Operations
  // ========================================================================

  /**
   * Synchronize with Murmur
   */
  async syncWithMurmur(request: MurmurSyncRequest): Promise<MurmurSyncResponse> {
    try {
      return await this.client.sync(request);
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
  // Health Check
  // ========================================================================

  /**
   * Check Murmur connection status
   */
  async healthCheck(): Promise<{ healthy: boolean; version?: string; error?: string }> {
    return this.client.healthCheck();
  }
}

// ============================================================================
// API Route Handlers
// ============================================================================

const CORS_HEADERS: HeadersInit = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

/**
 * POST /api/murmur/export
 * Export traces to Murmur format
 */
export async function handleExport(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json() as MurmurExportRequest;

    const integration = new MurmurIntegration(env);
    const result = await integration.exportTraces(body);

    return Response.json(
      {
        success: true,
        data: result,
        timestamp: Date.now(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}

/**
 * GET /api/murmur/import
 * Import traces from Murmur
 */
export async function handleImport(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);

    const importRequest: MurmurImportRequest = {
      source: url.searchParams.get('source') || '',
      api_key: url.searchParams.get('api_key') || undefined,
      target_session_id: url.searchParams.get('target_session_id') || undefined,
      options: {
        action_types: url.searchParams.get('action_types')?.split(','),
        file_patterns: url.searchParams.get('file_patterns')?.split(','),
        include_state: url.searchParams.get('include_state') !== 'false',
      },
    };

    if (!importRequest.source) {
      return Response.json(
        {
          success: false,
          error: 'Missing source parameter',
          timestamp: Date.now(),
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const integration = new MurmurIntegration(env);
    const result = await integration.importTraces(importRequest);

    return Response.json(
      {
        success: true,
        data: result,
        timestamp: Date.now(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}

/**
 * GET /api/murmur/query
 * Query Murmur database
 */
export async function handleQuery(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);

    const queryRequest: MurmurQueryRequest = {
      query: url.searchParams.get('query') || undefined,
      action_type: url.searchParams.get('action_type')?.split(','),
      agent_type: url.searchParams.get('agent_type')?.split(','),
      file_path: url.searchParams.get('file_path') || undefined,
      session_id: url.searchParams.get('session_id') || undefined,
      project_id: url.searchParams.get('project_id') || undefined,
      start_time: url.searchParams.get('start_time')
        ? parseInt(url.searchParams.get('start_time')!)
        : undefined,
      end_time: url.searchParams.get('end_time')
        ? parseInt(url.searchParams.get('end_time')!)
        : undefined,
      limit: parseInt(url.searchParams.get('limit') || '50'),
      offset: parseInt(url.searchParams.get('offset') || '0'),
      sort: (url.searchParams.get('sort') || 'time_desc') as any,
      semantic: url.searchParams.get('semantic') === 'true',
      threshold: url.searchParams.get('threshold')
        ? parseFloat(url.searchParams.get('threshold')!)
        : undefined,
    };

    const integration = new MurmurIntegration(env);
    const result = await integration.queryMurmur(queryRequest);

    return Response.json(
      {
        success: true,
        data: result,
        timestamp: Date.now(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}

/**
 * POST /api/murmur/sync
 * Sync with Murmur
 */
export async function handleSync(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json() as MurmurSyncRequest;

    const integration = new MurmurIntegration(env);
    const result = await integration.syncWithMurmur(body);

    return Response.json(
      {
        success: true,
        data: result,
        timestamp: Date.now(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}

/**
 * GET /api/murmur/health
 * Health check for Murmur connection
 */
export async function handleHealth(request: Request, env: Env): Promise<Response> {
  const integration = new MurmurIntegration(env);
  const health = await integration.healthCheck();

  return Response.json(health, { headers: CORS_HEADERS });
}

/**
 * OPTIONS /api/murmur/*
 * CORS preflight
 */
export function handleOptions(): Response {
  return new Response(null, { headers: CORS_HEADERS });
}

// ============================================================================
// Export All
// ============================================================================

export {
  // Types
  type MurmurTrace,
  type MurmurExport,
  type MurmurSessionInfo,
  type MurmurExportRequest,
  type MurmurExportResponse,
  type MurmurImportRequest,
  type MurmurImportResponse,
  type MurmurQueryRequest,
  type MurmurQueryResponse,
  type MurmurSyncRequest,
  type MurmurSyncResponse,
  type MurmurClientConfig,
  type MurmurConversionOptions,
  type ExporterConfig,
  type ImporterConfig,
  // Classes
  MurmurClient,
  WorkerMurmurClient,
  TraceExporter,
  TraceImporter,
  MurmurIntegration,
  // Errors
  MurmurError,
  type MurmurErrorCode,
} from './types';

export { MurmurClient } from './MurmurClient';
export { TraceExporter } from './TraceExporter';
export { TraceImporter } from './TraceImporter';

// Re-export types for convenience
export type {
  MurmurTrace,
  MurmurExport,
  MurmurSessionInfo,
  MurmurExportRequest,
  MurmurExportResponse,
  MurmurImportRequest,
  MurmurImportResponse,
  MurmurQueryRequest,
  MurmurQueryResponse,
  MurmurSyncRequest,
  MurmurSyncResponse,
  MurmurClientConfig,
  MurmurEndpoints,
  MurmurConversionOptions,
  MurmurConversionResult,
  MurmurErrorCode,
} from './types';
