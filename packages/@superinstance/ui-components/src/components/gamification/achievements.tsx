/**
 * Gamification Components
 *
 * Family-friendly achievement and celebration system:
 * - Achievement badges with unlock animations
 * - Progress tracking with visual rewards
 * - Leaderboards with friendly competition
 * - Daily streaks and challenges
 * - Celebration effects
 * - XP and leveling system
 *
 * Designed to encourage learning and creativity together.
 */

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';
import { useAccessibility } from '../../contexts/accessibility-context';
import { ConfettiExplosion, AchievementUnlock } from '../juice/particles';

// ============================================================================
// Types
// ============================================================================

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  category: 'creativity' | 'collaboration' | 'learning' | 'milestone';
  unlocked?: boolean;
  unlockedAt?: Date;
  progress?: number;
  maxProgress?: number;
  xp?: number;
}

export interface UserProfile {
  id: string;
  name: string;
  avatar?: string;
  level: number;
  xp: number;
  xpToNextLevel: number;
  achievements: Achievement[];
  currentStreak: number;
  longestStreak: number;
}

// ============================================================================
// Achievement Badge Component
// ============================================================================

export interface AchievementBadgeProps {
  achievement: Achievement;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showProgress?: boolean;
  onClick?: () => void;
  className?: string;
}

export const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievement,
  size = 'md',
  showProgress = true,
  onClick,
  className,
}) => {
  const [showUnlock, setShowUnlock] = React.useState(false);

  const sizeStyles = {
    sm: 'w-12 h-12 text-lg',
    md: 'w-16 h-16 text-2xl',
    lg: 'w-24 h-24 text-4xl',
    xl: 'w-32 h-32 text-5xl',
  };

  const rarityStyles = {
    common: 'from-gray-400 to-gray-500 border-gray-400',
    rare: 'from-blue-400 to-blue-600 border-blue-500',
    epic: 'from-purple-400 to-purple-600 border-purple-500',
    legendary: 'from-yellow-400 to-orange-500 border-yellow-500',
  };

  const rarityGlow = {
    common: '',
    rare: 'shadow-blue-500/50',
    epic: 'shadow-purple-500/50',
    legendary: 'shadow-yellow-500/50 animate-pulse',
  };

  const handleClick = () => {
    if (!achievement.unlocked) return;
    setShowUnlock(true);
    onClick?.();
  };

  return (
    <>
      <div
        className={cn(
          'relative cursor-pointer transition-all hover:scale-105',
          !achievement.unlocked && 'opacity-50 grayscale hover:grayscale-0',
          className
        )}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        aria-label={`${achievement.title}: ${achievement.description}`}
        aria-pressed={achievement.unlocked}
      >
        {/* Badge */}
        <div
          className={cn(
            'relative rounded-full bg-gradient-to-br border-4 flex items-center justify-center shadow-lg',
            sizeStyles[size],
            rarityStyles[achievement.rarity],
            achievement.unlocked && rarityGlow[achievement.rarity]
          )}
        >
          <span role="img" aria-label={achievement.title}>
            {achievement.icon}
          </span>

          {/* Lock overlay for locked achievements */}
          {!achievement.unlocked && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-full">
              <svg className="w-1/3 h-1/3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
              </svg>
            </div>
          )}
        </div>

        {/* Progress bar for in-progress achievements */}
        {showProgress &&
          achievement.progress !== undefined &&
          achievement.maxProgress !== undefined &&
          achievement.progress < achievement.maxProgress && (
            <div className="mt-2 w-full">
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{
                    width: `${(achievement.progress / achievement.maxProgress) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1 text-center">
                {achievement.progress}/{achievement.maxProgress}
              </p>
            </div>
          )}
      </div>

      {/* Unlock animation */}
      {showUnlock && achievement.unlocked && (
        <AchievementUnlock
          title={achievement.title}
          description={achievement.description}
          icon={achievement.icon}
          onComplete={() => setShowUnlock(false)}
        />
      )}
    </>
  );
};

// ============================================================================
// Achievement Grid Component
// ============================================================================

export interface AchievementGridProps {
  achievements: Achievement[];
  onAchievementClick?: (achievement: Achievement) => void;
  filter?: 'all' | 'unlocked' | 'locked' | 'in-progress';
  category?: Achievement['category'];
  className?: string;
}

export const AchievementGrid: React.FC<AchievementGridProps> = ({
  achievements,
  onAchievementClick,
  filter = 'all',
  category,
  className,
}) => {
  const [selectedRarity, setSelectedRarity] = React.useState<'all' | Achievement['rarity']>('all');

  const filteredAchievements = achievements.filter((achievement) => {
    if (filter === 'unlocked' && !achievement.unlocked) return false;
    if (filter === 'locked' && achievement.unlocked) return false;
    if (filter === 'in-progress' && achievement.unlocked) return false;
    if (category && achievement.category !== category) return false;
    if (selectedRarity !== 'all' && achievement.rarity !== selectedRarity) return false;
    return true;
  });

  const stats = {
    total: achievements.length,
    unlocked: achievements.filter((a) => a.unlocked).length,
    inProgress: achievements.filter(
      (a) => !a.unlocked && a.progress !== undefined && a.progress > 0
    ).length,
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="text-center p-4 bg-muted rounded-lg">
          <div className="text-2xl font-bold text-primary">{stats.total}</div>
          <div className="text-sm text-muted-foreground">Total</div>
        </div>
        <div className="text-center p-4 bg-muted rounded-lg">
          <div className="text-2xl font-bold text-green-600">{stats.unlocked}</div>
          <div className="text-sm text-muted-foreground">Unlocked</div>
        </div>
        <div className="text-center p-4 bg-muted rounded-lg">
          <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
          <div className="text-sm text-muted-foreground">In Progress</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={selectedRarity}
          onChange={(e) => setSelectedRarity(e.target.value as typeof selectedRarity)}
          className="px-3 py-1.5 rounded-md border bg-background"
          aria-label="Filter by rarity"
        >
          <option value="all">All Rarities</option>
          <option value="common">Common</option>
          <option value="rare">Rare</option>
          <option value="epic">Epic</option>
          <option value="legendary">Legendary</option>
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {filteredAchievements.map((achievement) => (
          <div key={achievement.id} className="flex flex-col items-center gap-2">
            <AchievementBadge
              achievement={achievement}
              onClick={() => onAchievementClick?.(achievement)}
            />
            <p className="text-xs text-center font-medium line-clamp-2">{achievement.title}</p>
          </div>
        ))}
      </div>

      {filteredAchievements.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p>No achievements found for this filter.</p>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// User Level Card Component
// ============================================================================

export interface UserLevelCardProps {
  user: UserProfile;
  className?: string;
}

export const UserLevelCard: React.FC<UserLevelCardProps> = ({ user, className }) => {
  const levelProgress = (user.xp / user.xpToNextLevel) * 100;

  return (
    <div
      className={cn(
        'bg-gradient-to-br from-primary/10 to-secondary/10 rounded-xl p-6 border-2',
        className
      )}
    >
      {/* User Info */}
      <div className="flex items-center gap-4 mb-4">
        <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-white text-2xl font-bold">
          {user.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
          ) : (
            user.name.charAt(0).toUpperCase()
          )}
        </div>
        <div className="flex-1">
          <h3 className="font-bold text-lg">{user.name}</h3>
          <p className="text-sm text-muted-foreground">Level {user.level}</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-primary">{user.xp}</div>
          <div className="text-xs text-muted-foreground">XP</div>
        </div>
      </div>

      {/* Level Progress */}
      <div className="mb-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-muted-foreground">Progress to Level {user.level + 1}</span>
          <span className="font-medium">{user.xp} / {user.xpToNextLevel} XP</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-500 relative"
            style={{ width: `${levelProgress}%` }}
          >
            <div className="absolute inset-0 bg-white/20 animate-shimmer" />
          </div>
        </div>
      </div>

      {/* Streaks */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-background/50 rounded-lg p-3 text-center">
          <div className="text-xl font-bold text-orange-500 flex items-center justify-center gap-1">
            🔥 {user.currentStreak}
          </div>
          <div className="text-xs text-muted-foreground">Current Streak</div>
        </div>
        <div className="bg-background/50 rounded-lg p-3 text-center">
          <div className="text-xl font-bold text-yellow-500 flex items-center justify-center gap-1">
            🏆 {user.longestStreak}
          </div>
          <div className="text-xs text-muted-foreground">Best Streak</div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Leaderboard Component
// ============================================================================

export interface LeaderboardEntry {
  rank: number;
  user: Omit<UserProfile, 'achievements'>;
  change?: 'up' | 'down' | 'same';
}

export interface LeaderboardProps {
  entries: LeaderboardEntry[];
  currentUser?: string;
  period?: 'daily' | 'weekly' | 'monthly' | 'all-time';
  className?: string;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  entries,
  currentUser,
  period = 'weekly',
  className,
}) => {
  const [selectedPeriod, setSelectedPeriod] = React.useState(period);

  const topThree = entries.slice(0, 3);
  const remainingEntries = entries.slice(3);

  const rankIcons = ['🥇', '🥈', '🥉'];

  return (
    <div className={cn('space-y-4', className)}>
      {/* Period Selector */}
      <div className="flex gap-2 p-1 bg-muted rounded-lg">
        {(['daily', 'weekly', 'monthly', 'all-time'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setSelectedPeriod(p)}
            className={cn(
              'px-3 py-1.5 text-sm font-medium rounded-md transition-all capitalize',
              selectedPeriod === p
                ? 'bg-background shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
            aria-pressed={selectedPeriod === p}
          >
            {p === 'all-time' ? 'All Time' : p}
          </button>
        ))}
      </div>

      {/* Podium */}
      <div className="flex items-end justify-center gap-4 mb-6">
        {topThree.map((entry, index) => {
          const heights = ['h-24', 'h-32', 'h-20'];
          const colors = ['from-gray-300', 'from-gray-400', 'from-orange-300'];

          return (
            <div
              key={entry.user.id}
              className={cn(
                'flex flex-col items-center',
                entry.user.id === currentUser && 'ring-2 ring-primary ring-offset-2 rounded-lg'
              )}
            >
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-white text-xl font-bold mb-2">
                {entry.user.avatar ? (
                  <img src={entry.user.avatar} alt={entry.user.name} className="w-full h-full rounded-full object-cover" />
                ) : (
                  entry.user.name.charAt(0).toUpperCase()
                )}
              </div>
              <div
                className={cn(
                  'w-20 bg-gradient-to-t rounded-t-lg flex flex-col items-center justify-end pb-2',
                  heights[index],
                  colors[index]
                )}
              >
                <span className="text-3xl mb-1">{rankIcons[index]}</span>
                <span className="text-xs font-medium text-center">{entry.user.name}</span>
                <span className="text-xs text-muted-foreground">{entry.user.level}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Remaining Entries */}
      <div className="space-y-2">
        {remainingEntries.map((entry) => (
          <div
            key={entry.user.id}
            className={cn(
              'flex items-center gap-3 p-3 rounded-lg bg-muted/50 transition-all hover:bg-muted',
              entry.user.id === currentUser && 'ring-2 ring-primary'
            )}
          >
            <div className="w-8 text-center font-bold text-muted-foreground">#{entry.rank}</div>
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold">
              {entry.user.avatar ? (
                <img src={entry.user.avatar} alt={entry.user.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                entry.user.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex-1">
              <div className="font-medium">{entry.user.name}</div>
              <div className="text-xs text-muted-foreground">Level {entry.user.level}</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-primary">{entry.user.xp} XP</div>
              {entry.change && (
                <div className="text-xs">
                  {entry.change === 'up' && <span className="text-green-600">↑</span>}
                  {entry.change === 'down' && <span className="text-red-600">↓</span>}
                  {entry.change === 'same' && <span className="text-muted-foreground">-</span>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Daily Challenge Component
// ============================================================================

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  icon: string;
  xp: number;
  completed: boolean;
  progress?: number;
  maxProgress?: number;
  expiresAt: Date;
}

export interface DailyChallengesProps {
  challenges: DailyChallenge[];
  onChallengeComplete?: (challengeId: string) => void;
  className?: string;
}

export const DailyChallenges: React.FC<DailyChallengesProps> = ({
  challenges,
  onChallengeComplete,
  className,
}) => {
  const [completedCount, setCompletedCount] = React.useState(
    challenges.filter((c) => c.completed).length
  );

  const allCompleted = completedCount === challenges.length;

  React.useEffect(() => {
    if (allCompleted) {
      // Trigger celebration
      ConfettiExplosion({ onComplete: () => {} });
    }
  }, [allCompleted]);

  const handleComplete = (challengeId: string) => {
    onChallengeComplete?.(challengeId);
    setCompletedCount((prev) => prev + 1);
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg">Daily Challenges</h3>
          <p className="text-sm text-muted-foreground">
            {completedCount} of {challenges.length} completed
          </p>
        </div>
        {allCompleted && (
          <div className="text-2xl animate-bounce">🎉</div>
        )}
      </div>

      {/* Challenges */}
      <div className="space-y-3">
        {challenges.map((challenge) => (
          <div
            key={challenge.id}
            className={cn(
              'p-4 rounded-lg border-2 transition-all',
              challenge.completed
                ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                : 'bg-background border-border'
            )}
          >
            <div className="flex items-start gap-3">
              <div className="text-3xl">{challenge.icon}</div>
              <div className="flex-1">
                <div className="flex items-start justify-between mb-1">
                  <h4 className={cn('font-semibold', challenge.completed && 'line-through')}>
                    {challenge.title}
                  </h4>
                  <div className="flex items-center gap-1 text-sm font-medium text-primary">
                    <span>⭐</span>
                    <span>{challenge.xp} XP</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-2">{challenge.description}</p>

                {/* Progress */}
                {challenge.progress !== undefined &&
                  challenge.maxProgress !== undefined &&
                  !challenge.completed && (
                    <div className="mb-2">
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{
                            width: `${(challenge.progress / challenge.maxProgress) * 100}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {challenge.progress} / {challenge.maxProgress}
                      </p>
                    </div>
                  )}

                {/* Complete Button */}
                {!challenge.completed &&
                  challenge.progress === challenge.maxProgress && (
                    <button
                      onClick={() => handleComplete(challenge.id)}
                      className="w-full py-2 px-4 bg-primary text-primary-foreground rounded-md font-medium hover:bg-primary/90 transition-colors"
                    >
                      Claim Reward
                    </button>
                  )}

                {challenge.completed && (
                  <div className="flex items-center gap-1 text-sm text-green-600">
                    <span className="text-lg">✓</span>
                    <span>Completed!</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
