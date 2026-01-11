// Core types for the demo application

export interface Character {
  id: string;
  name: string;
  title: string;
  personality: Personality;
  avatar: string;
  bio: string;
  quotes: string[];
}

export interface Personality {
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
}

export interface TutorialStep {
  id: string;
  phase: 'exploration' | 'learning' | 'practice' | 'assessment';
  title: string;
  content: string;
  tokiMessage: string;
  interactive?: boolean;
  visualization?: 'token-flow' | 'attention' | 'neural-net';
  quiz?: Quiz;
}

export interface Quiz {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface TokenFlowNode {
  id: string;
  label: string;
  type: 'input' | 'attention' | 'mlp' | 'output';
  position: { x: number; y: number };
}

export interface Token {
  id: string;
  text: string;
  position: { x: number; y: number };
  target: string;
  progress: number;
}

export interface LearningSession {
  id: string;
  studentId: string;
  characterId: string;
  currentPhase: 'exploration' | 'learning' | 'practice' | 'assessment';
  currentStep: number;
  progress: number;
  xp: number;
  outcomes: Outcome[];
  memories: Memory[];
  startTime: number;
}

export interface Outcome {
  id: string;
  domain: 'knowledge' | 'skill' | 'engagement';
  value: number;
  timestamp: number;
  description: string;
}

export interface Memory {
  id: string;
  tier: 'working' | 'episodic' | 'semantic' | 'procedural' | 'reflection' | 'identity';
  content: string;
  importance: number;
  timestamp: number;
}

export interface AgentMessage {
  id: string;
  agent: 'toki' | 'whale' | 'captain';
  content: string;
  timestamp: number;
  type: 'info' | 'guidance' | 'success' | 'error';
}

export interface WorkflowNode {
  id: string;
  type: 'agent' | 'router' | 'parallel' | 'escalation' | 'human_input';
  label: string;
  status: 'pending' | 'active' | 'completed' | 'error';
  agent?: 'zooplankton' | 'herring' | 'deckhand' | 'captain' | 'whale';
}

export type ViewState = 'welcome' | 'tutorial' | 'visualization' | 'assessment' | 'complete';
