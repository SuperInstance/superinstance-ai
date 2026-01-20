/**
 * BMAD Expansion Packs Type Definitions
 *
 * Comprehensive type definitions for BMAD integration
 */

// Core BMAD types
export interface BMADConfig {
  domain: string;
  environment: 'development' | 'staging' | 'production';
  scale: 0 | 1 | 2 | 3 | 4; // Scale level from simple to enterprise
  expansionPacks: ExpansionPack[];
  agents: BMADAgent[];
  workflow: WorkflowStep[];
  knowledgeFederation?: KnowledgeGraph;
}

export interface ExpansionPackConfig {
  domain: string;
  version: string;
  enabled: boolean;
  agents: AgentConfig[];
  workflows: WorkflowStep[];
  dependencies: string[];
}

export interface AgentConfig {
  name: string;
  type: 'specialist' | 'generalist' | 'coordinator';
  expertise: string[];
  capabilities: string[];
  configuration: Record<string, any>;
}

export interface WorkflowStep {
  step: string;
  description: string;
  duration?: string;
  agents: string[];
  deliverables: string[];
  dependencies?: string[];
  alternatives?: WorkflowStep[];
}

export interface KnowledgeGraph {
  domains: string[];
  concepts: Map<string, KnowledgeConcept>;
  relationships: Map<string, KnowledgeRelationship>;
  updateFrequency: 'real-time' | 'daily' | 'weekly';
}

export interface KnowledgeConcept {
  id: string;
  name: string;
  domain: string;
  description: string;
  relationships: string[];
  metadata: Record<string, any>;
}

export interface KnowledgeRelationship {
  from: string;
  to: string;
  type: 'prerequisite' | 'related' | 'advanced';
  strength: number;
}

// Agent types
export interface BMADAgent {
  id: string;
  name: string;
  type: AgentType;
  expertise: string[];
  capabilities: string[];
  configuration: AgentConfiguration;

  execute(input: any): Promise<AgentResult>;
  collaborate(agents: BMADAgent[], task: string): Promise<CollaborationResult>;
  learn(data: LearningData): Promise<void>;
}

export type AgentType =
  | 'device-simulator'
  | 'educational-ai'
  | 'learning-path'
  | 'performance-monitor'
  | 'team-formation'
  | 'physics-engine'
  | 'game-design'
  | 'ux-analyzer'
  | 'conflict-resolver'
  | 'load-balancer';

export interface AgentConfiguration {
  domain: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  learningStyle?: 'visual' | 'auditory' | 'kinesthetic';
  specialization?: string[];
  performance: {
    timeout: number;
    retries: number;
    fallback: string;
  };
}

export interface AgentResult {
  success: boolean;
  output: any;
  metrics: AgentMetrics;
  learnings?: LearningData[];
}

export interface AgentMetrics {
  executionTime: number;
  accuracy: number;
  resourceUsage: {
    memory: number;
    cpu: number;
  };
  collaborationScore?: number;
}

export interface CollaborationResult {
  output: any;
  participatingAgents: string[];
  coordinationStrategy: string;
  performance: AgentMetrics;
}

export interface LearningData {
  type: 'success' | 'failure' | 'observation';
  input: any;
  expected?: any;
  actual: any;
  timestamp: number;
  metadata?: Record<string, any>;
}

// Workflow types
export interface BMADWorkflow {
  id: string;
  name: string;
  description: string;
  scale: number;
  expansionPacks: ExpansionPack[];
  agents: BMADAgent[];
  workflow: WorkflowStep[];
  configuration: WorkflowConfiguration;

  execute(input: any): Promise<WorkflowResult>;
  validate(): Promise<ValidationResult>;
  optimize(): Promise<void>;
  adapt(context: any): Promise<void>;
}

export interface WorkflowConfiguration {
  parallelism: number;
  errorHandling: {
    strategy: 'retry' | 'skip' | 'fail-fast';
    maxRetries: number;
  };
  performance: {
    optimization: boolean;
    monitoring: boolean;
  };
  learning: {
    enabled: boolean;
    feedback: 'immediate' | 'batch';
  };
}

export interface WorkflowResult {
  success: boolean;
  output: any;
  duration: number;
  steps: Map<string, StepResult>;
  metrics: WorkflowMetrics;
  learnings: LearningData[];
}

export interface StepResult {
  step: string;
  success: boolean;
  output: any;
  duration: number;
  agents: string[];
  errors?: string[];
}

export interface WorkflowMetrics {
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  averageStepTime: number;
  totalExecutionTime: number;
  efficiency: number;
  learningRate: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
}

// Expansion pack types
export abstract class ExpansionPack {
  abstract readonly domain: string;
  abstract readonly version: string;
  abstract readonly description: string;

  protected config: ExpansionPackConfig;

  abstract initialize(config: ExpansionPackConfig): Promise<void>;
  abstract createAgents(): Promise<BMADAgent[]>;
  abstract createWorkflows(): Promise<WorkflowStep[]>;
  abstract validate(): Promise<ValidationResult>;

  isEnabled(): boolean {
    return this.config.enabled;
  }

  getDependencies(): string[] {
    return this.config.dependencies;
  }
}

// Performance and monitoring types
export interface PerformanceMetrics {
  responseTime: {
    average: number;
    p95: number;
    p99: number;
    max: number;
  };
  throughput: {
    requests: number;
    successful: number;
    failed: number;
    rate: number;
  };
  resourceUsage: {
    memory: {
      used: number;
      available: number;
      percentage: number;
    };
    cpu: {
      usage: number;
      temperature?: number;
    };
    network: {
      latency: number;
      bandwidth: number;
    };
  };
  errors: {
    total: number;
    byType: Map<string, number>;
    byAgent: Map<string, number>;
  };
}

export interface AssessmentMetrics {
  learningProgress: {
    completed: number;
    total: number;
    percentage: number;
  };
  engagement: {
    timeSpent: number;
    interactions: number;
    satisfaction: number;
  };
  performance: {
    accuracy: number;
    improvementRate: number;
    consistency: number;
  };
  mastery: {
    conceptsMastered: string[];
    skillsAcquired: string[];
    nextSteps: string[];
  };
}

// User and learning types
export interface User {
  id: string;
  name: string;
  email: string;
  preferences: UserPreferences;
  learningHistory: LearningHistory[];
  performance: UserPerformance;
}

export interface UserPreferences {
  learningStyle: 'visual' | 'auditory' | 'kinesthetic' | 'mixed';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  language: string;
  accessibility: AccessibilitySettings;
}

export interface AccessibilitySettings {
  textToSpeech: boolean;
  speechToText: boolean;
  highContrast: boolean;
  fontSize: 'small' | 'medium' | 'large';
  screenReader: boolean;
}

export interface LearningHistory {
  timestamp: number;
  type: 'lesson' | 'project' | 'assessment' | 'exploration';
  content: string;
  duration: number;
  success: boolean;
  metrics: AssessmentMetrics;
}

export interface UserPerformance {
  overallScore: number;
  skillLevel: Map<string, number>;
  consistency: number;
  improvementRate: number;
  strengths: string[];
  weaknesses: string[];
}

// Device simulation types
export interface DeviceSimulation {
  deviceId: string;
  deviceType: 'arduino' | 'esp32' | 'jetson' | 'generic';
  state: DeviceState;
  capabilities: DeviceCapability[];
  configuration: DeviceConfiguration;
  performance: SimulationPerformance;
}

export interface DeviceState {
  status: 'idle' | 'running' | 'error' | 'maintenance';
  sensors: Map<string, SensorData>;
  actuators: Map<string, ActuatorState>;
  memory: MemoryState;
  network: NetworkState;
}

export interface DeviceCapability {
  type: 'sensor' | 'actuator' | 'communication' | 'processing';
  name: string;
  specifications: Record<string, any>;
  limitations: string[];
}

export interface DeviceConfiguration {
  pinLayout: Map<string, number>;
  communicationProtocols: string[];
  powerConsumption: {
    idle: number;
    active: number;
    max: number;
  };
  supportedLibraries: string[];
}

export interface SimulationPerformance {
  responseTime: number;
  accuracy: number;
  stability: number;
  resourceUsage: {
    memory: number;
    cpu: number;
  };
}

// Error handling types
export interface BMADError {
  code: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  agent?: string;
  step?: string;
  timestamp: number;
  context: Record<string, any>;
  suggestions: string[];
}

export interface ErrorHandler {
  canHandle(error: BMADError): boolean;
  handle(error: BMADError): Promise<HandlingResult>;
  recover(error: BMADError): Promise<void>;
}

export interface HandlingResult {
  success: boolean;
  output?: any;
  fallbackUsed?: boolean;
  suggestions?: string[];
}

// Configuration and settings types
export interface PlatformSettings {
  bmad: {
    enabled: boolean;
    scale: number;
    environment: 'development' | 'staging' | 'production';
    logging: {
      level: 'debug' | 'info' | 'warn' | 'error';
      format: 'json' | 'text';
    };
    performance: {
      optimization: boolean;
      monitoring: boolean;
      caching: boolean;
    };
  };
  simulation: {
    defaultDeviceType: string;
    physicsEngine: 'basic' | 'advanced' | 'realistic';
    performance: {
      targetFrameRate: number;
      maxLatency: number;
    };
  };
  education: {
    defaultDifficulty: 'beginner' | 'intermediate' | 'advanced';
    assessmentMethod: 'formative' | 'summative' | 'mixed';
    feedback: {
      immediate: boolean;
      detailed: boolean;
    };
  };
}

// Event types
export interface BMADEvent {
  type: 'workflow_started' | 'workflow_completed' | 'agent_executed' | 'error_occurred';
  timestamp: number;
  data: any;
  source: string;
}

export interface EventHandler {
  canHandle(event: BMADEvent): boolean;
  handle(event: BMADEvent): Promise<void>;
}

// Export all types for convenience
export type {
  BMADConfig,
  ExpansionPackConfig,
  AgentConfig,
  WorkflowStep,
  KnowledgeGraph,
  BMADAgent,
  AgentType,
  AgentConfiguration,
  AgentResult,
  AgentMetrics,
  CollaborationResult,
  LearningData,
  BMADWorkflow,
  WorkflowConfiguration,
  WorkflowResult,
  StepResult,
  WorkflowMetrics,
  ValidationResult,
  PerformanceMetrics,
  AssessmentMetrics,
  User,
  UserPreferences,
  AccessibilitySettings,
  LearningHistory,
  UserPerformance,
  DeviceSimulation,
  DeviceState,
  DeviceCapability,
  DeviceConfiguration,
  SimulationPerformance,
  BMADError,
  ErrorHandler,
  HandlingResult,
  PlatformSettings,
  BMADEvent,
  EventHandler
};