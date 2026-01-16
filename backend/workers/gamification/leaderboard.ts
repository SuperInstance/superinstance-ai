/**
 * Leaderboard System
 *
 * Manages global, friends, and category-based leaderboards.
 * Supports multiple timeframes and ranking algorithms.
 */

import type {
  Leaderboard,
  LeaderboardEntry,
  LeaderboardType,
  LeaderboardTimeframe,
  UserGamificationProfile,
  UserStats,
} from './types';

// ============================================================================
// LEADERBOARD CONFIG
// ============================================================================

export const LEADERBOARD_CONFIG = {
  maxEntries: 100,
  refreshInterval: 300000, // 5 minutes in milliseconds
  cacheTTL: 60000, // 1 minute
  minParticipants: 10,
  friendLimit: 50,
} as const;

export const LEADERBOARD_CATEGORIES = [
  'all',
  'cognitive-mill',
  'intelligence-ranch',
  'sitka-sound',
  'social',
  'creator',
  'explorer',
  'mastery',
] as const;

export const LEADERBOARD_TIMEFRAMES: Record<LeaderboardTimeframe, {
  name: string;
  duration: number; // in milliseconds
  description: string;
}> = {
  daily: {
    name: 'Daily',
    duration: 24 * 60 * 60 * 1000,
    description: 'Top performers today',
  },
  weekly: {
    name: 'Weekly',
    duration: 7 * 24 * 60 * 60 * 1000,
    description: 'Top performers this week',
  },
  monthly: {
    name: 'Monthly',
    duration: 30 * 24 * 60 * 60 * 1000,
    description: 'Top performers this month',
  },
  seasonal: {
    name: 'Seasonal',
    duration: 90 * 24 * 60 * 60 * 1000,
    description: 'Top performers this season',
  },
  'all-time': {
    name: 'All-Time',
    duration: Infinity,
    description: 'All-time legends',
  },
};

// ============================================================================
// SCORE CALCULATORS
// ============================================================================

export interface ScoreCalculator {
  calculate: (profile: UserGamificationProfile, timeframe: LeaderboardTimeframe) => number;
  metadata?: (profile: UserGamificationProfile) => Record<string, number>;
}

export const SCORE_CALCULATORS: Record<string, ScoreCalculator> = {
  // Total XP based scoring
  total_xp: {
    calculate: (profile) => profile.totalXP,
    metadata: (profile) => ({
      level: profile.level,
      achievements: profile.achievements.filter(a => a.status === 'completed').length,
    }),
  },

  // Level based scoring
  level: {
    calculate: (profile) => profile.level * 1000 + profile.currentLevelXP,
    metadata: (profile) => ({
      level: profile.level,
      currentXP: profile.currentLevelXP,
    }),
  },

  // Achievement based scoring
  achievements: {
    calculate: (profile) => {
      const completed = profile.achievements.filter(a => a.status === 'completed');
      const platinumCount = completed.filter(a =>
        a.achievementId.startsWith('platinum') || a.achievementId.includes('platinum')
      ).length;
      const goldCount = completed.filter(a =>
        a.achievementId.includes('gold')
      ).length;
      return completed.length * 100 + platinumCount * 500 + goldCount * 200;
    },
    metadata: (profile) => ({
      total: profile.achievements.filter(a => a.status === 'completed').length,
    }),
  },

  // Session based scoring
  sessions: {
    calculate: (profile) => profile.stats.totalSessions * 10 + profile.stats.totalSessionMinutes,
    metadata: (profile) => ({
      sessions: profile.stats.totalSessions,
      minutes: profile.stats.totalSessionMinutes,
    }),
  },

  // Creator scoring (puzzles created, community contributions)
  creator: {
    calculate: (profile) =>
      profile.stats.puzzlesCreated * 100 +
      profile.stats.communityContributions * 50,
    metadata: (profile) => ({
      puzzles: profile.stats.puzzlesCreated,
      contributions: profile.stats.communityContributions,
    }),
  },

  // Explorer scoring (puzzles completed, tutorials)
  explorer: {
    calculate: (profile) =>
      profile.stats.puzzlesCompleted * 50 +
      profile.stats.tutorialsCompleted * 30,
    metadata: (profile) => ({
      puzzles: profile.stats.puzzlesCompleted,
      tutorials: profile.stats.tutorialsCompleted,
    }),
  },

  // Social scoring (help provided, community engagement)
  social: {
    calculate: (profile) =>
      profile.stats.helpProvided * 75 +
      profile.stats.helpReceived * 10,
    metadata: (profile) => ({
      helped: profile.stats.helpProvided,
      received: profile.stats.helpReceived,
    }),
  },

  // Streak based scoring
  streak: {
    calculate: (profile) => profile.streak.currentStreak * 100,
    metadata: (profile) => ({
      current: profile.streak.currentStreak,
      longest: profile.streak.longestStreak,
    }),
  },

  // Mastery scoring (perfect scores, agents trained)
  mastery: {
    calculate: (profile) =>
      profile.stats.perfectScores * 200 +
      profile.stats.agentsTrained * 50,
    metadata: (profile) => ({
      perfectScores: profile.stats.perfectScores,
      agentsTrained: profile.stats.agentsTrained,
    }),
  },

  // Composite score (weighted combination)
  composite: {
    calculate: (profile) => {
      return (
        profile.totalXP * 0.3 +
        profile.level * 100 * 0.2 +
        profile.achievements.filter(a => a.status === 'completed').length * 50 * 0.15 +
        profile.stats.totalSessions * 10 * 0.1 +
        profile.stats.puzzlesCompleted * 25 * 0.1 +
        profile.stats.puzzlesCreated * 50 * 0.1 +
        profile.streak.currentStreak * 20 * 0.05
      );
    },
    metadata: (profile) => ({
      xp: profile.totalXP,
      level: profile.level,
      achievements: profile.achievements.filter(a => a.status === 'completed').length,
    }),
  },
};

// ============================================================================
// LEADERBOARD CLASS
// ============================================================================

export interface LeaderboardSnapshot {
  leaderboardId: string;
  entries: LeaderboardEntry[];
  timestamp: string;
  timeframe: LeaderboardTimeframe;
}

export class LeaderboardSystem {
  private leaderboards: Map<string, Leaderboard>;
  private snapshots: Map<string, LeaderboardSnapshot[]>;
  private userProfiles: Map<string, UserGamificationProfile>;
  private friendGraph: Map<string, Set<string>>;

  constructor() {
    this.leaderboards = new Map();
    this.snapshots = new Map();
    this.userProfiles = new Map();
    this.friendGraph = new Map();
    this.initializeDefaultLeaderboards();
  }

  /**
   * Initialize default leaderboards
   */
  private initializeDefaultLeaderboards(): void {
    const types: LeaderboardType[] = ['global', 'weekly', 'seasonal'];
    const timeframes: LeaderboardTimeframe[] = ['daily', 'weekly', 'monthly', 'all-time'];

    for (const type of types) {
      for (const timeframe of timeframes) {
        if (type === 'global' || type === timeframe) {
          this.createLeaderboard({
            id: `${type}-${timeframe}`,
            name: `${this.capitalize(timeframe)} ${this.capitalize(type)}`,
            description: LEADERBOARD_TIMEFRAMES[timeframe].description,
            type,
            timeframe,
            entries: [],
            updatedAt: new Date().toISOString(),
            totalParticipants: 0,
          });
        }
      }
    }

    // Category leaderboards
    for (const category of LEADERBOARD_CATEGORIES) {
      if (category === 'all') continue;
      this.createLeaderboard({
        id: `category-${category}`,
        name: `${this.capitalize(category)} Champions`,
        description: `Top performers in ${category}`,
        type: 'category',
        timeframe: 'all-time',
        category,
        entries: [],
        updatedAt: new Date().toISOString(),
        totalParticipants: 0,
      });
    }
  }

  /**
   * Create a new leaderboard
   */
  createLeaderboard(leaderboard: Omit<Leaderboard, 'entries' | 'updatedAt' | 'totalParticipants'>): Leaderboard {
    const newLeaderboard: Leaderboard = {
      ...leaderboard,
      entries: [],
      updatedAt: new Date().toISOString(),
      totalParticipants: 0,
    };

    this.leaderboards.set(leaderboard.id, newLeaderboard);
    return newLeaderboard;
  }

  /**
   * Get a leaderboard by ID
   */
  getLeaderboard(id: string): Leaderboard | undefined {
    return this.leaderboards.get(id);
  }

  /**
   * Get all leaderboards
   */
  getAllLeaderboards(): Leaderboard[] {
    return Array.from(this.leaderboards.values());
  }

  /**
   * Get leaderboards by type
   */
  getLeaderboardsByType(type: LeaderboardType): Leaderboard[] {
    return Array.from(this.leaderboards.values()).filter(l => l.type === type);
  }

  /**
   * Update user profile (for scoring)
   */
  updateProfile(profile: UserGamificationProfile): void {
    this.userProfiles.set(profile.userId, profile);

    // Update all relevant leaderboards
    this.updateUserRankings(profile.userId);
  }

  /**
   * Update user rankings across all leaderboards
   */
  private updateUserRankings(userId: string): void {
    const profile = this.userProfiles.get(userId);
    if (!profile) return;

    for (const leaderboard of this.leaderboards.values()) {
      this.updateLeaderboardEntry(leaderboard, profile);
    }
  }

  /**
   * Update a single entry in a leaderboard
   */
  private updateLeaderboardEntry(
    leaderboard: Leaderboard,
    profile: UserGamificationProfile
  ): void {
    const calculator = this.getScoreCalculator(leaderboard);
    const score = calculator.calculate(profile, leaderboard.timeframe);

    const existingIndex = leaderboard.entries.findIndex(e => e.userId === profile.userId);

    const entry: LeaderboardEntry = {
      rank: 0, // Will be calculated after sorting
      userId: profile.userId,
      username: profile.username,
      avatar: profile.avatar,
      score: Math.round(score),
      stats: calculator.metadata?.(profile),
    };

    if (existingIndex >= 0) {
      const oldScore = leaderboard.entries[existingIndex].score;
      entry.change = oldScore - score; // Negative means improved
      leaderboard.entries[existingIndex] = entry;
    } else {
      entry.change = 0;
      leaderboard.entries.push(entry);
      leaderboard.totalParticipants++;
    }

    // Sort by score (descending)
    leaderboard.entries.sort((a, b) => b.score - a.score);

    // Update ranks
    leaderboard.entries.forEach((e, i) => {
      e.rank = i + 1;
    });

    // Trim if over max
    if (leaderboard.entries.length > LEADERBOARD_CONFIG.maxEntries) {
      leaderboard.entries = leaderboard.entries.slice(0, LEADERBOARD_CONFIG.maxEntries);
    }

    leaderboard.updatedAt = new Date().toISOString();
  }

  /**
   * Get score calculator for a leaderboard
   */
  private getScoreCalculator(leaderboard: Leaderboard): ScoreCalculator {
    if (leaderboard.category) {
      return SCORE_CALCULATORS[leaderboard.category] || SCORE_CALCULATORS.total_xp;
    }

    switch (leaderboard.type) {
      case 'category':
        return SCORE_CALCULATORS[leaderboard.category || 'total_xp'];
      case 'weekly':
      case 'seasonal':
        return SCORE_CALCULATORS.sessions;
      default:
        return SCORE_CALCULATORS.composite;
    }
  }

  /**
   * Get leaderboard with user's position highlighted
   */
  getLeaderboardForUser(
    leaderboardId: string,
    userId: string
  ): Leaderboard | undefined {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard) return undefined;

    const profile = this.userProfiles.get(userId);
    if (!profile) return leaderboard;

    // Check if user is in top entries
    const isInTop = leaderboard.entries.some(e => e.userId === userId);

    if (isInTop) {
      leaderboard.userRank = leaderboard.entries.find(e => e.userId === userId)?.rank;
      leaderboard.userEntry = leaderboard.entries.find(e => e.userId === userId);
    } else {
      // Calculate user's virtual rank
      const calculator = this.getScoreCalculator(leaderboard);
      const userScore = calculator.calculate(profile, leaderboard.timeframe);

      const higherScores = leaderboard.entries.filter(e => e.score > userScore).length;
      const virtualRank = higherScores + 1;

      leaderboard.userRank = virtualRank;
      leaderboard.userEntry = {
        rank: virtualRank,
        userId: profile.userId,
        username: profile.username,
        avatar: profile.avatar,
        score: Math.round(userScore),
        stats: calculator.metadata?.(profile),
      };
    }

    return leaderboard;
  }

  /**
   * Get friends leaderboard
   */
  getFriendsLeaderboard(
    userId: string,
    timeframe: LeaderboardTimeframe = 'weekly'
  ): Leaderboard {
    const friends = this.friendGraph.get(userId) || new Set();
    const friendsList = Array.from(friends);

    const entries: LeaderboardEntry[] = [];

    // Add user
    const userProfile = this.userProfiles.get(userId);
    if (userProfile) {
      const calculator = SCORE_CALCULATORS[timeframe === 'all-time' ? 'total_xp' : 'sessions'];
      entries.push({
        rank: 0,
        userId: userProfile.userId,
        username: userProfile.username,
        avatar: userProfile.avatar,
        score: Math.round(calculator.calculate(userProfile, timeframe)),
      });
    }

    // Add friends
    for (const friendId of friendsList) {
      const friendProfile = this.userProfiles.get(friendId);
      if (friendProfile) {
        const calculator = SCORE_CALCULATORS[timeframe === 'all-time' ? 'total_xp' : 'sessions'];
        entries.push({
          rank: 0,
          userId: friendProfile.userId,
          username: friendProfile.username,
          avatar: friendProfile.avatar,
          score: Math.round(calculator.calculate(friendProfile, timeframe)),
        });
      }
    }

    // Sort and rank
    entries.sort((a, b) => b.score - a.score);
    entries.forEach((e, i) => { e.rank = i + 1; });

    return {
      id: `friends-${userId}-${timeframe}`,
      name: 'Friends Leaderboard',
      description: `Compete with your friends (${timeframe})`,
      type: 'friends',
      timeframe,
      entries,
      updatedAt: new Date().toISOString(),
      totalParticipants: entries.length,
    };
  }

  /**
   * Add friend relationship
   */
  addFriend(userId: string, friendId: string): void {
    if (!this.friendGraph.has(userId)) {
      this.friendGraph.set(userId, new Set());
    }
    if (!this.friendGraph.has(friendId)) {
      this.friendGraph.set(friendId, new Set());
    }

    this.friendGraph.get(userId)!.add(friendId);
    this.friendGraph.get(friendId)!.add(userId);
  }

  /**
   * Remove friend relationship
   */
  removeFriend(userId: string, friendId: string): void {
    this.friendGraph.get(userId)?.delete(friendId);
    this.friendGraph.get(friendId)?.delete(userId);
  }

  /**
   * Get user's friends
   */
  getFriends(userId: string): string[] {
    return Array.from(this.friendGraph.get(userId) || []);
  }

  /**
   * Create a snapshot of a leaderboard
   */
  createSnapshot(leaderboardId: string): LeaderboardSnapshot | undefined {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard) return undefined;

    // Use structuredClone for better performance and special type support
    const clonedEntries = typeof structuredClone !== 'undefined'
      ? structuredClone(leaderboard.entries)
      : JSON.parse(JSON.stringify(leaderboard.entries));

    const snapshot: LeaderboardSnapshot = {
      leaderboardId,
      entries: clonedEntries,
      timestamp: new Date().toISOString(),
      timeframe: leaderboard.timeframe,
    };

    if (!this.snapshots.has(leaderboardId)) {
      this.snapshots.set(leaderboardId, []);
    }

    const snapshots = this.snapshots.get(leaderboardId)!;
    snapshots.push(snapshot);

    // Keep only last 100 snapshots
    if (snapshots.length > 100) {
      snapshots.shift();
    }

    return snapshot;
  }

  /**
   * Get leaderboard snapshots
   */
  getSnapshots(
    leaderboardId: string,
    limit = 10
  ): LeaderboardSnapshot[] {
    const snapshots = this.snapshots.get(leaderboardId) || [];
    return snapshots.slice(-limit);
  }

  /**
   * Get user's rank history
   */
  getRankHistory(
    userId: string,
    leaderboardId: string,
    limit = 30
  ): Array<{ timestamp: string; rank: number; score: number }> {
    const snapshots = this.getSnapshots(leaderboardId, limit);
    const history: Array<{ timestamp: string; rank: number; score: number }> = [];

    for (const snapshot of snapshots) {
      const entry = snapshot.entries.find(e => e.userId === userId);
      if (entry) {
        history.push({
          timestamp: snapshot.timestamp,
          rank: entry.rank,
          score: entry.score,
        });
      }
    }

    return history;
  }

  /**
   * Get user's position across all leaderboards
   */
  getUserRankings(userId: string): Array<{
    leaderboardId: string;
    name: string;
    rank: number;
    score: number;
    totalParticipants: number;
  }> {
    const profile = this.userProfiles.get(userId);
    if (!profile) return [];

    const rankings: Array<{
      leaderboardId: string;
      name: string;
      rank: number;
      score: number;
      totalParticipants: number;
    }> = [];

    for (const [id, leaderboard] of this.leaderboards) {
      const entry = leaderboard.entries.find(e => e.userId === userId);
      if (entry) {
        rankings.push({
          leaderboardId: id,
          name: leaderboard.name,
          rank: entry.rank,
          score: entry.score,
          totalParticipants: leaderboard.totalParticipants,
        });
      }
    }

    return rankings.sort((a, b) => a.rank - b.rank);
  }

  /**
   * Get top N players from a leaderboard
   */
  getTopPlayers(leaderboardId: string, limit = 10): LeaderboardEntry[] {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard) return [];

    return leaderboard.entries.slice(0, limit);
  }

  /**
   * Search for a user on leaderboards
   */
  searchUser(query: string): Array<{
    leaderboardId: string;
    leaderboardName: string;
    entry: LeaderboardEntry;
  }> {
    const results: Array<{
      leaderboardId: string;
      leaderboardName: string;
      entry: LeaderboardEntry;
    }> = [];

    const lowerQuery = query.toLowerCase();

    for (const [id, leaderboard] of this.leaderboards) {
      for (const entry of leaderboard.entries) {
        if (entry.username.toLowerCase().includes(lowerQuery)) {
          results.push({
            leaderboardId: id,
            leaderboardName: leaderboard.name,
            entry,
          });
        }
      }
    }

    return results;
  }

  /**
   * Reset a leaderboard (for new season)
   */
  resetLeaderboard(leaderboardId: string): boolean {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard) return false;

    // Create snapshot before reset
    this.createSnapshot(leaderboardId);

    leaderboard.entries = [];
    leaderboard.totalParticipants = 0;
    leaderboard.updatedAt = new Date().toISOString();

    return true;
  }

  /**
   * Get leaderboard statistics
   */
  getLeaderboardStats(leaderboardId: string): {
    totalParticipants: number;
    averageScore: number;
    topScore: number;
    medianScore: number;
  } | undefined {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard || leaderboard.entries.length === 0) return undefined;

    const scores = leaderboard.entries.map(e => e.score);
    const total = scores.reduce((a, b) => a + b, 0);

    return {
      totalParticipants: leaderboard.totalParticipants,
      averageScore: Math.round(total / scores.length),
      topScore: scores[0],
      medianScore: scores[Math.floor(scores.length / 2)],
    };
  }

  /**
   * Helper to capitalize strings
   */
  private capitalize(str: string): string {
    return str.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Export leaderboard data
   */
  exportLeaderboard(leaderboardId: string): string | undefined {
    const leaderboard = this.leaderboards.get(leaderboardId);
    if (!leaderboard) return undefined;

    return JSON.stringify(leaderboard, null, 2);
  }

  /**
   * Clean up old snapshots
   */
  cleanupSnapshots(olderThanMs: number = 30 * 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - olderThanMs;

    for (const [leaderboardId, snapshots] of this.snapshots) {
      const filtered = snapshots.filter(
        s => new Date(s.timestamp).getTime() > cutoff
      );
      this.snapshots.set(leaderboardId, filtered);
    }
  }
}

// ============================================================================
// LEADERBOARD RANK TITLES
// ============================================================================

export interface RankTitle {
  rank: number;
  title: string;
  icon: string;
  color: string;
}

export const RANK_TITLES: RankTitle[] = [
  { rank: 1, title: 'Champion', icon: 'fa-trophy', color: '#FFD700' },
  { rank: 2, title: 'Runner Up', icon: 'fa-medal', color: '#C0C0C0' },
  { rank: 3, title: 'Third Place', icon: 'fa-medal', color: '#CD7F32' },
  { rank: 4, title: 'Elite', icon: 'fa-star', color: '#9333EA' },
  { rank: 5, title: 'Expert', icon: 'fa-star-half-alt', color: '#3B82F6' },
  { rank: 10, title: 'Master', icon: 'fa-award', color: '#10B981' },
  { rank: 25, title: 'Veteran', icon: 'fa-certificate', color: '#F59E0B' },
  { rank: 50, title: 'Skilled', icon: 'fa-thumbs-up', color: '#6B7280' },
  { rank: 100, title: 'Rising Star', icon: 'fa-sun', color: '#EC4899' },
];

/**
 * Get rank title for a given rank
 */
export function getRankTitle(rank: number): RankTitle {
  for (const title of RANK_TITLES) {
    if (rank <= title.rank) {
      return title;
    }
  }
  return {
    rank,
    title: 'Competitor',
    icon: 'fa-user',
    color: '#6B7280',
  };
}
