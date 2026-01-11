import { create } from 'zustand';
import {
  LearningSession,
  Outcome,
  Memory,
  ViewState,
  AgentMessage,
  WorkflowNode,
} from '../types';

interface DemoStore {
  // View state
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;

  // Learning session
  session: LearningSession | null;
  startSession: () => void;
  updateProgress: (step: number) => void;
  addXP: (amount: number) => void;
  addOutcome: (outcome: Omit<Outcome, 'id' | 'timestamp'>) => void;
  addMemory: (memory: Omit<Memory, 'id' | 'timestamp'>) => void;

  // Agent messages
  messages: AgentMessage[];
  addMessage: (message: Omit<AgentMessage, 'id' | 'timestamp'>) => void;
  clearMessages: () => void;

  // Workflow visualization
  workflowNodes: WorkflowNode[];
  setWorkflowNodes: (nodes: WorkflowNode[]) => void;
  updateNodeStatus: (id: string, status: WorkflowNode['status']) => void;

  // Interactive elements
  tokens: string[];
  addToken: (token: string) => void;
  clearTokens: () => void;

  // Quiz state
  quizAnswers: Map<string, number>;
  setQuizAnswer: (questionId: string, answer: number) => void;
  quizScore: number;
  setQuizScore: (score: number) => void;

  // Demo completed
  demoCompleted: boolean;
  completeDemo: () => void;
}

export const useStore = create<DemoStore>((set, get) => ({
  // Initial view state
  currentView: 'welcome',
  setCurrentView: (view) => set({ currentView: view }),

  // Session management
  session: null,
  startSession: () => {
    const session: LearningSession = {
      id: `session-${Date.now()}`,
      studentId: `student-${Math.random().toString(36).substr(2, 9)}`,
      characterId: 'toki-tutor',
      currentPhase: 'exploration',
      currentStep: 0,
      progress: 0,
      xp: 0,
      outcomes: [],
      memories: [],
      startTime: Date.now(),
    };
    set({ session, currentView: 'tutorial' });
  },
  updateProgress: (step) => {
    set((state) => {
      if (!state.session) return state;
      const progress = Math.min(100, (step / tutorialSteps.length) * 100);
      return {
        session: { ...state.session, currentStep: step, progress },
      };
    });
  },
  addXP: (amount) => {
    set((state) => {
      if (!state.session) return state;
      return {
        session: { ...state.session, xp: state.session.xp + amount },
      };
    });
  },
  addOutcome: (outcome) => {
    set((state) => {
      if (!state.session) return state;
      const newOutcome: Outcome = {
        ...outcome,
        id: `outcome-${Date.now()}`,
        timestamp: Date.now(),
      };
      return {
        session: {
          ...state.session,
          outcomes: [...state.session.outcomes, newOutcome],
        },
      };
    });
  },
  addMemory: (memory) => {
    set((state) => {
      if (!state.session) return state;
      const newMemory: Memory = {
        ...memory,
        id: `memory-${Date.now()}`,
        timestamp: Date.now(),
      };
      return {
        session: {
          ...state.session,
          memories: [...state.session.memories, newMemory],
        },
      };
    });
  },

  // Agent messages
  messages: [],
  addMessage: (message) => {
    const newMessage: AgentMessage = {
      ...message,
      id: `msg-${Date.now()}`,
      timestamp: Date.now(),
    };
    set((state) => ({
      messages: [...state.messages, newMessage],
    }));
  },
  clearMessages: () => set({ messages: [] }),

  // Workflow visualization
  workflowNodes: [],
  setWorkflowNodes: (nodes) => set({ workflowNodes: nodes }),
  updateNodeStatus: (id, status) => {
    set((state) => ({
      workflowNodes: state.workflowNodes.map((node) =>
        node.id === id ? { ...node, status } : node
      ),
    }));
  },

  // Interactive elements
  tokens: [],
  addToken: (token) => {
    set((state) => ({
      tokens: [...state.tokens, token],
    }));
  },
  clearTokens: () => set({ tokens: [] }),

  // Quiz state
  quizAnswers: new Map(),
  setQuizAnswer: (questionId, answer) => {
    set((state) => {
      const newAnswers = new Map(state.quizAnswers);
      newAnswers.set(questionId, answer);
      return { quizAnswers: newAnswers };
    });
  },
  quizScore: 0,
  setQuizScore: (score) => set({ quizScore: score }),

  // Demo completion
  demoCompleted: false,
  completeDemo: () => set({ demoCompleted: true, currentView: 'complete' }),
}));

// Import tutorial steps for reference
import { tutorialSteps } from '../data/tutorial';
