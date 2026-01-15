/**
 * Personalization Engine
 *
 * Adapts agent behavior to individual user styles and preferences,
 * creating a personalized vibe-coding experience.
 */

export interface UserPreferences {
  // Communication style
  communicationStyle: 'concise' | 'detailed' | 'conversational';
  technicalLevel: 'beginner' | 'intermediate' | 'expert';

  // Code preferences
  codingStyle: CodingStyle;
  languagePreferences: string[];
  frameworkPreferences: string[];

  // Interaction preferences
  responseFormat: 'text' | 'markdown' | 'code' | 'mixed';
  includeExplanations: boolean;
  includeExamples: boolean;
  showConfidence: boolean;

  // Learning preferences
  adaptiveLearning: boolean;
  feedbackFrequency: 'immediate' | 'periodic' | 'on-demand';
  suggestionLevel: 'minimal' | 'moderate' | 'aggressive';

  // Privacy
  dataCollection: boolean;
  anonymizePatterns: boolean;
  communitySharing: boolean;
}

export interface CodingStyle {
  indentation: 'spaces' | 'tabs';
  indentSize: number;
  semicolons: boolean;
  quotes: 'single' | 'double';
  namingConvention: 'camelCase' | 'snake_case' | 'PascalCase' | 'kebab-case';
  trailingCommas: boolean;
  maxLineLength: number;
}

export interface UserBehavior {
  commandHistory: CommandBehavior[];
  errorPatterns: ErrorPattern[];
  successPatterns: SuccessPattern[];
  timePatterns: TimePattern;
}

export interface CommandBehavior {
  command: string;
  frequency: number;
  lastUsed: number;
  avgDuration: number;
  successRate: number;
  preferredAgent: string;
}

export interface ErrorPattern {
  errorType: string;
  frequency: number;
  lastOccurred: number;
  commonCauses: string[];
  suggestedFixes: string[];
}

export interface SuccessPattern {
  taskType: string;
  frequency: number;
  avgSatisfaction: number;
  contributingFactors: string[];
}

export interface TimePattern {
  mostActiveHours: number[];
  avgSessionLength: number;
  peakProductivity: number[];
}

export interface PersonalizationProfile {
  userId: string;
  preferences: UserPreferences;
  behavior: UserBehavior;
  learnedPatterns: Map<string, unknown>;
  adaptationHistory: AdaptationRecord[];
  createdAt: number;
  lastUpdated: number;
}

export interface AdaptationRecord {
  timestamp: number;
  adaptation: string;
  reason: string;
  effectiveness: number; // 0-1
}

/**
 * Personalization Engine
 */
export class PersonalizationEngine {
  private profiles: Map<string, PersonalizationProfile>;
  private aggregatePatterns: AggregatePatterns;

  constructor() {
    this.profiles = new Map();
    this.aggregatePatterns = {
      commonPreferences: new Map(),
      commonPatterns: new Map(),
      successRates: new Map(),
    };
  }

  /**
   * Get or create user profile
   */
  getProfile(userId: string): PersonalizationProfile {
    let profile = this.profiles.get(userId);

    if (!profile) {
      profile = this.createDefaultProfile(userId);
      this.profiles.set(userId, profile);
    }

    return profile;
  }

  /**
   * Update user preferences
   */
  updatePreferences(
    userId: string,
    updates: Partial<UserPreferences>
  ): void {
    const profile = this.getProfile(userId);
    profile.preferences = { ...profile.preferences, ...updates };
    profile.lastUpdated = Date.now();
  }

  /**
   * Record user interaction for learning
   */
  recordInteraction(interaction: {
    userId: string;
    command: string;
    agentType: string;
    success: boolean;
    duration: number;
    timestamp?: number;
    rating?: number;
    context?: Record<string, unknown>;
  }): void {
    const profile = this.getProfile(interaction.userId);
    const timestamp = interaction.timestamp || Date.now();

    // Update command behavior
    this.updateCommandBehavior(profile, interaction, timestamp);

    // Update success/error patterns
    if (interaction.success) {
      this.updateSuccessPatterns(profile, interaction, timestamp);
    } else {
      this.updateErrorPatterns(profile, interaction, timestamp);
    }

    // Update time patterns
    this.updateTimePatterns(profile, timestamp, interaction.duration);

    // Learn from feedback
    if (interaction.rating !== undefined) {
      this.learnFromFeedback(profile, interaction);
    }

    profile.lastUpdated = timestamp;
  }

  /**
   * Adapt agent response to user preferences
   */
  adaptResponse(
    userId: string,
    response: {
      content: string;
      format?: 'text' | 'markdown' | 'code';
      metadata?: Record<string, unknown>;
    }
  ): {
    content: string;
    format: string;
    adaptations: string[];
    confidence: number;
  } {
    const profile = this.getProfile(userId);
    const adaptations: string[] = [];
    let { content, format, metadata } = response;

    // Adapt communication style
    content = this.adaptCommunicationStyle(
      content,
      profile.preferences.communicationStyle,
      profile.preferences.technicalLevel
    );
    adaptations.push('communication_style');

    // Adapt format
    format = profile.preferences.responseFormat;
    adaptations.push('format');

    // Add/remove explanations
    if (profile.preferences.includeExplanations) {
      content = this.addExplanations(content, profile);
      adaptations.push('explanations');
    }

    // Add examples if preferred
    if (profile.preferences.includeExamples) {
      content = this.addExamples(content, profile);
      adaptations.push('examples');
    }

    // Add confidence if preferred
    if (profile.preferences.showConfidence && metadata?.confidence) {
      content = this.addConfidence(content, metadata.confidence as number);
      adaptations.push('confidence');
    }

    return {
      content,
      format: format || 'text',
      adaptations,
      confidence: this.calculateAdaptationConfidence(profile, adaptations),
    };
  }

  /**
   * Get personalized recommendations
   */
  getRecommendations(userId: string): {
    agents: string[];
    patterns: string[];
    improvements: string[];
  } {
    const profile = this.getProfile(userId);
    const behavior = profile.behavior;

    // Agent recommendations based on success patterns
    const agents = this.recommendAgents(profile);

    // Pattern recommendations based on command behavior
    const patterns = this.recommendPatterns(profile);

    // Improvement suggestions based on error patterns
    const improvements = this.suggestImprovements(profile);

    return { agents, patterns, improvements };
  }

  /**
   * Learn from aggregate community patterns
   */
  learnFromCommunity(communityPatterns: {
    preferences: Record<string, unknown>;
    patterns: Record<string, unknown>;
    successRates: Record<string, number>;
  }): void {
    // Update aggregate patterns
    for (const [key, value] of Object.entries(communityPatterns.preferences)) {
      this.aggregatePatterns.commonPreferences.set(key, value);
    }

    for (const [key, value] of Object.entries(communityPatterns.patterns)) {
      this.aggregatePatterns.commonPatterns.set(key, value);
    }

    for (const [key, value] of Object.entries(communityPatterns.successRates)) {
      this.aggregatePatterns.successRates.set(key, value);
    }
  }

  /**
   * Contribute anonymized patterns to community
   */
  contributeToCommunity(userId: string): {
    preferences: Record<string, unknown>;
    patterns: Record<string, unknown>;
    successRates: Record<string, number>;
  } | null {
    const profile = this.getProfile(userId);

    if (!profile.preferences.communitySharing || !profile.preferences.anonymizePatterns) {
      return null;
    }

    // Anonymize and aggregate data
    const contribution = {
      preferences: this.anonymizePreferences(profile.preferences),
      patterns: this.anonymizePatterns(profile.behavior),
      successRates: this.calculateSuccessRates(profile.behavior),
    };

    return contribution;
  }

  /**
   * Get personalization statistics
   */
  getStats(userId: string): {
    profileAge: number;
    totalInteractions: number;
    adaptationCount: number;
    avgSuccessRate: number;
    topAgents: Array<{ agent: string; successRate: number }>;
    topCommands: Array<{ command: string; frequency: number }>;
  } {
    const profile = this.getProfile(userId);

    const agentSuccessRates = new Map<string, { success: number; total: number }>();
    const commandFrequencies = new Map<string, number>();

    for (const cmd of profile.behavior.commandHistory) {
      // Agent success rates
      if (!agentSuccessRates.has(cmd.preferredAgent)) {
        agentSuccessRates.set(cmd.preferredAgent, { success: 0, total: 0 });
      }
      const stats = agentSuccessRates.get(cmd.preferredAgent)!;
      stats.total++;
      if (cmd.successRate > 0.7) stats.success++;

      // Command frequencies
      commandFrequencies.set(cmd.command, (commandFrequencies.get(cmd.command) || 0) + cmd.frequency);
    }

    const topAgents = Array.from(agentSuccessRates.entries())
      .map(([agent, stats]) => ({
        agent,
        successRate: stats.success / stats.total,
      }))
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 5);

    const topCommands = Array.from(commandFrequencies.entries())
      .map(([command, frequency]) => ({ command, frequency }))
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10);

    return {
      profileAge: Date.now() - profile.createdAt,
      totalInteractions: profile.behavior.commandHistory.reduce((sum, cmd) => sum + cmd.frequency, 0),
      adaptationCount: profile.adaptationHistory.length,
      avgSuccessRate: this.calculateAverageSuccessRate(profile.behavior),
      topAgents,
      topCommands,
    };
  }

  // Private helper methods

  private createDefaultProfile(userId: string): PersonalizationProfile {
    return {
      userId,
      preferences: this.getDefaultPreferences(),
      behavior: {
        commandHistory: [],
        errorPatterns: [],
        successPatterns: [],
        timePatterns: {
          mostActiveHours: [],
          avgSessionLength: 0,
          peakProductivity: [],
        },
      },
      learnedPatterns: new Map(),
      adaptationHistory: [],
      createdAt: Date.now(),
      lastUpdated: Date.now(),
    };
  }

  private getDefaultPreferences(): UserPreferences {
    return {
      communicationStyle: 'conversational',
      technicalLevel: 'intermediate',
      codingStyle: {
        indentation: 'spaces',
        indentSize: 2,
        semicolons: true,
        quotes: 'single',
        namingConvention: 'camelCase',
        trailingCommas: true,
        maxLineLength: 100,
      },
      languagePreferences: ['typescript', 'javascript'],
      frameworkPreferences: [],
      responseFormat: 'mixed',
      includeExplanations: true,
      includeExamples: true,
      showConfidence: false,
      adaptiveLearning: true,
      feedbackFrequency: 'periodic',
      suggestionLevel: 'moderate',
      dataCollection: true,
      anonymizePatterns: true,
      communitySharing: false,
    };
  }

  private updateCommandBehavior(
    profile: PersonalizationProfile,
    interaction: {
      command: string;
      agentType: string;
      success: boolean;
      duration: number;
    },
    timestamp: number
  ): void {
    const existing = profile.behavior.commandHistory.find(
      c => c.command === interaction.command && c.preferredAgent === interaction.agentType
    );

    if (existing) {
      existing.frequency++;
      existing.lastUsed = timestamp;
      existing.avgDuration =
        (existing.avgDuration * (existing.frequency - 1) + interaction.duration) /
        existing.frequency;
      existing.successRate =
        (existing.successRate * (existing.frequency - 1) + (interaction.success ? 1 : 0)) /
        existing.frequency;
    } else {
      profile.behavior.commandHistory.push({
        command: interaction.command,
        frequency: 1,
        lastUsed: timestamp,
        avgDuration: interaction.duration,
        successRate: interaction.success ? 1 : 0,
        preferredAgent: interaction.agentType,
      });
    }

    // Keep only last 100 commands
    if (profile.behavior.commandHistory.length > 100) {
      profile.behavior.commandHistory.sort((a, b) => b.frequency - a.frequency);
      profile.behavior.commandHistory = profile.behavior.commandHistory.slice(0, 100);
    }
  }

  private updateSuccessPatterns(
    profile: PersonalizationProfile,
    interaction: { command: string; context?: Record<string, unknown>; rating?: number },
    timestamp: number
  ): void {
    const taskType = this.inferTaskType(interaction.command);
    const existing = profile.behavior.successPatterns.find(s => s.taskType === taskType);

    if (existing) {
      existing.frequency++;
      existing.avgSatisfaction =
        (existing.avgSatisfaction * (existing.frequency - 1) + (interaction.rating || 0.8)) /
        existing.frequency;
    } else {
      profile.behavior.successPatterns.push({
        taskType,
        frequency: 1,
        avgSatisfaction: interaction.rating || 0.8,
        contributingFactors: [],
      });
    }
  }

  private updateErrorPatterns(
    profile: PersonalizationProfile,
    interaction: { command: string; context?: Record<string, unknown> },
    timestamp: number
  ): void {
    const errorType = this.inferErrorType(interaction.command, interaction.context);
    const existing = profile.behavior.errorPatterns.find(e => e.errorType === errorType);

    if (existing) {
      existing.frequency++;
      existing.lastOccurred = timestamp;
    } else {
      profile.behavior.errorPatterns.push({
        errorType,
        frequency: 1,
        lastOccurred: timestamp,
        commonCauses: [],
        suggestedFixes: [],
      });
    }
  }

  private updateTimePatterns(
    profile: PersonalizationProfile,
    timestamp: number,
    duration: number
  ): void {
    const hour = new Date(timestamp).getHours();

    // Update most active hours
    if (!profile.behavior.timePatterns.mostActiveHours.includes(hour)) {
      profile.behavior.timePatterns.mostActiveHours.push(hour);
    }

    // Update average session length
    profile.behavior.timePatterns.avgSessionLength =
      (profile.behavior.timePatterns.avgSessionLength * 0.9) + (duration * 0.1);
  }

  private learnFromFeedback(
    profile: PersonalizationProfile,
    interaction: { rating: number; command: string; agentType: string }
  ): void {
    // Create adaptation record
    const record: AdaptationRecord = {
      timestamp: Date.now(),
      adaptation: `Agent selection for "${interaction.command}"`,
      reason: `User rated interaction ${interaction.rating}/5`,
      effectiveness: interaction.rating / 5,
    };

    profile.adaptationHistory.push(record);

    // Keep only last 50 adaptation records
    if (profile.adaptationHistory.length > 50) {
      profile.adaptationHistory = profile.adaptationHistory.slice(-50);
    }
  }

  private adaptCommunicationStyle(
    content: string,
    style: UserPreferences['communicationStyle'],
    technicalLevel: UserPreferences['technicalLevel']
  ): string {
    let adapted = content;

    switch (style) {
      case 'concise':
        // Remove verbose explanations
        adapted = adapted.replace(/.{100,}/g, match => match.split('.')[0] + '.');
        break;
      case 'detailed':
        // Add more detail (placeholder - would be implemented with templates)
        adapted = `[Detailed] ${adapted}`;
        break;
      case 'conversational':
        // Add conversational elements
        adapted = `Here's what I found: ${adapted}`;
        break;
    }

    // Adjust technical level
    switch (technicalLevel) {
      case 'beginner':
        // Simplify technical terms
        adapted = adapted.replace(/API/g, 'interface');
        adapted = adapted.replace(/asynchronous/g, 'non-blocking');
        break;
      case 'expert':
        // Use technical terminology
        // No changes needed
        break;
      case 'intermediate':
        // Balanced approach
        break;
    }

    return adapted;
  }

  private addExplanations(content: string, profile: PersonalizationProfile): string {
    // Add explanations based on user's learning level
    if (profile.preferences.technicalLevel === 'beginner') {
      return `${content}\n\n**Note**: This uses ${profile.preferences.languagePreferences.join(' and ')} syntax.`;
    }
    return content;
  }

  private addExamples(content: string, profile: PersonalizationProfile): string {
    // Add examples based on user's preferences
    return `${content}\n\n**Example**:\n\`\`\`${profile.preferences.languagePreferences[0]}\n// Example usage\n\`\`\``;
  }

  private addConfidence(content: string, confidence: number): string {
    return `${content}\n\n*Confidence: ${Math.round(confidence * 100)}%*`;
  }

  private calculateAdaptationConfidence(profile: PersonalizationProfile, adaptations: string[]): number {
    // Base confidence on number of interactions and adaptation effectiveness
    const totalInteractions = profile.behavior.commandHistory.reduce((sum, cmd) => sum + cmd.frequency, 0);
    const avgEffectiveness = profile.adaptationHistory.length > 0
      ? profile.adaptationHistory.reduce((sum, r) => sum + r.effectiveness, 0) / profile.adaptationHistory.length
      : 0.5;

    return Math.min(totalInteractions / 100 * avgEffectiveness, 1);
  }

  private recommendAgents(profile: PersonalizationProfile): string[] {
    // Recommend agents based on success patterns
    const agentSuccess = new Map<string, number>();

    for (const cmd of profile.behavior.commandHistory) {
      const current = agentSuccess.get(cmd.preferredAgent) || 0;
      agentSuccess.set(cmd.preferredAgent, current + cmd.successRate);
    }

    return Array.from(agentSuccess.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([agent]) => agent);
  }

  private recommendPatterns(profile: PersonalizationProfile): string[] {
    // Recommend patterns based on successful commands
    return profile.behavior.commandHistory
      .filter(cmd => cmd.successRate > 0.8)
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10)
      .map(cmd => cmd.command);
  }

  private suggestImprovements(profile: PersonalizationProfile): string[] {
    // Suggest improvements based on error patterns
    return profile.behavior.errorPatterns
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 5)
      .map(err => `Address common error: ${err.errorType}`);
  }

  private anonymizePreferences(preferences: UserPreferences): Record<string, unknown> {
    // Remove user-identifiable information
    return {
      communicationStyle: preferences.communicationStyle,
      technicalLevel: preferences.technicalLevel,
      languagePreferences: preferences.languagePreferences,
      frameworkPreferences: preferences.frameworkPreferences,
    };
  }

  private anonymizePatterns(behavior: UserBehavior): Record<string, unknown> {
    // Remove sensitive information from behavior patterns
    return {
      commonCommands: behavior.commandHistory.slice(0, 10).map(c => ({
        frequency: c.frequency,
        avgDuration: c.avgDuration,
        successRate: c.successRate,
      })),
    };
  }

  private calculateSuccessRates(behavior: UserBehavior): Record<string, number> {
    const rates: Record<string, number> = {};

    for (const cmd of behavior.commandHistory) {
      rates[cmd.preferredAgent] =
        (rates[cmd.preferredAgent] || 0 + cmd.successRate) / 2;
    }

    return rates;
  }

  private calculateAverageSuccessRate(behavior: UserBehavior): number {
    if (behavior.commandHistory.length === 0) return 0;

    const total = behavior.commandHistory.reduce((sum, cmd) => sum + cmd.successRate, 0);
    return total / behavior.commandHistory.length;
  }

  private inferTaskType(command: string): string {
    const lower = command.toLowerCase();

    if (lower.includes('create') || lower.includes('generate') || lower.includes('build')) {
      return 'creation';
    }
    if (lower.includes('fix') || lower.includes('debug') || lower.includes('solve')) {
      return 'problem-solving';
    }
    if (lower.includes('optimize') || lower.includes('improve') || lower.includes('refactor')) {
      return 'optimization';
    }
    if (lower.includes('explain') || lower.includes('document') || lower.includes('describe')) {
      return 'explanation';
    }

    return 'general';
  }

  private inferErrorType(command: string, context?: Record<string, unknown>): string {
    const lower = command.toLowerCase();

    if (lower.includes('syntax') || lower.includes('parse')) {
      return 'syntax_error';
    }
    if (lower.includes('type') || lower.includes('undefined')) {
      return 'type_error';
    }
    if (lower.includes('permission') || lower.includes('access')) {
      return 'permission_error';
    }
    if (lower.includes('not found') || lower.includes('missing')) {
      return 'not_found_error';
    }

    return 'unknown_error';
  }
}

// Aggregate patterns for community learning

interface AggregatePatterns {
  commonPreferences: Map<string, unknown>;
  commonPatterns: Map<string, unknown>;
  successRates: Map<string, number>;
}
