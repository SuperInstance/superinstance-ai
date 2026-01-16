/**
 * si-agent-director - Agent Registry
 *
 * Central registry of all agent definitions, configurations,
 * and factory methods for creating agent nodes.
 */

import {
  AgentType,
  AgentConfig,
  AgentCategory,
  AgentCapability,
  PortDataType,
  ModelConfig,
  PortConfig,
  UIConfig,
  TemplateCategory,
  WorkflowTemplate,
  Workflow,
  AgentNode,
  Connection,
  Position,
  AgentStatus,
} from './AgentTypes';

// ============================================================================
// Agent Definitions
// ============================================================================

/**
 * Base model configurations for different providers
 */
const MODEL_CONFIGS: Record<string, ModelConfig> = {
  'gpt-4': {
    id: 'gpt-4-turbo-preview',
    provider: 'openai',
    maxTokens: 4096,
    temperature: 0.7,
    topP: 0.9,
  },
  'claude-3.5': {
    id: 'claude-3-5-sonnet-20241022',
    provider: 'anthropic',
    maxTokens: 8192,
    temperature: 0.7,
    topP: 0.9,
  },
  'glm-4': {
    id: 'glm-4-plus',
    provider: 'zhipu',
    maxTokens: 8192,
    temperature: 0.7,
    topP: 0.9,
  },
  'deepseek': {
    id: 'deepseek-chat',
    provider: 'deepseek',
    maxTokens: 4096,
    temperature: 0.7,
    topP: 0.9,
  },
  'llama-3': {
    id: 'llama-3-70b',
    provider: 'cloudflare',
    maxTokens: 2048,
    temperature: 0.7,
    topP: 0.9,
    local: false,
  },
  'slm': {
    id: 'phi-3-mini',
    provider: 'ollama',
    maxTokens: 1024,
    temperature: 0.5,
    topP: 0.9,
    local: true,
  },
};

/**
 * UI configurations for agent types
 */
const AGENT_UI_CONFIGS: Record<AgentType, UIConfig> = {
  [AgentType.ZOOPLANKTON]: {
    icon: 'fa-circle',
    color: '#3498db',
    size: 'small',
    classes: ['agent-processing'],
  },
  [AgentType.HERRING]: {
    icon: 'fa-fish',
    color: '#2ecc71',
    size: 'medium',
    classes: ['agent-network'],
  },
  [AgentType.DECKHAND]: {
    icon: 'fa-user',
    color: '#f39c12',
    size: 'medium',
    classes: ['agent-specialist'],
  },
  [AgentType.CAPTAIN]: {
    icon: 'fa-anchor',
    color: '#9b59b6',
    size: 'large',
    classes: ['agent-director'],
  },
  [AgentType.WHALE]: {
    icon: 'fa-brain',
    color: '#e74c3c',
    size: 'large',
    classes: ['agent-orchestrator'],
  },
  [AgentType.FLEET]: {
    icon: 'fa-network-wired',
    color: '#1abc9c',
    size: 'large',
    classes: ['agent-ecosystem'],
  },
  [AgentType.DOG]: {
    icon: 'fa-dog',
    color: '#e91e63',
    size: 'small',
    classes: ['agent-adapter'],
  },
};

/**
 * Agent registry - all agent definitions
 */
export const AGENT_REGISTRY: Record<AgentType, AgentConfig> = {
  // ========================================================================
  // ZOOPLANKTON - Token-level processing
  // ========================================================================
  [AgentType.ZOOPLANKTON]: {
    type: AgentType.ZOOPLANKTON,
    name: 'Zooplankton',
    description: 'Basic token-level processing unit. Handles individual token analysis, token counting, and basic NLP operations at the smallest scale.',
    category: AgentCategory.PROCESSING,
    capabilities: [
      AgentCapability.ANALYSIS,
    ],
    model: MODEL_CONFIGS['slm'],
    inputs: [
      {
        id: 'text',
        name: 'Text Input',
        type: PortDataType.STRING,
        required: true,
        description: 'Text to analyze at token level',
      },
      {
        id: 'encoding',
        name: 'Token Encoding',
        type: PortDataType.STRING,
        required: false,
        defaultValue: 'cl100k_base',
        description: 'Token encoding scheme to use',
      },
    ],
    outputs: [
      {
        id: 'tokens',
        name: 'Token Stream',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Array of processed tokens',
      },
      {
        id: 'count',
        name: 'Token Count',
        type: PortDataType.NUMBER,
        required: false,
        description: 'Total number of tokens',
      },
    ],
    parameters: {
      includePositions: true,
      includeLogProbs: false,
    },
    ui: AGENT_UI_CONFIGS[AgentType.ZOOPLANKTON],
  },

  // ========================================================================
  // HERRING - Vector swarm, boids simulation
  // ========================================================================
  [AgentType.HERRING]: {
    type: AgentType.HERRING,
    name: 'Herring',
    description: 'Vector swarm agent using boids simulation for collective intelligence. Handles parallel processing, vector operations, and emergent behavior patterns.',
    category: AgentCategory.NETWORK,
    capabilities: [
      AgentCapability.ANALYSIS,
      AgentCapability.SIMULATION,
    ],
    model: MODEL_CONFIGS['llama-3'],
    inputs: [
      {
        id: 'vectors',
        name: 'Input Vectors',
        type: PortDataType.ARRAY,
        required: true,
        description: 'Array of input vectors to process',
      },
      {
        id: 'config',
        name: 'Swarm Config',
        type: PortDataType.OBJECT,
        required: false,
        defaultValue: { count: 100, speed: 1.0 },
        description: 'Boids simulation parameters',
      },
    ],
    outputs: [
      {
        id: 'results',
        name: 'Swarm Results',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Results from swarm processing',
      },
      {
        id: 'emergent',
        name: 'Emergent Behavior',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Detected emergent patterns',
      },
    ],
    parameters: {
      swarmSize: 100,
      alignment: 0.5,
      cohesion: 0.5,
      separation: 0.5,
    },
    ui: AGENT_UI_CONFIGS[AgentType.HERRING],
  },

  // ========================================================================
  // DECKHAND - SLM + LoRA, quick checks
  // ========================================================================
  [AgentType.DECKHAND]: {
    type: AgentType.DECKHAND,
    name: 'Deckhand',
    description: 'Fast SLM with LoRA adapters for specialized tasks. Handles quick validations, formatting, routine checks, and targeted assistance.',
    category: AgentCategory.SPECIALIST,
    capabilities: [
      AgentCapability.TEXT_GENERATION,
      AgentCapability.CODE_GENERATION,
      AgentCapability.ANALYSIS,
    ],
    model: MODEL_CONFIGS['slm'],
    inputs: [
      {
        id: 'task',
        name: 'Task Description',
        type: PortDataType.STRING,
        required: true,
        description: 'Quick task to perform',
      },
      {
        id: 'context',
        name: 'Context',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Additional context for the task',
      },
      {
        id: 'adapter',
        name: 'LoRA Adapter',
        type: PortDataType.STRING,
        required: false,
        defaultValue: 'default',
        description: 'LoRA adapter to apply',
      },
    ],
    outputs: [
      {
        id: 'result',
        name: 'Result',
        type: PortDataType.ANY,
        required: false,
        description: 'Task execution result',
      },
      {
        id: 'confidence',
        name: 'Confidence',
        type: PortDataType.NUMBER,
        required: false,
        description: 'Confidence score (0-1)',
      },
    ],
    parameters: {
      maxTokens: 512,
      adapterPath: '/adapters',
      fallbackEnabled: true,
    },
    ui: AGENT_UI_CONFIGS[AgentType.DECKHAND],
  },

  // ========================================================================
  // CAPTAIN - Director agent, tutorial guide
  // ========================================================================
  [AgentType.CAPTAIN]: {
    type: AgentType.CAPTAIN,
    name: 'Captain',
    description: 'Director agent for session leadership and tutorial guidance. Manages learning flow, provides explanations, and coordinates the learning journey.',
    category: AgentCategory.COORDINATION,
    capabilities: [
      AgentCapability.TEXT_GENERATION,
      AgentCapability.ORCHESTRATION,
      AgentCapability.MEMORY_ACCESS,
    ],
    model: MODEL_CONFIGS['claude-3.5'],
    inputs: [
      {
        id: 'query',
        name: 'User Query',
        type: PortDataType.STRING,
        required: true,
        description: 'Question or request from user',
      },
      {
        id: 'context',
        name: 'Learning Context',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Current learning state and progress',
      },
      {
        id: 'stage',
        name: 'Current Stage',
        type: PortDataType.STRING,
        required: false,
        defaultValue: 'cognitive-mill',
        description: 'Current learning stage',
      },
    ],
    outputs: [
      {
        id: 'response',
        name: 'Response',
        type: PortDataType.STRING,
        required: false,
        description: 'Guided response to user',
      },
      {
        id: 'nextStep',
        name: 'Next Step',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Recommended next learning action',
      },
      {
        id: 'delegation',
        name: 'Delegation',
        type: PortDataType.MESSAGE,
        required: false,
        description: 'Tasks to delegate to other agents',
      },
    ],
    parameters: {
      tutorialMode: true,
      adaptToLevel: true,
      useMemory: true,
    },
    ui: AGENT_UI_CONFIGS[AgentType.CAPTAIN],
  },

  // ========================================================================
  // WHALE - Orchestrator, dungeon master
  // ========================================================================
  [AgentType.WHALE]: {
    type: AgentType.WHALE,
    name: 'Whale',
    description: 'Master orchestrator for complex multi-agent operations. Acts as dungeon master for scenarios, coordinates fleet activities, and manages high-level strategy.',
    category: AgentCategory.COORDINATION,
    capabilities: [
      AgentCapability.TEXT_GENERATION,
      AgentCapability.ORCHESTRATION,
      AgentCapability.MEMORY_ACCESS,
      AgentCapability.TOOL_USE,
    ],
    model: MODEL_CONFIGS['gpt-4'],
    inputs: [
      {
        id: 'objective',
        name: 'Primary Objective',
        type: PortDataType.STRING,
        required: true,
        description: 'Main goal to accomplish',
      },
      {
        id: 'agents',
        name: 'Available Agents',
        type: PortDataType.ARRAY,
        required: false,
        description: 'List of available agent types',
      },
      {
        id: 'constraints',
        name: 'Constraints',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Operational constraints and rules',
      },
    ],
    outputs: [
      {
        id: 'plan',
        name: 'Execution Plan',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Orchestrated execution plan',
      },
      {
        id: 'assignments',
        name: 'Agent Assignments',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Tasks assigned to each agent',
      },
      {
        id: 'narrative',
        name: 'Narrative Output',
        type: PortDataType.STRING,
        required: false,
        description: 'Narrative description of events',
      },
    ],
    parameters: {
      maxConcurrentAgents: 5,
      planningDepth: 3,
      narrativeStyle: 'descriptive',
    },
    ui: AGENT_UI_CONFIGS[AgentType.WHALE],
  },

  // ========================================================================
  // FLEET - A2A network, faction system
  // ========================================================================
  [AgentType.FLEET]: {
    type: AgentType.FLEET,
    name: 'Fleet',
    description: 'Agent-to-agent network forming complex ecosystems. Handles faction dynamics, social simulations, and large-scale multi-agent interactions.',
    category: AgentCategory.NETWORK,
    capabilities: [
      AgentCapability.ORCHESTRATION,
      AgentCapability.SIMULATION,
      AgentCapability.MEMORY_ACCESS,
    ],
    model: MODEL_CONFIGS['deepseek'],
    inputs: [
      {
        id: 'agents',
        name: 'Agent Network',
        type: PortDataType.ARRAY,
        required: true,
        description: 'Array of connected agent configurations',
      },
      {
        id: 'rules',
        name: 'Interaction Rules',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Rules governing agent interactions',
      },
    ],
    outputs: [
      {
        id: 'state',
        name: 'Network State',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Current state of the network',
      },
      {
        id: 'emergent',
        name: 'Emergent Properties',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Emergent behaviors and patterns',
      },
      {
        id: 'conflicts',
        name: 'Conflicts',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Detected conflicts and resolutions',
      },
    ],
    parameters: {
      networkType: 'hierarchical',
      communicationProtocol: 'async',
      conflictResolution: 'voting',
    },
    ui: AGENT_UI_CONFIGS[AgentType.FLEET],
  },

  // ========================================================================
  // DOG - LoRA adapter, fine-tuning
  // ========================================================================
  [AgentType.DOG]: {
    type: AgentType.DOG,
    name: 'Dog',
    description: 'LoRA adapter agent for fine-tuning and personality injection. Adds specific behaviors, knowledge domains, or personality traits to other agents.',
    category: AgentCategory.ADAPTER,
    capabilities: [
      AgentCapability.ANALYSIS,
    ],
    model: MODEL_CONFIGS['slm'],
    inputs: [
      {
        id: 'baseModel',
        name: 'Base Model',
        type: PortDataType.STRING,
        required: true,
        description: 'Base model to adapt',
      },
      {
        id: 'adapter',
        name: 'Adapter Config',
        type: PortDataType.OBJECT,
        required: true,
        description: 'LoRA adapter configuration',
      },
      {
        id: 'trainingData',
        name: 'Training Data',
        type: PortDataType.ARRAY,
        required: false,
        description: 'Data for fine-tuning',
      },
    ],
    outputs: [
      {
        id: 'adaptedModel',
        name: 'Adapted Model',
        type: PortDataType.STRING,
        required: false,
        description: 'Identifier for the adapted model',
      },
      {
        id: 'metrics',
        name: 'Training Metrics',
        type: PortDataType.OBJECT,
        required: false,
        description: 'Performance metrics after adaptation',
      },
    ],
    parameters: {
      rank: 8,
      alpha: 16,
      dropout: 0.1,
      epochs: 3,
    },
    ui: AGENT_UI_CONFIGS[AgentType.DOG],
  },
};

// ============================================================================
// Template Definitions
// ============================================================================

/**
 * Create a basic workflow from template
 */
function createTemplateWorkflow(
  id: string,
  name: string,
  description: string,
  nodes: Partial<AgentNode>[],
  connections: Partial<Connection>[]
): Workflow {
  const fullNodes: AgentNode[] = nodes.map((n, i) => ({
    id: n.id || `node_${i}`,
    type: n.type || AgentType.CAPTAIN,
    position: n.position || { x: 100 + i * 200, y: 100 },
    config: AGENT_REGISTRY[n.type || AgentType.CAPTAIN],
    inputs: [],
    outputs: [],
    status: AgentStatus.idle,
    data: n.data || {},
    label: n.label,
    result: undefined,
  }));

  const fullConnections: Connection[] = connections.map((c, i) => ({
    id: c.id || `conn_${i}`,
    sourceId: c.sourceId,
    sourcePort: c.sourcePort || 'output',
    targetId: c.targetId,
    targetPort: c.targetPort || 'input',
    dataType: c.dataType || PortDataType.ANY,
    state: 'idle',
    data: c.data,
  }));

  return {
    id,
    name,
    description,
    nodes: fullNodes,
    connections: fullConnections,
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}

/**
 * Workflow template registry
 */
export const TEMPLATES: WorkflowTemplate[] = [
  // ========================================================================
  // Tutor Template
  // ========================================================================
  {
    id: 'template-tutor-basic',
    name: 'Basic Tutor',
    description: 'A simple tutoring workflow with Captain as guide and Deckhand for quick answers.',
    category: TemplateCategory.TUTOR,
    preview: createTemplateWorkflow(
      'template-tutor-basic',
      'Basic Tutor',
      'A simple tutoring workflow',
      [
        {
          id: 'captain',
          type: AgentType.CAPTAIN,
          position: { x: 100, y: 150 },
          label: 'Tutorial Guide',
        },
        {
          id: 'deckhand',
          type: AgentType.DECKHAND,
          position: { x: 400, y: 150 },
          label: 'Quick Answer',
        },
        {
          id: 'zooplankton',
          type: AgentType.ZOOPLANKTON,
          position: { x: 700, y: 150 },
          label: 'Token Counter',
        },
      ],
      [
        {
          sourceId: 'captain',
          sourcePort: 'delegation',
          targetId: 'deckhand',
          targetPort: 'task',
          dataType: PortDataType.MESSAGE,
        },
        {
          sourceId: 'deckhand',
          sourcePort: 'result',
          targetId: 'zooplankton',
          targetPort: 'text',
          dataType: PortDataType.ANY,
        },
      ]
    ),
    tags: ['tutor', 'learning', 'basic'],
    difficulty: 'beginner',
  },

  // ========================================================================
  // DM Prep Template
  // ========================================================================
  {
    id: 'template-dm-prep',
    name: 'DM Prep Assistant',
    description: 'Prepare campaigns with Whale orchestrator and Fleet for faction management.',
    category: TemplateCategory.DM_PREP,
    preview: createTemplateWorkflow(
      'template-dm-prep',
      'DM Prep Assistant',
      'Campaign preparation workflow',
      [
        {
          id: 'whale',
          type: AgentType.WHALE,
          position: { x: 100, y: 150 },
          label: 'Dungeon Master',
        },
        {
          id: 'fleet',
          type: AgentType.FLEET,
          position: { x: 400, y: 100 },
          label: 'Faction Manager',
        },
        {
          id: 'herring',
          type: AgentType.HERRING,
          position: { x: 400, y: 250 },
          label: 'Encounter Builder',
        },
        {
          id: 'deckhand',
          type: AgentType.DECKHAND,
          position: { x: 700, y: 175 },
          label: 'Stat Roller',
        },
      ],
      [
        {
          sourceId: 'whale',
          sourcePort: 'assignments',
          targetId: 'fleet',
          targetPort: 'agents',
          dataType: PortDataType.ARRAY,
        },
        {
          sourceId: 'whale',
          sourcePort: 'assignments',
          targetId: 'herring',
          targetPort: 'vectors',
          dataType: PortDataType.ARRAY,
        },
        {
          sourceId: 'fleet',
          sourcePort: 'state',
          targetId: 'deckhand',
          targetPort: 'context',
          dataType: PortDataType.OBJECT,
        },
      ]
    ),
    tags: ['dnd', 'dm', 'campaign', 'prep'],
    difficulty: 'intermediate',
  },

  // ========================================================================
  // Practice Template
  // ========================================================================
  {
    id: 'template-practice-combat',
    name: 'Combat Practice',
    description: 'Simulated combat scenarios with AI opponents using Herring swarm.',
    category: TemplateCategory.PRACTICE,
    preview: createTemplateWorkflow(
      'template-practice-combat',
      'Combat Practice',
      'Combat simulation workflow',
      [
        {
          id: 'whale',
          type: AgentType.WHALE,
          position: { x: 100, y: 150 },
          label: 'Combat Referee',
        },
        {
          id: 'herring',
          type: AgentType.HERRING,
          position: { x: 400, y: 100 },
          label: 'Enemy Swarm',
        },
        {
          id: 'deckhand',
          type: AgentType.DECKHAND,
          position: { x: 400, y: 250 },
          label: 'Rules Engine',
        },
      ],
      [
        {
          sourceId: 'whale',
          sourcePort: 'assignments',
          targetId: 'herring',
          targetPort: 'vectors',
          dataType: PortDataType.ARRAY,
        },
        {
          sourceId: 'whale',
          sourcePort: 'plan',
          targetId: 'deckhand',
          targetPort: 'task',
          dataType: PortDataType.OBJECT,
        },
      ]
    ),
    tags: ['combat', 'practice', 'simulation'],
    difficulty: 'intermediate',
  },

  // ========================================================================
  // Visualization Template
  // ========================================================================
  {
    id: 'template-viz-attention',
    name: 'Attention Visualization',
    description: 'Visualize attention patterns using multiple Zooplankton processors.',
    category: TemplateCategory.VISUALIZATION,
    preview: createTemplateWorkflow(
      'template-viz-attention',
      'Attention Visualization',
      'Attention heat map workflow',
      [
        {
          id: 'captain',
          type: AgentType.CAPTAIN,
          position: { x: 50, y: 150 },
          label: 'Coordinator',
        },
        {
          id: 'zoo1',
          type: AgentType.ZOOPLANKTON,
          position: { x: 300, y: 50 },
          label: 'Layer 1',
        },
        {
          id: 'zoo2',
          type: AgentType.ZOOPLANKTON,
          position: { x: 300, y: 150 },
          label: 'Layer 2',
        },
        {
          id: 'zoo3',
          type: AgentType.ZOOPLANKTON,
          position: { x: 300, y: 250 },
          label: 'Layer 3',
        },
        {
          id: 'herring',
          type: AgentType.HERRING,
          position: { x: 550, y: 150 },
          label: 'Aggregator',
        },
      ],
      [
        {
          sourceId: 'captain',
          sourcePort: 'response',
          targetId: 'zoo1',
          targetPort: 'text',
          dataType: PortDataType.STRING,
        },
        {
          sourceId: 'captain',
          sourcePort: 'response',
          targetId: 'zoo2',
          targetPort: 'text',
          dataType: PortDataType.STRING,
        },
        {
          sourceId: 'captain',
          sourcePort: 'response',
          targetId: 'zoo3',
          targetPort: 'text',
          dataType: PortDataType.STRING,
        },
        {
          sourceId: 'zoo1',
          sourcePort: 'tokens',
          targetId: 'herring',
          targetPort: 'vectors',
          dataType: PortDataType.ARRAY,
        },
        {
          sourceId: 'zoo2',
          sourcePort: 'tokens',
          targetId: 'herring',
          targetPort: 'vectors',
          dataType: PortDataType.ARRAY,
        },
        {
          sourceId: 'zoo3',
          sourcePort: 'tokens',
          targetId: 'herring',
          targetPort: 'vectors',
          dataType: PortDataType.ARRAY,
        },
      ]
    ),
    tags: ['visualization', 'attention', 'neural'],
    difficulty: 'advanced',
  },

  // ========================================================================
  // Custom Template
  // ========================================================================
  {
    id: 'template-custom-blank',
    name: 'Blank Canvas',
    description: 'Start with a blank workflow and build your own agent orchestration.',
    category: TemplateCategory.CUSTOM,
    preview: createTemplateWorkflow(
      'template-custom-blank',
      'Blank Canvas',
      'Empty workflow for custom builds',
      [],
      []
    ),
    tags: ['blank', 'custom'],
    difficulty: 'beginner',
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get agent config by type
 */
export function getAgentConfig(type: AgentType): AgentConfig {
  return AGENT_REGISTRY[type];
}

/**
 * Get all agent configs
 */
export function getAllAgentConfigs(): AgentConfig[] {
  return Object.values(AGENT_REGISTRY);
}

/**
 * Get agent configs by category
 */
export function getAgentsByCategory(category: AgentCategory): AgentConfig[] {
  return Object.values(AGENT_REGISTRY).filter((a) => a.category === category);
}

/**
 * Get template by ID
 */
export function getTemplate(id: string): WorkflowTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/**
 * Get all templates
 */
export function getAllTemplates(): WorkflowTemplate[] {
  return TEMPLATES;
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: TemplateCategory): WorkflowTemplate[] {
  return TEMPLATES.filter((t) => t.category === category);
}

/**
 * Create a new agent node from type
 */
export function createAgentNode(
  type: AgentType,
  position: Position,
  id?: string
): AgentNode {
  const config = getAgentConfig(type);
  return {
    id: id || `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    position,
    config,
    inputs: [],
    outputs: [],
    status: AgentStatus.idle,
    data: {},
  };
}

/**
 * Clone a workflow
 * Uses structuredClone for better performance and special type support
 */
export function cloneWorkflow(workflow: Workflow): Workflow {
  // Use structuredClone if available (Node.js 17+ and modern browsers)
  if (typeof structuredClone !== 'undefined') {
    return structuredClone(workflow);
  }
  // Fallback to JSON cloning for older environments
  return JSON.parse(JSON.stringify(workflow));
}

/**
 * Validate workflow structure
 */
export function validateWorkflow(workflow: Workflow): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check for duplicate node IDs
  const nodeIds = new Set<string>();
  for (const node of workflow.nodes) {
    if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node ID: ${node.id}`);
    }
    nodeIds.add(node.id);
  }

  // Check connections reference valid nodes
  for (const conn of workflow.connections) {
    if (!nodeIds.has(conn.sourceId)) {
      errors.push(`Connection references invalid source node: ${conn.sourceId}`);
    }
    if (!nodeIds.has(conn.targetId)) {
      errors.push(`Connection references invalid target node: ${conn.targetId}`);
    }
  }

  // Check for circular dependencies
  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function hasCycle(nodeId: string): boolean {
    if (recursionStack.has(nodeId)) {
      return true;
    }
    if (visited.has(nodeId)) {
      return false;
    }

    visited.add(nodeId);
    recursionStack.add(nodeId);

    const outgoingConns = workflow.connections.filter((c) => c.sourceId === nodeId);
    for (const conn of outgoingConns) {
      if (hasCycle(conn.targetId)) {
        return true;
      }
    }

    recursionStack.delete(nodeId);
    return false;
  }

  for (const node of workflow.nodes) {
    if (hasCycle(node.id)) {
      errors.push('Workflow contains circular dependencies');
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
