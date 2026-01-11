/**
 * useProgress Hook
 *
 * Tracks learning progress, achievements, and skill tree completion
 * for the StudyLoG.AI mobile application.
 */

import { useState, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Learning stages
export enum LearningStage {
  COGNITIVE_MILL = 'cognitive-mill',
  INTELLIGENCE_RANCH = 'intelligence-ranch',
  SITKA_SOUND = 'sitka-sound',
  DIGITAL_TWINS = 'digital-twins',
}

// Achievement category
export enum AchievementCategory {
  COGNITIVE_MILL = 'cognitive-mill',
  AGENTS = 'agents',
  SKILLS = 'skills',
  SOCIAL = 'social',
  MILESTONES = 'milestones',
}

// Achievement rarity
export enum AchievementRarity {
  COMMON = 'common',
  RARE = 'rare',
  EPIC = 'epic',
  LEGENDARY = 'legendary',
}

// Achievement interface
export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  isUnlocked: boolean;
  unlockedAt?: number;
  progress?: number;
  maxProgress?: number;
  reward?: {
    type: 'xp' | 'currency' | 'agent' | 'cosmetic';
    amount?: number;
    id?: string;
  };
}

// Lesson progress
export interface LessonProgress {
  id: string;
  stage: LearningStage;
  title: string;
  isCompleted: boolean;
  isStarted: boolean;
  progress: number;
  completedAt?: number;
  startedAt?: number;
  score?: number;
  timeSpent: number; // milliseconds
}

// Skill tree node
export interface SkillNode {
  id: string;
  name: string;
  description: string;
  icon: string;
  isUnlocked: boolean;
  prerequisites: string[];
  position: { x: number; y: number };
  stage: LearningStage;
  cost: number;
}

// User progress data
export interface UserProgress {
  userId: string;
  currentStage: LearningStage;
  totalXP: number;
  level: number;
  levelProgress: number; // 0-100
  achievements: Achievement[];
  lessons: LessonProgress[];
  skillTree: SkillNode[];
  streak: {
    current: number;
    longest: number;
    lastActivity: number;
  };
  stats: {
    totalTimeSpent: number;
    lessonsCompleted: number;
    quizzesPassed: number;
    agentsCreated: number;
  };
}

// Hook return type
interface UseProgressReturn {
  progress: UserProgress | null;
  loading: boolean;
  error: string | null;
  // Actions
  loadProgress: (userId: string) => Promise<void>;
  saveProgress: () => Promise<void>;
  updateLessonProgress: (lessonId: string, progress: number) => Promise<void>;
  completeLesson: (lessonId: string, score?: number) => Promise<void>;
  startLesson: (lessonId: string) => Promise<void>;
  unlockAchievement: (achievementId: string) => Promise<boolean>;
  unlockSkillNode: (nodeId: string) => Promise<boolean>;
  addXP: (amount: number) => Promise<void>;
  updateStreak: () => Promise<void>;
  // Getters
  getStageProgress: (stage: LearningStage) => number;
  getUnlockedAchievements: () => Achievement[];
  getCompletedLessons: () => LessonProgress[];
  getNextLessons: () => LessonProgress[];
  canUnlockSkillNode: (nodeId: string) => boolean;
  // Level utilities
  getXPForNextLevel: (level: number) => number;
  getLevelFromXP: (xp: number) => number;
}

// Storage keys
const PROGRESS_STORAGE_KEY = '@studylog_user_progress';

// XP curve (exponential)
function getXPForLevel(level: number): number {
  return Math.floor(100 * Math.pow(1.5, level - 1));
}

// Initial progress template
function createInitialProgress(userId: string): UserProgress {
  const achievements: Achievement[] = [
    {
      id: 'first_lesson',
      name: 'First Steps',
      description: 'Complete your first lesson',
      category: AchievementCategory.MILESTONES,
      rarity: AchievementRarity.COMMON,
      icon: 'star',
      isUnlocked: false,
      reward: { type: 'xp', amount: 50 },
    },
    {
      id: 'streak_7',
      name: 'Week Warrior',
      description: 'Maintain a 7-day learning streak',
      category: AchievementCategory.MILESTONES,
      rarity: AchievementRarity.RARE,
      icon: 'fire',
      isUnlocked: false,
      maxProgress: 7,
      progress: 0,
      reward: { type: 'xp', amount: 200 },
    },
    {
      id: 'cognitive_master',
      name: 'Cognitive Mill Master',
      description: 'Complete all Cognitive Mill lessons',
      category: AchievementCategory.COGNITIVE_MILL,
      rarity: AchievementRarity.EPIC,
      icon: 'brain',
      isUnlocked: false,
      reward: { type: 'cosmetic', id: 'cognitive_master_badge' },
    },
  ];

  const skillTree: SkillNode[] = [
    {
      id: 'neural_basics',
      name: 'Neural Network Basics',
      description: 'Understand how neural networks learn',
      icon: 'network',
      isUnlocked: false,
      prerequisites: [],
      position: { x: 0, y: 0 },
      stage: LearningStage.COGNITIVE_MILL,
      cost: 50,
    },
    {
      id: 'token_flow',
      name: 'Token Flow',
      description: 'Visualize token processing',
      icon: 'flow',
      isUnlocked: false,
      prerequisites: ['neural_basics'],
      position: { x: 1, y: 0 },
      stage: LearningStage.COGNITIVE_MILL,
      cost: 75,
    },
    {
      id: 'attention_mechanism',
      name: 'Attention Mechanism',
      description: 'Learn how models focus on context',
      icon: 'eye',
      isUnlocked: false,
      prerequisites: ['token_flow'],
      position: { x: 2, y: 0 },
      stage: LearningStage.COGNITIVE_MILL,
      cost: 100,
    },
  ];

  return {
    userId,
    currentStage: LearningStage.COGNITIVE_MILL,
    totalXP: 0,
    level: 1,
    levelProgress: 0,
    achievements,
    lessons: [],
    skillTree,
    streak: {
      current: 0,
      longest: 0,
      lastActivity: 0,
    },
    stats: {
      totalTimeSpent: 0,
      lessonsCompleted: 0,
      quizzesPassed: 0,
      agentsCreated: 0,
    },
  };
}

/**
 * Hook for progress tracking
 */
export function useProgress(): UseProgressReturn {
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Load progress for a user
  const loadProgress = useCallback(async (userId: string) => {
    setLoading(true);
    setError(null);
    setCurrentUserId(userId);

    try {
      const progressData = await AsyncStorage.getItem(
        `${PROGRESS_STORAGE_KEY}_${userId}`
      );

      if (progressData) {
        setProgress(JSON.parse(progressData));
      } else {
        const newProgress = createInitialProgress(userId);
        setProgress(newProgress);
        await AsyncStorage.setItem(
          `${PROGRESS_STORAGE_KEY}_${userId}`,
          JSON.stringify(newProgress)
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load progress');
    } finally {
      setLoading(false);
    }
  }, []);

  // Save progress to storage
  const saveProgress = useCallback(async () => {
    if (!progress || !currentUserId) {
      return;
    }

    try {
      await AsyncStorage.setItem(
        `${PROGRESS_STORAGE_KEY}_${currentUserId}`,
        JSON.stringify(progress)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save progress');
    }
  }, [progress, currentUserId]);

  // Add XP and handle level ups
  const addXP = useCallback(async (amount: number) => {
    if (!progress) {
      return;
    }

    const newTotalXP = progress.totalXP + amount;
    const currentLevel = progress.level;
    const requiredXP = getXPForLevel(currentLevel + 1);

    let newLevel = currentLevel;
    let newLevelProgress = progress.levelProgress;

    if (newTotalXP >= requiredXP) {
      newLevel = currentLevel + 1;
      newLevelProgress = 0;

      // Check for multiple level ups
      let nextRequired = getXPForLevel(newLevel + 1);
      while (newTotalXP >= nextRequired) {
        newLevel++;
        nextRequired = getXPForLevel(newLevel + 1);
      }

      // Calculate progress toward next level
      const previousRequired = getXPForLevel(newLevel);
      newLevelProgress = Math.round(
        ((newTotalXP - previousRequired) / (nextRequired - previousRequired)) * 100
      );
    } else {
      // Calculate progress within current level
      const previousRequired = getXPForLevel(currentLevel);
      newLevelProgress = Math.round(
        ((newTotalXP - previousRequired) / (requiredXP - previousRequired)) * 100
      );
    }

    const updatedProgress = {
      ...progress,
      totalXP: newTotalXP,
      level: newLevel,
      levelProgress: Math.min(newLevelProgress, 100),
    };

    setProgress(updatedProgress);
    await saveProgress();
  }, [progress, saveProgress]);

  // Update lesson progress
  const updateLessonProgress = useCallback(async (lessonId: string, progressValue: number) => {
    if (!progress) {
      return;
    }

    const lessonIndex = progress.lessons.findIndex((l) => l.id === lessonId);

    let updatedLessons = [...progress.lessons];

    if (lessonIndex >= 0) {
      updatedLessons[lessonIndex] = {
        ...updatedLessons[lessonIndex],
        progress: progressValue,
      };
    } else {
      // This shouldn't happen, but handle it
      updatedLessons.push({
        id: lessonId,
        stage: progress.currentStage,
        title: 'Unknown Lesson',
        isCompleted: false,
        isStarted: true,
        progress: progressValue,
        startedAt: Date.now(),
        timeSpent: 0,
      });
    }

    setProgress({ ...progress, lessons: updatedLessons });
    await saveProgress();
  }, [progress, saveProgress]);

  // Start a lesson
  const startLesson = useCallback(async (lessonId: string) => {
    if (!progress) {
      return;
    }

    const existingLesson = progress.lessons.find((l) => l.id === lessonId);

    if (existingLesson) {
      if (!existingLesson.isStarted) {
        const updatedLessons = progress.lessons.map((l) =>
          l.id === lessonId
            ? { ...l, isStarted: true, startedAt: Date.now() }
            : l
        );
        setProgress({ ...progress, lessons: updatedLessons });
        await saveProgress();
      }
    } else {
      // Add new lesson (in real app, this would fetch lesson details)
      const newLesson: LessonProgress = {
        id: lessonId,
        stage: progress.currentStage,
        title: 'New Lesson',
        isCompleted: false,
        isStarted: true,
        progress: 0,
        startedAt: Date.now(),
        timeSpent: 0,
      };

      setProgress({ ...progress, lessons: [...progress.lessons, newLesson] });
      await saveProgress();
    }
  }, [progress, saveProgress]);

  // Complete a lesson
  const completeLesson = useCallback(async (lessonId: string, score?: number) => {
    if (!progress) {
      return;
    }

    const lessonIndex = progress.lessons.findIndex((l) => l.id === lessonId);

    if (lessonIndex < 0) {
      return;
    }

    const lesson = progress.lessons[lessonIndex];

    if (lesson.isCompleted) {
      return; // Already completed
    }

    const updatedLessons = [...progress.lessons];
    updatedLessons[lessonIndex] = {
      ...lesson,
      isCompleted: true,
      progress: 100,
      completedAt: Date.now(),
      score,
    };

    // Calculate XP reward
    const baseXP = 100;
    const scoreBonus = score ? Math.round((score / 100) * 50) : 0;
    const xpReward = baseXP + scoreBonus;

    // Update stats
    const newStats = {
      ...progress.stats,
      lessonsCompleted: progress.stats.lessonsCompleted + 1,
      quizzesPassed: progress.stats.quizzesPassed + (score !== undefined ? 1 : 0),
    };

    // Check for achievements
    const firstLesson = progress.achievements.find((a) => a.id === 'first_lesson');
    let updatedAchievements = [...progress.achievements];

    if (firstLesson && !firstLesson.isUnlocked && progress.stats.lessonsCompleted === 0) {
      const firstLessonIndex = updatedAchievements.findIndex((a) => a.id === 'first_lesson');
      updatedAchievements[firstLessonIndex] = {
        ...firstLesson,
        isUnlocked: true,
        unlockedAt: Date.now(),
      };
    }

    setProgress({
      ...progress,
      lessons: updatedLessons,
      stats: newStats,
      achievements: updatedAchievements,
    });

    await saveProgress();
    await addXP(xpReward);
  }, [progress, saveProgress, addXP]);

  // Unlock an achievement
  const unlockAchievement = useCallback(async (achievementId: string): Promise<boolean> => {
    if (!progress) {
      return false;
    }

    const achievementIndex = progress.achievements.findIndex((a) => a.id === achievementId);

    if (achievementIndex < 0) {
      return false;
    }

    const achievement = progress.achievements[achievementIndex];

    if (achievement.isUnlocked) {
      return false; // Already unlocked
    }

    const updatedAchievements = [...progress.achievements];
    updatedAchievements[achievementIndex] = {
      ...achievement,
      isUnlocked: true,
      unlockedAt: Date.now(),
    };

    setProgress({ ...progress, achievements: updatedAchievements });

    // Grant reward
    if (achievement.reward) {
      if (achievement.reward.type === 'xp' && achievement.reward.amount) {
        await addXP(achievement.reward.amount);
      }
    }

    await saveProgress();
    return true;
  }, [progress, saveProgress, addXP]);

  // Unlock a skill tree node
  const unlockSkillNode = useCallback(async (nodeId: string): Promise<boolean> => {
    if (!progress) {
      return false;
    }

    const nodeIndex = progress.skillTree.findIndex((n) => n.id === nodeId);

    if (nodeIndex < 0) {
      return false;
    }

    const node = progress.skillTree[nodeIndex];

    if (node.isUnlocked) {
      return false; // Already unlocked
    }

    if (!canUnlockSkillNode(progress, nodeId)) {
      return false; // Prerequisites not met
    }

    if (progress.totalXP < node.cost) {
      return false; // Not enough XP
    }

    // Unlock the node
    const updatedSkillTree = [...progress.skillTree];
    updatedSkillTree[nodeIndex] = {
      ...node,
      isUnlocked: true,
    };

    setProgress({ ...progress, skillTree: updatedSkillTree });
    await saveProgress();
    return true;
  }, [progress, saveProgress]);

  // Update streak
  const updateStreak = useCallback(async () => {
    if (!progress) {
      return;
    }

    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const lastActivity = progress.streak.lastActivity;

    let newCurrent = progress.streak.current;
    let newLongest = progress.streak.longest;

    if (lastActivity === 0) {
      // First activity
      newCurrent = 1;
    } else if (now - lastActivity < oneDay * 1.5) {
      // Within 1.5 days, continue streak
      if (now - lastActivity > oneDay * 0.5) {
        newCurrent = Math.min(newCurrent + 1, 365); // Cap at 365
      }
    } else {
      // Streak broken
      newCurrent = 1;
    }

    newLongest = Math.max(newLongest, newCurrent);

    setProgress({
      ...progress,
      streak: {
        current: newCurrent,
        longest: newLongest,
        lastActivity: now,
      },
    });

    await saveProgress();

    // Check for streak achievements
    if (newCurrent >= 7) {
      await unlockAchievement('streak_7');
    }
  }, [progress, saveProgress, unlockAchievement]);

  // Getter functions
  const getStageProgress = useCallback((stage: LearningStage): number => {
    if (!progress) {
      return 0;
    }

    const stageLessons = progress.lessons.filter((l) => l.stage === stage);
    if (stageLessons.length === 0) {
      return 0;
    }

    const completedCount = stageLessons.filter((l) => l.isCompleted).length;
    return Math.round((completedCount / stageLessons.length) * 100);
  }, [progress]);

  const getUnlockedAchievements = useCallback((): Achievement[] => {
    if (!progress) {
      return [];
    }
    return progress.achievements.filter((a) => a.isUnlocked);
  }, [progress]);

  const getCompletedLessons = useCallback((): LessonProgress[] => {
    if (!progress) {
      return [];
    }
    return progress.lessons.filter((l) => l.isCompleted);
  }, [progress]);

  const getNextLessons = useCallback((): LessonProgress[] => {
    if (!progress) {
      return [];
    }

    // Get lessons that are started but not completed
    const inProgress = progress.lessons.filter(
      (l) => l.isStarted && !l.isCompleted
    );

    if (inProgress.length > 0) {
      return inProgress;
    }

    // Get first unstarted lesson from current stage
    return progress.lessons
      .filter((l) => l.stage === progress.currentStage && !l.isStarted)
      .slice(0, 3);
  }, [progress]);

  const canUnlockSkillNode = useCallback((nodeId: string): boolean => {
    if (!progress) {
      return false;
    }

    const node = progress.skillTree.find((n) => n.id === nodeId);
    if (!node) {
      return false;
    }

    if (node.isUnlocked) {
      return true;
    }

    // Check prerequisites
    const prerequisitesUnlocked = node.prerequisites.every((prereqId) => {
      const prereq = progress.skillTree.find((n) => n.id === prereqId);
      return prereq?.isUnlocked ?? false;
    });

    // Check XP
    const hasEnoughXP = progress.totalXP >= node.cost;

    return prerequisitesUnlocked && hasEnoughXP;
  }, [progress]);

  const getXPForNextLevel = useCallback((level: number): number => {
    return getXPForLevel(level + 1);
  }, []);

  const getLevelFromXP = useCallback((xp: number): number => {
    let level = 1;
    while (xp >= getXPForLevel(level + 1)) {
      level++;
    }
    return level;
  }, []);

  return {
    progress,
    loading,
    error,
    loadProgress,
    saveProgress,
    updateLessonProgress,
    completeLesson,
    startLesson,
    unlockAchievement,
    unlockSkillNode,
    addXP,
    updateStreak,
    getStageProgress,
    getUnlockedAchievements,
    getCompletedLessons,
    getNextLessons,
    canUnlockSkillNode,
    getXPForNextLevel,
    getLevelFromXP,
  };
}

export default useProgress;
