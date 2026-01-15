/**
 * Lambda Self-Healing Monitoring System
 *
 * Real-time monitoring and automatic healing for Lambda's self-evolution framework.
 * Features anomaly detection, automatic recovery, and predictive maintenance.
 *
 * Agent Tau - Performance Integration Specialist
 * Date: 2026-01-14
 */

import { SecurityUtils } from '@superinstance/security';

/**
 * Health check status
 */
export interface HealthStatus {
  service: string;
  instance: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'critical';
  uptime: number;
  lastCheck: number;
  checks: {
    name: string;
    passed: boolean;
    message?: string;
    timestamp: number;
  }[];
}

/**
 * Anomaly detection config
 */
export interface AnomalyConfig {
  deviationThreshold: number; // Standard deviations from mean
  timeWindow: number; // ms to analyze
  minDataPoints: number; // Minimum data points before analysis
  sensitivity: 'low' | 'medium' | 'high';
}

/**
 * Healing action
 */
export interface HealingAction {
  id: string;
  service: string;
  type: 'restart' | 'redeploy' | 'scale' | 'isolate' | 'rollback';
  parameters: Record<string, any>;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  timestamp: number;
  executionTime?: number;
  error?: string;
}

/**
 * Self-healing system configuration
 */
export interface SelfHealingConfig {
  autoHealEnabled: boolean;
  escalationThreshold: number; // Seconds before escalation
  maxRetries: number;
  cooldownPeriod: number;
  enableAnomalyDetection: boolean;
  anomalyConfig: AnomalyConfig;
  healingStrategies: {
    [key: string]: {
      enabled: boolean;
      conditions: {
        metric: string;
        threshold: number;
        operator: 'gt' | 'lt' | 'eq';
        duration: number; // ms
      };
      action: HealingAction;
    };
  };
}

/**
 * Lambda self-healing service
 */
export class LambdaSelfHealingService {
  private healthStatus: Map<string, HealthStatus> = new Map();
  private healingActions: Map<string, HealingAction> = new Map();
  private historicalMetrics: Map<string, number[]> = new Map();
  private config: SelfHealingConfig;
  private healInProgress: Map<string, boolean> = new Map();
  private escalationTimeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor(config: Partial<SelfHealingConfig> = {}) {
    this.config = {
      autoHealEnabled: true,
      escalationThreshold: 300, // 5 minutes
      maxRetries: 3,
      cooldownPeriod: 60000, // 1 minute
      enableAnomalyDetection: true,
      anomalyConfig: {
        deviationThreshold: 3,
        timeWindow: 300000, // 5 minutes
        minDataPoints: 10,
        sensitivity: 'medium'
      },
      healingStrategies: {
        highErrorRate: {
          enabled: true,
          conditions: {
            metric: 'error_rate',
            threshold: 0.05,
            operator: 'gt',
            duration: 60000
          },
          action: {
            type: 'restart',
            parameters: {}
          }
        },
        highLatency: {
          enabled: true,
          conditions: {
            metric: 'p95_latency',
            threshold: 1000,
            operator: 'gt',
            duration: 120000
          },
          action: {
            type: 'scale',
            parameters: { replicas: 2 }
          }
        },
        highMemory: {
          enabled: true,
          conditions: {
            metric: 'memory_usage',
            threshold: 0.9,
            operator: 'gt',
            duration: 30000
          },
          action: {
            type: 'restart',
            parameters: {}
          }
        },
        connectionIssues: {
          enabled: true,
          conditions: {
            metric: 'connection_errors',
            threshold: 10,
            operator: 'gt',
            duration: 60000
          },
          action: {
            type: 'isolate',
            parameters: { drain: true }
          }
        }
      },
      ...config
    };
  }

  /**
   * Update service health status
   */
  updateHealthStatus(service: string, instance: string, status: Partial<HealthStatus>): void {
    const key = `${service}:${instance}`;

    if (!this.healthStatus.has(key)) {
      this.healthStatus.set(key, {
        service,
        instance,
        status: 'healthy',
        uptime: 0,
        lastCheck: Date.now(),
        checks: []
      });
    }

    const current = this.healthStatus.get(key)!;
    const updated = { ...current, ...status };

    // Update uptime
    if (updated.status === 'healthy') {
      updated.uptime = Date.now() - updated.lastCheck;
    }

    updated.lastCheck = Date.now();

    // Store metrics for anomaly detection
    if (this.config.enableAnomalyDetection) {
      this.storeMetrics(key, updated);
    }

    // Check for anomalies
    if (this.config.enableAnomalyDetection) {
      const anomalies = this.detectAnomalies(key);
      if (anomalies.length > 0) {
        console.warn(`[Self-Healing] Detected anomalies for ${key}:`, anomalies);
      }
    }

    this.healthStatus.set(key, updated);

    // Check for healing triggers
    if (this.config.autoHealEnabled) {
      this.checkHealingTriggers(key, updated);
    }

    // Handle escalation
    this.handleEscalation(key, updated);
  }

  /**
   * Execute healing action
   */
  async executeHealing(action: HealingAction): Promise<void> {
    const actionKey = `${action.service}:${action.id}`;

    if (this.healInProgress.get(actionKey)) {
      console.warn(`[Self-Healing] Healing already in progress for ${actionKey}`);
      return;
    }

    this.healInProgress.set(actionKey, true);
    action.status = 'executing';
    action.timestamp = Date.now();

    this.healingActions.set(actionKey, action);

    try {
      await this.executeHealingAction(action);
      action.status = 'completed';
      action.executionTime = Date.now() - action.timestamp;

      console.log(`[Self-Healing] Successfully executed healing action for ${action.service}: ${action.type}`);
    } catch (error) {
      action.status = 'failed';
      action.error = error instanceof Error ? error.message : String(error);
      action.executionTime = Date.now() - action.timestamp;

      console.error(`[Self-Healing] Failed to execute healing action for ${action.service}:`, error);

      // Retry if possible
      if (action.id.endsWith('-retry') || this.canRetry(action)) {
        await this.retryHealing(action);
      }
    } finally {
      this.healInProgress.delete(actionKey);

      // Schedule cleanup
      setTimeout(() => {
        this.healingActions.delete(actionKey);
      }, this.config.cooldownPeriod);
    }
  }

  /**
   * Get all healing actions
   */
  getHealingActions(): HealingAction[] {
    return Array.from(this.healingActions.values())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get health status for service
   */
  getServiceHealth(service: string): {
    instances: HealthStatus[];
    overall: 'healthy' | 'degraded' | 'unhealthy' | 'critical';
    criticalIssues: string[];
  } {
    const instances = Array.from(this.healthStatus.values())
      .filter(status => status.service === service);

    const criticalCount = instances.filter(s => s.status === 'critical').length;
    const unhealthyCount = instances.filter(s => s.status === 'unhealthy').length;
    const degradedCount = instances.filter(s => s.status === 'degraded').length;

    let overall: 'healthy' | 'degraded' | 'unhealthy' | 'critical' = 'healthy';
    if (criticalCount > 0) overall = 'critical';
    else if (unhealthyCount > instances.length * 0.5) overall = 'unhealthy';
    else if (degradedCount > instances.length * 0.3) overall = 'degraded';

    const criticalIssues = instances
      .filter(s => s.status === 'critical')
      .map(s => `${s.instance}: ${s.status}`);

    return {
      instances,
      overall,
      criticalIssues
    };
  }

  /**
   * Get system health overview
   */
  getSystemHealth(): {
    totalServices: number;
    healthyServices: number;
    degradedServices: number;
    unhealthyServices: number;
    criticalServices: number;
    activeHealing: number;
    lastUpdate: number;
  } {
    const allServices = Array.from(this.healthStatus.values());
    const services = new Set(allServices.map(s => s.service));

    const serviceHealth = new Map<string, 'healthy' | 'degraded' | 'unhealthy' | 'critical'>();

    services.forEach(service => {
      const health = this.getServiceHealth(service);
      serviceHealth.set(service, health.overall);
    });

    const healthyServices = Array.from(serviceHealth.values()).filter(s => s === 'healthy').length;
    const degradedServices = Array.from(serviceHealth.values()).filter(s => s === 'degraded').length;
    const unhealthyServices = Array.from(serviceHealth.values()).filter(s => s === 'unhealthy').length;
    const criticalServices = Array.from(serviceHealth.values()).filter(s => s === 'critical').length;

    return {
      totalServices: services.size,
      healthyServices,
      degradedServices,
      unhealthyServices,
      criticalServices,
      activeHealing: this.healingActions.size,
      lastUpdate: Date.now()
    };
  }

  /**
   * Store metrics for anomaly detection
   */
  private storeMetrics(key: string, status: HealthStatus): void {
    // Convert status to numeric metrics
    const errorRate = status.checks.filter(c => !c.passed).length / status.checks.length;
    const numericMetrics = [
      errorRate,
      status.status === 'healthy' ? 1 : 0,
      status.uptime
    ];

    if (!this.historicalMetrics.has(key)) {
      this.historicalMetrics.set(key, []);
    }

    const metrics = this.historicalMetrics.get(key)!;
    metrics.push(...numericMetrics);

    // Keep only recent metrics
    const cutoff = Date.now() - this.config.anomalyConfig.timeWindow;
    const filtered = metrics.filter((_, index) => {
      return timestamp > cutoff;
    });

    if (filtered.length !== metrics.length) {
      this.historicalMetrics.set(key, filtered);
    }
  }

  /**
   * Detect anomalies in metrics
   */
  private detectAnomalies(key: string): string[] {
    const metrics = this.historicalMetrics.get(key);
    if (!metrics || metrics.length < this.config.anomalyConfig.minDataPoints) {
      return [];
    }

    const anomalies: string[] = [];
    const mean = metrics.reduce((a, b) => a + b, 0) / metrics.length;
    const stdDev = Math.sqrt(
      metrics.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / metrics.length
    );

    const threshold = mean + this.config.anomalyConfig.deviationThreshold * stdDev;

    const latestMetrics = metrics.slice(-10); // Last 10 metrics
    const recentAnomalies = latestMetrics.filter(metric => metric > threshold);

    if (recentAnomalies.length > metrics.length * 0.3) {
      anomalies.push('sudden_spike');
    }

    // Check for gradual degradation
    const firstHalf = metrics.slice(0, Math.floor(metrics.length / 2));
    const secondHalf = metrics.slice(Math.floor(metrics.length / 2));
    const firstMean = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondMean = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

    if (secondMean > firstMean * 1.5) {
      anomalies.push('gradual_degradation');
    }

    return anomalies;
  }

  /**
   * Check for healing triggers
   */
  private checkHealingTriggers(key: string, status: HealthStatus): void {
    if (status.status === 'healthy') return;

    const strategyName = this.getMatchingStrategy(key, status);
    if (!strategyName) return;

    const strategy = this.config.healingStrategies[strategyName];
    if (!strategy || !strategy.enabled) return;

    const action: HealingAction = {
      id: `${key}:${Date.now()}`,
      service: status.service,
      type: strategy.action.type,
      parameters: strategy.action.parameters,
      status: 'pending',
      timestamp: Date.now()
    };

    this.executeHealing(action);
  }

  /**
   * Get matching healing strategy
   */
  private getMatchingStrategy(key: string, status: HealthStatus): string | null {
    for (const [strategyName, strategy] of Object.entries(this.config.healingStrategies)) {
      if (!strategy.enabled) continue;

      const { metric, threshold, operator, duration } = strategy.conditions;
      const currentValue = this.getMetricValue(key, metric);

      if (currentValue === null) continue;

      let conditionMet = false;

      switch (operator) {
        case 'gt':
          conditionMet = currentValue > threshold;
          break;
        case 'lt':
          conditionMet = currentValue < threshold;
          break;
        case 'eq':
          conditionMet = currentValue === threshold;
          break;
      }

      if (conditionMet) {
        return strategyName;
      }
    }

    return null;
  }

  /**
   * Get metric value
   */
  private getMetricValue(key: string, metric: string): number | null {
    const status = this.healthStatus.get(key);
    if (!status) return null;

    switch (metric) {
      case 'error_rate':
        return status.checks.filter(c => !c.passed).length / status.checks.length;
      case 'p95_latency':
        return status.checks.reduce((sum, c) => sum + (c.message ? parseFloat(c.message) : 0), 0) / status.checks.length;
      case 'memory_usage':
        return status.status === 'healthy' ? 0.2 : 0.8; // Simplified
      case 'connection_errors':
        return status.checks.filter(c => !c.passed).length;
      default:
        return null;
    }
  }

  /**
   * Execute healing action
   */
  private async executeHealingAction(action: HealingAction): Promise<void> {
    switch (action.type) {
      case 'restart':
        await this.restartService(action.service, action.instance);
        break;
      case 'redeploy':
        await this.redeployService(action.service);
        break;
      case 'scale':
        await this.scaleService(action.service, action.parameters.replicas);
        break;
      case 'isolate':
        await this.isolateService(action.service, action.parameters.drain);
        break;
      case 'rollback':
        await this.rollbackService(action.service);
        break;
      default:
        throw new Error(`Unknown healing action type: ${action.type}`);
    }
  }

  /**
   * Restart service
   */
  private async restartService(service: string, instance?: string): Promise<void> {
    console.log(`[Self-Healing] Restarting service ${service}${instance ? ` instance ${instance}` : ''}`);
    // Implementation would depend on service orchestration system
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  /**
   * Redeploy service
   */
  private async redeployService(service: string): Promise<void> {
    console.log(`[Self-Healing] Redeploying service ${service}`);
    // Implementation would handle code deployment
    await new Promise(resolve => setTimeout(resolve, 10000));
  }

  /**
   * Scale service
   */
  private async scaleService(service: string, replicas: number): Promise<void> {
    console.log(`[Self-Healing] Scaling service ${service} to ${replicas} replicas`);
    // Implementation would handle scaling
    await new Promise(resolve => setTimeout(resolve, 8000));
  }

  /**
   * Isolate service
   */
  private async isolateService(service: string, drain: boolean): Promise<void> {
    console.log(`[Self-Healing] Isolating service ${service}${drain ? ' (draining)' : ''}`);
    // Implementation would handle traffic isolation
    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  /**
   * Rollback service
   */
  private async rollbackService(service: string): Promise<void> {
    console.log(`[Self-Healing] Rolling back service ${service}`);
    // Implementation would handle version rollback
    await new Promise(resolve => setTimeout(resolve, 15000));
  }

  /**
   * Check if action can be retried
   */
  private canRetry(action: HealingAction): boolean {
    return !action.id.endsWith('-retry') &&
           action.status === 'failed' &&
           action.id.split('-').length <= this.config.maxRetries;
  }

  /**
   * Retry healing action
   */
  private async retryHealing(action: HealingAction): Promise<void> {
    const retryAction: HealingAction = {
      ...action,
      id: `${action.id}-retry`,
      status: 'pending'
    };

    await this.executeHealing(retryAction);
  }

  /**
   * Handle escalation
   */
  private handleEscalation(key: string, status: HealthStatus): void {
    if (status.status !== 'critical') {
      // Clear escalation timeout if issue is resolved
      if (this.escalationTimeouts.has(key)) {
        clearTimeout(this.escalationTimeouts.get(key)!);
        this.escalationTimeouts.delete(key);
      }
      return;
    }

    if (!this.escalationTimeouts.has(key)) {
      const timeout = setTimeout(() => {
        this.escalateToHuman(key, status);
      }, this.config.escalationThreshold);

      this.escalationTimeouts.set(key, timeout);
      console.log(`[Self-Healing] Escalation timer started for ${key}`);
    }
  }

  /**
   * Escalate to human intervention
   */
  private escalateToHuman(key: string, status: HealthStatus): void {
    console.error(`[Self-Healing] Escalating ${key} to human intervention`);
    // Implementation would send alerts to on-call engineers
    this.escalationTimeouts.delete(key);
  }
}

/**
 * Cloudflare Worker handler
 */
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const healingService = new LambdaSelfHealingService();

    try {
      switch (url.pathname) {
        case '/health':
          return handleHealth(request, healingService);

        case '/heal':
          return handleHeal(request, healingService);

        case '/status':
          return handleStatus(request, healingService);

        case '/actions':
          return handleActions(request, healingService);

        case '/system':
          return handleSystem(request, healingService);

        case '/escalate':
          return handleEscalate(request, healingService);

        default:
          return new Response('Not Found', {
            status: 404,
            headers: {
              ...SecurityUtils.createSecurityHeaders(),
            }
          });
      }
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  },
};

async function handleHealth(request: Request, healingService: LambdaSelfHealingService): Promise<Response> {
  const data = await request.json();

  healingService.updateHealthStatus(
    data.service,
    data.instance,
    data.status
  );

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleHeal(request: Request, healingService: LambdaSelfHealingService): Promise<Response> {
  const data = await request.json();

  await healingService.executeHealing(data.action);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleStatus(request: Request, healingService: LambdaSelfHealingService): Response {
  const url = new URL(request.url);
  const service = url.searchParams.get('service')!;

  const health = healingService.getServiceHealth(service);

  return new Response(JSON.stringify(health, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleActions(request: Request, healingService: LambdaSelfHealingService): Response {
  const actions = healingService.getHealingActions();

  return new Response(JSON.stringify(actions, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleSystem(request: Request, healingService: LambdaSelfHealingService): Response {
  const systemHealth = healingService.getSystemHealth();

  return new Response(JSON.stringify(systemHealth, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleEscalate(request: Request, healingService: LambdaSelfHealingService): Promise<Response> {
  const data = await request.json();

  console.error(`[Self-Healing] Manual escalation for ${data.service}:`, data.message);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}