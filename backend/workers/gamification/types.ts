/**
 * Gamification System - Type Definitions
 *
 * Core types for achievements, badges, leaderboards, XP, streaks, and rewards.
 * Designed for StudyLoG.AI engagement with cross-product compatibility.
 */

// ============================================================================
// USER PROGRESS TYPES
// ============================================================================

export interface UserGamificationProfile {
  userId: string;
  username: string;
  avatar?: string;
  level: number;
  totalXP: number;
  currentLevelXP: number;
  nextLevelXP: number;
  streak: StreakInfo;
  achievements: AchievementProgress[];
  badges: Badge[];
  challenges: ChallengeProgress[];
  rewards: RewardBalance;
  stats: UserStats;
  lastActiveAt: string;
  createdAt: string;
}

export interface UserStats {
  totalSessions: number;
  totalSessionMinutes: number;
  puzzlesCompleted: number;
  puzzlesCreated: number;
  tutorialsCompleted: number;
  agentsTrained: number;
  simulationsRun: number;
  communityContributions: number;
  helpReceived: number;
  helpProvided: number;
  perfectScores: number;
}

// ============================================================================
// STREAK TYPES
// ============================================================================

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string;
  streakHistory: StreakEntry[];
  nextMilestone?: number;
}

export interface StreakEntry {
  date: string;
  activities: number;
  xpEarned: number;
  bonusClaimed: boolean;
}

export interface StreakMilestone {
  days: number;
  bonusXP: number;
  reward?: string;
  title: string;
  description: string;
}

// ============================================================================
// ACHIEVEMENT TYPES
// ============================================================================

export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  xpReward: number;
  icon: string;
  requirements: AchievementRequirement[];
  hidden?: boolean;
  prerequisite?: string[];
  metadata?: Record<string, unknown>;
}

export type AchievementCategory =
  | 'cognitive-mill'
  | 'intelligence-ranch'
  | 'sitka-sound'
  | 'digital-twins'
  | 'social'
  | 'creator'
  | 'explorer'
  | 'mastery';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';

export interface AchievementRequirement {
  type: AchievementRequirementType;
  target: number;
  current?: number;
  description: string;
}

export type AchievementRequirementType =
  | 'sessions_completed'
  | 'total_minutes'
  | 'puzzles_solved'
  | 'puzzles_created'
  | 'perfect_scores'
  | 'streak_days'
  | 'level_reached'
  | 'agents_trained'
  | 'simulations_run'
  | 'community_shares'
  | 'help_provided'
  | 'badges_earned'
  | 'challenges_completed'
  | 'tutorials_completed'
  | 'custom';

export interface AchievementProgress {
  achievementId: string;
  status: 'locked' | 'in-progress' | 'completed';
  progress: Record<string, number>;
  completedAt?: string;
  unlockedAt?: string;
}

// ============================================================================
// BADGE TYPES
// ============================================================================

export interface Badge {
  id: string;
  name: string;
  description: string;
  longDescription?: string;
  category: BadgeCategory;
  rarity: BadgeRarity;
  icon: string;
  banner?: string;
  unlockedAt?: string;
  showcasePosition?: number;
  flavorText?: string;
  metadata?: Record<string, unknown>;
}

export type BadgeCategory =
  | 'milestone'
  | 'skill'
  | 'event'
  | 'community'
  | 'special'
  | 'seasonal';

export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface BadgeCollection {
  userId: string;
  badges: Badge[];
  showcase: string[];
  totalBadges: number;
  displayCase?: DisplayCase;
}

export interface DisplayCase {
  primaryBadge?: string;
  featuredBadges: string[];
  theme: DisplayTheme;
}

export type DisplayTheme = 'default' | 'showcase' | 'minimal' | 'grid' | 'timeline';

// ============================================================================
// XP AND LEVELING TYPES
// ============================================================================

export interface XPEvent {
  id: string;
  userId: string;
  type: XPEventType;
  amount: number;
  multiplier?: number;
  source: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export type XPEventType =
  | 'session_complete'
  | 'puzzle_solve'
  | 'puzzle_create'
  | 'achievement_unlock'
  | 'challenge_complete'
  | 'streak_bonus'
  | 'tutorial_complete'
  | 'agent_train'
  | 'simulation_run'
  | 'community_share'
  | 'help_provided'
  | 'level_bonus'
  | 'event_bonus';

export interface LevelInfo {
  level: number;
  minXP: number;
  maxXP: number;
  title: string;
  rewards: LevelReward[];
  unlocks?: string[];
}

export interface LevelReward {
  type: 'xp' | 'badge' | 'title' | 'theme' | 'currency';
  amount?: number;
  id?: string;
  name: string;
}

export interface XPMultiplier {
  id: string;
  name: string;
  multiplier: number;
  reason: string;
  expiresAt?: string;
  source: string;
}

// ============================================================================
// LEADERBOARD TYPES
// ============================================================================

export interface Leaderboard {
  id: string;
  name: string;
  description: string;
  type: LeaderboardType;
  timeframe: LeaderboardTimeframe;
  category?: string;
  entries: LeaderboardEntry[];
  userRank?: number;
  userEntry?: LeaderboardEntry;
  updatedAt: string;
  totalParticipants: number;
}

export type LeaderboardType =
  | 'global'
  | 'friends'
  | 'local'
  | 'weekly'
  | 'seasonal'
  | 'event'
  | 'category';

export type LeaderboardTimeframe = 'daily' | 'weekly' | 'monthly' | 'seasonal' | 'all-time';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar?: string;
  score: number;
  change?: number; // Rank change since last update
  stats?: Partial<UserStats>;
  badge?: string;
  title?: string;
}

export interface LeaderboardSnapshot {
  leaderboardId: string;
  timeframe: LeaderboardTimeframe;
  timestamp: string;
  entries: LeaderboardEntry[];
}

// ============================================================================
// CHALLENGE TYPES
// ============================================================================

export interface Challenge {
  id: string;
  name: string;
  description: string;
  longDescription?: string;
  type: ChallengeType;
  difficulty: ChallengeDifficulty;
  category: string;
  objectives: ChallengeObjective[];
  rewards: ChallengeReward[];
  startTime: string;
  endTime: string;
  duration: number; // in hours
  active: boolean;
  completedCount: number;
  participantCount: number;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export type ChallengeType = 'daily' | 'weekly' | 'seasonal' | 'event' | 'special';

export type ChallengeDifficulty = 'easy' | 'medium' | 'hard' | 'extreme';

export interface ChallengeObjective {
  id: string;
  description: string;
  type: AchievementRequirementType;
  target: number;
  current: number;
  xp: number;
}

export interface ChallengeReward {
  type: 'xp' | 'badge' | 'title' | 'currency' | 'unlock';
  amount?: number;
  id?: string;
  name: string;
  description: string;
  icon?: string;
}

export interface ChallengeProgress {
  challengeId: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'expired';
  progress: Record<string, number>;
  startedAt?: string;
  completedAt?: string;
  objectives: Record<string, boolean>; // objectiveId -> completed
  rewardsClaimed: boolean;
}

// ============================================================================
// REWARD TYPES
// ============================================================================

export interface RewardBalance {
  grains: number; // Premium currency
  copper: number; // Basic currency
  tokens: Record<string, number>; // Event-specific tokens
}

export interface Reward {
  id: string;
  name: string;
  description: string;
  type: RewardType;
  rarity: RewardRarity;
  cost?: number;
  costCurrency?: 'grains' | 'copper' | 'token';
  tokenType?: string;
  icon: string;
  metadata?: Record<string, unknown>;
  available?: boolean;
  expiresAt?: string;
}

export type RewardType =
  | 'title'
  | 'theme'
  | 'avatar'
  | 'badge'
  | 'boost'
  | 'unlock'
  | 'currency';

export type RewardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface RewardRedemption {
  id: string;
  userId: string;
  rewardId: string;
  redeemedAt: string;
  cost: number;
  costCurrency: string;
}

export interface RewardIssuance {
  id: string;
  userId: string;
  rewardId: string;
  type: RewardType;
  amount?: number;
  reason: string;
  source: string;
  issuedAt: string;
  expiresAt?: string;
  claimed: boolean;
  claimedAt?: string;
}

// ============================================================================
// NOTIFICATION TYPES
// ============================================================================

export interface GamificationNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  icon?: string;
  actionUrl?: string;
  actionLabel?: string;
  priority: NotificationPriority;
  metadata: Record<string, unknown>;
  read: boolean;
  createdAt: string;
  expiresAt?: string;
}

export type NotificationType =
  | 'achievement_unlocked'
  | 'badge_earned'
  | 'level_up'
  | 'streak_milestone'
  | 'challenge_completed'
  | 'reward_earned'
  | 'leaderboard_ranked'
  | 'daily_login'
  | 'bonus_available';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

// ============================================================================
// EVENT TYPES
// ============================================================================

export interface GamificationEvent {
  eventType: string;
  userId: string;
  data: Record<string, unknown>;
  timestamp: string;
  sessionId?: string;
}

export interface ActivityEvent extends GamificationEvent {
  eventType: 'activity';
  activityType: XPEventType;
  amount?: number;
}

export interface ProgressEvent extends GamificationEvent {
  eventType: 'progress';
  achievementId?: string;
  challengeId?: string;
  objectiveType?: string;
  progress: number;
}

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

export interface GetProfileResponse {
  profile: UserGamificationProfile;
  notifications: GamificationNotification[];
}

export interface GetLeaderboardRequest {
  type?: LeaderboardType;
  timeframe?: LeaderboardTimeframe;
  category?: string;
  limit?: number;
  offset?: number;
}

export interface GetLeaderboardResponse {
  leaderboard: Leaderboard;
}

export interface AwardXPRequest {
  userId: string;
  type: XPEventType;
  amount: number;
  source: string;
  metadata?: Record<string, unknown>;
}

export interface AwardXPResponse {
  success: boolean;
  xpAwarded: number;
  multipliers: XPMultiplier[];
  newLevel?: number;
  levelUp?: boolean;
  totalXP: number;
}

export interface UpdateProgressRequest {
  userId: string;
  achievementId?: string;
  challengeId?: string;
  objectiveType: AchievementRequirementType;
  amount: number;
}

export interface UpdateProgressResponse {
  achievementsUnlocked: Achievement[];
  badgesEarned: Badge[];
  challengesCompleted: Challenge[];
  levelUp?: boolean;
  newLevel?: number;
}

export interface RedeemRewardRequest {
  userId: string;
  rewardId: string;
}

export interface RedeemRewardResponse {
  success: boolean;
  reward?: Reward;
  newBalance?: RewardBalance;
  error?: string;
}

export interface GetChallengesRequest {
  type?: ChallengeType;
  active?: boolean;
  includeProgress?: boolean;
}

export interface GetChallengesResponse {
  challenges: Challenge[];
  progress?: ChallengeProgress[];
}

export interface StartChallengeRequest {
  userId: string;
  challengeId: string;
}

export interface ClaimStreakBonusRequest {
  userId: string;
  days: number;
}

export interface ClaimStreakBonusResponse {
  success: boolean;
  bonusXP: number;
  reward?: Reward;
  newStreak: number;
}

// ============================================================================
// ANALYTICS TYPES
// ============================================================================

export interface EngagementMetrics {
  userId: string;
  period: string;
  dailyActiveMinutes: number;
  sessionsCount: number;
  xpEarned: number;
  achievementsUnlocked: number;
  challengesCompleted: number;
  engagementScore: number;
  retentionDay?: number;
}

export interface GamificationAnalytics {
  totalUsers: number;
  activeUsers: number;
  totalAchievementsUnlocked: number;
  totalBadgesEarned: number;
  averageLevel: number;
  averageSessionLength: number;
  topAchievements: Array<{ achievementId: string; count: number }>;
  topChallenges: Array<{ challengeId: string; completionRate: number }>;
  engagementDistribution: Record<string, number>;
}
