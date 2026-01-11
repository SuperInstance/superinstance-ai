/**
 * useAgentState Hook
 *
 * Manages agent state, training progress, and inventory for StudyLoG.AI agents.
 * Integrates with the backend agent system for real-time updates.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Agent type definitions
export enum AgentType {
  ZOOPLANKTON = 'zooplankton',
  HERRING = 'herring',
  DECKHAND = 'deckhand',
  CAPTAIN = 'captain',
  WHALE = 'whale',
  FLEET = 'fleet',
}

// Agent rarity
export enum AgentRarity {
  COMMON = 'common',
  RARE = 'rare',
  EPIC = 'epic',
  LEGENDARY = 'legendary',
}

// Agent status
export enum AgentStatus {
  IDLE = 'idle',
  TRAINING = 'training',
  READY = 'ready',
  BREEDING = 'breeding',
  RESTING = 'resting',
}

// Agent interface
export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  rarity: AgentRarity;
  level: number;
  experience: number;
  experienceToNext: number;
  status: AgentStatus;
  stats: AgentStats;
  skills: AgentSkill[];
  appearance: AgentAppearance;
  createdAt: number;
  lastTrainedAt?: number;
  trainingProgress?: number;
}

// Agent stats
export interface AgentStats {
  intelligence: number;
  creativity: number;
  speed: number;
  accuracy: number;
  stamina: number;
  luck: number;
}

// Agent skill
export interface AgentSkill {
  id: string;
  name: string;
  description: string;
  level: number;
  maxLevel: number;
  icon?: string;
}

// Agent appearance
export interface AgentAppearance {
  primaryColor: string;
  secondaryColor: string;
  pattern?: string;
  accessories?: string[];
  size?: 'small' | 'medium' | 'large';
}

// Breeding result
export interface BreedingResult {
  success: boolean;
  offspring?: Agent;
  error?: string;
}

// Training session
export interface TrainingSession {
  id: string;
  agentId: string;
  startTime: number;
  endTime?: number;
  progress: number;
  type: string;
  results?: TrainingResult;
}

// Training result
export interface TrainingResult {
  experienceGained: number;
  statsImproved: Partial<AgentStats>;
  skillsUnlocked?: string[];
}

// Hook return type
interface UseAgentStateReturn {
  agents: Agent[];
  loading: boolean;
  error: string | null;
  selectedAgent: Agent | null;
  trainingSessions: TrainingSession[];
  // Actions
  loadAgents: () => Promise<void>;
  selectAgent: (agentId: string | null) => void;
  trainAgent: (agentId: string, type: string) => Promise<void>;
  breedAgents: (agent1Id: string, agent2Id: string) => Promise<BreedingResult>;
  evolveAgent: (agentId: string) => Promise<boolean>;
  renameAgent: (agentId: string, name: string) => Promise<void>;
  deleteAgent: (agentId: string) => Promise<void>;
  // Getters
  getAgentById: (id: string) => Agent | undefined;
  getAgentsByType: (type: AgentType) => Agent[];
  getAgentsByStatus: (status: AgentStatus) => Agent[];
  getTrainingProgress: (agentId: string) => number;
}

// Storage keys
const AGENTS_STORAGE_KEY = '@studylog_agents';
const TRAINING_STORAGE_KEY = '@studylog_training_sessions';
const SELECTED_AGENT_KEY = '@studylog_selected_agent';

/**
 * Hook for agent state management
 */
export function useAgentState(): UseAgentStateReturn {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [trainingSessions, setTrainingSessions] = useState<TrainingSession[]>([]);

  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  // Load agents on mount
  useEffect(() => {
    isMountedRef.current = true;
    loadAgents();
    loadTrainingSessions();
    loadSelectedAgent();

    // Start polling for training updates
    startPolling();

    return () => {
      isMountedRef.current = false;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // Start polling for training updates
  const startPolling = useCallback(() => {
    pollingRef.current = setInterval(() => {
      updateTrainingProgress();
    }, 1000); // Update every second
  }, []);

  // Update training progress for training agents
  const updateTrainingProgress = useCallback(async () => {
    // Don't update if component is unmounted
    if (!isMountedRef.current) {
      return;
    }

    const trainingAgents = agents.filter((a) => a.status === AgentStatus.TRAINING);

    if (trainingAgents.length === 0) {
      return;
    }

    const now = Date.now();
    const updatedAgents = [...agents];
    let hasChanges = false;

    for (const agent of trainingAgents) {
      // Simulate training progress (in real app, this would come from backend)
      const session = trainingSessions.find(
        (s) => s.agentId === agent.id && !s.endTime
      );

      if (session) {
        const elapsed = now - session.startTime;
        const expectedDuration = 30000; // 30 seconds training
        const progress = Math.min((elapsed / expectedDuration) * 100, 100);

        const agentIndex = updatedAgents.findIndex((a) => a.id === agent.id);
        if (agentIndex >= 0) {
          updatedAgents[agentIndex] = {
            ...updatedAgents[agentIndex],
            trainingProgress: progress,
          };

          if (progress >= 100) {
            // Training complete
            updatedAgents[agentIndex] = {
              ...updatedAgents[agentIndex],
              status: AgentStatus.READY,
              trainingProgress: undefined,
              level: updatedAgents[agentIndex].level + 1,
              experience: updatedAgents[agentIndex].experience + 100,
            };
            hasChanges = true;

            // Update session
            const sessionIndex = trainingSessions.findIndex((s) => s.id === session.id);
            if (sessionIndex >= 0) {
              trainingSessions[sessionIndex] = {
                ...trainingSessions[sessionIndex],
                endTime: now,
                progress: 100,
                results: {
                  experienceGained: 100,
                  statsImproved: {
                    intelligence: 5,
                    speed: 3,
                  },
                },
              };
            }
          }
        }
      }
    }

    if (hasChanges) {
      // Check again before setting state
      if (isMountedRef.current) {
        setAgents(updatedAgents);
        await saveAgents(updatedAgents);
      }
    }
  }, [agents, trainingSessions]);

  // Load agents from storage
  const loadAgents = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const agentsData = await AsyncStorage.getItem(AGENTS_STORAGE_KEY);

      if (agentsData) {
        const parsedAgents: Agent[] = JSON.parse(agentsData);
        setAgents(parsedAgents);
      } else {
        // Initialize with demo agents
        const demoAgents: Agent[] = [
          createDemoAgent('Spark', AgentType.ZOOPLANKTON, AgentRarity.COMMON),
          createDemoAgent('Wave', AgentType.HERRING, AgentRarity.RARE),
          createDemoAgent('Captain Nemo', AgentType.CAPTAIN, AgentRarity.EPIC),
        ];
        setAgents(demoAgents);
        await saveAgents(demoAgents);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load training sessions
  const loadTrainingSessions = useCallback(async () => {
    try {
      const sessionsData = await AsyncStorage.getItem(TRAINING_STORAGE_KEY);
      if (sessionsData) {
        setTrainingSessions(JSON.parse(sessionsData));
      }
    } catch (err) {
      console.error('Failed to load training sessions:', err);
    }
  }, []);

  // Load selected agent
  const loadSelectedAgent = useCallback(async () => {
    try {
      const selectedId = await AsyncStorage.getItem(SELECTED_AGENT_KEY);
      if (selectedId) {
        // Will be set after agents load
        const data = await AsyncStorage.getItem(AGENTS_STORAGE_KEY);
        if (data) {
          const parsedAgents: Agent[] = JSON.parse(data);
          const agent = parsedAgents.find((a) => a.id === selectedId);
          if (agent) {
            setSelectedAgent(agent);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load selected agent:', err);
    }
  }, []);

  // Save agents to storage
  const saveAgents = useCallback(async (agentsToSave: Agent[]) => {
    try {
      await AsyncStorage.setItem(AGENTS_STORAGE_KEY, JSON.stringify(agentsToSave));
    } catch (err) {
      console.error('Failed to save agents:', err);
    }
  }, []);

  // Save training sessions
  const saveTrainingSessions = useCallback(async (sessions: TrainingSession[]) => {
    try {
      await AsyncStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(sessions));
    } catch (err) {
      console.error('Failed to save training sessions:', err);
    }
  }, []);

  // Select an agent
  const selectAgent = useCallback(async (agentId: string | null) => {
    if (agentId === null) {
      setSelectedAgent(null);
      await AsyncStorage.removeItem(SELECTED_AGENT_KEY);
      return;
    }

    const agent = agents.find((a) => a.id === agentId);
    if (agent) {
      setSelectedAgent(agent);
      await AsyncStorage.setItem(SELECTED_AGENT_KEY, agentId);
    }
  }, [agents]);

  // Train an agent
  const trainAgent = useCallback(async (agentId: string, type: string) => {
    const agentIndex = agents.findIndex((a) => a.id === agentId);
    if (agentIndex < 0) {
      throw new Error('Agent not found');
    }

    const agent = agents[agentIndex];
    if (agent.status !== AgentStatus.IDLE && agent.status !== AgentStatus.READY) {
      throw new Error('Agent is not available for training');
    }

    // Create training session
    const session: TrainingSession = {
      id: `training_${Date.now()}`,
      agentId,
      startTime: Date.now(),
      progress: 0,
      type,
    };

    const updatedAgents = [...agents];
    updatedAgents[agentIndex] = {
      ...agent,
      status: AgentStatus.TRAINING,
      trainingProgress: 0,
      lastTrainedAt: Date.now(),
    };

    setAgents(updatedAgents);
    setTrainingSessions([...trainingSessions, session]);

    await saveAgents(updatedAgents);
    await saveTrainingSessions([...trainingSessions, session]);
  }, [agents, trainingSessions, saveAgents, saveTrainingSessions]);

  // Breed two agents
  const breedAgents = useCallback(async (
    agent1Id: string,
    agent2Id: string
  ): Promise<BreedingResult> => {
    const agent1 = agents.find((a) => a.id === agent1Id);
    const agent2 = agents.find((a) => a.id === agent2Id);

    if (!agent1 || !agent2) {
      return { success: false, error: 'One or both agents not found' };
    }

    if (agent1.status !== AgentStatus.IDLE && agent1.status !== AgentStatus.READY) {
      return { success: false, error: `${agent1.name} is not available for breeding` };
    }

    if (agent2.status !== AgentStatus.IDLE && agent2.status !== AgentStatus.READY) {
      return { success: false, error: `${agent2.name} is not available for breeding` };
    }

    // Determine offspring type (follows parent types or random)
    const offspringType = Math.random() > 0.5 ? agent1.type : agent2.type;

    // Determine rarity (can be same or one tier higher)
    const rarityOrder = [AgentRarity.COMMON, AgentRarity.RARE, AgentRarity.EPIC, AgentRarity.LEGENDARY];
    const parentMaxRarity = Math.max(
      rarityOrder.indexOf(agent1.rarity),
      rarityOrder.indexOf(agent2.rarity)
    );
    const offspringRarity = Math.random() > 0.7
      ? rarityOrder[Math.min(parentMaxRarity + 1, rarityOrder.length - 1)]
      : rarityOrder[parentMaxRarity];

    // Blend stats from parents
    const offspring: Agent = createDemoAgent(
      generateOffspringName(agent1.name, agent2.name),
      offspringType,
      offspringRarity
    );

    // Blend appearance
    offspring.appearance = {
      primaryColor: Math.random() > 0.5 ? agent1.appearance.primaryColor : agent2.appearance.primaryColor,
      secondaryColor: Math.random() > 0.5 ? agent1.appearance.secondaryColor : agent2.appearance.secondaryColor,
    };

    // Blend stats
    offspring.stats = {
      intelligence: Math.round((agent1.stats.intelligence + agent2.stats.intelligence) / 2) + Math.floor(Math.random() * 5),
      creativity: Math.round((agent1.stats.creativity + agent2.stats.creativity) / 2) + Math.floor(Math.random() * 5),
      speed: Math.round((agent1.stats.speed + agent2.stats.speed) / 2) + Math.floor(Math.random() * 5),
      accuracy: Math.round((agent1.stats.accuracy + agent2.stats.accuracy) / 2) + Math.floor(Math.random() * 5),
      stamina: Math.round((agent1.stats.stamina + agent2.stats.stamina) / 2) + Math.floor(Math.random() * 5),
      luck: Math.round((agent1.stats.luck + agent2.stats.luck) / 2) + Math.floor(Math.random() * 5),
    };

    // Update parent statuses
    const updatedAgents = agents.map((a) => {
      if (a.id === agent1Id || a.id === agent2Id) {
        return { ...a, status: AgentStatus.RESTING };
      }
      return a;
    });

    setAgents([...updatedAgents, offspring]);
    await saveAgents([...updatedAgents, offspring]);

    return { success: true, offspring };
  }, [agents, saveAgents]);

  // Evolve an agent
  const evolveAgent = useCallback(async (agentId: string): Promise<boolean> => {
    const agentIndex = agents.findIndex((a) => a.id === agentId);
    if (agentIndex < 0) {
      return false;
    }

    const agent = agents[agentIndex];

    // Check if agent can evolve
    const typeEvolution: Record<AgentType, AgentType> = {
      [AgentType.ZOOPLANKTON]: AgentType.HERRING,
      [AgentType.HERRING]: AgentType.DECKHAND,
      [AgentType.DECKHAND]: AgentType.CAPTAIN,
      [AgentType.CAPTAIN]: AgentType.WHALE,
      [AgentType.WHALE]: AgentType.FLEET,
      [AgentType.FLEET]: AgentType.FLEET, // Max level
    };

    const newType = typeEvolution[agent.type];

    if (newType === agent.type) {
      return false; // Already at max evolution
    }

    // Evolve the agent
    const updatedAgents = [...agents];
    updatedAgents[agentIndex] = {
      ...agent,
      type: newType,
      level: 1,
      experience: 0,
      stats: {
        ...agent.stats,
        intelligence: agent.stats.intelligence + 10,
        creativity: agent.stats.creativity + 10,
      },
    };

    setAgents(updatedAgents);
    await saveAgents(updatedAgents);

    if (selectedAgent?.id === agentId) {
      setSelectedAgent(updatedAgents[agentIndex]);
    }

    return true;
  }, [agents, selectedAgent, saveAgents]);

  // Rename an agent
  const renameAgent = useCallback(async (agentId: string, name: string) => {
    const updatedAgents = agents.map((a) =>
      a.id === agentId ? { ...a, name } : a
    );
    setAgents(updatedAgents);
    await saveAgents(updatedAgents);

    if (selectedAgent?.id === agentId) {
      setSelectedAgent(updatedAgents.find((a) => a.id === agentId) || null);
    }
  }, [agents, selectedAgent, saveAgents]);

  // Delete an agent
  const deleteAgent = useCallback(async (agentId: string) => {
    const updatedAgents = agents.filter((a) => a.id !== agentId);
    setAgents(updatedAgents);
    await saveAgents(updatedAgents);

    if (selectedAgent?.id === agentId) {
      setSelectedAgent(null);
      await AsyncStorage.removeItem(SELECTED_AGENT_KEY);
    }
  }, [agents, selectedAgent, saveAgents]);

  // Getter functions
  const getAgentById = useCallback((id: string): Agent | undefined => {
    return agents.find((a) => a.id === id);
  }, [agents]);

  const getAgentsByType = useCallback((type: AgentType): Agent[] => {
    return agents.filter((a) => a.type === type);
  }, [agents]);

  const getAgentsByStatus = useCallback((status: AgentStatus): Agent[] => {
    return agents.filter((a) => a.status === status);
  }, [agents]);

  const getTrainingProgress = useCallback((agentId: string): number => {
    const agent = agents.find((a) => a.id === agentId);
    return agent?.trainingProgress || 0;
  }, [agents]);

  return {
    agents,
    loading,
    error,
    selectedAgent,
    trainingSessions,
    loadAgents,
    selectAgent,
    trainAgent,
    breedAgents,
    evolveAgent,
    renameAgent,
    deleteAgent,
    getAgentById,
    getAgentsByType,
    getAgentsByStatus,
    getTrainingProgress,
  };
}

// Helper function to create a demo agent
function createDemoAgent(
  name: string,
  type: AgentType,
  rarity: AgentRarity
): Agent {
  const rarityMultiplier = {
    [AgentRarity.COMMON]: 1,
    [AgentRarity.RARE]: 1.2,
    [AgentRarity.EPIC]: 1.5,
    [AgentRarity.LEGENDARY]: 2,
  };

  const baseStats = {
    intelligence: 10,
    creativity: 10,
    speed: 10,
    accuracy: 10,
    stamina: 10,
    luck: 5,
  };

  const multiplier = rarityMultiplier[rarity];

  return {
    id: `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name,
    type,
    rarity,
    level: 1,
    experience: 0,
    experienceToNext: 100,
    status: AgentStatus.IDLE,
    stats: {
      intelligence: Math.round(baseStats.intelligence * multiplier),
      creativity: Math.round(baseStats.creativity * multiplier),
      speed: Math.round(baseStats.speed * multiplier),
      accuracy: Math.round(baseStats.accuracy * multiplier),
      stamina: Math.round(baseStats.stamina * multiplier),
      luck: Math.round(baseStats.luck * multiplier),
    },
    skills: [
      {
        id: 'skill_basic',
        name: 'Basic Processing',
        description: 'Fundamental cognitive processing ability',
        level: 1,
        maxLevel: 5,
      },
    ],
    appearance: {
      primaryColor: '#2196F3',
      secondaryColor: '#64B5F6',
      size: 'medium',
    },
    createdAt: Date.now(),
  };
}

// Helper function to generate offspring name
function generateOffspringName(parent1: string, parent2: string): string {
  const name1 = parent1.split(' ')[0];
  const name2 = parent2.split(' ')[0];

  const combinations = [
    name1.substring(0, Math.ceil(name1.length / 2)) + name2.substring(Math.ceil(name2.length / 2)),
    name2.substring(0, Math.ceil(name2.length / 2)) + name1.substring(Math.ceil(name1.length / 2)),
    name1 + '-' + name2,
    name2 + '-' + name1,
  ];

  return combinations[Math.floor(Math.random() * combinations.length)];
}

export default useAgentState;
