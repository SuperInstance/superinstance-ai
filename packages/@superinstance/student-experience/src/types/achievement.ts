/**
 * Achievement System Types
 *
 * Defines the structure for badges, achievements, and recognition systems
 * that motivate and celebrate student progress.
 */

/**
 * Achievement rarity levels
 */
export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

/**
 * Achievement categories for organization
 */
export type AchievementCategory =
  | 'skills'        // Technical capabilities
  | 'creativity'    // Original thinking and design
  | 'persistence'   // Effort and resilience
  | 'community'     // Social contributions
  | 'mastery';      // Advanced accomplishments

/**
 * Celebration types for achievements
 */
export type CelebrationType =
  | 'confetti-explosion'
  | 'fireworks'
  | 'spotlight'
  | 'parade'
  | 'triumphant-fanfare'
  | 'subtle-glow';

/**
 * Achievement condition types
 */
export interface AchievementCondition {
  type: 'simulation' | 'creation' | 'challenge' | 'social' | 'time' | 'custom';
  action: string;
  count: number;
  context?: Record<string, unknown>;
}

/**
 * Badge definition
 */
export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  category: AchievementCategory;
  requirement: AchievementCondition;
  celebration: CelebrationType;
  points: number;
  unlocked?: boolean;
  unlockedAt?: Date;
}

/**
 * Achievement progress tracking
 */
export interface AchievementProgress {
  badgeId: string;
  current: number;
  target: number;
  percentage: number;
  nextMilestone?: string;
}

/**
 * Student's achievement collection
 */
export interface AchievementCollection {
  badges: Badge[];
  totalPoints: number;
  currentStreak: number;
  longestStreak: number;
  rarestBadge?: Badge;
  recentAchievements: Badge[];
}

/**
 * Skill badges (25+ total)
 */
export const SKILL_BADGES: Partial<Badge>[] = [
  {
    id: 'first-movement',
    name: 'Movement Master',
    description: 'Made your robot move for the first time',
    icon: '🚀',
    rarity: 'common',
    category: 'skills',
    points: 10,
  },
  {
    id: 'sensor-scout',
    name: 'Sensor Scout',
    description: 'Used your first sensor to detect the world',
    icon: '👁️',
    rarity: 'common',
    category: 'skills',
    points: 15,
  },
  {
    id: 'loop-master',
    name: 'Loop Master',
    description: 'Used loops to repeat actions efficiently',
    icon: '🔄',
    rarity: 'rare',
    category: 'skills',
    points: 25,
  },
  {
    id: 'variable-virtuoso',
    name: 'Variable Virtuoso',
    description: 'Mastered variables to store and use data',
    icon: '📦',
    rarity: 'rare',
    category: 'skills',
    points: 30,
  },
  {
    id: 'algorithm-artist',
    name: 'Algorithm Artist',
    description: 'Created an elegant algorithm to solve a problem',
    icon: '🎨',
    rarity: 'epic',
    category: 'skills',
    points: 50,
  },
];

/**
 * Creativity badges (15+ total)
 */
export const CREATIVITY_BADGES: Partial<Badge>[] = [
  {
    id: 'unique-design',
    name: 'Unique Design',
    description: 'Created a robot design unlike any other',
    icon: '✨',
    rarity: 'rare',
    category: 'creativity',
    points: 35,
  },
  {
    id: 'outside-box',
    name: 'Outside the Box',
    description: 'Solved a challenge in an unexpected way',
    icon: '📦',
    rarity: 'epic',
    category: 'creativity',
    points: 45,
  },
  {
    id: 'artistic-vision',
    name: 'Artistic Vision',
    description: 'Created a robot that\'s a work of art',
    icon: '🖼️',
    rarity: 'epic',
    category: 'creativity',
    points: 40,
  },
];

/**
 * Persistence badges (10+ total)
 */
export const PERSISTENCE_BADGES: Partial<Badge>[] = [
  {
    id: 'bug-hunter',
    name: 'Bug Hunter',
    description: 'Found and fixed 5 bugs in your code',
    icon: '🔍',
    rarity: 'common',
    category: 'persistence',
    points: 20,
  },
  {
    id: 'try-try-again',
    name: 'Try Try Again',
    description: 'Attempted a challenge 10 times before succeeding',
    icon: '💪',
    rarity: 'rare',
    category: 'persistence',
    points: 30,
  },
  {
    id: 'never-give-up',
    name: 'Never Give Up',
    description: 'Spent over an hour on a single challenge',
    icon: '⏰',
    rarity: 'epic',
    category: 'persistence',
    points: 50,
  },
];

/**
 * Community badges (10+ total)
 */
export const COMMUNITY_BADGES: Partial<Badge>[] = [
  {
    id: 'helpful-peer',
    name: 'Helpful Peer',
    description: 'Helped 3 other students with their robots',
    icon: '🤝',
    rarity: 'common',
    category: 'community',
    points: 25,
  },
  {
    id: 'inspiring-creator',
    name: 'Inspiring Creator',
    description: 'Your creation was remixed by 5 others',
    icon: '💡',
    rarity: 'rare',
    category: 'community',
    points: 35,
  },
  {
    id: 'mentor',
    name: 'Mentor',
    description: 'Created a tutorial that helped 10+ students',
    icon: '📚',
    rarity: 'epic',
    category: 'community',
    points: 60,
  },
];

/**
 * Mastery badges (5+ total)
 */
export const MASTERY_BADGES: Partial<Badge>[] = [
  {
    id: 'speed-demon',
    name: 'Speed Demon',
    description: 'Created the fastest robot in a competition',
    icon: '⚡',
    rarity: 'legendary',
    category: 'mastery',
    points: 100,
  },
  {
    id: 'robot-architect',
    name: 'Robot Architect',
    description: 'Designed and built 10 unique, working robots',
    icon: '🏗️',
    rarity: 'legendary',
    category: 'mastery',
    points: 100,
  },
  {
    id: 'grand-master',
    name: 'Grand Master',
    description: 'Completed all challenges at all difficulty levels',
    icon: '🏆',
    rarity: 'legendary',
    category: 'mastery',
    points: 150,
  },
];
