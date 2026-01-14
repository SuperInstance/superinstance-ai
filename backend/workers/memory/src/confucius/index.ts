import { SecurityUtils } from '@superinstance/security';

/**
 * Confucius-Pattern Integration for SuperInstance.AI Memory System
 *
 * This module integrates Confucius Code Agent architectural patterns into
 * the SuperInstance.AI memory system.
 *
 * Patterns Implemented:
 * 1. Distilled Workspace - Clean cognitive workspace for agents
 * 2. Persistent Notes - Cross-referenced knowledge graph
 * 3. Execution Trajectory - Structured action history with pattern recognition
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Scalable Agent Scaffolding for Real-World Codebases)
 *
 * Usage:
 * ```ts
 * import { getConfuciusManager } from './confucius';
 *
 * const manager = getConfuciusManager();
 *
 * // Start a session
 * const sessionId = manager.startSession('student-123', 'student');
 *
 * // Record actions
 * manager.recordAction('student-123', 'student', {
 *   type: 'query',
 *   description: 'Searched for quantum mechanics',
 *   result: 'success',
 * });
 *
 * // Add insights
 * await manager.addVerbatimLog('student-123', 'student', {
 *   hash: 'abc123',
 *   content: 'Learned about wave-particle duality',
 *   timestamp: Date.now(),
 *   level: 'info',
 * });
 *
 * // End session
 * manager.endSession('student-123', 'student', 'completed', {
 *   success: true,
 *   summary: 'Completed quantum mechanics introduction',
 * });
 * ```
 */

// Re-export all modules
export * from './distilled-workspace';
export * from './persistent-notes';
export * from './execution-trajectory';

import {
  DistilledWorkspaceManager,
  getDistilledWorkspaceManager,
  type DistilledWorkspace,
  type TaskContext,
  type VerbatimLogEntry,
} from './distilled-workspace';

import {
  PersistentNotesManager,
  getPersistentNotesManager,
  type PersistentNote,
  type NoteType,
  type KnowledgeGraph,
  type LearningTrajectory,
} from './persistent-notes';

import {
  ExecutionTrajectoryManager,
  getExecutionTrajectoryManager,
  type ExecutionTrajectory,
  type TrajectoryAction,
  type TrajectorySummary,
  type TrajectoryPattern,
} from './execution-trajectory';

// ============================================================================
// Unified Manager
// ============================================================================

export interface ConfuciusConfig {
  distilled?: {
    maxWorkspaceSize?: number;
    minImportanceThreshold?: number;
    compressionRatio?: number;
    autoCompress?: boolean;
  };
  trajectory?: {
    autoStartSession?: boolean;
    maxTrajectoriesPerEntity?: number;
  };
}

export class ConfuciusManager {
  private workspace: DistilledWorkspaceManager;
  private notes: PersistentNotesManager;
  private trajectory: ExecutionTrajectoryManager;

  constructor(config?: ConfuciusConfig) {
    this.workspace = getDistilledWorkspaceManager(config?.distilled);
    this.notes = getPersistentNotesManager();
    this.trajectory = getExecutionTrajectoryManager();
  }

  // ========================================================================
  // Session Management (Trajectory)
  // ========================================================================

  /**
   * Start a new execution session
   */
  startSession(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    sessionId?: string
  ): string {
    return this.trajectory.startSession(entityId, entityType, sessionId);
  }

  /**
   * End the current session
   */
  endSession(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    status: 'completed' | 'abandoned' | 'failed',
    outcome?: {
      success: boolean;
      summary: string;
      learnings?: string[];
      improvements?: string[];
    }
  ): ExecutionTrajectory | null {
    return this.trajectory.endSession(entityId, entityType, status, outcome);
  }

  /**
   * Record an action in the current session
   */
  recordAction(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    action: Omit<TrajectoryAction, 'id' | 'timestamp'>
  ): TrajectoryAction | null {
    return this.trajectory.recordAction(entityId, entityType, action);
  }

  // ========================================================================
  // Distilled Workspace
  // ========================================================================

  /**
   * Add a verbatim log entry for distillation
   */
  async addVerbatimLog(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    logEntry: VerbatimLogEntry
  ): Promise<void> {
    await this.workspace.addVerbatimLog(entityId, entityType, logEntry);
  }

  /**
   * Set the current active task
   */
  setActiveTask(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    task: string,
    subtasks?: Array<{ description: string; status: string; priority: number }>
  ): void {
    this.workspace.setActiveTask(entityId, entityType, task, subtasks);
  }

  /**
   * Get the current distilled workspace state
   */
  getWorkspaceState(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): TaskContext {
    const workspace = this.workspace.getWorkspace(entityId, entityType);
    return workspace.activeContext;
  }

  // ========================================================================
  // Persistent Notes
  // ========================================================================

  /**
   * Create a new persistent note
   */
  createNote(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    content: string,
    type: NoteType,
    options?: {
      importance?: number;
      tags?: string[];
      relatedMemories?: string[];
    }
  ): PersistentNote {
    return this.notes.createNote(entityId, entityType, content, type, options);
  }

  /**
   * Get a note by ID
   */
  getNote(noteId: string): PersistentNote | undefined {
    return this.notes.getNote(noteId);
  }

  /**
   * Get all notes for an entity
   */
  getEntityNotes(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): PersistentNote[] {
    return this.notes.getEntityNotes(entityId, entityType);
  }

  /**
   * Search notes
   */
  searchNotes(
    query: string,
    entityId?: string,
    entityType?: 'student' | 'agent' | 'character'
  ): Array<{ note: PersistentNote; score: number }> {
    return this.notes.searchNotes(query, entityId, entityType);
  }

  /**
   * Create a relationship between notes
   */
  linkNotes(
    fromId: string,
    toId: string,
    type: 'builds_on' | 'contradicts' | 'supports' | 'relates_to',
    strength: number
  ): void {
    this.notes.createRelationship(fromId, toId, type, strength);
  }

  // ========================================================================
  // Analysis & Insights
  // ========================================================================

  /**
   * Get a comprehensive summary for an entity
   */
  getSummary(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): {
    trajectory: TrajectorySummary;
    knowledgeGraph: KnowledgeGraph;
    learningTrajectory: LearningTrajectory;
    workspaceState: TaskContext;
    recentNotes: PersistentNote[];
    gaps: Array<{
      type: string;
      description: string;
      priority: number;
    }>;
  } {
    return {
      trajectory: this.trajectory.generateSummary(entityId, entityType),
      knowledgeGraph: this.notes.getKnowledgeGraph(entityId, entityType),
      learningTrajectory: this.notes.getLearningTrajectory(entityId, entityType),
      workspaceState: this.getWorkspaceState(entityId, entityType),
      recentNotes: this.notes.getEntityNotes(entityId, entityType).slice(0, 10),
      gaps: this.notes.findKnowledgeGaps(entityId, entityType),
    };
  }

  /**
   * Get identified patterns for an entity
   */
  getPatterns(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): TrajectoryPattern[] {
    return this.trajectory.analyzePatterns(entityId, entityType);
  }

  // ========================================================================
  // Export/Import
  // ========================================================================

  /**
   * Export all data for an entity
   */
  exportEntityData(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): string {
    return JSON.stringify(
      {
        entityId,
        entityType,
        notes: this.notes.getEntityNotes(entityId, entityType),
        trajectories: this.trajectory.getEntityTrajectories(entityId, entityType),
        knowledgeGraph: this.notes.getKnowledgeGraph(entityId, entityType),
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  /**
   * Import data for an entity
   */
  importEntityData(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    data: string
  ): { success: boolean; imported: number; errors: string[] } {
    try {
      const parsed = JSON.parse(data);
      let imported = 0;
      const errors: string[] = [];

      // Import notes
      for (const noteData of parsed.notes || []) {
        this.notes.createNote(
          entityId,
          entityType,
          noteData.content,
          noteData.type,
          {
            importance: noteData.importance,
            tags: noteData.tags,
          }
        );
        imported++;
      }

      return { success: true, imported, errors };
    } catch (e) {
      return {
        success: false,
        imported: 0,
        errors: [`Import failed: ${e}`],
      };
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: ConfuciusManager | null = null;

export function getConfuciusManager(config?: ConfuciusConfig): ConfuciusManager {
  if (!defaultManager) {
    defaultManager = new ConfuciusManager(config);
  }
  return defaultManager;
}

// ============================================================================
// API Route Handlers for Cloudflare Worker Integration
// ============================================================================

export interface ConfuciusApiRoutes {
  'POST /api/confucius/session/start': (req: ConfuciusSessionStartRequest) => ConfuciusSessionStartResponse;
  'POST /api/confucius/session/end': (req: ConfuciusSessionEndRequest) => ConfuciusSessionEndResponse;
  'POST /api/confucius/action': (req: ConfuciusActionRequest) => ConfuciusActionResponse;
  'POST /api/confucius/log': (req: ConfuciusLogRequest) => ConfuciusLogResponse;
  'POST /api/confucius/note': (req: ConfuciusNoteRequest) => ConfuciusNoteResponse;
  'GET /api/confucius/summary/:entityId': (req: ConfuciusSummaryRequest) => ConfuciusSummaryResponse;
  'GET /api/confucius/patterns/:entityId': (req: ConfuciusPatternsRequest) => ConfuciusPatternsResponse;
}

export interface ConfuciusSessionStartRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  sessionId?: string;
}

export interface ConfuciusSessionStartResponse {
  sessionId: string;
  trajectoryId: string;
}

export interface ConfuciusSessionEndRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  status: 'completed' | 'abandoned' | 'failed';
  outcome?: {
    success: boolean;
    summary: string;
    learnings?: string[];
  };
}

export interface ConfuciusSessionEndResponse {
  trajectory: ExecutionTrajectory;
}

export interface ConfuciusActionRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  action: Omit<TrajectoryAction, 'id' | 'timestamp'>;
}

export interface ConfuciusActionResponse {
  action: TrajectoryAction;
}

export interface ConfuciusLogRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  logEntry: VerbatimLogEntry;
}

export interface ConfuciusLogResponse {
  insights: number;
}

export interface ConfuciusNoteRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  content: string;
  type: NoteType;
  options?: {
    importance?: number;
    tags?: string[];
  };
}

export interface ConfuciusNoteResponse {
  note: PersistentNote;
}

export interface ConfuciusSummaryRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  days?: number;
}

export interface ConfuciusSummaryResponse {
  trajectory: TrajectorySummary;
  knowledgeGraph: KnowledgeGraph;
  learningTrajectory: LearningTrajectory;
  gaps: Array<{
    type: string;
    description: string;
    priority: number;
  }>;
}

export interface ConfuciusPatternsRequest {
  entityId: string;
  entityType: 'student' | 'agent' | 'character';
  limit?: number;
}

export interface ConfuciusPatternsResponse {
  patterns: TrajectoryPattern[];
}

/**
 * Handle Confucius API requests
 */
export function handleConfuciusRequest(
  path: string,
  method: string,
  data: unknown,
  manager: ConfuciusManager = getConfuciusManager()
): Response {
  const corsHeaders = {
    'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  try {
    // Session Start
    if (path === '/api/confucius/session/start' && method === 'POST') {
      const req = data as ConfuciusSessionStartRequest;
      const sessionId = manager.startSession(req.entityId, req.entityType, req.sessionId);
      const trajectoryId = manager.trajectory.getCurrentTrajectory(req.entityId, req.entityType)?.id || '';
      return new Response(
        JSON.stringify({ sessionId, trajectoryId } as ConfuciusSessionStartResponse),
        { headers: corsHeaders }
      );
    }

    // Session End
    if (path === '/api/confucius/session/end' && method === 'POST') {
      const req = data as ConfuciusSessionEndRequest;
      const trajectory = manager.endSession(req.entityId, req.entityType, req.status, req.outcome);
      return new Response(
        JSON.stringify({ trajectory } as ConfuciusSessionEndResponse),
        { headers: corsHeaders }
      );
    }

    // Record Action
    if (path === '/api/confucius/action' && method === 'POST') {
      const req = data as ConfuciusActionRequest;
      const action = manager.recordAction(req.entityId, req.entityType, req.action);
      return new Response(
        JSON.stringify({ action } as ConfuciusActionResponse),
        { headers: corsHeaders }
      );
    }

    // Add Log
    if (path === '/api/confucius/log' && method === 'POST') {
      const req = data as ConfuciusLogRequest;
      await manager.addVerbatimLog(req.entityId, req.entityType, req.logEntry);
      return new Response(
        JSON.stringify({ insights: 1 } as ConfuciusLogResponse),
        { headers: corsHeaders }
      );
    }

    // Create Note
    if (path === '/api/confucius/note' && method === 'POST') {
      const req = data as ConfuciusNoteRequest;
      const note = manager.createNote(req.entityId, req.entityType, req.content, req.type, req.options);
      return new Response(
        JSON.stringify({ note } as ConfuciusNoteResponse),
        { headers: corsHeaders }
      );
    }

    // Get Summary
    if (path.startsWith('/api/confucius/summary/') && method === 'GET') {
      const entityId = path.split('/').pop() || '';
      const entityType = 'student'; // Default, could be passed as query param
      const summary = manager.getSummary(entityId, entityType);
      return new Response(
        JSON.stringify(summary as ConfuciusSummaryResponse),
        { headers: corsHeaders }
      );
    }

    // Get Patterns
    if (path.startsWith('/api/confucius/patterns/') && method === 'GET') {
      const entityId = path.split('/').pop() || '';
      const entityType = 'student'; // Default
      const patterns = manager.getPatterns(entityId, entityType);
      return new Response(
        JSON.stringify({ patterns } as ConfuciusPatternsResponse),
        { headers: corsHeaders }
      );
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: corsHeaders,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: corsHeaders,
      }
    );
  }
}
