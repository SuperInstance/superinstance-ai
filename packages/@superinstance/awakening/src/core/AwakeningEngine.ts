/**
 * Awakening Engine - Core logic for creative awakening system
 *
 * This engine orchestrates the user's journey from novice to awakened creator.
 * It manages:
 * - Stage progression and persona evolution
 * - Experience triggering and celebration
 * - Discovery path progression
 * - Confidence building
 * - Personalized recommendations
 */

import type {
  AwakeningState,
  AwakeningMetrics,
  AwakeningStage,
  CreatorPersona,
  AwakeningEventType,
  AwakeningExperience,
  DiscoveryPath,
  DiscoveryStage,
  AwakeningRecommendation,
  TrackEventRequest,
  TrackEventResponse,
} from './types';

// ============================================================================
// AWAKENING ENGINE
// ============================================================================

export class AwakeningEngine {
  private state: Map<string, AwakeningState>;
  private experiences: Map<string, AwakeningExperience>;
  private discoveryPaths: Map<string, DiscoveryPath>;

  constructor() {
    this.state = new Map();
    this.experiences = new Map();
    this.discoveryPaths = new Map();
    this.initializeExperiences();
    this.initializeDiscoveryPaths();
  }

  // ========================================================================
  // EVENT TRACKING & PROCESSING
  // ========================================================================

  /**
   * Track an awakening event and determine if experience should be triggered
   */
  async trackEvent(request: TrackEventRequest): Promise<TrackEventResponse> {
    const { userId, eventType, metadata } = request;

    // Get or create user state
    let userState = this.state.get(userId);
    if (!userState) {
      userState = await this.createInitialState(userId);
      this.state.set(userId, userState);
    }

    // Update metrics based on event
    await this.updateMetrics(userState, eventType, metadata);

    // Check for experience triggers
    const experience = await this.checkExperienceTriggers(userState, eventType);

    // Check for stage progression
    const oldStage = userState.currentStage;
    const newStage = await this.checkStageProgression(userState);

    // Check for persona evolution
    const oldPersona = userState.currentPersona;
    const newPersona = await this.checkPersonaEvolution(userState);

    // Update state
    userState.updatedAt = new Date().toISOString();
    this.state.set(userId, userState);

    return {
      success: true,
      experience: experience || undefined,
      newStage: newStage !== oldStage ? newStage : undefined,
      newPersona: newPersona !== oldPersona ? newPersona : undefined,
    };
  }

  // ========================================================================
  // STATE MANAGEMENT
  // ========================================================================

  /**
   * Create initial awakening state for new user
   */
  private async createInitialState(userId: string): Promise<AwakeningState> {
    const now = new Date().toISOString();

    return {
      userId,
      metrics: {
        userId,
        currentStage: 'wonder',
        currentPersona: 'novice',
        creativeConfidence: 10,
        technicalConfidence: 5,
        socialConfidence: 10,
        totalCreations: 0,
        totalExperiments: 0,
        totalMistakes: 0,
        totalRecoveries: 0,
        totalTimeCreating: 0,
        averageSessionDuration: 0,
        longestStreak: 0,
        currentStreak: 0,
        sharesInitiated: 0,
        sharesReceived: 0,
        collaborations: 0,
        inspiredOthers: 0,
        featuresDiscovered: 0,
        featuresMastered: 0,
        tutorialsCompleted: 0,
        challengesCompleted: 0,
        lastActiveAt: now,
      },
      currentPersona: 'novice',
      currentStage: 'wonder',
      experiencedEvents: [],
      activePaths: [],
      completedPaths: [],
      showcaseItems: [],
      featuredShowcases: [],
      interests: [],
      goals: [],
      sessionStartTime: now,
      sessionCreations: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Get user's awakening state
   */
  async getState(userId: string): Promise<AwakeningState | null> {
    return this.state.get(userId) || null;
  }

  // ========================================================================
  // METRICS UPDATES
  // ========================================================================

  /**
   * Update user metrics based on event type
   */
  private async updateMetrics(
    state: AwakeningState,
    eventType: AwakeningEventType,
    metadata?: Record<string, any>
  ): Promise<void> {
    const metrics = state.metrics;

    switch (eventType) {
      case 'first_arrival':
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 5);
        break;

      case 'first_voice_command':
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 10);
        metrics.featuresDiscovered += 1;
        break;

      case 'first_creation':
        metrics.totalCreations += 1;
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 25);
        metrics.firstCreationAt = new Date().toISOString();
        break;

      case 'first_share':
        metrics.sharesInitiated += 1;
        metrics.socialConfidence = Math.min(100, metrics.socialConfidence + 15);
        break;

      case 'first_experiment':
        metrics.totalExperiments += 1;
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 5);
        break;

      case 'first_mistake':
        metrics.totalMistakes += 1;
        // Mistakes are good! They build confidence through recovery
        break;

      case 'first_recovery':
        metrics.totalRecoveries += 1;
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 10);
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 5);
        break;

      case 'feature_discovery':
        metrics.featuresDiscovered += 1;
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 3);
        break;

      case 'technique_mastery':
        metrics.featuresMastered += 1;
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 8);
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 5);
        break;

      case 'consecutive_creations':
        metrics.totalCreations += (metadata?.count || 1);
        break;

      case 'time_spent_creating':
        metrics.totalTimeCreating += (metadata?.minutes || 0);
        break;

      case 'daily_return':
        metrics.currentStreak += 1;
        metrics.longestStreak = Math.max(metrics.longestStreak, metrics.currentStreak);
        break;

      case 'weekly_streak':
        metrics.currentStreak += 1;
        metrics.longestStreak = Math.max(metrics.longestStreak, metrics.currentStreak);
        break;

      case 'advanced_feature_use':
        metrics.featuresDiscovered += 1;
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 5);
        break;

      case 'multi_agent_orchestration':
        metrics.featuresMastered += 1;
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 10);
        break;

      case 'code_modification':
        metrics.featuresMastered += 1;
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 8);
        break;

      case 'custom_tool_creation':
        metrics.featuresMastered += 1;
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 15);
        metrics.technicalConfidence = Math.min(100, metrics.technicalConfidence + 10);
        break;

      case 'first_teaching_moment':
        metrics.inspiredOthers += 1;
        metrics.socialConfidence = Math.min(100, metrics.socialConfidence + 20);
        metrics.creativeConfidence = Math.min(100, metrics.creativeConfidence + 10);
        break;

      case 'community_contribution':
        metrics.inspiredOthers += 1;
        metrics.socialConfidence = Math.min(100, metrics.socialConfidence + 15);
        break;

      case 'inspiring_others':
        metrics.inspiredOthers += (metadata?.count || 1);
        metrics.socialConfidence = Math.min(100, metrics.socialConfidence + 5);
        break;
    }

    // Recalculate overall confidence
    this.recalculateConfidence(metrics);
  }

  /**
   * Recalculate overall confidence metrics
   */
  private recalculateConfidence(metrics: AwakeningMetrics): void {
    // Base confidence on achievements and experiences
    const creationFactor = Math.min(30, metrics.totalCreations * 2);
    const experimentFactor = Math.min(20, metrics.totalExperiments * 1.5);
    const recoveryFactor = Math.min(20, metrics.totalRecoveries * 3);
    const masteryFactor = Math.min(20, metrics.featuresMastered * 2);
    const socialFactor = Math.min(10, metrics.inspiredOthers * 2);

    const baseConfidence = creationFactor + experimentFactor + recoveryFactor + masteryFactor + socialFactor;

    // Smooth with current confidence (weighted average)
    metrics.creativeConfidence = Math.min(100, Math.round((metrics.creativeConfidence * 0.7) + (baseConfidence * 0.3)));

    // Technical confidence scales with features discovered/mastered
    const techBase = Math.min(100, (metrics.featuresDiscovered * 3) + (metrics.featuresMastered * 5));
    metrics.technicalConfidence = Math.min(100, Math.round((metrics.technicalConfidence * 0.8) + (techBase * 0.2)));

    // Social confidence scales with sharing and inspiring
    const socialBase = Math.min(100, (metrics.sharesInitiated * 5) + (metrics.inspiredOthers * 10));
    metrics.socialConfidence = Math.min(100, Math.round((metrics.socialConfidence * 0.8) + (socialBase * 0.2)));
  }

  // ========================================================================
  // STAGE PROGRESSION
  // ========================================================================

  /**
   * Check if user should progress to next stage
   */
  private async checkStageProgression(state: AwakeningState): Promise<AwakeningStage> {
    const { metrics, currentStage } = state;
    let newStage = currentStage;

    // Stage progression criteria
    switch (currentStage) {
      case 'wonder':
        // Progress to discovery after first creation
        if (metrics.totalCreations >= 1) {
          newStage = 'discovery';
        }
        break;

      case 'discovery':
        // Progress to flow after:
        // - 5+ creations AND
        // - 2+ features discovered AND
        // - Shared at least once
        if (metrics.totalCreations >= 5 &&
            metrics.featuresDiscovered >= 2 &&
            metrics.sharesInitiated >= 1) {
          newStage = 'flow';
        }
        break;

      case 'flow':
        // Progress to mastery after:
        // - 20+ creations AND
        // - 10+ features mastered AND
        // - 7+ day streak
        if (metrics.totalCreations >= 20 &&
            metrics.featuresMastered >= 10 &&
            metrics.currentStreak >= 7) {
          newStage = 'mastery';
        }
        break;

      case 'mastery':
        // Progress to awakened after:
        // - 50+ creations AND
        // - Inspired others AND
        // - Used advanced features
        if (metrics.totalCreations >= 50 &&
            metrics.inspiredOthers >= 5 &&
            metrics.featuresMastered >= 20) {
          newStage = 'awakened';
        }
        break;

      case 'awakened':
        // Already at highest stage
        break;
    }

    if (newStage !== currentStage) {
      state.currentStage = newStage;
      // Trigger stage progression experience
      await this.triggerStageProgressionExperience(state, newStage);
    }

    return newStage;
  }

  /**
   * Trigger special experience for stage progression
   */
  private async triggerStageProgressionExperience(
    state: AwakeningState,
    newStage: AwakeningStage
  ): Promise<void> {
    const stageTitles = {
      wonder: 'Wonder',
      discovery: 'Discovery',
      flow: 'Flow',
      mastery: 'Mastery',
      awakened: 'Awakened',
    };

    const experience: AwakeningExperience = {
      id: `stage_progression_${newStage}`,
      type: 'first_arrival', // Reuse existing type for now
      title: `Welcome to ${stageTitles[newStage]}!`,
      description: this.getStageDescription(newStage),
      triggerConditions: [],
      celebrationType: 'fireworks',
      celebrationIntensity: 5,
      learningMessage: this.getStageLearningMessage(newStage),
      nextStepHint: this.getStageNextStep(newStage),
      confidenceBoost: 20,
      stageProgression: newStage,
      experiencedAt: new Date().toISOString(),
    };

    state.experiencedEvents.push(experience);
  }

  private getStageDescription(stage: AwakeningStage): string {
    const descriptions = {
      wonder: 'Your journey begins. Every creator started exactly where you are now.',
      discovery: 'You\'re discovering your creative voice. Each creation teaches you something new.',
      flow: 'You\'re in the flow state. Creating feels natural, and ideas come easily.',
      mastery: 'You\'ve mastered the tools. Now you can create anything you imagine.',
      awakened: 'You\'ve awakened to your full creative potential. Now, inspire others.',
    };
    return descriptions[stage];
  }

  private getStageLearningMessage(stage: AwakeningStage): string {
    const messages = {
      wonder: 'The most important creation is your next one.',
      discovery: 'Experiment fearlessly. Every mistake is a lesson.',
      flow: 'Trust your instincts. Let creativity flow through you.',
      mastery: 'Push boundaries. The only limits are in your imagination.',
      awakened: 'Share your journey. Help others discover their creative power.',
    };
    return messages[stage];
  }

  private getStageNextStep(stage: AwakeningStage): string {
    const nextSteps = {
      wonder: 'Create your first game object',
      discovery: 'Try a new feature you haven\'t used before',
      flow: 'Challenge yourself with a complex creation',
      mastery: 'Create a custom tool or workflow',
      awakened: 'Teach someone else what you\'ve learned',
    };
    return nextSteps[stage];
  }

  // ========================================================================
  // PERSONA EVOLUTION
  // ========================================================================

  /**
   * Check if user should evolve to new persona
   */
  private async checkPersonaEvolution(state: AwakeningState): Promise<CreatorPersona> {
    const { metrics, currentPersona } = state;
    let newPersona = currentPersona;

    const confidence = metrics.creativeConfidence;
    const technical = metrics.technicalConfidence;
    const social = metrics.socialConfidence;

    switch (currentPersona) {
      case 'novice':
        // Become explorer after first creation
        if (metrics.totalCreations >= 1) {
          newPersona = 'explorer';
        }
        break;

      case 'explorer':
        // Become builder after:
        // - 10+ creations OR
        // - 5+ features discovered
        if (metrics.totalCreations >= 10 || metrics.featuresDiscovered >= 5) {
          newPersona = 'builder';
        }
        break;

      case 'builder':
        // Become artisan after:
        // - 30+ creations AND
        // - 15+ features mastered AND
        // - 50+ confidence
        if (metrics.totalCreations >= 30 &&
            metrics.featuresMastered >= 15 &&
            confidence >= 50) {
          newPersona = 'artisan';
        }
        break;

      case 'artisan':
        // Become master after:
        // - 50+ creations AND
        // - 25+ features mastered AND
        // - 70+ confidence AND
        // - 60+ technical confidence
        if (metrics.totalCreations >= 50 &&
            metrics.featuresMastered >= 25 &&
            confidence >= 70 &&
            technical >= 60) {
          newPersona = 'master';
        }
        break;

      case 'master':
        // Become mentor after:
        // - Inspired 5+ others AND
        // - 80+ social confidence
        if (metrics.inspiredOthers >= 5 && social >= 80) {
          newPersona = 'mentor';
        }
        break;

      case 'mentor':
        // Already at highest persona
        break;
    }

    if (newPersona !== currentPersona) {
      state.currentPersona = newPersona;
    }

    return newPersona;
  }

  // ========================================================================
  // EXPERIENCE TRIGGERS
  // ========================================================================

  /**
   * Check if any experiences should be triggered
   */
  private async checkExperienceTriggers(
    state: AwakeningState,
    eventType: AwakeningEventType
  ): Promise<AwakeningExperience | null> {
    // Find experiences matching this event type
    const matchingExperiences = Array.from(this.experiences.values())
      .filter(exp => exp.type === eventType);

    for (const experience of matchingExperiences) {
      // Check if all trigger conditions are met
      if (await this.checkTriggerConditions(state, experience)) {
        // Check if user hasn't experienced this yet
        if (!state.experiencedEvents.find(e => e.id === experience.id)) {
          // Mark as experienced
          const experiencedWithTimestamp = {
            ...experience,
            experiencedAt: new Date().toISOString(),
          };
          state.experiencedEvents.push(experiencedWithTimestamp);

          // Apply confidence boost
          state.metrics.creativeConfidence = Math.min(
            100,
            state.metrics.creativeConfidence + experience.confidenceBoost
          );

          return experiencedWithTimestamp;
        }
      }
    }

    return null;
  }

  /**
   * Check if all trigger conditions for an experience are met
   */
  private async checkTriggerConditions(
    state: AwakeningState,
    experience: AwakeningExperience
  ): Promise<boolean> {
    const { metrics } = state;

    for (const condition of experience.triggerConditions) {
      switch (condition.type) {
        case 'creation_count':
          if (metrics.totalCreations < condition.count) return false;
          break;

        case 'feature_use':
          // Would need to track feature usage in detail
          break;

        case 'time_spent':
          if (metrics.totalTimeCreating < condition.minutes) return false;
          break;

        case 'streak':
          if (metrics.currentStreak < condition.days) return false;
          break;

        case 'social':
          if (metrics.sharesInitiated < condition.shares) return false;
          break;
      }
    }

    return true;
  }

  // ========================================================================
  // DISCOVERY PATHS
  // ========================================================================

  /**
   * Start a discovery path for user
   */
  async startDiscoveryPath(userId: string, pathId: string): Promise<boolean> {
    const state = this.state.get(userId);
    if (!state) return false;

    const path = this.discoveryPaths.get(pathId);
    if (!path) return false;

    // Check if path is appropriate for user's persona
    if (path.forPersona !== state.currentPersona) {
      return false;
    }

    // Add to active paths if not already there
    if (!state.activePaths.find(p => p.id === pathId)) {
      const userPath = { ...path, isCompleted: false };
      state.activePaths.push(userPath);
      this.state.set(userId, state);
      return true;
    }

    return false;
  }

  /**
   * Complete a discovery stage
   */
  async completeDiscoveryStage(
    userId: string,
    pathId: string,
    stageId: string
  ): Promise<boolean> {
    const state = this.state.get(userId);
    if (!state) return false;

    const path = state.activePaths.find(p => p.id === pathId);
    if (!path) return false;

    const stage = path.stages.find(s => s.id === stageId);
    if (!stage) return false;

    // Mark stage as completed
    stage.isCompleted = true;
    stage.completedAt = new Date().toISOString();

    // Apply rewards
    state.metrics.creativeConfidence = Math.min(
      100,
      state.metrics.creativeConfidence + stage.rewards.confidence
    );

    if (stage.rewards.badges) {
      // Would integrate with badge system
    }

    if (stage.rewards.unlocksFeature) {
      state.metrics.featuresDiscovered += 1;
    }

    // Check if all stages in path are completed
    const allStagesCompleted = path.stages.every(s => s.isCompleted);
    if (allStagesCompleted) {
      path.isCompleted = true;
      path.completedAt = new Date().toISOString();

      // Move from active to completed
      state.activePaths = state.activePaths.filter(p => p.id !== pathId);
      state.completedPaths.push(path);
    }

    this.state.set(userId, state);
    return true;
  }

  // ========================================================================
  // RECOMMENDATIONS
  // ========================================================================

  /**
   * Get personalized recommendations for user
   */
  async getRecommendations(userId: string): Promise<AwakeningRecommendation[]> {
    const state = this.state.get(userId);
    if (!state) return [];

    const recommendations: AwakeningRecommendation[] = [];

    // Based on current stage
    switch (state.currentStage) {
      case 'wonder':
        recommendations.push({
          type: 'tutorial',
          priority: 5,
          title: 'Your First Creation',
          description: 'Create your first game object in under 60 seconds',
          actionUrl: '/tutorial/first-creation',
          estimatedTime: 1,
          confidenceBoost: 25,
        });
        break;

      case 'discovery':
        recommendations.push({
          type: 'experiment',
          priority: 4,
          title: 'Try Voice Commands',
          description: 'Speak your creation into existence',
          actionUrl: '/experiment/voice-commands',
          estimatedTime: 5,
          confidenceBoost: 10,
        });
        break;

      case 'flow':
        recommendations.push({
          type: 'challenge',
          priority: 3,
          title: 'Speed Creation Challenge',
          description: 'Create something new in 3 minutes',
          actionUrl: '/challenge/speed-creation',
          estimatedTime: 3,
          confidenceBoost: 15,
        });
        break;

      case 'mastery':
        recommendations.push({
          type: 'tutorial',
          priority: 2,
          title: 'Multi-Agent Orchestration',
          description: 'Coordinate multiple AI agents for complex tasks',
          actionUrl: '/tutorial/multi-agent',
          estimatedTime: 15,
          confidenceBoost: 10,
        });
        break;

      case 'awakened':
        recommendations.push({
          type: 'collaboration',
          priority: 1,
          title: 'Mentor a Novice',
          description: 'Share your knowledge and inspire others',
          actionUrl: '/community/mentor',
          estimatedTime: 30,
          confidenceBoost: 20,
        });
        break;
    }

    return recommendations;
  }

  // ========================================================================
  // INITIALIZATION
  // ========================================================================

  /**
   * Initialize predefined experiences
   */
  private initializeExperiences(): void {
    // First Wonder Experiences
    this.addExperience({
      id: 'first_creation_celebration',
      type: 'first_creation',
      title: 'Your First Creation!',
      description: 'You\'ve taken the first step on your creative journey. Amazing!',
      triggerConditions: [{ type: 'creation_count', count: 1 }],
      celebrationType: 'confetti',
      celebrationIntensity: 5,
      learningMessage: 'Every great creator started with a single creation. This is just the beginning.',
      nextStepHint: 'Try modifying your creation or create something new',
      confidenceBoost: 25,
      experiencedAt: '',
    });

    this.addExperience({
      id: 'first_voice_command',
      type: 'first_voice_command',
      title: 'Voice Activated!',
      description: 'You\'ve used your voice to create. The future is here!',
      triggerConditions: [{ type: 'feature_use', feature: 'voice_command', times: 1 }],
      celebrationType: 'animation',
      celebrationIntensity: 3,
      learningMessage: 'Voice commands let you create while staying immersed in your world.',
      nextStepHint: 'Try more complex voice commands',
      confidenceBoost: 10,
      experiencedAt: '',
    });

    this.addExperience({
      id: 'first_share_celebration',
      type: 'first_share',
      title: 'Shared with the World!',
      description: 'You\'ve shared your creation with others. Brave and inspiring!',
      triggerConditions: [{ type: 'social', shares: 1 }],
      celebrationType: 'spotlight',
      celebrationIntensity: 4,
      learningMessage: 'Sharing inspires others and builds your creative community.',
      nextStepHint: 'See what others are creating and get inspired',
      confidenceBoost: 15,
      experiencedAt: '',
    });

    // Recovery Celebration
    this.addExperience({
      id: 'first_recovery',
      type: 'first_recovery',
      title: 'You Recovered!',
      description: 'Mistakes are part of creation. You fixed it and learned.',
      triggerConditions: [{ type: 'creation_count', count: 1 }],
      celebrationType: 'subtle',
      celebrationIntensity: 2,
      learningMessage: 'Every mistake is a lesson. Every recovery makes you stronger.',
      nextStepHint: 'Keep experimenting. You\'re doing great!',
      confidenceBoost: 10,
      experiencedAt: '',
    });

    // Milestone Experiences
    this.addExperience({
      id: 'creation_milestone_10',
      type: 'consecutive_creations',
      title: '10 Creations!',
      description: 'You\'ve created 10 times. You\'re on a roll!',
      triggerConditions: [{ type: 'creation_count', count: 10 }],
      celebrationType: 'confetti',
      celebrationIntensity: 3,
      learningMessage: 'Consistency is the key to mastery. Keep creating!',
      nextStepHint: 'Try a new technique or feature',
      confidenceBoost: 15,
      experiencedAt: '',
    });

    this.addExperience({
      id: 'streak_week',
      type: 'weekly_streak',
      title: '7 Day Streak!',
      description: 'You\'ve created for 7 days straight. Dedication!',
      triggerConditions: [{ type: 'streak', days: 7 }],
      celebrationType: 'fireworks',
      celebrationIntensity: 4,
      learningMessage: 'Daily practice builds powerful creative momentum.',
      nextStepHint: 'Set a goal for the next 7 days',
      confidenceBoost: 20,
      experiencedAt: '',
    });
  }

  /**
   * Add an experience to the system
   */
  private addExperience(experience: AwakeningExperience): void {
    this.experiences.set(experience.id, experience);
  }

  /**
   * Initialize predefined discovery paths
   */
  private initializeDiscoveryPaths(): void {
    // Novice to Explorer Path
    this.addDiscoveryPath({
      id: 'novice_to_explorer',
      name: 'First Steps',
      description: 'Learn the basics of creating with SuperInstance.AI',
      forPersona: 'novice',
      isCompleted: false,
      stages: [
        {
          id: 'welcome',
          name: 'Welcome',
          description: 'Get started with your first creation',
          learningObjectives: ['Create your first game object', 'Use voice commands'],
          discoveryMethod: 'guided',
          content: {
            tutorial: {
              steps: [
                {
                  title: 'Say Hello',
                  instruction: 'Click the microphone and say "Create a red cube"',
                  visualHint: 'microphone icon',
                  voicePrompt: 'Click the microphone and say: Create a red cube',
                  expectedAction: 'voice_command',
                  validationMethod: 'automatic',
                },
                {
                  title: 'Watch it Appear',
                  instruction: 'Watch as your creation appears in the world',
                  visualHint: 'cube appearing',
                  expectedAction: 'observe',
                  validationMethod: 'automatic',
                },
              ],
              estimatedTime: 1,
              difficulty: 1,
              voiceGuided: true,
            },
          },
          completionCriteria: {
            type: 'creation',
            requirements: { count: 1 },
          },
          rewards: {
            confidence: 25,
            badges: ['first_creation'],
            unlocksFeature: 'voice_commands',
          },
          isStarted: false,
          isCompleted: false,
        },
        {
          id: 'experiment',
          name: 'Experiment Freely',
          description: 'Try creating different things',
          learningObjectives: ['Create 3 different objects', 'Make a mistake and fix it'],
          discoveryMethod: 'experiment',
          content: {
            experiment: {
              prompt: 'Create anything you want. Try colors, shapes, sizes!',
              guidance: 'Don\'t worry about making mistakes. You can always undo.',
              safeFailureGuarantee: true,
              canUndo: true,
              exampleOutcomes: [
                'A blue sphere',
                'A green pyramid',
                'A yellow box',
              ],
            },
          },
          completionCriteria: {
            type: 'combination',
            requirements: {
              creations: 3,
              experiments: 1,
            },
          },
          rewards: {
            confidence: 20,
            badges: ['experimenter'],
          },
          isStarted: false,
          isCompleted: false,
        },
      ],
    });

    // Explorer to Builder Path
    this.addDiscoveryPath({
      id: 'explorer_to_builder',
      name: 'Building Skills',
      description: 'Develop your building skills and techniques',
      forPersona: 'explorer',
      isCompleted: false,
      stages: [
        {
          id: 'multiple_objects',
          name: 'Multiple Objects',
          description: 'Learn to create and arrange multiple objects',
          learningObjectives: ['Create multiple objects', 'Position objects in space', 'Group objects'],
          discoveryMethod: 'tutorial',
          content: {
            tutorial: {
              steps: [
                {
                  title: 'Create Several Objects',
                  instruction: 'Create 5 different objects using voice commands',
                  voicePrompt: 'Say "Create a blue sphere", "Create a red cube", etc.',
                  expectedAction: 'multiple_creations',
                  validationMethod: 'automatic',
                },
                {
                  title: 'Position Them',
                  instruction: 'Move objects to create a scene',
                  visualHint: 'dragging objects',
                  expectedAction: 'position_objects',
                  validationMethod: 'automatic',
                },
              ],
              estimatedTime: 5,
              difficulty: 2,
              voiceGuided: true,
            },
          },
          completionCriteria: {
            type: 'creation',
            requirements: { count: 5 },
          },
          rewards: {
            confidence: 15,
            badges: ['builder'],
            unlocksFeature: 'object_grouping',
          },
          isStarted: false,
          isCompleted: false,
        },
      ],
    });
  }

  /**
   * Add a discovery path to the system
   */
  private addDiscoveryPath(path: DiscoveryPath): void {
    this.discoveryPaths.set(path.id, path);
  }
}
