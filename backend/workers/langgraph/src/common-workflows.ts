/**
 * Common Workflow Definitions
 *
 * Pre-built workflow templates for common SuperInstance.AI patterns:
 * - Multi-agent coordination (Whale -> Fleet -> Captains -> Deckhands)
 * - Session phase transitions (Exploration -> Learning -> Practice -> Assessment)
 * - Agent evolution pipeline (Experience -> Consolidation -> Semantic -> Procedural)
 */

import type {
  WorkflowDefinition,
  WorkflowNode,
  NodeType,
  LearningPhase,
} from './types.js';

// ============================================================================
// Workflow Factory
// ============================================================================

function createNode(
  id: string,
  type: NodeType,
  name: string,
  config?: Record<string, unknown>,
  next?: string | { to: string; condition?: string; label?: string }
): WorkflowNode {
  return {
    id,
    type,
    name,
    config,
    next: typeof next === 'string' ? { to: next } : next,
  };
}

function generateId(): string {
  return `node_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
}

// ============================================================================
// Multi-Agent Coordination Workflow
// ============================================================================

/**
 * Whale (Orchestrator) -> Fleet (A2A Network) -> Captains (Directors) -> Deckhands (SLMs)
 *
 * This workflow coordinates multiple biological agent tiers for complex tasks.
 */
export function createMultiAgentWorkflow(): WorkflowDefinition {
  const workflowId = generateId();
  const now = Date.now();

  const nodes: WorkflowNode[] = [
    // Start: Whale orchestrator receives request
    createNode(
      'whale_receive',
      'agent',
      'Whale: Receive Request',
      { agentType: 'whale', decisionSource: 'brain' },
      'whale_analyze'
    ),

    // Whale analyzes the request complexity
    createNode(
      'whale_analyze',
      'router',
      'Whale: Analyze Complexity',
      {
        condition: 'input.complexity > 0.7',
        description: 'Determine if task requires fleet coordination',
      },
      [
        { to: 'fleet_dispatch', condition: 'input.complexity > 0.7', label: 'Complex task' },
        { to: 'captain_direct', condition: 'input.complexity <= 0.7', label: 'Simple task' },
      ]
    ),

    // Fleet dispatch for complex tasks
    createNode(
      'fleet_dispatch',
      'parallel',
      'Fleet: Parallel Dispatch',
      {
        nodes: ['captain_research', 'captain_build', 'captain_test'],
        description: 'Coordinate multiple captains in parallel',
      },
      'fleet_aggregate'
    ),

    // Captain for research
    createNode(
      'captain_research',
      'agent',
      'Captain: Research',
      { agentType: 'captain', task: 'research', decisionSource: 'brain' },
      'deckhand_research'
    ),

    // Captain for building
    createNode(
      'captain_build',
      'agent',
      'Captain: Build',
      { agentType: 'captain', task: 'build', decisionSource: 'brain' },
      'deckhand_build'
    ),

    // Captain for testing
    createNode(
      'captain_test',
      'agent',
      'Captain: Test',
      { agentType: 'captain', task: 'test', decisionSource: 'brain' },
      'deckhand_test'
    ),

    // Deckhand for quick research (SLM)
    createNode(
      'deckhand_research',
      'agent',
      'Deckhand: Quick Research',
      { agentType: 'deckhand', decisionSource: 'bot' },
      'fleet_aggregate'
    ),

    // Deckhand for quick build (SLM)
    createNode(
      'deckhand_build',
      'agent',
      'Deckhand: Quick Build',
      { agentType: 'deckhand', decisionSource: 'bot' },
      'fleet_aggregate'
    ),

    // Deckhand for quick test (SLM)
    createNode(
      'deckhand_test',
      'agent',
      'Deckhand: Quick Test',
      { agentType: 'deckhand', decisionSource: 'bot' },
      'fleet_aggregate'
    ),

    // Direct captain path for simple tasks
    createNode(
      'captain_direct',
      'agent',
      'Captain: Direct Execution',
      { agentType: 'captain', decisionSource: 'brain' },
      'escalation_check'
    ),

    // Fleet aggregation
    createNode(
      'fleet_aggregate',
      'transform',
      'Fleet: Aggregate Results',
      { transform: 'aggregate', description: 'Combine parallel results' },
      'escalation_check'
    ),

    // Escalation check before finalizing
    createNode(
      'escalation_check',
      'escalation',
      'Escalation: Quality Check',
      {
        confidence: 0.8,
        reason: 'Verify quality before completion',
        escalateOnLowConfidence: true,
      },
      [
        { to: 'human_review', condition: 'outputs.confidence < 0.8', label: 'Low confidence' },
        { to: 'complete', condition: 'outputs.confidence >= 0.8', label: 'High confidence' },
      ]
    ),

    // Human review if needed
    createNode(
      'human_review',
      'human_input',
      'Human: Review and Approve',
      { prompt: 'Please review the results and provide feedback' },
      'complete'
    ),

    // Complete
    createNode(
      'complete',
      'outcome',
      'Complete',
      { success: true, description: 'Multi-agent coordination completed' }
    ),
  ];

  return {
    id: workflowId,
    name: 'Multi-Agent Coordination',
    description: 'Orchestrates biological agents from Whale to Fleet to Captains to Deckhands for complex tasks',
    version: '1.0.0',
    phase: 'intelligence-ranch',
    nodes,
    startNodeId: 'whale_receive',
    endNodeId: 'complete',
    metadata: {
      author: 'SuperInstance.AI',
      tags: ['multi-agent', 'coordination', 'parallel'],
      estimatedCost: 0.01,
      estimatedDurationMs: 15000,
      requiredCapabilities: ['whale', 'fleet', 'captain', 'deckhand'],
      isBuiltin: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Session Phase Transition Workflow
// ============================================================================

/**
 * Session phases: Exploration -> Learning -> Practice -> Assessment
 *
 * Manages transitions between learning phases with appropriate agent intervention.
 */
export function createSessionPhaseWorkflow(): WorkflowDefinition {
  const workflowId = generateId();
  const now = Date.now();

  const nodes: WorkflowNode[] = [
    // Start: Initialize session
    createNode(
      'session_init',
      'memory',
      'Initialize Session',
      {
        operation: 'retrieve',
        tier: 'episodic',
        key: 'session_state',
      },
      'check_phase'
    ),

    // Check current phase
    createNode(
      'check_phase',
      'router',
      'Check Learning Phase',
      {
        condition: 'input.currentPhase',
      },
      [
        { to: 'phase_exploration', condition: 'input.currentPhase == "exploration"', label: 'Exploration' },
        { to: 'phase_learning', condition: 'input.currentPhase == "learning"', label: 'Learning' },
        { to: 'phase_practice', condition: 'input.currentPhase == "practice"', label: 'Practice' },
        { to: 'phase_assessment', condition: 'input.currentPhase == "assessment"', label: 'Assessment' },
      ]
    ),

    // Exploration Phase
    createNode(
      'phase_exploration',
      'agent',
      'Captain: Exploration Guide',
      {
        agentType: 'captain',
        decisionSource: 'brain',
        prompt: 'Guide student through exploratory learning',
      },
      'store_episodic'
    ),

    // Learning Phase
    createNode(
      'phase_learning',
      'subgraph',
      'Learning Subgraph',
      {
        subgraphId: 'learning_workflow',
        description: 'Execute detailed learning workflow',
      },
      'store_episodic'
    ),

    // Practice Phase
    createNode(
      'phase_practice',
      'agent',
      'Captain: Practice Coach',
      {
        agentType: 'captain',
        decisionSource: 'brain',
        prompt: 'Coach student through practice exercises',
      },
      'store_episodic'
    ),

    // Assessment Phase
    createNode(
      'phase_assessment',
      'parallel',
      'Assessment: Parallel Evaluation',
      {
        nodes: ['assess_knowledge', 'assess_skills', 'assess_outcomes'],
        description: 'Evaluate across multiple dimensions',
      },
      'aggregate_assessment'
    ),

    // Knowledge assessment
    createNode(
      'assess_knowledge',
      'agent',
      'Teacher: Knowledge Assessment',
      {
        agentType: 'captain',
        decisionSource: 'brain',
        assessmentType: 'knowledge',
      },
      'aggregate_assessment'
    ),

    // Skills assessment
    createNode(
      'assess_skills',
      'agent',
      'Builder: Skills Assessment',
      {
        agentType: 'captain',
        decisionSource: 'brain',
        assessmentType: 'skills',
      },
      'aggregate_assessment'
    ),

    // Outcomes assessment
    createNode(
      'assess_outcomes',
      'outcome',
      'Tracker: Outcomes Assessment',
      {
        assessmentType: 'outcomes',
        metrics: ['completion', 'accuracy', 'time'],
      },
      'aggregate_assessment'
    ),

    // Aggregate assessment results
    createNode(
      'aggregate_assessment',
      'transform',
      'Aggregate Assessment',
      { transform: 'aggregate' },
      'check_transition'
    ),

    // Check if phase transition is needed
    createNode(
      'check_transition',
      'router',
      'Check Phase Transition',
      {
        condition: 'outputs.readiness > 0.8',
      },
      [
        { to: 'advance_phase', condition: 'outputs.readiness > 0.8', label: 'Ready to advance' },
        { to: 'continue_phase', condition: 'outputs.readiness <= 0.8', label: 'Continue current phase' },
      ]
    ),

    // Advance to next phase
    createNode(
      'advance_phase',
      'transform',
      'Advance Phase',
      {
        transform: 'next_phase',
        phaseMap: {
          exploration: 'learning',
          learning: 'practice',
          practice: 'assessment',
          assessment: 'complete',
        },
      },
      'store_episodic'
    ),

    // Continue current phase
    createNode(
      'continue_phase',
      'agent',
      'Captain: Continue Current Phase',
      {
        agentType: 'captain',
        decisionSource: 'brain',
      },
      'store_episodic'
    ),

    // Store episodic memory
    createNode(
      'store_episodic',
      'memory',
      'Store Episodic Memory',
      {
        operation: 'store',
        tier: 'episodic',
        key: 'session_progress',
      },
      'update_semantic'
    ),

    // Update semantic memory if significant learning
    createNode(
      'update_semantic',
      'router',
      'Check Semantic Update',
      {
        condition: 'outputs.significance > 0.7',
      },
      [
        { to: 'consolidate_semantic', condition: 'outputs.significance > 0.7', label: 'Significant learning' },
        { to: 'complete', condition: 'outputs.significance <= 0.7', label: 'Continue' },
      ]
    ),

    // Consolidate to semantic memory
    createNode(
      'consolidate_semantic',
      'memory',
      'Consolidate Semantic Memory',
      {
        operation: 'update',
        tier: 'semantic',
        consolidateFrom: 'episodic',
      },
      'complete'
    ),

    // Complete
    createNode(
      'complete',
      'outcome',
      'Session Complete',
      { success: true }
    ),
  ];

  return {
    id: workflowId,
    name: 'Session Phase Transition',
    description: 'Manages transitions between Exploration, Learning, Practice, and Assessment phases',
    version: '1.0.0',
    phase: 'cognitive-mill',
    nodes,
    startNodeId: 'session_init',
    endNodeId: 'complete',
    metadata: {
      author: 'SuperInstance.AI',
      tags: ['session', 'phases', 'learning'],
      estimatedCost: 0.02,
      estimatedDurationMs: 30000,
      requiredCapabilities: ['memory', 'agent', 'outcome'],
      isBuiltin: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Agent Evolution Pipeline Workflow
// ============================================================================

/**
 * Agent Evolution: Experience -> Consolidation -> Semantic -> Procedural
 *
 * Handles the evolution of agent capabilities through memory consolidation.
 */
export function createAgentEvolutionWorkflow(): WorkflowDefinition {
  const workflowId = generateId();
  const now = Date.now();

  const nodes: WorkflowNode[] = [
    // Start: Collect experiences
    createNode(
      'collect_experience',
      'memory',
      'Collect Experience',
      {
        operation: 'retrieve',
        tier: 'episodic',
        timeRange: 'session',
      },
      'analyze_patterns'
    ),

    // Analyze patterns in experiences
    createNode(
      'analyze_patterns',
      'agent',
      'Whale: Pattern Analysis',
      {
        agentType: 'whale',
        decisionSource: 'brain',
        analysisType: 'pattern_recognition',
      },
      'check_consolidation'
    ),

    // Check if consolidation is needed
    createNode(
      'check_consolidation',
      'router',
      'Check Consolidation Trigger',
      {
        condition: 'outputs.patternCount > 5',
      },
      [
        { to: 'consolidate', condition: 'outputs.patternCount > 5', label: 'Enough patterns' },
        { to: 'complete', condition: 'outputs.patternCount <= 5', label: 'Need more data' },
      ]
    ),

    // Consolidate experiences
    createNode(
      'consolidate',
      'memory',
      'Consolidate to Semantic',
      {
        operation: 'update',
        tier: 'semantic',
        source: 'episodic',
        consolidationMethod: 'clustering',
      },
      'extract_procedural'
    ),

    // Extract procedural knowledge
    createNode(
      'extract_procedural',
      'agent',
      'Fleet: Procedural Extraction',
      {
        agentType: 'fleet',
        decisionSource: 'brain',
        extractionMethod: 'skill_decomposition',
      },
      'store_procedural'
    ),

    // Store procedural memory
    createNode(
      'store_procedural',
      'memory',
      'Store Procedural Memory',
      {
        operation: 'store',
        tier: 'procedural',
        format: 'skill_template',
      },
      'update_agent'
    ),

    // Update agent capabilities
    createNode(
      'update_agent',
      'transform',
      'Update Agent Capabilities',
      {
        transform: 'agent_update',
        updateType: 'skill_acquisition',
      },
      'reflection'
    ),

    // Reflection on evolution
    createNode(
      'reflection',
      'memory',
      'Store Reflection',
      {
        operation: 'store',
        tier: 'reflection',
        reflectionType: 'evolution_progress',
      },
      'complete'
    ),

    // Complete
    createNode(
      'complete',
      'outcome',
      'Evolution Complete',
      {
        success: true,
        description: 'Agent evolution pipeline completed',
      }
    ),
  ];

  return {
    id: workflowId,
    name: 'Agent Evolution Pipeline',
    description: 'Evolves agent capabilities through Experience -> Consolidation -> Semantic -> Procedural pipeline',
    version: '1.0.0',
    phase: 'intelligence-ranch',
    nodes,
    startNodeId: 'collect_experience',
    endNodeId: 'complete',
    metadata: {
      author: 'SuperInstance.AI',
      tags: ['evolution', 'memory', 'learning'],
      estimatedCost: 0.015,
      estimatedDurationMs: 20000,
      requiredCapabilities: ['memory', 'whale', 'fleet'],
      isBuiltin: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Sitka Sound Multi-Agent Simulation Workflow
// ============================================================================

/**
 * Sitka Sound: Multi-agent game theory simulation
 *
 * Simulates flocking, predator-prey dynamics, coalition formation.
 */
export function createSitkaSimulationWorkflow(): WorkflowDefinition {
  const workflowId = generateId();
  const now = Date.now();

  const nodes: WorkflowNode[] = [
    // Initialize simulation
    createNode(
      'init_simulation',
      'memory',
      'Initialize Simulation State',
      {
        operation: 'retrieve',
        tier: 'working',
        key: 'simulation_state',
      },
      'spawn_agents'
    ),

    // Spawn agents (herring swarm)
    createNode(
      'spawn_agents',
      'parallel',
      'Spawn Agent Swarm',
      {
        nodes: ['spawn_herring', 'spawn_predators', 'spawn_observers'],
        count: 50,
      },
      'simulation_step'
    ),

    // Herring agents
    createNode(
      'spawn_herring',
      'agent',
      'Herring: Spawn Swarm',
      {
        agentType: 'herring',
        count: 40,
        behavior: 'flocking',
      },
      'simulation_step'
    ),

    // Predator agents
    createNode(
      'spawn_predators',
      'agent',
      'Captain: Spawn Predators',
      {
        agentType: 'captain',
        count: 3,
        behavior: 'hunting',
      },
      'simulation_step'
    ),

    // Observer agents
    createNode(
      'spawn_observers',
      'agent',
      'Whale: Spawn Observers',
      {
        agentType: 'whale',
        count: 2,
        behavior: 'analyzing',
      },
      'simulation_step'
    ),

    // Simulation step (loop)
    createNode(
      'simulation_step',
      'parallel',
      'Simulation Step',
      {
        nodes: ['herring_update', 'predator_update', 'observer_update'],
        description: 'Execute one simulation step',
      },
      'check_continuation'
    ),

    // Herring update
    createNode(
      'herring_update',
      'agent',
      'Herring: Update Positions',
      {
        agentType: 'herring',
        behavior: 'boids',
        rules: ['separation', 'alignment', 'cohesion'],
      },
      'check_continuation'
    ),

    // Predator update
    createNode(
      'predator_update',
      'agent',
      'Captain: Update Predators',
      {
        agentType: 'captain',
        behavior: 'pursuit',
        target: 'nearest_herring',
      },
      'check_continuation'
    ),

    // Observer update
    createNode(
      'observer_update',
      'agent',
      'Whale: Analyze Patterns',
      {
        agentType: 'whale',
        behavior: 'pattern_analysis',
      },
      'check_continuation'
    ),

    // Check if simulation should continue
    createNode(
      'check_continuation',
      'router',
      'Check Continuation',
      {
        condition: 'outputs.stepCount < 100 && outputs.activeAgents > 5',
      },
      [
        { to: 'simulation_step', condition: 'outputs.stepCount < 100 && outputs.activeAgents > 5', label: 'Continue' },
        { to: 'analyze_results', condition: 'outputs.stepCount >= 100 || outputs.activeAgents <= 5', label: 'End simulation' },
      ]
    ),

    // Analyze results
    createNode(
      'analyze_results',
      'agent',
      'Whale: Analyze Simulation',
      {
        agentType: 'whale',
        analysis: ['emergent_behavior', 'coalition_formation', 'survival_rate'],
      },
      'store_results'
    ),

    // Store results
    createNode(
      'store_results',
      'memory',
      'Store Simulation Results',
      {
        operation: 'store',
        tier: 'episodic',
        key: 'simulation_results',
      },
      'complete'
    ),

    // Complete
    createNode(
      'complete',
      'outcome',
      'Simulation Complete',
      { success: true }
    ),
  ];

  return {
    id: workflowId,
    name: 'Sitka Sound Multi-Agent Simulation',
    description: 'Simulates flocking, predator-prey dynamics, and coalition formation using biological agents',
    version: '1.0.0',
    phase: 'sitka-sound',
    nodes,
    startNodeId: 'init_simulation',
    endNodeId: 'complete',
    metadata: {
      author: 'SuperInstance.AI',
      tags: ['simulation', 'game-theory', 'multi-agent'],
      estimatedCost: 0.05,
      estimatedDurationMs: 60000,
      requiredCapabilities: ['herring', 'captain', 'whale'],
      isBuiltin: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Helper function to get all built-in workflows
// ============================================================================

export function getBuiltinWorkflows(): WorkflowDefinition[] {
  return [
    createMultiAgentWorkflow(),
    createSessionPhaseWorkflow(),
    createAgentEvolutionWorkflow(),
    createSitkaSimulationWorkflow(),
  ];
}

/**
 * Get a workflow by name
 */
export function getBuiltinWorkflow(name: string): WorkflowDefinition | undefined {
  const workflows = getBuiltinWorkflows();
  return workflows.find(w => w.name === name);
}
