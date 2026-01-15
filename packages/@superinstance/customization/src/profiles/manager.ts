/**
 * User Customization Framework - Profile Manager
 *
 * Manages profile creation, switching, import/export, and persistence
 */

import {
  UserProfile,
  ProfileTemplate,
  UserPersona,
  BehaviorTrackingData,
  AdaptationSuggestion,
  SuggestionType,
} from '../core/types';
import { profileTemplates, getTemplateByPersona } from './presets';
import { useCustomizationStore } from '../core/store';

/**
 * Profile Manager Class
 */
export class ProfileManager {
  private store = useCustomizationStore.getState();

  /**
   * Initialize with default profiles
   */
  async initialize(): Promise<void> {
    // Load built-in templates if not already loaded
    const templates = this.store.templates;
    if (templates.length === 0) {
      profileTemplates.forEach((template) => {
        this.store.templates.push(template);
      });
    }

    // Create default profile if none exists
    if (this.store.profiles.length === 0) {
      const defaultProfile = this.createProfileFromTemplate('preset-student', 'My First Profile');
      this.store.setActiveProfile(defaultProfile.id);
    }
  }

  /**
   * Create profile from template
   */
  createProfileFromTemplate(
    templateId: string,
    profileName: string,
    customizations?: Partial<UserProfile>
  ): UserProfile {
    return this.store.applyTemplate(templateId, {
      name: profileName,
      ...customizations,
    });
  }

  /**
   * Quick profile creation for new users
   */
  async quickSetup(persona: UserPersona, name?: string): Promise<UserProfile> {
    const template = getTemplateByPersona(persona);
    if (!template) {
      throw new Error(`No template found for persona: ${persona}`);
    }

    const profileName = name || `My ${persona.charAt(0).toUpperCase() + persona.slice(1)} Profile`;
    return this.createProfileFromTemplate(template.id, profileName);
  }

  /**
   * Clone profile
   */
  cloneProfile(profileId: string, newName: string): UserProfile {
    return this.store.duplicateProfile(profileId, newName);
  }

  /**
   * Delete profile
   */
  deleteProfile(profileId: string): void {
    this.store.deleteProfile(profileId);
  }

  /**
   * Switch profile
   */
  switchProfile(profileId: string): void {
    this.store.setActiveProfile(profileId);
  }

  /**
   * Export profile to JSON
   */
  exportProfile(profileId: string): string {
    const profile = this.store.exportProfile(profileId);
    if (!profile) {
      throw new Error(`Profile ${profileId} not found`);
    }

    return JSON.stringify(profile, null, 2);
  }

  /**
   * Import profile from JSON
   */
  importProfile(profileJson: string): UserProfile {
    const profileData = JSON.parse(profileJson) as UserProfile;

    // Validate profile structure
    if (!this.validateProfile(profileData)) {
      throw new Error('Invalid profile structure');
    }

    // Generate new ID to avoid conflicts
    profileData.id = `imported-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    profileData.createdAt = new Date();
    profileData.modifiedAt = new Date();

    this.store.importProfile(profileData);
    return profileData;
  }

  /**
   * Validate profile structure
   */
  private validateProfile(profile: any): boolean {
    return (
      profile &&
      typeof profile === 'object' &&
      profile.name &&
      profile.persona &&
      profile.layout &&
      profile.interaction &&
      profile.aiAssistance &&
      profile.visual &&
      profile.workflow &&
      profile.learning
    );
  }

  /**
   * Get all profiles
   */
  getAllProfiles(): UserProfile[] {
    return this.store.profiles;
  }

  /**
   * Get profile by ID
   */
  getProfile(profileId: string): UserProfile | undefined {
    return this.store.profiles.find((p) => p.id === profileId);
  }

  /**
   * Get active profile
   */
  getActiveProfile(): UserProfile | null {
    return this.store.activeProfile;
  }

  /**
   * Search profiles by tags
   */
  searchProfilesByTags(tags: string[]): UserProfile[] {
    return this.store.profiles.filter((profile) =>
      tags.some((tag) => profile.metadata.tags.includes(tag))
    );
  }

  /**
   * Search profiles by persona
   */
  searchProfilesByPersona(persona: UserPersona): UserProfile[] {
    return this.store.profiles.filter((profile) => profile.persona === persona);
  }

  /**
   * Rate profile (for community profiles)
   */
  rateProfile(profileId: string, rating: number): void {
    this.store.updateProfile(profileId, {
      metadata: {
        ...this.getProfile(profileId)?.metadata,
        rating,
      },
    });
  }

  /**
   * Increment download count (for community profiles)
   */
  incrementDownloads(profileId: string): void {
    const profile = this.getProfile(profileId);
    if (profile) {
      this.store.updateProfile(profileId, {
        metadata: {
          ...profile.metadata,
          downloads: (profile.metadata.downloads || 0) + 1,
        },
      });
    }
  }
}

/**
 * Real-Time Adaptation Engine
 * Analyzes user behavior and suggests optimizations
 */
export class AdaptationEngine {
  private store = useCustomizationStore.getState();
  private analysisInterval: NodeJS.Timeout | null = null;

  /**
   * Start real-time adaptation
   */
  start(): void {
    if (this.analysisInterval) return;

    this.store.enableRealTimeAdaptation();

    // Analyze behavior every 5 minutes
    this.analysisInterval = setInterval(() => {
      this.analyzeAndSuggest();
    }, 5 * 60 * 1000);
  }

  /**
   * Stop real-time adaptation
   */
  stop(): void {
    if (this.analysisInterval) {
      clearInterval(this.analysisInterval);
      this.analysisInterval = null;
    }
    this.store.disableRealTimeAdaptation();
  }

  /**
   * Analyze behavior and generate suggestions
   */
  private analyzeAndSuggest(): void {
    const behaviors = this.store.behaviorHistory;
    if (behaviors.length < 10) return; // Need minimum data

    const suggestions = this.generateSuggestions(behaviors);

    // Add new suggestions (avoid duplicates)
    suggestions.forEach((suggestion) => {
      const exists = this.store.suggestions.some((s) => s.id === suggestion.id);
      if (!exists) {
        this.store.suggestions.push(suggestion);
      }
    });
  }

  /**
   * Generate suggestions from behavior analysis
   */
  private generateSuggestions(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    const suggestions: AdaptationSuggestion[] = [];

    // Analyze interaction patterns
    const interactionSuggestions = this.analyzeInteractionPatterns(behaviors);
    suggestions.push(...interactionSuggestions);

    // Analyze workflow patterns
    const workflowSuggestions = this.analyzeWorkflowPatterns(behaviors);
    suggestions.push(...workflowSuggestions);

    // Analyze error patterns
    const errorSuggestions = this.analyzeErrorPatterns(behaviors);
    suggestions.push(...errorSuggestions);

    // Analyze time patterns
    const timeSuggestions = this.analyzeTimePatterns(behaviors);
    suggestions.push(...timeSuggestions);

    return suggestions;
  }

  /**
   * Analyze interaction patterns
   */
  private analyzeInteractionPatterns(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    const suggestions: AdaptationSuggestion[] = [];

    // Count interaction types
    const voiceCount = behaviors.filter((b) => b.context?.interactionType === 'voice').length;
    const textCount = behaviors.filter((b) => b.context?.interactionType === 'text').length;
    const clickCount = behaviors.filter((b) => b.context?.interactionType === 'click').length;
    const total = voiceCount + textCount + clickCount;

    if (total > 50) {
      const voicePercent = (voiceCount / total) * 100;
      const textPercent = (textCount / total) * 100;
      const clickPercent = (clickCount / total) * 100;

      // Suggest voice-first if heavily using voice
      if (voicePercent > 60) {
        suggestions.push({
          id: `suggest-voice-${Date.now()}`,
          type: SuggestionType.INTERACTION,
          title: 'Switch to Voice-First Mode',
          description: `You're using voice commands ${voicePercent.toFixed(0)}% of the time. Voice-first mode would optimize your experience.`,
          changes: {
            interaction: {
              ...this.store.activeProfile?.interaction,
              style: 'voice_first' as any,
            },
          },
          confidence: voicePercent / 100,
          reason: 'High voice command usage detected',
        });
      }

      // Suggest click-first if heavily using mouse
      if (clickPercent > 70) {
        suggestions.push({
          id: `suggest-click-${Date.now()}`,
          type: SuggestionType.INTERACTION,
          title: 'Switch to Click-First Mode',
          description: `You're using mouse clicks ${clickPercent.toFixed(0)}% of the time. Click-first mode would streamline your workflow.`,
          changes: {
            interaction: {
              ...this.store.activeProfile?.interaction,
              style: 'click_first' as any,
            },
          },
          confidence: clickPercent / 100,
          reason: 'High mouse usage detected',
        });
      }
    }

    return suggestions;
  }

  /**
   * Analyze workflow patterns
   */
  private analyzeWorkflowPatterns(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    const suggestions: AdaptationSuggestion[] = [];

    // Check for parallel task usage
    const concurrentTasks = behaviors.filter((b) => b.context?.concurrentTasks > 1).length;
    const totalBehaviors = behaviors.length;

    if (totalBehaviors > 20 && concurrentTasks / totalBehaviors > 0.3) {
      const profile = this.store.activeProfile;
      if (profile?.workflow.multitasking !== 'unlimited') {
        suggestions.push({
          id: `suggest-multitask-${Date.now()}`,
          type: SuggestionType.WORKFLOW,
          title: 'Enable Unlimited Multitasking',
          description: 'You frequently work on multiple tasks simultaneously. Unlimited multitasking would improve your productivity.',
          changes: {
            workflow: {
              ...profile.workflow,
              multitasking: 'unlimited' as any,
              parallelLimit: 10,
            },
          },
          confidence: 0.8,
          reason: 'Frequent parallel task usage detected',
        });
      }
    }

    // Check for rapid iterations
    const saveActions = behaviors.filter((b) => b.action === 'save');
    if (saveActions.length > 20) {
      const avgInterval = this.calculateAverageInterval(saveActions);
      if (avgInterval < 30) {
        suggestions.push({
          id: `suggest-autosave-${Date.now()}`,
          type: SuggestionType.WORKFLOW,
          title: 'Reduce Auto-Save Interval',
          description: 'You save frequently. Reducing the auto-save interval would prevent data loss.',
          changes: {
            workflow: {
              ...this.store.activeProfile?.workflow,
              autoSaveInterval: Math.max(15, Math.floor(avgInterval / 2)),
            },
          },
          confidence: 0.9,
          reason: 'Frequent manual saves detected',
        });
      }
    }

    return suggestions;
  }

  /**
   * Analyze error patterns
   */
  private analyzeErrorPatterns(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    const suggestions: AdaptationSuggestion[] = [];
    const errors = behaviors.filter((b) => !b.success);

    if (errors.length > 5) {
      const profile = this.store.activeProfile;

      // Check if hints could help
      const errorRate = errors.length / behaviors.length;
      if (errorRate > 0.2 && profile?.aiAssistance.hintAggressiveness < 50) {
        suggestions.push({
          id: `suggest-hints-${Date.now()}`,
          type: SuggestionType.AI_ASSISTANCE,
          title: 'Increase Hint Level',
          description: `Your error rate is ${(errorRate * 100).toFixed(0)}%. More hints could help prevent mistakes.`,
          changes: {
            aiAssistance: {
              ...profile.aiAssistance,
              hintAggressiveness: Math.min(100, profile.aiAssistance.hintAggressiveness + 30),
            },
          },
          confidence: errorRate,
          reason: 'High error rate detected',
        });
      }

      // Check if guided mode would help
      if (errorRate > 0.3 && profile?.aiAssistance.level !== 'guided') {
        suggestions.push({
          id: `suggest-guided-${Date.now()}`,
          type: SuggestionType.AI_ASSISTANCE,
          title: 'Switch to Guided Mode',
          description: `Your error rate is ${(errorRate * 100).toFixed(0)}%. Guided mode would provide step-by-step assistance.`,
          changes: {
            aiAssistance: {
              ...profile.aiAssistance,
              level: 'guided' as any,
            },
          },
          confidence: errorRate,
          reason: 'Very high error rate detected',
        });
      }
    }

    return suggestions;
  }

  /**
   * Analyze time patterns
   */
  private analyzeTimePatterns(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    const suggestions: AdaptationSuggestion[] = [];

    // Check for long sessions
    const sessionDurations = behaviors
      .filter((b) => b.context?.sessionDuration)
      .map((b) => b.context.sessionDuration);

    if (sessionDurations.length > 5) {
      const avgDuration = sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length;

      // Suggest reduced motion for long sessions
      if (avgDuration > 3600 && this.store.activeProfile?.visual.accessibility.reduceMotion === false) {
        suggestions.push({
          id: `suggest-motion-${Date.now()}`,
          type: SuggestionType.VISUAL,
          title: 'Reduce Motion for Comfort',
          description: 'You work in long sessions. Reducing motion can decrease eye strain and fatigue.',
          changes: {
            visual: {
              ...this.store.activeProfile?.visual,
              accessibility: {
                ...this.store.activeProfile?.visual.accessibility,
                reduceMotion: true,
              },
            },
          },
          confidence: 0.7,
          reason: 'Long work sessions detected',
        });
      }

      // Suggest break reminders
      if (avgDuration > 7200) {
        suggestions.push({
          id: `suggest-breaks-${Date.now()}`,
          type: SuggestionType.WORKFLOW,
          title: 'Enable Break Reminders',
          description: 'You work in extended sessions. Regular break reminders can improve productivity and health.',
          changes: {
            workflow: {
              ...this.store.activeProfile?.workflow,
              // This would need to be implemented in the workflow system
            } as any,
          },
          confidence: 0.8,
          reason: 'Extended work sessions detected',
        });
      }
    }

    return suggestions;
  }

  /**
   * Calculate average interval between actions
   */
  private calculateAverageInterval(actions: BehaviorTrackingData[]): number {
    if (actions.length < 2) return 0;

    let totalInterval = 0;
    for (let i = 1; i < actions.length; i++) {
      const interval = (actions[i].timestamp.getTime() - actions[i - 1].timestamp.getTime()) / 1000;
      totalInterval += interval;
    }

    return totalInterval / (actions.length - 1);
  }
}

/**
 * Singleton instances
 */
export const profileManager = new ProfileManager();
export const adaptationEngine = new AdaptationEngine();
