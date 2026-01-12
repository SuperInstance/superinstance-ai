/**
 * SuperInstance.AI - Murmur Trace Exporter
 *
 * Converts SuperInstance traces to Murmur format and exports them.
 * Supports batch export, filtering, and compression.
 */

import type { Trace, TraceSession } from '../types';
import type {
  MurmurTrace,
  MurmurExport,
  MurmurSessionInfo,
  MurmurExportRequest,
  MurmurExportResponse,
  MurmurConversionOptions,
  MurmurConversionResult,
} from './types';
import { ACTION_TYPE_MAPPING, AGENT_TYPE_MAPPING, MurmurError } from './types';
import { MurmurClient } from './MurmurClient';
import type { StorageResult } from '../storage/D1Storage';

// ============================================================================
// Exporter Configuration
// ============================================================================

export interface ExporterConfig {
  /** Chunk size for batch exports */
  chunkSize?: number;
  /** Compress output */
  compress?: boolean;
  /** Include state data by default */
  includeState?: boolean;
  /** Include metadata by default */
  includeMetadata?: boolean;
  /** Custom field mappings */
  fieldMappings?: Record<string, string>;
}

// ============================================================================
// Trace Exporter Class
// ============================================================================

export class TraceExporter {
  private config: Required<ExporterConfig>;
  private client?: MurmurClient;

  constructor(config: ExporterConfig = {}) {
    this.config = {
      chunkSize: config.chunkSize || 1000,
      compress: config.compress || false,
      includeState: config.includeState ?? true,
      includeMetadata: config.includeMetadata ?? true,
      fieldMappings: config.fieldMappings || {},
    };
  }

  /**
   * Set the Murmur client for direct export
   */
  setClient(client: MurmurClient): void {
    this.client = client;
  }

  // ========================================================================
  // Conversion Methods
  // ========================================================================

  /**
   * Convert a single trace to Murmur format
   */
  traceToMurmur(trace: Trace, options: MurmurConversionOptions = {}): MurmurTrace {
    const includeState = options.includeState ?? this.config.includeState;
    const includeMetadata = options.includeMetadata ?? this.config.includeMetadata;

    const murmurTrace: MurmurTrace = {
      id: options.preserveIds ? trace.id : this.murmurId(trace.id),
      timestamp: new Date(trace.started_at).toISOString(),
      action: this.mapActionType(trace.action_type),
      agent: this.mapAgentType(trace.agent_type),
      description: trace.description,
      session_id: trace.session_id,
      project_id: trace.project_id,
      duration_ms: trace.duration_ms,
      can_rollback: trace.can_rollback,
    };

    // Add file path if present
    if (trace.file_path) {
      murmurTrace.file = trace.file_path;
    }

    // Add command if present
    if (trace.command) {
      murmurTrace.command = trace.command;
    }

    // Add parent ID if present
    if (trace.parent_trace_id) {
      murmurTrace.parent_id = options.preserveIds
        ? trace.parent_trace_id
        : this.murmurId(trace.parent_trace_id);
    }

    // Add tags if present
    if (trace.tags && trace.tags.length > 0) {
      murmurTrace.tags = trace.tags;
    }

    // Add state data if requested
    if (includeState) {
      if (trace.before_state) {
        murmurTrace.before = trace.before_state;
      }
      if (trace.after_state) {
        murmurTrace.after = trace.after_state;
      }
      if (trace.diff) {
        murmurTrace.diff = trace.diff;
      }
    }

    // Add metadata if requested
    if (includeMetadata && trace.metadata) {
      murmurTrace.metadata = this.processMetadata(trace.metadata);
    }

    // Apply custom field mappings
    if (options.fieldMappings) {
      this.applyFieldMappings(murmurTrace, trace, options.fieldMappings);
    }

    return murmurTrace;
  }

  /**
   * Convert multiple traces to Murmur format
   */
  tracesToMurmur(
    traces: Trace[],
    sessions?: TraceSession[],
    options: MurmurConversionOptions = {}
  ): MurmurConversionResult {
    const result: MurmurConversionResult = {
      traces: [],
      sessions: [],
      errors: [],
      stats: {
        total: traces.length,
        converted: 0,
        skipped: 0,
        failed: 0,
      },
    };

    // Convert traces
    for (const trace of traces) {
      try {
        // Apply filter if provided
        if (options.filter && !options.filter(trace)) {
          result.stats.skipped++;
          continue;
        }

        const murmurTrace = this.traceToMurmur(trace, options);
        result.traces.push(murmurTrace);
        result.stats.converted++;
      } catch (error) {
        result.errors.push({
          trace_id: trace.id,
          error: error instanceof Error ? error.message : String(error),
        });
        result.stats.failed++;
      }
    }

    // Convert sessions if provided
    if (sessions) {
      for (const session of sessions) {
        result.sessions.push(this.sessionToMurmur(session));
      }
    }

    return result;
  }

  /**
   * Convert a session to Murmur format
   */
  sessionToMurmur(session: TraceSession): MurmurSessionInfo {
    return {
      id: session.id,
      name: session.name,
      started_at: new Date(session.started_at).toISOString(),
      ended_at: session.ended_at ? new Date(session.ended_at).toISOString() : undefined,
      trace_count: session.total_traces,
      working_directory: session.working_directory,
      git_branch: session.git_branch,
    };
  }

  // ========================================================================
  // Export Methods
  // ========================================================================

  /**
   * Create a Murmur export object
   */
  createExport(
    traces: Trace[],
    sessions?: TraceSession[],
    options: MurmurConversionOptions = {}
  ): MurmurExport {
    const conversion = this.tracesToMurmur(traces, sessions, options);

    // Calculate time range
    const timestamps = traces
      .map(t => t.started_at)
      .filter((t): t is number => t != null)
      .sort((a, b) => a - b);

    const timeRange =
      timestamps.length > 0
        ? {
            start: new Date(timestamps[0]!).toISOString(),
            end: new Date(timestamps[timestamps.length - 1]!).toISOString(),
          }
        : undefined;

    // Get unique projects
    const projects = [...new Set(traces.map(t => t.project_id).filter((p): p is string => p != null))];

    return {
      version: '1.0',
      export_id: this.generateExportId(),
      exported_at: new Date().toISOString(),
      source: 'superinstance',
      traces: conversion.traces,
      sessions: conversion.sessions.length > 0 ? conversion.sessions : undefined,
      metadata: {
        trace_count: conversion.stats.converted,
        time_range: timeRange,
        projects: projects.length > 0 ? projects : undefined,
        has_state: options.includeState ?? this.config.includeState,
      },
    };
  }

  /**
   * Export traces to Murmur API
   */
  async exportToMurmur(
    request: MurmurExportRequest,
    traces: Trace[],
    sessions?: TraceSession[]
  ): Promise<MurmurExportResponse> {
    // Create client if not set
    if (!this.client && request.endpoint) {
      this.client = new MurmurClient({
        baseUrl: request.endpoint,
        apiKey: request.api_key,
        debug: false,
      });
    }

    if (!this.client) {
      throw new MurmurError('MURMUR_EXPORT_FAILED', 'Murmur client not configured');
    }

    // Create export
    const murmurExport = this.createExport(traces, sessions, {
      includeState: request.include_state,
      includeMetadata: request.include_metadata,
    });

    // Send to Murmur
    const result = await this.client.exportToMurmur(murmurExport);

    return {
      export_id: murmurExport.export_id,
      trace_count: murmurExport.traces.length,
      size_bytes: JSON.stringify(murmurExport).length,
      murmur_job_id: result.job_id,
    };
  }

  /**
   * Export to JSON string
   */
  exportToJson(
    traces: Trace[],
    sessions?: TraceSession[],
    options: MurmurConversionOptions = {}
  ): string {
    const murmurExport = this.createExport(traces, sessions, options);
    return JSON.stringify(murmurExport, null, 2);
  }

  /**
   * Export to NDJSON string
   */
  exportToNdjson(
    traces: Trace[],
    sessions?: TraceSession[],
    options: MurmurConversionOptions = {}
  ): string {
    const conversion = this.tracesToMurmur(traces, sessions, options);
    return conversion.traces.map(t => JSON.stringify(t)).join('\n');
  }

  // ========================================================================
  // Chunked Export Methods
  // ========================================================================

  /**
   * Export traces in chunks
   */
  async exportInChunks(
    traces: Trace[],
    sessions?: TraceSession[],
    onChunk?: (chunk: MurmurExport, index: number, total: number) => void
  ): Promise<MurmurExport[]> {
    const chunks: MurmurExport[] = [];
    const chunkSize = this.config.chunkSize;

    for (let i = 0; i < traces.length; i += chunkSize) {
      const chunkTraces = traces.slice(i, i + chunkSize);
      const chunkSessions = sessions; // All sessions for each chunk
      const totalChunks = Math.ceil(traces.length / chunkSize);

      const exportData = this.createExport(chunkTraces, chunkSessions, {
        includeState: this.config.includeState,
        includeMetadata: this.config.includeMetadata,
      });

      chunks.push(exportData);

      if (onChunk) {
        onChunk(exportData, Math.floor(i / chunkSize), totalChunks);
      }
    }

    return chunks;
  }

  /**
   * Stream export using async generator
   */
  async *streamExport(
    traces: Trace[],
    sessions?: TraceSession[],
    options: MurmurConversionOptions = {}
  ): AsyncGenerator<MurmurTrace, void, unknown> {
    for (const trace of traces) {
      yield this.traceToMurmur(trace, options);
    }

    // Emit session info at the end
    if (sessions) {
      for (const session of sessions) {
        yield {
          id: session.id,
          timestamp: new Date(session.started_at).toISOString(),
          action: 'session',
          agent: 'system',
          description: `Session: ${session.name || session.id}`,
          metadata: {
            type: 'session_info',
            session: this.sessionToMurmur(session),
          },
        } as MurmurTrace;
      }
    }
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Map action type to Murmur format
   */
  private mapActionType(actionType: string): string {
    return ACTION_TYPE_MAPPING[actionType] || actionType;
  }

  /**
   * Map agent type to Murmur format
   */
  private mapAgentType(agentType: string): string {
    return AGENT_TYPE_MAPPING[agentType] || agentType;
  }

  /**
   * Process metadata for Murmur format
   */
  private processMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
    const processed: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(metadata)) {
      // Skip undefined values
      if (value === undefined) {
        continue;
      }

      // Handle nested objects
      if (typeof value === 'object' && value !== null) {
        if (key === 'token_count') {
          processed.tokens = value;
        } else if (key === 'cost_estimate') {
          processed.cost = value;
        } else {
          processed[key] = value;
        }
      } else {
        processed[key] = value;
      }
    }

    return processed;
  }

  /**
   * Apply custom field mappings
   */
  private applyFieldMappings(
    murmurTrace: MurmurTrace,
    trace: Trace,
    mappings: Record<string, string>
  ): void {
    for (const [source, target] of Object.entries(mappings)) {
      const value = (trace as Record<string, unknown>)[source];
      if (value !== undefined) {
        (murmurTrace as Record<string, unknown>)[target] = value;
      }
    }
  }

  /**
   * Generate Murmur-compatible ID
   */
  private murmurId(originalId: string): string {
    // Convert to UUID format if not already
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(originalId)) {
      return originalId;
    }

    // Create a UUID v5 from the original ID
    return this.uuidv5(originalId, '6ba7b810-9dad-11d1-80b4-00c04fd430c8');
  }

  /**
   * Generate export ID
   */
  private generateExportId(): string {
    return `export_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Generate UUID v5
   */
  private uuidv5(name: string, namespace: string): string {
    // Simple hash-based UUID generation for murmur IDs
    const hash = this.simpleHash(namespace + name);
    return (
      hash.slice(0, 8) +
      '-' +
      hash.slice(8, 12) +
      '-' +
      '4' +
      hash.slice(12, 15) +
      '-' +
      '8' +
      hash.slice(15, 18) +
      '-' +
      hash.slice(18, 30)
    );
  }

  /**
   * Simple hash function
   */
  private simpleHash(input: string): string {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }

    // Convert to hex and pad to 30 chars (for UUID format)
    return Math.abs(hash).toString(16).padStart(30, '0');
  }

  // ========================================================================
  // Static Factory Methods
  // ========================================================================

  /**
   * Create exporter with standard configuration
   */
  static standard(): TraceExporter {
    return new TraceExporter({
      chunkSize: 1000,
      compress: false,
      includeState: true,
      includeMetadata: true,
    });
  }

  /**
   * Create exporter for minimal export (no state)
   */
  static minimal(): TraceExporter {
    return new TraceExporter({
      chunkSize: 5000,
      compress: true,
      includeState: false,
      includeMetadata: false,
    });
  }
}
