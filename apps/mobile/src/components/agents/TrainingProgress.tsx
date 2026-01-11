/**
 * TrainingProgress Component
 *
 * Displays training progress with animated progress bar and status updates.
 * Shows training type, elapsed time, and estimated completion.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Animated,
  Dimensions,
  Pressable,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { Agent } from '../../hooks/useAgentState';

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Training types
export type TrainingType =
  | 'basic'
  | 'advanced'
  | 'specialized'
  | 'leadership'
  | 'collaboration';

// Training configuration
export interface TrainingConfig {
  id: TrainingType;
  name: string;
  description: string;
  duration: number; // milliseconds
  icon: string;
  color: string;
  rewards: {
    experience: number;
    statBoosts: { stat: string; amount: number }[];
  };
}

// Training configurations
const TRAINING_CONFIGS: Record<TrainingType, TrainingConfig> = {
  basic: {
    id: 'basic',
    name: 'Basic Training',
    description: 'Fundamental cognitive processing exercises',
    duration: 10000,
    icon: '📚',
    color: '#64B5F6',
    rewards: {
      experience: 50,
      statBoosts: [
        { stat: 'intelligence', amount: 2 },
        { stat: 'speed', amount: 1 },
      ],
    },
  },
  advanced: {
    id: 'advanced',
    name: 'Advanced Training',
    description: 'Complex problem-solving challenges',
    duration: 20000,
    icon: '🧠',
    color: '#81C784',
    rewards: {
      experience: 100,
      statBoosts: [
        { stat: 'intelligence', amount: 5 },
        { stat: 'creativity', amount: 3 },
      ],
    },
  },
  specialized: {
    id: 'specialized',
    name: 'Specialized Training',
    description: 'Domain-specific skill development',
    duration: 30000,
    icon: '🎯',
    color: '#FFB74D',
    rewards: {
      experience: 200,
      statBoosts: [
        { stat: 'accuracy', amount: 5 },
        { stat: 'intelligence', amount: 3 },
      ],
    },
  },
  leadership: {
    id: 'leadership',
    name: 'Leadership Training',
    description: 'Develop coordination and guidance abilities',
    duration: 25000,
    icon: '👑',
    color: '#BA68C8',
    rewards: {
      experience: 150,
      statBoosts: [
        { stat: 'creativity', amount: 4 },
        { stat: 'intelligence', amount: 2 },
      ],
    },
  },
  collaboration: {
    id: 'collaboration',
    name: 'Team Training',
    description: 'Multi-agent coordination exercises',
    duration: 40000,
    icon: '🤝',
    color: '#4ECDC4',
    rewards: {
      experience: 250,
      statBoosts: [
        { stat: 'stamina', amount: 5 },
        { stat: 'creativity', amount: 4 },
      ],
    },
  },
};

// Training session data
export interface TrainingSession {
  id: string;
  agent: Agent;
  config: TrainingConfig;
  startTime: number;
  progress: number;
  status: 'pending' | 'in-progress' | 'completed' | 'failed' | 'cancelled';
}

// Props interface
export interface TrainingProgressProps {
  session: TrainingSession;
  onComplete?: (result: TrainingResult) => void;
  onCancel?: () => void;
  showAgent?: boolean;
  compact?: boolean;
  style?: any;
}

// Training result
export interface TrainingResult {
  success: boolean;
  experienceGained: number;
  statsImproved: { [key: string]: number };
  timeElapsed: number;
}

// Format time
function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0) {
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  }
  return `${seconds}s`;
}

/**
 * TrainingProgress Component
 *
 * Displays training progress with animation and status.
 */
export const TrainingProgress: React.FC<TrainingProgressProps> = React.memo((props) => {
  const {
    session,
    onComplete,
    onCancel,
    showAgent = false,
    compact = false,
    style,
  } = props;

  const theme = useTheme();
  const progressAnim = useRef(new Animated.Value(session.progress)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const [elapsed, setElapsed] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Calculate remaining time
  const remaining = useMemo(() => {
    return Math.max(0, session.config.duration - elapsed);
  }, [session.config.duration, elapsed]);

  // Animate progress bar
  useEffect(() => {
    if (session.status !== 'in-progress') {
      Animated.timing(progressAnim, {
        toValue: session.progress,
        duration: 300,
        useNativeDriver: false,
      }).start();
      return;
    }

    const interval = setInterval(() => {
      setElapsed((prev) => {
        const newElapsed = prev + 100;
        const newProgress = (newElapsed / session.config.duration) * 100;

        if (newProgress >= 100) {
          onComplete?.({
            success: true,
            experienceGained: session.config.rewards.experience,
            statsImproved: session.config.rewards.statBoosts.reduce((acc, boost) => {
              acc[boost.stat] = (acc[boost.stat] || 0) + boost.amount;
              return acc;
            }, {} as { [key: string]: number }),
            timeElapsed: newElapsed,
          });
          return prev;
        }

        Animated.timing(progressAnim, {
          toValue: newProgress,
          duration: 100,
          useNativeDriver: false,
        }).start();

        return newElapsed;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [session.status, session.config, progressAnim, onComplete]);

  // Pulse animation for active training
  useEffect(() => {
    if (session.status === 'in-progress' && !isPaused) {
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
      ).start();
    }
  }, [session.status, isPaused, pulseAnim]);

  const handlePauseResume = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  const handleCancel = useCallback(() => {
    onCancel?.();
  }, [onCancel]);

  // Render compact variant
  if (compact) {
    return (
      <Animated.View
        style={[
          styles.compactContainer,
          { transform: [{ scale: pulseAnim }] },
          style,
        ]}
      >
        <View style={styles.compactLeft}>
          <Text style={styles.compactIcon}>{session.config.icon}</Text>
          <View style={styles.compactInfo}>
            <Text style={styles.compactName} numberOfLines={1}>
              {session.agent.name}
            </Text>
            <Text style={styles.compactType}>{session.config.name}</Text>
          </View>
        </View>

        <View style={styles.compactProgressContainer}>
          <Animated.View
            style={[
              styles.compactProgressBar,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 100],
                  outputRange: ['0%', '100%'],
                }),
                backgroundColor: session.config.color,
              },
            ]}
          />
        </View>

        <Text style={styles.compactPercent}>
          {Math.round(session.progress)}%
        </Text>
      </Animated.View>
    );
  }

  // Render full variant
  return (
    <Card padding="md" style={style}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Animated.View
            style={[
              styles.iconContainer,
              { backgroundColor: session.config.color },
              { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <Text style={styles.icon}>{session.config.icon}</Text>
          </Animated.View>

          <View style={styles.headerInfo}>
            <Text style={styles.title}>{session.config.name}</Text>
            <Text style={styles.description}>{session.config.description}</Text>
          </View>
        </View>

        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>
            {session.status === 'completed' ? '✓ Complete' :
             session.status === 'failed' ? '✗ Failed' :
             session.status === 'cancelled' ? '⊘ Cancelled' :
             isPaused ? '⏸ Paused' : '⏳ In Progress'}
          </Text>
        </View>
      </View>

      {/* Agent info */}
      {showAgent && (
        <View style={styles.agentInfo}>
          <Text style={styles.agentLabel}>Training Agent:</Text>
          <Text style={styles.agentName}>{session.agent.name}</Text>
          <Text style={styles.agentLevel}>Level {session.agent.level}</Text>
        </View>
      )}

      {/* Progress bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressValue}>
            {Math.round(session.progress)}%
          </Text>
        </View>

        <View style={styles.progressBarBackground}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 100],
                  outputRange: ['0%', '100%'],
                }),
                backgroundColor: session.config.color,
              },
            ]}
          />
        </View>
      </View>

      {/* Time info */}
      <View style={styles.timeInfo}>
        <View style={styles.timeItem}>
          <Text style={styles.timeLabel}>Elapsed</Text>
          <Text style={styles.timeValue}>{formatTime(elapsed)}</Text>
        </View>
        <View style={styles.timeItem}>
          <Text style={styles.timeLabel}>Remaining</Text>
          <Text style={styles.timeValue}>{formatTime(remaining)}</Text>
        </View>
        <View style={styles.timeItem}>
          <Text style={styles.timeLabel}>Total</Text>
          <Text style={styles.timeValue}>{formatTime(session.config.duration)}</Text>
        </View>
      </View>

      {/* Rewards preview */}
      <View style={styles.rewardsContainer}>
        <Text style={styles.rewardsTitle}>Rewards</Text>
        <View style={styles.rewardsList}>
          <View style={styles.rewardItem}>
            <Text style={styles.rewardIcon}>⭐</Text>
            <Text style={styles.rewardText}>
              +{session.config.rewards.experience} XP
            </Text>
          </View>
          {session.config.rewards.statBoosts.map((boost, index) => (
            <View key={index} style={styles.rewardItem}>
              <Text style={styles.rewardIcon}>📈</Text>
              <Text style={styles.rewardText}>
                +{boost.amount} {boost.stat}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Actions */}
      {session.status === 'in-progress' && (
        <View style={styles.actions}>
          <Pressable
            onPress={handlePauseResume}
            style={({ pressed }) => [
              styles.actionButton,
              styles.pauseButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.pauseButtonText}>
              {isPaused ? '▶ Resume' : '⏸ Pause'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleCancel}
            style={({ pressed }) => [
              styles.actionButton,
              styles.cancelButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.cancelButtonText}>✕ Cancel</Text>
          </Pressable>
        </View>
      )}

      {/* Completed state */}
      {session.status === 'completed' && (
        <View style={styles.completedContainer}>
          <Text style={styles.completedIcon}>🎉</Text>
          <Text style={styles.completedTitle}>Training Complete!</Text>
          <Text style={styles.completedText}>
            {session.agent.name} gained {session.config.rewards.experience} XP
          </Text>
        </View>
      )}
    </Card>
  );
});

TrainingProgress.displayName = 'TrainingProgress';

// Training selector component
export interface TrainingSelectorProps {
  agent: Agent;
  selectedTraining: TrainingType | null;
  onSelect: (type: TrainingType) => void;
  availableTrainings?: TrainingType[];
}

export const TrainingSelector: React.FC<TrainingSelectorProps> = React.memo((props) => {
  const {
    agent,
    selectedTraining,
    onSelect,
    availableTrainings = Object.keys(TRAINING_CONFIGS) as TrainingType[],
  } = props;

  const theme = useTheme();

  return (
    <View style={styles.selectorContainer}>
      <Text style={styles.selectorTitle}>Select Training</Text>
      <Text style={styles.selectorSubtitle}>Choose a training program for {agent.name}</Text>

      <View style={styles.selectorGrid}>
        {availableTrainings.map((type) => {
          const config = TRAINING_CONFIGS[type];
          const isSelected = selectedTraining === type;

          return (
            <Pressable
              key={type}
              onPress={() => onSelect(type)}
              style={({ pressed }) => [
                styles.selectorItem,
                isSelected && { borderColor: config.color, borderWidth: 2 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={[styles.selectorIcon, { backgroundColor: config.color }]}>
                <Text style={styles.selectorIconText}>{config.icon}</Text>
              </View>
              <Text style={styles.selectorItemName}>{config.name}</Text>
              <Text style={styles.selectorDuration}>{formatTime(config.duration)}</Text>

              <View style={styles.selectorRewards}>
                <Text style={styles.selectorRewardText}>
                  ⭐ +{config.rewards.experience} XP
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

// Queue of training sessions
export interface TrainingQueueProps {
  sessions: TrainingSession[];
  onSessionPress?: (session: TrainingSession) => void;
  style?: any;
}

export const TrainingQueue: React.FC<TrainingQueueProps> = React.memo((props) => {
  const { sessions, onSessionPress, style } = props;
  const theme = useTheme();

  if (sessions.length === 0) {
    return (
      <View style={[styles.queueEmpty, style]}>
        <Text style={styles.queueEmptyIcon}>📋</Text>
        <Text style={styles.queueEmptyText}>No training sessions</Text>
      </View>
    );
  }

  return (
    <View style={style}>
      <Text style={styles.queueTitle}>Training Queue ({sessions.length})</Text>

      {sessions.map((session) => (
        <Pressable
          key={session.id}
          onPress={() => onSessionPress?.(session)}
          style={({ pressed }) => [
            styles.queueItem,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.queueItemIcon}>{session.config.icon}</Text>
          <View style={styles.queueItemInfo}>
            <Text style={styles.queueItemName}>{session.agent.name}</Text>
            <Text style={styles.queueItemType}>{session.config.name}</Text>
          </View>
          <Text style={styles.queueItemProgress}>{Math.round(session.progress)}%</Text>
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  // Compact variant
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    marginBottom: 8,
  },
  compactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  compactIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  compactInfo: {
    flex: 1,
  },
  compactName: {
    fontSize: 13,
    fontWeight: '600',
  },
  compactType: {
    fontSize: 11,
    color: '#666',
  },
  compactProgressContainer: {
    width: 80,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
    marginHorizontal: 10,
  },
  compactProgressBar: {
    height: '100%',
  },
  compactPercent: {
    fontSize: 12,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
  },

  // Full variant
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 24,
  },
  headerInfo: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  description: {
    fontSize: 13,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  agentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    padding: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  agentLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 8,
  },
  agentName: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 8,
  },
  agentLevel: {
    fontSize: 12,
    color: '#666',
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressBarBackground: {
    height: 12,
    backgroundColor: '#E0E0E0',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
  },
  timeInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
  },
  timeItem: {
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 11,
    color: '#888',
    marginBottom: 2,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  rewardsContainer: {
    marginBottom: 16,
  },
  rewardsTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  rewardsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F0F0F0',
    borderRadius: 16,
  },
  rewardIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  pauseButton: {
    backgroundColor: '#2196F3',
  },
  pauseButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#E0E0E0',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  completedContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  completedIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  completedTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  completedText: {
    fontSize: 14,
    color: '#666',
  },

  // Selector
  selectorContainer: {
    padding: 16,
  },
  selectorTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  selectorSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  selectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  selectorItem: {
    width: '48%',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectorIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  selectorIconText: {
    fontSize: 20,
  },
  selectorItemName: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  selectorDuration: {
    fontSize: 11,
    color: '#666',
    marginBottom: 8,
  },
  selectorRewards: {
    marginTop: 4,
  },
  selectorRewardText: {
    fontSize: 11,
    color: '#666',
  },

  // Queue
  queueEmpty: {
    padding: 40,
    alignItems: 'center',
  },
  queueEmptyIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  queueEmptyText: {
    fontSize: 14,
    color: '#999',
  },
  queueTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    marginBottom: 8,
  },
  queueItemIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  queueItemInfo: {
    flex: 1,
  },
  queueItemName: {
    fontSize: 14,
    fontWeight: '600',
  },
  queueItemType: {
    fontSize: 12,
    color: '#666',
  },
  queueItemProgress: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2196F3',
  },
});

export default TrainingProgress;
