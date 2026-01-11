/**
 * AgentCard Component
 *
 * Displays agent information with stats, level, and appearance.
 * Supports different agent types and rarity levels.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Text,
  Image,
  ScrollView,
  Animated,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { Agent, AgentType, AgentRarity, AgentStatus } from '../../hooks/useAgentState';

// Props interface
export interface AgentCardProps {
  agent: Agent;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: 'default' | 'compact' | 'detailed' | 'horizontal';
  showStats?: boolean;
  showSkills?: boolean;
  selected?: boolean;
  disabled?: boolean;
  style?: any;
}

// Rarity colors
const RARITY_COLORS: Record<AgentRarity, { background: string; border: string; text: string }> = {
  common: { background: '#F5F5F5', border: '#BDBDBD', text: '#666666' },
  rare: { background: '#E3F2FD', border: '#64B5F6', text: '#1976D2' },
  epic: { background: '#F3E5F5', border: '#BA68C8', text: '#7B1FA2' },
  legendary: { background: '#FFF8E1', border: '#FFB300', text: '#FF8F00' },
};

// Type icons
const TYPE_ICONS: Record<AgentType, string> = {
  [AgentType.ZOOPLANKTON]: '🦐',
  [AgentType.HERRING]: '🐟',
  [AgentType.DECKHAND]: '⚓',
  [AgentType.CAPTAIN]: '👨‍✈️',
  [AgentType.WHALE]: '🐋',
  [AgentType.FLEET]: '🚢',
};

// Status badges
const STATUS_CONFIGS: Record<AgentStatus, { label: string; color: string }> = {
  [AgentStatus.IDLE]: { label: 'Ready', color: '#4CAF50' },
  [AgentStatus.TRAINING]: { label: 'Training', color: '#FF9800' },
  [AgentStatus.READY]: { label: 'Ready', color: '#2196F3' },
  [AgentStatus.BREEDING]: { label: 'Breeding', color: '#E91E63' },
  [AgentStatus.RESTING]: { label: 'Resting', color: '#9E9E9E' },
};

// Stat bar component
interface StatBarProps {
  label: string;
  value: number;
  maxValue: number;
  color: string;
  showValue?: boolean;
}

const StatBar: React.FC<StatBarProps> = React.memo((props) => {
  const { label, value, maxValue, color, showValue = true } = props;
  const percentage = Math.min((value / maxValue) * 100, 100);
  const theme = useTheme();

  return (
    <View style={styles.statBarContainer}>
      <View style={styles.statBarHeader}>
        <Text style={styles.statBarLabel}>{label}</Text>
        {showValue && (
          <Text style={styles.statBarValue}>{value}/{maxValue}</Text>
        )}
      </View>
      <View style={[styles.statBarBackground, { backgroundColor: theme.colors.gray[200] }]}>
        <Animated.View
          style={[
            styles.statBarFill,
            {
              width: `${percentage}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
});

StatBar.displayName = 'StatBar';

/**
 * AgentCard Component
 *
 * Displays agent information with various layout options.
 */
export const AgentCard: React.FC<AgentCardProps> = React.memo((props) => {
  const {
    agent,
    onPress,
    onLongPress,
    variant = 'default',
    showStats = true,
    showSkills = false,
    selected = false,
    disabled = false,
    style,
  } = props;

  const theme = useTheme();
  const [imageError, setImageError] = useState(false);

  const rarity = RARITY_COLORS[agent.rarity];
  const typeIcon = TYPE_ICONS[agent.type];
  const statusConfig = STATUS_CONFIGS[agent.status];

  // Calculate level progress
  const levelProgress = useMemo(() => {
    if (agent.experienceToNext === 0) return 100;
    return (agent.experience / agent.experienceToNext) * 100;
  }, [agent.experience, agent.experienceToNext]);

  // Render compact variant
  if (variant === 'compact') {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled || !onPress}
        style={({ pressed }) => [
          styles.compactContainer,
          { borderColor: selected ? theme.colors.primary[500] : rarity.border },
          pressed && styles.compactPressed,
          disabled && styles.compactDisabled,
          style,
        ]}
      >
        <View style={styles.compactLeft}>
          <View
            style={[
              styles.compactAvatar,
              { backgroundColor: agent.appearance.primaryColor },
            ]}
          >
            <Text style={styles.compactIcon}>{typeIcon}</Text>
          </View>
          <View style={styles.compactInfo}>
            <Text style={styles.compactName} numberOfLines={1}>
              {agent.name}
            </Text>
            <View style={styles.compactMeta}>
              <Text style={[styles.compactLevel, { color: rarity.text }]}>
                Lv.{agent.level}
              </Text>
              <Text style={styles.compactType}>
                {agent.type.replace('-', ' ')}
              </Text>
            </View>
          </View>
        </View>

        {agent.status === AgentStatus.TRAINING && agent.trainingProgress !== undefined ? (
          <View style={styles.compactProgress}>
            <Text style={styles.compactProgressText}>
              {Math.round(agent.trainingProgress)}%
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.compactStatus,
              { backgroundColor: statusConfig.color },
            ]}
          >
            <Text style={styles.compactStatusText}>{statusConfig.label}</Text>
          </View>
        )}
      </Pressable>
    );
  }

  // Render horizontal variant
  if (variant === 'horizontal') {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled}
        style={({ pressed }) => [
          styles.horizontalContainer,
          { backgroundColor: rarity.background, borderColor: selected ? theme.colors.primary[500] : rarity.border },
          pressed && { opacity: 0.8 },
          style,
        ]}
      >
        <View
          style={[
            styles.horizontalAvatar,
            { backgroundColor: agent.appearance.primaryColor },
          ]}
        >
          <Text style={styles.horizontalIcon}>{typeIcon}</Text>
        </View>

        <View style={styles.horizontalContent}>
          <View style={styles.horizontalHeader}>
            <Text style={styles.horizontalName} numberOfLines={1}>
              {agent.name}
            </Text>
            <View
              style={[
                styles.horizontalBadge,
                { backgroundColor: rarity.border },
              ]}
            >
              <Text style={[styles.horizontalBadgeText, { color: rarity.text }]}>
                {agent.rarity}
              </Text>
            </View>
          </View>

          <View style={styles.horizontalStats}>
            <Text style={styles.horizontalStat}>Lv.{agent.level}</Text>
            <Text style={styles.horizontalStat}>XP: {agent.experience}/{agent.experienceToNext}</Text>
          </View>

          {agent.status === AgentStatus.TRAINING ? (
            <View style={styles.horizontalProgress}>
              <View
                style={[
                  styles.horizontalProgressBar,
                  { width: `${agent.trainingProgress || 0}%` },
                ]}
              />
            </View>
          ) : (
            <View
              style={[
                styles.horizontalStatus,
                { backgroundColor: statusConfig.color },
              ]}
            >
              <Text style={styles.horizontalStatusText}>{statusConfig.label}</Text>
            </View>
          )}
        </View>

        {selected && (
          <View style={styles.selectedIndicator}>
            <Text style={styles.selectedIndicatorText}>✓</Text>
          </View>
        )}
      </Pressable>
    );
  }

  // Render default/detailed variant
  return (
    <Card
      pressable={!!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      padding="none"
      style={[
        styles.defaultContainer,
        selected && styles.defaultSelected,
        style,
      ]}
    >
      {/* Header with rarity indicator */}
      <View
        style={[
          styles.cardHeader,
          { backgroundColor: rarity.background, borderTopColor: rarity.border },
        ]}
      >
        <View style={styles.cardHeaderLeft}>
          <View
            style={[
              styles.cardAvatar,
              { backgroundColor: agent.appearance.primaryColor },
            ]}
          >
            <Text style={styles.cardIcon}>{typeIcon}</Text>
          </View>
          <View style={styles.cardHeaderInfo}>
            <Text style={styles.cardName} numberOfLines={1}>
              {agent.name}
            </Text>
            <View style={styles.cardMeta}>
              <Text style={[styles.cardLevel, { color: rarity.text }]}>
                Lv.{agent.level}
              </Text>
              <Text style={styles.cardType}>
                {agent.type.replace('-', ' ')}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: statusConfig.color },
          ]}
        >
          <Text style={styles.statusBadgeText}>{statusConfig.label}</Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.cardContent}>
        {/* Level progress */}
        <View style={styles.levelProgressContainer}>
          <View style={styles.levelProgressHeader}>
            <Text style={styles.levelProgressLabel}>Experience</Text>
            <Text style={styles.levelProgressValue}>
              {agent.experience} / {agent.experienceToNext}
            </Text>
          </View>
          <View style={styles.levelProgressBackground}>
            <View
              style={[
                styles.levelProgressFill,
                {
                  width: `${levelProgress}%`,
                  backgroundColor: rarity.border,
                },
              ]}
            />
          </View>
        </View>

        {/* Stats */}
        {showStats && (
          <View style={styles.statsGrid}>
            <StatBar
              label="INT"
              value={agent.stats.intelligence}
              maxValue={100}
              color="#FF6B6B"
              showValue={false}
            />
            <StatBar
              label="CRE"
              value={agent.stats.creativity}
              maxValue={100}
              color="#4ECDC4"
              showValue={false}
            />
            <StatBar
              label="SPD"
              value={agent.stats.speed}
              maxValue={100}
              color="#45B7D1"
              showValue={false}
            />
            <StatBar
              label="ACC"
              value={agent.stats.accuracy}
              maxValue={100}
              color="#96CEB4"
              showValue={false}
            />
          </View>
        )}

        {/* Skills */}
        {showSkills && agent.skills.length > 0 && (
          <View style={styles.skillsContainer}>
            <Text style={styles.skillsLabel}>Skills</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.skillsList}>
                {agent.skills.map((skill) => (
                  <View
                    key={skill.id}
                    style={[
                      styles.skillBadge,
                      { backgroundColor: theme.colors.gray[100] },
                    ]}
                  >
                    <Text style={styles.skillIcon}>{skill.icon || '⭐'}</Text>
                    <Text style={styles.skillName}>{skill.name}</Text>
                    <Text style={styles.skillLevel}>Lv.{skill.level}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}
      </View>

      {/* Selected indicator */}
      {selected && (
        <View style={[styles.selectedBadge, { backgroundColor: theme.colors.primary[500] }]}>
          <Text style={styles.selectedBadgeText}>SELECTED</Text>
        </View>
      )}
    </Card>
  );
});

AgentCard.displayName = 'AgentCard';

// Agent card grid for inventory
export interface AgentCardGridProps {
  agents: Agent[];
  selectedIds?: string[];
  onAgentPress?: (agent: Agent) => void;
  onAgentLongPress?: (agent: Agent) => void;
  loading?: boolean;
  emptyMessage?: string;
}

export const AgentCardGrid: React.FC<AgentCardGridProps> = React.memo((props) => {
  const {
    agents,
    selectedIds = [],
    onAgentPress,
    onAgentLongPress,
    loading = false,
    emptyMessage = 'No agents yet. Create your first agent!',
  } = props;

  const theme = useTheme();

  if (loading) {
    return (
      <View style={styles.gridLoading}>
        <Text style={styles.loadingText}>Loading agents...</Text>
      </View>
    );
  }

  if (agents.length === 0) {
    return (
      <View style={styles.gridEmpty}>
        <Text style={styles.emptyIcon}>🤖</Text>
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <View style={styles.gridContainer}>
      {agents.map((agent) => (
        <View key={agent.id} style={styles.gridItem}>
          <AgentCard
            agent={agent}
            variant="compact"
            onPress={() => onAgentPress?.(agent)}
            onLongPress={() => onAgentLongPress?.(agent)}
            selected={selectedIds.includes(agent.id)}
          />
        </View>
      ))}
    </View>
  );
});

AgentCardGrid.displayName = 'AgentCardGrid';

const styles = StyleSheet.create({
  // Compact variant
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  compactPressed: {
    opacity: 0.8,
  },
  compactDisabled: {
    opacity: 0.5,
  },
  compactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  compactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  compactIcon: {
    fontSize: 20,
  },
  compactInfo: {
    flex: 1,
  },
  compactName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  compactMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  compactLevel: {
    fontSize: 12,
    fontWeight: '600',
  },
  compactType: {
    fontSize: 11,
    color: '#666',
    textTransform: 'capitalize',
  },
  compactProgress: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#FFF3E0',
    borderRadius: 12,
  },
  compactProgressText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FF9800',
  },
  compactStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  compactStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Horizontal variant
  horizontalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 8,
  },
  horizontalAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  horizontalIcon: {
    fontSize: 24,
  },
  horizontalContent: {
    flex: 1,
  },
  horizontalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  horizontalName: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  horizontalBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  horizontalBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  horizontalStats: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  horizontalStat: {
    fontSize: 12,
    color: '#666',
  },
  horizontalProgress: {
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  horizontalProgressBar: {
    height: '100%',
    backgroundColor: '#FF9800',
  },
  horizontalStatus: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  horizontalStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  selectedIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  selectedIndicatorText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Default variant
  defaultContainer: {
    marginBottom: 12,
  },
  defaultSelected: {
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderTopWidth: 3,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cardAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardIcon: {
    fontSize: 28,
  },
  cardHeaderInfo: {
    flex: 1,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardMeta: {
    flexDirection: 'row',
    gap: 10,
  },
  cardLevel: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardType: {
    fontSize: 12,
    color: '#666',
    textTransform: 'capitalize',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardContent: {
    padding: 12,
  },
  levelProgressContainer: {
    marginBottom: 12,
  },
  levelProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  levelProgressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555',
  },
  levelProgressValue: {
    fontSize: 12,
    color: '#777',
  },
  levelProgressBackground: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  levelProgressFill: {
    height: '100%',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statBarContainer: {
    width: '48%',
    marginBottom: 8,
  },
  statBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  statBarLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statBarValue: {
    fontSize: 10,
    color: '#666',
  },
  statBarBackground: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  statBarFill: {
    height: '100%',
  },
  skillsContainer: {
    marginTop: 8,
  },
  skillsLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  skillsList: {
    flexDirection: 'row',
    gap: 8,
  },
  skillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  skillIcon: {
    fontSize: 12,
  },
  skillName: {
    fontSize: 11,
    fontWeight: '600',
  },
  skillLevel: {
    fontSize: 10,
    color: '#666',
  },
  selectedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  selectedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Grid
  gridLoading: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
  },
  gridEmpty: {
    padding: 60,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridItem: {
    width: '48%',
  },
});

export default AgentCard;
