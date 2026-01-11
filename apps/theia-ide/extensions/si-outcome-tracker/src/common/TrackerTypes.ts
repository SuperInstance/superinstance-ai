/**
 * StudyLoG.AI - Outcome Tracker Common Types
 *
 * Comprehensive type definitions for tracking student progress,
 * outcomes, and reward signals across all learning stages.
 */

// ============================================================================
// Learning Stages
// ============================================================================

export type LearningStageId =
  | 'cognitive-mill'    // Learn how AI models work
  | 'intelligence-ranch' // Train and breed AI agents
  | 'sitka-sound'       // Multi-agent systems and game theory
  | 'digital-twins';    // Hardware deployment with NVIDIA

export interface LearningStage {
  id: LearningStageId;
  name: string;
  description: string;
  icon: string;
  color: string;
  modules: Module[];
  requiredSkills: string[];
  completionThreshold: number; // percentage required to advance
  estimatedHours: number;
  prerequisites: LearningStageId[];
  stageOrder: number;
}

export interface Module {
  id: string;
  stageId: LearningStageId;
  name: string;
  description: string;
  lessons: Lesson[];
  skills: string[];
  completionThreshold: number;
  estimatedMinutes: number;
  order: number;
}

export interface Lesson {
  id: string;
  moduleId: string;
  name: string;
  description: string;
  type: LessonType;
  contentUrl?: string;
  durationMinutes: number;
  difficulty: Difficulty;
  skills: string[];
  order: number;
  completionReward: number;
}

export type LessonType =
  | 'video'
  | 'interactive'
  | 'quiz'
  | 'exercise'
  | 'simulation'
  | 'godot-scene'
  | 'reading';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';

// ============================================================================
// Skills & Skill Tree
// ============================================================================

export interface Skill {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  tier: SkillTier;
  maxLevel: number;
  icon: string;
  prerequisites: string[]; // skill IDs
  parentSkill?: string; // for tree structure
  childSkills: string[]; // skill IDs
  unlocks: string[]; // achievement IDs
  xpRequired: number[];
  metadata?: SkillMetadata;
}

export type SkillCategory =
  | 'ai-fundamentals'
  | 'neural-networks'
  | 'agents'
  | 'game-theory'
  | 'hardware'
  | 'programming'
  | 'mathematics'
  | 'visualization';

export type SkillTier = 'basic' | 'intermediate' | 'advanced' | 'master' | 'legendary';

export interface SkillMetadata {
  godotScene?: string;
  shaderPath?: string;
  tutorialLink?: string;
  relatedAchievements?: string[];
}

export interface SkillProgress {
  skillId: string;
  currentLevel: number;
  currentXP: number;
  xpToNextLevel: number;
  totalXP: number;
  unlockedAt?: number;
  lastUpdated: number;
}

export interface SkillTreeNode {
  skill: Skill;
  progress: SkillProgress;
  position: { x: number; y: number };
  connections: string[]; // connected skill IDs
  isUnlocked: boolean;
  isAvailable: boolean; // can be unlocked
}

// ============================================================================
// Student Progress
// ============================================================================

export interface StudentProgress {
  userId: string;
  displayName: string;
  avatar?: string;
  currentStage: LearningStageId;
  overallProgress: number; // 0-100
  totalXP: number;
  level: number;
  stageProgress: StageProgress[];
  skills: SkillProgress[];
  achievements: Achievement[];
  activeGoals: Goal[];
  completedGoals: string[];
  statistics: StudentStatistics;
  preferences: StudentPreferences;
  streakDays: number;
  lastActiveAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface StageProgress {
  stageId: LearningStageId;
  startedAt?: number;
  completedAt?: number;
  progress: number; // 0-100
  completedModules: string[];
  currentModule?: string;
  totalXP: number;
  timeSpentMinutes: number;
}

export interface StudentStatistics {
  totalTimeSpentMinutes: number;
  lessonsCompleted: number;
  quizzesPassed: number;
  exercisesCompleted: number;
  simulationsRun: number;
  averageQuizScore: number;
  perfectQuizCount: number;
  fastestCompletion?: number;
  longestStreakDays: number;
  totalAchievements: number;
  totalSkills: number;
  favoriteCategory?: SkillCategory;
  activeDayCount: number;
}

export interface StudentPreferences {
  theme: 'light' | 'dark' | 'auto';
  notifications: NotificationPreferences;
  privacy: PrivacyPreferences;
  learning: LearningPreferences;
}

export interface NotificationPreferences {
  achievements: boolean;
  reminders: boolean;
  weeklyReport: boolean;
  milestoneAlerts: boolean;
  streakWarnings: boolean;
}

export interface PrivacyPreferences {
  showProgress: boolean;
  showAchievements: boolean;
  showLeaderboard: boolean;
  allowDataCollection: boolean;
}

export interface LearningPreferences {
  difficulty: Difficulty;
  autoplayVideos: boolean;
  showHints: boolean;
  adaptiveDifficulty: boolean;
}

// ============================================================================
// Achievements
// ============================================================================

export interface Achievement {
  id: string;
  name: string;
  description: string;
  longDescription?: string;
  icon: string;
  rarity: AchievementRarity;
  category: AchievementCategory;
  points: number;
  unlockedAt?: number;
  progress?: number; // 0-100 for progress-based achievements
  progressTarget?: number;
  hidden: boolean;
  secret?: boolean; // only revealed when unlocked
  requirements: AchievementRequirement[];
  rewards: AchievementReward[];
  metadata?: AchievementMetadata;
}

export type AchievementRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type AchievementCategory =
  | 'completion'
  | 'exploration'
  | 'mastery'
  | 'social'
  | 'speed'
  | 'streak'
  | 'secret';

export interface AchievementRequirement {
  type: RequirementType;
  description: string;
  target: number;
  current: number;
  completed: boolean;
}

export type RequirementType =
  | 'complete-lesson'
  | 'complete-module'
  | 'complete-stage'
  | 'skill-level'
  | 'skill-xp'
  | 'quiz-score'
  | 'streak-days'
  | 'time-spent'
  | 'simulation-count'
  | 'custom';

export interface AchievementReward {
  type: RewardType;
  amount: number;
  description: string;
}

export type RewardType = 'xp' | 'skill' | 'badge' | 'title' | 'avatar' | 'godot-asset';

export interface AchievementMetadata {
  godotScene?: string;
  shaderEffect?: string;
  soundEffect?: string;
  shareableImage?: string;
  relatedSkills?: string[];
}

// ============================================================================
// Rewards & Outcomes
// ============================================================================

export interface Reward {
  id: string;
  type: RewardType;
  amount: number;
  source: RewardSource;
  sourceId: string;
  description: string;
  grantedAt: number;
  expiresAt?: number;
  metadata?: Record<string, unknown>;
}

export type RewardSource =
  | 'lesson'
  | 'quiz'
  | 'achievement'
  | 'streak'
  | 'bonus'
  | 'challenge'
  | 'social';

export interface RewardHistory {
  rewards: Reward[];
  totalRewards: number;
  totalXP: number;
  periodStart: number;
  periodEnd: number;
}

export interface RewardTimeline {
  periods: RewardPeriod[];
  totalXP: number;
  averagePerDay: number;
  bestDay: { date: number; xp: number };
  trend: 'increasing' | 'stable' | 'decreasing';
}

export interface RewardPeriod {
  date: number;
  dateLabel: string;
  xp: number;
  count: number;
  sources: Record<RewardSource, number>;
  achievements?: string[];
}

// ============================================================================
// Goals
// ============================================================================

export interface Goal {
  id: string;
  title: string;
  description: string;
  type: GoalType;
  target: number;
  current: number;
  deadline?: number;
  createdAt: number;
  completedAt?: number;
  rewards: GoalReward[];
  recurrence?: GoalRecurrence;
}

export type GoalType =
  | 'complete-stage'
  | 'skill-level'
  | 'daily-xp'
  | 'streak-days'
  | 'achievement-count'
  | 'custom';

export type GoalRecurrence = 'daily' | 'weekly' | 'monthly';

export interface GoalReward {
  type: RewardType;
  amount: number;
}

// ============================================================================
// Outcome Analysis
// ============================================================================

export interface OutcomeAnalysis {
  studentId: string;
  period: DateRange;
  summary: OutcomeSummary;
  skillBreakdown: SkillBreakdown[];
  stageProgress: StageAnalysis[];
  learningVelocity: LearningVelocity;
  strengths: Strength[];
  improvements: Improvement[];
  recommendations: LearningRecommendation[];
  generatedAt: number;
}

export interface DateRange {
  start: number;
  end: number;
}

export interface OutcomeSummary {
  totalXP: number;
  xpGain: number;
  lessonsCompleted: number;
  skillsUnlocked: number;
  achievementsUnlocked: number;
  activeDays: number;
  averageSessionMinutes: number;
}

export interface SkillBreakdown {
  category: SkillCategory;
  totalXP: number;
  skillCount: number;
  averageLevel: number;
  completionPercent: number;
}

export interface StageAnalysis {
  stageId: LearningStageId;
  progress: number;
  modulesCompleted: number;
  totalModules: number;
  timeSpentMinutes: number;
  estimatedMinutesRemaining: number;
}

export interface LearningVelocity {
  xpPerHour: number;
  lessonsPerDay: number;
  skillsPerWeek: number;
  trend: 'accelerating' | 'steady' | 'decelerating';
  comparisonToAverage: number; // percentage
}

export interface Strength {
  category: SkillCategory;
  description: string;
  evidence: string[];
}

export interface Improvement {
  category: SkillCategory;
  description: string;
  suggestions: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface LearningRecommendation {
  type: RecommendationType;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  estimatedImpact: string;
  actions: RecommendationAction[];
}

export type RecommendationType =
  | 'focus-area'
  | 'skill-prerequisite'
  | 'review-concept'
  | 'try-simulation'
  | 'increase-streak'
  | 'join-community';

export interface RecommendationAction {
  label: string;
  action: string;
  targetId?: string;
}

// ============================================================================
// Progress Prediction
// ============================================================================

export interface ProgressPrediction {
  studentId: string;
  predictions: StagePrediction[];
  overallPrediction: OverallPrediction;
  confidence: number; // 0-1
  generatedAt: number;
  modelVersion: string;
}

export interface StagePrediction {
  stageId: LearningStageId;
  predictedCompletionDate: number;
  estimatedDaysRemaining: number;
  probability: number; // 0-1
  factors: PredictionFactor[];
  recommendations?: string[];
}

export interface OverallPrediction {
  allStagesCompletion: number;
  totalXPAtCompletion: number;
  projectedLevel: number;
  milestones: MilestonePrediction[];
}

export interface MilestonePrediction {
  name: string;
  description: string;
  predictedDate: number;
  xpTarget: number;
}

export interface PredictionFactor {
  factor: string;
  impact: number; // -1 to 1
  description: string;
}

// ============================================================================
// Leaderboard
// ============================================================================

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  avatar?: string;
  level: number;
  totalXP: number;
  stage: LearningStageId;
  change?: number; // rank change
}

export interface Leaderboard {
  period: LeaderboardPeriod;
  category: LeaderboardCategory;
  entries: LeaderboardEntry[];
  studentEntry?: LeaderboardEntry;
  lastUpdated: number;
}

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all-time';
export type LeaderboardCategory = 'xp' | 'level' | 'streak' | 'achievements' | 'skills';

// ============================================================================
// Export Types
// ============================================================================

export type ExportFormat = 'pdf' | 'json' | 'csv';

export interface ExportOptions {
  format: ExportFormat;
  includeSections: ExportSection[];
  dateRange?: DateRange;
  anonymize: boolean;
}

export type ExportSection =
  | 'summary'
  | 'skills'
  | 'achievements'
  | 'stage-progress'
  | 'rewards'
  | 'statistics'
  | 'predictions';

export interface ProgressReport {
  studentId: string;
  generatedAt: number;
  dateRange?: DateRange;
  format: ExportFormat;
  data: ReportData;
}

export interface ReportData {
  summary: ReportSummary;
  skills: SkillReportSection;
  achievements: AchievementReportSection;
  stageProgress: StageReportSection;
  rewards: RewardReportSection;
  statistics: StudentStatistics;
  predictions?: ProgressPrediction;
}

export interface ReportSummary {
  displayName: string;
  level: number;
  totalXP: number;
  currentStage: LearningStageId;
  overallProgress: number;
  streakDays: number;
}

export interface SkillReportSection {
  totalSkills: number;
  skills: SkillProgress[];
  categoryBreakdown: SkillBreakdown[];
}

export interface AchievementReportSection {
  total: number;
  unlocked: Achievement[];
  inProgress: Achievement[];
  locked: Achievement[];
  rarityBreakdown: Record<AchievementRarity, number>;
}

export interface StageReportSection {
  stages: StageReportEntry[];
}

export interface StageReportEntry {
  stage: LearningStage;
  progress: number;
  completedModules: string[];
  timeSpentMinutes: number;
}

export interface RewardReportSection {
  totalRewards: number;
  totalXP: number;
  recentRewards: Reward[];
}

// ============================================================================
// Constants
// ============================================================================

export const LEARNING_STAGES: Record<LearningStageId, LearningStage> = {
  'cognitive-mill': {
    id: 'cognitive-mill',
    name: 'Cognitive Mill',
    description: 'Learn how AI models work through visualization and interactive exploration',
    icon: 'fa-brain',
    color: '#8b5cf6',
    modules: [],
    requiredSkills: [],
    completionThreshold: 80,
    estimatedHours: 20,
    prerequisites: [],
    stageOrder: 1,
  },
  'intelligence-ranch': {
    id: 'intelligence-ranch',
    name: 'Intelligence Ranch',
    description: 'Train and breed AI agents with skill trees and personality systems',
    icon: 'fa-horse',
    color: '#22c55e',
    modules: [],
    requiredSkills: ['neural-basics', 'token-understanding'],
    completionThreshold: 75,
    estimatedHours: 30,
    prerequisites: ['cognitive-mill'],
    stageOrder: 2,
  },
  'sitka-sound': {
    id: 'sitka-sound',
    name: 'Sitka Sound',
    description: 'Multi-agent systems and game theory with flocking simulations',
    icon: 'fa-water',
    color: '#0ea5e9',
    modules: [],
    requiredSkills: ['agent-basics', 'training-fundamentals'],
    completionThreshold: 70,
    estimatedHours: 25,
    prerequisites: ['intelligence-ranch'],
    stageOrder: 3,
  },
  'digital-twins': {
    id: 'digital-twins',
    name: 'Digital Twins',
    description: 'Hardware deployment with NVIDIA acceleration and physics simulation',
    icon: 'fa-microchip',
    color: '#f59e0b',
    modules: [],
    requiredSkills: ['multi-agent-systems', 'game-theory-basics'],
    completionThreshold: 80,
    estimatedHours: 40,
    prerequisites: ['sitka-sound'],
    stageOrder: 4,
  },
};

export const ACHIEVEMENT_RARITY: Record<AchievementRarity, { color: string; points: number; glowColor: string }> = {
  common: { color: '#9ca3af', points: 10, glowColor: '#d1d5db' },
  uncommon: { color: '#22c55e', points: 25, glowColor: '#86efac' },
  rare: { color: '#3b82f6', points: 50, glowColor: '#93c5fd' },
  epic: { color: '#a855f7', points: 100, glowColor: '#c4b5fd' },
  legendary: { color: '#f59e0b', points: 250, glowColor: '#fcd34d' },
};

export const SKILL_CATEGORY_ICONS: Record<SkillCategory, string> = {
  'ai-fundamentals': 'fa-robot',
  'neural-networks': 'fa-project-diagram',
  'agents': 'fa-users',
  'game-theory': 'fa-chess',
  'hardware': 'fa-microchip',
  'programming': 'fa-code',
  'mathematics': 'fa-square-root-variable',
  'visualization': 'fa-chart-line',
};

export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  beginner: '#22c55e',
  intermediate: '#3b82f6',
  advanced: '#f59e0b',
  expert: '#ef4444',
};

export const STAGE_ICONS: Record<LearningStageId, string> = {
  'cognitive-mill': 'fa-brain',
  'intelligence-ranch': 'fa-horse',
  'sitka-sound': 'fa-water',
  'digital-twins': 'fa-microchip',
};

export const XP_PER_LEVEL = [
  0,     // Level 0-1
  100,   // Level 1-2
  250,   // Level 2-3
  500,   // Level 3-4
  1000,  // Level 4-5
  1750,  // Level 5-6
  3000,  // Level 6-7
  5000,  // Level 7-8
  8000,  // Level 8-9
  12500, // Level 9-10
  20000, // Level 10-11
  32000, // Level 11-12
  50000, // Level 12-13
  80000, // Level 13-14
  125000,// Level 14-15
  200000,// Level 15-16
  320000,// Level 16-17
  500000,// Level 17-18
  800000,// Level 18-19
  1250000,// Level 19-20
];

export function getXPForLevel(level: number): number {
  let total = 0;
  for (let i = 0; i < level && i < XP_PER_LEVEL.length; i++) {
    total += XP_PER_LEVEL[i];
  }
  return total;
}

export function getLevelFromXP(xp: number): number {
  let remaining = xp;
  let level = 0;
  for (let i = 0; i < XP_PER_LEVEL.length && remaining >= XP_PER_LEVEL[i]; i++) {
    remaining -= XP_PER_LEVEL[i];
    level = i + 1;
  }
  return level;
}

export function getXPToNextLevel(currentXP: number): number {
  const currentLevel = getLevelFromXP(currentXP);
  const xpForCurrentLevel = getXPForLevel(currentLevel);
  const xpForNextLevel = getXPForLevel(currentLevel + 1);
  return xpForNextLevel - currentXP;
}

// ============================================================================
// API Types
// ============================================================================

export interface ProgressQuery {
  userId: string;
  dateRange?: DateRange;
  includeSkills?: boolean;
  includeAchievements?: boolean;
  includeRewards?: boolean;
}

export interface ProgressUpdate {
  userId: string;
  type: UpdateType;
  data: UpdateData;
}

export type UpdateType =
  | 'lesson-complete'
  | 'skill-progress'
  | 'achievement-unlock'
  | 'reward-grant'
  | 'stage-progress';

export type UpdateData =
  | { lessonId: string; score?: number }
  | { skillId: string; xp: number }
  | { achievementId: string }
  | { reward: Reward }
  | { stageId: string; progress: number };
