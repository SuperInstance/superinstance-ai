/**
 * User Customization Framework - Core State Management
 *
 * Centralized store using Zustand for managing user customization state
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import {
  UserProfile,
  ProfileTemplate,
  UserPersona,
  ExperienceLevel,
  InterfaceLayout,
  InteractionPreferences,
  AIAssistanceConfig,
  VisualPreferences,
  WorkflowPreferences,
  LearningPreferences,
  CustomizationEvent,
  CustomizationEventType,
  BehaviorTrackingData,
  AdaptationSuggestion,
} from './types';

/**
 * Customization Store State
 */
interface CustomizationState {
  // Current active profile
  activeProfile: UserProfile | null;
  // All available profiles
  profiles: UserProfile[];
  // Profile templates
  templates: ProfileTemplate[];
  // Behavior tracking data
  behaviorHistory: BehaviorTrackingData[];
  // Adaptation suggestions
  suggestions: AdaptationSuggestion[];
  // Event history
  eventHistory: CustomizationEvent[];
  // Real-time adaptation enabled
  realTimeAdaptation: boolean;
  // Profile auto-save enabled
  autoSave: boolean;
  // Profile version
  version: string;

  // Actions
  setActiveProfile: (profileId: string) => void;
  createProfile: (profile: Omit<UserProfile, 'id' | 'createdAt' | 'modifiedAt'>) => UserProfile;
  updateProfile: (profileId: string, updates: Partial<UserProfile>) => void;
  deleteProfile: (profileId: string) => void;
  duplicateProfile: (profileId: string, newName: string) => UserProfile;
  importProfile: (profileData: UserProfile) => void;
  exportProfile: (profileId: string) => UserProfile | null;

  applyTemplate: (templateId: string, customizations?: Partial<UserProfile>) => UserProfile;
  createTemplate: (profileId: string, templateData: Omit<ProfileTemplate, 'id'>) => ProfileTemplate;

  // Layout actions
  updateLayout: (layout: Partial<InterfaceLayout>) => void;
  resetLayout: () => void;

  // Interaction actions
  updateInteraction: (interaction: Partial<InteractionPreferences>) => void;
  resetInteraction: () => void;

  // Visual actions
  updateVisual: (visual: Partial<VisualPreferences>) => void;
  resetVisual: () => void;

  // Workflow actions
  updateWorkflow: (workflow: Partial<WorkflowPreferences>) => void;
  resetWorkflow: () => void;

  // Learning actions
  updateLearning: (learning: Partial<LearningPreferences>) => void;
  resetLearning: () => void;

  // AI assistance actions
  updateAIAssistance: (aiAssistance: Partial<AIAssistanceConfig>) => void;
  resetAIAssistance: () => void;

  // Behavior tracking
  trackBehavior: (behavior: BehaviorTrackingData) => void;
  clearBehaviorHistory: () => void;

  // Adaptation
  generateSuggestions: () => void;
  applySuggestion: (suggestionId: string) => void;
  dismissSuggestion: (suggestionId: string) => void;
  enableRealTimeAdaptation: () => void;
  disableRealTimeAdaptation: () => void;

  // Events
  emitEvent: (event: CustomizationEvent) => void;
  clearEventHistory: () => void;
}

/**
 * Default Layout Configuration
 */
const defaultLayout: InterfaceLayout = {
  panels: [
    {
      id: 'editor',
      title: 'Editor',
      visible: true,
      position: 'center' as any,
      size: 'flex',
      resizable: true,
      collapsible: false,
    },
    {
      id: 'sidebar',
      title: 'Sidebar',
      visible: true,
      position: 'left' as any,
      size: 250,
      minSize: 200,
      maxSize: 400,
      resizable: true,
      collapsible: true,
    },
    {
      id: 'inspector',
      title: 'Inspector',
      visible: false,
      position: 'right' as any,
      size: 300,
      minSize: 200,
      maxSize: 500,
      resizable: true,
      collapsible: true,
    },
    {
      id: 'console',
      title: 'Console',
      visible: true,
      position: 'bottom' as any,
      size: 200,
      minSize: 100,
      maxSize: 400,
      resizable: true,
      collapsible: true,
    },
  ],
  toolbar: {
    visible: true,
    position: 'top',
    items: [],
    iconSize: 24,
    showLabels: true,
  },
  sidebar: {
    visible: true,
    position: 'left',
    width: 250,
    sections: [],
  },
  statusBar: {
    visible: true,
    position: 'bottom',
    items: [],
  },
  preset: 'default',
};

/**
 * Default Interaction Preferences
 */
const defaultInteraction: InteractionPreferences = {
  style: 'hybrid' as any,
  shortcuts: {},
  gestures: {
    enabled: false,
    sensitivity: 0.5,
    customGestures: [],
  },
  mouseSensitivity: 1.0,
  doubleClickSpeed: 500,
  scrollSpeed: 1.0,
};

/**
 * Default AI Assistance Configuration
 */
const defaultAIAssistance: AIAssistanceConfig = {
  level: 'suggestions' as any,
  autocomplete: true,
  suggestions: true,
  hintAggressiveness: 50,
  explanationVerbosity: 'standard' as any,
  proactive: false,
  learning: true,
};

/**
 * Default Visual Preferences
 */
const defaultVisual: VisualPreferences = {
  themeMode: 'dark' as any,
  textScale: 1.0,
  uiScale: 1.0,
  fontFamily: 'Inter, system-ui, sans-serif',
  animationLevel: 'normal' as any,
  density: 'comfortable' as any,
  accentColor: '#6366f1',
  accessibility: {
    reduceMotion: false,
    highContrast: false,
    screenReader: false,
    keyboardNavigation: true,
    focusIndicatorSize: 2,
    colorBlindMode: 'none' as any,
  },
};

/**
 * Default Workflow Preferences
 */
const defaultWorkflow: WorkflowPreferences = {
  style: 'sequential' as any,
  autoSave: true,
  autoSaveInterval: 60,
  historyLimit: 100,
  multitasking: 'limited' as any,
  taskSwitching: 'preserve_state' as any,
  parallelLimit: 3,
};

/**
 * Default Learning Preferences
 */
const defaultLearning: LearningPreferences = {
  style: 'mixed' as any,
  tutorialFrequency: 'sometimes' as any,
  hintAggressiveness: 50,
  challengeLevel: 'balanced' as any,
  progressTracking: true,
  achievementNotifications: true,
  goals: [],
};

/**
 * Create default profile
 */
function createDefaultProfile(persona: UserPersona, name: string): UserProfile {
  return {
    id: `profile-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name,
    persona,
    experienceLevel: ExperienceLevel.BEGINNER,
    layout: defaultLayout,
    interaction: defaultInteraction,
    aiAssistance: defaultAIAssistance,
    visual: defaultVisual,
    workflow: defaultWorkflow,
    learning: defaultLearning,
    metadata: {
      version: '1.0.0',
      isTemplate: false,
      tags: [persona],
    },
    createdAt: new Date(),
    modifiedAt: new Date(),
  };
}

/**
 * Customization Store
 */
export const useCustomizationStore = create<CustomizationState>()(
  persist(
    immer((set, get) => ({
      // Initial state
      activeProfile: null,
      profiles: [],
      templates: [],
      behaviorHistory: [],
      suggestions: [],
      eventHistory: [],
      realTimeAdaptation: false,
      autoSave: true,
      version: '1.0.0',

      // Set active profile
      setActiveProfile: (profileId) => {
        set((state) => {
          const profile = state.profiles.find((p) => p.id === profileId);
          if (profile) {
            state.activeProfile = profile;
            state.eventHistory.push({
              type: CustomizationEventType.PROFILE_LOADED,
              timestamp: new Date(),
              data: { profileId },
              source: 'store',
            });
          }
        });
      },

      // Create new profile
      createProfile: (profileData) => {
        const newProfile: UserProfile = {
          ...profileData,
          id: `profile-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date(),
          modifiedAt: new Date(),
        };

        set((state) => {
          state.profiles.push(newProfile);
          if (!state.activeProfile) {
            state.activeProfile = newProfile;
          }
          state.eventHistory.push({
            type: CustomizationEventType.PROFILE_SAVED,
            timestamp: new Date(),
            data: { profileId: newProfile.id },
            source: 'store',
          });
        });

        return newProfile;
      },

      // Update existing profile
      updateProfile: (profileId, updates) => {
        set((state) => {
          const profileIndex = state.profiles.findIndex((p) => p.id === profileId);
          if (profileIndex !== -1) {
            state.profiles[profileIndex] = {
              ...state.profiles[profileIndex],
              ...updates,
              modifiedAt: new Date(),
            };

            if (state.activeProfile?.id === profileId) {
              state.activeProfile = state.profiles[profileIndex];
            }

            state.eventHistory.push({
              type: CustomizationEventType.PROFILE_UPDATED,
              timestamp: new Date(),
              data: { profileId, updates },
              source: 'store',
            });
          }
        });
      },

      // Delete profile
      deleteProfile: (profileId) => {
        set((state) => {
          state.profiles = state.profiles.filter((p) => p.id !== profileId);
          if (state.activeProfile?.id === profileId) {
            state.activeProfile = state.profiles[0] || null;
          }
          state.eventHistory.push({
            type: CustomizationEventType.PROFILE_DELETED,
            timestamp: new Date(),
            data: { profileId },
            source: 'store',
          });
        });
      },

      // Duplicate profile
      duplicateProfile: (profileId, newName) => {
        const originalProfile = get().profiles.find((p) => p.id === profileId);
        if (!originalProfile) {
          throw new Error(`Profile ${profileId} not found`);
        }

        // Use structuredClone for better performance and special type support
        const clonedProfile = typeof structuredClone !== 'undefined'
          ? structuredClone(originalProfile)
          : JSON.parse(JSON.stringify(originalProfile));

        const duplicatedProfile: UserProfile = {
          ...clonedProfile,
          id: `profile-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: newName,
          metadata: {
            ...originalProfile.metadata,
            isTemplate: false,
          },
          createdAt: new Date(),
          modifiedAt: new Date(),
        };

        set((state) => {
          state.profiles.push(duplicatedProfile);
        });

        return duplicatedProfile;
      },

      // Import profile
      importProfile: (profileData) => {
        set((state) => {
          const existingIndex = state.profiles.findIndex((p) => p.id === profileData.id);
          if (existingIndex !== -1) {
            state.profiles[existingIndex] = profileData;
          } else {
            state.profiles.push(profileData);
          }
        });
      },

      // Export profile
      exportProfile: (profileId) => {
        return get().profiles.find((p) => p.id === profileId) || null;
      },

      // Apply template
      applyTemplate: (templateId, customizations) => {
        const template = get().templates.find((t) => t.id === templateId);
        if (!template) {
          throw new Error(`Template ${templateId} not found`);
        }

        const newProfile = get().createProfile({
          ...template.defaultProfile,
          ...customizations,
          metadata: {
            version: '1.0.0',
            isTemplate: false,
            templateId: templateId,
            tags: [...(template.defaultProfile.metadata?.tags || []), template.persona],
          },
        });

        set((state) => {
          state.eventHistory.push({
            type: CustomizationEventType.PRESET_APPLIED,
            timestamp: new Date(),
            data: { templateId, profileId: newProfile.id },
            source: 'store',
          });
        });

        return newProfile;
      },

      // Create template from profile
      createTemplate: (profileId, templateData) => {
        const profile = get().profiles.find((p) => p.id === profileId);
        if (!profile) {
          throw new Error(`Profile ${profileId} not found`);
        }

        const newTemplate: ProfileTemplate = {
          ...templateData,
          id: `template-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          defaultProfile: profile,
        };

        set((state) => {
          state.templates.push(newTemplate);
        });

        return newTemplate;
      },

      // Update layout
      updateLayout: (layout) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.layout = {
              ...state.activeProfile.layout,
              ...layout,
            };
            state.eventHistory.push({
              type: CustomizationEventType.LAYOUT_CHANGED,
              timestamp: new Date(),
              data: { layout },
              source: 'store',
            });
          }
        });
      },

      // Reset layout
      resetLayout: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.layout = defaultLayout;
          }
        });
      },

      // Update interaction
      updateInteraction: (interaction) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.interaction = {
              ...state.activeProfile.interaction,
              ...interaction,
            };
            state.eventHistory.push({
              type: CustomizationEventType.INTERACTION_CHANGED,
              timestamp: new Date(),
              data: { interaction },
              source: 'store',
            });
          }
        });
      },

      // Reset interaction
      resetInteraction: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.interaction = defaultInteraction;
          }
        });
      },

      // Update visual
      updateVisual: (visual) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.visual = {
              ...state.activeProfile.visual,
              ...visual,
            };
            state.eventHistory.push({
              type: CustomizationEventType.VISUAL_CHANGED,
              timestamp: new Date(),
              data: { visual },
              source: 'store',
            });
          }
        });
      },

      // Reset visual
      resetVisual: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.visual = defaultVisual;
          }
        });
      },

      // Update workflow
      updateWorkflow: (workflow) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.workflow = {
              ...state.activeProfile.workflow,
              ...workflow,
            };
            state.eventHistory.push({
              type: CustomizationEventType.WORKFLOW_CHANGED,
              timestamp: new Date(),
              data: { workflow },
              source: 'store',
            });
          }
        });
      },

      // Reset workflow
      resetWorkflow: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.workflow = defaultWorkflow;
          }
        });
      },

      // Update learning
      updateLearning: (learning) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.learning = {
              ...state.activeProfile.learning,
              ...learning,
            };
            state.eventHistory.push({
              type: CustomizationEventType.LEARNING_PREFERENCE_CHANGED,
              timestamp: new Date(),
              data: { learning },
              source: 'store',
            });
          }
        });
      },

      // Reset learning
      resetLearning: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.learning = defaultLearning;
          }
        });
      },

      // Update AI assistance
      updateAIAssistance: (aiAssistance) => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.aiAssistance = {
              ...state.activeProfile.aiAssistance,
              ...aiAssistance,
            };
            state.eventHistory.push({
              type: CustomizationEventType.AI_ASSISTANCE_CHANGED,
              timestamp: new Date(),
              data: { aiAssistance },
              source: 'store',
            });
          }
        });
      },

      // Reset AI assistance
      resetAIAssistance: () => {
        set((state) => {
          if (state.activeProfile) {
            state.activeProfile.aiAssistance = defaultAIAssistance;
          }
        });
      },

      // Track behavior
      trackBehavior: (behavior) => {
        set((state) => {
          state.behaviorHistory.push(behavior);
          // Keep only last 1000 behaviors
          if (state.behaviorHistory.length > 1000) {
            state.behaviorHistory = state.behaviorHistory.slice(-1000);
          }
        });
      },

      // Clear behavior history
      clearBehaviorHistory: () => {
        set((state) => {
          state.behaviorHistory = [];
        });
      },

      // Generate adaptation suggestions
      generateSuggestions: () => {
        // This would be implemented with ML/AI in production
        // For now, it's a placeholder
        set((state) => {
          // Analyze behavior and generate suggestions
          // This is a simplified version
        });
      },

      // Apply suggestion
      applySuggestion: (suggestionId) => {
        const suggestion = get().suggestions.find((s) => s.id === suggestionId);
        if (!suggestion) return;

        set((state) => {
          if (state.activeProfile) {
            // Apply suggested changes
            Object.assign(state.activeProfile, suggestion.changes);
            state.suggestions = state.suggestions.filter((s) => s.id !== suggestionId);
          }
        });
      },

      // Dismiss suggestion
      dismissSuggestion: (suggestionId) => {
        set((state) => {
          state.suggestions = state.suggestions.filter((s) => s.id !== suggestionId);
        });
      },

      // Enable real-time adaptation
      enableRealTimeAdaptation: () => {
        set((state) => {
          state.realTimeAdaptation = true;
        });
      },

      // Disable real-time adaptation
      disableRealTimeAdaptation: () => {
        set((state) => {
          state.realTimeAdaptation = false;
        });
      },

      // Emit event
      emitEvent: (event) => {
        set((state) => {
          state.eventHistory.push(event);
          // Keep only last 500 events
          if (state.eventHistory.length > 500) {
            state.eventHistory = state.eventHistory.slice(-500);
          }
        });
      },

      // Clear event history
      clearEventHistory: () => {
        set((state) => {
          state.eventHistory = [];
        });
      },
    })),
    {
      name: 'superinstance-customization-storage',
      partialize: (state) => ({
        activeProfile: state.activeProfile,
        profiles: state.profiles,
        templates: state.templates,
        version: state.version,
      }),
    }
  )
);
