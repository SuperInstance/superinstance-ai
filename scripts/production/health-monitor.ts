#!/usr/bin/env tsx
/**
 * Production Health Monitoring System
 *
 * Real-time monitoring and alerting for production services:
 * - Health check endpoints
 * - Metrics collection and analysis
 * - Automated alerting
 * - Performance tracking
 *
 * @round 5 - Production Monitoring
 */

import { execSync } from 'child_process';

interface HealthCheckConfig {
  endpoint: string;
  interval: number;
  timeout: number;
  retries: number;
}

interface MetricData {
  timestamp: number;
  service: string;
  metric: string;
  value: number;
  tags: Record<string, string>;
}

interface AlertConfig {
  metric: string;
  threshold: number;
  comparison: 'gt' | 'lt' | 'eq';
  severity: 'info' | 'warning' | 'critical';
}

class HealthMonitor {
  private checks: Map<string, HealthCheckConfig>;
  private metrics: MetricData[];
  private alerts: AlertConfig[];

  constructor() {
    this.checks = new Map();
    this.metrics = [];
    this.alerts = [];
    this.initializeHealthChecks();
    this.initializeAlerts();
  }

  private initializeHealthChecks(): void {
    const services = [
      { name: 'memory', url: 'https://memory.superinstance.ai/health' },
      { name: 'slm-swarm', url: 'https://slm-swarm.superinstance.ai/health' },
      { name: 'asset-generation', url: 'https://asset-gen.superinstance.ai/health' },
      { name: 'voice-pipeline', url: 'https://voice.superinstance.ai/health' },
      { name: 'langgraph', url: 'https://langgraph.superinstance.ai/health' },
      { name: 'agent-director', url: 'https://agents.superinstance.ai/health' },
      { name: 'tracing', url: 'https://tracing.superinstance.ai/health' },
      { name: 'theia-ide', url: 'https://ide.superinstance.ai/health' },
    ];

    services.forEach((service) => {
      this.checks.set(service.name, {
        endpoint: service.url,
        interval: 30000, // 30 seconds
        timeout: 5000, // 5 seconds
        retries: 3,
      });
    });
  }

  private initializeAlerts(): void {
    this.alerts = [
      {
        metric: 'response_time',
        threshold: 1000,
        comparison: 'gt',
        severity: 'warning',
      },
      {
        metric: 'error_rate',
        threshold: 5,
        comparison: 'gt',
        severity: 'critical',
      },
      {
        metric: 'cpu_usage',
        threshold: 80,
        comparison: 'gt',
        severity: 'warning',
      },
      {
        metric: 'memory_usage',
        threshold: 85,
        comparison: 'gt',
        severity: 'warning',
      },
      {
        metric: 'availability',
        threshold: 99.9,
        comparison: 'lt',
        severity: 'critical',
      },
    ];
  }

  async startMonitoring(): Promise<void> {
    console.log('🏥 Starting health monitoring...');

    // Start health check loops for each service
    for (const [serviceName, config] of this.checks.entries()) {
      this.runHealthCheckLoop(serviceName, config);
    }

    // Start metrics collection
    this.collectMetrics();

    // Start alert evaluation
    this.evaluateAlerts();

    console.log('✅ Health monitoring started');
  }

  private async runHealthCheckLoop(
    serviceName: string,
    config: HealthCheckConfig
  ): Promise<void> {
    const runCheck = async () => {
      try {
        const start = Date.now();
        const response = await fetch(config.endpoint, {
          signal: AbortSignal.timeout(config.timeout),
        });

        const responseTime = Date.now() - start;
        const isHealthy = response.ok;

        this.recordMetric({
          timestamp: Date.now(),
          service: serviceName,
          metric: 'response_time',
          value: responseTime,
          tags: { status: isHealthy ? 'success' : 'error' },
        });

        this.recordMetric({
          timestamp: Date.now(),
          service: serviceName,
          metric: 'availability',
          value: isHealthy ? 100 : 0,
          tags: {},
        });

        if (!isHealthy) {
          console.warn(`⚠️  ${serviceName} health check failed: ${response.status}`);
          await this.triggerAlert(serviceName, 'health_check_failed', 'warning');
        } else {
          console.log(`✅ ${serviceName} healthy (${responseTime}ms)`);
        }
      } catch (error) {
        console.error(`❌ ${serviceName} health check error:`, error);

        this.recordMetric({
          timestamp: Date.now(),
          service: serviceName,
          metric: 'availability',
          value: 0,
          tags: { error: String(error) },
        });

        await this.triggerAlert(serviceName, 'health_check_error', 'critical');
      }
    };

    // Run immediately
    await runCheck();

    // Schedule recurring checks
    setInterval(runCheck, config.interval);
  }

  private collectMetrics(): void {
    setInterval(async () => {
      try {
        // Collect Cloudflare Workers metrics
        await this.collectCloudflareMetrics();

        // Collect database metrics
        await this.collectDatabaseMetrics();

        // Collect application metrics
        await this.collectApplicationMetrics();
      } catch (error) {
        console.error('Error collecting metrics:', error);
      }
    }, 60000); // Every minute
  }

  private async collectCloudflareMetrics(): Promise<void> {
    // Collect metrics from Cloudflare Analytics API
    // This would typically use the Cloudflare API to fetch:
    // - Request counts
    // - Error rates
    // - Response times
    // - CPU usage
    // - Memory usage
  }

  private async collectDatabaseMetrics(): Promise<void> {
    // Collect database metrics from D1, Vectorize, KV, R2
    // This would typically include:
    // - Query performance
    // - Connection pool usage
    // - Storage usage
    // - Cache hit rates
  }

  private async collectApplicationMetrics(): Promise<void> {
    // Collect application-level metrics
    // This would typically include:
    // - Active users
    // - Agent operations
    // - Asset generation jobs
    // - Voice pipeline usage
  }

  private recordMetric(metric: MetricData): void {
    this.metrics.push(metric);

    // Keep only last 10000 metrics in memory
    if (this.metrics.length > 10000) {
      this.metrics = this.metrics.slice(-10000);
    }

    // Send to monitoring service (e.g., Datadog, New Relic)
    this.sendMetricToMonitoring(metric);
  }

  private sendMetricToMonitoring(metric: MetricData): void {
    // Send metric to external monitoring service
    // This would typically use a monitoring SDK or API
  }

  private evaluateAlerts(): void {
    setInterval(() => {
      const recentMetrics = this.getRecentMetrics(300000); // Last 5 minutes

      for (const alert of this.alerts) {
        const relevantMetrics = recentMetrics.filter(
          (m) => m.metric === alert.metric
        );

        if (relevantMetrics.length === 0) continue;

        const avgValue =
          relevantMetrics.reduce((sum, m) => sum + m.value, 0) /
          relevantMetrics.length;

        const shouldAlert = this.compareValue(avgValue, alert.threshold, alert.comparison);

        if (shouldAlert) {
          this.triggerAlert(
            'system',
            `${alert.metric}_threshold_exceeded`,
            alert.severity,
            {
              metric: alert.metric,
              value: avgValue,
              threshold: alert.threshold,
            }
          );
        }
      }
    }, 60000); // Every minute
  }

  private compareValue(
    value: number,
    threshold: number,
    comparison: string
  ): boolean {
    switch (comparison) {
      case 'gt':
        return value > threshold;
      case 'lt':
        return value < threshold;
      case 'eq':
        return value === threshold;
      default:
        return false;
    }
  }

  private getRecentMetrics(duration: number): MetricData[] {
    const cutoff = Date.now() - duration;
    return this.metrics.filter((m) => m.timestamp >= cutoff);
  }

  private async triggerAlert(
    service: string,
    alertType: string,
    severity: string,
    details?: Record<string, any>
  ): Promise<void> {
    const alert = {
      timestamp: new Date().toISOString(),
      service,
      alertType,
      severity,
      details,
    };

    console.error(`🚨 ALERT [${severity}]: ${service} - ${alertType}`, details || '');

    // Send to alerting service (e.g., PagerDuty, Slack)
    await this.sendAlertToNotification(alert);
  }

  private async sendAlertToNotification(alert: any): Promise<void> {
    // Send alert to notification channels
    // This would typically integrate with:
    // - Slack
    // - Email
    // - PagerDuty
    // - Discord
    // - etc.
  }

  getMetrics(service?: string): MetricData[] {
    if (service) {
      return this.metrics.filter((m) => m.service === service);
    }
    return this.metrics;
  }

  getHealthStatus(): Record<string, boolean> {
    const status: Record<string, boolean> = {};
    const recentMetrics = this.getRecentMetrics(300000); // Last 5 minutes

    for (const serviceName of this.checks.keys()) {
      const serviceMetrics = recentMetrics.filter(
        (m) => m.service === serviceName && m.metric === 'availability'
      );

      if (serviceMetrics.length === 0) {
        status[serviceName] = false;
        continue;
      }

      const avgAvailability =
        serviceMetrics.reduce((sum, m) => sum + m.value, 0) / serviceMetrics.length;
      status[serviceName] = avgAvailability >= 99;
    }

    return status;
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];

  const monitor = new HealthMonitor();

  switch (command) {
    case 'start':
      await monitor.startMonitoring();
      break;

    case 'status':
      const status = monitor.getHealthStatus();
      console.log('Health Status:');
      console.table(status);
      break;

    case 'metrics':
      const service = process.argv[3];
      const metrics = monitor.getMetrics(service);
      console.log('Metrics:');
      console.table(metrics);
      break;

    default:
      console.log('Usage: health-monitor.ts [start|status|metrics] [service]');
      process.exit(1);
  }
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
