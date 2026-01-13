/**
 * Advanced Agent Coordination System
 *
 * Implements hierarchical agent team structures with:
 * - Multi-level agent hierarchy
 * - Specialization and expertise systems
 * - Cross-team collaboration protocols
 * - Knowledge base sharing
 * - Competition and cooperation mechanisms
 *
 * Part of Round 3: Advanced Agent Capabilities
 * @module HierarchicalCoordination
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  rank: AgentRank;
  expertise: ExpertiseArea[];
  capabilities: string[];
  performanceHistory: AgentPerformance[];
  currentLoad: number;
  availability: 'available' | 'busy' | 'offline';
  metadata: AgentMetadata;
}

export type AgentType =
  | 'zooplankton'   // Token-level processing
  | 'herring'       // Vector swarm operations
  | 'deckhand'      // SLM + LoRA quick responses
  | 'captain'       // Director agent
  | 'whale'         // Orchestrator
  | 'fleet'         // A2A network
  | 'dog';          // LoRA adapter

export type AgentRank =
  | 'operative'     // Frontline worker
  | 'specialist'    // Expert in specific domain
  | 'lead'          // Team leader
  | 'director'      // Department head
  | 'executive';    // Top-level strategist

export type ExpertiseArea =
  | 'code-generation'
  | 'code-review'
  | 'testing'
  | 'debugging'
  | 'architecture'
  | 'documentation'
  | 'optimization'
  | 'security'
  | 'ui-design'
  | 'data-analysis'
  | 'game-design'
  | 'asset-creation'
  | 'workflow-orchestration'
  | 'agent-coordination'
  | 'memory-management';

export interface AgentPerformance {
  taskId: string;
  timestamp: number;
  duration: number;
  success: boolean;
  quality: number;
  efficiency: number;
  collaboration?: CollaborationMetric;
}

export interface CollaborationMetric {
  agentsCollaborated: string[];
  communicationQuality: number;
  knowledgeShared: string[];
  conflictsResolved: number;
}

export interface AgentMetadata {
  version: string;
  model?: string;
  createdAt: number;
  lastUpdated: number;
  totalTasks: number;
  successRate: number;
  avgQuality: number;
  avgEfficiency: number;
}

export interface AgentTeam {
  id: string;
  name: string;
  purpose: string;
  hierarchy: TeamHierarchy;
  members: Agent[];
  protocols: CollaborationProtocol[];
  knowledgeBase: TeamKnowledgeBase;
  performanceMetrics: TeamMetrics;
}

export interface TeamHierarchy {
  structure: HierarchyLevel[];
  reportingLines: Map<string, string[]>; // supervisor -> subordinates
  decisionFlow: 'top-down' | 'bottom-up' | 'consensus' | 'hybrid';
}

export interface HierarchyLevel {
  level: number;
  rank: AgentRank;
  agents: string[]; // agent IDs
  responsibilities: string[];
}

export interface CollaborationProtocol {
  id: string;
  type: 'communication' | 'decision-making' | 'conflict-resolution' | 'knowledge-sharing';
  rules: ProtocolRule[];
  triggers: string[];
  isActive: boolean;
}

export interface ProtocolRule {
  condition: string;
  action: string;
  priority: number;
}

export interface TeamKnowledgeBase {
  sharedKnowledge: Map<string, KnowledgeEntry>;
  learningHistory: KnowledgeUpdate[];
  accessPatterns: Map<string, number>;
}

export interface KnowledgeEntry {
  id: string;
  type: 'pattern' | 'solution' | 'best-practice' | 'lesson-learned';
  content: string;
  source: string;
  contributors: string[];
  confidence: number;
  timestamp: number;
  tags: string[];
}

export interface KnowledgeUpdate {
  timestamp: number;
  agentId: string;
  action: 'add' | 'update' | 'remove';
  entryId: string;
  impact: number;
}

export interface TeamMetrics {
  totalTasks: number;
  successRate: number;
  avgCompletionTime: number;
  collaborationScore: number;
  knowledgeGrowth: number;
  conflictResolutionRate: number;
}

export interface TaskAssignment {
  taskId: string;
  task: ComplexTask;
  assignedTeam: string;
  assignmentStrategy: AssignmentStrategy;
  timeline: TaskTimeline;
  dependencies: string[];
}

export interface ComplexTask {
  id: string;
  name: string;
  description: string;
  type: TaskType;
  priority: number;
  complexity: number;
  requiredExpertise: ExpertiseArea[];
  subtasks: SubTask[];
  estimatedDuration: number;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
}

export type TaskType =
  | 'development'
  | 'refactoring'
  | 'testing'
  | 'documentation'
  | 'optimization'
  | 'feature-design'
  | 'bug-fix'
  | 'research'
  | 'orchestration';

export interface SubTask {
  id: string;
  name: string;
  parentTaskId: string;
  requiredExpertise: ExpertiseArea[];
  estimatedDuration: number;
  dependencies: string[];
  assignee?: string;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
}

export interface AssignmentStrategy {
  method: 'expertise-based' | 'load-balanced' | 'hierarchical' | 'collaborative' | 'competitive';
  weights: Map<string, number>;
  constraints: AssignmentConstraint[];
}

export interface AssignmentConstraint {
  type: 'availability' | 'expertise' | 'load' | 'compatibility' | 'seniority';
  value: unknown;
  priority: number;
}

export interface TaskTimeline {
  startAt: number;
  milestoneDeadlines: Map<string, number>;
  expectedCompletion: number;
  actualCompletion?: number;
}

// ============================================================================
// Hierarchical Agent Coordinator
// ============================================================================

export class HierarchicalAgentCoordinator {
  private agents: Map<string, Agent> = new Map();
  private teams: Map<string, AgentTeam> = new Map();
  private activeTasks: Map<string, TaskAssignment> = new Map();
  private collaborationHistory: CollaborationEvent[] = [];

  constructor() {
    this.initializeDefaultAgents();
    this.initializeDefaultTeams();
  }

  // ============================================================================
  // Agent Management
  // ============================================================================

  /**
   * Register a new agent
   */
  registerAgent(agent: Agent): void {
    this.agents.set(agent.id, agent);
    this.updateTeamMembership(agent);
  }

  /**
   * Update agent information
   */
  updateAgent(agentId: string, updates: Partial<Agent>): void {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    Object.assign(agent, updates);
    agent.metadata.lastUpdated = Date.now();

    this.updateTeamMembership(agent);
  }

  /**
   * Get agent by ID
   */
  getAgent(agentId: string): Agent | undefined {
    return this.agents.get(agentId);
  }

  /**
   * Get agents by expertise
   */
  getAgentsByExpertise(expertise: ExpertiseArea): Agent[] {
    return Array.from(this.agents.values()).filter(agent =>
      agent.expertise.includes(expertise)
    );
  }

  /**
   * Get agents by rank
   */
  getAgentsByRank(rank: AgentRank): Agent[] {
    return Array.from(this.agents.values()).filter(agent =>
      agent.rank === rank
    );
  }

  /**
   * Get available agents
   */
  getAvailableAgents(): Agent[] {
    return Array.from(this.agents.values()).filter(agent =>
      agent.availability === 'available' && agent.currentLoad < 100
    );
  }

  // ============================================================================
  // Team Management
  // ============================================================================

  /**
   * Create a new team
   */
  createTeam(config: {
    name: string;
    purpose: string;
    hierarchy: TeamHierarchy;
    members: string[]; // agent IDs
    protocols?: CollaborationProtocol[];
  }): AgentTeam {
    const team: AgentTeam = {
      id: `team-${Date.now()}`,
      name: config.name,
      purpose: config.purpose,
      hierarchy: config.hierarchy,
      members: config.members.map(id => this.agents.get(id)!).filter(Boolean),
      protocols: config.protocols || this.getDefaultProtocols(),
      knowledgeBase: {
        sharedKnowledge: new Map(),
        learningHistory: [],
        accessPatterns: new Map(),
      },
      performanceMetrics: {
        totalTasks: 0,
        successRate: 100,
        avgCompletionTime: 0,
        collaborationScore: 0,
        knowledgeGrowth: 0,
        conflictResolutionRate: 100,
      },
    };

    this.teams.set(team.id, team);
    return team;
  }

  /**
   * Get team by ID
   */
  getTeam(teamId: string): AgentTeam | undefined {
    return this.teams.get(teamId);
  }

  /**
   * Update team hierarchy
   */
  updateTeamHierarchy(teamId: string, hierarchy: TeamHierarchy): void {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team not found: ${teamId}`);
    }

    team.hierarchy = hierarchy;
  }

  // ============================================================================
  // Task Assignment
  // ============================================================================

  /**
   * Assign a complex task to the best team
   */
  async assignTask(task: ComplexTask, strategy?: Partial<AssignmentStrategy>): Promise<TaskAssignment> {
    const assignmentStrategy: AssignmentStrategy = strategy || {
      method: 'expertise-based',
      weights: new Map([
        ['expertise', 0.4],
        ['availability', 0.3],
        ['performance', 0.2],
        ['collaboration', 0.1],
      ]),
      constraints: [],
    };

    const bestTeam = await this.selectBestTeam(task, assignmentStrategy);
    const timeline = this.createTimeline(task);

    const assignment: TaskAssignment = {
      taskId: task.id,
      task,
      assignedTeam: bestTeam.id,
      assignmentStrategy,
      timeline,
      dependencies: task.subtasks.map(st => st.id),
    };

    this.activeTasks.set(task.id, assignment);

    // Assign subtasks to team members
    await this.assignSubtasks(task, bestTeam, assignmentStrategy);

    return assignment;
  }

  /**
   * Select the best team for a task
   */
  private async selectBestTeam(
    task: ComplexTask,
    strategy: AssignmentStrategy
  ): Promise<AgentTeam> {
    const scores = new Map<string, number>();

    for (const team of this.teams.values()) {
      let score = 0;

      // Expertise match
      const expertiseScore = this.calculateExpertiseMatch(task, team);
      score += expertiseScore * (strategy.weights.get('expertise') || 0.4);

      // Availability
      const availabilityScore = this.calculateTeamAvailability(team);
      score += availabilityScore * (strategy.weights.get('availability') || 0.3);

      // Performance history
      const performanceScore = this.calculateTeamPerformance(team);
      score += performanceScore * (strategy.weights.get('performance') || 0.2);

      // Collaboration fit
      const collaborationScore = this.calculateCollaborationFit(task, team);
      score += collaborationScore * (strategy.weights.get('collaboration') || 0.1);

      scores.set(team.id, score);
    }

    // Find team with highest score
    let bestTeamId = '';
    let bestScore = -Infinity;

    scores.forEach((score, teamId) => {
      if (score > bestScore) {
        bestScore = score;
        bestTeamId = teamId;
      }
    });

    return this.teams.get(bestTeamId)!;
  }

  /**
   * Calculate expertise match between task and team
   */
  private calculateExpertiseMatch(task: ComplexTask, team: AgentTeam): number {
    const teamExpertise = new Set<ExpertiseArea>();
    team.members.forEach(agent => {
      agent.expertise.forEach(exp => teamExpertise.add(exp));
    });

    const matchedExpertise = task.requiredExpertise.filter(exp =>
      teamExpertise.has(exp)
    );

    return task.requiredExpertise.length > 0
      ? matchedExpertise.length / task.requiredExpertise.length
      : 0;
  }

  /**
   * Calculate team availability
   */
  private calculateTeamAvailability(team: AgentTeam): number {
    const availableMembers = team.members.filter(agent =>
      agent.availability === 'available' && agent.currentLoad < 80
    );

    return team.members.length > 0
      ? availableMembers.length / team.members.length
      : 0;
  }

  /**
   * Calculate team performance score
   */
  private calculateTeamPerformance(team: AgentTeam): number {
    const { successRate, avgCompletionTime } = team.performanceMetrics;

    // Normalize completion time (lower is better)
    const timeScore = Math.max(0, 1 - avgCompletionTime / 3600000); // 1 hour

    return (successRate / 100) * 0.7 + timeScore * 0.3;
  }

  /**
   * Calculate collaboration fit for task type
   */
  private calculateCollaborationFit(task: ComplexTask, team: AgentTeam): number {
    // Check if team has good collaboration history
    const recentCollaborations = this.collaborationHistory.filter(event =>
      team.members.some(member => member.id === event.agentId) &&
      event.timestamp > Date.now() - 7 * 24 * 60 * 60 * 1000 // Last 7 days
    );

    if (recentCollaborations.length === 0) return 0.5; // Neutral

    const avgQuality = recentCollaborations.reduce((sum, event) =>
      sum + event.quality, 0) / recentCollaborations.length;

    return avgQuality;
  }

  /**
   * Assign subtasks to team members
   */
  private async assignSubtasks(
    task: ComplexTask,
    team: AgentTeam,
    strategy: AssignmentStrategy
  ): Promise<void> {
    for (const subtask of task.subtasks) {
      const assignee = await this.selectAssignee(subtask, team, strategy);
      subtask.assignee = assignee?.id;

      if (assignee) {
        assignee.currentLoad += 10;
        if (assignee.currentLoad > 50) {
          assignee.availability = 'busy';
        }
      }
    }
  }

  /**
   * Select best assignee for a subtask
   */
  private async selectAssignee(
    subtask: SubTask,
    team: AgentTeam,
    strategy: AssignmentStrategy
  ): Promise<Agent | undefined> {
    const candidates = team.members.filter(agent =>
      agent.availability !== 'offline'
    );

    if (candidates.length === 0) return undefined;

    // Score each candidate
    const scores = candidates.map(agent => {
      let score = 0;

      // Expertise match
      const expertiseMatch = subtask.requiredExpertise.filter(exp =>
        agent.expertise.includes(exp)
      ).length;
      score += (expertiseMatch / subtask.requiredExpertise.length) * 0.5;

      // Current load (prefer less loaded)
      score += (1 - agent.currentLoad / 100) * 0.3;

      // Performance history
      const recentPerformance = agent.performanceHistory.slice(-10);
      if (recentPerformance.length > 0) {
        const avgQuality = recentPerformance.reduce((sum, p) => sum + p.quality, 0) / recentPerformance.length;
        score += avgQuality * 0.2;
      }

      return { agent, score };
    });

    // Sort by score and return best
    scores.sort((a, b) => b.score - a.score);
    return scores[0].agent;
  }

  /**
   * Create task timeline
   */
  private createTimeline(task: ComplexTask): TaskTimeline {
    const startAt = Date.now();
    const milestoneDeadlines = new Map<string, number>();

    task.subtasks.forEach((subtask, index) => {
      const deadline = startAt + (subtask.estimatedDuration * (index + 1));
      milestoneDeadlines.set(subtask.id, deadline);
    });

    return {
      startAt,
      milestoneDeadlines,
      expectedCompletion: startAt + task.estimatedDuration,
    };
  }

  // ============================================================================
  // Collaboration Protocols
  // ============================================================================

  /**
   * Execute collaboration protocol
   */
  async executeProtocol(
    teamId: string,
    protocolType: CollaborationProtocol['type'],
    context: Record<string, unknown>
  ): Promise<void> {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const protocol = team.protocols.find(p => p.type === protocolType && p.isActive);
    if (!protocol) {
      throw new Error(`Active protocol not found: ${protocolType}`);
    }

    // Execute protocol rules
    for (const rule of protocol.rules) {
      if (this.evaluateRule(rule, context)) {
        await this.executeRule(rule, team, context);
      }
    }
  }

  /**
   * Evaluate protocol rule condition
   */
  private evaluateRule(rule: ProtocolRule, context: Record<string, unknown>): boolean {
    // Simple condition evaluation
    // In real implementation, use a proper expression parser
    const condition = rule.condition.toLowerCase();

    if (condition.includes('conflict')) {
      return context.conflict === true;
    }

    if (condition.includes('deadline')) {
      return context.approachingDeadline === true;
    }

    if (condition.includes('expertise')) {
      return context.missingExpertise === true;
    }

    return true;
  }

  /**
   * Execute protocol rule action
   */
  private async executeRule(
    rule: ProtocolRule,
    team: AgentTeam,
    context: Record<string, unknown>
  ): Promise<void> {
    switch (rule.action) {
      case 'escalate':
        await this.escalateIssue(team, context);
        break;

      case 'collaborate':
        await this.initiateCollaboration(team, context);
        break;

      case 'share-knowledge':
        await this.shareKnowledge(team, context);
        break;

      case 'reassign':
        await this.reassignTask(team, context);
        break;
    }
  }

  /**
   * Escalate issue to higher rank
   */
  private async escalateIssue(team: AgentTeam, context: Record<string, unknown>): Promise<void> {
    const issueAgentId = context.agentId as string;
    const agent = team.members.find(m => m.id === issueAgentId);

    if (!agent) return;

    // Find supervisor
    const supervisor = this.findSupervisor(agent, team);
    if (supervisor) {
      // Log collaboration event
      this.logCollaboration({
        timestamp: Date.now(),
        type: 'escalation',
        agentId: agent.id,
        targetId: supervisor.id,
        context,
        quality: 0,
      });
    }
  }

  /**
   * Find supervisor for an agent
   */
  private findSupervisor(agent: Agent, team: AgentTeam): Agent | undefined {
    const currentLevel = team.hierarchy.structure.find(level =>
      level.agents.includes(agent.id)
    );

    if (!currentLevel || currentLevel.level === 0) return undefined;

    const supervisorLevel = team.hierarchy.structure.find(level =>
      level.level === currentLevel.level - 1
    );

    if (!supervisorLevel) return undefined;

    const supervisorId = supervisorLevel.agents[0];
    return team.members.find(m => m.id === supervisorId);
  }

  /**
   * Initiate collaboration between agents
   */
  private async initiateCollaboration(team: AgentTeam, context: Record<string, unknown>): Promise<void> {
    const agents = context.agents as string[];
    if (!Array.isArray(agents)) return;

    // Log collaboration
    this.logCollaboration({
      timestamp: Date.now(),
      type: 'collaboration',
      agentId: agents[0],
      targetId: agents[1],
      context,
      quality: 0.8,
    });
  }

  /**
   * Share knowledge across team
   */
  private async shareKnowledge(team: AgentTeam, context: Record<string, unknown>): Promise<void> {
    const entry = context.entry as KnowledgeEntry;
    if (!entry) return;

    team.knowledgeBase.sharedKnowledge.set(entry.id, entry);
    team.knowledgeBase.learningHistory.push({
      timestamp: Date.now(),
      agentId: context.agentId as string,
      action: 'add',
      entryId: entry.id,
      impact: entry.confidence,
    });
  }

  /**
   * Reassign task to different agent
   */
  private async reassignTask(team: AgentTeam, context: Record<string, unknown>): Promise<void> {
    const taskId = context.taskId as string;
    const newAssigneeId = context.newAssigneeId as string;

    // Update task assignment
    // In real implementation, update the task in the activeTasks map
  }

  // ============================================================================
  // Knowledge Base Sharing
  // ============================================================================

  /**
   * Add knowledge to team knowledge base
   */
  async addKnowledge(
    teamId: string,
    agentId: string,
    entry: Omit<KnowledgeEntry, 'id' | 'timestamp' | 'contributors'>
  ): Promise<string> {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const knowledgeEntry: KnowledgeEntry = {
      ...entry,
      id: `kb-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      contributors: [agentId],
    };

    team.knowledgeBase.sharedKnowledge.set(knowledgeEntry.id, knowledgeEntry);

    // Update access patterns
    team.knowledgeBase.accessPatterns.set(knowledgeEntry.id, 0);

    return knowledgeEntry.id;
  }

  /**
   * Get knowledge from team knowledge base
   */
  getKnowledge(teamId: string, query: string, limit?: number): KnowledgeEntry[] {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team not found: ${teamId}`);
    }

    const results = Array.from(team.knowledgeBase.sharedKnowledge.values())
      .filter(entry =>
        entry.content.toLowerCase().includes(query.toLowerCase()) ||
        entry.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase()))
      )
      .sort((a, b) => b.confidence - a.confidence);

    return limit ? results.slice(0, limit) : results;
  }

  /**
   * Share knowledge across teams
   */
  async shareKnowledgeAcrossTeams(
    sourceTeamId: string,
    targetTeamId: string,
    entryId: string
  ): Promise<void> {
    const sourceTeam = this.teams.get(sourceTeamId);
    const targetTeam = this.teams.get(targetTeamId);

    if (!sourceTeam || !targetTeam) {
      throw new Error('Team not found');
    }

    const entry = sourceTeam.knowledgeBase.sharedKnowledge.get(entryId);
    if (!entry) {
      throw new Error(`Knowledge entry not found: ${entryId}`);
    }

    // Copy to target team
    const newEntry: KnowledgeEntry = {
      ...entry,
      id: `kb-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      contributors: [...entry.contributors, sourceTeamId],
    };

    targetTeam.knowledgeBase.sharedKnowledge.set(newEntry.id, newEntry);
  }

  // ============================================================================
  // Competition and Cooperation
  // ============================================================================

  /**
   * Initiate competitive task resolution
   */
  async initiateCompetition(
    task: ComplexTask,
    teams: string[]
  ): Promise<{ teamId: string; result: unknown }> {
    const competitors = teams.map(teamId => this.teams.get(teamId)!).filter(Boolean);

    // All teams work on the task
    const results = await Promise.all(
      competitors.map(async (team) => {
        const assignment = await this.assignTask(task);
        const result = await this.executeTaskAssignment(assignment);
        return { teamId: team.id, result, quality: this.evaluateResult(result) };
      })
    );

    // Select best result
    results.sort((a, b) => b.quality - a.quality);

    // Reward winning team
    const winner = results[0];
    this.updateTeamMetrics(winner.teamId, {
      successRate: 100,
      avgQuality: winner.quality,
    });

    return winner;
  }

  /**
   * Initiate cooperative task resolution
   */
  async initiateCooperation(
    task: ComplexTask,
    teams: string[]
  ): Promise<unknown> {
    // Teams work together on different aspects
    const subtasks = this.partitionTask(task, teams.length);

    const assignments = await Promise.all(
      subtasks.map((subtask, index) =>
        this.assignTask(subtask, { method: 'hierarchical' })
      )
    );

    const results = await Promise.all(
      assignments.map(assignment => this.executeTaskAssignment(assignment))
    );

    // Combine results
    return this.combineResults(results);
  }

  /**
   * Partition task for cooperative work
   */
  private partitionTask(task: ComplexTask, numPartitions: number): ComplexTask[] {
    const partitionSize = Math.ceil(task.subtasks.length / numPartitions);
    const partitions: ComplexTask[] = [];

    for (let i = 0; i < numPartitions; i++) {
      const start = i * partitionSize;
      const end = Math.min(start + partitionSize, task.subtasks.length);

      partitions.push({
        ...task,
        id: `${task.id}-partition-${i}`,
        subtasks: task.subtasks.slice(start, end),
      });
    }

    return partitions;
  }

  /**
   * Execute task assignment
   */
  private async executeTaskAssignment(assignment: TaskAssignment): Promise<unknown> {
    // In real implementation, execute the task and return result
    return { success: true };
  }

  /**
   * Evaluate task result quality
   */
  private evaluateResult(result: unknown): number {
    // In real implementation, evaluate result quality
    return 0.8;
  }

  /**
   * Combine multiple results
   */
  private combineResults(results: unknown[]): unknown {
    // In real implementation, combine results intelligently
    return { combined: results };
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Log collaboration event
   */
  private logCollaboration(event: CollaborationEvent): void {
    this.collaborationHistory.push(event);

    // Prune old events
    const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
    this.collaborationHistory = this.collaborationHistory.filter(
      e => e.timestamp > Date.now() - maxAge
    );
  }

  /**
   * Update team membership
   */
  private updateTeamMembership(agent: Agent): void {
    // In real implementation, update team memberships
  }

  /**
   * Update team metrics
   */
  private updateTeamMetrics(teamId: string, updates: Partial<TeamMetrics>): void {
    const team = this.teams.get(teamId);
    if (team) {
      Object.assign(team.performanceMetrics, updates);
    }
  }

  /**
   * Get default collaboration protocols
   */
  private getDefaultProtocols(): CollaborationProtocol[] {
    return [
      {
        id: 'comm-1',
        type: 'communication',
        rules: [
          {
            condition: 'conflict',
            action: 'escalate',
            priority: 1,
          },
        ],
        triggers: ['conflict', 'disagreement'],
        isActive: true,
      },
      {
        id: 'knowledge-1',
        type: 'knowledge-sharing',
        rules: [
          {
            condition: 'new-knowledge',
            action: 'share-knowledge',
            priority: 1,
          },
        ],
        triggers: ['discovery', 'learning'],
        isActive: true,
      },
    ];
  }

  /**
   * Initialize default agents
   */
  private initializeDefaultAgents(): void {
    const defaultAgents: Omit<Agent, 'id' | 'metadata'>[] = [
      {
        name: 'Code Architect',
        type: 'captain',
        rank: 'executive',
        expertise: ['architecture', 'code-generation', 'optimization'],
        capabilities: ['code-analysis', 'system-design', 'refactoring'],
        performanceHistory: [],
        currentLoad: 0,
        availability: 'available',
        metadata: {
          version: '1.0.0',
          createdAt: Date.now(),
          lastUpdated: Date.now(),
          totalTasks: 0,
          successRate: 100,
          avgQuality: 0,
          avgEfficiency: 0,
        },
      },
      {
        name: 'Test Specialist',
        type: 'deckhand',
        rank: 'specialist',
        expertise: ['testing', 'debugging'],
        capabilities: ['unit-testing', 'integration-testing', 'test-generation'],
        performanceHistory: [],
        currentLoad: 0,
        availability: 'available',
        metadata: {
          version: '1.0.0',
          createdAt: Date.now(),
          lastUpdated: Date.now(),
          totalTasks: 0,
          successRate: 100,
          avgQuality: 0,
          avgEfficiency: 0,
        },
      },
      {
        name: 'Security Expert',
        type: 'herring',
        rank: 'specialist',
        expertise: ['security', 'code-review'],
        capabilities: ['security-audit', 'vulnerability-scan', 'code-review'],
        performanceHistory: [],
        currentLoad: 0,
        availability: 'available',
        metadata: {
          version: '1.0.0',
          createdAt: Date.now(),
          lastUpdated: Date.now(),
          totalTasks: 0,
          successRate: 100,
          avgQuality: 0,
          avgEfficiency: 0,
        },
      },
    ];

    defaultAgents.forEach(agent => {
      this.registerAgent({
        ...agent,
        id: `agent-${agent.name.toLowerCase().replace(/\s+/g, '-')}`,
      });
    });
  }

  /**
   * Initialize default teams
   */
  private initializeDefaultTeams(): void {
    const executiveAgents = Array.from(this.agents.values()).filter(a => a.rank === 'executive');
    const specialistAgents = Array.from(this.agents.values()).filter(a => a.rank === 'specialist');

    if (executiveAgents.length > 0 && specialistAgents.length > 0) {
      this.createTeam({
        name: 'Development Team Alpha',
        purpose: 'Core development and feature implementation',
        hierarchy: {
          structure: [
            {
              level: 0,
              rank: 'executive',
              agents: executiveAgents.map(a => a.id),
              responsibilities: ['architecture', 'decision-making', 'coordination'],
            },
            {
              level: 1,
              rank: 'specialist',
              agents: specialistAgents.map(a => a.id),
              responsibilities: ['implementation', 'testing', 'review'],
            },
          ],
          reportingLines: new Map([
            [executiveAgents[0].id, specialistAgents.map(a => a.id)],
          ]),
          decisionFlow: 'top-down',
        },
        members: [...executiveAgents, ...specialistAgents].map(a => a.id),
      });
    }
  }
}

// ============================================================================
// Additional Types
// ============================================================================

interface CollaborationEvent {
  timestamp: number;
  type: 'escalation' | 'collaboration' | 'knowledge-share' | 'conflict';
  agentId: string;
  targetId?: string;
  context: Record<string, unknown>;
  quality: number;
}

// ============================================================================
// Exports
// ============================================================================

export default HierarchicalAgentCoordinator;
