/**
 * Circuit Breaker Monitoring and Alerting System
 *
 * Provides real-time monitoring, metrics collection, and alerting
 * for circuit breakers across the system.
 *
 * Features:
 * - Real-time state tracking
 * - Metrics aggregation
 * - Alert notifications
 * - Health check dashboard
 * - Prometheus-compatible metrics
 *
 * @module resilience/monitoring
 */

import { CircuitState, CircuitMetrics, CircuitBreakerRegistry } from './CircuitBreaker.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  cooldownMs: number;
  actions: AlertAction[];
  enabled: boolean;
}

export type AlertCondition =
  | { type: 'circuit_open'; breakerName?: string }
  | { type: 'failure_rate_threshold'; threshold: number }
  | { type: 'consecutive_failures'; threshold: number }
  | { type: 'custom'; check: (metrics: SystemMetrics) => boolean };

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';

export interface AlertAction {
  type: 'webhook' | 'log' | 'email' | 'slack' | 'custom';
  config: Record<string, unknown>;
  handler?: (alert: Alert) => Promise<void>;
}

export interface Alert {
  id: string;
  ruleId: string;
  severity: AlertSeverity;
  message: string;
  timestamp: number;
  metrics: SystemMetrics;
  resolved: boolean;
  resolvedAt?: number;
}

export interface SystemMetrics {
  timestamp: number;
  breakers: Map<string, CircuitMetrics>;
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  overallFailureRate: number;
  openCircuits: number;
  halfOpenCircuits: number;
  closedCircuits: number;
}

export interface MonitoringConfig {
  /** Metrics collection interval in milliseconds */
  collectIntervalMs: number;
  /** How long to keep metrics history */
  retentionMs: number;
  /** Maximum number of alerts to keep */
  maxAlerts: number;
  /** Whether to enable Prometheus metrics */
  enablePrometheus: boolean;
}

// ============================================================================
// Monitoring System
// ============================================================================

export class CircuitBreakerMonitoring {
  private config: MonitoringConfig;
  private registry: CircuitBreakerRegistry;
  private metricsHistory: SystemMetrics[] = [];
  private alerts: Alert[] = [];
  private alertRules: Map<string, AlertRule> = new Map();
  private collectTimer?: NodeJS.Timeout;
  private alertCooldowns: Map<string, number> = new Map();

  constructor(
    registry: CircuitBreakerRegistry,
    config: Partial<MonitoringConfig> = {}
  ) {
    this.registry = registry;
    this.config = this.normalizeConfig(config);
    this.start();
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Get current system metrics
   */
  getCurrentMetrics(): SystemMetrics {
    const breakerMetrics = this.registry.getAllMetrics();
    const metrics: SystemMetrics = {
      timestamp: Date.now(),
      breakers: breakerMetrics,
      totalRequests: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      overallFailureRate: 0,
      openCircuits: 0,
      halfOpenCircuits: 0,
      closedCircuits: 0,
    };

    for (const [, breakerMetrics] of breakerMetrics) {
      metrics.totalRequests += breakerMetrics.totalRequests;
      metrics.totalSuccesses += breakerMetrics.totalSuccesses;
      metrics.totalFailures += breakerMetrics.totalFailures;

      switch (breakerMetrics.state) {
        case CircuitState.OPEN:
          metrics.openCircuits++;
          break;
        case CircuitState.HALF_OPEN:
          metrics.halfOpenCircuits++;
          break;
        case CircuitState.CLOSED:
          metrics.closedCircuits++;
          break;
      }
    }

    metrics.overallFailureRate = metrics.totalRequests > 0
      ? (metrics.totalFailures / metrics.totalRequests) * 100
      : 0;

    return metrics;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit?: number): SystemMetrics[] {
    const history = this.pruneHistory();
    return limit ? history.slice(-limit) : history;
  }

  /**
   * Get all alerts
   */
  getAlerts(includeResolved = false): Alert[] {
    return includeResolved
      ? [...this.alerts]
      : this.alerts.filter(a => !a.resolved);
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): Alert[] {
    return this.alerts.filter(a => !a.resolved);
  }

  /**
   * Add an alert rule
   */
  addAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.id, rule);
  }

  /**
   * Remove an alert rule
   */
  removeAlertRule(ruleId: string): boolean {
    return this.alertRules.delete(ruleId);
  }

  /**
   * Get all alert rules
   */
  getAlertRules(): AlertRule[] {
    return Array.from(this.alertRules.values());
  }

  /**
   * Manually trigger alert check
   */
  checkAlerts(): Alert[] {
    const metrics = this.getCurrentMetrics();
    const triggeredAlerts: Alert[] = [];

    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;

      // Check cooldown
      const lastTriggered = this.alertCooldowns.get(rule.id) || 0;
      if (Date.now() - lastTriggered < rule.cooldownMs) {
        continue;
      }

      // Check condition
      if (this.evaluateAlertCondition(rule.condition, metrics)) {
        const alert = this.createAlert(rule, metrics);
        this.alerts.push(alert);
        triggeredAlerts.push(alert);

        // Update cooldown
        this.alertCooldowns.set(rule.id, Date.now());

        // Execute actions
        this.executeAlertActions(alert, rule.actions);
      }
    }

    // Trim alerts if necessary
    this.trimAlerts();

    return triggeredAlerts;
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = Date.now();
      return true;
    }
    return false;
  }

  /**
   * Get Prometheus-compatible metrics
   */
  getPrometheusMetrics(): string {
    const metrics = this.getCurrentMetrics();
    const lines: string[] = [];

    // Circuit breaker states
    lines.push('# HELP circuit_breaker_state Current state of circuit breaker');
    lines.push('# TYPE circuit_breaker_state gauge');
    for (const [name, breakerMetrics] of metrics.breakers) {
      const stateValue = breakerMetrics.state === CircuitState.OPEN ? 1
        : breakerMetrics.state === CircuitState.HALF_OPEN ? 0.5
        : 0;
      lines.push(`circuit_breaker_state{name="${name}"} ${stateValue}`);
    }

    // Request counts
    lines.push('# HELP circuit_breaker_requests_total Total requests through circuit breaker');
    lines.push('# TYPE circuit_breaker_requests_total counter');
    for (const [name, breakerMetrics] of metrics.breakers) {
      lines.push(`circuit_breaker_requests_total{name="${name}"} ${breakerMetrics.totalRequests}`);
    }

    // Failure counts
    lines.push('# HELP circuit_breaker_failures_total Total failures through circuit breaker');
    lines.push('# TYPE circuit_breaker_failures_total counter');
    for (const [name, breakerMetrics] of metrics.breakers) {
      lines.push(`circuit_breaker_failures_total{name="${name}"} ${breakerMetrics.totalFailures}`);
    }

    // Failure rates
    lines.push('# HELP circuit_breaker_failure_rate Failure rate percentage');
    lines.push('# TYPE circuit_breaker_failure_rate gauge');
    for (const [name, breakerMetrics] of metrics.breakers) {
      lines.push(`circuit_breaker_failure_rate{name="${name}"} ${breakerMetrics.failureRate.toFixed(2)}`);
    }

    // System-wide metrics
    lines.push('# HELP circuit_breaker_open_count Number of open circuit breakers');
    lines.push('# TYPE circuit_breaker_open_count gauge');
    lines.push(`circuit_breaker_open_count ${metrics.openCircuits}`);

    lines.push('# HELP circuit_breaker_overall_failure_rate Overall system failure rate');
    lines.push('# TYPE circuit_breaker_overall_failure_rate gauge');
    lines.push(`circuit_breaker_overall_failure_rate ${metrics.overallFailureRate.toFixed(2)}`);

    return lines.join('\n');
  }

  /**
   * Get health status
   */
  getHealthStatus(): {
    healthy: boolean;
    openCircuits: string[];
    degradedCircuits: string[];
  } {
    const metrics = this.getCurrentMetrics();
    const openCircuits: string[] = [];
    const degradedCircuits: string[] = [];

    for (const [name, breakerMetrics] of metrics.breakers) {
      if (breakerMetrics.state === CircuitState.OPEN) {
        openCircuits.push(name);
      } else if (breakerMetrics.state === CircuitState.HALF_OPEN) {
        degradedCircuits.push(name);
      }
    }

    return {
      healthy: metrics.openCircuits === 0,
      openCircuits,
      degradedCircuits,
    };
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.collectTimer) {
      clearInterval(this.collectTimer);
      this.collectTimer = undefined;
    }
  }

  /**
   * Resume monitoring
   */
  start(): void {
    if (this.collectTimer) {
      this.stop();
    }

    this.collectTimer = setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
    }, this.config.collectIntervalMs);
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Collect and store metrics
   */
  private collectMetrics(): void {
    const metrics = this.getCurrentMetrics();
    this.metricsHistory.push(metrics);
    this.pruneHistory();
  }

  /**
   * Remove old metrics from history
   */
  private pruneHistory(): SystemMetrics[] {
    const cutoff = Date.now() - this.config.retentionMs;
    this.metricsHistory = this.metricsHistory.filter(
      m => m.timestamp > cutoff
    );
    return this.metricsHistory;
  }

  /**
   * Trim alerts if exceeding max
   */
  private trimAlerts(): void {
    if (this.alerts.length > this.config.maxAlerts) {
      // Keep most recent, prioritize unresolved
      const unresolved = this.alerts.filter(a => !a.resolved);
      const resolved = this.alerts.filter(a => a.resolved);
      resolved.splice(0, resolved.length - (this.config.maxAlerts - unresolved.length));
      this.alerts = [...unresolved, ...resolved];
    }
  }

  /**
   * Evaluate alert condition
   */
  private evaluateAlertCondition(
    condition: AlertCondition,
    metrics: SystemMetrics
  ): boolean {
    switch (condition.type) {
      case 'circuit_open':
        if (condition.breakerName) {
          const breaker = metrics.breakers.get(condition.breakerName);
          return breaker?.state === CircuitState.OPEN;
        }
        return metrics.openCircuits > 0;

      case 'failure_rate_threshold':
        return metrics.overallFailureRate >= condition.threshold;

      case 'consecutive_failures':
        for (const breaker of metrics.breakers.values()) {
          if (breaker.consecutiveFailures >= condition.threshold) {
            return true;
          }
        }
        return false;

      case 'custom':
        return condition.check(metrics);
    }
  }

  /**
   * Create an alert from a rule
   */
  private createAlert(rule: AlertRule, metrics: SystemMetrics): Alert {
    return {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ruleId: rule.id,
      severity: rule.severity,
      message: this.buildAlertMessage(rule, metrics),
      timestamp: Date.now(),
      metrics,
      resolved: false,
    };
  }

  /**
   * Build alert message
   */
  private buildAlertMessage(rule: AlertRule, metrics: SystemMetrics): string {
    const baseMessage = `[${rule.severity.toUpperCase()}] ${rule.name}`;
    const details: string[] = [];

    switch (rule.condition.type) {
      case 'circuit_open':
        if (rule.condition.breakerName) {
          details.push(`Circuit '${rule.condition.breakerName}' is OPEN`);
        } else {
          details.push(`${metrics.openCircuits} circuit(s) open`);
        }
        break;

      case 'failure_rate_threshold':
        details.push(`Failure rate: ${metrics.overallFailureRate.toFixed(2)}%`);
        break;

      case 'consecutive_failures':
        details.push(`Consecutive failures threshold exceeded`);
        break;
    }

    details.push(`Total requests: ${metrics.totalRequests}`);
    details.push(`Total failures: ${metrics.totalFailures}`);

    return `${baseMessage}: ${details.join(', ')}`;
  }

  /**
   * Execute alert actions
   */
  private async executeAlertActions(alert: Alert, actions: AlertAction[]): Promise<void> {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'log':
            console.error(`[Circuit Breaker Alert] ${alert.message}`);
            break;

          case 'webhook':
            await fetch(action.config.url as string, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(alert),
            });
            break;

          case 'custom':
            if (action.handler) {
              await action.handler(alert);
            }
            break;
        }
      } catch (error) {
        console.error(`[Alert Action Error] Failed to execute ${action.type}:`, error);
      }
    }
  }

  /**
   * Normalize configuration
   */
  private normalizeConfig(config: Partial<MonitoringConfig>): MonitoringConfig {
    return {
      collectIntervalMs: config.collectIntervalMs || 5000,
      retentionMs: config.retentionMs || 3600000, // 1 hour
      maxAlerts: config.maxAlerts || 1000,
      enablePrometheus: config.enablePrometheus ?? true,
    };
  }
}

// ============================================================================
// Default Alert Rules
// ============================================================================

export function getDefaultAlertRules(): AlertRule[] {
  return [
    {
      id: 'circuit-open-critical',
      name: 'Circuit Open - Critical',
      description: 'Alert when any circuit enters OPEN state',
      condition: { type: 'circuit_open' },
      severity: 'critical',
      cooldownMs: 60000, // 1 minute
      actions: [
        { type: 'log', config: {} },
      ],
      enabled: true,
    },
    {
      id: 'high-failure-rate',
      name: 'High Failure Rate',
      description: 'Alert when overall failure rate exceeds 50%',
      condition: { type: 'failure_rate_threshold', threshold: 50 },
      severity: 'error',
      cooldownMs: 120000, // 2 minutes
      actions: [
        { type: 'log', config: {} },
      ],
      enabled: true,
    },
    {
      id: 'consecutive-failures',
      name: 'Consecutive Failures',
      description: 'Alert when a circuit has 10+ consecutive failures',
      condition: { type: 'consecutive_failures', threshold: 10 },
      severity: 'warning',
      cooldownMs: 180000, // 3 minutes
      actions: [
        { type: 'log', config: {} },
      ],
      enabled: true,
    },
  ];
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createMonitoring(
  registry: CircuitBreakerRegistry,
  config?: Partial<MonitoringConfig>
): CircuitBreakerMonitoring {
  const monitoring = new CircuitBreakerMonitoring(registry, config);

  // Add default alert rules
  const defaultRules = getDefaultAlertRules();
  for (const rule of defaultRules) {
    monitoring.addAlertRule(rule);
  }

  return monitoring;
}

// ============================================================================
// Exports
// ============================================================================

export default CircuitBreakerMonitoring;
