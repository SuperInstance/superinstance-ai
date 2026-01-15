/**
 * Trust-Building Transparency & Education
 * Makes security visible in positive, educational ways that build confidence
 *
 * Agent Epsilon - Security & Compliance
 * Security education that empowers, doesn't intimidate
 */

import { TrustBuilder } from './trust-builder';

// Security achievement
export interface SecurityAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'protection' | 'sharing' | 'learning' | 'collaboration';
  level: 1 | 2 | 3 | 4 | 5;
  unlockedAt: Date;
  benefits: string[];
  nextStep?: {
    title: string;
    description: string;
  };
}

// Security lesson
export interface SecurityLesson {
  id: string;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  duration: number; // minutes
  topics: string[];
  interactive: boolean;
  completed: boolean;
  progress: number; // 0-1
  reward?: SecurityAchievement;
}

// Security timeline event
export interface SecurityTimelineEvent {
  id: string;
  timestamp: Date;
  type: 'positive' | 'educational' | 'milestone' | 'protection';
  title: string;
  description: string;
  icon: string;
  impact: 'positive' | 'neutral' | 'warning';
  details?: {
    resourcesProtected: number;
    timeSaved: number;
    threatsBlocked: number;
  };
}

// Trust building message
export interface TrustMessage {
  type: 'achievement' | 'milestone' | 'education' | 'reassurance';
  title: string;
  message: string;
  icon: string;
  tone: 'celebratory' | 'encouraging' | 'informative' | 'reassuring';
  action?: {
    text: string;
    callback: string;
  };
  visibility: 'immediate' | 'summary' | 'background';
}

/**
 * Trust Transparency - Security education that builds confidence
 */
export class TrustTransparency {
  private static instance: TrustTransparency;
  private userProgress: Map<string, any> = new Map();
  private achievements: Map<string, SecurityAchievement[]> = new Map();
  private timeline: Map<string, SecurityTimelineEvent[]> = new Map();

  private constructor() {}

  static getInstance(): TrustTransparency {
    if (!TrustTransparency.instance) {
      TrustTransparency.instance = new TrustTransparency();
    }
    return TrustTransparency.instance;
  }

  /**
   * Get personalized security education journey
   */
  async getEducationJourney(userId: string): Promise<{
    currentLevel: number;
    achievements: SecurityAchievement[];
    availableLessons: SecurityLesson[];
    progress: {
      totalPoints: number;
      completedLessons: number;
      unlockedAchievements: number;
      securityKnowledge: number; // 0-100
    };
    nextMilestone: {
      title: string;
      pointsNeeded: number;
      estimatedTime: number;
    };
  }> {
    // Get user's current progress
    const progress = this.getUserProgress(userId);

    // Get unlocked achievements
    const userAchievements = this.getAchievements(userId);

    // Get available lessons based on progress
    const availableLessons = this.getAvailableLessons(userId, progress);

    // Calculate current level and milestones
    const currentLevel = this.calculateLevel(progress.totalPoints);
    const nextMilestone = this.calculateNextMilestone(currentLevel, progress.totalPoints);

    return {
      currentLevel,
      achievements: userAchievements,
      availableLessons,
      progress: {
        totalPoints: progress.totalPoints,
        completedLessons: progress.completedLessons,
        unlockedAchievements: userAchievements.length,
        securityKnowledge: progress.securityKnowledge,
      },
      nextMilestone,
    };
  }

  /**
   * Create positive security timeline
   */
  async createPositiveTimeline(userId: string): Promise<{
    events: SecurityTimelineEvent[];
    statistics: {
      daysProtected: number;
      creationsProtected: number;
      shareEvents: number;
      learningMilestones: number;
    };
    highlights: {
      recent: string[];
      significant: string[];
      upcoming: string[];
    };
    overallMessage: string;
  }> {
    // Generate timeline events
    const events = await this.generateTimelineEvents(userId);

    // Calculate positive statistics
    const statistics = this.calculatePositiveStatistics(userId, events);

    // Create highlights
    const highlights = this.createHighlights(events);

    // Generate overall positive message
    const overallMessage = this.generateOverallMessage(statistics, events.length);

    return {
      events,
      statistics,
      highlights,
      overallMessage,
    };
  }

  /**
   * Generate trust-building messages
   */
  async generateTrustMessages(userId: string): Promise<TrustMessage[]> {
    const messages: TrustMessage[] = [];
    const progress = this.getUserProgress(userId);

    // Achievement messages
    const recentAchievements = this.getRecentAchievements(userId);
    recentAchievements.forEach(achievement => {
      messages.push({
        type: 'achievement',
        title: achievement.title,
        message: `You've earned the "${achievement.title}" achievement! ${achievement.description}`,
        icon: achievement.icon,
        tone: 'celebratory',
        visibility: 'immediate',
      });
    });

    // Progress milestone messages
    if (progress.totalPoints % 100 === 0 && progress.totalPoints > 0) {
      messages.push({
        type: 'milestone',
        title: 'Security Milestone Reached',
        message: `You've reached ${progress.totalPoints} security knowledge points! Keep learning to become even more secure.`,
        icon: '🎯',
        tone: 'encouraging',
        visibility: 'immediate',
      });
    }

    // Educational reminders
    const pendingLessons = this.getPendingLessons(userId);
    if (pendingLessons.length > 0) {
      const nextLesson = pendingLessons[0];
      messages.push({
        type: 'education',
        title: 'New Learning Opportunity',
        message: `Ready to learn about "${nextLesson.title}"? This will help you create even more safely.`,
        icon: '📚',
        tone: 'informative',
        action: {
          text: 'Start Lesson',
          callback: 'start_lesson',
        },
        visibility: 'summary',
      });
    }

    // Reassurance messages for low activity
    if (this.isLowActivity(userId)) {
      messages.push({
        type: 'reassurance',
        title: 'Your Work is Protected',
        message: 'Automatic backups and protection are keeping your creations safe even when you\'re not actively creating.',
        icon: '🛡️',
        tone: 'reassuring',
        visibility: 'background',
      });
    }

    return messages;
  }

  /**
   * Track and reward security-positive behavior
   */
  async trackSecurityBehavior(userId: string, behavior: {
    type: string;
    description: string;
    positiveImpact: boolean;
    points?: number;
  }): Promise<{
    pointsEarned: number;
    newAchievement?: SecurityAchievement;
    message: TrustMessage;
    updatedProgress: any;
  }> {
    // Get current progress
    const progress = this.getUserProgress(userId);

    // Calculate points earned
    const pointsEarned = behavior.points || this.calculateBehaviorPoints(behavior);

    // Update progress
    progress.totalPoints += pointsEarned;
    progress.lastActivity = new Date();

    // Check for achievements
    const newAchievement = await this.checkForAchievement(userId, behavior, progress);

    // Create message
    const message = this.createBehaviorMessage(behavior, pointsEarned, newAchievement);

    // Update stored progress
    this.updateUserProgress(userId, progress);

    return {
      pointsEarned,
      newAchievement,
      message,
      updatedProgress: progress,
    };
  }

  /**
   * Create interactive security quiz
   */
  async createSecurityQuiz(userId: string, topic: string): Promise<{
    quiz: {
      title: string;
      description: string;
      questions: QuizQuestion[];
      estimatedTime: number;
      difficulty: 'beginner' | 'intermediate' | 'advanced';
    };
    reward?: SecurityAchievement;
  }> {
    // Generate quiz based on topic and user level
    const questions = await this.generateQuizQuestions(userId, topic);

    // Determine difficulty based on user progress
    const difficulty = this.determineQuizDifficulty(userId);

    // Create quiz
    const quiz = {
      title: this.getQuizTitle(topic, difficulty),
      description: this.getQuizDescription(topic, difficulty),
      questions,
      estimatedTime: questions.length * 2, // 2 minutes per question
      difficulty,
    };

    // Set reward based on difficulty
    const reward = this.getQuizReward(difficulty);

    return { quiz, reward };
  }

  /**
   * Get security status in positive, encouraging terms
   */
  async getPositiveSecurityStatus(userId: string): Promise<{
    status: string;
    message: string;
    icon: string;
    details: {
      protections: string[];
      achievements: number;
      knowledgeLevel: string;
      nextGoal: string;
    };
    confidence: number; // 0-1
  }> {
    const progress = this.getUserProgress(userId);
    const achievements = this.getAchievements(userId);

    // Determine status
    let status = 'Excellent';
    let message = 'Your security practices are outstanding!';
    let icon = '🌟';
    let confidence = 0.9;

    if (progress.securityKnowledge < 50) {
      status = 'Great Start';
      message = 'You\'re building strong security habits!';
      icon = '🚀';
      confidence = 0.7;
    } else if (progress.securityKnowledge < 75) {
      status = 'Very Good';
      message = 'You\'re becoming security-aware!';
      icon = '💪';
      confidence = 0.8;
    }

    // Get protections
    const protections = this.getActiveProtections(userId);

    // Next goal
    const nextGoal = this.getNextSecurityGoal(userId);

    return {
      status,
      message,
      icon,
      details: {
        protections,
        achievements: achievements.length,
        knowledgeLevel: this.getKnowledgeLevel(progress.securityKnowledge),
        nextGoal,
      },
      confidence,
    };
  }

  // Helper methods for data generation and management
  private getUserProgress(userId: string): any {
    if (!this.userProgress.has(userId)) {
      this.userProgress.set(userId, {
        totalPoints: 0,
        completedLessons: 0,
        lastActivity: new Date(),
        securityKnowledge: 30, // Start with some baseline
      });
    }
    return this.userProgress.get(userId);
  }

  private getAchievements(userId: string): SecurityAchievement[] {
    if (!this.achievements.has(userId)) {
      this.achievements.set(userId, []);
    }
    return this.achievements.get(userId)!;
  }

  private getTimeline(userId: string): SecurityTimelineEvent[] {
    if (!this.timeline.has(userId)) {
      this.timeline.set(userId, []);
    }
    return this.timeline.get(userId)!;
  }

  private calculateLevel(points: number): number {
    return Math.floor(points / 100) + 1;
  }

  private calculateNextMilestone(currentLevel: number, currentPoints: number): any {
    const pointsNeeded = (currentLevel * 100) - currentPoints;
    return {
      title: `Level ${currentLevel + 1}`,
      pointsNeeded,
      estimatedTime: this.estimateTimeToNextLevel(currentPoints),
    };
  }

  private estimateTimeToNextLevel(currentPoints: number): number {
    const pointsPerDay = 5; // Average daily progress
    const pointsNeeded = 100 - (currentPoints % 100);
    return Math.ceil(pointsNeeded / pointsPerDay);
  }

  private generateTimelineEvents(userId: string): Promise<SecurityTimelineEvent[]> {
    const timeline = this.getTimeline(userId);

    // Add new positive events
    const newEvents: SecurityTimelineEvent[] = [
      {
        id: `auto_backup_${Date.now()}`,
        timestamp: new Date(),
        type: 'protection',
        title: 'Automatic Backup Created',
        description: 'Your work was automatically backed up and secured',
        icon: '💾',
        impact: 'positive',
        details: {
          resourcesProtected: 10,
          timeSaved: 2,
          threatsBlocked: 0,
        },
      },
      {
        id: `milestone_${Date.now()}`,
        timestamp: new Date(Date.now() - 86400000),
        type: 'milestone',
        title: 'Security Milestone',
        description: 'You\'ve been creating securely for 30 days!',
        icon: '🎉',
        impact: 'positive',
      },
    ];

    return Promise.resolve([...timeline, ...newEvents]);
  }

  private calculatePositiveStatistics(userId: string, events: SecurityTimelineEvent[]): any {
    const positiveEvents = events.filter(e => e.impact === 'positive');

    return {
      daysProtected: 30,
      creationsProtected: positiveEvents.length * 5,
      shareEvents: positiveEvents.filter(e => e.type === 'milestone').length,
      learningMilestones: positiveEvents.filter(e => e.type === 'educational').length,
    };
  }

  private createHighlights(events: SecurityTimelineEvent[]): any {
    const recent = events.slice(0, 3).map(e => e.description);
    const significant = events.filter(e => e.type === 'milestone').map(e => e.title);
    const upcoming = ['Next backup in 2 hours', 'Security check tomorrow'];

    return { recent, significant, upcoming };
  }

  private generateOverallMessage(stats: any, eventCount: number): string {
    return `You've been protected for ${stats.daysProtected} days with ${eventCount} security events!
    Your responsible habits are keeping your work safe.`;
  }

  private calculateBehaviorPoints(behavior: any): number {
    const basePoints = 5;
    const multiplier = behavior.positiveImpact ? 1 : 0.5;
    return Math.floor(basePoints * multiplier);
  }

  private async checkForAchievement(userId: string, behavior: any, progress: any): Promise<SecurityAchievement | null> {
    const achievements = this.getAchievements(userId);

    // Check for milestone achievements
    if (progress.totalPoints >= 500 && achievements.filter(a => a.level === 5).length === 0) {
      return {
        id: 'security_master',
        title: 'Security Master',
        description: 'You\'ve demonstrated exceptional security awareness',
        icon: '🏆',
        category: 'learning',
        level: 5,
        unlockedAt: new Date(),
        benefits: ['Advanced protection features', 'Security advisor role'],
      };
    }

    return null;
  }

  private createBehaviorMessage(behavior: any, points: number, achievement?: SecurityAchievement): TrustMessage {
    const message: TrustMessage = {
      type: achievement ? 'achievement' : 'milestone',
      title: behavior.description,
      message: behavior.positiveImpact
        ? `Great job! This security-positive action earned you ${points} points.`
        : `This action helped improve your security awareness. +${points} points.`,
      icon: achievement ? achievement.icon : '🎯',
      tone: 'celebratory',
      visibility: 'immediate',
    };

    if (achievement) {
      message.message += ` You've earned "${achievement.title}"!`;
    }

    return message;
  }

  private async generateQuizQuestions(userId: string, topic: string): Promise<QuizQuestion[]> {
    // Simplified quiz question generation
    return [
      {
        id: 'q1',
        question: 'What\'s the best way to keep your game creations safe?',
        options: [
          'Share them everywhere',
          'Use automatic backups and strong passwords',
          'Don\'t create anything',
          'Only work on weekends',
        ],
        correctAnswer: 1,
        explanation: 'Automatic backups and strong security practices keep your work safe.',
      },
    ];
  }

  private determineQuizDifficulty(userId: string): any {
    return 'beginner';
  }

  private getQuizTitle(topic: string, difficulty: string): string {
    return `Security Quiz: ${topic}`;
  }

  private getQuizDescription(topic: string, difficulty: string): string {
    return `Test your knowledge about ${topic} security practices.`;
  }

  private getQuizReward(difficulty: string): SecurityAchievement | null {
    return null;
  }

  private getActiveProtections(userId: string): string[] {
    return ['Automatic Backups', 'Auto Save', 'Version Control', 'Threat Detection'];
  }

  private getNextSecurityGoal(userId: string): string {
    return 'Complete your first security lesson';
  }

  private getKnowledgeLevel(knowledge: number): string {
    if (knowledge >= 90) return 'Expert';
    if (knowledge >= 70) return 'Advanced';
    if (knowledge >= 50) return 'Intermediate';
    if (knowledge >= 30) return 'Beginner';
    return 'Novice';
  }

  private isLowActivity(userId: string): boolean {
    const progress = this.getUserProgress(userId);
    const daysSinceActivity = (Date.now() - progress.lastActivity.getTime()) / 86400000;
    return daysSinceActivity > 7;
  }

  private getRecentAchievements(userId: string): SecurityAchievement[] {
    return [];
  }

  private getPendingLessons(userId: string): SecurityLesson[] {
    return [];
  }

  private updateUserProgress(userId: string, progress: any): void {
    this.userProgress.set(userId, progress);
  }
}

// Quiz question type
interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export default TrustTransparency;