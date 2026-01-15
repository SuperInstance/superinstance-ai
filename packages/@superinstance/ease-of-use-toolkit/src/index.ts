// Ease of Use Toolkit - Comprehensive accessibility and ease-of-use features

// Progressive Disclosure Components
export { ProgressiveDisclosure } from './components/progressive-disclosure';
export { FeatureGate } from './components/feature-gate';
export { ContextualHint } from './components/contextual-hint';
export { SmartTooltip } from './components/smart-tooltip';

// Guidance System
export { GuidanceSystem } from './systems/guidance-system';
export { InteractiveTutorial } from './components/interactive-tutorial';
export { StepByStepWizard } from './components/step-by-step-wizard';
export { LearningPath } from './components/learning-path';

// User Assessment
export { UserAssessment } from './systems/user-assessment';
export { SkillEvaluator } from './components/skill-evaluator';
export { LearningStyleDetector } from './components/learning-style-detector';
export { ExperienceTracker } from './components/experience-tracker';

// Natural Language Integration
export { NaturalLanguageProcessor } from './systems/natural-language-processor';
export { VoiceCommandInterface } from './components/voice-command-interface';
export { ConversationalInterface } from './components/conversational-interface';
export { IntentRecognizer } from './components/intent-recognizer';

// Assistance Engine
export { AssistanceEngine } from './systems/assistance-engine';
export { ContextHelpProvider } from './components/context-help-provider';
export { ErrorPrevention } from './components/error-prevention';
export { SmartSuggestions } from './components/smart-suggestions';

// Family Collaboration
export { FamilyWorkspace } from './components/family-workspace';
export { MentorshipSystem } from './components/mentorship-system';
export { CollaborativeEditor } from './components/collaborative-editor';
export { FamilySettings } from './components/family-settings';

// Learning System
export { LearningEngine } from './systems/learning-engine';
export { MicroLearningModule } from './components/micro-learning-module';
export { SkillTree } from './components/skill-tree';
export { AchievementSystem } from './components/achievement-system';

// Community Features
export { CommunitySpace } from './components/community-space';
export { MentorMatching } from './components/mentor-matching';
export { KnowledgeSharing } from './components/knowledge-sharing';
export { SocialLearning } from './components/social-learning';

// Templates and Workflows
export { TemplateEngine } from './systems/template-engine';
export { ProjectStarter } from './components/project-starter';
export { WorkflowAssistant } from './components/workflow-assistant';
export { OneClickDeploy } from './components/one-click-deploy';

// Utilities and Hooks
export { useProgressiveDisclosure } from './hooks/use-progressive-disclosure';
export { useGuidance } from './hooks/use-guidance';
export { useUserAssessment } from './hooks/use-user-assessment';
export { useNaturalLanguage } from './hooks/use-natural-language';
export { useAssistance } from './hooks/use-assistance';
export { useLearning } from './hooks/use-learning';

// Types and Interfaces
export type {
  UserAssessmentData,
  SkillLevel,
  LearningStyle,
  GuidanceLevel,
  NaturalLanguageInput,
  AssistanceContext,
  TemplateOptions,
  WorkflowStep
} from './types';

// Constants
export {
  ACCESSIBILITY_LEVELS,
  GUIDANCE_TYPES,
  LEARNING_STYLES,
  SKILL_LEVELS,
  NATURAL_LANGUAGE_COMMANDS,
  WORKFLOW_CATEGORIES
} from './constants';

// Configuration
export {
  defaultConfig,
  createCustomConfig,
  configureEaseOfUse
} from './config/ease-of-use-config';

// Error Boundary
export { EaseOfUseErrorBoundary } from './components/error-boundary';

// Analytics
export { EaseOfUseAnalytics } from './systems/analytics';