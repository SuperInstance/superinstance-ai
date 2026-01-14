/**
 * Biological Swarm Intelligence for Multi-Agent Orchestration
 *
 * Implements nature-inspired swarm intelligence patterns for coordinating
 * multiple AI agents in complex task scenarios.
 *
 * Inspired by:
 * - Ant colony optimization (stigmergy, pheromone trails)
 * - Bee swarm behavior (quorum sensing, waggle dance)
 * - Bird flocking (separation, alignment, cohesion)
 * - Wolf pack hunting (role specialization, coordinated attack)
 *
 * Features:
 * - Emergent intelligence through simple agent behaviors
 * - Self-organizing task allocation
 * - Adaptive team composition
 * - Collective decision making
 * - Scalable to 1000+ agents
 */

import type { Env } from '../types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface SwarmConfig {
  // Population
  min_agents: number;
  max_agents: number;
  optimal_team_size: number;

  // Behavior
  communication_radius: number;
  exploration_bias: number;
  exploitation_bias: number;
  learning_rate: number;

  // Swarm patterns
  enable_stigmergy: boolean;
  enable_quorum_sensing: boolean;
  enable_flocking: boolean;
  enable_role_specialization: boolean;

  // Convergence
  convergence_threshold: number;
  max_iterations: number;
  timeout_ms: number;
}

export interface Agent {
  id: string;
  type: AgentType;
  state: AgentState;
  capabilities: AgentCapabilities;
  memory: AgentMemory;
  connections: Set<string>; // Connected agents
  position?: [number, number, number]; // In solution space
  fitness?: number;
  role?: AgentRole;
}

export type AgentType =
  | 'explorer'
  | 'exploiter'
  | 'specialist'
  | 'generalist'
  | 'coordinator'
  | 'evaluator';

export interface AgentState {
  status: 'idle' | 'active' | 'waiting' | 'completed' | 'failed';
  current_task?: string;
  energy: number; // 0-100
  experience: number; // Accumulated over time
  last_communication: number;
  messages_sent: number;
  messages_received: number;
}

export interface AgentCapabilities {
  // Task capabilities
  can_code: boolean;
  can_design: boolean;
  can_test: boolean;
  can_analyze: boolean;
  can_learn: boolean;

  // Skill levels (0-1)
  coding_skill: number;
  design_skill: number;
  testing_skill: number;
  analysis_skill: number;
  communication_skill: number;

  // Specializations
  domains: string[]; // e.g., ['godot', 'web', 'ai']
  languages: string[]; // e.g., ['gdscript', 'typescript', 'python']
}

export interface AgentMemory {
  // Short-term: current task context
  working_memory: Map<string, unknown>;

  // Medium-term: recent experiences
  episodic_memory: Experience[];

  // Long-term: learned patterns
  semantic_memory: Map<string, number>; // Pattern -> confidence

  // Shared knowledge
  pheromone_trails: PheromoneTrail[];
  communicated_results: Map<string, TaskResult>;
}

export interface Experience {
  task_id: string;
  task_type: string;
  success: boolean;
  duration: number;
  quality: number;
  lessons_learned: string[];
  timestamp: number;
}

export interface PheromoneTrail {
  path: string[];
  strength: number; // 0-1
  last_updated: number;
  type: 'success' | 'failure' | 'discovery';
}

export interface TaskResult {
  task_id: string;
  agent_id: string;
  result: unknown;
  quality: number;
  confidence: number;
  timestamp: number;
}

export type AgentRole =
  | 'scout' // Explore new solutions
  | 'worker' // Execute known solutions
  | 'soldier' // Defend against errors
  | 'nurse' // Fix and heal code
  | 'queen' // Coordinate and delegate
  | 'drone' // Support and communicate
  | 'forager' // Search external resources
  | 'builder' // Construct solutions;

// ============================================================================
// Swarm Intelligence System
// ============================================================================

export class SwarmIntelligence {
  private config: SwarmConfig;
  private agents: Map<string, Agent> = new Map();
  private env?: Env;

  // Swarm state
  private task_queue: Task[] = [];
  private active_tasks: Map<string, Task> = new Map();
  private completed_tasks: Map<string, TaskResult> = new Map();

  // Pheromone grid for stigmergy
  private pheromone_grid: Map<string, number> = new Map();

  // Quorum sensing
  private quorum_threshold = 0.6; // 60% agreement needed
  private current_decisions: Map<string, DecisionVote> = new Map();

  // Flocking parameters
  private separation_weight = 1.5;
  private alignment_weight = 1.0;
  private cohesion_weight = 1.0;

  constructor(config: Partial<SwarmConfig> = {}, env?: Env) {
    this.config = {
      min_agents: config.min_agents ?? 5,
      max_agents: config.max_agents ?? 100,
      optimal_team_size: config.optimal_team_size ?? 10,
      communication_radius: config.communication_radius ?? 3,
      exploration_bias: config.exploration_bias ?? 0.3,
      exploitation_bias: config.exploitation_bias ?? 0.7,
      learning_rate: config.learning_rate ?? 0.1,
      enable_stigmergy: config.enable_stigmergy ?? true,
      enable_quorum_sensing: config.enable_quorum_sensing ?? true,
      enable_flocking: config.enable_flocking ?? true,
      enable_role_specialization: config.enable_role_specialization ?? true,
      convergence_threshold: config.convergence_threshold ?? 0.95,
      max_iterations: config.max_iterations ?? 100,
      timeout_ms: config.timeout_ms ?? 30000,
    };
    this.env = env;
  }

  // ========================================================================
  // Agent Management
  // ========================================================================

  /**
   * Add agent to swarm
   */
  addAgent(agent: Agent): void {
    this.agents.set(agent.id, agent);
    console.log(`[Swarm] Agent added: ${agent.id} (${agent.type})`);
  }

  /**
   * Remove agent from swarm
   */
  removeAgent(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      // Clean up connections
      for (const otherId of agent.connections) {
        const other = this.agents.get(otherId);
        if (other) {
          other.connections.delete(agentId);
        }
      }
    }
    this.agents.delete(agentId);
    console.log(`[Swarm] Agent removed: ${agentId}`);
  }

  /**
   * Get agent by ID
   */
  getAgent(agentId: string): Agent | undefined {
    return this.agents.get(agentId);
  }

  /**
   * Get all agents
   */
  getAgents(): Agent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Get agents by type
   */
  getAgentsByType(type: AgentType): Agent[] {
    return Array.from(this.agents.values()).filter(a => a.type === type);
  }

  /**
   * Get agents by role
   */
  getAgentsByRole(role: AgentRole): Agent[] {
    return Array.from(this.agents.values()).filter(a => a.role === role);
  }

  // ========================================================================
  // Task Execution
  // ========================================================================

  /**
   * Submit task to swarm
   */
  async submitTask(task: Task): Promise<TaskResult> {
    this.task_queue.push(task);

    // Assign task if agents available
    if (this.task_queue.length > 0) {
      this.assignTasks();
    }

    // Wait for completion
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const result = this.completed_tasks.get(task.id);
        if (result) {
          clearInterval(checkInterval);
          resolve(result);
        }
      }, 100);

      // Timeout
      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('Task timeout'));
      }, this.config.timeout_ms);
    });
  }

  /**
   * Assign tasks to agents
   */
  private assignTasks(): void {
    // Get available agents
    const availableAgents = Array.from(this.agents.values())
      .filter(a => a.state.status === 'idle');

    if (availableAgents.length === 0 || this.task_queue.length === 0) {
      return;
    }

    // Sort tasks by priority
    const sortedTasks = [...this.task_queue].sort((a, b) => b.priority - a.priority);

    // Assign tasks using swarm intelligence
    for (const task of sortedTasks) {
      if (availableAgents.length === 0) break;

      // Select best team for task
      const team = this.selectTeamForTask(task, availableAgents);

      if (team.length > 0) {
        // Assign task to team
        this.executeTaskWithTeam(task, team);

        // Remove from queue
        const index = this.task_queue.indexOf(task);
        if (index > -1) {
          this.task_queue.splice(index, 1);
        }

        // Mark agents as busy
        for (const agent of team) {
          const idx = availableAgents.indexOf(agent);
          if (idx > -1) {
            availableAgents.splice(idx, 1);
          }
        }
      }
    }
  }

  /**
   * Select optimal team for task
   */
  private selectTeamForTask(task: Task, availableAgents: Agent[]): Agent[] {
    const teamSize = Math.min(
      task.complexity === 'simple' ? 1 : task.complexity === 'medium' ? 3 : 5,
      this.config.optimal_team_size,
      availableAgents.length
    );

    // Score agents for this task
    const scored = availableAgents.map(agent => ({
      agent,
      score: this.scoreAgentForTask(agent, task),
    }));

    // Sort by score
    scored.sort((a, b) => b.score - a.score);

    // Select top agents with role diversity
    const team: Agent[] = [];
    const usedRoles = new Set<AgentRole>();

    for (const { agent } of scored) {
      if (team.length >= teamSize) break;

      // Prefer role diversity
      if (agent.role && !usedRoles.has(agent.role)) {
        team.push(agent);
        usedRoles.add(agent.role);
      } else if (team.length < teamSize / 2) {
        // Fill with specialists
        team.push(agent);
      }
    }

    return team;
  }

  /**
   * Score agent for task suitability
   */
  private scoreAgentForTask(agent: Agent, task: Task): number {
    let score = 0;

    // Capability matching
    if (task.requires_coding && agent.capabilities.can_code) {
      score += agent.capabilities.coding_skill * 0.3;
    }
    if (task.requires_design && agent.capabilities.can_design) {
      score += agent.capabilities.design_skill * 0.2;
    }
    if (task.requires_testing && agent.capabilities.can_test) {
      score += agent.capabilities.testing_skill * 0.1;
    }
    if (task.requires_analysis && agent.capabilities.can_analyze) {
      score += agent.capabilities.analysis_skill * 0.2;
    }

    // Domain expertise
    for (const domain of agent.capabilities.domains) {
      if (task.domains.includes(domain)) {
        score += 0.1;
      }
    }

    // Experience with similar tasks
    const similarExperience = agent.memory.episodic_memory.filter(
      e => e.task_type === task.type && e.success
    );
    score += similarExperience.length * 0.05;

    // Energy level (prefer rested agents)
    score += (agent.state.energy / 100) * 0.05;

    return Math.min(score, 1.0);
  }

  /**
   * Execute task with team
   */
  private async executeTaskWithTeam(task: Task, team: Agent[]): Promise<void> {
    // Mark agents as active
    for (const agent of team) {
      agent.state.status = 'active';
      agent.state.current_task = task.id;
    }

    this.active_tasks.set(task.id, task);

    // Determine team roles
    this.assignTeamRoles(team, task);

    // Execute using swarm patterns
    const result = await this.executeWithSwarmPatterns(task, team);

    // Mark agents as idle
    for (const agent of team) {
      agent.state.status = 'idle';
      agent.state.current_task = undefined;

      // Update experience
      agent.memory.episodic_memory.push({
        task_id: task.id,
        task_type: task.type,
        success: result.quality > 0.7,
        duration: result.duration,
        quality: result.quality,
        lessons_learned: [],
        timestamp: Date.now(),
      });
    }

    // Store result
    this.completed_tasks.set(task.id, result);
    this.active_tasks.delete(task.id);

    // Update pheromones
    if (this.config.enable_stigmergy) {
      this.updatePheromones(task, result);
    }
  }

  /**
   * Assign roles to team members
   */
  private assignTeamRoles(team: Agent[], task: Task): void {
    if (!this.config.enable_role_specialization) return;

    // Assign queen/coordinator (most experienced)
    const coordinator = team.reduce((best, agent) =>
      agent.state.experience > best.state.experience ? agent : best
    );
    coordinator.role = 'queen';

    // Assign scouts (explorers)
    const scouts = team.filter(a => a.type === 'explorer').slice(0, 2);
    for (const scout of scouts) {
      scout.role = 'scout';
    }

    // Assign workers (exploiters)
    const workers = team.filter(a => a.type === 'exploiter').slice(0, 3);
    for (const worker of workers) {
      worker.role = 'worker';
    }

    // Assign specialists based on task
    if (task.requires_coding) {
      const coders = team.filter(a => a.capabilities.can_code).slice(0, 2);
      for (const coder of coders) {
        coder.role = 'builder';
      }
    }

    if (task.requires_testing) {
      const testers = team.filter(a => a.capabilities.can_test).slice(0, 1);
      for (const tester of testers) {
        tester.role = 'soldier';
      }
    }
  }

  /**
   * Execute task using swarm intelligence patterns
   */
  private async executeWithSwarmPatterns(task: Task, team: Agent[]): Promise<TaskResult> {
    const startTime = Date.now();

    // Phase 1: Exploration (scouts search for solutions)
    const explorationResults = await this.explorationPhase(task, team);

    // Phase 2: Quorum sensing (team agrees on best approach)
    const decision = await this.quorumSensing(task, team, explorationResults);

    // Phase 3: Exploitation (workers implement solution)
    const implementationResult = await this.exploitationPhase(task, team, decision);

    // Phase 4: Validation (soldiers test for errors)
    const validationResult = await this.validationPhase(task, team, implementationResult);

    const duration = Date.now() - startTime;

    return {
      task_id: task.id,
      agent_id: team[0].id, // Primary agent
      result: validationResult,
      quality: this.assessQuality(validationResult),
      confidence: this.calculateConfidence(task, team, validationResult),
      timestamp: Date.now(),
      duration,
    };
  }

  /**
   * Exploration phase: scouts search for solutions
   */
  private async explorationPhase(task: Task, team: Agent[]): Promise<unknown[]> {
    const scouts = team.filter(a => a.role === 'scout');
    const results: unknown[] = [];

    for (const scout of scouts) {
      // Each scout explores different approach
      const approach = this.generateExplorationApproach(task, scout);
      results.push(approach);
    }

    return results;
  }

  /**
   * Quorum sensing: team reaches consensus
   */
  private async quorumSensing(task: Task, team: Agent[], options: unknown[]): Promise<unknown> {
    if (!this.config.enable_quorum_sensing) {
      return options[0]; // Use first option
    }

    // Each agent votes
    const votes = new Map<unknown, number>();

    for (const agent of team) {
      // Evaluate each option
      const scores = options.map(option =>
        this.evaluateOption(agent, task, option)
      );

      // Vote for best option
      const bestIndex = scores.indexOf(Math.max(...scores));
      const bestOption = options[bestIndex];

      votes.set(bestOption, (votes.get(bestOption) || 0) + 1);
    }

    // Find quorum
    for (const [option, count] of votes) {
      if (count / team.length >= this.quorum_threshold) {
        return option; // Consensus reached
      }
    }

    // No quorum, use most voted
    let bestOption = options[0];
    let bestCount = 0;

    for (const [option, count] of votes) {
      if (count > bestCount) {
        bestCount = count;
        bestOption = option;
      }
    }

    return bestOption;
  }

  /**
   * Exploitation phase: workers implement solution
   */
  private async exploitationPhase(task: Task, team: Agent[], decision: unknown): Promise<unknown> {
    const workers = team.filter(a => a.role === 'worker' || a.role === 'builder');

    // Implement with flocking behavior
    const results = await this.parallelExecute(workers, async (worker) => {
      return this.implementSolution(worker, task, decision);
    });

    return this.mergeResults(results);
  }

  /**
   * Validation phase: soldiers test for errors
   */
  private async validationPhase(task: Task, team: Agent[], implementation: unknown): Promise<unknown> {
    const soldiers = team.filter(a => a.role === 'soldier');

    const validations = await this.parallelExecute(soldiers, async (soldier) => {
      return this.validateSolution(soldier, task, implementation);
    });

    return {
      implementation,
      validations,
      errors: validations.flatMap(v => v.errors || []),
      warnings: validations.flatMap(v => v.warnings || []),
    };
  }

  // ========================================================================
  // Swarm Patterns
  // ========================================================================

  /**
   * Stigmergy: indirect communication through environment
   */
  private updatePheromones(task: Task, result: TaskResult): void {
    const key = this.taskToKey(task);
    const currentStrength = this.pheromone_grid.get(key) || 0;

    // Deposit pheromone based on quality
    const deposit = result.quality * this.config.learning_rate;
    const newStrength = Math.min(1, currentStrength + deposit);

    this.pheromone_grid.set(key, newStrength);

    // Evaporate old pheromones
    this.evaporatePheromones();
  }

  /**
   * Follow pheromone trails
   */
  private followPheromoneTrail(task: Task): number {
    const key = this.taskToKey(task);
    return this.pheromone_grid.get(key) || 0;
  }

  /**
   * Evaporate pheromones over time
   */
  private evaporatePheromones(): void {
    const evaporationRate = 0.01;

    for (const [key, strength] of this.pheromone_grid) {
      const newStrength = strength * (1 - evaporationRate);
      if (newStrength < 0.01) {
        this.pheromone_grid.delete(key);
      } else {
        this.pheromone_grid.set(key, newStrength);
      }
    }
  }

  /**
   * Flocking behavior: separation, alignment, cohesion
   */
  private applyFlockingBehavior(agent: Agent, neighbors: Agent[]): [number, number, number] {
    if (!this.config.enable_flocking || neighbors.length === 0) {
      return [0, 0, 0];
    }

    let separation = [0, 0, 0];
    let alignment = [0, 0, 0];
    let cohesion = [0, 0, 0];

    const agentPos = agent.position || [0, 0, 0];

    for (const neighbor of neighbors) {
      const neighborPos = neighbor.position || [0, 0, 0];

      // Separation: avoid crowding
      const dist = this.distance(agentPos, neighborPos);
      if (dist < this.config.communication_radius) {
        separation = this.addVectors(separation,
          this.scaleVector(
            this.subtractVectors(agentPos, neighborPos),
            1 / (dist * dist)
          )
        );
      }

      // Alignment: match velocity
      alignment = this.addVectors(alignment, [0, 0, 0]); // Assume same direction

      // Cohesion: move toward center
      cohesion = this.addVectors(cohesion, neighborPos);
    }

    // Average cohesion
    cohesion = this.scaleVector(cohesion, 1 / neighbors.length);
    cohesion = this.subtractVectors(cohesion, agentPos);

    // Combine forces
    const result = this.addVectors(
      this.scaleVector(separation, this.separation_weight),
      this.scaleVector(alignment, this.alignment_weight),
      this.scaleVector(cohesion, this.cohesion_weight)
    );

    return result;
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private async parallelExecute<T, R>(
    items: T[],
    executor: (item: T) => Promise<R>
  ): Promise<R[]> {
    return Promise.all(items.map(executor));
  }

  private mergeResults(results: unknown[]): unknown {
    // Merge implementation results
    return results[0]; // Simplified
  }

  private assessQuality(result: unknown): number {
    // Assess result quality
    return 0.8; // Placeholder
  }

  private calculateConfidence(task: Task, team: Agent[], result: unknown): number {
    // Calculate confidence based on team and result
    return 0.85; // Placeholder
  }

  private evaluateOption(agent: Agent, task: Task, option: unknown): number {
    // Evaluate option for this agent
    return Math.random(); // Placeholder
  }

  private generateExplorationApproach(task: Task, scout: Agent): unknown {
    // Generate exploration approach
    return { approach: 'random' }; // Placeholder
  }

  private async implementSolution(agent: Agent, task: Task, decision: unknown): Promise<unknown> {
    // Implement solution
    return { implemented: true }; // Placeholder
  }

  private async validateSolution(agent: Agent, task: Task, solution: unknown): Promise<unknown> {
    // Validate solution
    return { errors: [], warnings: [] }; // Placeholder
  }

  private taskToKey(task: Task): string {
    return `${task.type}:${task.description}`;
  }

  private distance(a: [number, number, number], b: [number, number, number]): number {
    return Math.sqrt(
      Math.pow(a[0] - b[0], 2) +
      Math.pow(a[1] - b[1], 2) +
      Math.pow(a[2] - b[2], 2)
    );
  }

  private addVectors(...vectors: [number, number, number][]): [number, number, number] {
    return vectors.reduce((acc, v) => [
      acc[0] + v[0],
      acc[1] + v[1],
      acc[2] + v[2],
    ], [0, 0, 0]);
  }

  private subtractVectors(a: [number, number, number], b: [number, number, number]): [number, number, number] {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  private scaleVector(v: [number, number, number], scale: number): [number, number, number] {
    return [v[0] * scale, v[1] * scale, v[2] * scale];
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface Task {
  id: string;
  type: string;
  description: string;
  priority: number;
  complexity: 'simple' | 'medium' | 'complex';
  requires_coding: boolean;
  requires_design: boolean;
  requires_testing: boolean;
  requires_analysis: boolean;
  domains: string[];
}

export interface DecisionVote {
  option: unknown;
  votes: number;
  agents: string[];
  timestamp: number;
}

// ============================================================================
// Factory Function
// ============================================================================

export function createSwarmIntelligence(config?: Partial<SwarmConfig>, env?: Env): SwarmIntelligence {
  return new SwarmIntelligence(config, env);
}
