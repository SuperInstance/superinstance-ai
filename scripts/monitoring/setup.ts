#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Enterprise Monitoring Setup
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Enterprise-grade monitoring infrastructure setup:
 *   - Grafana dashboards for all services
 *   - Prometheus alerting rules
 *   - PagerDuty integration for on-call
 *   - Status page configuration
 *   - SLA monitoring and reporting
 *
 * Usage:
 *   node scripts/monitoring/setup.ts [environment]
 *
 * Environment: production | staging | development (default: production)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';

interface MonitoringConfig {
  environment: string;
  grafana: {
    url: string;
    apiKey: string;
    dashboards: DashboardConfig[];
  };
  alerts: AlertConfig[];
  sla: SLAConfig;
}

interface DashboardConfig {
  name: string;
  file: string;
  variables?: Record<string, string>;
}

interface AlertConfig {
  name: string;
  severity: 'critical' | 'warning' | 'info';
  condition: string;
  duration: string;
  annotations: Record<string, string>;
}

interface SLAConfig {
  availability: number;
  latency: {
    p50: number;
    p95: number;
    p99: number;
  };
  errorRate: number;
}

const CONFIG: MonitoringConfig = {
  environment: process.argv[2] || 'production',
  grafana: {
    url: process.env.GRAFANA_URL || 'https://grafana.superinstance.ai',
    apiKey: process.env.GRAFANA_API_KEY || '',
    dashboards: [
      {
        name: 'system-overview',
        file: 'system-overview.json',
      },
      {
        name: 'worker-performance',
        file: 'worker-performance.json',
      },
      {
        name: 'database-performance',
        file: 'database-performance.json',
      },
      {
        name: 'business-metrics',
        file: 'business-metrics.json',
      },
      {
        name: 'cost-analytics',
        file: 'cost-analytics.json',
      },
      {
        name: 'sla-compliance',
        file: 'sla-compliance.json',
      },
    ],
  },
  alerts: [
    {
      name: 'high-error-rate',
      severity: 'critical',
      condition: 'sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) > 0.05',
      duration: '5m',
      annotations: {
        summary: 'High error rate detected',
        description: 'Error rate is above 5% for 5 minutes',
      },
    },
    {
      name: 'high-latency',
      severity: 'critical',
      condition: 'histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) > 0.5',
      duration: '5m',
      annotations: {
        summary: 'High latency detected',
        description: 'P95 latency is above 500ms for 5 minutes',
      },
    },
    {
      name: 'service-down',
      severity: 'critical',
      condition: 'up{job=~".*worker.*"} == 0',
      duration: '1m',
      annotations: {
        summary: 'Service is down',
        description: 'Worker service is not responding',
      },
    },
    {
      name: 'database-connection-failures',
      severity: 'critical',
      condition: 'rate(d1_connection_errors_total[1m]) > 10',
      duration: '1m',
      annotations: {
        summary: 'Database connection failures',
        description: 'High rate of database connection errors',
      },
    },
    {
      name: 'elevated-error-rate',
      severity: 'warning',
      condition: 'sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) > 0.01',
      duration: '10m',
      annotations: {
        summary: 'Elevated error rate',
        description: 'Error rate is above 1% for 10 minutes',
      },
    },
    {
      name: 'high-memory-usage',
      severity: 'warning',
      condition: 'worker_memory_bytes / worker_memory_limit_bytes > 0.8',
      duration: '15m',
      annotations: {
        summary: 'High memory usage',
        description: 'Worker memory usage is above 80%',
      },
    },
    {
      name: 'low-cache-hit-rate',
      severity: 'warning',
      condition: 'sum(rate(kv_cache_hits_total[5m])) / (sum(rate(kv_cache_hits_total[5m])) + sum(rate(kv_cache_misses_total[5m]))) < 0.6',
      duration: '30m',
      annotations: {
        summary: 'Low cache hit rate',
        description: 'Cache hit rate is below 60%',
      },
    },
    {
      name: 'cost-spike',
      severity: 'warning',
      condition: 'rate(total_cost_usd[1h]) > rate(total_cost_usd[1h] offset 24h) * 1.5',
      duration: '1h',
      annotations: {
        summary: 'Cost spike detected',
        description: 'Hourly cost is 50% higher than yesterday',
      },
    },
  ],
  sla: {
    availability: 99.9,
    latency: {
      p50: 50,
      p95: 150,
      p99: 300,
    },
    errorRate: 1.0,
  },
};

/**
 * Create monitoring directory structure
 */
function ensureDirectories(): void {
  const dirs = [
    'scripts/monitoring',
    'scripts/monitoring/dashboards',
    'scripts/monitoring/alerts',
    'scripts/monitoring/oncall',
    'scripts/monitoring/sla',
  ];

  dirs.forEach((dir) => {
    const fullPath = join(cwd(), dir);
    if (!existsSync(fullPath)) {
      mkdirSync(fullPath, { recursive: true });
      console.log(`✅ Created directory: ${dir}`);
    }
  });
}

/**
 * Generate Grafana dashboard configurations
 */
function generateDashboards(): void {
  console.log('📊 Generating Grafana dashboards...');

  const dashboards = {
    'system-overview': {
      title: 'SuperInstance.AI - System Overview',
      tags: ['superinstance', 'overview'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '30s',
      panels: [
        {
          id: 1,
          title: 'Request Rate',
          type: 'graph',
          gridPos: { x: 0, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'sum(rate(worker_requests_total[5m])) by (service)',
              legendFormat: '{{service}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 2,
          title: 'Error Rate',
          type: 'graph',
          gridPos: { x: 12, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'sum(rate(worker_errors_total[5m])) by (service) / sum(rate(worker_requests_total[5m])) by (service) * 100',
              legendFormat: '{{service}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 3,
          title: 'P95 Latency',
          type: 'graph',
          gridPos: { x: 0, y: 8, w: 12, h: 8 },
          targets: [
            {
              expr: 'histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) by (service)',
              legendFormat: '{{service}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 4,
          title: 'Active Sessions',
          type: 'stat',
          gridPos: { x: 12, y: 8, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(active_sessions_total)',
              refId: 'A',
            },
          ],
        },
        {
          id: 5,
          title: 'Total Requests (24h)',
          type: 'stat',
          gridPos: { x: 18, y: 8, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(increase(worker_requests_total[24h]))',
              refId: 'A',
            },
          ],
        },
      ],
    },
    'worker-performance': {
      title: 'SuperInstance.AI - Worker Performance',
      tags: ['superinstance', 'workers'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '30s',
      panels: [
        {
          id: 1,
          title: 'CPU Usage by Worker',
          type: 'graph',
          gridPos: { x: 0, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'rate(worker_cpu_seconds_total[1m]) by (worker)',
              legendFormat: '{{worker}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 2,
          title: 'Memory Usage by Worker',
          type: 'graph',
          gridPos: { x: 12, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'worker_memory_bytes by (worker) / 1024 / 1024',
              legendFormat: '{{worker}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 3,
          title: 'Request Count (1h)',
          type: 'table',
          gridPos: { x: 0, y: 8, w: 24, h: 8 },
          targets: [
            {
              expr: 'sum(increase(worker_requests_total[1h])) by (worker)',
              legendFormat: '{{worker}}',
              refId: 'A',
            },
          ],
        },
      ],
    },
    'database-performance': {
      title: 'SuperInstance.AI - Database Performance',
      tags: ['superinstance', 'database'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '30s',
      panels: [
        {
          id: 1,
          title: 'D1 Query Latency (P95)',
          type: 'graph',
          gridPos: { x: 0, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'histogram_quantile(0.95, rate(d1_query_duration_seconds_bucket[5m])) by (database)',
              legendFormat: '{{database}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 2,
          title: 'KV Cache Hit Rate',
          type: 'graph',
          gridPos: { x: 12, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'sum(rate(kv_cache_hits_total[5m])) by (namespace) / (sum(rate(kv_cache_hits_total[5m])) by (namespace) + sum(rate(kv_cache_misses_total[5m])) by (namespace)) * 100',
              legendFormat: '{{namespace}}',
              refId: 'A',
            },
          ],
        },
      ],
    },
    'business-metrics': {
      title: 'SuperInstance.AI - Business Metrics',
      tags: ['superinstance', 'business'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '5m',
      panels: [
        {
          id: 1,
          title: 'User Registrations (7d)',
          type: 'stat',
          gridPos: { x: 0, y: 0, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(increase(user_registrations_total[7d]))',
              refId: 'A',
            },
          ],
        },
        {
          id: 2,
          title: 'Asset Generations (24h)',
          type: 'stat',
          gridPos: { x: 6, y: 0, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(increase(asset_generations_total[24h]))',
              refId: 'A',
            },
          ],
        },
        {
          id: 3,
          title: 'Training Jobs Completed (24h)',
          type: 'stat',
          gridPos: { x: 12, y: 0, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(increase(agent_training_jobs_total[24h])) {status="completed"}',
              refId: 'A',
            },
          ],
        },
        {
          id: 4,
          title: 'Bazaar Transactions (24h)',
          type: 'stat',
          gridPos: { x: 18, y: 0, w: 6, h: 8 },
          targets: [
            {
              expr: 'sum(increase(bazaar_transactions_total[24h]))',
              refId: 'A',
            },
          ],
        },
      ],
    },
    'cost-analytics': {
      title: 'SuperInstance.AI - Cost Analytics',
      tags: ['superinstance', 'cost'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '1h',
      panels: [
        {
          id: 1,
          title: 'Total Cost (USD)',
          type: 'graph',
          gridPos: { x: 0, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'total_cost_usd',
              legendFormat: 'Total Cost',
              refId: 'A',
            },
          ],
        },
        {
          id: 2,
          title: 'Cost by Worker',
          type: 'piechart',
          gridPos: { x: 12, y: 0, w: 12, h: 8 },
          targets: [
            {
              expr: 'sum(worker_cost_usd) by (worker)',
              legendFormat: '{{worker}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 3,
          title: 'Cost Per User',
          type: 'graph',
          gridPos: { x: 0, y: 8, w: 12, h: 8 },
          targets: [
            {
              expr: 'cost_per_user_usd by (product)',
              legendFormat: '{{product}}',
              refId: 'A',
            },
          ],
        },
        {
          id: 4,
          title: 'Requests Per Dollar',
          type: 'graph',
          gridPos: { x: 12, y: 8, w: 12, h: 8 },
          targets: [
            {
              expr: 'requests_per_dollar',
              legendFormat: 'Efficiency',
              refId: 'A',
            },
          ],
        },
      ],
    },
    'sla-compliance': {
      title: 'SuperInstance.AI - SLA Compliance',
      tags: ['superinstance', 'sla'],
      timezone: 'browser',
      schemaVersion: 36,
      version: 1,
      refresh: '5m',
      panels: [
        {
          id: 1,
          title: 'Availability (30d)',
          type: 'stat',
          gridPos: { x: 0, y: 0, w: 8, h: 8 },
          targets: [
            {
              expr: 'avg_over_time(up{job=~".*worker.*"}[30d]) * 100',
              refId: 'A',
            },
          ],
          fieldConfig: {
            defaults: {
              thresholds: {
                mode: 'absolute',
                steps: [
                  { value: 0, color: 'red' },
                  { value: 99.5, color: 'yellow' },
                  { value: 99.9, color: 'green' },
                ],
              },
              unit: 'percent',
            },
          },
        },
        {
          id: 2,
          title: 'P95 Latency vs Target',
          type: 'graph',
          gridPos: { x: 8, y: 0, w: 8, h: 8 },
          targets: [
            {
              expr: 'histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) * 1000',
              legendFormat: 'P95 Latency',
              refId: 'A',
            },
            {
              expr: `${CONFIG.sla.latency.p95}`,
              legendFormat: 'Target',
              refId: 'B',
            },
          ],
        },
        {
          id: 3,
          title: 'Error Rate vs Target',
          type: 'graph',
          gridPos: { x: 16, y: 0, w: 8, h: 8 },
          targets: [
            {
              expr: 'sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) * 100',
              legendFormat: 'Error Rate',
              refId: 'A',
            },
            {
              expr: `${CONFIG.sla.errorRate}`,
              legendFormat: 'Target',
              refId: 'B',
            },
          ],
        },
      ],
    },
  };

  Object.entries(dashboards).forEach(([name, dashboard]) => {
    const filename = join(cwd(), 'scripts/monitoring/dashboards', `${name}.json`);
    writeFileSync(filename, JSON.stringify(dashboard, null, 2));
    console.log(`   ✅ Generated dashboard: ${name}`);
  });
}

/**
 * Generate Prometheus alert rules
 */
function generateAlerts(): void {
  console.log('🚨 Generating alert rules...');

  const alertsFile = join(cwd(), 'scripts/monitoring/alerts', 'alerts.json');
  writeFileSync(alertsFile, JSON.stringify(CONFIG.alerts, null, 2));
  console.log(`   ✅ Generated alert rules`);

  // Generate Prometheus rules file
  const prometheusRules = {
    groups: [
      {
        name: 'superinstance_critical',
        interval: '30s',
        rules: CONFIG.alerts
          .filter((a) => a.severity === 'critical')
          .map((alert) => ({
            alert: alert.name,
            expr: alert.condition,
            for: alert.duration,
            labels: {
              severity: 'critical',
              environment: CONFIG.environment,
            },
            annotations: alert.annotations,
          })),
      },
      {
        name: 'superinstance_warning',
        interval: '1m',
        rules: CONFIG.alerts
          .filter((a) => a.severity === 'warning')
          .map((alert) => ({
            alert: alert.name,
            expr: alert.condition,
            for: alert.duration,
            labels: {
              severity: 'warning',
              environment: CONFIG.environment,
            },
            annotations: alert.annotations,
          })),
      },
    ],
  };

  const rulesFile = join(cwd(), 'scripts/monitoring/alerts', 'prometheus-rules.json');
  writeFileSync(rulesFile, JSON.stringify(prometheusRules, null, 2));
  console.log(`   ✅ Generated Prometheus rules`);
}

/**
 * Generate on-call rotation configuration
 */
function generateOnCallConfig(): void {
  console.log('📞 Generating on-call configuration...');

  const onCallConfig = {
    schedule: {
      primary: {
        rotation: 'weekly',
        handoff: 'Monday 09:00 America/Los_Angeles',
        escalation: 'secondary',
      },
      secondary: {
        rotation: 'weekly',
        handoff: 'Monday 09:00 America/Los_Angeles',
        escalation: 'manager',
      },
    },
    contacts: {
      primary: process.env.ON_CALL_PRIMARY || 'TBD',
      secondary: process.env.ON_CALL_SECONDARY || 'TBD',
      manager: process.env.ON_CALL_MANAGER || 'TBD',
    },
    pagerDuty: {
      apiKey: process.env.PAGERDUTY_API_KEY || '',
      scheduleId: process.env.PAGERDUTY_SCHEDULE_ID || '',
      escalationPolicy: process.env.PAGERDUTY_ESCALATION_POLICY || '',
    },
    alertRoutes: {
      critical: ['pagerduty', 'slack', 'sms'],
      warning: ['slack', 'email'],
      info: ['slack'],
    },
  };

  const configFile = join(cwd(), 'scripts/monitoring/oncall', 'config.json');
  writeFileSync(configFile, JSON.stringify(onCallConfig, null, 2));
  console.log(`   ✅ Generated on-call configuration`);
}

/**
 * Generate SLA monitoring configuration
 */
function generateSLAConfig(): void {
  console.log('📋 Generating SLA monitoring configuration...');

  const slaConfig = {
    targets: CONFIG.sla,
    reporting: {
      daily: true,
      weekly: true,
      monthly: true,
    },
    breachThresholds: {
      availability: 99.5,
      latency: {
        p95: 200,
        p99: 400,
      },
      errorRate: 2.0,
    },
    notifications: {
      email: process.env.SLA_NOTIFICATION_EMAIL || 'TBD',
      slack: process.env.SLA_NOTIFICATION_SLACK || 'TBD',
    },
  };

  const configFile = join(cwd(), 'scripts/monitoring/sla', 'config.json');
  writeFileSync(configFile, JSON.stringify(slaConfig, null, 2));
  console.log(`   ✅ Generated SLA configuration`);
}

/**
 * Generate status page configuration
 */
function generateStatusPageConfig(): void {
  console.log('🌐 Generating status page configuration...');

  const statusConfig = {
    url: 'https://status.superinstance.ai',
    providers: {
      cloudflare: {
        accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
        zoneId: process.env.CLOUDFLARE_ZONE_ID || '',
      },
    },
    services: [
      {
        id: 'api-gateway',
        name: 'API Gateway',
        description: 'Main API endpoint',
        metrics: ['worker_requests_total', 'worker_errors_total'],
      },
      {
        id: 'session-worker',
        name: 'Session Management',
        description: 'User session and authentication',
        metrics: ['worker_requests_total{worker="session"}'],
      },
      {
        id: 'memory-worker',
        name: 'Memory Service',
        description: 'Hierarchical memory and context',
        metrics: ['worker_requests_total{worker="memory"}'],
      },
      {
        id: 'asset-generation',
        name: 'Asset Generation',
        description: '2D, 3D, and audio asset creation',
        metrics: ['asset_generations_total'],
      },
      {
        id: 'training-pipeline',
        name: 'Agent Training',
        description: 'LoRA model fine-tuning',
        metrics: ['agent_training_jobs_total'],
      },
    ],
    incidentHistory: {
      days: 90,
      public: true,
    },
  };

  const configFile = join(cwd(), 'scripts/monitoring', 'status-page.json');
  writeFileSync(configFile, JSON.stringify(statusConfig, null, 2));
  console.log(`   ✅ Generated status page configuration`);
}

/**
 * Main execution
 */
function main(): void {
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - Enterprise Monitoring Setup                 ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Environment: ${CONFIG.environment}`);
  console.log('');

  try {
    // Create directory structure
    ensureDirectories();

    // Generate configurations
    generateDashboards();
    generateAlerts();
    generateOnCallConfig();
    generateSLAConfig();
    generateStatusPageConfig();

    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════════════════╗');
    console.log('║                    ✅ Monitoring Setup Complete                          ║');
    console.log('╚══════════════════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Review generated configurations in scripts/monitoring/');
    console.log('  2. Set environment variables for Grafana and PagerDuty');
    console.log('  3. Deploy dashboards to Grafana');
    console.log('  4. Configure Prometheus with alert rules');
    console.log('  5. Set up on-call rotation');
  } catch (error) {
    console.error('');
    console.error('╔══════════════════════════════════════════════════════════════════════════╗');
    console.error('║                    ❌ Monitoring Setup Failed                           ║');
    console.error('╚══════════════════════════════════════════════════════════════════════════╝');
    console.error('');
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main as setupMonitoring };
