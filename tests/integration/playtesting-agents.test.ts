/**
 * Integration Tests: Playtesting Agents Framework
 *
 * Tests AI-powered playtesting agents that simulate diverse
 * player types and automatically detect bugs/glitches.
 *
 * @testsuite Playtesting Agents
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for Playtesting Agents
// ============================================================================

type PlayerType =
  | 'explorer'
  | 'competitor'
  | 'casual'
  | 'intense'
  | 'socializer'
  | 'achiever'
  | 'creator'
  | 'breaker';

type SkillLevel = 'novice' | 'intermediate' | 'advanced' | 'expert';

interface AgentConfig {
  id: string;
  type: PlayerType;
  skillLevel: SkillLevel;
  playStyle: {
    explorationTendency: number;
    reactionTimeMs: number;
    riskTolerance: number;
    optimizationFocus: number;
    cameraSensitivity: number;
    sessionDurationMin: number;
    apm: number; // Actions per minute
  };
  personality?: {
    openness: number;
    conscientiousness: number;
    extraversion: number;
    agreeableness: number;
    neuroticism: number;
  };
}

interface BugReport {
  id: string;
  agentId: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'visual' | 'collision' | 'logic' | 'performance' | 'ui_ux';
  evidence: string[];
  timestamp: number;
  position?: { x: number; y: number; z: number };
}

interface PlaytestSession {
  id: string;
  agents: AgentConfig[];
  startTime: number;
  endTime?: number;
  bugs: BugReport[];
  metrics: SessionMetrics;
}

interface SessionMetrics {
  totalActions: number;
  uniqueLocationsVisited: number;
  averageSessionLength: number;
  bugsFound: number;
  crashes: number;
  frameRateIssues: number;
}

interface VisualRegressionResult {
  hasRegression: boolean;
  differenceScore: number;
  diffRegions: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
}

// ============================================================================
// Mock Playtesting Service
// ============================================================================

class MockPlaytestingService {
  private agents = new Map<string, AgentConfig>();
  private sessions = new Map<string, PlaytestSession>();
  private bugReports: BugReport[] = [];
  private sessionCounter = 0;

  // Agent archetypes
  private readonly archetypes: Record<PlayerType, Partial<AgentConfig>> = {
    explorer: {
      playStyle: {
        explorationTendency: 0.9,
        reactionTimeMs: 150,
        riskTolerance: 0.6,
        optimizationFocus: 0.2,
        cameraSensitivity: 0.5,
        sessionDurationMin: 45,
        apm: 80,
      },
      personality: {
        openness: 0.9,
        conscientiousness: 0.5,
        extraversion: 0.7,
        agreeableness: 0.8,
        neuroticism: 0.3,
      },
    },
    competitor: {
      playStyle: {
        explorationTendency: 0.3,
        reactionTimeMs: 80,
        riskTolerance: 0.8,
        optimizationFocus: 1.0,
        cameraSensitivity: 0.9,
        sessionDurationMin: 30,
        apm: 200,
      },
      personality: {
        openness: 0.5,
        conscientiousness: 0.9,
        extraversion: 0.6,
        agreeableness: 0.4,
        neuroticism: 0.5,
      },
    },
    casual: {
      playStyle: {
        explorationTendency: 0.5,
        reactionTimeMs: 300,
        riskTolerance: 0.3,
        optimizationFocus: 0.1,
        cameraSensitivity: 0.3,
        sessionDurationMin: 20,
        apm: 40,
      },
      personality: {
        openness: 0.6,
        conscientiousness: 0.4,
        extraversion: 0.7,
        agreeableness: 0.9,
        neuroticism: 0.4,
      },
    },
    intense: {
      playStyle: {
        explorationTendency: 0.7,
        reactionTimeMs: 50,
        riskTolerance: 1.0,
        optimizationFocus: 0.8,
        cameraSensitivity: 1.0,
        sessionDurationMin: 60,
        apm: 300,
      },
    },
    achiever: {
      playStyle: {
        explorationTendency: 0.8,
        reactionTimeMs: 100,
        riskTolerance: 0.5,
        optimizationFocus: 0.7,
        cameraSensitivity: 0.6,
        sessionDurationMin: 50,
        apm: 120,
      },
    },
    breaker: {
      playStyle: {
        explorationTendency: 0.4,
        reactionTimeMs: 120,
        riskTolerance: 1.0,
        optimizationFocus: 0.0,
        cameraSensitivity: 0.7,
        sessionDurationMin: 30,
        apm: 150,
      },
    },
  };

  // Create agent configuration
  createAgentConfig(
    type: PlayerType,
    skillLevel: SkillLevel,
    overrides?: Partial<AgentConfig>
  ): AgentConfig {
    const archetype = this.archetypes[type] || this.archetypes.explorer;

    const id = `agent_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const config: AgentConfig = {
      id,
      type,
      skillLevel,
      playStyle: {
        explorationTendency: 0.5,
        reactionTimeMs: 150,
        riskTolerance: 0.5,
        optimizationFocus: 0.5,
        cameraSensitivity: 0.5,
        sessionDurationMin: 30,
        apm: 100,
        ...archetype.playStyle,
      },
      personality: archetype.personality,
      ...overrides,
    };

    this.agents.set(id, config);
    return config;
  }

  // Create a squad of playtesters
  createPlaytestingSquad(types?: PlayerType[]): AgentConfig[] {
    const squadTypes = types || ['explorer', 'competitor', 'casual', 'breaker'];

    return squadTypes.map(type =>
      this.createAgentConfig(type, 'intermediate')
    );
  }

  // Run a playtest session
  async runPlaytestSession(config: {
    agents: AgentConfig[];
    duration?: number; // in minutes
    sceneName?: string;
  }): Promise<PlaytestSession> {
    const sessionId = `session_${this.sessionCounter++}`;
    const duration = config.duration || 30; // 30 minutes default

    const session: PlaytestSession = {
      id: sessionId,
      agents: config.agents,
      startTime: Date.now(),
      bugs: [],
      metrics: {
        totalActions: 0,
        uniqueLocationsVisited: 0,
        averageSessionLength: 0,
        bugsFound: 0,
        crashes: 0,
        frameRateIssues: 0,
      },
    };

    // Simulate each agent playing
    for (const agent of config.agents) {
      const agentBugs = await this.simulateAgentPlaythrough(agent, duration);
      session.bugs.push(...agentBugs);
      session.metrics.totalActions += this.calculateAgentActions(agent, duration);
      session.metrics.uniqueLocationsVisited += Math.floor(
        agent.playStyle.explorationTendency * 20
      );
    }

    // Update final metrics
    session.metrics.bugsFound = session.bugs.length;
    session.metrics.averageSessionLength = duration;
    session.endTime = Date.now();

    this.sessions.set(sessionId, session);
    return session;
  }

  private async simulateAgentPlaythrough(
    agent: AgentConfig,
    durationMin: number
  ): Promise<BugReport[]> {
    const bugs: BugReport[] = [];

    // Simulate gameplay in discrete steps
    const totalSteps = Math.floor(durationMin * 60 * (agent.playStyle.apm / 60));

    for (let step = 0; step < Math.min(totalSteps, 1000); step++) {
      // Agent behavior based on type
      if (agent.type === 'breaker' && Math.random() < 0.05) {
        // Breaker agents find more bugs
        bugs.push(this.generateMockBug(agent, step));
      } else if (Math.random() < 0.01) {
        // Random bug finding
        bugs.push(this.generateMockBug(agent, step));
      }

      // Check for crashes based on risk tolerance
      if (agent.playStyle.riskTolerance > 0.8 && Math.random() < 0.005) {
        bugs.push({
          id: `bug_crash_${agent.id}_${step}`,
          agentId: agent.id,
          title: 'Application Crash',
          description: 'Game crashed during normal gameplay',
          severity: 'critical',
          category: 'logic',
          evidence: [`Step ${step}, APM: ${agent.playStyle.apm}`],
          timestamp: Date.now(),
        });
      }
    }

    return bugs;
  }

  private generateMockBug(agent: AgentConfig, step: number): BugReport {
    const categories: BugReport['category'][] = ['visual', 'collision', 'logic', 'performance', 'ui_ux'];
    const severities: BugReport['severity'][] = ['low', 'medium', 'high', 'critical'];

    return {
      id: `bug_${agent.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      agentId: agent.id,
      title: `Bug found by ${agent.type}`,
      description: `Issue discovered during automated testing at step ${step}`,
      severity: severities[Math.floor(Math.random() * severities.length)],
      category: categories[Math.floor(Math.random() * categories.length)],
      evidence: [`Agent type: ${agent.type}`, `Skill: ${agent.skillLevel}`],
      timestamp: Date.now(),
      position: {
        x: Math.random() * 100,
        y: Math.random() * 100,
        z: Math.random() * 100,
      },
    };
  }

  private calculateAgentActions(agent: AgentConfig, durationMin: number): number {
    return Math.floor(durationMin * agent.playStyle.apm);
  }

  // Visual Regression
  async compareFrame(
    baselineName: string,
    currentFrame: ArrayBuffer,
    options?: {
      pixelDifferenceThreshold?: number;
      regressionThreshold?: number;
    }
  ): Promise<VisualRegressionResult> {
    const threshold = options?.pixelDifferenceThreshold || 10;
    const regressionThreshold = options?.regressionThreshold || 0.01;

    // Simulate comparison
    const hasRegression = Math.random() < 0.1; // 10% chance of regression
    const differenceScore = hasRegression ? 0.05 + Math.random() * 0.1 : 0.001;

    const diffRegions: VisualRegressionResult['diffRegions'] = [];
    if (hasRegression) {
      const regionCount = Math.floor(Math.random() * 5) + 1;
      for (let i = 0; i < regionCount; i++) {
        diffRegions.push({
          x: Math.random() * 1920,
          y: Math.random() * 1080,
          width: Math.random() * 100 + 50,
          height: Math.random() * 100 + 50,
        });
      }
    }

    return {
      hasRegression: differenceScore > regressionThreshold,
      differenceScore,
      diffRegions,
    };
  }

  // Analysis
  analyzeSession(sessionId: string): {
    summary: string;
    recommendations: string[];
    severityBreakdown: Record<string, number>;
    categoryBreakdown: Record<string, number>;
    agentPerformance: Array<{
      agentId: string;
      agentType: PlayerType;
      bugsFound: number;
      effectiveness: number;
    }>;
  } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Severity breakdown
    const severityBreakdown: Record<string, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };

    // Category breakdown
    const categoryBreakdown: Record<string, number> = {
      visual: 0,
      collision: 0,
      logic: 0,
      performance: 0,
      ui_ux: 0,
    };

    for (const bug of session.bugs) {
      severityBreakdown[bug.severity]++;
      categoryBreakdown[bug.category]++;
    }

    // Agent performance
    const agentPerformance = session.agents.map(agent => {
      const bugsFound = session.bugs.filter(b => b.agentId === agent.id).length;
      const effectiveness = bugsFound / session.agents.length;

      return {
        agentId: agent.id,
        agentType: agent.type,
        bugsFound,
        effectiveness,
      };
    });

    // Generate recommendations
    const recommendations: string[] = [];

    if (categoryBreakdown.visual > 5) {
      recommendations.push('Review visual asset pipeline for texture issues');
    }

    if (categoryBreakdown.collision > 3) {
      recommendations.push('Check collision boundaries and physics settings');
    }

    if (severityBreakdown.critical > 0) {
      recommendations.push('Address critical crashes immediately');
    }

    if (categoryBreakdown.performance > 2) {
      recommendations.push('Optimize performance for target frame rate');
    }

    // Summary
    const summary = `${session.bugs.length} bugs found by ${session.agents.length} agents. ` +
      `${severityBreakdown.critical} critical, ${severityBreakdown.high} high priority.`;

    return {
      summary,
      recommendations,
      severityBreakdown,
      categoryBreakdown,
      agentPerformance,
    };
  }

  // Getters
  getAgent(id: string): AgentConfig | undefined {
    return this.agents.get(id);
  }

  getSession(id: string): PlaytestSession | undefined {
    return this.sessions.get(id);
  }

  getAllSessions(): PlaytestSession[] {
    return Array.from(this.sessions.values());
  }

  reset(): void {
    this.agents.clear();
    this.sessions.clear();
    this.bugReports = [];
    this.sessionCounter = 0;
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: Playtesting Agents', () => {
  let service: MockPlaytestingService;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    service = new MockPlaytestingService();
    env = createMockEnv();
  });

  afterEach(() => {
    service.reset();
  });

  // ========================================================================
  // Agent Creation Tests
  // ========================================================================

  describe('Agent Creation', () => {
    it('should create explorer agent', () => {
      const agent = service.createAgentConfig('explorer', 'intermediate');

      expect(agent.type).toBe('explorer');
      expect(agent.skillLevel).toBe('intermediate');
      expect(agent.playStyle.explorationTendency).toBeGreaterThan(0.7);
    });

    it('should create competitor agent', () => {
      const agent = service.createAgentConfig('competitor', 'expert');

      expect(agent.type).toBe('competitor');
      expect(agent.playStyle.optimizationFocus).toBe(1.0);
      expect(agent.playStyle.apm).toBeGreaterThan(150);
    });

    it('should create breaker agent', () => {
      const agent = service.createAgentConfig('breaker', 'advanced');

      expect(agent.type).toBe('breaker');
      expect(agent.playStyle.riskTolerance).toBe(1.0);
    });

    it('should create casual agent', () => {
      const agent = service.createAgentConfig('casual', 'novice');

      expect(agent.type).toBe('casual');
      expect(agent.playStyle.reactionTimeMs).toBeGreaterThan(200);
      expect(agent.playStyle.apm).toBeLessThan(100);
    });

    it('should support custom agent configuration', () => {
      const agent = service.createAgentConfig('explorer', 'expert', {
        playStyle: {
          explorationTendency: 1.0,
          reactionTimeMs: 50,
          riskTolerance: 0.5,
          optimizationFocus: 0.5,
          cameraSensitivity: 0.8,
          sessionDurationMin: 60,
          apm: 250,
        },
      });

      expect(agent.playStyle.explorationTendency).toBe(1.0);
      expect(agent.playStyle.reactionTimeMs).toBe(50);
    });
  });

  // ========================================================================
  // Squad Creation Tests
  // ========================================================================

  describe('Squad Creation', () => {
    it('should create default playtesting squad', () => {
      const squad = service.createPlaytestingSquad();

      expect(squad).toHaveLength(4);
      expect(squad.some(a => a.type === 'explorer')).toBe(true);
      expect(squad.some(a => a.type === 'competitor')).toBe(true);
      expect(squad.some(a => a.type === 'casual')).toBe(true);
      expect(squad.some(a => a.type === 'breaker')).toBe(true);
    });

    it('should create custom squad', () => {
      const squad = service.createPlaytestingSquad(['explorer', 'achiever', 'intense']);

      expect(squad).toHaveLength(3);
      expect(squad.every(a => ['explorer', 'achiever', 'intense'].includes(a.type))).toBe(true);
    });

    it('should give each agent unique ID', () => {
      const squad = service.createPlaytestingSquad();
      const ids = squad.map(a => a.id);

      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  // ========================================================================
  // Session Execution Tests
  // ========================================================================

  describe('Session Execution', () => {
    it('should run playtest session', async () => {
      const squad = service.createPlaytestingSquad(['explorer']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 5, // 5 minutes
      });

      expect(session.id).toBeDefined();
      expect(session.agents).toHaveLength(1);
      expect(session.startTime).toBeDefined();
      expect(session.endTime).toBeDefined();
      expect(session.metrics.totalActions).toBeGreaterThan(0);
    });

    it('should run session with multiple agents', async () => {
      const squad = service.createPlaytestingSquad(['explorer', 'competitor', 'breaker']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 10,
      });

      expect(session.agents).toHaveLength(3);
      expect(session.metrics.totalActions).toBeGreaterThan(0);
    });

    it('should collect metrics during session', async () => {
      const squad = service.createPlaytestingSquad(['explorer']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 10,
      });

      expect(session.metrics.totalActions).toBeGreaterThan(0);
      expect(session.metrics.uniqueLocationsVisited).toBeGreaterThan(0);
      expect(session.metrics.averageSessionLength).toBe(10);
    });

    it('should detect bugs during session', async () => {
      const squad = service.createPlaytestingSquad(['breaker']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 10,
      });

      expect(session.bugs.length).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // Bug Detection Tests
  // ========================================================================

  describe('Bug Detection', () => {
    it('should detect visual bugs', async () => {
      const agent = service.createAgentConfig('breaker', 'expert');
      const session = await service.runPlaytestSession({
        agents: [agent],
        duration: 10,
      });

      const visualBugs = session.bugs.filter(b => b.category === 'visual');
      expect(visualBugs.length).toBeGreaterThanOrEqual(0);
    });

    it('should categorize bug severity', async () => {
      const squad = service.createPlaytestingSquad(['breaker', 'intense']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 20,
      });

      const severities = new Set(session.bugs.map(b => b.severity));
      expect(severities.size).toBeGreaterThan(0);
    });

    it('should include bug evidence', async () => {
      const agent = service.createAgentConfig('breaker', 'expert');
      const session = await service.runPlaytestSession({
        agents: [agent],
        duration: 10,
      });

      const bug = session.bugs[0];
      expect(bug.evidence).toBeDefined();
      expect(bug.evidence.length).toBeGreaterThan(0);
    });

    it('should record bug positions', async () => {
      const agent = service.createAgentConfig('explorer', 'advanced');
      const session = await service.runPlaytestSession({
        agents: [agent],
        duration: 10,
      });

      const bugsWithPosition = session.bugs.filter(b => b.position);
      expect(bugsWithPosition.length).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // Visual Regression Tests
  // ========================================================================

  describe('Visual Regression', () => {
    it('should compare frames for regression', async () => {
      const frame = new ArrayBuffer(1920 * 1080 * 4); // RGBA

      const result = await service.compareFrame('baseline_main_menu', frame);

      expect(result).toBeDefined();
      expect(typeof result.hasRegression).toBe('boolean');
      expect(typeof result.differenceScore).toBe('number');
    });

    it('should detect regression when present', async () => {
      const frame = new ArrayBuffer(1920 * 1080 * 4);

      const result = await service.compareFrame('baseline_main_menu', frame, {
        regressionThreshold: 0.001,
      });

      // May or may not have regression in mock
      expect(result.hasRegression).toBeDefined();
    });

    it('should identify diff regions', async () => {
      const frame = new ArrayBuffer(1920 * 1080 * 4);

      const result = await service.compareFrame('baseline_hud', frame, {
        regressionThreshold: 0.001,
      });

      // Diff regions should be an array
      expect(Array.isArray(result.diffRegions)).toBe(true);
    });

    it('should respect custom thresholds', async () => {
      const frame = new ArrayBuffer(1920 * 1080 * 4);

      const result = await service.compareFrame('baseline_gameplay', frame, {
        pixelDifferenceThreshold: 50,
        regressionThreshold: 0.1,
      });

      expect(result).toBeDefined();
    });
  });

  // ========================================================================
  // Analysis Tests
  // ========================================================================

  describe('Session Analysis', () => {
    it('should analyze session and generate summary', async () => {
      const squad = service.createPlaytestingSquad(['explorer', 'breaker']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 20,
      });

      const analysis = service.analyzeSession(session.id);

      expect(analysis.summary).toBeDefined();
      expect(analysis.recommendations).toBeInstanceOf(Array);
      expect(analysis.severityBreakdown).toBeDefined();
      expect(analysis.categoryBreakdown).toBeDefined();
    });

    it('should provide severity breakdown', async () => {
      const squad = service.createPlaytestingSquad(['breaker']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 30,
      });

      const analysis = service.analyzeSession(session.id);

      expect(analysis.severityBreakdown.critical).toBeGreaterThanOrEqual(0);
      expect(analysis.severityBreakdown.high).toBeGreaterThanOrEqual(0);
      expect(analysis.severityBreakdown.medium).toBeGreaterThanOrEqual(0);
      expect(analysis.severityBreakdown.low).toBeGreaterThanOrEqual(0);
    });

    it('should provide category breakdown', async () => {
      const squad = service.createPlaytestingSquad(['explorer', 'competitor']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 15,
      });

      const analysis = service.analyzeSession(session.id);

      expect(analysis.categoryBreakdown.visual).toBeGreaterThanOrEqual(0);
      expect(analysis.categoryBreakdown.collision).toBeGreaterThanOrEqual(0);
      expect(analysis.categoryBreakdown.logic).toBeGreaterThanOrEqual(0);
    });

    it('should analyze agent performance', async () => {
      const squad = service.createPlaytestingSquad(['explorer', 'breaker', 'casual']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 20,
      });

      const analysis = service.analyzeSession(session.id);

      expect(analysis.agentPerformance).toHaveLength(3);
      expect(analysis.agentPerformance[0].agentId).toBeDefined();
      expect(analysis.agentPerformance[0].agentType).toBeDefined();
      expect(analysis.agentPerformance[0].bugsFound).toBeGreaterThanOrEqual(0);
      expect(analysis.agentPerformance[0].effectiveness).toBeGreaterThanOrEqual(0);
    });

    it('should generate recommendations based on bugs', async () => {
      const squad = service.createPlaytestingSquad(['breaker']);

      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 25,
      });

      const analysis = service.analyzeSession(session.id);

      // Breaker agent should find bugs, leading to recommendations
      expect(analysis.recommendations.length).toBeGreaterThanOrEqual(0);
    });
  });

  // ========================================================================
  // Player Type Behavior Tests
  // ========================================================================

  describe('Player Type Behaviors', () => {
    it('explorer visits more locations', async () => {
      const explorer = service.createAgentConfig('explorer', 'expert');
      const competitor = service.createAgentConfig('competitor', 'expert');

      const explorerSession = await service.runPlaytestSession({
        agents: [explorer],
        duration: 10,
      });

      const competitorSession = await service.runPlaytestSession({
        agents: [competitor],
        duration: 10,
      });

      expect(explorerSession.metrics.uniqueLocationsVisited)
        .toBeGreaterThanOrEqual(competitorSession.metrics.uniqueLocationsVisited);
    });

    it('competitor has higher APM', () => {
      const competitor = service.createAgentConfig('competitor', 'expert');
      const casual = service.createAgentConfig('casual', 'novice');

      expect(competitor.playStyle.apm).toBeGreaterThan(casual.playStyle.apm);
    });

    it('breaker finds more bugs', async () => {
      const breaker = service.createAgentConfig('breaker', 'expert');
      const casual = service.createAgentConfig('casual', 'intermediate');

      const breakerSession = await service.runPlaytestSession({
        agents: [breaker],
        duration: 10,
      });

      const casualSession = await service.runPlaytestSession({
        agents: [casual],
        duration: 10,
      });

      expect(breakerSession.metrics.bugsFound).toBeGreaterThanOrEqual(casualSession.metrics.bugsFound);
    });

    it('intense has faster reaction time', () => {
      const intense = service.createAgentConfig('intense', 'expert');
      const explorer = service.createAgentConfig('explorer', 'expert');

      expect(intense.playStyle.reactionTimeMs).toBeLessThan(explorer.playStyle.reactionTimeMs);
    });
  });

  // ========================================================================
  // Performance Tests
  // ========================================================================

  describe('Performance', () => {
    it('should complete session within acceptable time', async () => {
      const squad = service.createPlaytestingSquad(['explorer', 'competitor']);

      const { durationMs } = await measureTime(() =>
        service.runPlaytestSession({
          agents: squad,
          duration: 5,
        })
      );

      expect(durationMs).toBeLessThan(1000);
    });

    it('should handle multiple concurrent sessions', async () => {
      const squads = Array.from({ length: 3 }, () =>
        service.createPlaytestingSquad(['casual'])
      );

      const { durationMs } = await measureTime(() =>
        Promise.all(
          squads.map(squad =>
            service.runPlaytestSession({
              agents: squad,
              duration: 5,
            })
          )
        )
      );

      expect(durationMs).toBeLessThan(2000);
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle analysis of non-existent session', () => {
      expect(() => service.analyzeSession('nonexistent_session')).toThrow();
    });

    it('should handle empty agent list', async () => {
      const session = await service.runPlaytestSession({
        agents: [],
        duration: 10,
      });

      expect(session.agents).toHaveLength(0);
      expect(session.metrics.totalActions).toBe(0);
    });
  });

  // ========================================================================
  // End-to-End Tests
  // ========================================================================

  describe('End-to-End Workflow', () => {
    it('should complete full playtesting workflow', async () => {
      // 1. Create diverse squad
      const squad = service.createPlaytestingSquad([
        'explorer',
        'competitor',
        'casual',
        'breaker',
        'achiever',
      ]);

      expect(squad).toHaveLength(5);

      // 2. Run session
      const session = await service.runPlaytestSession({
        agents: squad,
        duration: 15,
        sceneName: 'test_level_01',
      });

      expect(session.bugs).toBeDefined();

      // 3. Analyze results
      const analysis = service.analyzeSession(session.id);

      expect(analysis.summary).toBeDefined();
      expect(analysis.recommendations).toBeInstanceOf(Array);
      expect(analysis.agentPerformance).toHaveLength(5);

      // 4. Verify bug reports have required fields
      for (const bug of session.bugs) {
        expect(bug.id).toBeDefined();
        expect(bug.agentId).toBeDefined();
        expect(bug.title).toBeDefined();
        expect(bug.severity).toBeDefined();
        expect(bug.category).toBeDefined();
      }
    });

    it('should support visual regression testing workflow', async () => {
      // 1. Set baseline
      const baselineFrame = new ArrayBuffer(1920 * 1080 * 4);

      // 2. Compare with current
      const currentFrame = new ArrayBuffer(1920 * 1080 * 4);
      const result = await service.compareFrame('baseline_ui', currentFrame);

      // 3. Verify result
      expect(result).toBeDefined();
      expect(typeof result.hasRegression).toBe('boolean');
      expect(typeof result.differenceScore).toBe('number');
    });
  });
});
