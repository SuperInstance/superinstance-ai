/**
 * AgentInventory Component
 *
 * Grid display of owned agents with filtering and sorting options.
 * Supports selection mode and batch operations.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  TextInput,
  Modal as RNModal,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { AgentCard, AgentCardGrid } from './AgentCard';
import { Agent, AgentType, AgentRarity, AgentStatus } from '../../hooks/useAgentState';
import { SubTabNav } from '../navigation/TabNavigator';
import { Modal } from '../common/Modal';

// Sort options
export type SortOption = 'name' | 'level' | 'rarity' | 'type' | 'recent';

// Filter options
export interface AgentFilters {
  search: string;
  types: AgentType[];
  rarities: AgentRarity[];
  statuses: AgentStatus[];
  minLevel: number;
  maxLevel: number;
}

// Props interface
export interface AgentInventoryProps {
  agents: Agent[];
  selectedIds?: string[];
  onSelectAgent?: (agent: Agent) => void;
  onDeselectAgent?: (agent: Agent) => void;
  onSelectionComplete?: (selected: Agent[]) => void;
  selectionMode?: boolean;
  multiSelect?: boolean;
  maxSelection?: number;
  style?: any;
}

// Default filters
const DEFAULT_FILTERS: AgentFilters = {
  search: '',
  types: [],
  rarities: [],
  statuses: [],
  minLevel: 1,
  maxLevel: 100,
};

/**
 * AgentInventory Component
 *
 * Grid inventory with filtering and sorting.
 */
export const AgentInventory: React.FC<AgentInventoryProps> = React.memo((props) => {
  const {
    agents,
    selectedIds = [],
    onSelectAgent,
    onDeselectAgent,
    onSelectionComplete,
    selectionMode = false,
    multiSelect = true,
    maxSelection,
    style,
  } = props;

  const theme = useTheme();
  const [filters, setFilters] = useState<AgentFilters>(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Filter agents
  const filteredAgents = useMemo(() => {
    return agents.filter((agent) => {
      // Search filter
      if (filters.search && !agent.name.toLowerCase().includes(filters.search.toLowerCase())) {
        return false;
      }

      // Type filter
      if (filters.types.length > 0 && !filters.types.includes(agent.type)) {
        return false;
      }

      // Rarity filter
      if (filters.rarities.length > 0 && !filters.rarities.includes(agent.rarity)) {
        return false;
      }

      // Status filter
      if (filters.statuses.length > 0 && !filters.statuses.includes(agent.status)) {
        return false;
      }

      // Level filter
      if (agent.level < filters.minLevel || agent.level > filters.maxLevel) {
        return false;
      }

      return true;
    });
  }, [agents, filters]);

  // Sort agents
  const sortedAgents = useMemo(() => {
    const sorted = [...filteredAgents];

    switch (sortBy) {
      case 'name':
        return sorted.sort((a, b) => a.name.localeCompare(b.name));
      case 'level':
        return sorted.sort((a, b) => b.level - a.level);
      case 'rarity':
        const rarityOrder = [AgentRarity.LEGENDARY, AgentRarity.EPIC, AgentRarity.RARE, AgentRarity.COMMON];
        return sorted.sort((a, b) => rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity));
      case 'type':
        return sorted.sort((a, b) => a.type.localeCompare(b.type));
      case 'recent':
        return sorted.sort((a, b) => b.createdAt - a.createdAt);
      default:
        return sorted;
    }
  }, [filteredAgents, sortBy]);

  // Handle agent press
  const handleAgentPress = useCallback((agent: Agent) => {
    if (selectionMode) {
      const isSelected = selectedIds.includes(agent.id);

      if (isSelected) {
        onDeselectAgent?.(agent);
      } else {
        if (maxSelection && selectedIds.length >= maxSelection) {
          return; // Max selection reached
        }
        onSelectAgent?.(agent);
      }
    } else {
      onSelectAgent?.(agent);
    }
  }, [selectionMode, selectedIds, onSelectAgent, onDeselectAgent, maxSelection]);

  // Toggle filter
  const toggleFilter = useCallback(<K extends keyof AgentFilters>(
    key: K,
    value: AgentFilters[K]
  ) => {
    if (Array.isArray(value)) {
      const currentArray = filters[key] as unknown[];
      const exists = currentArray.includes(value as unknown);

      if (exists) {
        setFilters({
          ...filters,
          [key]: currentArray.filter((item) => item !== value),
        });
      } else {
        setFilters({
          ...filters,
          [key]: [...currentArray, value],
        });
      }
    } else {
      setFilters({ ...filters, [key]: value });
    }
  }, [filters]);

  // Clear filters
  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  // Get agent counts by status
  const statusCounts = useMemo(() => {
    const counts: Record<AgentStatus, number> = {
      [AgentStatus.IDLE]: 0,
      [AgentStatus.TRAINING]: 0,
      [AgentStatus.READY]: 0,
      [AgentStatus.BREEDING]: 0,
      [AgentStatus.RESTING]: 0,
    };

    agents.forEach((agent) => {
      counts[agent.status]++;
    });

    return counts;
  }, [agents]);

  // Status tabs
  const statusTabs = [
    { id: 'all', label: `All (${agents.length})` },
    { id: 'idle', label: `Idle (${statusCounts[AgentStatus.IDLE]})` },
    { id: 'training', label: `Training (${statusCounts[AgentStatus.TRAINING]})` },
  ];

  const [activeStatusTab, setActiveStatusTab] = useState('all');

  // Apply status tab filter
  const displayAgents = useMemo(() => {
    if (activeStatusTab === 'all') return sortedAgents;
    if (activeStatusTab === 'idle') return sortedAgents.filter((a) => a.status === AgentStatus.IDLE);
    if (activeStatusTab === 'training') return sortedAgents.filter((a) => a.status === AgentStatus.TRAINING);
    return sortedAgents;
  }, [sortedAgents, activeStatusTab]);

  return (
    <View style={style}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Agents ({agents.length})</Text>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            style={styles.headerButton}
          >
            <Text style={styles.headerButtonText}>
              {viewMode === 'grid' ? '☰' : '⊞'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowFilters(true)}
            style={styles.headerButton}
          >
            <Text style={styles.headerButtonText}>⚙️</Text>
          </Pressable>
        </View>
      </View>

      {/* Search bar */}
      <TextInput
        style={styles.searchBar}
        placeholder="Search agents..."
        value={filters.search}
        onChangeText={(text) => setFilters({ ...filters, search: text })}
        placeholderTextColor="#999"
      />

      {/* Status tabs */}
      <SubTabNav
        tabs={statusTabs}
        activeTab={activeStatusTab}
        onTabChange={setActiveStatusTab}
        variant="pill"
      />

      {/* Sort indicator */}
      <View style={styles.sortBar}>
        <Text style={styles.sortLabel}>Sorted by:</Text>
        <Pressable
          onPress={() => {
            const options: SortOption[] = ['name', 'level', 'rarity', 'type', 'recent'];
            const currentIndex = options.indexOf(sortBy);
            setSortBy(options[(currentIndex + 1) % options.length]);
          }}
        >
          <Text style={styles.sortValue}>
            {sortBy === 'name' ? 'Name' :
             sortBy === 'level' ? 'Level' :
             sortBy === 'rarity' ? 'Rarity' :
             sortBy === 'type' ? 'Type' : 'Recent'} ▼
          </Text>
        </Pressable>
      </View>

      {/* Agent grid/list */}
      {displayAgents.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyTitle}>No agents found</Text>
          <Text style={styles.emptyText}>
            {agents.length === 0
              ? "You don't have any agents yet. Create your first one!"
              : 'Try adjusting your filters'}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.gridContent}>
          {displayAgents.map((agent) => (
            <View
              key={agent.id}
              style={viewMode === 'grid' ? styles.gridItem : styles.listItem}
            >
              <AgentCard
                agent={agent}
                variant={viewMode === 'grid' ? 'compact' : 'horizontal'}
                onPress={() => handleAgentPress(agent)}
                selected={selectedIds.includes(agent.id)}
              />
            </View>
          ))}
        </ScrollView>
      )}

      {/* Selection mode footer */}
      {selectionMode && selectedIds.length > 0 && (
        <View style={styles.selectionFooter}>
          <Text style={styles.selectionText}>
            {selectedIds.length} selected
            {maxSelection && ` (max ${maxSelection})`}
          </Text>
          <Pressable
            onPress={() => {
              const selected = agents.filter((a) => selectedIds.includes(a.id));
              onSelectionComplete?.(selected);
            }}
            style={styles.confirmButton}
          >
            <Text style={styles.confirmButtonText}>
              Confirm ({selectedIds.length})
            </Text>
          </Pressable>
        </View>
      )}

      {/* Filter modal */}
      <Modal
        visible={showFilters}
        onRequestClose={() => setShowFilters(false)}
        title="Filters"
        variant="bottom"
        size="lg"
        primaryAction={{
          label: 'Apply',
          onPress: () => setShowFilters(false),
        }}
        secondaryAction={{
          label: 'Clear All',
          onPress: () => {
            clearFilters();
            setShowFilters(false);
          },
        }}
      >
        <ScrollView style={styles.filtersContent}>
          {/* Type filter */}
          <Text style={styles.filterSectionTitle}>Agent Type</Text>
          <View style={styles.filterOptions}>
            {Object.values(AgentType).map((type) => (
              <Pressable
                key={type}
                onPress={() => toggleFilter('types', type)}
                style={({ pressed }) => [
                  styles.filterOption,
                  filters.types.includes(type) && styles.filterOptionActive,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[
                  styles.filterOptionText,
                  filters.types.includes(type) && styles.filterOptionTextActive,
                ]}>
                  {type.replace('-', ' ')}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Rarity filter */}
          <Text style={styles.filterSectionTitle}>Rarity</Text>
          <View style={styles.filterOptions}>
            {Object.values(AgentRarity).map((rarity) => (
              <Pressable
                key={rarity}
                onPress={() => toggleFilter('rarities', rarity)}
                style={({ pressed }) => [
                  styles.filterOption,
                  filters.rarities.includes(rarity) && styles.filterOptionActive,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[
                  styles.filterOptionText,
                  filters.rarities.includes(rarity) && styles.filterOptionTextActive,
                ]}>
                  {rarity}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Level range */}
          <Text style={styles.filterSectionTitle}>Level Range</Text>
          <View style={styles.levelRange}>
            <TextInput
              style={styles.levelInput}
              placeholder="Min"
              keyboardType="number-pad"
              value={filters.minLevel === 1 ? '' : filters.minLevel.toString()}
              onChangeText={(text) => toggleFilter('minLevel', parseInt(text) || 1)}
            />
            <Text style={styles.levelSeparator}>-</Text>
            <TextInput
              style={styles.levelInput}
              placeholder="Max"
              keyboardType="number-pad"
              value={filters.maxLevel === 100 ? '' : filters.maxLevel.toString()}
              onChangeText={(text) => toggleFilter('maxLevel', parseInt(text) || 100)}
            />
          </View>
        </ScrollView>
      </Modal>
    </View>
  );
});

AgentInventory.displayName = 'AgentInventory';

// Agent inventory with stats summary
export interface AgentInventoryWithStatsProps extends Omit<AgentInventoryProps, 'style'> {
  style?: any;
}

export const AgentInventoryWithStats: React.FC<AgentInventoryWithStatsProps> = React.memo((props) => {
  const { agents, ...rest } = props;
  const theme = useTheme();

  // Calculate stats
  const stats = useMemo(() => {
    const totalLevel = agents.reduce((sum, a) => sum + a.level, 0);
    const avgLevel = agents.length > 0 ? Math.round(totalLevel / agents.length) : 0;

    const rarityCount = agents.reduce((acc, agent) => {
      acc[agent.rarity] = (acc[agent.rarity] || 0) + 1;
      return acc;
    }, {} as Record<AgentRarity, number>);

    const typeCount = agents.reduce((acc, agent) => {
      acc[agent.type] = (acc[agent.type] || 0) + 1;
      return acc;
    }, {} as Record<AgentType, number>);

    return {
      totalAgents: agents.length,
      avgLevel,
      totalLevel,
      rarityCount,
      typeCount,
    };
  }, [agents]);

  return (
    <View style={props.style}>
      {/* Stats summary */}
      <Card padding="md" style={styles.statsCard}>
        <Text style={styles.statsTitle}>Collection Stats</Text>

        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.totalAgents}</Text>
            <Text style={styles.statLabel}>Total Agents</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.avgLevel}</Text>
            <Text style={styles.statLabel}>Avg Level</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.totalLevel}</Text>
            <Text style={styles.statLabel}>Total Levels</Text>
          </View>
        </View>

        {/* Rarity breakdown */}
        <Text style={styles.breakdownTitle}>By Rarity</Text>
        <View style={styles.breakdownList}>
          {Object.entries(stats.rarityCount).map(([rarity, count]) => (
            <View key={rarity} style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>{rarity}</Text>
              <Text style={styles.breakdownValue}>{count}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Inventory */}
      <AgentInventory {...rest} agents={agents} />
    </View>
  );
});

AgentInventoryWithStats.displayName = 'AgentInventoryWithStats';

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: {
    fontSize: 18,
  },
  searchBar: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
  statusBar: {
    marginBottom: 12,
  },
  statusBar: {
    marginBottom: 12,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sortLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 4,
  },
  sortValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 20,
  },
  gridItem: {
    width: '48%',
  },
  listItem: {
    width: '100%',
    marginBottom: 8,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
  },
  selectionFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  filtersContent: {
    maxHeight: 400,
  },
  filterSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 16,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  filterOptionActive: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3',
  },
  filterOptionText: {
    fontSize: 12,
    color: '#666',
  },
  filterOptionTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  levelRange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  levelInput: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlign: 'center',
  },
  levelSeparator: {
    fontSize: 14,
    color: '#999',
  },
  statsCard: {
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2196F3',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  breakdownTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  breakdownList: {
    gap: 6,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 13,
    textTransform: 'capitalize',
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default AgentInventory;
