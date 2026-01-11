/**
 * Achievement System
 *
 * Manages achievement definitions, tracking, and unlocking.
 * Supports multiple categories, tiers, and prerequisite chains.
 */

import type {
  Achievement,
  AchievementProgress,
  AchievementRequirement,
  UserStats,
  GamificationEvent,
} from './types';

// ============================================================================
// ACHIEVEMENT DEFINITIONS
// ============================================================================

export const ACHIEVEMENT_DEFINITIONS: Record<string, Achievement> = {
  // ===== COGNITIVE MILL ACHIEVEMENTS =====
  'first-steps': {
    id: 'first-steps',
    name: 'First Steps',
    description: 'Complete your first Cognitive Mill tutorial',
    category: 'cognitive-mill',
    tier: 'bronze',
    xpReward: 50,
    icon: 'fa-shoe-prints',
    requirements: [
      { type: 'tutorials_completed', target: 1, description: 'Complete 1 tutorial' }
    ]
  },
  'neural-explorer': {
    id: 'neural-explorer',
    name: 'Neural Explorer',
    description: 'Complete 5 Cognitive Mill tutorials',
    category: 'cognitive-mill',
    tier: 'bronze',
    xpReward: 100,
    icon: 'fa-brain',
    requirements: [
      { type: 'tutorials_completed', target: 5, description: 'Complete 5 tutorials' }
    ],
    prerequisite: ['first-steps']
  },
  'attention-master': {
    id: 'attention-master',
    name: 'Attention Master',
    description: 'Analyze 50 attention patterns in the visualizer',
    category: 'cognitive-mill',
    tier: 'silver',
    xpReward: 200,
    icon: 'fa-eye',
    requirements: [
      { type: 'custom', target: 50, description: 'Analyze 50 attention patterns' }
    ],
    prerequisite: ['neural-explorer']
  },
  'token-whisperer': {
    id: 'token-whisperer',
    name: 'Token Whisperer',
    description: 'Understand 100 token flow sequences',
    category: 'cognitive-mill',
    tier: 'gold',
    xpReward: 350,
    icon: 'fa-stream',
    requirements: [
      { type: 'custom', target: 100, description: 'View 100 token flows' }
    ]
  },
  'cognitive-architect': {
    id: 'cognitive-architect',
    name: 'Cognitive Architect',
    description: 'Master the Cognitive Mill with 200 total interactions',
    category: 'cognitive-mill',
    tier: 'platinum',
    xpReward: 500,
    icon: 'fa-dungeon',
    requirements: [
      { type: 'custom', target: 200, description: '200 Cognitive Mill interactions' }
    ],
    prerequisite: ['attention-master', 'token-whisperer']
  },

  // ===== INTELLIGENCE RANCH ACHIEVEMENTS =====
  'ranch-hand': {
    id: 'ranch-hand',
    name: 'Ranch Hand',
    description: 'Train your first AI agent',
    category: 'intelligence-ranch',
    tier: 'bronze',
    xpReward: 75,
    icon: 'fa-hat-cowboy',
    requirements: [
      { type: 'agents_trained', target: 1, description: 'Train 1 agent' }
    ]
  },
  'agent-wrangler': {
    id: 'agent-wrangler',
    name: 'Agent Wrangler',
    description: 'Train 10 different agents',
    category: 'intelligence-ranch',
    tier: 'silver',
    xpReward: 150,
    icon: 'fa-horse',
    requirements: [
      { type: 'agents_trained', target: 10, description: 'Train 10 agents' }
    ],
    prerequisite: ['ranch-hand']
  },
  'skill-tree-gardener': {
    id: 'skill-tree-gardener',
    name: 'Skill Tree Gardener',
    description: 'Unlock 50 skill nodes across all agents',
    category: 'intelligence-ranch',
    tier: 'gold',
    xpReward: 300,
    icon: 'fa-tree',
    requirements: [
      { type: 'custom', target: 50, description: 'Unlock 50 skill nodes' }
    ]
  },
  'ranch-owner': {
    id: 'ranch-owner',
    name: 'Ranch Owner',
    description: 'Train 50 agents and max out 5 skill trees',
    category: 'intelligence-ranch',
    tier: 'platinum',
    xpReward: 600,
    icon: 'fa-chess-rook',
    requirements: [
      { type: 'agents_trained', target: 50, description: 'Train 50 agents' },
      { type: 'custom', target: 5, description: 'Max out 5 skill trees' }
    ]
  },
  'ai-breeder': {
    id: 'ai-breeder',
    name: 'AI Breeder',
    description: 'Create an agent with all legendary traits',
    category: 'intelligence-ranch',
    tier: 'diamond',
    xpReward: 1000,
    icon: 'fa-dna',
    requirements: [
      { type: 'custom', target: 1, description: 'Create a legendary agent' }
    ],
    hidden: true
  },

  // ===== SITKA SOUND ACHIEVEMENTS =====
  'first-flock': {
    id: 'first-flock',
    name: 'First Flock',
    description: 'Run your first boids simulation',
    category: 'sitka-sound',
    tier: 'bronze',
    xpReward: 50,
    icon: 'fa-dove',
    requirements: [
      { type: 'simulations_run', target: 1, description: 'Run 1 simulation' }
    ]
  },
  'ecosystem-builder': {
    id: 'ecosystem-builder',
    name: 'Ecosystem Builder',
    description: 'Create a simulation with 5 agent types',
    category: 'sitka-sound',
    tier: 'silver',
    xpReward: 175,
    icon: 'fa-project-diagram',
    requirements: [
      { type: 'custom', target: 5, description: '5 agent types in simulation' }
    ],
    prerequisite: ['first-flock']
  },
  'game-theorist': {
    id: 'game-theorist',
    name: 'Game Theorist',
    description: 'Demonstrate Nash equilibrium in a simulation',
    category: 'sitka-sound',
    tier: 'gold',
    xpReward: 350,
    icon: 'fa-balance-scale',
    requirements: [
      { type: 'custom', target: 1, description: 'Find Nash equilibrium' }
    ]
  },
  'harmonious-bay': {
    id: 'harmonious-bay',
    name: 'Harmonious Bay',
    description: 'Achieve perfect stability in a 100+ agent simulation',
    category: 'sitka-sound',
    tier: 'platinum',
    xpReward: 500,
    icon: 'fa-water',
    requirements: [
      { type: 'custom', target: 100, description: '100+ stable agents' }
    ]
  },

  // ===== PUZZLE/CREATION ACHIEVEMENTS =====
  'puzzle-solver': {
    id: 'puzzle-solver',
    name: 'Puzzle Solver',
    description: 'Solve your first puzzle',
    category: 'explorer',
    tier: 'bronze',
    xpReward: 50,
    icon: 'fa-puzzle-piece',
    requirements: [
      { type: 'puzzles_solved', target: 1, description: 'Solve 1 puzzle' }
    ]
  },
  'puzzle-master': {
    id: 'puzzle-master',
    name: 'Puzzle Master',
    description: 'Solve 50 puzzles',
    category: 'explorer',
    tier: 'gold',
    xpReward: 300,
    icon: 'fa-puzzle-piece',
    requirements: [
      { type: 'puzzles_solved', target: 50, description: 'Solve 50 puzzles' }
    ],
    prerequisite: ['puzzle-solver']
  },
  'perfect-score': {
    id: 'perfect-score',
    name: 'Perfect Score',
    description: 'Achieve a perfect score on any puzzle',
    category: 'mastery',
    tier: 'silver',
    xpReward: 150,
    icon: 'fa-star',
    requirements: [
      { type: 'perfect_scores', target: 1, description: '1 perfect score' }
    ]
  },
  'perfectionist': {
    id: 'perfectionist',
    name: 'Perfectionist',
    description: 'Achieve 10 perfect scores',
    category: 'mastery',
    tier: 'platinum',
    xpReward: 500,
    icon: 'fa-trophy',
    requirements: [
      { type: 'perfect_scores', target: 10, description: '10 perfect scores' }
    ],
    prerequisite: ['perfect-score']
  },

  // ===== CREATOR ACHIEVEMENTS =====
  'first-creation': {
    id: 'first-creation',
    name: 'First Creation',
    description: 'Create and share your first puzzle',
    category: 'creator',
    tier: 'bronze',
    xpReward: 75,
    icon: 'fa-hammer',
    requirements: [
      { type: 'puzzles_created', target: 1, description: 'Create 1 puzzle' }
    ]
  },
  'community-builder': {
    id: 'community-builder',
    name: 'Community Builder',
    description: 'Share 10 creations to the Bazaar',
    category: 'creator',
    tier: 'silver',
    xpReward: 200,
    icon: 'fa-users',
    requirements: [
      { type: 'puzzles_created', target: 10, description: 'Create 10 puzzles' }
    ],
    prerequisite: ['first-creation']
  },
  'viral-creator': {
    id: 'viral-creator',
    name: 'Viral Creator',
    description: 'Have your creation forked 25 times',
    category: 'creator',
    tier: 'gold',
    xpReward: 400,
    icon: 'fa-fire',
    requirements: [
      { type: 'community_shares', target: 25, description: '25 forks of your work' }
    ]
  },

  // ===== SOCIAL ACHIEVEMENTS =====
  'helper': {
    id: 'helper',
    name: 'Helper',
    description: 'Help another learner 10 times',
    category: 'social',
    tier: 'bronze',
    xpReward: 100,
    icon: 'fa-hand-holding-heart',
    requirements: [
      { type: 'help_provided', target: 10, description: 'Help 10 times' }
    ]
  },
  'mentor': {
    id: 'mentor',
    name: 'Mentor',
    description: 'Help 100 other learners',
    category: 'social',
    tier: 'gold',
    xpReward: 400,
    icon: 'fa-user-graduate',
    requirements: [
      { type: 'help_provided', target: 100, description: 'Help 100 times' }
    ],
    prerequisite: ['helper']
  },
  'community-star': {
    id: 'community-star',
    name: 'Community Star',
    description: 'Receive 100 likes on your shared creations',
    category: 'social',
    tier: 'platinum',
    xpReward: 500,
    icon: 'fa-star-half-alt',
    requirements: [
      { type: 'community_shares', target: 100, description: '100 likes received' }
    ]
  },

  // ===== STREAK ACHIEVEMENTS =====
  'dedicated-learner': {
    id: 'dedicated-learner',
    name: 'Dedicated Learner',
    description: 'Maintain a 7-day learning streak',
    category: 'explorer',
    tier: 'bronze',
    xpReward: 100,
    icon: 'fa-calendar-check',
    requirements: [
      { type: 'streak_days', target: 7, description: '7 day streak' }
    ]
  },
  'month-warrior': {
    id: 'month-warrior',
    name: 'Month Warrior',
    description: 'Maintain a 30-day learning streak',
    category: 'explorer',
    tier: 'silver',
    xpReward: 250,
    icon: 'fa-calendar-alt',
    requirements: [
      { type: 'streak_days', target: 30, description: '30 day streak' }
    ],
    prerequisite: ['dedicated-learner']
  },
  'hundred-day-club': {
    id: 'hundred-day-club',
    name: 'Hundred Day Club',
    description: 'Maintain a 100-day learning streak',
    category: 'explorer',
    tier: 'gold',
    xpReward: 500,
    icon: 'fa-calendar-week',
    requirements: [
      { type: 'streak_days', target: 100, description: '100 day streak' }
    ],
    prerequisite: ['month-warrior']
  },
  'unbreakable': {
    id: 'unbreakable',
    name: 'Unbreakable',
    description: 'Maintain a 365-day learning streak',
    category: 'explorer',
    tier: 'diamond',
    xpReward: 2000,
    icon: 'fa-infinity',
    requirements: [
      { type: 'streak_days', target: 365, description: '365 day streak' }
    ],
    prerequisite: ['hundred-day-club']
  },

  // ===== LEVEL ACHIEVEMENTS =====
  'rising-star': {
    id: 'rising-star',
    name: 'Rising Star',
    description: 'Reach level 5',
    category: 'mastery',
    tier: 'bronze',
    xpReward: 100,
    icon: 'fa-arrow-up',
    requirements: [
      { type: 'level_reached', target: 5, description: 'Reach level 5' }
    ]
  },
  'seasoned-learner': {
    id: 'seasoned-learner',
    name: 'Seasoned Learner',
    description: 'Reach level 25',
    category: 'mastery',
    tier: 'silver',
    xpReward: 250,
    icon: 'fa-graduation-cap',
    requirements: [
      { type: 'level_reached', target: 25, description: 'Reach level 25' }
    ],
    prerequisite: ['rising-star']
  },
  'master-learner': {
    id: 'master-learner',
    name: 'Master Learner',
    description: 'Reach level 50',
    category: 'mastery',
    tier: 'gold',
    xpReward: 500,
    icon: 'fa-award',
    requirements: [
      { type: 'level_reached', target: 50, description: 'Reach level 50' }
    ],
    prerequisite: ['seasoned-learner']
  },
  'grandmaster': {
    id: 'grandmaster',
    name: 'Grandmaster',
    description: 'Reach level 100',
    category: 'mastery',
    tier: 'platinum',
    xpReward: 1000,
    icon: 'fa-crown',
    requirements: [
      { type: 'level_reached', target: 100, description: 'Reach level 100' }
    ],
    prerequisite: ['master-learner']
  },
  'legend': {
    id: 'legend',
    name: 'Legend',
    description: 'Reach level 200',
    category: 'mastery',
    tier: 'diamond',
    xpReward: 5000,
    icon: 'fa-chess-king',
    requirements: [
      { type: 'level_reached', target: 200, description: 'Reach level 200' }
    ],
    prerequisite: ['grandmaster']
  },

  // ===== SESSION ACHIEVEMENTS =====
  'quick-learner': {
    id: 'quick-learner',
    name: 'Quick Learner',
    description: 'Complete 10 learning sessions',
    category: 'explorer',
    tier: 'bronze',
    xpReward: 75,
    icon: 'fa-bolt',
    requirements: [
      { type: 'sessions_completed', target: 10, description: 'Complete 10 sessions' }
    ]
  },
  'dedicated-student': {
    id: 'dedicated-student',
    name: 'Dedicated Student',
    description: 'Complete 100 learning sessions',
    category: 'explorer',
    tier: 'silver',
    xpReward: 200,
    icon: 'fa-book-open',
    requirements: [
      { type: 'sessions_completed', target: 100, description: 'Complete 100 sessions' }
    ],
    prerequisite: ['quick-learner']
  },
  'lifetime-learner': {
    id: 'lifetime-learner',
    name: 'Lifetime Learner',
    description: 'Complete 1,000 learning sessions',
    category: 'explorer',
    tier: 'platinum',
    xpReward: 1000,
    icon: 'fa-infinity',
    requirements: [
      { type: 'sessions_completed', target: 1000, description: 'Complete 1,000 sessions' }
    ],
    prerequisite: ['dedicated-student']
  },

  // ===== TIME ACHIEVEMENTS =====
  'time-investment': {
    id: 'time-investment',
    name: 'Time Investment',
    description: 'Spend 60 minutes learning',
    category: 'explorer',
    tier: 'bronze',
    xpReward: 50,
    icon: 'fa-clock',
    requirements: [
      { type: 'total_minutes', target: 60, description: 'Learn for 60 minutes' }
    ]
  },
  'deep-focus': {
    id: 'deep-focus',
    name: 'Deep Focus',
    description: 'Spend 10 hours in focused learning',
    category: 'explorer',
    tier: 'silver',
    xpReward: 175,
    icon: 'fa-brain',
    requirements: [
      { type: 'total_minutes', target: 600, description: 'Learn for 10 hours' }
    ],
    prerequisite: ['time-investment']
  },
  'scholar': {
    id: 'scholar',
    name: 'Scholar',
    description: 'Spend 100 hours learning',
    category: 'explorer',
    tier: 'gold',
    xpReward: 400,
    icon: 'fa-user-graduate',
    requirements: [
      { type: 'total_minutes', target: 6000, description: 'Learn for 100 hours' }
    ],
    prerequisite: ['deep-focus']
  },
  'sage': {
    id: 'sage',
    name: 'Sage',
    description: 'Spend 1,000 hours in the Cognitive Mill',
    category: 'explorer',
    tier: 'diamond',
    xpReward: 2000,
    icon: 'fa-scroll',
    requirements: [
      { type: 'total_minutes', target: 60000, description: 'Learn for 1,000 hours' }
    ],
    prerequisite: ['scholar']
  },

  // ===== HIDDEN ACHIEVEMENTS =====
  'easter-egg-hunter': {
    id: 'easter-egg-hunter',
    name: 'Easter Egg Hunter',
    description: 'Discover a secret in the simulation',
    category: 'explorer',
    tier: 'rare',
    xpReward: 200,
    icon: 'fa-egg',
    requirements: [
      { type: 'custom', target: 1, description: 'Find a secret' }
    ],
    hidden: true
  },
  'quantum-leap': {
    id: 'quantum-leap',
    name: 'Quantum Leap',
    description: 'Skip 5 levels at once through a bonus',
    category: 'mastery',
    tier: 'legendary',
    xpReward: 1000,
    icon: 'fa-atom',
    requirements: [
      { type: 'custom', target: 1, description: 'Skip 5 levels' }
    ],
    hidden: true
  },
  'first-of-many': {
    id: 'first-of-many',
    name: 'First of Many',
    description: 'Be the first to complete a new challenge',
    category: 'social',
    tier: 'legendary',
    xpReward: 1500,
    icon: 'fa-flag-checkered',
    requirements: [
      { type: 'custom', target: 1, description: 'Be first to complete' }
    ],
    hidden: true
  },
};

// ============================================================================
// ACHIEVEMENT TIER CONFIG
// ============================================================================

export const ACHIEVEMENT_TIER_CONFIG = {
  bronze: { xp: 50, color: '#CD7F32', icon: 'fa-medal' },
  silver: { xp: 150, color: '#C0C0C0', icon: 'fa-medal' },
  gold: { xp: 300, color: '#FFD700', icon: 'fa-medal' },
  platinum: { xp: 500, color: '#E5E4E2', icon: 'fa-gem' },
  diamond: { xp: 1000, color: '#B9F2FF', icon: 'fa-gem' },
} as const;

// ============================================================================
// ACHIEVEMENT SYSTEM CLASS
// ============================================================================

export class AchievementSystem {
  private achievements: Map<string, Achievement>;
  private userProgress: Map<string, Map<string, AchievementProgress>>;

  constructor() {
    this.achievements = new Map(
      Object.entries(ACHIEVEMENT_DEFINITIONS)
    );
    this.userProgress = new Map();
  }

  /**
   * Get all achievements (optionally filtered)
   */
  getAchievements(filter?: {
    category?: string;
    tier?: string;
    hidden?: boolean;
  }): Achievement[] {
    let achievements = Array.from(this.achievements.values());

    if (filter?.category) {
      achievements = achievements.filter(a => a.category === filter.category);
    }
    if (filter?.tier) {
      achievements = achievements.filter(a => a.tier === filter.tier);
    }
    if (filter?.hidden !== undefined) {
      achievements = achievements.filter(a => a.hidden === filter.hidden);
    }

    return achievements.sort((a, b) => {
      const tierOrder = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
      return tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier);
    });
  }

  /**
   * Get a specific achievement by ID
   */
  getAchievement(id: string): Achievement | undefined {
    return this.achievements.get(id);
  }

  /**
   * Get user progress on all achievements
   */
  getUserProgress(userId: string): AchievementProgress[] {
    const userMap = this.userProgress.get(userId);
    if (!userMap) {
      return this.initializeUserProgress(userId);
    }
    return Array.from(userMap.values());
  }

  /**
   * Get progress on a specific achievement
   */
  getAchievementProgress(
    userId: string,
    achievementId: string
  ): AchievementProgress | undefined {
    const userMap = this.userProgress.get(userId);
    return userMap?.get(achievementId);
  }

  /**
   * Update progress based on user stats
   */
  updateProgress(
    userId: string,
    stats: UserStats,
    customProgress?: Record<string, number>
  ): Achievement[] {
    const unlocked: Achievement[] = [];
    const userMap = this.userProgress.get(userId) ||
      this.initializeUserProgressMap(userId);

    for (const achievement of this.achievements.values()) {
      const progress = userMap.get(achievement.id)!;

      if (progress.status === 'completed') continue;

      const { completed, newProgress } = this.checkRequirements(
        achievement,
        stats,
        customProgress
      );

      Object.assign(progress.progress, newProgress);

      if (completed && this.checkPrerequisites(userId, achievement)) {
        progress.status = 'completed';
        progress.completedAt = new Date().toISOString();
        progress.unlockedAt = new Date().toISOString();
        unlocked.push(achievement);
      } else if (Object.values(newProgress).some(v => v > 0)) {
        progress.status = 'in-progress';
      }
    }

    return unlocked;
  }

  /**
   * Check if achievement requirements are met
   */
  private checkRequirements(
    achievement: Achievement,
    stats: UserStats,
    customProgress?: Record<string, number>
  ): { completed: boolean; newProgress: Record<string, number> } {
    const newProgress: Record<string, number> = {};
    let allCompleted = true;

    for (const req of achievement.requirements) {
      let currentValue = 0;

      switch (req.type) {
        case 'sessions_completed':
          currentValue = stats.totalSessions;
          break;
        case 'total_minutes':
          currentValue = stats.totalSessionMinutes;
          break;
        case 'puzzles_solved':
          currentValue = stats.puzzlesCompleted;
          break;
        case 'puzzles_created':
          currentValue = stats.puzzlesCreated;
          break;
        case 'perfect_scores':
          currentValue = stats.perfectScores;
          break;
        case 'streak_days':
          // This will be handled by the streak tracker
          currentValue = 0;
          break;
        case 'level_reached':
          // This will be handled by the leveling system
          currentValue = 0;
          break;
        case 'agents_trained':
          currentValue = stats.agentsTrained;
          break;
        case 'simulations_run':
          currentValue = stats.simulationsRun;
          break;
        case 'community_shares':
          currentValue = stats.communityContributions;
          break;
        case 'help_provided':
          currentValue = stats.helpProvided;
          break;
        case 'tutorials_completed':
          currentValue = stats.tutorialsCompleted;
          break;
        case 'custom':
          currentValue = customProgress?.[achievement.id] || 0;
          break;
        default:
          currentValue = 0;
      }

      newProgress[req.type] = currentValue;

      if (currentValue < req.target) {
        allCompleted = false;
      }
    }

    return { completed: allCompleted, newProgress };
  }

  /**
   * Check if all prerequisites are met
   */
  private checkPrerequisites(
    userId: string,
    achievement: Achievement
  ): boolean {
    if (!achievement.prerequisite || achievement.prerequisite.length === 0) {
      return true;
    }

    const userMap = this.userProgress.get(userId);
    if (!userMap) return false;

    return achievement.prerequisite.every(prereqId => {
      const prereqProgress = userMap.get(prereqId);
      return prereqProgress?.status === 'completed';
    });
  }

  /**
   * Initialize progress for a new user
   */
  private initializeUserProgress(userId: string): AchievementProgress[] {
    const progressMap = this.initializeUserProgressMap(userId);
    return Array.from(progressMap.values());
  }

  /**
   * Initialize progress map for a new user
   */
  private initializeUserProgressMap(userId: string): Map<string, AchievementProgress> {
    const progressMap = new Map<string, AchievementProgress>();

    for (const achievement of this.achievements.values()) {
      progressMap.set(achievement.id, {
        achievementId: achievement.id,
        status: 'locked',
        progress: {},
      });
    }

    this.userProgress.set(userId, progressMap);
    return progressMap;
  }

  /**
   * Get achievements by category
   */
  getByCategory(category: string): Achievement[] {
    return Array.from(this.achievements.values()).filter(
      a => a.category === category
    );
  }

  /**
   * Get achievements by tier
   */
  getByTier(tier: string): Achievement[] {
    return Array.from(this.achievements.values()).filter(
      a => a.tier === tier
    );
  }

  /**
   * Get completion percentage for a category
   */
  getCategoryCompletion(userId: string, category: string): {
    completed: number;
    total: number;
    percentage: number;
  } {
    const categoryAchievements = this.getByCategory(category);
    const userMap = this.userProgress.get(userId);

    if (!userMap) {
      return { completed: 0, total: categoryAchievements.length, percentage: 0 };
    }

    const completed = categoryAchievements.filter(a => {
      const progress = userMap.get(a.id);
      return progress?.status === 'completed';
    }).length;

    return {
      completed,
      total: categoryAchievements.length,
      percentage: Math.round((completed / categoryAchievements.length) * 100),
    };
  }

  /**
   * Get total achievement stats for a user
   */
  getUserStats(userId: string): {
    totalAchievements: number;
    unlockedAchievements: number;
    totalXP: number;
    earnedXP: number;
    completionPercentage: number;
    byTier: Record<string, number>;
    byCategory: Record<string, number>;
  } {
    const userMap = this.userProgress.get(userId);
    const allAchievements = Array.from(this.achievements.values());

    const stats = {
      totalAchievements: allAchievements.length,
      unlockedAchievements: 0,
      totalXP: 0,
      earnedXP: 0,
      completionPercentage: 0,
      byTier: {} as Record<string, number>,
      byCategory: {} as Record<string, number>,
    };

    for (const achievement of allAchievements) {
      stats.totalXP += achievement.xpReward;

      // Init tier counter
      stats.byTier[achievement.tier] = stats.byTier[achievement.tier] || 0;
      // Init category counter
      stats.byCategory[achievement.category] = stats.byCategory[achievement.category] || 0;

      const progress = userMap?.get(achievement.id);
      if (progress?.status === 'completed') {
        stats.unlockedAchievements++;
        stats.earnedXP += achievement.xpReward;
        stats.byTier[achievement.tier]++;
        stats.byCategory[achievement.category]++;
      }
    }

    stats.completionPercentage = Math.round(
      (stats.unlockedAchievements / stats.totalAchievements) * 100
    );

    return stats;
  }

  /**
   * Get next unlockable achievements (in progress or ready to unlock)
   */
  getNextUnlockable(userId: string, limit = 5): Achievement[] {
    const userMap = this.userProgress.get(userId);
    if (!userMap) return [];

    const unlockable: Array<{ achievement: Achievement; progress: number }> = [];

    for (const achievement of this.achievements.values()) {
      const progress = userMap.get(achievement.id);

      if (!progress || progress.status === 'completed') continue;

      // Check if prerequisites are met
      if (!this.checkPrerequisites(userId, achievement)) continue;

      // Calculate progress percentage
      const totalReqs = achievement.requirements.length;
      const completedReqs = achievement.requirements.filter(req => {
        const current = progress.progress[req.type] || 0;
        return current >= req.target;
      }).length;

      const progressPercent = Math.round((completedReqs / totalReqs) * 100);

      if (progressPercent > 0 || progress.status === 'in-progress') {
        unlockable.push({ achievement, progress: progressPercent });
      }
    }

    return unlockable
      .sort((a, b) => b.progress - a.progress)
      .slice(0, limit)
      .map(item => item.achievement);
  }

  /**
   * Reset user progress (for testing/debugging)
   */
  resetUserProgress(userId: string): void {
    this.userProgress.delete(userId);
  }

  /**
   * Export user progress as JSON
   */
  exportUserProgress(userId: string): string {
    const progress = this.getUserProgress(userId);
    return JSON.stringify(progress, null, 2);
  }

  /**
   * Import user progress from JSON
   */
  importUserProgress(userId: string, data: string): void {
    try {
      const progress: AchievementProgress[] = JSON.parse(data);
      const progressMap = new Map<string, AchievementProgress>();

      for (const p of progress) {
        progressMap.set(p.achievementId, p);
      }

      this.userProgress.set(userId, progressMap);
    } catch (e) {
      throw new Error('Invalid progress data');
    }
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Calculate achievement progress percentage
 */
export function calculateProgressPercentage(
  achievement: Achievement,
  progress: Record<string, number>
): number {
  if (achievement.requirements.length === 0) return 100;

  let totalPercentage = 0;

  for (const req of achievement.requirements) {
    const current = progress[req.type] || 0;
    const percentage = Math.min(100, (current / req.target) * 100);
    totalPercentage += percentage;
  }

  return Math.round(totalPercentage / achievement.requirements.length);
}

/**
 * Get achievements that can be tracked by a specific event type
 */
export function getAchievementsForEvent(
  eventType: string
): Achievement[] {
  const system = new AchievementSystem();
  return system.getAchievements().filter(a =>
    a.requirements.some(r => r.type === eventType)
  );
}

/**
 * Validate achievement definition
 */
export function validateAchievement(achievement: Achievement): boolean {
  if (!achievement.id || !achievement.name || !achievement.description) {
    return false;
  }

  if (!achievement.requirements || achievement.requirements.length === 0) {
    return false;
  }

  if (achievement.xpReward <= 0) {
    return false;
  }

  return true;
}
