/**
 * AchievementBadge Component
 *
 * Display achievement badges with unlock animations and progress tracking.
 * Supports various badge types and rarity levels.
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Pressable,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { Achievement, AchievementCategory, AchievementRarity } from '../../hooks/useProgress';

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Badge size variants
export type BadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Props interface
export interface AchievementBadgeProps {
  achievement: Achievement;
  size?: BadgeSize;
  showProgress?: boolean;
  onPress?: () => void;
  style?: any;
}

// Badge size configurations
const SIZE_CONFIGS: Record<BadgeSize, { container: number; icon: number; fontSize: number }> = {
  xs: { container: 40, icon: 16, fontSize: 8 },
  sm: { container: 56, icon: 24, fontSize: 10 },
  md: { container: 72, icon: 32, fontSize: 12 },
  lg: { container: 96, icon: 44, fontSize: 14 },
  xl: { container: 128, icon: 64, fontSize: 18 },
};

// Rarity colors
const RARITY_COLORS: Record<AchievementRarity, { primary: string; secondary: string; glow: string }> = {
  common: { primary: '#9E9E9E', secondary: '#E0E0E0', glow: 'rgba(158, 158, 158, 0.3)' },
  rare: { primary: '#2196F3', secondary: '#64B5F6', glow: 'rgba(33, 150, 243, 0.4)' },
  epic: { primary: '#9C27B0', secondary: '#BA68C8', glow: 'rgba(156, 39, 176, 0.4)' },
  legendary: { primary: '#FF9800', secondary: '#FFB74D', glow: 'rgba(255, 152, 0, 0.5)' },
};

// Category icons
const CATEGORY_ICONS: Record<AchievementCategory, string> = {
  [AchievementCategory.COGNITIVE_MILL]: '🧠',
  [AchievementCategory.AGENTS]: '🤖',
  [AchievementCategory.SKILLS]: '⭐',
  [AchievementCategory.SOCIAL]: '👥',
  [AchievementCategory.MILESTONES]: '🏆',
};

/**
 * AchievementBadge Component
 *
 * Displays an achievement badge with animations.
 */
export const AchievementBadge: React.FC<AchievementBadgeProps> = React.memo((props) => {
  const {
    achievement,
    size = 'md',
    showProgress = true,
    onPress,
    style,
  } = props;

  const theme = useTheme();
  const sizeConfig = SIZE_CONFIGS[size];
  const rarity = RARITY_COLORS[achievement.rarity];
  const categoryIcon = CATEGORY_ICONS[achievement.category];

  // Animation values
  const [pulseAnim] = useState(new Animated.Value(1));
  const [shineAnim] = useState(new Animated.Value(0));
  const [unlockAnim] = useState(new Animated.Value(0));

  // Run unlock animation when badge is unlocked
  useEffect(() => {
    if (achievement.isUnlocked) {
      Animated.sequence([
        Animated.timing(unlockAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.05,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: true,
            }),
          ])
        ),
      ]).start();
    }
  }, [achievement.isUnlocked]);

  // Shine animation
  useEffect(() => {
    const shineInterval = setInterval(() => {
      if (achievement.isUnlocked) {
        Animated.sequence([
          Animated.timing(shineAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(shineAnim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]).start();
      }
    }, 3000);

    return () => clearInterval(shineInterval);
  }, [achievement.isUnlocked]);

  // Calculate progress
  const progress = achievement.maxProgress && achievement.progress
    ? (achievement.progress / achievement.maxProgress) * 100
    : achievement.isUnlocked ? 100 : 0;

  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <Animated.View
        style={[
          styles.badgeContainer,
          {
            width: sizeConfig.container,
            height: sizeConfig.container,
            backgroundColor: achievement.isUnlocked ? rarity.primary : '#E0E0E0',
            transform: [
              { scale: unlockAnim.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0.3, 1.1, 1],
              })},
              { scale: pulseAnim },
            ],
          },
          !achievement.isUnlocked && styles.badgeLocked,
          style,
        ]}
      >
        {/* Shine effect */}
        {achievement.isUnlocked && (
          <Animated.View
            style={[
              styles.shine,
              {
                opacity: shineAnim,
              },
            ]}
          >
            <View style={styles.shineLine} />
          </Animated.View>
        )}

        {/* Badge icon */}
        <View style={styles.badgeIconContainer}>
          <Text style={{ fontSize: sizeConfig.icon }}>
            {achievement.icon || categoryIcon}
          </Text>
        </View>

        {/* Rarity indicator */}
        {achievement.isUnlocked && size !== 'xs' && (
          <View style={[styles.rarityIndicator, { backgroundColor: rarity.secondary }]}>
            <Text style={[styles.rarityText, { fontSize: sizeConfig.fontSize }]}>
              {achievement.rarity.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}

        {/* Lock overlay */}
        {!achievement.isUnlocked && (
          <View style={styles.lockOverlay}>
            <Text style={[styles.lockIcon, { fontSize: sizeConfig.icon * 0.6 }]}>
              🔒
            </Text>
          </View>
        )}
      </Animated.View>

      {/* Progress bar for small badges */}
      {showProgress && !achievement.isUnlocked && achievement.maxProgress && size !== 'xs' && (
        <View style={[styles.progressBar, { width: sizeConfig.container }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress}%`,
                backgroundColor: rarity.primary,
              },
            ]}
          />
        </View>
      )}
    </Pressable>
  );
});

AchievementBadge.displayName = 'AchievementBadge';

/**
 * AchievementCard Component
 *
 * Full card view of an achievement with details.
 */
export interface AchievementCardProps {
  achievement: Achievement;
  onPress?: () => void;
  style?: any;
}

export const AchievementCard: React.FC<AchievementCardProps> = React.memo((props) => {
  const {
    achievement,
    onPress,
    style,
  } = props;

  const theme = useTheme();
  const rarity = RARITY_COLORS[achievement.rarity];
  const categoryIcon = CATEGORY_ICONS[achievement.category];

  const progress = achievement.maxProgress && achievement.progress
    ? Math.round((achievement.progress / achievement.maxProgress) * 100)
    : null;

  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <View
        style={[
          styles.cardContainer,
          achievement.isUnlocked && { borderColor: rarity.primary },
          !achievement.isUnlocked && styles.cardLocked,
          style,
        ]}
      >
        {/* Icon */}
        <View
          style={[
            styles.cardIcon,
            achievement.isUnlocked
              ? { backgroundColor: rarity.primary }
              : { backgroundColor: '#E0E0E0' },
          ]}
        >
          <Text style={styles.cardIconText}>
            {achievement.icon || categoryIcon}
          </Text>
        </View>

        {/* Info */}
        <View style={styles.cardInfo}>
          <View style={styles.cardHeader}>
            <Text style={[
              styles.cardTitle,
              !achievement.isUnlocked && styles.cardTitleLocked,
            ]}>
              {achievement.name}
            </Text>
            {achievement.isUnlocked && achievement.unlockedAt && (
              <Text style={styles.cardDate}>
                {new Date(achievement.unlockedAt).toLocaleDateString()}
              </Text>
            )}
          </View>

          <Text style={[
            styles.cardDescription,
            !achievement.isUnlocked && styles.cardDescriptionLocked,
          ]}>
            {achievement.description}
          </Text>

          {/* Progress bar */}
          {!achievement.isUnlocked && achievement.maxProgress && progress !== null && (
            <View style={styles.cardProgressContainer}>
              <View style={styles.cardProgressBar}>
                <View
                  style={[
                    styles.cardProgressFill,
                    {
                      width: `${progress}%`,
                      backgroundColor: rarity.primary,
                    },
                  ]}
                />
              </View>
              <Text style={styles.cardProgressText}>{progress}%</Text>
            </View>
          )}

          {/* Reward */}
          {achievement.isUnlocked && achievement.reward && (
            <View style={styles.cardReward}>
              <Text style={styles.cardRewardText}>
                {achievement.reward.type === 'xp' && `⭐ +${achievement.reward.amount} XP`}
                {achievement.reward.type === 'currency' && `💰 +${achievement.reward.amount}`}
                {achievement.reward.type === 'agent' && '🤖 New Agent'}
                {achievement.reward.type === 'cosmetic' && '🎨 Cosmetic Item'}
              </Text>
            </View>
          )}
        </View>

        {/* Rarity badge */}
        <View style={[styles.rarityBadge, { backgroundColor: rarity.secondary }]}>
          <Text style={[styles.rarityBadgeText, { color: rarity.primary }]}>
            {achievement.rarity.toUpperCase()}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

AchievementCard.displayName = 'AchievementCard';

/**
 * AchievementGrid Component
 *
 * Grid of achievement badges with filtering.
 */
export interface AchievementGridProps {
  achievements: Achievement[];
  filter?: 'all' | 'unlocked' | 'locked' | AchievementCategory;
  onAchievementPress?: (achievement: Achievement) => void;
  size?: BadgeSize;
  style?: any;
}

export const AchievementGrid: React.FC<AchievementGridProps> = React.memo((props) => {
  const {
    achievements,
    filter = 'all',
    onAchievementPress,
    size = 'md',
    style,
  } = props;

  const theme = useTheme();

  // Filter achievements
  const filteredAchievements = achievements.filter((achievement) => {
    if (filter === 'all') return true;
    if (filter === 'unlocked') return achievement.isUnlocked;
    if (filter === 'locked') return !achievement.isUnlocked;
    return achievement.category === filter;
  });

  // Calculate stats
  const unlockedCount = achievements.filter((a) => a.isUnlocked).length;
  const totalCount = achievements.length;
  const completionRate = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  return (
    <View style={style}>
      {/* Stats bar */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          {unlockedCount} / {totalCount} Unlocked ({completionRate}%)
        </Text>
      </View>

      {/* Grid */}
      {filteredAchievements.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🏆</Text>
          <Text style={styles.emptyText}>No achievements found</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {filteredAchievements.map((achievement) => (
            <View key={achievement.id} style={styles.gridItem}>
              <AchievementBadge
                achievement={achievement}
                size={size}
                onPress={() => onAchievementPress?.(achievement)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
});

AchievementGrid.displayName = 'AchievementGrid';

/**
 * AchievementNotification Component
 *
 * Animated notification when an achievement is unlocked.
 */
export interface AchievementNotificationProps {
  achievement: Achievement;
  visible: boolean;
  onDismiss: () => void;
}

export const AchievementNotification: React.FC<AchievementNotificationProps> = React.memo((props) => {
  const {
    achievement,
    visible,
    onDismiss,
  } = props;

  const theme = useTheme();
  const rarity = RARITY_COLORS[achievement.rarity];
  const categoryIcon = CATEGORY_ICONS[achievement.category];

  const [slideAnim] = useState(new Animated.Value(-100));

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();

      // Auto dismiss after 4 seconds
      const timer = setTimeout(() => {
        dismiss();
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, [visible]);

  const dismiss = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      onDismiss();
    });
  }, [slideAnim, onDismiss]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.notification,
        {
          transform: [{ translateY: slideAnim }],
          backgroundColor: rarity.primary,
        },
      ]}
    >
      <Pressable onPress={dismiss} style={styles.notificationContent}>
        <View style={styles.notificationIcon}>
          <Text style={styles.notificationIconText}>
            {achievement.icon || categoryIcon}
          </Text>
        </View>

        <View style={styles.notificationInfo}>
          <Text style={styles.notificationTitle}>Achievement Unlocked!</Text>
          <Text style={styles.notificationAchievement}>{achievement.name}</Text>
        </View>

        <Pressable onPress={dismiss} style={styles.notificationClose}>
          <Text style={styles.notificationCloseText}>✕</Text>
        </Pressable>
      </Pressable>

      {/* Particles */}
      <View style={styles.notificationParticles}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.particle,
              {
                backgroundColor: rarity.secondary,
                left: 20 + i * 60,
              },
            ]}
          />
        ))}
      </View>
    </Animated.View>
  );
});

AchievementNotification.displayName = 'AchievementNotification';

const styles = StyleSheet.create({
  // Badge
  badgeContainer: {
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  badgeLocked: {
    opacity: 0.6,
  },
  badgeIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rarityIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rarityText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  lockOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: {
    opacity: 0.5,
  },
  shine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
    overflow: 'hidden',
  },
  shineLine: {
    width: '50%',
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    transform: [{ skewX: -20 }],
  },
  progressBar: {
    height: 3,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },

  // Card
  cardContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardLocked: {
    borderColor: '#E0E0E0',
    opacity: 0.7,
  },
  cardIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardIconText: {
    fontSize: 28,
  },
  cardInfo: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardTitleLocked: {
    color: '#999',
  },
  cardDate: {
    fontSize: 11,
    color: '#999',
  },
  cardDescription: {
    fontSize: 13,
    color: '#666',
    marginBottom: 8,
  },
  cardDescriptionLocked: {
    color: '#AAA',
  },
  cardProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardProgressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  cardProgressFill: {
    height: '100%',
  },
  cardProgressText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    minWidth: 35,
    textAlign: 'right',
  },
  cardReward: {
    marginTop: 8,
  },
  cardRewardText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4CAF50',
  },
  rarityBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rarityBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },

  // Grid
  statsBar: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    marginBottom: 16,
  },
  statsText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  gridItem: {
    alignItems: 'center',
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
  },

  // Notification
  notification: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 1000,
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  notificationIconText: {
    fontSize: 24,
  },
  notificationInfo: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 2,
  },
  notificationAchievement: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notificationClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationCloseText: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  notificationParticles: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 20,
  },
  particle: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});

export default AchievementBadge;
