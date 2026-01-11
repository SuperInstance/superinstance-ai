/**
 * BreedingSelector Component
 *
 * Interface for selecting two agents to breed and create offspring.
 * Shows parent selection, compatibility, and breeding results.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  Modal as RNModal,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';
import { AgentCard, AgentCardGrid } from './AgentCard';
import { Agent, AgentRarity } from '../../hooks/useAgentState';
import { BreedingResult } from '../../hooks/useAgentState';
import { Modal } from '../common/Modal';

// Breeding compatibility score
export interface CompatibilityScore {
  score: number; // 0-100
  factors: {
    typeAffinity: number;
    rarityMatch: number;
    statSynergy: number;
    levelBalance: number;
  };
  prediction: string;
}

// Breeding prediction
export interface BreedingPrediction {
  successChance: number; // 0-100
  possibleRarities: AgentRarity[];
  expectedStats: {
    min: number;
    max: number;
  };
  traits: string[];
  cost: number;
}

// Props interface
export interface BreedingSelectorProps {
  agents: Agent[];
  selectedIds: string[];
  onSelectAgent: (agentId: string, slot: 'parent1' | 'parent2') => void;
  onBreed?: (parent1Id: string, parent2Id: string) => Promise<BreedingResult>;
  onClear?: () => void;
  breedingCost?: number;
  currency?: number;
  style?: any;
}

// Calculate compatibility between two agents
function calculateCompatibility(agent1: Agent, agent2: Agent): CompatibilityScore {
  // Type affinity (same types have higher affinity)
  const typeAffinity = agent1.type === agent2.type ? 100 : 70;

  // Rarity match (closer rarities = better)
  const rarityOrder = [AgentRarity.COMMON, AgentRarity.RARE, AgentRarity.EPIC, AgentRarity.LEGENDARY];
  const rarityDiff = Math.abs(
    rarityOrder.indexOf(agent1.rarity) - rarityOrder.indexOf(agent2.rarity)
  );
  const rarityMatch = Math.max(0, 100 - rarityDiff * 30);

  // Stat synergy (complementary stats)
  const statSynergy = 50 + Math.random() * 50;

  // Level balance (closer levels = better)
  const levelDiff = Math.abs(agent1.level - agent2.level);
  const levelBalance = Math.max(0, 100 - levelDiff * 10);

  const score = Math.round((typeAffinity + rarityMatch + statSynergy + levelBalance) / 4);

  let prediction = '';
  if (score >= 90) prediction = 'Excellent match! High chance of exceptional offspring.';
  else if (score >= 70) prediction = 'Good compatibility. Expect solid results.';
  else if (score >= 50) prediction = 'Fair match. Results may vary.';
  else prediction = 'Low compatibility. Consider other pairings.';

  return {
    score,
    factors: {
      typeAffinity,
      rarityMatch,
      statSynergy,
      levelBalance,
    },
    prediction,
  };
}

// Predict breeding outcome
function predictBreeding(agent1: Agent, agent2: Agent): BreedingPrediction {
  const compatibility = calculateCompatibility(agent1, agent2);
  const successChance = Math.min(95, 60 + compatibility.score * 0.3);

  // Determine possible rarities
  const rarityOrder = [AgentRarity.COMMON, AgentRarity.RARE, AgentRarity.EPIC, AgentRarity.LEGENDARY];
  const maxRarity = Math.max(
    rarityOrder.indexOf(agent1.rarity),
    rarityOrder.indexOf(agent2.rarity)
  );

  const possibleRarities = [
    rarityOrder[maxRarity],
    ...(maxRarity < rarityOrder.length - 1 ? [rarityOrder[maxRarity + 1]] : []),
  ];

  // Expected stats
  const avgStat = (agent1.level + agent2.level) / 2;

  return {
    successChance: Math.round(successChance),
    possibleRarities,
    expectedStats: {
      min: Math.round(avgStat * 0.8),
      max: Math.round(avgStat * 1.2),
    },
    traits: [],
    cost: 100 * (agent1.level + agent2.level),
  };
}

/**
 * BreedingSelector Component
 *
 * Interface for agent breeding with two-parent selection.
 */
export const BreedingSelector: React.FC<BreedingSelectorProps> = React.memo((props) => {
  const {
    agents,
    selectedIds,
    onSelectAgent,
    onBreed,
    onClear,
    breedingCost = 100,
    currency = 1000,
    style,
  } = props;

  const theme = useTheme();
  const [showResult, setShowResult] = useState(false);
  const [breedingResult, setBreedingResult] = useState<BreedingResult | null>(null);
  const [isBreeding, setIsBreeding] = useState(false);

  const parent1 = useMemo(
    () => agents.find((a) => a.id === selectedIds[0]),
    [agents, selectedIds]
  );

  const parent2 = useMemo(
    () => agents.find((a) => a.id === selectedIds[1]),
    [agents, selectedIds]
  );

  const compatibility = useMemo(() => {
    if (parent1 && parent2) {
      return calculateCompatibility(parent1, parent2);
    }
    return null;
  }, [parent1, parent2]);

  const prediction = useMemo(() => {
    if (parent1 && parent2) {
      return predictBreeding(parent1, parent2);
    }
    return null;
  }, [parent1, parent2]);

  const canBreed = selectedIds.length === 2 && currency >= (prediction?.cost || breedingCost);

  const handleBreed = useCallback(async () => {
    if (!parent1 || !parent2 || !onBreed) return;

    setIsBreeding(true);
    try {
      const result = await onBreed(parent1.id, parent2.id);
      setBreedingResult(result);
      setShowResult(true);
    } catch (error) {
      console.error('Breeding failed:', error);
    } finally {
      setIsBreeding(false);
    }
  }, [parent1, parent2, onBreed]);

  const handleClear = useCallback(() => {
    onClear?.();
  }, [onClear]);

  const availableAgents = useMemo(() => {
    // Show agents that aren't selected
    return agents.filter((a) => !selectedIds.includes(a.id));
  }, [agents, selectedIds]);

  return (
    <View style={style}>
      {/* Title */}
      <Text style={styles.title}>Agent Breeding</Text>
      <Text style={styles.subtitle}>
        Select two agents to breed and create a new agent with combined traits
      </Text>

      {/* Parent slots */}
      <View style={styles.parentSlots}>
        {/* Parent 1 slot */}
        <Pressable
          onPress={() => {/* Would open agent selector */}}
          style={[styles.parentSlot, !parent1 && styles.parentSlotEmpty]}
        >
          <Text style={styles.slotLabel}>Parent 1</Text>
          {parent1 ? (
            <AgentCard agent={parent1} variant="compact" showStats={false} />
          ) : (
            <View style={styles.emptySlot}>
              <Text style={styles.emptySlotText}>Tap to select</Text>
            </View>
          )}
        </Pressable>

        {/* Breeding indicator */}
        <View style={styles.breedingIndicator}>
          <Text style={styles.breedingIcon}>❤️</Text>
        </View>

        {/* Parent 2 slot */}
        <Pressable
          onPress={() => {/* Would open agent selector */}}
          style={[styles.parentSlot, !parent2 && styles.parentSlotEmpty]}
        >
          <Text style={styles.slotLabel}>Parent 2</Text>
          {parent2 ? (
            <AgentCard agent={parent2} variant="compact" showStats={false} />
          ) : (
            <View style={styles.emptySlot}>
              <Text style={styles.emptySlotText}>Tap to select</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Compatibility info */}
      {compatibility && (
        <Card padding="md" style={styles.compatibilityCard}>
          <Text style={styles.compatibilityTitle}>Compatibility</Text>

          <View style={styles.scoreContainer}>
            <View style={styles.scoreCircle}>
              <Text style={[
                styles.scoreText,
                { color: compatibility.score >= 70 ? '#4CAF50' : compatibility.score >= 50 ? '#FF9800' : '#F44336' }
              ]}>
                {compatibility.score}
              </Text>
            </View>
            <Text style={styles.scoreLabel}>Match Score</Text>
          </View>

          <Text style={styles.prediction}>{compatibility.prediction}</Text>

          {/* Compatibility factors */}
          <View style={styles.factorsGrid}>
            <View style={styles.factorItem}>
              <Text style={styles.factorLabel}>Type Affinity</Text>
              <View style={styles.factorBar}>
                <View style={[styles.factorFill, { width: `${compatibility.factors.typeAffinity}%` }]} />
              </View>
            </View>
            <View style={styles.factorItem}>
              <Text style={styles.factorLabel}>Rarity Match</Text>
              <View style={styles.factorBar}>
                <View style={[styles.factorFill, { width: `${compatibility.factors.rarityMatch}%` }]} />
              </View>
            </View>
            <View style={styles.factorItem}>
              <Text style={styles.factorLabel}>Stat Synergy</Text>
              <View style={styles.factorBar}>
                <View style={[styles.factorFill, { width: `${compatibility.factors.statSynergy}%` }]} />
              </View>
            </View>
            <View style={styles.factorItem}>
              <Text style={styles.factorLabel}>Level Balance</Text>
              <View style={styles.factorBar}>
                <View style={[styles.factorFill, { width: `${compatibility.factors.levelBalance}%` }]} />
              </View>
            </View>
          </View>
        </Card>
      )}

      {/* Prediction */}
      {prediction && (
        <Card padding="md" style={styles.predictionCard}>
          <Text style={styles.predictionTitle}>Expected Outcome</Text>

          <View style={styles.predictionRow}>
            <Text style={styles.predictionLabel}>Success Chance</Text>
            <Text style={[
              styles.predictionValue,
              { color: prediction.successChance >= 80 ? '#4CAF50' : prediction.successChance >= 60 ? '#FF9800' : '#F44336' }
            ]}>
              {prediction.successChance}%
            </Text>
          </View>

          <View style={styles.predictionRow}>
            <Text style={styles.predictionLabel}>Possible Rarity</Text>
            <Text style={styles.predictionValue}>
              {prediction.possibleRarities.map((r, i) => (
                <Text key={r}>{r}{i < prediction.possibleRarities.length - 1 ? ', ' : ''}</Text>
              ))}
            </Text>
          </View>

          <View style={styles.predictionRow}>
            <Text style={styles.predictionLabel}>Cost</Text>
            <Text style={[
              styles.predictionValue,
              currency < prediction.cost && { color: '#F44336' }
            ]}>
              {prediction.cost} 💰
            </Text>
          </View>
        </Card>
      )}

      {/* Available agents */}
      <Text style={styles.availableTitle}>Available Agents</Text>
      <ScrollView style={styles.agentsList}>
        <AgentCardGrid
          agents={availableAgents}
          onAgentPress={(agent) => {
            if (selectedIds.length === 0) {
              onSelectAgent(agent.id, 'parent1');
            } else if (selectedIds.length === 1) {
              onSelectAgent(agent.id, 'parent2');
            }
          }}
          emptyMessage="No available agents to breed"
        />
      </ScrollView>

      {/* Actions */}
      <View style={styles.actions}>
        {selectedIds.length > 0 && (
          <Pressable
            onPress={handleClear}
            style={({ pressed }) => [
              styles.actionButton,
              styles.clearButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.clearButtonText}>Clear Selection</Text>
          </Pressable>
        )}

        <Pressable
          onPress={handleBreed}
          disabled={!canBreed || isBreeding}
          style={({ pressed }) => [
            styles.actionButton,
            styles.breedButton,
            !canBreed && styles.breedButtonDisabled,
            pressed && canBreed && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.breedButtonText}>
            {isBreeding ? 'Breeding...' : `Breed (${prediction?.cost || breedingCost} 💰)`}
          </Text>
        </Pressable>
      </View>

      {/* Breeding result modal */}
      <Modal
        visible={showResult}
        onRequestClose={() => setShowResult(false)}
        title="Breeding Complete!"
        variant="center"
        size="sm"
        primaryAction={{
          label: 'Awesome!',
          onPress: () => {
            setShowResult(false);
            onClear?.();
          },
        }}
      >
        {breedingResult?.success && breedingResult.offspring ? (
          <View style={styles.resultContent}>
            <Text style={styles.resultIcon}>🎉</Text>
            <Text style={styles.resultTitle}>New Agent Created!</Text>
            <AgentCard
              agent={breedingResult.offspring}
              variant="default"
              showStats
            />
          </View>
        ) : (
          <View style={styles.resultContent}>
            <Text style={styles.resultIcon}>😢</Text>
            <Text style={styles.resultTitle}>Breeding Failed</Text>
            <Text style={styles.resultError}>
              {breedingResult?.error || 'The breeding was unsuccessful. Please try again.'}
            </Text>
          </View>
        )}
      </Modal>
    </View>
  );
});

BreedingSelector.displayName = 'BreedingSelector';

// Quick breed component (simplified)
export interface QuickBreedProps {
  agents: Agent[];
  onBreed: (parent1Id: string, parent2Id: string) => void;
  style?: any;
}

export const QuickBreed: React.FC<QuickBreedProps> = React.memo((props) => {
  const { agents, onBreed, style } = props;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSelect = useCallback((agentId: string) => {
    if (selectedIds.includes(agentId)) {
      setSelectedIds(selectedIds.filter((id) => id !== agentId));
    } else if (selectedIds.length < 2) {
      setSelectedIds([...selectedIds, agentId]);
    } else {
      // Replace the last selection
      setSelectedIds([selectedIds[0], agentId]);
    }
  }, [selectedIds]);

  const parent1 = agents.find((a) => a.id === selectedIds[0]);
  const parent2 = agents.find((a) => a.id === selectedIds[1]);

  return (
    <View style={style}>
      <View style={styles.quickBreedHeader}>
        <Text style={styles.quickBreedTitle}>Quick Breed</Text>
        <Text style={styles.quickBreedSubtitle}>
          Select 2 agents ({selectedIds.length}/2)
        </Text>
      </View>

      <AgentCardGrid
        agents={agents}
        selectedIds={selectedIds}
        onAgentPress={(agent) => handleSelect(agent.id)}
      />

      {selectedIds.length === 2 && parent1 && parent2 && (
        <Pressable
          onPress={() => onBreed(parent1.id, parent2.id)}
          style={({ pressed }) => [
            styles.quickBreedButton,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.quickBreedButtonText}>
            Breed {parent1.name} + {parent2.name}
          </Text>
        </Pressable>
      )}
    </View>
  );
});

QuickBreed.displayName = 'QuickBreed';

const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  parentSlots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 10,
  },
  parentSlot: {
    flex: 1,
    minHeight: 100,
  },
  parentSlotEmpty: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  slotLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#999',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 70,
  },
  emptySlotText: {
    fontSize: 12,
    color: '#AAA',
  },
  breedingIndicator: {
    alignItems: 'center',
    marginHorizontal: 8,
  },
  breedingIcon: {
    fontSize: 24,
  },
  compatibilityCard: {
    marginBottom: 16,
  },
  compatibilityTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  scoreContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  scoreCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  scoreText: {
    fontSize: 28,
    fontWeight: '700',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#666',
  },
  prediction: {
    fontSize: 13,
    color: '#555',
    textAlign: 'center',
    marginBottom: 16,
  },
  factorsGrid: {
    gap: 8,
  },
  factorItem: {
    marginBottom: 4,
  },
  factorLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  factorBar: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  factorFill: {
    height: '100%',
    backgroundColor: '#2196F3',
  },
  predictionCard: {
    marginBottom: 16,
  },
  predictionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  predictionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  predictionLabel: {
    fontSize: 13,
    color: '#666',
  },
  predictionValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  availableTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  agentsList: {
    maxHeight: 300,
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  clearButton: {
    backgroundColor: '#F5F5F5',
  },
  clearButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  breedButton: {
    backgroundColor: '#E91E63',
  },
  breedButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  breedButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resultContent: {
    padding: 16,
  },
  resultIcon: {
    fontSize: 64,
    textAlign: 'center',
    marginBottom: 16,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
  },
  resultError: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  quickBreedHeader: {
    marginBottom: 16,
  },
  quickBreedTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  quickBreedSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  quickBreedButton: {
    backgroundColor: '#E91E63',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  quickBreedButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default BreedingSelector;
