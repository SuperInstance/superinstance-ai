/**
 * Mock Worker Implementations for Integration Testing
 *
 * Provides mock implementations of various workers for testing
 * worker-to-worker communication without actual deployment.
 */

import type {
  SessionManager,
  EscalationEngine,
  MemoryConsolidationEngine,
  AgentOrchestrator,
} from 'studylog-github/backend';

// ============================================================================
// Types
// ============================================================================

export interface WorkerResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    worker: string;
    durationMs: number;
    timestamp: number;
  };
}

export interface WorkerRequest {
  method: string;
  params?: Record<string, any>;
  headers?: Record<string, string>;
}

// ============================================================================
// Mock Worker Factory
// ============================================================================

export class MockWorkerFactory {
  private workers = new Map<string, MockWorker>();

  register(name: string, worker: MockWorker): void {
    this.workers.set(name, worker);
  }

  get(name: string): MockWorker | undefined {
    return this.workers.get(name);
  }

  async call(workerName: string, request: WorkerRequest): Promise<WorkerResponse> {
    const worker = this.workers.get(workerName);
    if (!worker) {
      return {
        success: false,
        error: `Worker "${workerName}" not found`,
      };
    }

    const start = performance.now();
    try {
      const result = await worker.handle(request);
      const durationMs = performance.now() - start;

      return {
        success: true,
        data: result,
        meta: {
          worker: workerName,
          durationMs,
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      const durationMs = performance.now() - start;
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        meta: {
          worker: workerName,
          durationMs,
          timestamp: Date.now(),
        },
      };
    }
  }

  /**
   * Simulate worker-to-worker communication
   */
  async relay(from: string, to: string, request: WorkerRequest): Promise<WorkerResponse> {
    // Add source to headers
    request.headers = {
      ...request.headers,
      'X-Worker-Source': from,
    };

    return this.call(to, request);
  }
}

export interface MockWorker {
  handle(request: WorkerRequest): Promise<any>;
}

// ============================================================================
// Session Worker Mock
// ============================================================================

export class MockSessionWorker implements MockWorker {
  private sessions = new Map<string, any>();
  private sessionHistory: Array<{ sessionId: string; event: string; timestamp: number }> = [];

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'create':
        return this.createSession(request.params);
      case 'get':
        return this.getSession(request.params);
      case 'update':
        return this.updateSession(request.params);
      case 'close':
        return this.closeSession(request.params);
      case 'list':
        return this.listSessions(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async createSession(params: any): Promise<any> {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const session = {
      id: sessionId,
      student_id: params.student_id ?? 'test_student',
      phase: params.phase ?? 'setup',
      topic: params.topic ?? 'Test Topic',
      difficulty: params.difficulty ?? 1,
      start_time: new Date().toISOString(),
      end_time: null,
      total_attempts: 0,
      total_successes: 0,
      teaching_moments: 0,
      metadata: params.metadata ?? {},
    };

    this.sessions.set(sessionId, session);
    this.sessionHistory.push({ sessionId, event: 'create', timestamp: Date.now() });

    return session;
  }

  private async getSession(params: any): Promise<any> {
    const session = this.sessions.get(params.session_id);
    if (!session) {
      throw new Error(`Session not found: ${params.session_id}`);
    }
    return session;
  }

  private async updateSession(params: any): Promise<any> {
    const session = this.sessions.get(params.session_id);
    if (!session) {
      throw new Error(`Session not found: ${params.session_id}`);
    }

    if (params.phase) {
      session.phase = params.phase;
    }
    if (params.attempts !== undefined) {
      session.total_attempts = params.attempts;
    }
    if (params.successes !== undefined) {
      session.total_successes = params.successes;
    }
    if (params.metadata) {
      session.metadata = { ...session.metadata, ...params.metadata };
    }

    this.sessionHistory.push({ sessionId: params.session_id, event: 'update', timestamp: Date.now() });

    return session;
  }

  private async closeSession(params: any): Promise<any> {
    const session = this.sessions.get(params.session_id);
    if (!session) {
      throw new Error(`Session not found: ${params.session_id}`);
    }

    session.end_time = new Date().toISOString();
    session.closed = true;

    this.sessionHistory.push({ sessionId: params.session_id, event: 'close', timestamp: Date.now() });

    return session;
  }

  private async listSessions(params: any): Promise<any[]> {
    const studentId = params.student_id;
    if (!studentId) {
      return Array.from(this.sessions.values());
    }

    return Array.from(this.sessions.values()).filter(s => s.student_id === studentId);
  }

  getHistory(): Array<{ sessionId: string; event: string; timestamp: number }> {
    return [...this.sessionHistory];
  }

  reset(): void {
    this.sessions.clear();
    this.sessionHistory = [];
  }
}

// ============================================================================
// Escalation Worker Mock
// ============================================================================

export class MockEscalationWorker implements MockWorker {
  private decisions: Array<{
    id: string;
    context: any;
    source: string;
    timestamp: number;
  }> = [];
  private escalationHistory: Array<{
    from: string;
    to: string;
    reason: string;
    timestamp: number;
  }> = [];

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'route':
        return this.routeDecision(request.params);
      case 'escalate':
        return this.escalate(request.params);
      case 'record':
        return this.recordDecision(request.params);
      case 'stats':
        return this.getStats(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async routeDecision(params: any): Promise<any> {
    const context = params.context ?? {};

    // Simple routing logic
    let source = 'BOT';
    let reason: string | undefined;

    // High stakes -> HUMAN
    if (context.stakes >= 0.8) {
      source = 'HUMAN';
      reason = 'HIGH_STAKES';
    }
    // Novel situation -> BRAIN
    else if ((context.similar_decisions_count ?? 0) < 3) {
      source = 'BRAIN';
      reason = 'NEW_CONCEPT';
    }
    // Low confidence -> escalate to BRAIN
    else if ((context.confidence ?? 0.5) < 0.7) {
      source = 'BRAIN';
      reason = 'LOW_CONFIDENCE';
    }

    const decision = {
      decision_id: `decision_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      source,
      reason,
      confidence: context.confidence ?? 0.8,
      action: params.action ?? 'continue',
      timestamp: Date.now(),
    };

    this.decisions.push({
      id: decision.decision_id,
      context,
      source,
      timestamp: Date.now(),
    });

    return decision;
  }

  private async escalate(params: any): Promise<any> {
    const { from, to, reason } = params;

    this.escalationHistory.push({
      from,
      to,
      reason,
      timestamp: Date.now(),
    });

    return {
      escalated: true,
      from,
      to,
      reason,
      timestamp: Date.now(),
    };
  }

  private async recordDecision(params: any): Promise<any> {
    const decision = {
      decision_id: params.decision_id ?? `decision_${Date.now()}`,
      source: params.source ?? 'BOT',
      confidence: params.confidence ?? 0.8,
      action: params.action,
      outcome: params.outcome,
      timestamp: Date.now(),
    };

    this.decisions.push(decision);
    return decision;
  }

  private async getStats(params: any): Promise<any> {
    const studentId = params.student_id;

    const studentDecisions = studentId
      ? this.decisions.filter(d => d.context?.student_id === studentId)
      : this.decisions;

    const bySource = studentDecisions.reduce((acc, d) => {
      acc[d.source] = (acc[d.source] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      total_decisions: studentDecisions.length,
      by_source: bySource,
      escalations: this.escalationHistory.length,
      recent_decisions: studentDecisions.slice(-10),
    };
  }

  getDecisions(): Array<{ id: string; context: any; source: string; timestamp: number }> {
    return [...this.decisions];
  }

  getEscalationHistory(): Array<{
    from: string;
    to: string;
    reason: string;
    timestamp: number;
  }> {
    return [...this.escalationHistory];
  }

  reset(): void {
    this.decisions = [];
    this.escalationHistory = [];
  }
}

// ============================================================================
// Memory Worker Mock
// ============================================================================

export class MockMemoryWorker implements MockWorker {
  private memories = new Map<string, any>();
  private consolidationHistory: Array<{
    studentId: string;
    consolidatedCount: number;
    timestamp: number;
  }> = [];

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'store':
        return this.storeMemory(request.params);
      case 'retrieve':
        return this.retrieveMemories(request.params);
      case 'consolidate':
        return this.consolidate(request.params);
      case 'access':
        return this.accessMemory(request.params);
      case 'narrative':
        return this.generateNarrative(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async storeMemory(params: any): Promise<any> {
    const memoryId = `memory_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const memory = {
      id: memoryId,
      student_id: params.student_id ?? 'test_student',
      content: params.content,
      type: params.type ?? 'episodic',
      topic: params.topic ?? 'general',
      importance: params.importance ?? 'normal',
      emotional_valence: params.emotional_valence ?? 0,
      is_temporal_landmark: false,
      access_count: 0,
      created_at: new Date().toISOString(),
      last_accessed: null,
      metadata: params.metadata ?? {},
    };

    // Detect temporal landmarks
    if (params.is_first_time || memory.importance === 'critical') {
      memory.is_temporal_landmark = true;
      memory.landmark_type = params.is_first_time ? 'first_time' : 'milestone';
    }
    if (Math.abs(memory.emotional_valence) > 0.8) {
      memory.is_temporal_landmark = true;
      memory.landmark_type = 'emotional_peak';
    }

    this.memories.set(memoryId, memory);
    return memory;
  }

  private async retrieveMemories(params: any): Promise<any[]> {
    const studentId = params.student_id;
    const topic = params.topic;
    const minImportance = params.min_importance;
    const limit = params.limit ?? 10;

    let memories = Array.from(this.memories.values());

    if (studentId) {
      memories = memories.filter(m => m.student_id === studentId);
    }
    if (topic) {
      memories = memories.filter(m => m.topic === topic);
    }
    if (minImportance) {
      const importanceOrder = ['low', 'normal', 'high', 'critical'];
      const minIdx = importanceOrder.indexOf(minImportance);
      memories = memories.filter(m => importanceOrder.indexOf(m.importance) >= minIdx);
    }

    // Sort by importance then recency
    memories.sort((a, b) => {
      const importanceOrder = ['low', 'normal', 'high', 'critical'];
      const aIdx = importanceOrder.indexOf(a.importance);
      const bIdx = importanceOrder.indexOf(b.importance);
      if (aIdx !== bIdx) return bIdx - aIdx;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return memories.slice(0, limit);
  }

  private async consolidate(params: any): Promise<any> {
    const studentId = params.student_id ?? 'test_student';

    const memories = Array.from(this.memories.values()).filter(m => m.student_id === studentId);
    const episodicCount = memories.filter(m => m.type === 'episodic').length;

    // Create consolidated semantic memory
    const semanticMemory = {
      id: `memory_${Date.now()}_semantic`,
      student_id: studentId,
      content: `Consolidated knowledge from ${episodicCount} episodic memories`,
      type: 'semantic',
      topic: params.topic ?? 'consolidated',
      importance: 'high',
      created_at: new Date().toISOString(),
      source_memories: memories.slice(-5).map((m: any) => m.id),
    };

    this.memories.set(semanticMemory.id, semanticMemory);

    this.consolidationHistory.push({
      studentId,
      consolidatedCount: episodicCount,
      timestamp: Date.now(),
    });

    return {
      consolidated: true,
      semantic_memory: semanticMemory,
      procedural_memories: [],
      episodic_consolidated: episodicCount,
    };
  }

  private async accessMemory(params: any): Promise<any> {
    const memory = this.memories.get(params.memory_id);
    if (!memory) {
      throw new Error(`Memory not found: ${params.memory_id}`);
    }

    memory.access_count = (memory.access_count ?? 0) + 1;
    memory.last_accessed = new Date().toISOString();

    // Reinforce through access
    const importanceOrder = ['low', 'normal', 'high', 'critical'];
    const currentIdx = importanceOrder.indexOf(memory.importance);
    if (currentIdx < importanceOrder.length - 1) {
      memory.importance = importanceOrder[currentIdx + 1];
    }

    return memory;
  }

  private async generateNarrative(params: any): Promise<any> {
    const studentId = params.student_id ?? 'test_student';
    const memories = Array.from(this.memories.values()).filter(m => m.student_id === studentId);

    const landmarks = memories.filter(m => m.is_temporal_landmark);

    return {
      total_memories: memories.length,
      landmarks_count: landmarks.length,
      chapters: [
        {
          period: 'Learning Journey',
          memories: memories.slice(0, 10).map((m: any) => m.content),
        },
      ],
      themes: this.extractThemes(memories),
      summary: `Student has ${memories.length} memories with ${landmarks.length} significant moments.`,
    };
  }

  private extractThemes(memories: any[]): string[] {
    const topicCounts = memories.reduce((acc, m) => {
      acc[m.topic] = (acc[m.topic] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(topicCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([topic]) => topic);
  }

  getMemories(): Map<string, any> {
    return new Map(this.memories);
  }

  getConsolidationHistory(): Array<{
    studentId: string;
    consolidatedCount: number;
    timestamp: number;
  }> {
    return [...this.consolidationHistory];
  }

  reset(): void {
    this.memories.clear();
    this.consolidationHistory = [];
  }
}

// ============================================================================
// Agent Worker Mock
// ============================================================================

export class MockAgentWorker implements MockWorker {
  private activeWorkflows = new Map<string, any>();
  private agentResponses: Map<string, string> = new Map();

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'chat':
        return this.chat(request.params);
      case 'delegate':
        return this.delegate(request.params);
      case 'workflow':
        return this.createWorkflow(request.params);
      case 'get_workflow':
        return this.getWorkflow(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async chat(params: any): Promise<any> {
    const message = params.message ?? '';
    const agent = params.agent ?? 'director';

    // Set custom response if available
    const responseKey = `${agent}:${message}`;
    const customResponse = this.agentResponses.get(responseKey);

    const content = customResponse ?? `[${agent}] I understand: "${message}". Let me help you.`;

    return {
      agent,
      content,
      timestamp: Date.now(),
      tools_used: [],
      delegated_to: null,
    };
  }

  private async delegate(params: any): Promise<any> {
    const { from, to, task, context } = params;

    return {
      delegated: true,
      from,
      to,
      task,
      result: `[${to}] Completed task: ${task}`,
      timestamp: Date.now(),
    };
  }

  private async createWorkflow(params: any): Promise<any> {
    const workflowId = `workflow_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const workflow = {
      id: workflowId,
      name: params.name ?? 'Unnamed Workflow',
      agents: params.agents ?? ['director'],
      status: 'running',
      steps: params.steps ?? [],
      current_step: 0,
      context: params.context ?? {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.activeWorkflows.set(workflowId, workflow);
    return workflow;
  }

  private async getWorkflow(params: any): Promise<any> {
    const workflow = this.activeWorkflows.get(params.workflow_id);
    if (!workflow) {
      throw new Error(`Workflow not found: ${params.workflow_id}`);
    }
    return workflow;
  }

  setAgentResponse(agent: string, message: string, response: string): void {
    this.agentResponses.set(`${agent}:${message}`, response);
  }

  getWorkflows(): Map<string, any> {
    return new Map(this.activeWorkflows);
  }

  reset(): void {
    this.activeWorkflows.clear();
    this.agentResponses.clear();
  }
}

// ============================================================================
// Bazaar Worker Mock
// ============================================================================

export class MockBazaarWorker implements MockWorker {
  private creations = new Map<string, any>();
  private feedback = new Map<string, any>();
  private forks = new Map<string, any>();

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'browse':
        return this.browseCreations(request.params);
      case 'get':
        return this.getCreation(request.params);
      case 'create':
        return this.createCreation(request.params);
      case 'fork':
        return this.forkCreation(request.params);
      case 'feedback':
        return this.addFeedback(request.params);
      case 'merge_request':
        return this.createMergeRequest(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async browseCreations(params: any): Promise<any> {
    const { type, quality, limit = 20, offset = 0, sort = 'created' } = params;

    let creations = Array.from(this.creations.values()).filter(c => c.is_public !== false);

    if (type) {
      creations = creations.filter(c => c.type === type);
    }
    if (quality !== undefined) {
      creations = creations.filter(c => c.quality >= quality);
    }

    // Sort
    const sortKey = sort === 'likes' ? 'likes_count' :
                    sort === 'downloads' ? 'downloads_count' :
                    sort === 'quality' ? 'quality' : 'created_at';

    creations.sort((a, b) => {
      if (sortKey === 'created_at') {
        return new Date(b[sortKey]).getTime() - new Date(a[sortKey]).getTime();
      }
      return (b[sortKey] ?? 0) - (a[sortKey] ?? 0);
    });

    return {
      creations: creations.slice(offset, offset + limit),
      total: creations.length,
    };
  }

  private async getCreation(params: any): Promise<any> {
    const creation = this.creations.get(params.id);
    if (!creation) {
      throw new Error(`Creation not found: ${params.id}`);
    }
    return creation;
  }

  private async createCreation(params: any): Promise<any> {
    const creationId = `creation_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const creation = {
      id: creationId,
      author_id: params.author_id ?? 'test_user',
      title: params.title ?? 'Untitled Creation',
      description: params.description,
      type: params.type ?? 'simulation',
      quality: params.quality ?? 1,
      is_public: params.is_public ?? true,
      forks_count: 0,
      likes_count: 0,
      comments_count: 0,
      downloads_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      millfile: params.millfile,
      storage_path: params.storage_path,
    };

    this.creations.set(creationId, creation);
    return creation;
  }

  private async forkCreation(params: any): Promise<any> {
    const parent = this.creations.get(params.parent_id);
    if (!parent) {
      throw new Error(`Creation not found: ${params.parent_id}`);
    }

    // Check if already forked
    const existingFork = Array.from(this.forks.values()).find(
      f => f.parent_id === params.parent_id && f.forker_id === params.forker_id
    );

    if (existingFork) {
      return this.creations.get(existingFork.child_id);
    }

    const fork = await this.createCreation({
      author_id: params.forker_id,
      title: params.title ?? `${parent.title} (fork)`,
      description: parent.description,
      type: parent.type,
      millfile: parent.millfile,
      storage_path: parent.storage_path,
    });

    const forkId = `fork_${Date.now()}`;
    this.forks.set(forkId, {
      id: forkId,
      parent_id: params.parent_id,
      child_id: fork.id,
      forker_id: params.forker_id,
      merged: false,
      created_at: new Date().toISOString(),
    });

    // Update parent's fork count
    parent.forks_count = (parent.forks_count ?? 0) + 1;

    return fork;
  }

  private async addFeedback(params: any): Promise<any> {
    const feedbackId = `feedback_${Date.now()}`;
    const feedback = {
      id: feedbackId,
      creation_id: params.creation_id,
      user_id: params.user_id ?? 'test_user',
      type: params.type ?? 'like',
      content: params.content,
      grain_tokens: params.type === 'verification' ? 5 : params.type === 'comment' ? 2 : 1,
      created_at: new Date().toISOString(),
    };

    // Check for duplicate
    const existing = Array.from(this.feedback.values()).find(
      f => f.creation_id === params.creation_id &&
           f.user_id === feedback.user_id &&
           f.type === feedback.type
    );

    if (existing) {
      throw new Error('Feedback already exists');
    }

    this.feedback.set(feedbackId, feedback);

    // Update creation counters
    const creation = this.creations.get(params.creation_id);
    if (creation) {
      if (feedback.type === 'like') {
        creation.likes_count = (creation.likes_count ?? 0) + 1;
      } else if (feedback.type === 'comment') {
        creation.comments_count = (creation.comments_count ?? 0) + 1;
      }
    }

    return feedback;
  }

  private async createMergeRequest(params: any): Promise<any> {
    const mrId = `mr_${Date.now()}`;
    const mergeRequest = {
      id: mrId,
      fork_id: params.fork_id,
      status: 'pending',
      title: params.title,
      description: params.description,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Update fork
    const fork = this.forks.get(params.fork_id);
    if (fork) {
      fork.merge_requested_at = new Date().toISOString();
    }

    return mergeRequest;
  }

  getCreations(): Map<string, any> {
    return new Map(this.creations);
  }

  getFeedback(): Map<string, any> {
    return new Map(this.feedback);
  }

  getForks(): Map<string, any> {
    return new Map(this.forks);
  }

  reset(): void {
    this.creations.clear();
    this.feedback.clear();
    this.forks.clear();
  }
}

// ============================================================================
// Asset Worker Mock
// ============================================================================

export class MockAssetWorker implements MockWorker {
  private assets = new Map<string, { data: ArrayBuffer; type: string; metadata: any }>();
  private generationCount = 0;

  async handle(request: WorkerRequest): Promise<any> {
    switch (request.method) {
      case 'generate':
        return this.generateAsset(request.params);
      case 'get':
        return this.getAsset(request.params);
      case 'list':
        return this.listAssets(request.params);
      case 'delete':
        return this.deleteAsset(request.params);
      default:
        throw new Error(`Unknown method: ${request.method}`);
    }
  }

  private async generateAsset(params: any): Promise<any> {
    const assetId = `asset_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.generationCount++;

    const type = params.type ?? 'image';
    let extension: string;
    let size: number;

    switch (type) {
      case 'image':
        extension = '.png';
        size = 1024 * (params.quality === 'high' ? 100 : params.quality === 'medium' ? 50 : 10);
        break;
      case '3d':
        extension = '.glb';
        size = 4096 * (params.quality === 'high' ? 10 : params.quality === 'medium' ? 5 : 1);
        break;
      case 'audio':
        extension = '.wav';
        size = 8192 * (params.quality === 'high' ? 10 : params.quality === 'medium' ? 5 : 1);
        break;
      default:
        throw new Error(`Unknown asset type: ${type}`);
    }

    const asset = {
      id: assetId,
      type: extension,
      import_path: `user://generated/${Date.now()}${extension}`,
      data: new ArrayBuffer(size),
      metadata: {
        prompt: params.prompt,
        quality: params.quality ?? 'medium',
        style: params.style,
        generated_at: new Date().toISOString(),
      },
    };

    this.assets.set(assetId, asset);
    return asset;
  }

  private async getAsset(params: any): Promise<any> {
    const asset = this.assets.get(params.asset_id);
    if (!asset) {
      throw new Error(`Asset not found: ${params.asset_id}`);
    }
    return asset;
  }

  private async listAssets(params: any): Promise<any[]> {
    const { type, limit = 20 } = params;
    let assets = Array.from(this.assets.entries()).map(([id, asset]) => ({ id, ...asset }));

    if (type) {
      const extension = type === 'image' ? '.png' : type === '3d' ? '.glb' : '.wav';
      assets = assets.filter(a => a.type === extension);
    }

    return assets.slice(0, limit);
  }

  private async deleteAsset(params: any): Promise<void> {
    this.assets.delete(params.asset_id);
  }

  getGenerationCount(): number {
    return this.generationCount;
  }

  getAssets(): Map<string, { data: ArrayBuffer; type: string; metadata: any }> {
    return new Map(this.assets);
  }

  reset(): void {
    this.assets.clear();
    this.generationCount = 0;
  }
}

// ============================================================================
// Export all
// ============================================================================

export const MockWorkers = {
  MockWorkerFactory,
  MockSessionWorker,
  MockEscalationWorker,
  MockMemoryWorker,
  MockAgentWorker,
  MockBazaarWorker,
  MockAssetWorker,
};
