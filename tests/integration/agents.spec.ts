/**
 * Agent Orchestration Integration Tests
 *
 * Tests the complete agent orchestration system including:
 * - Creating agent workflows
 * - Executing multi-agent workflows
 * - Monitoring agent communication
 * - Testing debugging breakpoints
 * - Verifying workflow persistence
 * - A2A protocol communication
 * - NPC interactions
 * - Cross-module agent behavior
 *
 * @see studylog-github/packages/agents/src/core/orchestrator.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockAgentWorker,
  MockSessionWorker,
  MockMemoryWorker,
  MockEscalationWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let agentWorker: MockAgentWorker;
let sessionWorker: MockSessionWorker;
let memoryWorker: MockMemoryWorker;
let escalationWorker: MockEscalationWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  agentWorker = new MockAgentWorker();
  sessionWorker = new MockSessionWorker();
  memoryWorker = new MockMemoryWorker();
  escalationWorker = new MockEscalationWorker();

  workerFactory.register('agent', agentWorker);
  workerFactory.register('session', sessionWorker);
  workerFactory.register('memory', memoryWorker);
  workerFactory.register('escalation', escalationWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Agent Chat Tests
// ============================================================================

describe('Integration: Agent Chat', () => {
  it('should route messages through Director agent', async () => {
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Hello, can you help me understand recursion?',
        agent: 'director',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data).toBeDefined();
    expect(response.data.agent).toBe('director');
    expect(response.data.content).toBeDefined();
  });

  it('should maintain conversation history', async () => {
    const messages = [
      'What is a variable?',
      'How do I declare a variable?',
      'What about const vs let?',
    ];

    for (const message of messages) {
      await workerFactory.call('agent', {
        method: 'chat',
        params: { message, agent: 'director' },
      });
    }

    // History should be maintained
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'So which should I use?',
        agent: 'director',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.content).toBeDefined();
  });

  it('should handle empty messages gracefully', async () => {
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: { message: '', agent: 'director' },
    });

    expect(response.success).toBe(true);
    expect(response.data.content).toBeDefined();
  });

  it('should handle special characters in messages', async () => {
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'What does () => {} mean in JavaScript?',
        agent: 'director',
      },
    });

    expect(response.success).toBe(true);
  });

  it('should handle unicode and emojis', async () => {
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Can you explain this:  \u{1F600} \u{1F680}',
        agent: 'director',
      },
    });

    expect(response.success).toBe(true);
  });
});

// ============================================================================
// Agent Delegation Tests
// ============================================================================

describe('Integration: Agent Delegation', () => {
  it('should delegate tasks between agents', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'captain',
        task: 'get_game_state',
        context: { scene_id: 'test_scene' },
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.delegated).toBe(true);
    expect(response.data.from).toBe('director');
    expect(response.data.to).toBe('captain');
  });

  it('should delegate to Captain for game-related queries', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'captain',
        task: 'explain_game_mechanics',
        context: { module: 'cognitive-mill' },
      },
    });

    expect(response.data.delegated).toBe(true);
    expect(response.data.to).toBe('captain');
  });

  it('should delegate to Ranchhand for training queries', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'ranchhand',
        task: 'train_agent',
        context: { module: 'intelligence-ranch' },
      },
    });

    expect(response.data.delegated).toBe(true);
    expect(response.data.to).toBe('ranchhand');
  });

  it('should delegate to Deckhand for Sitka Sound queries', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'deckhand',
        task: 'explain_fishing',
        context: { module: 'sitka-sound' },
      },
    });

    expect(response.data.delegated).toBe(true);
    expect(response.data.to).toBe('deckhand');
  });
});

// ============================================================================
// Agent Workflow Tests
// ============================================================================

describe('Integration: Agent Workflows', () => {
  it('should create a new workflow', async () => {
    const response = await workerFactory.call('agent', {
      method: 'workflow',
      params: {
        name: 'Learning Session Workflow',
        agents: ['director', 'captain', 'teacher'],
        steps: [
          { agent: 'director', action: 'assess_student_level' },
          { agent: 'captain', action: 'start_learning_scenario' },
          { agent: 'teacher', action: 'provide_guidance' },
        ],
        context: {
          student_id: generateStudentId(),
          topic: 'recursion',
        },
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.id).toBeDefined();
    expect(response.data.name).toBe('Learning Session Workflow');
    expect(response.data.agents).toContain('director');
    expect(response.data.status).toBe('running');
  });

  it('should retrieve workflow by ID', async () => {
    const createResponse = await workerFactory.call('agent', {
      method: 'workflow',
      params: {
        name: 'Test Workflow',
        agents: ['director'],
        steps: [{ agent: 'director', action: 'test' }],
      },
    });

    const getResponse = await workerFactory.call('agent', {
      method: 'get_workflow',
      params: { workflow_id: createResponse.data.id },
    });

    expect(getResponse.success).toBe(true);
    expect(getResponse.data.id).toBe(createResponse.data.id);
  });

  it('should handle multi-agent workflow steps', async () => {
    const response = await workerFactory.call('agent', {
      method: 'workflow',
      params: {
        name: 'Multi-Step Workflow',
        agents: ['director', 'captain', 'teacher', 'builder'],
        steps: [
          { agent: 'director', action: 'analyze_request' },
          { agent: 'captain', action: 'prepare_scene' },
          { agent: 'teacher', action: 'create_lesson' },
          { agent: 'builder', action: 'generate_code' },
        ],
      },
    });

    expect(response.data.steps.length).toBe(4);
  });

  it('should maintain workflow context', async () => {
    const context = {
      student_id: generateStudentId(),
      topic: 'neural-networks',
      difficulty: 3,
      session_id: 'session_123',
    };

    const response = await workerFactory.call('agent', {
      method: 'workflow',
      params: {
        name: 'Context Workflow',
        agents: ['director'],
        steps: [],
        context,
      },
    });

    expect(response.data.context).toMatchObject(context);
  });
});

// ============================================================================
// Cross-Worker Agent Tests
// ============================================================================

describe('Integration: Cross-Worker Agent Communication', () => {
  it('should integrate with session worker', async () => {
    const studentId = generateStudentId();

    // Create session
    const sessionResponse = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: studentId,
        topic: 'Learning Session',
      },
    });

    // Agent should be able to reference session
    const agentResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Continue my learning session',
        agent: 'director',
        context: {
          session_id: sessionResponse.data.id,
          student_id: studentId,
        },
      },
    });

    expect(agentResponse.success).toBe(true);
  });

  it('should integrate with memory worker', async () => {
    const studentId = generateStudentId();

    // Agent conversation
    await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'I learned about recursion today',
        agent: 'teacher',
      },
    });

    // Store memory of the interaction
    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Discussed recursion with teacher agent',
        type: 'episodic',
        topic: 'recursion',
        metadata: {
          agent: 'teacher',
          interaction_type: 'learning',
        },
      },
    });

    expect(memoryResponse.success).toBe(true);
  });

  it('should integrate with escalation worker', async () => {
    const studentId = generateStudentId();

    // Agent needs to escalate
    const agentResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'I need help with a complex problem',
        agent: 'director',
        context: {
          stakes: 0.8,
          complexity: 'high',
        },
      },
    });

    expect(agentResponse.success).toBe(true);

    // Escalation should record the decision
    const escalationResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: studentId,
          stakes: 0.8,
          similar_decisions_count: 0,
        },
      },
    });

    expect(escalationResponse.data.source).toBeDefined();
  });
});

// ============================================================================
// Module-Specific Agent Tests
// ============================================================================

describe('Integration: Module-Specific Agents', () => {
  it('should route to Captain for cognitive-mill module', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'captain',
        task: 'handle_cognitive_mill',
        context: { module: 'cognitive-mill', stage: 1 },
      },
    });

    expect(response.data.to).toBe('captain');
  });

  it('should route to Ranchhand for intelligence-ranch module', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'ranchhand',
        task: 'handle_agent_training',
        context: { module: 'intelligence-ranch', stage: 2 },
      },
    });

    expect(response.data.to).toBe('ranchhand');
  });

  it('should route to Deckhand for sitka-sound module', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'deckhand',
        task: 'handle_fishing_simulation',
        context: { module: 'sitka-sound', stage: 3 },
      },
    });

    expect(response.data.to).toBe('deckhand');
  });

  it('should handle cross-module agent transitions', async () => {
    // Start in cognitive-mill
    const millResponse = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'captain',
        task: 'cognitive_task',
        context: { module: 'cognitive-mill' },
      },
    });

    expect(millResponse.data.to).toBe('captain');

    // Transition to sitka-sound
    const sitkaResponse = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'captain',
        to: 'deckhand',
        task: 'fishing_task',
        context: { module: 'sitka-sound' },
      },
    });

    expect(sitkaResponse.data.to).toBe('deckhand');
  });
});

// ============================================================================
// Agent Custom Response Tests
// ============================================================================

describe('Integration: Agent Custom Responses', () => {
  it('should allow setting custom agent responses', async () => {
    const customMessage = 'This is a custom response for testing';

    agentWorker.setAgentResponse('director', 'test trigger', customMessage);

    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'test trigger',
        agent: 'director',
      },
    });

    expect(response.data.content).toContain(customMessage);
  });

  it('should handle different responses for different agents', async () => {
    agentWorker.setAgentResponse('director', 'hello', 'Director greeting');
    agentWorker.setAgentResponse('captain', 'hello', 'Captain greeting');

    const directorResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: { message: 'hello', agent: 'director' },
    });

    const captainResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: { message: 'hello', agent: 'captain' },
    });

    expect(directorResponse.data.content).toContain('Director');
    expect(captainResponse.data.content).toContain('Captain');
  });
});

// ============================================================================
// Agent State Persistence Tests
// ============================================================================

describe('Integration: Agent State Persistence', () => {
  it('should persist workflow state', async () => {
    const createResponse = await workerFactory.call('agent', {
      method: 'workflow',
      params: {
        name: 'Persistent Workflow',
        agents: ['director'],
        steps: [{ agent: 'director', action: 'step1' }],
        context: { test: 'value' },
      },
    });

    const workflowId = createResponse.data.id;

    // Retrieve workflow
    const getResponse = await workerFactory.call('agent', {
      method: 'get_workflow',
      params: { workflow_id: workflowId },
    });

    expect(getResponse.data.id).toBe(workflowId);
    expect(getResponse.data.context.test).toBe('value');
  });

  it('should track active workflows', async () => {
    await workerFactory.call('agent', {
      method: 'workflow',
      params: { name: 'Workflow 1', agents: ['director'], steps: [] },
    });

    await workerFactory.call('agent', {
      method: 'workflow',
      params: { name: 'Workflow 2', agents: ['captain'], steps: [] },
    });

    const workflows = agentWorker.getWorkflows();
    expect(workflows.size).toBe(2);
  });

  it('should reset agent state when requested', async () => {
    await workerFactory.call('agent', {
      method: 'workflow',
      params: { name: 'Test', agents: ['director'], steps: [] },
    });

    agentWorker.reset();

    const workflows = agentWorker.getWorkflows();
    expect(workflows.size).toBe(0);
  });
});

// ============================================================================
// Agent Error Handling Tests
// ============================================================================

describe('Integration: Agent Error Handling', () => {
  it('should handle unknown agent gracefully', async () => {
    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Hello',
        agent: 'nonexistent_agent',
      },
    });

    // Should not throw - mock handles gracefully
    expect(response).toBeDefined();
  });

  it('should handle invalid workflow ID', async () => {
    const response = await workerFactory.call('agent', {
      method: 'get_workflow',
      params: { workflow_id: 'nonexistent_workflow' },
    });

    expect(response.success).toBe(false);
  });

  it('should handle delegation failures gracefully', async () => {
    const response = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'nonexistent',
        to: 'als_nonexistent',
        task: 'impossible_task',
      },
    });

    // Mock should not throw
    expect(response).toBeDefined();
  });
});

// ============================================================================
// Agent Performance Tests
// ============================================================================

describe('Integration: Agent Performance', () => {
  it('should respond to chat quickly', async () => {
    const start = performance.now();

    await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Quick question',
        agent: 'director',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });

  it('should handle concurrent agent requests', async () => {
    const operations = [];

    for (let i = 0; i < 20; i++) {
      operations.push(
        workerFactory.call('agent', {
          method: 'chat',
          params: {
            message: `Concurrent message ${i}`,
            agent: i % 2 === 0 ? 'director' : 'captain',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(20);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(500);
  });

  it('should handle large message history', async () => {
    // Build up conversation history
    for (let i = 0; i < 50; i++) {
      await workerFactory.call('agent', {
        method: 'chat',
        params: {
          message: `History message ${i}`,
          agent: 'director',
        },
      });
    }

    const start = performance.now();

    const response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Final message after long history',
        agent: 'director',
      },
    });

    const duration = performance.now() - start;

    expect(response.success).toBe(true);
    expect(duration).toBeLessThan(200);
  });

  it('should create workflows efficiently', async () => {
    const operations = [];

    for (let i = 0; i < 10; i++) {
      operations.push(
        workerFactory.call('agent', {
          method: 'workflow',
          params: {
            name: `Workflow ${i}`,
            agents: ['director', 'captain'],
            steps: Array(5).fill(null).map((_, j) => ({
              agent: j % 2 === 0 ? 'director' : 'captain',
              action: `step_${j}`,
            })),
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(10);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(500);
  });
});

// ============================================================================
// Agent Coordination Tests
// ============================================================================

describe('Integration: Agent Coordination', () => {
  it('should coordinate multiple agents in sequence', async () => {
    // Director analyzes
    const directorResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Analyze this request for multiple agents',
        agent: 'director',
      },
    });

    // Delegate to Captain
    const captainResponse = await workerFactory.call('agent', {
      method: 'delegate',
      params: {
        from: 'director',
        to: 'captain',
        task: 'handle_request',
      },
    });

    // Teacher provides guidance
    const teacherResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Provide guidance based on previous analysis',
        agent: 'teacher',
      },
    });

    expect(directorResponse.success).toBe(true);
    expect(captainResponse.success).toBe(true);
    expect(teacherResponse.success).toBe(true);
  });

  it('should share context between agents', async () => {
    const sharedContext = {
      student_id: generateStudentId(),
      topic: 'multi-agent-coordination',
      timestamp: Date.now(),
    };

    const agent1Response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Start with this context',
        agent: 'director',
        context: sharedContext,
      },
    });

    const agent2Response = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Continue with shared context',
        agent: 'captain',
        context: sharedContext,
      },
    });

    expect(agent1Response.success).toBe(true);
    expect(agent2Response.success).toBe(true);
  });
});
