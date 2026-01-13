/**
 * Playtesting Analysis Pipeline
 *
 * End-to-end analysis system for processing playtesting sessions
 * and generating actionable insights. Inspired by Antidote's engagement
 * metrics and V-MAGE's evaluation framework.
 */

import type {
  PlaytestingSession,
  RecordedEvent,
  DetectedBug,
  PlaytestingAnalysis,
  GameplayStatistics,
  EngagementMetrics,
  Recommendation,
  RecommendationType,
  BugClassification,
  BugSeverity,
  FrameCapture,
} from './types.js';

// ============================================================================
// Analysis Pipeline Configuration
// ============================================================================

export interface AnalysisConfig {
  /** Minimum engagement duration in seconds */
  min_engagement_duration: number;
  /** Frustration detection threshold */
  frustration_threshold: number;
  /** Flow state detection threshold */
  flow_threshold_low: number;
  /** Flow_state detection threshold */
  flow_threshold_high: number;
  /** Whether to generate recommendations */
  generate_recommendations: true;
  /** Maximum bugs of same type to report */
  max_similar_bugs: number;
}

export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  min_engagement_duration: 60,
  frustration_threshold: 0.7,
  flow_threshold_low: 0.4,
  flow_threshold_high: 0.8,
  generate_recommendations: true,
  max_similar_bugs: 10,
};

// ============================================================================
// Main Analysis Pipeline
// ============================================================================

/**
 * Main playtesting analysis pipeline
 */
export class PlaytestingAnalysisPipeline {
  private config: AnalysisConfig;
  private bugAnalyzer: BugAnalyzer;
  private engagementAnalyzer: EngagementAnalyzer;
  private recommendationEngine: RecommendationEngine;

  constructor(config: AnalysisConfig = DEFAULT_ANALYSIS_CONFIG) {
    this.config = config;
    this.bugAnalyzer = new BugAnalyzer(config);
    this.engagementAnalyzer = new EngagementAnalyzer(config);
    this.recommendationEngine = new RecommendationEngine(config);
  }

  /**
   * Analyze a complete playtesting session
   */
  public async analyzeSession(
    session: PlaytestingSession,
    events: RecordedEvent[],
    frames: FrameCapture[],
    detectedBugs: DetectedBug[]
  ): Promise<PlaytestingAnalysis> {
    // Analyze gameplay statistics
    const gameplayStats = this.calculateGameplayStats(session, events);

    // Analyze engagement metrics
    const engagementMetrics = await this.engagementAnalyzer.analyze(events, frames, gameplayStats);

    // Process and deduplicate bugs
    const bugs = this.bugAnalyzer.processBugs(detectedBugs);

    // Generate recommendations
    const recommendations = this.recommendationEngine.generate(
      bugs,
      engagementMetrics,
      gameplayStats
    );

    return {
      session_id: session.id,
      analyzed_at: Date.now(),
      bugs,
      visual_regressions: [], // Would be populated by visual detector
      gameplay_stats: gameplayStats,
      engagement_metrics: engagementMetrics,
      recommendations,
    };
  }

  /**
   * Calculate gameplay statistics from events
   */
  private calculateGameplayStats(
    session: PlaytestingSession,
    events: RecordedEvent[]
  ): GameplayStatistics {
    const startTime = session.start_time;
    const endTime = session.end_time || Date.now();
    const totalPlaytime = (endTime - startTime) / 1000;

    // Count actions
    const actionEvents = events.filter((e) => e.type === 'action');
    const totalActions = actionEvents.length;
    const apm = (totalActions / totalPlaytime) * 60;

    // Count objectives
    const objectiveEvents = events.filter((e) => e.type === 'objective');
    const objectivesCompleted = objectiveEvents.filter((e) => {
      const data = e.data as { completed?: boolean };
      return data.completed;
    }).length;
    const objectivesAttempted = objectiveEvents.length;

    // Count deaths
    const deaths = events.filter((e) => e.type === 'death').length;

    // Calculate areas visited
    const positionEvents = events.filter((e) => e.type === 'position');
    const uniquePositions = new Set(
      positionEvents.map((e) => {
        const pos = e.data as { x?: number; z?: number; region?: string };
        return pos.region || `${Math.floor((pos.x || 0) / 10)}_${Math.floor((pos.z || 0) / 10)}`;
      })
    );
    const areasVisited = uniquePositions.size;

    // Estimate map exploration (simplified)
    const mapExplorationPercent = Math.min(100, (areasVisited / 50) * 100);

    return {
      total_playtime_seconds: totalPlaytime,
      total_actions: totalActions,
      apm: Math.round(apm),
      objectives_completed: objectivesCompleted,
      objectives_attempted: objectivesAttempted,
      completion_rate: objectivesAttempted > 0 ? objectivesCompleted / objectivesAttempted : 0,
      deaths,
      areas_visited: areasVisited,
      map_exploration_percent: mapExplorationPercent,
    };
  }
}

// ============================================================================
// Bug Analysis
// ============================================================================

/**
 * Bug analyzer and deduplicator
 */
export class BugAnalyzer {
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  /**
   * Process detected bugs - deduplicate and prioritize
   */
  public processBugs(bugs: DetectedBug[]): DetectedBug[] {
    // Group similar bugs
    const groups = this.groupSimilarBugs(bugs);

    // Select representative bugs from each group
    const processed: DetectedBug[] = [];
    for (const group of groups) {
      // Sort by severity and recency
      const sorted = group.sort((a, b) => {
        const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, cosmetic: 4 };
        const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
        return severityDiff !== 0 ? severityDiff : b.detected_at - a.detected_at;
      });

      // Take the most severe/recent as representative
      const representative = { ...sorted[0] };
      representative.confirmed = sorted.length > 1; // Confirmed if seen multiple times

      // Add occurrence count to description
      const occurrenceCount = sorted.length;
      if (occurrenceCount > 1) {
        representative.description += ` (Seen ${occurrenceCount} times)`;
      }

      processed.push(representative);
    }

    // Sort by overall priority
    return processed.sort((a, b) => {
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, cosmetic: 4 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  }

  /**
   * Group similar bugs together
   */
  private groupSimilarBugs(bugs: DetectedBug[]): DetectedBug[][] {
    const groups: DetectedBug[][] = [];
    const assigned = new Set<string>();

    for (const bug of bugs) {
      if (assigned.has(bug.id)) continue;

      const group = [bug];
      assigned.add(bug.id);

      // Find similar bugs
      for (const other of bugs) {
        if (other.id === bug.id || assigned.has(other.id)) continue;
        if (this.areBugsSimilar(bug, other)) {
          group.push(other);
          assigned.add(other.id);
        }
      }

      groups.push(group);
    }

    return groups;
  }

  /**
   * Check if two bugs are similar
   */
  private areBugsSimilar(a: DetectedBug, b: DetectedBug): boolean {
    // Same classification
    if (a.classification !== b.classification) return false;

    // Check title similarity (simple contains check)
    const aTitle = a.title.toLowerCase();
    const bTitle = b.title.toLowerCase();
    if (aTitle.includes(bTitle) || bTitle.includes(aTitle)) return true;

    // Check if in same region (visual bugs)
    if (a.evidence.game_state_snapshot && b.evidence.game_state_snapshot) {
      const aPos = a.evidence.game_state_snapshot.position;
      const bPos = b.evidence.game_state_snapshot.position;
      const distance = Math.sqrt(
        Math.pow(aPos.x - bPos.x, 2) + Math.pow(aPos.z - bPos.z, 2)
      );
      if (distance < 5) return true; // Within 5 units
    }

    return false;
  }

  /**
   * Classify bug severity automatically
   */
  public classifyBugSeverity(bug: Partial<DetectedBug>): BugSeverity {
    // Critical: crashes, blockers
    if (bug.classification === 'crash') return 'critical';

    // High: gameplay breaking, major visual issues
    if (['logic_error', 'collision', 'performance'].includes(bug.classification || '')) {
      return 'high';
    }

    // Medium: UI issues, moderate visual problems
    if (['ui_issue', 'visual_glitch'].includes(bug.classification || '')) {
      // Check if affects core gameplay
      if (bug.title?.toLowerCase().includes('main menu')) return 'low';
      return 'medium';
    }

    // Low/Cosmetic: minor issues
    return 'cosmetic';
  }
}

// ============================================================================
// Engagement Analysis
// ============================================================================

/**
 * Engagement metrics analyzer
 * Inspired by Antidote platform's engagement tracking
 */
export class EngagementAnalyzer {
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  /**
   * Analyze engagement from events and frames
   */
  public async analyze(
    events: RecordedEvent[],
    frames: FrameCapture[],
    gameplayStats: GameplayStatistics
  ): Promise<EngagementMetrics> {
    // Calculate base engagement score
    const engagementScore = this.calculateEngagementScore(gameplayStats);

    // Detect frustration moments
    const frustrationMoments = this.detectFrustrationMoments(events, frames);

    // Detect flow state periods
    const flowState = this.detectFlowState(events, gameplayStats);

    // Calculate attention level
    const attentionLevel = this.calculateAttentionLevel(events, gameplayStats);

    // Find peak engagement moments
    const peakEngagementMoments = this.findPeakEngagement(events);

    return {
      engagement_score: engagementScore,
      attention_level: attentionLevel,
      frustration_level: frustrationMoments.length > 0 ? 0.7 : 0.2,
      flow_state: flowState,
      peak_engagement_moments: peakEngagementMoments,
      frustration_moments: frustrationMoments,
    };
  }

  /**
   * Calculate overall engagement score
   */
  private calculateEngagementScore(stats: GameplayStatistics): number {
    let score = 0.5;

    // Higher completion rate = higher engagement
    score += stats.completion_rate * 0.3;

    // More exploration = higher engagement
    score += Math.min(1, stats.map_exploration_percent / 50) * 0.2;

    // Lower death rate = higher engagement (less frustration)
    const deathRate = stats.deaths / (stats.total_playtime_seconds / 60);
    score -= Math.min(0.3, deathRate * 0.1);

    # Consistent action rate = engaged
    if (stats.apm > 20 && stats.apm < 200) {
      score += 0.1;
    }

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Detect moments of likely frustration
   */
  private detectFrustrationMoments(events: RecordedEvent[], frames: FrameCapture[]): number[] {
    const moments: number[] = [];

    # Repeated deaths in short time
    const deathEvents = events.filter((e) => e.type === 'death');
    for (let i = 1; i < deathEvents.length; i++) {
      const timeDiff = deathEvents[i].timestamp - deathEvents[i - 1].timestamp;
      if (timeDiff < 60000) { # Within 1 minute
        moments.push(deathEvents[i].timestamp);
      }
    }

    # Failed interactions
    const failedInteractions = events.filter((e) => {
      const data = e.data as { success?: boolean };
      return e.type === 'interaction' && data.success === false;
    });
    for (const event of failedInteractions) {
      moments.push(event.timestamp);
    }

    # Frame drops (performance frustration)
    for (const frame of frames) {
      # Would check frame timing
    }

    return moments;
  }

  /**
   * Detect flow state (optimal challenge zone)
   */
  private detectFlowState(events: RecordedEvent[], stats: GameplayStatistics): number {
    # Flow state: engaged but not overwhelmed
    let flowScore = 0.5;

    # Consistent progress without failures
    if (stats.completion_rate > 0.7 && stats.deaths < 3) {
      flowScore += 0.3;
    }

    # Steady action rate
    if (stats.apm > 30 && stats.apm < 100) {
      flowScore += 0.2;
    }

    # Time spent playing
    if (stats.total_playtime_seconds > this.config.min_engagement_duration) {
      flowScore += 0.1;
    }

    return Math.max(0, Math.min(1, flowScore));
  }

  /**
   * Calculate attention level
   */
  private calculateAttentionLevel(events: RecordedEvent[], stats: GameplayStatistics): number {
    let attention = 0.5;

    # Active input = attention
    const recentActions = events.filter((e) => e.type === 'action').slice(-100);
    if (recentActions.length > 0) {
      attention += 0.2;
    }

    # Exploration = attention
    if (stats.map_exploration_percent > 30) {
      attention += 0.2;
    }

    return Math.max(0, Math.min(1, attention));
  }

  /**
   * Find peak engagement moments
   */
  private findPeakEngagement(events: RecordedEvent[]): number[] {
    const moments: number[] = [];

    # Objective completions
    for (const event of events) {
      const data = event.data as { completed?: boolean; achievement?: boolean };
      if ((event.type === 'objective' && data.completed) || data.achievement) {
        moments.push(event.timestamp);
      }
    }

    return moments;
  }
}

// ============================================================================
// Recommendation Engine
// ============================================================================

/**
 * Generate recommendations from analysis results
 */
export class RecommendationEngine {
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  /**
   * Generate recommendations
   */
  public generate(
    bugs: DetectedBug[],
    engagement: EngagementMetrics,
    gameplayStats: GameplayStatistics
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    # Bug-based recommendations
    recommendations.push(...this.generateBugRecommendations(bugs));

    # Engagement-based recommendations
    recommendations.push(...this.generateEngagementRecommendations(engagement, gameplayStats));

    # Sort by priority
    return recommendations.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }

  private generateBugRecommendations(bugs: DetectedBug[]): Recommendation[] {
    const recommendations: Recommendation[] = [];

    # Group bugs by type
    const bugsByType = new Map<BugClassification, DetectedBug[]>();
    for (const bug of bugs) {
      const list = bugsByType.get(bug.classification) || [];
      list.push(bug);
      bugsByType.set(bug.classification, list);
    }

    # Generate recommendations per type
    for (const [classification, bugs] of bugsByType) {
      recommendations.push({
        type: this.mapBugToRecommendation(classification),
        priority: this.getRecommendationPriority(classification, bugs),
        title: this.generateRecommendationTitle(classification, bugs.length),
        description: this.generateRecommendationDescription(classification, bugs.length),
        related_bug_ids: bugs.map((b) => b.id),
      });
    }

    return recommendations;
  }

  private generateEngagementRecommendations(
    engagement: EngagementMetrics,
    stats: GameplayStatistics
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    # Low engagement
    if (engagement.engagement_score < 0.4) {
      recommendations.push({
        type: 'ux_improvement',
        priority: 'high',
        title: 'Low Player Engagement Detected',
        description: `Players show low engagement (${(engagement.engagement_score * 100).toFixed(0)}% score). Consider adding tutorials, improving onboarding, or adding more varied content.`,
      });
    }

    # High frustration
    if (engagement.frustration_level > this.config.frustration_threshold) {
      recommendations.push({
        type: 'balance_adjustment',
        priority: 'high',
        title: 'High Player Frustration Detected',
        description: `Players show high frustration at ${engagement.frustration_moments.length} moments. Review difficulty curves and add checkpoints.`,
      });
    }

    # Low completion rate
    if (stats.completion_rate < 0.5 && stats.objectives_attempted > 5) {
      recommendations.push({
        type: 'tutorial_addition',
        priority: 'medium',
        title: 'Low Objective Completion Rate',
        description: `Only ${(stats.completion_rate * 100).toFixed(0)}% of objectives completed. Consider adding hints or improving objective clarity.`,
      });
    }

    # Low exploration
    if (stats.map_exploration_percent < 20) {
      recommendations.push({
        type: 'ux_improvement',
        priority: 'low',
        title: 'Low Map Exploration',
        description: `Players only explored ${stats.map_exploration_percent.toFixed(0)}% of the map. Consider adding visual cues or incentives for exploration.`,
      });
    }

    return recommendations;
  }

  private mapBugToRecommendation(classification: BugClassification): RecommendationType {
    const mapping: Record<BugClassification, RecommendationType> = {
      crash: 'bug_fix',
      visual_glitch: 'bug_fix',
      logic_error: 'bug_fix',
      ui_issue: 'ux_improvement',
      performance: 'performance_optimization',
      collision: 'bug_fix',
      audio: 'bug_fix',
      localization: 'bug_fix',
      balance: 'balance_adjustment',
      other: 'bug_fix',
    };

    return mapping[classification];
  }

  private getRecommendationPriority(
    classification: BugClassification,
    bugs: DetectedBug[]
  ): 'high' | 'medium' | 'low' {
    const criticalBugs = bugs.filter((b) => b.severity === 'critical' || b.severity === 'high');
    if (criticalBugs.length > 0) return 'high';
    if (bugs.length > 5) return 'high';
    if (bugs.length > 2) return 'medium';
    return 'low';
  }

  private generateRecommendationTitle(classification: BugClassification, count: number): string {
    const titles: Record<BugClassification, string> = {
      crash: `Critical: ${count} Crash Bug${count > 1 ? 's' : ''} Detected`,
      visual_glitch: `${count} Visual Glitch${count > 1 ? 'es' : ''} Found`,
      logic_error: `${count} Logic Error${count > 1 ? 's' : ''} Detected`,
      ui_issue: `${count} UI Issue${count > 1 ? 's' : ''} Reported`,
      performance: `${count} Performance Issue${count > 1 ? 's' : ''} Detected`,
      collision: `${count} Collision Bug${count > 1 ? 's' : ''} Found`,
      audio: `${count} Audio Issue${count > 1 ? 's' : ''} Detected`,
      localization: `${count} Localization Issue${count > 1 ? 's' : ''} Found`,
      balance: `${count} Balance Issue${count > 1 ? 's' : ''} Identified`,
      other: `${count} Issue${count > 1 ? 's' : ''} Detected`,
    };

    return titles[classification];
  }

  private generateRecommendationDescription(classification: BugClassification, count: number): string {
    const descriptions: Record<BugClassification, string> = {
      crash: 'Game crashes are critical issues that must be fixed before release. Review stack traces and reproduction steps.',
      visual_glitch: 'Visual issues affect player immersion. Prioritize those affecting gameplay over cosmetic issues.',
      logic_error: 'Logic errors can break game progression. Review game state management and event handling.',
      ui_issue: 'UI issues can frustrate players. Ensure consistent layout and readable text across all screen sizes.',
      performance: 'Performance issues affect gameplay quality. Consider optimization or LOD adjustments.',
      collision: 'Collision bugs can break game mechanics or allow exploits. Review collision mesh and physics settings.',
      audio: 'Audio issues impact immersion but are usually lower priority than visual or gameplay bugs.',
      localization: 'Localization issues prevent global release. Review all text and formatting.',
      balance: 'Balance issues can frustrate players. Consider player testing and statistics review.',
      other: 'Review these issues individually to determine priority.',
    };

    return descriptions[classification];
  }
}

// ============================================================================
// Report Generation
// ============================================================================

/**
 * Generate human-readable report from analysis
 */
export function generateReport(analysis: PlaytestingAnalysis): string {
  const lines: string[] = [];

  lines.push('# Playtesting Analysis Report');
  lines.push(`Session: ${analysis.session_id}`);
  lines.push(`Generated: ${new Date(analysis.analyzed_at).toISOString()}`);
  lines.push('');

  # Summary
  lines.push('## Summary');
  lines.push(`- Bugs Found: ${analysis.bugs.length}`);
  lines.push(`- Playtime: ${Math.round(analysis.gameplay_stats.total_playtime_seconds / 60)} minutes`);
  lines.push(`- Completion Rate: ${(analysis.gameplay_stats.completion_rate * 100).toFixed(0)}%`);
  lines.push(`- Engagement Score: ${(analysis.engagement_metrics.engagement_score * 100).toFixed(0)}%`);
  lines.push('');

  # Bugs
  lines.push('## Detected Bugs');
  if (analysis.bugs.length === 0) {
    lines.push('No bugs detected.');
  } else {
    for (const bug of analysis.bugs.slice(0, 10)) {
      lines.push(`### [${bug.severity.toUpperCase()}] ${bug.title}`);
      lines.push(`- Type: ${bug.classification}`);
      lines.push(`- Description: ${bug.description}`);
      lines.push(`- Confirmed: ${bug.confirmed ? 'Yes' : 'No'}`);
      lines.push('');
    }
  }

  # Recommendations
  lines.push('## Recommendations');
  for (const rec of analysis.recommendations.slice(0, 5)) {
    lines.push(`### [${rec.priority.toUpperCase()}] ${rec.title}`);
    lines.push(rec.description);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Export analysis as JSON
 */
export function exportAnalysisJSON(analysis: PlaytestingAnalysis): string {
  return JSON.stringify(analysis, null, 2);
}
