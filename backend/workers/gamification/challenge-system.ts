/**
 * Challenge System
 *
 * Manages daily, weekly, and seasonal challenges.
 * Supports dynamic challenge generation and tracking.
 */

import type {
  Challenge,
  ChallengeProgress,
  ChallengeType,
  ChallengeDifficulty,
  ChallengeObjective,
  ChallengeReward,
  AchievementRequirementType,
} from './types';

// ============================================================================
// CHALLENGE DEFINITIONS
// ============================================================================

export const DAILY_CHALLENGES: Challenge[] = [
  {
    id: 'daily-learn-10-min',
    name: 'Quick Learner',
    description: 'Spend 10 minutes learning today',
    type: 'daily',
    difficulty: 'easy',
    category: 'engagement',
    objectives: [
      {
        id: 'obj-1',
        description: 'Learn for 10 minutes',
        type: 'total_minutes',
        target: 10,
        current: 0,
        xp: 25,
      },
    ],
    rewards: [
      { type: 'xp', amount: 50, name: 'Base XP' },
      { type: 'currency', amount: 25, name: 'Copper', description: '25 Copper coins' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    duration: 24,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['daily', 'engagement', 'easy'],
  },
  {
    id: 'daily-complete-tutorial',
    name: 'Tutorial Time',
    description: 'Complete any tutorial',
    type: 'daily',
    difficulty: 'easy',
    category: 'cognitive-mill',
    objectives: [
      {
        id: 'obj-1',
        description: 'Complete a tutorial',
        type: 'tutorials_completed',
        target: 1,
        current: 0,
        xp: 50,
      },
    ],
    rewards: [
      { type: 'xp', amount: 75, name: 'Completion XP' },
      { type: 'currency', amount: 50, name: 'Copper', description: '50 Copper coins' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    duration: 24,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['daily', 'tutorial', 'easy'],
  },
  {
    id: 'daily-solve-puzzle',
    name: 'Puzzle Solver',
    description: 'Solve 3 puzzles',
    type: 'daily',
    difficulty: 'medium',
    category: 'explorer',
    objectives: [
      {
        id: 'obj-1',
        description: 'Solve 3 puzzles',
        type: 'puzzles_solved',
        target: 3,
        current: 0,
        xp: 100,
      },
    ],
    rewards: [
      { type: 'xp', amount: 150, name: 'Completion XP' },
      { type: 'currency', amount: 75, name: 'Copper', description: '75 Copper coins' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    duration: 24,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['daily', 'puzzle', 'medium'],
  },
  {
    id: 'daily-help-someone',
    name: 'Helping Hand',
    description: 'Help another learner',
    type: 'daily',
    difficulty: 'easy',
    category: 'social',
    objectives: [
      {
        id: 'obj-1',
        description: 'Help someone',
        type: 'help_provided',
        target: 1,
        current: 0,
        xp: 50,
      },
    ],
    rewards: [
      { type: 'xp', amount: 100, name: 'Helper XP' },
      { type: 'currency', amount: 50, name: 'Copper', description: '50 Copper coins' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    duration: 24,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['daily', 'social', 'easy'],
  },
];

export const WEEKLY_CHALLENGES: Challenge[] = [
  {
    id: 'weekly-7-day-streak',
    name: 'Week Warrior',
    description: 'Maintain a 7-day learning streak',
    type: 'weekly',
    difficulty: 'medium',
    category: 'engagement',
    objectives: [
      {
        id: 'obj-1',
        description: '7-day streak',
        type: 'streak_days',
        target: 7,
        current: 0,
        xp: 200,
      },
    ],
    rewards: [
      { type: 'xp', amount: 500, name: 'Streak XP' },
      { type: 'currency', amount: 200, name: 'Copper', description: '200 Copper coins' },
      { type: 'badge', id: 'badge-weekly-streak', name: 'Week Warrior Badge' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 168,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['weekly', 'streak', 'medium'],
  },
  {
    id: 'weekly-solve-20-puzzles',
    name: 'Puzzle Master',
    description: 'Solve 20 puzzles this week',
    type: 'weekly',
    difficulty: 'medium',
    category: 'explorer',
    objectives: [
      {
        id: 'obj-1',
        description: 'Solve 20 puzzles',
        type: 'puzzles_solved',
        target: 20,
        current: 0,
        xp: 300,
      },
    ],
    rewards: [
      { type: 'xp', amount: 750, name: 'Completion XP' },
      { type: 'currency', amount: 300, name: 'Copper', description: '300 Copper coins' },
      { type: 'title', id: 'title-puzzle-master', name: 'Puzzle Master Title' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 168,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['weekly', 'puzzle', 'medium'],
  },
  {
    id: 'weekly-train-5-agents',
    name: 'Agent Trainer',
    description: 'Train 5 different AI agents',
    type: 'weekly',
    difficulty: 'hard',
    category: 'intelligence-ranch',
    objectives: [
      {
        id: 'obj-1',
        description: 'Train 5 agents',
        type: 'agents_trained',
        target: 5,
        current: 0,
        xp: 200,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1000, name: 'Training XP' },
      { type: 'currency', amount: 500, name: 'Copper', description: '500 Copper coins' },
      { type: 'unlock', id: 'unlock-advanced-personality', name: 'Advanced Personality Traits' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 168,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['weekly', 'agent', 'hard'],
  },
  {
    id: 'weekly-create-3-puzzles',
    name: 'Creative Creator',
    description: 'Create and share 3 puzzles',
    type: 'weekly',
    difficulty: 'medium',
    category: 'creator',
    objectives: [
      {
        id: 'obj-1',
        description: 'Create 3 puzzles',
        type: 'puzzles_created',
        target: 3,
        current: 0,
        xp: 150,
      },
    ],
    rewards: [
      { type: 'xp', amount: 600, name: 'Creation XP' },
      { type: 'currency', amount: 250, name: 'Copper', description: '250 Copper coins' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 168,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['weekly', 'creator', 'medium'],
  },
  {
    id: 'weekly-5-perfect-scores',
    name: 'Perfectionist',
    description: 'Achieve 5 perfect scores on puzzles',
    type: 'weekly',
    difficulty: 'hard',
    category: 'mastery',
    objectives: [
      {
        id: 'obj-1',
        description: '5 perfect scores',
        type: 'perfect_scores',
        target: 5,
        current: 0,
        xp: 250,
      },
    ],
    rewards: [
      { type: 'xp', amount: 1200, name: 'Mastery XP' },
      { type: 'currency', amount: 600, name: 'Copper', description: '600 Copper coins' },
      { type: 'badge', id: 'badge-perfectionist', name: 'Perfectionist Badge' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 168,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['weekly', 'mastery', 'hard'],
  },
];

export const SEASONAL_CHALLENGES: Challenge[] = [
  {
    id: 'seasonal-100-puzzles',
    name: 'Century of Puzzles',
    description: 'Solve 100 puzzles this season',
    type: 'seasonal',
    difficulty: 'hard',
    category: 'explorer',
    objectives: [
      {
        id: 'obj-1',
        description: 'Solve 100 puzzles',
        type: 'puzzles_solved',
        target: 100,
        current: 0,
        xp: 50,
      },
    ],
    rewards: [
      { type: 'xp', amount: 5000, name: 'Seasonal XP' },
      { type: 'currency', amount: 2000, name: 'Copper', description: '2000 Copper coins' },
      { type: 'badge', id: 'badge-puzzle-century', name: 'Century Badge' },
      { type: 'title', id: 'title-puzzle-veteran', name: 'Puzzle Veteran Title' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 2160,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['seasonal', 'puzzle', 'hard', 'long-term'],
  },
  {
    id: 'seasonal-train-50-agents',
    name: 'Ranch Empire',
    description: 'Train 50 AI agents this season',
    type: 'seasonal',
    difficulty: 'extreme',
    category: 'intelligence-ranch',
    objectives: [
      {
        id: 'obj-1',
        description: 'Train 50 agents',
        type: 'agents_trained',
        target: 50,
        current: 0,
        xp: 100,
      },
    ],
    rewards: [
      { type: 'xp', amount: 10000, name: 'Empire XP' },
      { type: 'currency', amount: 5000, name: 'Copper', description: '5000 Copper coins' },
      { type: 'badge', id: 'badge-ranch-owner', name: 'Ranch Owner Badge' },
      { type: 'unlock', id: 'unlock-legendary-traits', name: 'Legendary Agent Traits' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 2160,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['seasonal', 'agent', 'extreme', 'long-term'],
  },
  {
    id: 'seasonal-help-100-people',
    name: 'Community Champion',
    description: 'Help 100 other learners this season',
    type: 'seasonal',
    difficulty: 'hard',
    category: 'social',
    objectives: [
      {
        id: 'obj-1',
        description: 'Help 100 people',
        type: 'help_provided',
        target: 100,
        current: 0,
        xp: 75,
      },
    ],
    rewards: [
      { type: 'xp', amount: 7500, name: 'Community XP' },
      { type: 'currency', amount: 3000, name: 'Copper', description: '3000 Copper coins' },
      { type: 'badge', id: 'badge-community-champion', name: 'Community Champion Badge' },
      { type: 'title', id: 'title-mentor', name: 'Mentor Title' },
    ],
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    duration: 2160,
    active: true,
    completedCount: 0,
    participantCount: 0,
    tags: ['seasonal', 'social', 'hard', 'long-term'],
  },
];

// ============================================================================
// CHALLENGE SYSTEM CLASS
// ============================================================================

export class ChallengeSystem {
  private challenges: Map<string, Challenge>;
  private userProgress: Map<string, Map<string, ChallengeProgress>>;
  private challengeTemplates: Map<string, Partial<Challenge>>;

  constructor() {
    this.challenges = new Map();
    this.userProgress = new Map();
    this.challengeTemplates = new Map();

    // Initialize with default challenges
    this.initializeDefaultChallenges();
    this.initializeTemplates();
  }

  /**
   * Initialize default challenges
   */
  private initializeDefaultChallenges(): void {
    for (const challenge of [...DAILY_CHALLENGES, ...WEEKLY_CHALLENGES, ...SEASONAL_CHALLENGES]) {
      this.challenges.set(challenge.id, challenge);
    }
  }

  /**
   * Initialize challenge templates for dynamic generation
   */
  private initializeTemplates(): void {
    this.challengeTemplates.set('daily-time', {
      type: 'daily',
      difficulty: 'easy',
      category: 'engagement',
      duration: 24,
      objectives: [
        { id: 'obj-1', description: 'Learn for X minutes', type: 'total_minutes', target: 10, current: 0, xp: 25 },
      ],
      rewards: [
        { type: 'xp', amount: 50, name: 'Base XP' },
        { type: 'currency', amount: 25, name: 'Copper', description: '25 Copper' },
      ],
    });

    this.challengeTemplates.set('daily-puzzle', {
      type: 'daily',
      difficulty: 'medium',
      category: 'explorer',
      duration: 24,
      objectives: [
        { id: 'obj-1', description: 'Solve X puzzles', type: 'puzzles_solved', target: 3, current: 0, xp: 100 },
      ],
      rewards: [
        { type: 'xp', amount: 150, name: 'Completion XP' },
        { type: 'currency', amount: 75, name: 'Copper', description: '75 Copper' },
      ],
    });

    this.challengeTemplates.set('weekly-streak', {
      type: 'weekly',
      difficulty: 'medium',
      category: 'engagement',
      duration: 168,
      objectives: [
        { id: 'obj-1', description: 'Maintain X day streak', type: 'streak_days', target: 7, current: 0, xp: 200 },
      ],
      rewards: [
        { type: 'xp', amount: 500, name: 'Streak XP' },
        { type: 'currency', amount: 200, name: 'Copper', description: '200 Copper' },
      ],
    });
  }

  /**
   * Get all challenges
   */
  getAllChallenges(): Challenge[] {
    return Array.from(this.challenges.values());
  }

  /**
   * Get challenges by type
   */
  getChallengesByType(type: ChallengeType): Challenge[] {
    return Array.from(this.challenges.values()).filter(c => c.type === type);
  }

  /**
   * Get challenges by difficulty
   */
  getChallengesByDifficulty(difficulty: ChallengeDifficulty): Challenge[] {
    return Array.from(this.challenges.values()).filter(c => c.difficulty === difficulty);
  }

  /**
   * Get challenges by category
   */
  getChallengesByCategory(category: string): Challenge[] {
    return Array.from(this.challenges.values()).filter(c => c.category === category);
  }

  /**
   * Get active challenges
   */
  getActiveChallenges(): Challenge[] {
    const now = new Date();
    return Array.from(this.challenges.values()).filter(
      c => c.active && new Date(c.endTime) > now
    );
  }

  /**
   * Get a specific challenge
   */
  getChallenge(id: string): Challenge | undefined {
    return this.challenges.get(id);
  }

  /**
   * Get user's progress on all challenges
   */
  getUserProgress(userId: string): ChallengeProgress[] {
    const userMap = this.userProgress.get(userId);
    if (!userMap) return [];

    return Array.from(userMap.values());
  }

  /**
   * Get user's progress on a specific challenge
   */
  getChallengeProgress(
    userId: string,
    challengeId: string
  ): ChallengeProgress | undefined {
    const userMap = this.userProgress.get(userId);
    return userMap?.get(challengeId);
  }

  /**
   * Start a challenge for a user
   */
  startChallenge(userId: string, challengeId: string): {
    success: boolean;
    progress?: ChallengeProgress;
    error?: string;
  } {
    const challenge = this.challenges.get(challengeId);
    if (!challenge) return { success: false, error: 'Challenge not found' };
    if (!challenge.active) return { success: false, error: 'Challenge not active' };
    if (new Date(challenge.endTime) < new Date()) return { success: false, error: 'Challenge expired' };

    const userMap = this.userProgress.get(userId) || new Map();
    const existing = userMap.get(challengeId);

    if (existing) {
      return { success: false, error: 'Already started' };
    }

    const progress: ChallengeProgress = {
      challengeId,
      status: 'in-progress',
      progress: {},
      startedAt: new Date().toISOString(),
      objectives: {},
      rewardsClaimed: false,
    };

    // Initialize objectives
    for (const obj of challenge.objectives) {
      progress.objectives[obj.id] = false;
      progress.progress[obj.type] = 0;
    }

    userMap.set(challengeId, progress);
    this.userProgress.set(userId, userMap);

    // Update challenge participant count
    challenge.participantCount++;

    return { success: true, progress };
  }

  /**
   * Update progress on a challenge
   */
  updateProgress(
    userId: string,
    challengeId: string,
    objectiveType: AchievementRequirementType,
    amount: number
  ): {
    completed: boolean;
    objectivesCompleted: string[];
    totalXP: number;
  } {
    const challenge = this.challenges.get(challengeId);
    if (!challenge) return { completed: false, objectivesCompleted: [], totalXP: 0 };

    const userMap = this.userProgress.get(userId);
    if (!userMap) {
      this.startChallenge(userId, challengeId);
      return this.updateProgress(userId, challengeId, objectiveType, amount);
    }

    let progress = userMap.get(challengeId);
    if (!progress) {
      this.startChallenge(userId, challengeId);
      progress = userMap.get(challengeId)!;
    }

    if (progress.status === 'completed') {
      return { completed: true, objectivesCompleted: [], totalXP: 0 };
    }

    // Update progress
    progress.progress[objectiveType] = (progress.progress[objectiveType] || 0) + amount;

    const objectivesCompleted: string[] = [];
    let allCompleted = true;
    let totalXP = 0;

    // Check each objective
    for (const obj of challenge.objectives) {
      const current = progress.progress[obj.type] || 0;

      if (current >= obj.target) {
        if (!progress.objectives[obj.id]) {
          progress.objectives[obj.id] = true;
          objectivesCompleted.push(obj.id);
          totalXP += obj.xp;
        }
      } else {
        allCompleted = false;
      }
    }

    // Check if challenge is complete
    if (allCompleted && progress.status !== 'completed') {
      progress.status = 'completed';
      progress.completedAt = new Date().toISOString();
      challenge.completedCount++;

      // Add reward XP
      for (const reward of challenge.rewards) {
        if (reward.type === 'xp') {
          totalXP += reward.amount || 0;
        }
      }
    }

    return { completed: allCompleted, objectivesCompleted, totalXP };
  }

  /**
   * Claim challenge rewards
   */
  claimRewards(userId: string, challengeId: string): {
    success: boolean;
    rewards?: ChallengeReward[];
    error?: string;
  } {
    const challenge = this.challenges.get(challengeId);
    if (!challenge) return { success: false, error: 'Challenge not found' };

    const progress = this.userProgress.get(userId)?.get(challengeId);
    if (!progress) return { success: false, error: 'Not started' };
    if (progress.status !== 'completed') return { success: false, error: 'Not completed' };
    if (progress.rewardsClaimed) return { success: false, error: 'Already claimed' };

    progress.rewardsClaimed = true;
    return { success: true, rewards: challenge.rewards };
  }

  /**
   * Generate a new daily challenge
   */
  generateDailyChallenge(templateId?: string): Challenge {
    const template = templateId
      ? this.challengeTemplates.get(templateId)
      : this.getRandomTemplate('daily');

    if (!template) {
      throw new Error('No template found');
    }

    const id = `daily-${Date.now()}`;
    const challenge: Challenge = {
      id,
      name: template.name || `Daily Challenge ${new Date().toLocaleDateString()}`,
      description: template.description || 'Complete this daily challenge!',
      type: template.type || 'daily',
      difficulty: template.difficulty || 'easy',
      category: template.category || 'engagement',
      objectives: template.objectives || [],
      rewards: template.rewards || [],
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + (template.duration || 24) * 60 * 60 * 1000).toISOString(),
      duration: template.duration || 24,
      active: true,
      completedCount: 0,
      participantCount: 0,
      tags: template.tags || ['daily'],
    };

    this.challenges.set(id, challenge);
    return challenge;
  }

  /**
   * Get a random template by type
   */
  private getRandomTemplate(type: ChallengeType): Partial<Challenge> | undefined {
    const templates = Array.from(this.challengeTemplates.values()).filter(t => t.type === type);
    if (templates.length === 0) return undefined;

    return templates[Math.floor(Math.random() * templates.length)];
  }

  /**
   * Refresh daily challenges
   */
  refreshDailyChallenges(): Challenge[] {
    // Remove expired daily challenges
    const now = new Date();
    const expired: string[] = [];

    for (const [id, challenge] of this.challenges) {
      if (challenge.type === 'daily' && new Date(challenge.endTime) < now) {
        expired.push(id);
      }
    }

    for (const id of expired) {
      this.challenges.delete(id);
    }

    // Generate new daily challenges
    const newChallenges: Challenge[] = [];
    const dailyCount = 3;

    for (let i = 0; i < dailyCount; i++) {
      const challenge = this.generateDailyChallenge();
      newChallenges.push(challenge);
    }

    return newChallenges;
  }

  /**
   * Refresh weekly challenges
   */
  refreshWeeklyChallenges(): Challenge[] {
    const now = new Date();
    const expired: string[] = [];

    for (const [id, challenge] of this.challenges) {
      if (challenge.type === 'weekly' && new Date(challenge.endTime) < now) {
        expired.push(id);
      }
    }

    for (const id of expired) {
      this.challenges.delete(id);
    }

    // Add new weekly challenges
    const newChallenges = [...WEEKLY_CHALLENGES].map(c => ({
      ...c,
      id: `weekly-${Date.now()}-${c.id}`,
      startTime: now.toISOString(),
      endTime: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    }));

    for (const challenge of newChallenges) {
      this.challenges.set(challenge.id, challenge);
    }

    return newChallenges;
  }

  /**
   * Get challenge completion stats
   */
  getChallengeStats(challengeId: string): {
    totalParticipants: number;
    completed: number;
    completionRate: number;
    averageProgress: number;
  } | undefined {
    const challenge = this.challenges.get(challengeId);
    if (!challenge) return undefined;

    let totalProgress = 0;
    let participantCount = 0;

    for (const [_, userProgressMap] of this.userProgress) {
      const progress = userProgressMap.get(challengeId);
      if (progress) {
        participantCount++;
        const completedObjectives = Object.values(progress.objectives).filter(v => v).length;
        totalProgress += completedObjectives;
      }
    }

    return {
      totalParticipants: challenge.participantCount,
      completed: challenge.completedCount,
      completionRate: challenge.participantCount > 0
        ? Math.round((challenge.completedCount / challenge.participantCount) * 100)
        : 0,
      averageProgress: participantCount > 0
        ? Math.round(totalProgress / participantCount)
        : 0,
    };
  }

  /**
   * Get available challenges for a user
   */
  getAvailableChallenges(
    userId: string,
    type?: ChallengeType
  ): Challenge[] {
    const userMap = this.userProgress.get(userId) || new Map();
    const available: Challenge[] = [];

    for (const challenge of this.challenges.values()) {
      if (type && challenge.type !== type) continue;
      if (!challenge.active) continue;
      if (new Date(challenge.endTime) < new Date()) continue;

      const progress = userMap.get(challenge.id);
      if (!progress || progress.status === 'not-started') {
        available.push(challenge);
      }
    }

    return available;
  }

  /**
   * Get in-progress challenges for a user
   */
  getInProgressChallenges(userId: string): Challenge[] {
    const userMap = this.userProgress.get(userId) || new Map();
    const inProgress: Challenge[] = [];

    for (const [challengeId, progress] of userMap) {
      if (progress.status === 'in-progress') {
        const challenge = this.challenges.get(challengeId);
        if (challenge && challenge.active && new Date(challenge.endTime) > new Date()) {
          inProgress.push(challenge);
        }
      }
    }

    return inProgress;
  }

  /**
   * Get completed challenges for a user
   */
  getCompletedChallenges(userId: string): Challenge[] {
    const userMap = this.userProgress.get(userId) || new Map();
    const completed: Challenge[] = [];

    for (const [challengeId, progress] of userMap) {
      if (progress.status === 'completed') {
        const challenge = this.challenges.get(challengeId);
        if (challenge) {
          completed.push(challenge);
        }
      }
    }

    return completed;
  }

  /**
   * Reset user's challenge progress (for testing)
   */
  resetUserProgress(userId: string): void {
    this.userProgress.delete(userId);
  }

  /**
   * Clean up expired challenges
   */
  cleanupExpiredChallenges(): void {
    const now = new Date();

    for (const [id, challenge] of this.challenges) {
      if (new Date(challenge.endTime) < now) {
        challenge.active = false;
      }
    }
  }
}

// ============================================================================
// CHALLENGE GENERATORS
// ============================================================================

export interface ChallengeGenerator {
  type: ChallengeType;
  generate: (seed: number) => Challenge;
}

export const CHALLENGE_GENERATORS: ChallengeGenerator[] = [
  {
    type: 'daily',
    generate: (seed) => {
      const templates = [
        {
          name: 'Speed Learner',
          description: 'Complete a tutorial in under 10 minutes',
          objectives: [{ id: 'obj-1', description: 'Fast tutorial', type: 'tutorials_completed' as const, target: 1, current: 0, xp: 50 }],
        },
        {
          name: 'Puzzle Champion',
          description: 'Get a perfect score on any puzzle',
          objectives: [{ id: 'obj-1', description: 'Perfect score', type: 'perfect_scores' as const, target: 1, current: 0, xp: 75 }],
        },
      ];

      const template = templates[seed % templates.length];

      return {
        id: `daily-${Date.now()}-${seed}`,
        name: template.name,
        description: template.description,
        type: 'daily',
        difficulty: 'medium',
        category: 'engagement',
        objectives: template.objectives,
        rewards: [
          { type: 'xp', amount: 100, name: 'Daily XP' },
          { type: 'currency', amount: 50, name: 'Copper', description: '50 Copper' },
        ],
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        duration: 24,
        active: true,
        completedCount: 0,
        participantCount: 0,
        tags: ['daily'],
      };
    },
  },
];

/**
 * Generate daily challenges for a date
 */
export function generateDailyChallengesForDate(date: Date): Challenge[] {
  const challenges: Challenge[] = [];
  const seed = date.getDate() + date.getMonth() * 31;

  for (const generator of CHALLENGE_GENERATORS) {
    if (generator.type === 'daily') {
      challenges.push(generator.generate(seed));
    }
  }

  return challenges;
}

/**
 * Get challenge difficulty info
 */
export function getDifficultyInfo(difficulty: ChallengeDifficulty): {
  name: string;
  color: string;
  xpMultiplier: number;
  icon: string;
} {
  const info = {
    easy: { name: 'Easy', color: '#10B981', xpMultiplier: 1, icon: 'fa-leaf' },
    medium: { name: 'Medium', color: '#F59E0B', xpMultiplier: 1.5, icon: 'fa-fire' },
    hard: { name: 'Hard', color: '#EF4444', xpMultiplier: 2, icon: 'fa-skull' },
    extreme: { name: 'Extreme', color: '#8B5CF6', xpMultiplier: 3, icon: 'fa-dragon' },
  };

  return info[difficulty];
}
