/**
 * Badge System
 *
 * Manages badge definitions, collection, and display.
 * Badges are earned through achievements and special events.
 */

import type {
  Badge,
  BadgeCollection,
  BadgeRarity,
  BadgeCategory,
  DisplayCase,
  DisplayTheme,
  UserGamificationProfile,
} from './types';

// ============================================================================
// BADGE DEFINITIONS
// ============================================================================

export const BADGE_DEFINITIONS: Record<string, Badge> = {
  // ===== MILESTONE BADGES =====
  'early-adopter': {
    id: 'early-adopter',
    name: 'Early Adopter',
    description: 'Joined during the beta phase',
    longDescription: 'One of the pioneers who shaped StudyLoG.AI from the beginning.',
    category: 'milestone',
    rarity: 'legendary',
    icon: 'fa-rocket',
    flavorText: 'Here before the mill was even built.',
  },
  'first-week': {
    id: 'first-week',
    name: 'Week One Warrior',
    description: 'Active for 7 consecutive days',
    longDescription: 'Survived your first week of learning.',
    category: 'milestone',
    rarity: 'common',
    icon: 'fa-calendar-week',
    flavorText: 'The journey of a thousand miles begins with a single week.',
  },
  'first-month': {
    id: 'first-month',
    name: 'Monthly Member',
    description: 'Active for 30 days',
    longDescription: 'A full month of learning and growth.',
    category: 'milestone',
    rarity: 'rare',
    icon: 'fa-calendar-alt',
    flavorText: 'Rome wasn\'t built in a day, but you kept coming back.',
  },
  'century-club': {
    id: 'century-club',
    name: 'Century Club',
    description: 'Reached level 100',
    longDescription: 'A century of levels achieved.',
    category: 'milestone',
    rarity: 'epic',
    icon: 'fa-hundred-points',
    flavorText: '100 levels deep and still digging.',
  },
  'mill-master': {
    id: 'mill-master',
    name: 'Master of the Mill',
    description: 'Completed every Cognitive Mill tutorial',
    longDescription: 'True mastery of how AI thinks.',
    category: 'milestone',
    rarity: 'epic',
    icon: 'fa-cogs',
    flavorText: 'The mill grinds, but you know what makes it turn.',
  },

  // ===== SKILL BADGES =====
  'neural-novice': {
    id: 'neural-novice',
    name: 'Neural Novice',
    description: 'Understand the basics of neural networks',
    category: 'skill',
    rarity: 'common',
    icon: 'fa-brain',
    flavorText: 'Neurons connected!',
  },
  'neural-ninja': {
    id: 'neural-ninja',
    name: 'Neural Ninja',
    description: 'Master attention mechanisms and transformers',
    category: 'skill',
    rarity: 'epic',
    icon: 'fa-user-ninja',
    flavorText: 'Your attention is well-deserved.',
  },
  'code-craftsman': {
    id: 'code-craftsman',
    name: 'Code Craftsman',
    description: 'Created 10 working puzzles',
    category: 'skill',
    rarity: 'rare',
    icon: 'fa-code',
    flavorText: 'Crafting logic, one line at a time.',
  },
  'simulation-sage': {
    id: 'simulation-sage',
    name: 'Simulation Sage',
    description: 'Run 100 successful multi-agent simulations',
    category: 'skill',
    rarity: 'epic',
    icon: 'fa-project-diagram',
    flavorText: 'In simulation, we trust.',
  },
  'prompt-pioneer': {
    id: 'prompt-pioneer',
    name: 'Prompt Pioneer',
    description: 'Discovered 10 advanced prompting techniques',
    category: 'skill',
    rarity: 'rare',
    icon: 'fa-comment-dots',
    flavorText: 'Words are your most powerful tool.',
  },
  'agent-alchemist': {
    id: 'agent-alchemist',
    name: 'Agent Alchemist',
    description: 'Created agents with 5 different personality types',
    category: 'skill',
    rarity: 'epic',
    icon: 'fa-flask',
    flavorText: 'Turning base models into gold.',
  },

  // ===== EVENT BADGES =====
  'hackathon-veteran': {
    id: 'hackathon-veteran',
    name: 'Hackathon Veteran',
    description: 'Participated in a StudyLoG.AI hackathon',
    category: 'event',
    rarity: 'rare',
    icon: 'fa-laptop-code',
    flavorText: 'Built something amazing in 24 hours.',
  },
  'hackathon-winner': {
    id: 'hackathon-winner',
    name: 'Hackathon Champion',
    description: 'Won a StudyLoG.AI hackathon',
    category: 'event',
    rarity: 'legendary',
    icon: 'fa-trophy',
    flavorText: 'Glory, fame, and really cool swag.',
  },
  'season-1-participant': {
    id: 'season-1-participant',
    name: 'Season 1 Pioneer',
    description: 'Participated in Season 1 challenges',
    category: 'event',
    rarity: 'rare',
    icon: 'fa-flag',
    flavorText: 'Where it all began.',
  },
  'beta-tester': {
    id: 'beta-tester',
    name: 'Beta Tester',
    description: 'Helped test features before launch',
    category: 'event',
    rarity: 'epic',
    icon: 'fa-bug',
    flavorText: 'Found bugs, crushed dreams, built better software.',
  },

  // ===== COMMUNITY BADGES =====
  'helper': {
    id: 'helper-badge',
    name: 'Helper',
    description: 'Helped 10 other learners',
    longDescription: 'Your guidance helped others on their journey.',
    category: 'community',
    rarity: 'common',
    icon: 'fa-hands-helping',
    flavorText: 'A rising tide lifts all boats.',
  },
  'mentor': {
    id: 'mentor-badge',
    name: 'Mentor',
    description: 'Mentored 50 learners',
    longDescription: 'Your wisdom has guided many.',
    category: 'community',
    rarity: 'epic',
    icon: 'fa-user-graduate',
    flavorText: 'Teaching is learning twice.',
  },
  'community-hero': {
    id: 'community-hero',
    name: 'Community Hero',
    description: 'Received 100 likes on shared creations',
    category: 'community',
    rarity: 'rare',
    icon: 'fa-heart',
    flavorText: 'Bringing joy to the community.',
  },
  'top-creator': {
    id: 'top-creator',
    name: 'Top Creator',
    description: 'Had 5 creations in the trending list',
    category: 'community',
    rarity: 'epic',
    icon: 'fa-fire-alt',
    flavorText: 'Setting the world on fire.',
  },
  'fork-legend': {
    id: 'fork-legend',
    name: 'Fork Legend',
    description: 'Your work was forked 100 times',
    category: 'community',
    rarity: 'legendary',
    icon: 'fa-code-branch',
    flavorText: 'Imitation is the sincerest form of flattery.',
  },
  'forum-veteran': {
    id: 'forum-veteran',
    name: 'Forum Veteran',
    description: 'Made 500 helpful forum posts',
    category: 'community',
    rarity: 'rare',
    icon: 'fa-comments',
    flavorText: 'Your voice matters.',
  },

  // ===== SPECIAL BADGES =====
  'secret-finder': {
    id: 'secret-finder',
    name: 'Secret Finder',
    description: 'Discovered a hidden feature',
    category: 'special',
    rarity: 'rare',
    icon: 'fa-eye-slash',
    flavorText: 'Not many see what you\'ve seen.',
    hidden: true,
  },
  'bug-hunter': {
    id: 'bug-hunter',
    name: 'Bug Hunter',
    description: 'Found and reported 5 bugs',
    category: 'special',
    rarity: 'rare',
    icon: 'fa-bug',
    flavorText: 'Another bug bites the dust.',
  },
  'perfect-attendance': {
    id: 'perfect-attendance',
    name: 'Perfect Attendance',
    description: 'Logged in every day for a month',
    category: 'special',
    rarity: 'epic',
    icon: 'fa-calendar-check',
    flavorText: 'Consistency is key.',
  },
  'night-owl': {
    id: 'night-owl',
    name: 'Night Owl',
    description: 'Completed 50 sessions between midnight and 4am',
    category: 'special',
    rarity: 'rare',
    icon: 'fa-moon',
    flavorText: 'The best ideas come at night.',
  },
  'early-bird': {
    id: 'early-bird',
    name: 'Early Bird',
    description: 'Completed 50 sessions before 8am',
    category: 'special',
    rarity: 'rare',
    icon: 'fa-sun',
    flavorText: 'The early bird gets the XP.',
  },
  'speed-runner': {
    id: 'speed-runner',
    name: 'Speed Runner',
    description: 'Completed a tutorial in under 5 minutes',
    category: 'special',
    rarity: 'rare',
    icon: 'fa-bolt',
    flavorText: 'Fast like lightning.',
  },
  'perfectionist': {
    id: 'perfectionist-badge',
    name: 'True Perfectionist',
    description: 'Achieved 25 perfect scores',
    category: 'special',
    rarity: 'legendary',
    icon: 'fa-crown',
    flavorText: 'Anything less than 100% is failure.',
  },

  // ===== MYTHIC BADGES =====
  'founders-circle': {
    id: 'founders-circle',
    name: 'Founder\'s Circle',
    description: 'Invited to the exclusive Founder\'s Circle',
    longDescription: 'Only the most dedicated contributors earn this honor.',
    category: 'special',
    rarity: 'mythic',
    icon: 'fa-chess-king',
    banner: 'founders-banner',
    flavorText: 'You helped build the foundation.',
  },
  'ai-whisperer': {
    id: 'ai-whisperer',
    name: 'AI Whisperer',
    description: 'Achieved something thought impossible',
    longDescription: 'You did something that even the developers didn\'t anticipate.',
    category: 'special',
    rarity: 'mythic',
    icon: 'fa-magic',
    flavorText: 'The AI listens to you.',
    hidden: true,
  },
  'dimension-jumper': {
    id: 'dimension-jumper',
    name: 'Dimension Jumper',
    description: 'Reached max level in all products',
    longDescription: 'Master of StudyLoG, DMLoG, and beyond.',
    category: 'special',
    rarity: 'mythic',
    icon: 'fa-portal-exit',
    flavorText: 'Knowledge knows no boundaries.',
  },

  // ===== SEASONAL BADGES =====
  'winter-2024': {
    id: 'winter-2024',
    name: 'Winter Warrior 2024',
    description: 'Participated in Winter 2024 event',
    category: 'seasonal',
    rarity: 'rare',
    icon: 'fa-snowflake',
    flavorText: 'Cold outside, warm learning inside.',
  },
  'spring-2025': {
    id: 'spring-2025',
    name: 'Spring Sprinter 2025',
    description: 'Participated in Spring 2025 event',
    category: 'seasonal',
    rarity: 'rare',
    icon: 'fa-seedling',
    flavorText: 'New beginnings, new knowledge.',
  },
};

// ============================================================================
// BADGE RARITY CONFIG
// ============================================================================

export const BADGE_RARITY_CONFIG: Record<BadgeRarity, {
  color: string;
  gradient: string;
  glow: string;
  points: number;
}> = {
  common: {
    color: '#9CA3AF',
    gradient: 'linear-gradient(135deg, #9CA3AF 0%, #6B7280 100%)',
    glow: 'rgba(156, 163, 175, 0.3)',
    points: 10,
  },
  rare: {
    color: '#3B82F6',
    gradient: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
    glow: 'rgba(59, 130, 246, 0.4)',
    points: 25,
  },
  epic: {
    color: '#8B5CF6',
    gradient: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
    glow: 'rgba(139, 92, 246, 0.5)',
    points: 50,
  },
  legendary: {
    color: '#F59E0B',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 50%, #FBBF24 100%)',
    glow: 'rgba(245, 158, 11, 0.6)',
    points: 100,
  },
  mythic: {
    color: '#EC4899',
    gradient: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 50%, #3B82F6 100%)',
    glow: 'rgba(236, 72, 153, 0.7)',
    points: 500,
  },
};

// ============================================================================
// DISPLAY THEMES
// ============================================================================

export const DISPLAY_THEMES: Record<DisplayTheme, {
  name: string;
  description: string;
  layout: string;
}> = {
  default: {
    name: 'Classic Grid',
    description: 'Traditional grid layout for your badges',
    layout: 'grid',
  },
  showcase: {
    name: 'Premium Showcase',
    description: 'Featured badges with large hero display',
    layout: 'hero-grid',
  },
  minimal: {
    name: 'Minimalist',
    description: 'Clean, simple badge display',
    layout: 'row',
  },
  grid: {
    name: 'Compact Grid',
    description: 'Dense grid for maximum badges',
    layout: 'dense-grid',
  },
  timeline: {
    name: 'Timeline',
    description: 'Badges displayed in chronological order',
    layout: 'timeline',
  },
};

// ============================================================================
// BADGE COLLECTION CLASS
// ============================================================================

export class BadgeSystem {
  private badges: Map<string, Badge>;
  private userCollections: Map<string, BadgeCollection>;

  constructor() {
    this.badges = new Map(
      Object.entries(BADGE_DEFINITIONS)
    );
    this.userCollections = new Map();
  }

  /**
   * Get all badge definitions
   */
  getAllBadges(): Badge[] {
    return Array.from(this.badges.values());
  }

  /**
   * Get a specific badge by ID
   */
  getBadge(id: string): Badge | undefined {
    return this.badges.get(id);
  }

  /**
   * Get badges by category
   */
  getBadgesByCategory(category: BadgeCategory): Badge[] {
    return Array.from(this.badges.values()).filter(
      b => b.category === category
    );
  }

  /**
   * Get badges by rarity
   */
  getBadgesByRarity(rarity: BadgeRarity): Badge[] {
    return Array.from(this.badges.values()).filter(
      b => b.rarity === rarity
    );
  }

  /**
   * Get user's badge collection
   */
  getUserCollection(userId: string): BadgeCollection {
    let collection = this.userCollections.get(userId);

    if (!collection) {
      collection = {
        userId,
        badges: [],
        showcase: [],
        totalBadges: 0,
        displayCase: {
          theme: 'default',
          featuredBadges: [],
        },
      };
      this.userCollections.set(userId, collection);
    }

    return collection;
  }

  /**
   * Award a badge to a user
   */
  awardBadge(userId: string, badgeId: string): Badge | null {
    const badge = this.badges.get(badgeId);
    if (!badge) return null;

    const collection = this.getUserCollection(userId);

    // Check if already earned
    if (collection.badges.some(b => b.id === badgeId)) {
      return null;
    }

    const earnedBadge: Badge = {
      ...badge,
      unlockedAt: new Date().toISOString(),
    };

    collection.badges.push(earnedBadge);
    collection.totalBadges = collection.badges.length;

    return earnedBadge;
  }

  /**
   * Check if user has a specific badge
   */
  hasBadge(userId: string, badgeId: string): boolean {
    const collection = this.getUserCollection(userId);
    return collection.badges.some(b => b.id === badgeId);
  }

  /**
   * Remove a badge from user (for admin purposes)
   */
  removeBadge(userId: string, badgeId: string): boolean {
    const collection = this.getUserCollection(userId);
    const index = collection.badges.findIndex(b => b.id === badgeId);

    if (index === -1) return false;

    collection.badges.splice(index, 1);
    collection.totalBadges = collection.badges.length;

    // Also remove from showcase if present
    collection.showcase = collection.showcase.filter(id => id !== badgeId);

    return true;
  }

  /**
   * Set up showcase (featured badges)
   */
  setShowcase(userId: string, badgeIds: string[]): boolean {
    const collection = this.getUserCollection(userId);

    // Validate all badge IDs
    for (const id of badgeIds) {
      if (!collection.badges.some(b => b.id === id)) {
        return false; // User doesn't have this badge
      }
    }

    collection.showcase = badgeIds;

    // Update showcase positions
    for (let i = 0; i < badgeIds.length; i++) {
      const badge = collection.badges.find(b => b.id === badgeIds[i]);
      if (badge) {
        badge.showcasePosition = i + 1;
      }
    }

    return true;
  }

  /**
   * Get showcase badges
   */
  getShowcase(userId: string): Badge[] {
    const collection = this.getUserCollection(userId);

    if (collection.showcase.length === 0) {
      // Return most recent badges if no showcase set
      return collection.badges.slice(-5);
    }

    return collection.showcase
      .map(id => collection.badges.find(b => b.id === id))
      .filter((b): b is Badge => b !== undefined)
      .sort((a, b) => (a.showcasePosition || 0) - (b.showcasePosition || 0));
  }

  /**
   * Set display case theme
   */
  setDisplayTheme(userId: string, theme: DisplayTheme): void {
    const collection = this.getUserCollection(userId);
    collection.displayCase = {
      ...collection.displayCase,
      theme,
    };
  }

  /**
   * Set primary badge (displays on profile)
   */
  setPrimaryBadge(userId: string, badgeId: string): boolean {
    const collection = this.getUserCollection(userId);

    if (!collection.badges.some(b => b.id === badgeId)) {
      return false;
    }

    collection.displayCase = {
      ...collection.displayCase,
      primaryBadge: badgeId,
    };

    return true;
  }

  /**
   * Get primary badge
   */
  getPrimaryBadge(userId: string): Badge | undefined {
    const collection = this.getUserCollection(userId);
    const primaryId = collection.displayCase?.primaryBadge;

    if (primaryId) {
      return collection.badges.find(b => b.id === primaryId);
    }

    // Return rarest badge if no primary set
    return this.getRarestBadge(userId);
  }

  /**
   * Get user's rarest badge
   */
  getRarestBadge(userId: string): Badge | undefined {
    const collection = this.getUserCollection(userId);
    if (collection.badges.length === 0) return undefined;

    const rarityOrder = ['mythic', 'legendary', 'epic', 'rare', 'common'];

    for (const rarity of rarityOrder) {
      const badge = collection.badges.find(b => b.rarity === rarity);
      if (badge) return badge;
    }

    return collection.badges[0];
  }

  /**
   * Get badge collection stats
   */
  getCollectionStats(userId: string): {
    totalBadges: number;
    byRarity: Record<BadgeRarity, number>;
    byCategory: Record<BadgeCategory, number>;
    totalPoints: number;
    completionPercentage: number;
  } {
    const collection = this.getUserCollection(userId);

    const stats = {
      totalBadges: collection.totalBadges,
      byRarity: {
        common: 0,
        rare: 0,
        epic: 0,
        legendary: 0,
        mythic: 0,
      } as Record<BadgeRarity, number>,
      byCategory: {} as Record<BadgeCategory, number>,
      totalPoints: 0,
      completionPercentage: 0,
    };

    for (const badge of collection.badges) {
      stats.byRarity[badge.rarity]++;
      stats.byCategory[badge.category] = (stats.byCategory[badge.category] || 0) + 1;
      stats.totalPoints += BADGE_RARITY_CONFIG[badge.rarity].points;
    }

    stats.completionPercentage = Math.round(
      (collection.totalBadges / this.badges.size) * 100
    );

    return stats;
  }

  /**
   * Get badges that can be earned (not yet earned by user)
   */
  getAvailableBadges(userId: string): Badge[] {
    const collection = this.getUserCollection(userId);
    const earnedIds = new Set(collection.badges.map(b => b.id));

    return Array.from(this.badges.values()).filter(
      b => !b.hidden && !earnedIds.has(b.id)
    );
  }

  /**
   * Get hidden badges that user has unlocked
   */
  getHiddenBadges(userId: string): Badge[] {
    const collection = this.getUserCollection(userId);
    return collection.badges.filter(b => b.hidden);
  }

  /**
   * Award badge based on achievement completion
   */
  awardFromAchievement(userId: string, achievementId: string): Badge | null {
    const badgeMap: Record<string, string> = {
      'first-steps': 'early-adopter',
      'grandmaster': 'century-club',
      'mill-master': 'mill-master',
      'helper': 'helper-badge',
      'mentor': 'mentor-badge',
      'perfectionist': 'perfectionist-badge',
      'unbreakable': 'perfect-attendance',
      'viral-creator': 'fork-legend',
      'community-star': 'top-creator',
      'ai-breeder': 'ai-whisperer',
      'legend': 'dimension-jumper',
    };

    const badgeId = badgeMap[achievementId];
    if (!badgeId) return null;

    return this.awardBadge(userId, badgeId);
  }

  /**
   * Compare two users' badge collections
   */
  compareCollections(userId1: string, userId2: string): {
    user1: { unique: number; total: number };
    user2: { unique: number; total: number };
    shared: number;
  } {
    const collection1 = this.getUserCollection(userId1);
    const collection2 = this.getUserCollection(userId2);

    const badges1 = new Set(collection1.badges.map(b => b.id));
    const badges2 = new Set(collection2.badges.map(b => b.id));

    const shared = Array.from(badges1).filter(id => badges2.has(id)).length;
    const unique1 = Array.from(badges1).filter(id => !badges2.has(id)).length;
    const unique2 = Array.from(badges2).filter(id => !badges1.has(id)).length;

    return {
      user1: { unique: unique1, total: collection1.totalBadges },
      user2: { unique: unique2, total: collection2.totalBadges },
      shared,
    };
  }

  /**
   * Search badges by name or description
   */
  searchBadges(query: string): Badge[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.badges.values()).filter(
      b =>
        b.name.toLowerCase().includes(lowerQuery) ||
        b.description.toLowerCase().includes(lowerQuery) ||
        b.category.includes(lowerQuery)
    );
  }

  /**
   * Get badge rarity info
   */
  getRarityInfo(rarity: BadgeRarity): typeof BADGE_RARITY_CONFIG[BadgeRarity] {
    return BADGE_RARITY_CONFIG[rarity];
  }

  /**
   * Reset user's badge collection (for testing)
   */
  resetCollection(userId: string): void {
    this.userCollections.delete(userId);
  }

  /**
   * Export badge collection
   */
  exportCollection(userId: string): string {
    const collection = this.getUserCollection(userId);
    return JSON.stringify(collection, null, 2);
  }

  /**
   * Import badge collection
   */
  importCollection(userId: string, data: string): boolean {
    try {
      const collection: BadgeCollection = JSON.parse(data);
      collection.userId = userId; // Ensure userId matches
      this.userCollections.set(userId, collection);
      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// BADGE UNLOCK CONDITIONS
// ============================================================================

export interface BadgeUnlockCondition {
  badgeId: string;
  condition: (profile: UserGamificationProfile) => boolean;
}

export const BADGE_UNLOCK_CONDITIONS: BadgeUnlockCondition[] = [
  {
    badgeId: 'first-week',
    condition: (profile) => profile.streak.currentStreak >= 7,
  },
  {
    badgeId: 'first-month',
    condition: (profile) => profile.streak.longestStreak >= 30,
  },
  {
    badgeId: 'century-club',
    condition: (profile) => profile.level >= 100,
  },
  {
    badgeId: 'helper-badge',
    condition: (profile) => profile.stats.helpProvided >= 10,
  },
  {
    badgeId: 'mentor-badge',
    condition: (profile) => profile.stats.helpProvided >= 50,
  },
  {
    badgeId: 'community-hero',
    condition: (profile) => profile.stats.communityContributions >= 100,
  },
  {
    badgeId: 'perfectionist-badge',
    condition: (profile) => profile.stats.perfectScores >= 25,
  },
];

/**
 * Check and award badges based on user profile
 */
export function checkAndAwardBadges(
  badgeSystem: BadgeSystem,
  userId: string,
  profile: UserGamificationProfile
): Badge[] {
  const awardedBadges: Badge[] = [];

  for (const condition of BADGE_UNLOCK_CONDITIONS) {
    if (badgeSystem.hasBadge(userId, condition.badgeId)) continue;

    if (condition.condition(profile)) {
      const badge = badgeSystem.awardBadge(userId, condition.badgeId);
      if (badge) {
        awardedBadges.push(badge);
      }
    }
  }

  return awardedBadges;
}
