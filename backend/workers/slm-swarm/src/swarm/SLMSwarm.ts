/**
 * SLM Swarm Orchestrator
 *
 * Manages swarms of Small Language Models with hypergraph topology
 * and consensus mechanisms for collective intelligence.
 */

import type {
  SLMAgent,
  SLMRequest,
  SLMResponse,
  SwarmConfig,
  SwarmQuery,
  SwarmResponse,
  SwarmStatus,
  ConsensusConfig,
  ConsensusResult,
  Vote,
  ChatMessage,
  SLMCapability,
  OptimizationWeights,
} from '../types.js';
import { ConsensusEngine } from '../consensus/ConsensusEngine.js';
import type { ConsensusOptions } from '../consensus/types.js';
import { HypergraphOrchestrator, createBuilder } from '../hypergraph/HypergraphOrchestrator.js';
import type { Hypergraph } from '../hypergraph/types.js';

// ============================================================================
// Default Configurations
// ============================================================================

const DEFAULT_CONSENSUS_CONFIG: ConsensusConfig = {
  type: 1 as any, // ConsensusType.WEIGHTED
  minAgreementRatio: 0.5,
  minConfidence: 0.6,
  maxRounds: 3,
  roundTimeout: 5000,
  adaptiveWeights: true,
  weightAdjustmentRate: 0.1,
  explainVotes: true,
  selectedSLMs: [],
};

// Map consensus type to strategy string
function consensusTypeToStrategy(type: any): string {
  const mapping: Record<number, string> = {
    0: 'majority-voting',       // MAJORITY
    1: 'weighted-voting',       // WEIGHTED
    2: 'confidence-weighted',   // CONFIDENCE_THRESHOLD
    3: 'weighted-voting',       // SUPER_MAJORITY
    4: 'weighted-voting',       // UNANIMITY
    5: 'weighted-voting',       // CASCADING
    6: 'weighted-voting',       // DEBATE
  };
  return mapping[type] || 'weighted-voting';
}

const DEFAULT_OPTIMIZATION_WEIGHTS: OptimizationWeights = {
  cost: 0.3,
  latency: 0.3,
  quality: 0.25,
  reliability: 0.15,
};

// ============================================================================
// SLM Registry
// ============================================================================

/**
 * Registry of available SLM agents
 */
export class SLMRegistry {
  private agents: Map<string, SLMAgent> = new Map();
  private hypergraphOrchestrator: HypergraphOrchestrator;

  constructor() {
    this.hypergraphOrchestrator = new HypergraphOrchestrator();
  }

  /**
   * Register an SLM agent
   */
  register(agent: SLMAgent): void {
    this.agents.set(agent.id, agent);
  }

  /**
   * Unregister an SLM agent
   */
  unregister(agentId: string): boolean {
    return this.agents.delete(agentId);
  }

  /**
   * Get an agent by ID
   */
  get(agentId: string): SLMAgent | undefined {
    return this.agents.get(agentId);
  }

  /**
   * Get all agents
   */
  getAll(): SLMAgent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Get agents by capability
   */
  getByCapability(capability: SLMCapability): SLMAgent[] {
    return this.getAll().filter(agent =>
      agent.capabilities.includes(capability) &&
      agent.status === 'online'
    );
  }

  /**
   * Get agents by provider
   */
  getByProvider(provider: string): SLMAgent[] {
    return this.getAll().filter(agent => agent.provider === provider);
  }

  /**
   * Get available (online) agents
   */
  getAvailable(): SLMAgent[] {
    return this.getAll().filter(agent => agent.status === 'online');
  }

  /**
   * Update agent status
   */
  updateStatus(agentId: string, status: SLMAgent['status']): boolean {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.status = status;
      agent.lastHealthCheck = Date.now();
      return true;
    }
    return false;
  }

  /**
   * Update agent weight (adaptive learning)
   */
  updateWeight(agentId: string, weight: number): boolean {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.currentWeight = Math.max(0, Math.min(1, weight));
      return true;
    }
    return false;
  }

  /**
   * Increment agent request count
   */
  incrementRequests(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.totalRequests++;
    }
  }

  /**
   * Update agent success rate
   */
  updateSuccessRate(agentId: string, success: boolean): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      const alpha = 0.1; // Smoothing factor
      const newRate = success ? 1 : 0;
      agent.successRate = alpha * newRate + (1 - alpha) * agent.successRate;
    }
  }

  /**
   * Get hypergraph orchestrator
   */
  getHypergraphOrchestrator(): HypergraphOrchestrator {
    return this.hypergraphOrchestrator;
  }
}

// ============================================================================
// SLM Executor
// ============================================================================

/**
 * Executes requests against SLM agents
 */
export class SLMExecutor {
  private registry: SLMRegistry;

  constructor(registry: SLMRegistry) {
    this.registry = registry;
  }

  /**
   * Execute a request on a single agent
   */
  async executeOnAgent(request: SLMRequest, agent: SLMAgent): Promise<SLMResponse> {
    const startTime = Date.now();

    try {
      // Update agent state
      agent.activeRequests++;
      this.registry.incrementRequests(agent.id);

      // Call the agent's API
      const result = await this.callAgent(agent, request);

      const latency = Date.now() - startTime;

      // Update success rate
      this.registry.updateSuccessRate(agent.id, true);

      return {
        requestId: request.id,
        agentId: agent.id,
        content: result.content,
        raw: result.raw,
        tokenUsage: result.tokenUsage,
        confidence: result.confidence ?? 0.8,
        latency,
        success: true,
        timestamp: Date.now(),
        finishReason: result.finishReason || 'stop',
      };
    } catch (error) {
      const latency = Date.now() - startTime;

      // Update success rate
      this.registry.updateSuccessRate(agent.id, false);

      return {
        requestId: request.id,
        agentId: agent.id,
        content: '',
        tokenUsage: { prompt: 0, completion: 0, total: 0 },
        confidence: 0,
        latency,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      };
    } finally {
      agent.activeRequests--;
    }
  }

  /**
   * Execute request on multiple agents in parallel
   */
  async executeOnMultiple(
    request: SLMRequest,
    agents: SLMAgent[],
    maxParallel?: number
  ): Promise<SLMResponse[]> {
    // Filter available agents
    const availableAgents = agents.filter(
      a => a.status === 'online' && a.activeRequests < a.maxConcurrent
    );

    if (availableAgents.length === 0) {
      return [];
    }

    // Limit parallelism if specified
    const agentsToUse = maxParallel
      ? availableAgents.slice(0, maxParallel)
      : availableAgents;

    // Execute in parallel
    const promises = agentsToUse.map(agent => this.executeOnAgent(request, agent));
    return Promise.all(promises);
  }

  /**
   * Call the actual agent API
   */
  private async callAgent(agent: SLMAgent, request: SLMRequest): Promise<{
    content: string;
    tokenUsage: { prompt: number; completion: number; total: number };
    confidence?: number;
    raw?: unknown;
    finishReason?: string;
  }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (agent.auth) {
      if (agent.auth.type === 'bearer') {
        headers['Authorization'] = `Bearer ${agent.auth.token}`;
      }
    }

    // Build request body based on provider
    let body: unknown;

    switch (agent.provider) {
      case 'ollama':
        body = {
          model: agent.model,
          prompt: request.prompt,
          system: request.systemPrompt,
          stream: false,
          options: {
            temperature: request.temperature ?? agent.parameters.temperature ?? 0.7,
            num_predict: request.maxTokens ?? agent.parameters.maxTokens ?? 512,
          },
        };
        break;

      case 'cloudflare':
      case 'huggingface':
      case 'together':
        body = {
          model: agent.model,
          messages: request.messages || [
            { role: 'system', content: request.systemPrompt || '' },
            { role: 'user', content: request.prompt },
          ],
          temperature: request.temperature ?? agent.parameters.temperature ?? 0.7,
          max_tokens: request.maxTokens ?? agent.parameters.maxTokens ?? 512,
        };
        break;

      default:
        body = {
          model: agent.model,
          prompt: request.prompt,
          temperature: request.temperature ?? 0.7,
          max_tokens: request.maxTokens ?? 512,
        };
    }

    const response = await fetch(agent.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Agent ${agent.id} returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // Parse response based on provider
    return this.parseResponse(agent.provider, data);
  }

  /**
   * Parse agent response based on provider
   */
  private parseResponse(provider: string, data: unknown): {
    content: string;
    tokenUsage: { prompt: number; completion: number; total: number };
    confidence?: number;
    raw?: unknown;
    finishReason?: string;
  } {
    const raw = data;

    if (typeof data !== 'object' || data === null) {
      return {
        content: String(data ?? ''),
        tokenUsage: { prompt: 0, completion: 0, total: 0 },
        raw,
      };
    }

    const d = data as Record<string, unknown>;

    switch (provider) {
      case 'ollama':
        return {
          content: String(d.response ?? d.message?.content ?? ''),
          tokenUsage: {
            prompt: Number(d.prompt_eval_count ?? 0),
            completion: Number(d.eval_count ?? 0),
            total: Number(d.prompt_eval_count ?? 0) + Number(d.eval_count ?? 0),
          },
          raw,
          finishReason: d.done ? 'stop' : 'length',
        };

      case 'cloudflare':
      case 'huggingface':
      case 'together':
        const message = d.choices?.[0]?.message;
        const usage = d.usage;
        return {
          content: String(message?.content ?? d.output ?? ''),
          tokenUsage: {
            prompt: Number(usage?.prompt_tokens ?? 0),
            completion: Number(usage?.completion_tokens ?? 0),
            total: Number(usage?.total_tokens ?? 0),
          },
          raw,
          finishReason: d.choices?.[0]?.finish_reason as string || 'stop',
        };

      default:
        return {
          content: String(d.text ?? d.content ?? d.output ?? ''),
          tokenUsage: { prompt: 0, completion: 0, total: 0 },
          raw,
        };
    }
  }
}

// ============================================================================
// Swarm Orchestrator
// ============================================================================

/**
 * Main swarm orchestrator for managing SLM swarms
 */
export class SLMSwarm {
  private registry: SLMRegistry;
  private executor: SLMExecutor;
  private consensusEngine: ConsensusEngine;
  private swarms: Map<string, SwarmConfig> = new Map();
  private queryHistory: Map<string, SwarmResponse[]> = new Map();

  constructor() {
    this.registry = new SLMRegistry();
    this.executor = new SLMExecutor(this.registry);
    this.consensusEngine = new ConsensusEngine();
  }

  // ========================================================================
  // Registry Management
  // ========================================================================

  /**
   * Register an SLM agent
   */
  registerAgent(agent: SLMAgent): void {
    this.registry.register(agent);
  }

  /**
   * Unregister an SLM agent
   */
  unregisterAgent(agentId: string): boolean {
    // Remove from any swarms
    for (const swarm of this.swarms.values()) {
      const idx = swarm.agentIds.indexOf(agentId);
      if (idx !== -1) {
        swarm.agentIds.splice(idx, 1);
      }
    }

    return this.registry.unregister(agentId);
  }

  /**
   * Get all registered agents
   */
  getAgents(): SLMAgent[] {
    return this.registry.getAll();
  }

  /**
   * Get an agent by ID
   */
  getAgent(agentId: string): SLMAgent | undefined {
    return this.registry.get(agentId);
  }

  // ========================================================================
  // Swarm Management
  // ========================================================================

  /**
   * Create a new swarm
   */
  createSwarm(config: Partial<SwarmConfig> & { name: string; agentIds: string[] }): SwarmConfig {
    const id = config.id || `swarm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const swarm: SwarmConfig = {
      id,
      name: config.name,
      description: config.description,
      agentIds: config.agentIds.filter(id => this.registry.get(id)),
      consensus: { ...DEFAULT_CONSENSUS_CONFIG, ...config.consensus },
      optimization: { ...DEFAULT_OPTIMIZATION_WEIGHTS, ...config.optimization },
      maxParallelAgents: config.maxParallelAgents ?? 5,
      requestTimeout: config.requestTimeout ?? 30000,
      adaptiveWeights: config.adaptiveWeights ?? true,
      enableCache: config.enableCache ?? true,
      cacheTTL: config.cacheTTL ?? 300,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.swarms.set(swarm.id, swarm);

    // Create hypergraph for this swarm
    this.createSwarmHypergraph(swarm);

    return swarm;
  }

  /**
   * Get a swarm by ID
   */
  getSwarm(swarmId: string): SwarmConfig | undefined {
    return this.swarms.get(swarmId);
  }

  /**
   * Get all swarms
   */
  getSwarms(): SwarmConfig[] {
    return Array.from(this.swarms.values());
  }

  /**
   * Update a swarm
   */
  updateSwarm(swarmId: string, updates: Partial<SwarmConfig>): boolean {
    const swarm = this.swarms.get(swarmId);
    if (!swarm) return false;

    Object.assign(swarm, updates);
    swarm.updatedAt = Date.now();
    return true;
  }

  /**
   * Delete a swarm
   */
  deleteSwarm(swarmId: string): boolean {
    return this.swarms.delete(swarmId);
  }

  /**
   * Get swarm status
   */
  getSwarmStatus(swarmId: string): SwarmStatus | null {
    const swarm = this.swarms.get(swarmId);
    if (!swarm) return null;

    const agentStatuses: Record<string, any> = {};
    let activeAgents = 0;
    let totalQueries = 0;
    let totalCost = 0;
    let totalLatency = 0;
    let successCount = 0;

    for (const agentId of swarm.agentIds) {
      const agent = this.registry.get(agentId);
      if (agent) {
        agentStatuses[agentId] = {
          agentId: agent.id,
          weight: agent.currentWeight,
          activeRequests: agent.activeRequests,
          totalRequests: agent.totalRequests,
          successRate: agent.successRate,
          avgLatency: agent.avgLatency,
          status: agent.status,
        };

        if (agent.status === 'online') {
          activeAgents++;
        }

        totalQueries += agent.totalRequests;
        totalCost += agent.totalRequests * agent.costPerMillionTokens / 1_000_000;
        totalLatency += agent.avgLatency * agent.totalRequests;
        successCount += agent.successRate * agent.totalRequests;
      }
    }

    const history = this.queryHistory.get(swarmId) || [];

    return {
      swarmId,
      agentCount: swarm.agentIds.length,
      activeAgents,
      totalQueries: history.reduce((sum, r) => sum + 1, 0),
      queriesInProgress: 0, // Would need tracking
      avgLatency: history.length > 0
        ? history.reduce((sum, r) => sum + r.totalLatency, 0) / history.length
        : 0,
      successRate: history.length > 0
        ? history.filter(r => r.success).length / history.length
        : 0,
      totalCost,
      agentStatuses,
      timestamp: Date.now(),
    };
  }

  // ========================================================================
  // Query Execution
  // ========================================================================

  /**
   * Query a swarm with consensus
   */
  async query(query: SwarmQuery): Promise<SwarmResponse> {
    const swarm = this.swarms.get(query.swarmId);
    if (!swarm) {
      return {
        queryId: `query_${Date.now()}`,
        swarmId: query.swarmId,
        consensus: {
          content: '',
          confidence: 0,
          participantCount: 0,
          agreementCount: 0,
          agreementRatio: 0,
          votes: [],
          consensusType: swarm?.consensus.type || 1,
          success: false,
          rounds: 0,
          error: `Swarm not found: ${query.swarmId}`,
          costBreakdown: { totalCost: 0, costByAgent: {} },
        },
        responses: [],
        totalLatency: 0,
        totalCost: 0,
        timestamp: Date.now(),
        success: false,
        error: `Swarm not found: ${query.swarmId}`,
      };
    }

    const queryId = `query_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    // Build request
    const request: SLMRequest = {
      id: queryId,
      prompt: query.query,
      systemPrompt: query.systemPrompt,
      messages: query.messages,
      requiredCapabilities: query.requiredCapabilities,
      temperature: 0.7,
      priority: query.priority ?? 'normal',
      timeout: query.timeout ?? swarm.requestTimeout,
      timestamp: Date.now(),
      sessionId: query.sessionId,
    };

    // Select agents
    let agents = this.selectAgents(swarm, query);
    if (query.maxAgents && agents.length > query.maxAgents) {
      agents = agents.slice(0, query.maxAgents);
    }

    // Execute on agents
    const responses = await this.executor.executeOnMultiple(
      request,
      agents,
      swarm.maxParallelAgents
    );

    // Build votes from responses (convert to ConsensusEngine format)
    const consensusResponses = responses
      .filter(r => r.success)
      .map(r => ({
        id: r.agentId,
        model: this.registry.get(r.agentId)?.model || 'unknown',
        content: r.content,
        confidence: r.confidence,
        metadata: {
          latency: r.latency,
          tokenUsage: r.tokenUsage,
        },
      }));

    // Apply consensus using ConsensusEngine
    const consensusConfig = query.consensus
      ? { ...swarm.consensus, ...query.consensus }
      : swarm.consensus;

    const strategy = consensusTypeToStrategy(consensusConfig.type);

    const consensusOptions: ConsensusOptions = {
      strategy,
      tieBreakMethod: 'confidence',
      modelQualities: agents.map(a => ({ model: a.model, quality: a.currentWeight })),
    };

    const engineResult = await this.consensusEngine.aggregate(
      consensusResponses,
      consensusOptions
    );

    // Convert ConsensusEngine result to SwarmResponse format
    const consensus: ConsensusResult = {
      content: engineResult.choice,
      confidence: engineResult.confidence,
      participantCount: engineResult.totalResponses,
      agreementCount: engineResult.agreementCount,
      agreementRatio: engineResult.agreementRatio,
      votes: responses
        .filter(r => r.success)
        .map(r => ({
          agentId: r.agentId,
          content: r.content,
          rawResponse: r.content,
          confidence: r.confidence,
          reasoning: '',
          timestamp: r.timestamp,
          latency: r.latency,
          tokenUsage: r.tokenUsage,
        })),
      consensusType: consensusConfig.type,
      success: true,
      rounds: 1,
      costBreakdown: {
        totalCost: 0,
        costByAgent: {},
      },
    };

    const totalLatency = Date.now() - startTime;
    const totalCost = responses.reduce(
      (sum, r) => sum + (r.tokenUsage.total / 1_000_000) *
        (this.registry.get(r.agentId)?.costPerMillionTokens || 0),
      0
    );

    const result: SwarmResponse = {
      queryId,
      swarmId: query.swarmId,
      consensus,
      responses,
      totalLatency,
      totalCost,
      timestamp: Date.now(),
      success: consensus.success,
      error: consensus.error,
    };

    // Store in history
    if (!this.queryHistory.has(query.swarmId)) {
      this.queryHistory.set(query.swarmId, []);
    }
    this.queryHistory.get(query.swarmId)!.push(result);

    // Update agent weights if adaptive
    if (swarm.adaptiveWeights) {
      this.updateAgentWeights(swarm, consensus.votes, consensus);
    }

    return result;
  }

  /**
   * Select agents for a query
   */
  private selectAgents(swarm: SwarmConfig, query: SwarmQuery): SLMAgent[] {
    let agents = swarm.agentIds
      .map(id => this.registry.get(id))
      .filter((a): a is SLMAgent => a !== undefined && a.status === 'online');

    // Filter by capabilities if specified
    if (query.requiredCapabilities && query.requiredCapabilities.length > 0) {
      agents = agents.filter(agent =>
        query.requiredCapabilities!.some(cap => agent.capabilities.includes(cap))
      );
    }

    // Sort by current weight (highest first)
    agents.sort((a, b) => b.currentWeight - a.currentWeight);

    return agents;
  }

  /**
   * Update agent weights based on consensus results
   */
  private updateAgentWeights(
    swarm: SwarmConfig,
    votes: Vote[],
    consensus: ConsensusResult
  ): void {
    const adjustmentRate = swarm.consensus.weightAdjustmentRate;

    // Find which agents aligned with consensus
    for (const vote of votes) {
      const agent = this.registry.get(vote.agentId);
      if (!agent) continue;

      const aligned = this.isAlignedWithConsensus(vote.content, consensus.content);

      if (aligned) {
        agent.currentWeight = Math.min(1, agent.currentWeight + adjustmentRate * 0.1);
      } else {
        agent.currentWeight = Math.max(0.01, agent.currentWeight - adjustmentRate * 0.05);
      }
    }
  }

  /**
   * Check if a vote aligns with consensus (simple similarity check)
   */
  private isAlignedWithConsensus(voteContent: string, consensusContent: string): boolean {
    // Simple word overlap similarity
    const voteWords = new Set(voteContent.toLowerCase().split(/\s+/));
    const consensusWords = new Set(consensusContent.toLowerCase().split(/\s+/));

    let overlap = 0;
    for (const word of voteWords) {
      if (consensusWords.has(word)) {
        overlap++;
      }
    }

    const similarity = overlap / Math.max(voteWords.size, 1);
    return similarity > 0.3; // 30% similarity threshold
  }

  // ========================================================================
  // Hypergraph Integration
  // ========================================================================

  /**
   * Create hypergraph for a swarm
   */
  private createSwarmHypergraph(swarm: SwarmConfig): Hypergraph {
    const builder = createBuilder(swarm.id, `${swarm.name} Graph`);

    // Create input node
    const inputNode = builder.addInputNode('input');

    // Create agent nodes
    const agentNodes: string[] = [];
    for (const agentId of swarm.agentIds) {
      const agent = this.registry.get(agentId);
      if (agent) {
        const nodeId = builder.addAgentNode(agentId, agent.name, agent);
        agentNodes.push(nodeId);
      }
    }

    // Create consensus node
    const consensusNode = builder.addConsensusNode('consensus');

    // Create output node
    const outputNode = builder.addOutputNode('output');

    // Connect input to agents (broadcast)
    builder.addBroadcastEdge(inputNode, agentNodes, 'distribute');

    // Connect agents to consensus (merge)
    builder.addMergeEdge(agentNodes, consensusNode, 'collect');

    // Connect consensus to output
    builder.addSequentialEdge(consensusNode, outputNode, 'output');

    // Build and register
    const graph = builder.build();
    this.registry.getHypergraphOrchestrator().registerGraph(graph);

    return graph;
  }

  /**
   * Get swarm hypergraph
   */
  getSwarmHypergraph(swarmId: string): any {
    return this.registry.getHypergraphOrchestrator().getGraph(swarmId);
  }

  // ========================================================================
  // Health & Monitoring
  // ========================================================================

  /**
   * Health check for all agents
   */
  async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const agent of this.registry.getAll()) {
      try {
        // Simple health check - try to reach the endpoint
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(agent.endpoint, {
          method: 'HEAD',
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const isHealthy = response.ok || response.status < 500;
        this.registry.updateStatus(agent.id, isHealthy ? 'online' : 'degraded');
        results[agent.id] = isHealthy;
      } catch {
        this.registry.updateStatus(agent.id, 'offline');
        results[agent.id] = false;
      }
    }

    return results;
  }

  /**
   * Get query history for a swarm
   */
  getQueryHistory(swarmId: string, limit: number = 100): SwarmResponse[] {
    const history = this.queryHistory.get(swarmId) || [];
    return history.slice(-limit);
  }

  /**
   * Clear query history for a swarm
   */
  clearQueryHistory(swarmId: string): void {
    this.queryHistory.delete(swarmId);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new SLM swarm instance
 */
export function createSwarm(): SLMSwarm {
  return new SLMSwarm();
}

/**
 * Default singleton instance
 */
export const slmSwarm = new SLMSwarm();
