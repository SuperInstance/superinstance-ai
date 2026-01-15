/**
 * User Customization Framework - Main Export
 *
 * Comprehensive user customization framework for SuperInstance.AI
 */

// Core types and interfaces
export * from './core/types';

// State management
export { useCustomizationStore } from './core/store';

// Profile management
export { ProfileManager, AdaptationEngine, profileManager, adaptationEngine } from './profiles/manager';
export {
  gamerTemplate,
  studentTemplate,
  gameMakerTemplate,
  educatorTemplate,
  developerTemplate,
  profileTemplates,
  getTemplateByPersona,
  getTemplateById,
  getFeaturedTemplates,
} from './profiles/presets';

// React components
export { default as CustomizationPanel } from './components/CustomizationPanel';
export { ProfileSelector } from './components/ProfileSelector';
export { LayoutCustomizer } from './components/LayoutCustomizer';
export { InteractionCustomizer } from './components/InteractionCustomizer';
export { VisualCustomizer } from './components/VisualCustomizer';
export { WorkflowCustomizer } from './components/WorkflowCustomizer';
export { AICustomizer } from './components/AICustomizer';
export { LearningCustomizer } from './components/LearningCustomizer';
export { SuggestionPanel } from './components/SuggestionPanel';

// Utility functions
export * from './utils/helpers';
