// Core Types for Ease of Use Toolkit

// User Assessment Types
export interface UserAssessmentData {
  id: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  experience: ExperienceLevel;
  preferences: UserPreferences;
  goals: LearningGoal[];
  assessmentHistory: AssessmentHistory[];
}

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type LearningStyle =
  | 'visual'
  | 'auditory'
  | 'kinesthetic'
  | 'reading'
  | 'mixed'
  | 'adaptive';

export type ExperienceLevel = 'novice' | 'apprentice' | 'journeyman' | 'expert';

export interface UserPreferences {
  interfaceComplexity: 'simple' | 'moderate' | 'advanced' | 'expert';
  guidanceLevel: 'minimal' | 'guided' | 'detailed' | 'comprehensive';
  learningPace: 'slow' | 'normal' | 'fast';
  visualStyle: 'minimal' | 'standard' | 'rich';
  audioEnabled: boolean;
  voiceEnabled: boolean;
}

export interface LearningGoal {
  id: string;
  title: string;
  description: string;
  targetDate: Date;
  priority: 'low' | 'medium' | 'high';
  progress: number; // 0-100
  milestones: Milestone[];
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  completedAt?: Date;
  reward?: Reward;
}

export interface Reward {
  type: 'badge' | 'achievement' | 'unlock' | 'recognition';
  title: string;
  description: string;
  icon?: string;
}

export interface AssessmentHistory {
  id: string;
  assessmentType: string;
  score: number;
  maxScore: number;
  completedAt: Date;
  feedback: string;
}

// Guidance System Types
export type GuidanceLevel = 'none' | 'minimal' | 'guided' | 'detailed' | 'comprehensive';

export interface GuidanceContext {
  currentTask: string;
  userSkill: SkillLevel;
  project: ProjectContext;
  environment: EnvironmentContext;
  history: InteractionHistory;
}

export interface GuidanceContent {
  type: 'hint' | 'tooltip' | 'tutorial' | 'explanation';
  content: string;
  visual?: VisualGuidance;
  auditory?: AuditoryGuidance;
  interactive?: InteractiveGuidance;
  priority: number;
  timing: 'immediate' | 'on-demand' | 'contextual';
}

export interface VisualGuidance {
  highlight?: boolean;
  arrows?: boolean;
  focus?: boolean;
  annotations?: string[];
}

export interface AuditoryGuidance {
  message?: string;
  priority?: 'normal' | 'high' | 'critical';
}

export interface InteractiveGuidance {
  steps: GuidanceStep[];
  allowSkip: boolean;
  provideHelp: boolean;
}

export interface GuidanceStep {
  id: string;
  instruction: string;
  target?: string;
  action?: string;
  validation?: string;
  help?: string;
}

// Natural Language Types
export interface NaturalLanguageInput {
  text: string;
  audio?: AudioBuffer;
  timestamp: Date;
  userId: string;
  context: Context;
  modality: 'text' | 'voice' | 'gesture';
}

export interface NaturalLanguageOutput {
  response: string;
  actions: Action[];
  confidence: number;
  intent: Intent;
  entities: Entity[];
}

export interface Intent {
  name: string;
  confidence: number;
  parameters: Record<string, any>;
}

export interface Entity {
  type: string;
  value: string;
  confidence: number;
  start: number;
  end: number;
}

export interface Action {
  type: 'create' | 'modify' | 'delete' | 'navigate' | 'learn';
  target: string;
  parameters: Record<string, any>;
  confidence: number;
}

// Assistance Engine Types
export interface AssistanceContext {
  user: User;
  task: Task;
  environment: Environment;
  error?: Error;
  performance?: PerformanceMetrics;
}

export interface AssistanceProvider {
  id: string;
  name: string;
  type: 'contextual' | 'proactive' | 'reactive';
  priority: number;
  canHandle: (context: AssistanceContext) => boolean;
  provide: (context: AssistanceContext) => Promise<AssistanceResponse>;
}

export interface AssistanceResponse {
  type: 'help' | 'warning' | 'error' | 'suggestion' | 'confirmation';
  message: string;
  actions: AssistanceAction[];
  priority: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
}

export interface AssistanceAction {
  id: string;
  label: string;
  action: () => void;
  secondary?: boolean;
  destructive?: boolean;
}

// Project and Workflow Types
export interface ProjectContext {
  id: string;
  name: string;
  type: 'game' | 'app' | 'web' | 'other';
  complexity: 'simple' | 'moderate' | 'complex';
  technologies: string[];
  progress: number;
  lastModified: Date;
}

export interface EnvironmentContext {
  platform: 'web' | 'desktop' | 'mobile' | 'vr' | 'ar';
  device: {
    type: 'mobile' | 'tablet' | 'desktop' | 'vr' | 'ar';
    capabilities: string[];
  };
  network: 'offline' | 'slow' | 'normal' | 'fast';
  accessibility: AccessibilitySettings;
}

export interface AccessibilitySettings {
  screenReader: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  textToSpeech: boolean;
  voiceControl: boolean;
}

export interface Task {
  id: string;
  name: string;
  type: 'creation' | 'modification' | 'debugging' | 'learning';
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  dependencies: string[];
  steps: TaskStep[];
}

export interface TaskStep {
  id: string;
  name: string;
  description: string;
  completed: boolean;
  status: 'pending' | 'in-progress' | 'completed' | 'blocked';
  error?: string;
}

// Learning System Types
export interface LearningModule {
  id: string;
  title: string;
  description: string;
  type: 'micro' | 'standard' | 'advanced';
  duration: number;
  prerequisites: string[];
  learningObjectives: string[];
  content: LearningContent[];
  assessment?: Assessment;
}

export interface LearningContent {
  id: string;
  type: 'text' | 'video' | 'interactive' | 'quiz' | 'exercise';
  content: any; // Can be string, video URL, component, etc.
  order: number;
}

export interface Assessment {
  id: string;
  type: 'quiz' | 'practical' | 'project';
  questions: AssessmentQuestion[];
  passingScore: number;
  timeLimit?: number;
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'true-false' | 'code' | 'short-answer';
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  level: number; // 0-100
  xp: number;
  milestones: Milestone[];
  relatedSkills: string[];
}

// Template and Workflow Types
export interface TemplateOptions {
  category: string;
  difficulty: SkillLevel;
  features: string[];
  customizations: Record<string, any>;
  accessibility: AccessibilitySettings;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: SkillLevel;
  estimatedTime: number;
  features: TemplateFeature[];
  customizations: CustomizationOption[];
  accessibility: AccessibilitySettings;
}

export interface TemplateFeature {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  required: boolean;
  dependencies: string[];
}

export interface CustomizationOption {
  id: string;
  name: string;
  type: 'select' | 'toggle' | 'input' | 'slider';
  options?: string[];
  defaultValue: any;
  description: string;
}

export interface WorkflowStep {
  id: string;
  name: string;
  description: string;
  type: 'automatic' | 'manual' | 'approval';
  required: boolean;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  output?: any;
  error?: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  status: 'draft' | 'running' | 'completed' | 'failed';
  progress: number;
  startTime?: Date;
  endTime?: Date;
}

// Analytics Types
export interface InteractionData {
  userId: string;
  timestamp: Date;
  action: string;
  target: string;
  duration?: number;
  success: boolean;
  error?: string;
  context: Record<string, any>;
}

export interface PerformanceMetrics {
  responseTime: number;
  successRate: number;
  errorRate: number;
  userSatisfaction: number;
  completionTime: number;
  efficiency: number;
}

export interface AnalyticsEvent {
  type: string;
  userId: string;
  timestamp: Date;
  data: Record<string, any>;
  metadata?: Record<string, any>;
}

// Error Handling Types
export interface EaseOfUseError {
  code: string;
  message: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  context: Record<string, any>;
  recovery?: string;
  timestamp: Date;
}

export interface RecoveryStrategy {
  id: string;
  name: string;
  description: string;
  canHandle: (error: EaseOfUseError) => boolean;
  recover: (error: EaseOfUseError) => Promise<boolean>;
}

// Configuration Types
export interface EaseOfUseConfig {
  defaultGuidanceLevel: GuidanceLevel;
  progressiveDisclosure: ProgressiveDisclosureConfig;
  naturalLanguage: NaturalLanguageConfig;
  assistance: AssistanceConfig;
  learning: LearningConfig;
  templates: TemplateConfig;
  analytics: AnalyticsConfig;
  accessibility: AccessibilityConfig;
}

export interface ProgressiveDisclosureConfig {
  enabled: boolean;
  maxComplexity: SkillLevel;
  revealRate: number;
  hideAfter: number;
  showHints: boolean;
}

export interface NaturalLanguageConfig {
  enabled: boolean;
  autoCorrect: boolean;
  contextWindow: number;
  confidenceThreshold: number;
  supportedLanguages: string[];
}

export interface AssistanceConfig {
  enabled: boolean;
  proactive: boolean;
  contextual: boolean;
  reactive: boolean;
  maxSuggestions: number;
}

export interface LearningConfig {
  enabled: boolean;
  adaptive: boolean;
  personalized: boolean;
  microLearning: boolean;
  skillTracking: boolean;
}

export interface TemplateConfig {
  enabled: boolean;
  autoSelect: boolean;
  customization: boolean;
  accessibility: boolean;
}

export interface AnalyticsConfig {
  enabled: boolean;
  trackingLevel: 'minimal' | 'normal' | 'detailed';
  anonymize: boolean;
  retention: number; // days
}

export interface AccessibilityConfig {
  wcag: '2.1' | '2.2';
  level: 'A' | 'AA' | 'AAA';
  enforced: boolean;
  testing: boolean;
  reporting: boolean;
}

// Export all key types for easy importing
export type {
  UserAssessmentData,
  SkillLevel,
  LearningStyle,
  ExperienceLevel,
  UserPreferences,
  LearningGoal,
  Milestone,
  Reward,
  AssessmentHistory,
  GuidanceLevel,
  GuidanceContext,
  GuidanceContent,
  VisualGuidance,
  AuditoryGuidance,
  InteractiveGuidance,
  GuidanceStep,
  NaturalLanguageInput,
  NaturalLanguageOutput,
  Intent,
  Entity,
  Action,
  AssistanceContext,
  AssistanceProvider,
  AssistanceResponse,
  AssistanceAction,
  ProjectContext,
  EnvironmentContext,
  AccessibilitySettings,
  Task,
  TaskStep,
  LearningModule,
  LearningContent,
  Assessment,
  AssessmentQuestion,
  Skill,
  TemplateOptions,
  Template,
  TemplateFeature,
  CustomizationOption,
  WorkflowStep,
  Workflow,
  InteractionData,
  PerformanceMetrics,
  AnalyticsEvent,
  EaseOfUseError,
  RecoveryStrategy,
  EaseOfUseConfig,
  ProgressiveDisclosureConfig,
  NaturalLanguageConfig,
  AssistanceConfig,
  LearningConfig,
  TemplateConfig,
  AnalyticsConfig,
  AccessibilityConfig
};