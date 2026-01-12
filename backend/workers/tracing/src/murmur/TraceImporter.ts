/**
 * SuperInstance.AI - Murmur Trace Importer
 *
 * Imports traces from Murmur format into the tracing system.
 * Handles conversion, validation, and storage of imported traces.
 */

import type { Trace, TraceSession, TraceContext } from '../types';
import type {
  MurmurTrace,
  MurmurExport,
  MurmurImportRequest,
  MurmurImportResponse,
  MurmurConversionOptions,
} from './types';
import { ACTION_TYPE_MAPPING, AGENT_TYPE_MAPPING, MurmurError } from './types';
import { MurmurClient } from './MurmurClient';
import type { D1Storage } from '../storage/D1Storage';

// ============================================================================
// Importer Configuration
// ============================================================================

export interface ImporterConfig {
  /** Validate imported traces */
  validate?: boolean;
  /** Skip duplicate traces */
  skipDuplicates?: boolean;
  /** Default session ID if not specified */
  defaultSessionId?: string;
  /** Default project ID */
  defaultProjectId?: string;
  /** Default user ID */
  defaultUserId?: string;
  /** Custom field mappings */
  fieldMappings?: Record<string, string>;
}

// ============================================================================
// Trace Importer Class
// ============================================================================

export class TraceImporter {
  private config: Required<ImporterConfig>;
  private client?: MurmurClient;
  private storage?: D1Storage;

  constructor(config: ImporterConfig = {}) {
    this.config = {
      validate: config.validate ?? true,
      skipDuplicates: config.skipDuplicates ?? true,
      defaultSessionId: config.defaultSessionId || '',
      defaultProjectId: config.defaultProjectId || '',
      defaultUserId: config.defaultUserId || '',
      fieldMappings: config.fieldMappings || {},
    };
  }

  /**
   * Set the Murmur client for direct import
   */
  setClient(client: MurmurClient): void {
    this.client = client;
  }

  /**
   * Set the storage backend
   */
  setStorage(storage: D1Storage): void {
    this.storage = storage;
  }

  // ========================================================================
  // Import Methods
  // ========================================================================

  /**
   * Import traces from Murmur export data
   */
  async importFromExport(
    exportData: MurmurExport,
    request: MurmurImportRequest
  ): Promise<MurmurImportResponse> {
    // Determine target session
    let sessionId = request.target_session_id;

    if (!sessionId) {
      // Create a new session
      if (this.storage) {
        const sessionResult = await this.storage.createSession({
          name: `Murmur Import ${new Date(exportData.exported_at).toISOString()}`,
          description: `Imported from Murmur export: ${exportData.export_id}`,
          status: 'completed',
          started_at: new Date(exportData.exported_at).getTime(),
          ended_at: Date.now(),
        });

        if (sessionResult.success && sessionResult.data) {
          sessionId = sessionResult.data.id;
        }
      } else {
        sessionId = this.generateSessionId();
      }
    }

    const importedTraces: Array<{
      id: string;
      original_id: string;
      file_path?: string;
      action: string;
    }> = [];
    const warnings: string[] = [];

    // Import each trace
    for (const murmurTrace of exportData.traces) {
      try {
        // Apply filters from options
        if (request.options?.action_types && !request.options.action_types.includes(murmurTrace.action)) {
          continue;
        }

        if (request.options?.file_patterns) {
          const matches = request.options.file_patterns.some(pattern =>
            murmurTrace.file ? this.matchPattern(murmurTrace.file, pattern) : false
          );
          if (!matches) {
            continue;
          }
        }

        const trace = this.murmurToTrace(murmurTrace, {
          sessionId,
          projectId: this.config.defaultProjectId,
          userId: this.config.defaultUserId,
          includeState: request.options?.include_state ?? true,
          fieldMappings: this.config.fieldMappings,
        });

        // Validate trace
        if (this.config.validate) {
          const validation = this.validateTrace(trace);
          if (!validation.valid) {
            warnings.push(`Trace ${murmurTrace.id}: ${validation.error}`);
            continue;
          }
        }

        // Check for duplicates
        if (this.config.skipDuplicates && this.storage) {
          const existing = await this.storage.getTraceById(trace.id);
          if (existing.success && existing.data) {
            warnings.push(`Trace ${murmurTrace.id} already exists, skipping`);
            continue;
          }
        }

        // Store trace
        if (this.storage) {
          const result = await this.storage.createTrace(trace);
          if (!result.success) {
            warnings.push(`Failed to store trace ${murmurTrace.id}: ${result.error}`);
            continue;
          }
        }

        importedTraces.push({
          id: trace.id,
          original_id: murmurTrace.id,
          file_path: trace.file_path,
          action: trace.action_type,
        });
      } catch (error) {
        warnings.push(
          `Failed to import trace ${murmurTrace.id}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return {
      imported_count: importedTraces.length,
      session_id: sessionId,
      traces: importedTraces,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Import from Murmur API
   */
  async importFromMurmur(request: MurmurImportRequest): Promise<MurmurImportResponse> {
    if (!this.client) {
      throw new MurmurError('MURMUR_IMPORT_FAILED', 'Murmur client not configured');
    }

    const exportData = await this.client.importFromMurmur(request.source);
    return this.importFromExport(exportData, request);
  }

  /**
   * Import from JSON string
   */
  async importFromJson(
    jsonData: string,
    request: MurmurImportRequest
  ): Promise<MurmurImportResponse> {
    try {
      const exportData = JSON.parse(jsonData) as MurmurExport;

      // Validate export format
      if (!exportData.version || !exportData.traces) {
        throw new MurmurError('MURMUR_IMPORT_FAILED', 'Invalid Murmur export format');
      }

      return this.importFromExport(exportData, request);
    } catch (error) {
      if (error instanceof MurmurError) {
        throw error;
      }
      throw new MurmurError(
        'MURMUR_IMPORT_FAILED',
        error instanceof Error ? error.message : 'Failed to parse JSON'
      );
    }
  }

  // ========================================================================
  // Conversion Methods
  // ========================================================================

  /**
   * Convert a Murmur trace to SuperInstance trace
   */
  murmurToTrace(
    murmurTrace: MurmurTrace,
    context: {
      sessionId: string;
      projectId?: string;
      userId?: string;
      includeState?: boolean;
      fieldMappings?: Record<string, string>;
    }
  ): Trace {
    const timestamp = new Date(murmurTrace.timestamp).getTime();

    const trace: Trace = {
      id: context.sessionId + '_' + murmurTrace.id,
      session_id: context.sessionId,
      project_id: murmurTrace.project_id || context.projectId,
      user_id: context.userId,
      action_type: this.mapActionType(murmurTrace.action),
      agent_type: this.mapAgentType(murmurTrace.agent),
      status: 'completed',
      description: murmurTrace.description,
      file_path: murmurTrace.file,
      command: murmurTrace.command,
      started_at: timestamp,
      completed_at: murmurTrace.duration_ms ? timestamp + murmurTrace.duration_ms : timestamp,
      duration_ms: murmurTrace.duration_ms,
      can_rollback: murmurTrace.can_rollback ?? false,
      created_at: Date.now(),
      updated_at: Date.now(),
    };

    // Add parent ID if present
    if (murmurTrace.parent_id) {
      trace.parent_trace_id = context.sessionId + '_' + murmurTrace.parent_id;
    }

    // Add tags if present
    if (murmurTrace.tags && murmurTrace.tags.length > 0) {
      trace.tags = murmurTrace.tags;
    }

    // Add state data if requested
    if (context.includeState !== false) {
      if (murmurTrace.before) {
        trace.before_state = murmurTrace.before;
      }
      if (murmurTrace.after) {
        trace.after_state = murmurTrace.after;
      }
      if (murmurTrace.diff) {
        trace.diff = murmurTrace.diff;
      }
    }

    // Add metadata
    if (murmurTrace.metadata) {
      trace.metadata = this.convertMetadata(murmurTrace.metadata);
    }

    // Apply custom field mappings
    if (context.fieldMappings) {
      this.applyFieldMappings(trace, murmurTrace, context.fieldMappings);
    }

    return trace;
  }

  /**
   * Convert multiple Murmur traces
   */
  murmurToTraces(
    murmurTraces: MurmurTrace[],
    context: {
      sessionId: string;
      projectId?: string;
      userId?: string;
    }
  ): Trace[] {
    return murmurTraces.map(trace => this.murmurToTrace(trace, context));
  }

  // ========================================================================
  // Query and Context Methods
  // ========================================================================

  /**
   * Query Murmur for past actions and import as context
   */
  async importPastActionsAsContext(
    query: string,
    context: TraceContext,
    options?: {
      limit?: number;
      semantic?: boolean;
    }
  ): Promise<Trace[]> {
    if (!this.client) {
      throw new MurmurError('MURMUR_IMPORT_FAILED', 'Murmur client not configured');
    }

    const result = await this.client.query({
      query,
      limit: options?.limit || 10,
      semantic: options?.semantic ?? true,
      project_id: context.project_id,
    });

    return this.murmurToTraces(result.traces, {
      sessionId: context.session_id,
      projectId: context.project_id,
      userId: context.user_id,
    });
  }

  /**
   * Get historical traces for a file
   */
  async importFileHistory(
    filePath: string,
    context: TraceContext,
    limit = 50
  ): Promise<Trace[]> {
    if (!this.client) {
      throw new MurmurError('MURMUR_IMPORT_FAILED', 'Murmur client not configured');
    }

    const result = await this.client.getFileHistory(filePath, limit);

    return this.murmurToTraces(result.traces, {
      sessionId: context.session_id,
      projectId: context.project_id,
      userId: context.user_id,
    });
  }

  // ========================================================================
  // Validation Methods
  // ========================================================================

  /**
   * Validate a converted trace
   */
  private validateTrace(trace: Trace): { valid: boolean; error?: string } {
    if (!trace.id) {
      return { valid: false, error: 'Missing trace ID' };
    }

    if (!trace.session_id) {
      return { valid: false, error: 'Missing session ID' };
    }

    if (!trace.action_type) {
      return { valid: false, error: 'Missing action type' };
    }

    if (!trace.agent_type) {
      return { valid: false, error: 'Missing agent type' };
    }

    if (!trace.description) {
      return { valid: false, error: 'Missing description' };
    }

    // Validate action type is known
    const validActionTypes: string[] = [
      'file_read',
      'file_write',
      'file_edit',
      'file_delete',
      'directory_create',
      'directory_delete',
      'command_execute',
      'search',
      'context_load',
      'agent_spawn',
      'agent_message',
      'tool_call',
      'batch_operation',
      'rollback',
      'export',
    ];

    if (!validActionTypes.includes(trace.action_type)) {
      return { valid: false, error: `Invalid action type: ${trace.action_type}` };
    }

    return { valid: true };
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Map Murmur action type to SuperInstance format
   */
  private mapActionType(actionType: string): string {
    // Reverse mapping from Murmur to SuperInstance
    const reverseMap: Record<string, string> = {};
    for (const [key, value] of Object.entries(ACTION_TYPE_MAPPING)) {
      reverseMap[value] = key;
    }

    return reverseMap[actionType] || actionType;
  }

  /**
   * Map Murmur agent type to SuperInstance format
   */
  private mapAgentType(agentType: string): string {
    // Reverse mapping from Murmur to SuperInstance
    const reverseMap: Record<string, string> = {};
    for (const [key, value] of Object.entries(AGENT_TYPE_MAPPING)) {
      reverseMap[value] = key;
    }

    return reverseMap[agentType] || agentType;
  }

  /**
   * Convert Murmur metadata to TraceMetadata
   */
  private convertMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
    const converted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(metadata)) {
      // Handle special keys
      if (key === 'tokens') {
        converted.token_count = value;
      } else if (key === 'cost') {
        converted.cost_estimate = value;
      } else {
        converted[key] = value;
      }
    }

    return converted;
  }

  /**
   * Apply custom field mappings
   */
  private applyFieldMappings(
    trace: Trace,
    murmurTrace: MurmurTrace,
    mappings: Record<string, string>
  ): void {
    for (const [source, target] of Object.entries(mappings)) {
      const value = (murmurTrace as Record<string, unknown>)[source];
      if (value !== undefined) {
        (trace as Record<string, unknown>)[target] = value;
      }
    }
  }

  /**
   * Match file path pattern (glob-style)
   */
  private matchPattern(filePath: string, pattern: string): boolean {
    // Convert glob pattern to regex
    const regexPattern = pattern
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(filePath);
  }

  /**
   * Generate a session ID
   */
  private generateSessionId(): string {
    return `murmur_import_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  // ========================================================================
  // Static Factory Methods
  // ========================================================================

  /**
   * Create importer with standard configuration
   */
  static standard(config?: ImporterConfig): TraceImporter {
    return new TraceImporter({
      validate: true,
      skipDuplicates: true,
      ...config,
    });
  }

  /**
   * Create importer that allows duplicates
   */
  static allowDuplicates(config?: ImporterConfig): TraceImporter {
    return new TraceImporter({
      validate: true,
      skipDuplicates: false,
      ...config,
    });
  }

  /**
   * Create importer without validation
   */
  static fastImport(config?: ImporterConfig): TraceImporter {
    return new TraceImporter({
      validate: false,
      skipDuplicates: false,
      ...config,
    });
  }
}
