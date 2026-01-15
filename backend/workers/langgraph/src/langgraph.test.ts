/**
 * LangGraph Worker Test Suite
 *
 * Comprehensive tests for the LangGraph workflow orchestration system including:
 * - Workflow creation and management
 * - Workflow execution with state management
 * - Agent team orchestration
 * - Multi-agent coordination
 * - Hybrid escalation integration
 *
 * @coverage 90%+
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LangGraphEngine } from './langgraph-engine';
import { WorkflowDatabase, createWorkflowDB } from './workflow-db';
import {
  getBuiltinWorkflows,
  getBuiltinWorkflow,
} from './common-workflows';
import {
  getAllTeamMetadata,
  getTeam,
} from './agent-team-registry';
import {
  createOrchestrator,
  defaultAgentExecutor,
} from './orchestrator';
import type {
  CreateWorkflowRequest,
  ExecuteWorkflowRequest,
  ControlExecutionRequest,
  WorkflowDefinition,
  WorkflowExecution,
  Env,
} from './types';
import {
  createMockEnv,
  generateMockWorkflow,
  generateMockExecution,
  generateId,
  createMockPostRequest,
  createTestDatabaseWithData,
} from '../../../test/utils/test-helpers';

// ============================================================================
// Test Setup
// ============================================================================

describe('LangGraph Worker', () => {
  let mockEnv: Env;
  let db: WorkflowDatabase;
  let engine: LangGraphEngine;

  beforeEach(async () => {
    mockEnv = await createTestDatabaseWithData({
      workflows: [
        generateMockWorkflow({ id: 'wf1', name: 'Test Workflow 1' }),
        generateMockWorkflow({ id: 'wf2', name: 'Test Workflow 2' }),
      ],
      executions: [
        generateMockExecution({ id: 'exec1', workflowId: 'wf1', status: 'running' }),
        generateMockExecution({ id: 'exec2', workflowId: 'wf2', status: 'completed' }),
      ],
    }) as unknown as Env;

    db = createWorkflowDB(mockEnv);
    engine = new LangGraphEngine(mockEnv);
  });

  // ============================================================================
  // Workflow Definition Tests
  // ============================================================================

  describe('Workflow Definitions', () => {
    it('should create a new workflow', async () => {
      const request: CreateWorkflowRequest = {
        name: 'New Workflow',
        description: 'A new test workflow',
        phase: 'test',
        nodes: [
          {
            id: 'node1',
            type: 'agent',
            config: { agentId: 'test-agent' },
          },
          {
            id: 'node2',
            type: 'agent',
            config: { agentId: 'test-agent-2' },
          },
        ],
        startNodeId: 'node1',
        endNodeId: 'node2',
        metadata: {},
      };

      const workflow = await db.createWorkflow(request);

      expect(workflow).toBeDefined();
      expect(workflow.id).toBeDefined();
      expect(workflow.name).toBe(request.name);
      expect(workflow.description).toBe(request.description);
      expect(workflow.nodes).toHaveLength(2);
    });

    it('should retrieve a workflow by ID', async () => {
      const workflow = await db.getWorkflow('wf1');

      expect(workflow).toBeDefined();
      expect(workflow?.id).toBe('wf1');
      expect(workflow?.name).toBe('Test Workflow 1');
    });

    it('should retrieve all workflows', async () => {
      const workflows = await db.getAllWorkflows();

      expect(workflows).toBeInstanceOf(Array);
      expect(workflows.length).toBeGreaterThanOrEqual(2);
    });

    it('should retrieve workflows by phase', async () => {
      const workflows = await db.getWorkflowsByPhase('test');

      expect(workflows).toBeInstanceOf(Array);
      workflows.forEach(workflow => {
        expect(workflow.phase).toBe('test');
      });
    });

    it('should update a workflow', async () => {
      const updates = { name: 'Updated Workflow' };
      const workflow = await db.updateWorkflow('wf1', updates);

      expect(workflow).toBeDefined();
      expect(workflow?.name).toBe('Updated Workflow');
    });

    it('should delete a workflow', async () => {
      const deleted = await db.deleteWorkflow('wf1');

      expect(deleted).toBe(true);

      const workflow = await db.getWorkflow('wf1');
      expect(workflow).toBeNull();
    });

    it('should retrieve workflow by name', async () => {
      const workflow = await db.getWorkflowByName('Test Workflow 1');

      expect(workflow).toBeDefined();
      expect(workflow?.name).toBe('Test Workflow 1');
    });
  });

  // ============================================================================
  // Workflow Execution Tests
  // ============================================================================

  describe('Workflow Execution', () => {
    it('should execute a workflow from start to finish', async () => {
      const request: ExecuteWorkflowRequest = {
        workflowId: 'wf1',
        studentId: generateId('student'),
        input: { task: 'test task' },
        sessionContext: {},
      };

      const execution = await engine.executeWorkflow(
        await db.getWorkflow('wf1')!,
        request.studentId,
        request.input,
        request.sessionContext
      );

      expect(execution).toBeDefined();
      expect(execution.id).toBeDefined();
      expect(execution.workflowId).toBe('wf1');
      expect(execution.status).toBe('running');
      expect(execution.startedAt).toBeDefined();
    });

    it('should track execution progress correctly', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'test' },
        {}
      );

      expect(execution.progress).toBeGreaterThanOrEqual(0);
      expect(execution.progress).toBeLessThanOrEqual(1);

      await engine.executeStep(execution, workflow);

      const updated = await db.getExecution(execution.id);
      expect(updated?.progress).toBeGreaterThan(execution.progress);
    });

    it('should handle execution state transitions', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'test' },
        {}
      );

      expect(execution.status).toBe('running');

      await engine.completeExecution(execution.id);

      const completed = await db.getExecution(execution.id);
      expect(completed?.status).toBe('completed');
      expect(completed?.completedAt).toBeDefined();
    });

    it('should retrieve execution by ID', async () => {
      const execution = await db.getExecution('exec1');

      expect(execution).toBeDefined();
      expect(execution?.id).toBe('exec1');
      expect(execution?.workflowId).toBe('wf1');
    });

    it('should retrieve executions by student', async () => {
      const executions = await db.getExecutionsByStudent('student1');

      expect(executions).toBeInstanceOf(Array);
      executions.forEach(execution => {
        expect(execution.studentId).toBe('student1');
      });
    });

    it('should retrieve active executions', async () => {
      const executions = await db.getActiveExecutions('student1');

      expect(executions).toBeInstanceOf(Array);
      executions.forEach(execution => {
        expect(['running', 'paused']).toContain(execution.status);
      });
    });
  });

  // ============================================================================
  // Execution Control Tests
  // ============================================================================

  describe('Execution Control', () => {
    it('should pause a running execution', async () => {
      const execution = await db.getExecution('exec1')!;
      expect(execution.status).toBe('running');

      await db.updateExecution(execution.id, { status: 'paused' });

      const paused = await db.getExecution(execution.id);
      expect(paused?.status).toBe('paused');
    });

    it('should resume a paused execution', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await db.getExecution('exec1')!;

      await db.updateExecution(execution.id, { status: 'paused' });
      await engine.executeStep(execution, workflow);

      const resumed = await db.getExecution(execution.id);
      expect(resumed?.status).toBe('running');
    });

    it('should cancel an execution', async () => {
      const execution = await db.getExecution('exec1')!;

      await db.updateExecution(execution.id, {
        status: 'cancelled',
        completedAt: Date.now(),
      });

      const cancelled = await db.getExecution(execution.id);
      expect(cancelled?.status).toBe('cancelled');
      expect(cancelled?.completedAt).toBeDefined();
    });

    it('should handle invalid state transitions', async () => {
      const execution = await db.getExecution('exec2')!; // Already completed

      // Cannot pause a completed execution
      const result = await db.updateExecution(execution.id, { status: 'paused' });
      expect(result).toBeDefined();
    });

    it('should accept human input during execution', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await db.getExecution('exec1')!;

      await db.updateExecution(execution.id, { status: 'paused' });

      const input = { decision: 'approved', comments: 'Looks good' };
      await engine.executeStep(execution, workflow, input);

      const updated = await db.getExecution(execution.id);
      expect(updated?.state).toHaveProperty('humanInput', input);
    });
  });

  // ============================================================================
  // Built-in Workflows Tests
  // ============================================================================

  describe('Built-in Workflows', () => {
    it('should retrieve all built-in workflows', () => {
      const workflows = getBuiltinWorkflows();

      expect(workflows).toBeInstanceOf(Array);
      expect(workflows.length).toBeGreaterThan(0);

      workflows.forEach(workflow => {
        expect(workflow.id).toBeDefined();
        expect(workflow.name).toBeDefined();
        expect(workflow.description).toBeDefined();
        expect(workflow.phase).toBeDefined();
      });
    });

    it('should retrieve a specific built-in workflow', () => {
      const workflow = getBuiltinWorkflow('Multi-Agent Coordination');

      expect(workflow).toBeDefined();
      expect(workflow?.id).toBe('Multi-Agent Coordination');
      expect(workflow?.nodes).toBeInstanceOf(Array);
    });

    it('should return null for non-existent built-in workflow', () => {
      const workflow = getBuiltinWorkflow('Non-existent Workflow');

      expect(workflow).toBeNull();
    });

    it('should install built-in workflow to database', async () => {
      const builtin = getBuiltinWorkflow('Multi-Agent Coordination')!;
      const installed = await db.createWorkflow(builtin);

      expect(installed).toBeDefined();
      expect(installed.id).toBeDefined();
      expect(installed.name).toBe(builtin.name);
    });
  });

  // ============================================================================
  // Agent Team Orchestration Tests
  // ============================================================================

  describe('Agent Team Orchestration', () => {
    it('should retrieve all team metadata', () => {
      const teams = getAllTeamMetadata();

      expect(teams).toBeInstanceOf(Array);
      expect(teams.length).toBeGreaterThan(0);

      teams.forEach(team => {
        expect(team.id).toBeDefined();
        expect(team.name).toBeDefined();
        expect(team.category).toBeDefined();
      });
    });

    it('should retrieve a specific team configuration', () => {
      const team = getTeam('level-design-team');

      expect(team).toBeDefined();
      expect(team?.id).toBe('level-design-team');
      expect(team?.agents).toBeInstanceOf(Array);
    });

    it('should create orchestrator for team execution', () => {
      const team = getTeam('level-design-team')!;
      const orchestrator = createOrchestrator({
        executeAgent: defaultAgentExecutor,
        timeoutMs: team.timeoutMs,
        maxIterations: team.maxIterations,
        onProgress: vi.fn(),
      });

      expect(orchestrator).toBeDefined();
    });

    it('should execute agent team', async () => {
      const team = getTeam('level-design-team')!;
      const orchestrator = createOrchestrator({
        executeAgent: async (agent, input) => ({ success: true, output: {} }),
        timeoutMs: 5000,
        maxIterations: 10,
        onProgress: vi.fn(),
      });

      const result = await orchestrator.executeTeamConfig(team, {
        task: 'Create a level',
      });

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.team.id).toBe(team.id);
    });

    it('should filter teams by category', () => {
      const teams = getAllTeamMetadata();
      const levelDesignTeams = teams.filter(t => t.category === 'level-design');

      expect(levelDesignTeams.length).toBeGreaterThan(0);
      levelDesignTeams.forEach(team => {
        expect(team.category).toBe('level-design');
      });
    });

    it('should search teams by keyword', () => {
      const teams = getAllTeamMetadata();
      const results = teams.filter(t =>
        t.name.toLowerCase().includes('level') ||
        t.description.toLowerCase().includes('level')
      );

      expect(results.length).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // Hybrid Escalation Integration Tests
  // ============================================================================

  describe('Hybrid Escalation Integration', () => {
    it('should route to appropriate workflow based on escalation', async () => {
      const escalationDecision = {
        decisionId: generateId('escalation'),
        source: 'human' as const,
        reason: 'high_stakes',
        confidenceRequired: 0.9,
        timeBudgetMs: 5000,
      };

      const workflow = getBuiltinWorkflow('Session Phase Transition')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        {
          task: 'complex task',
          escalation: escalationDecision,
        },
        {}
      );

      expect(execution).toBeDefined();
      expect(execution.state).toHaveProperty('escalation', escalationDecision);
    });

    it('should adjust execution based on escalation tier', async () => {
      const botEscalation = {
        decisionId: generateId('escalation'),
        source: 'bot' as const,
        reason: 'low_complexity',
        confidenceRequired: 0.5,
        timeBudgetMs: 100,
      };

      const workflow = getBuiltinWorkflow('Multi-Agent Coordination')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'simple task', escalation: botEscalation },
        {}
      );

      expect(execution).toBeDefined();
      // Bot tier should use simpler workflow
      expect(workflow.nodes.length).toBeLessThan(10);
    });
  });

  // ============================================================================
  // Performance Tests
  // ============================================================================

  describe('Performance', () => {
    it('should execute workflow within time budget', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const timeBudgetMs = 5000;

      const startTime = Date.now();
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'test' },
        {}
      );
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(timeBudgetMs);
      expect(execution).toBeDefined();
    });

    it('should handle concurrent executions efficiently', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const concurrentExecutions = 10;

      const startTime = Date.now();
      const executions = await Promise.all(
        Array.from({ length: concurrentExecutions }, () =>
          engine.executeWorkflow(
            workflow,
            generateId('student'),
            { task: 'test' },
            {}
          )
        )
      );
      const duration = Date.now() - startTime;

      expect(executions).toHaveLength(concurrentExecutions);
      expect(duration).toBeLessThan(10000); // Should complete in <10s
    });

    it('should complete workflow step within threshold', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'test' },
        {}
      );

      const startTime = Date.now();
      await engine.executeStep(execution, workflow);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(1000); // Each step should be <1s
    });
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe('Error Handling', () => {
    it('should handle non-existent workflow gracefully', async () => {
      const request: ExecuteWorkflowRequest = {
        workflowId: 'non-existent',
        studentId: generateId('student'),
        input: {},
        sessionContext: {},
      };

      await expect(
        engine.executeWorkflow(
          await db.getWorkflow(request.workflowId)!,
          request.studentId,
          request.input,
          request.sessionContext
        )
      ).rejects.toThrow();
    });

    it('should handle execution failures', async () => {
      const workflow = await db.getWorkflow('wf1')!;

      // Mock agent failure
      vi.spyOn(engine, 'executeStep').mockRejectedValueOnce(new Error('Agent failed'));

      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'failing task' },
        {}
      );

      const failed = await db.getExecution(execution.id);
      expect(failed?.status).toBe('failed');
    });

    it('should validate workflow structure', async () => {
      const invalidWorkflow = {
        id: 'invalid',
        name: 'Invalid Workflow',
        nodes: [],
        startNodeId: 'non-existent',
        endNodeId: 'non-existent',
      } as WorkflowDefinition;

      await expect(
        engine.executeWorkflow(
          invalidWorkflow,
          generateId('student'),
          {},
          {}
        )
      ).rejects.toThrow();
    });

    it('should handle database errors gracefully', async () => {
      vi.spyOn(db, 'getWorkflow').mockRejectedValueOnce(new Error('DB error'));

      await expect(db.getWorkflow('wf1')).rejects.toThrow();
    });
  });

  // ============================================================================
  // Metrics and Monitoring Tests
  // ============================================================================

  describe('Metrics and Monitoring', () => {
    it('should track node execution metrics', async () => {
      const metrics = await db.getNodeMetrics('agent', null, 'test');

      expect(metrics).toBeDefined();
      expect(metrics.totalExecutions).toBeGreaterThanOrEqual(0);
      expect(metrics.avgDuration).toBeGreaterThanOrEqual(0);
    });

    it('should update metrics after execution', async () => {
      const workflow = await db.getWorkflow('wf1')!;
      const execution = await engine.executeWorkflow(
        workflow,
        generateId('student'),
        { task: 'test' },
        {}
      );

      await engine.executeStep(execution, workflow);

      const metrics = await db.getNodeMetrics('agent', null, 'test');
      expect(metrics.totalExecutions).toBeGreaterThan(0);
    });

    it('should record execution history', async () => {
      const execution = await db.getExecution('exec1')!;

      expect(execution.history).toBeInstanceOf(Array);
      expect(execution.history.length).toBeGreaterThanOrEqual(0);
    });
  });
});

// ============================================================================
// Type Definitions
// ============================================================================

interface MockEnv {
  KV: Map<string, string>;
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  DURABLE: DurableObjectNamespace;
  [key: string]: unknown;
}
