#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Monitoring Setup Script
 *
 * Sets up monitoring, dashboards, and alerting for the platform.
 * Integrates with Cloudflare Analytics, Grafana, and Prometheus.
 *
 * Usage:
 *   pnpm tsx scripts/ops/monitoring/setup.ts [environment]
 */

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface MonitoringConfig {
  environment: string;
  grafana_url: string;
  prometheus_url: string;
  slack_webhook: string;
  pagerduty_key: string;
}

/**
 * Creates Grafana datasource configurations
 */
function createGrafanaDatasources(config: MonitoringConfig): void {
  console.log('\n=== Creating Grafana Datasources ===');

  const datasources = {
    apiVersion: 1,
    datasources: [
      {
        id: 1,
        uid: 'prometheus',
        name: 'Prometheus',
        type: 'prometheus',
        access: 'proxy',
        url: config.prometheus_url,
        jsonData: {
          timeInterval: '15s',
        },
      },
      {
        id: 2,
        uid: 'cloudflare-logs',
        name: 'Cloudflare Logs',
        type: 'loki',
        access: 'proxy',
        url: `${config.prometheus_url}/loki`,
        jsonData: {
          maxLines: 1000,
        },
      },
    ],
  };

  const outputDir = join(__dirname, '../../config/monitoring');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  writeFileSync(
    join(outputDir, 'grafana-datasources.json'),
    JSON.stringify(datasources, null, 2)
  );

  console.log('Grafana datasources configured');
}

/**
 * Sets up Prometheus scrape configurations
 */
function setupPrometheus(config: MonitoringConfig): void {
  console.log('\n=== Setting up Prometheus ===');

  const scrapeConfig = {
    global: {
      scrape_interval: '15s',
      evaluation_interval: '15s',
    },
    scrape_configs: [
      {
        job_name: 'cloudflare-workers',
        static_configs: [
          {
            targets: ['workers.superinstance.ai'],
            labels: {
              environment: config.environment,
            },
          },
        ],
        metrics_path: '/metrics',
      },
      {
        job_name: 'gateway',
        static_configs: [
          {
            targets: ['api.superinstance.ai'],
            labels: {
              service: 'gateway',
              environment: config.environment,
            },
          },
        ],
      },
      {
        job_name: 'session-worker',
        static_configs: [
          {
            targets: ['superinstance-session.superinstance.ai'],
            labels: {
              service: 'session',
              environment: config.environment,
            },
          },
        ],
      },
      {
        job_name: 'memory-worker',
        static_configs: [
          {
            targets: ['superinstance-memory.superinstance.ai'],
            labels: {
              service: 'memory',
              environment: config.environment,
            },
          },
        ],
      },
      {
        job_name: 'escalation-worker',
        static_configs: [
          {
            targets: ['superinstance-escalation.superinstance.ai'],
            labels: {
              service: 'escalation',
              environment: config.environment,
            },
          },
        ],
      },
    ],
    alerting: {
      alertmanagers: [
        {
          static_configs: [
            {
              targets: ['alertmanager:9093'],
            },
          ],
        },
      ],
    },
  };

  const outputDir = join(__dirname, '../../config/monitoring');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  writeFileSync(
    join(outputDir, 'prometheus.yml'),
    scrapeConfig
  );

  console.log('Prometheus configuration created');
}

/**
 * Sets up AlertManager configuration
 */
function setupAlertManager(config: MonitoringConfig): void {
  console.log('\n=== Setting up AlertManager ===');

  const alertmanagerConfig = {
    global: {
      slack_api_url: config.slack_webhook,
      pagerduty_url: `https://events.pagerduty.com/v2/enqueue`,
    },
    route: {
      receiver: 'default-receiver',
      group_by: ['alertname', 'environment'],
      group_wait: '30s',
      group_interval: '5m',
      repeat_interval: '12h',
      routes: [
        {
          match: {
            severity: 'critical',
          },
          receiver: 'critical-receiver',
        },
        {
          match: {
            severity: 'warning',
          },
          receiver: 'warning-receiver',
        },
      ],
    },
    receivers: [
      {
        name: 'default-receiver',
        slack_configs: [
          {
            api_url: config.slack_webhook,
            channel: '#alerts',
            title: '{{ .Status | toUpper }}: {{ .CommonLabels.alertname }}',
            text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}',
          },
        ],
      },
      {
        name: 'critical-receiver',
        pagerduty_configs: [
          {
            service_key: config.pagerduty_key,
            description: '{{ .CommonLabels.alertname }}',
            severity: 'critical',
          },
        ],
        slack_configs: [
          {
            api_url: config.slack_webhook,
            channel: '#critical-alerts',
            title: 'CRITICAL: {{ .CommonLabels.alertname }}',
            text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}',
          },
        ],
      },
      {
        name: 'warning-receiver',
        slack_configs: [
          {
            api_url: config.slack_webhook,
            channel: '#alerts',
            title: 'WARNING: {{ .CommonLabels.alertname }}',
            text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}',
          },
        ],
      },
    ],
  };

  const outputDir = join(__dirname, '../../config/monitoring');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  writeFileSync(
    join(outputDir, 'alertmanager.yml'),
    alertmanagerConfig
  );

  console.log('AlertManager configuration created');
}

/**
 * Sets up Loki log aggregation
 */
function setupLoki(config: MonitoringConfig): void {
  console.log('\n=== Setting up Loki ===');

  const lokiConfig = {
    server: {
      http_listen_port: 3100,
    },
    positions: {
      filename: '/tmp/loki/positions.yaml',
    },
    clients: [
      {
        url: 'http://localhost:3100/loki/api/v1/push',
      },
    ],
    scrape_configs: [
      {
        job_name: 'cloudflare-workers',
        cloudflare: {
          account_id: process.env.CLOUDFLARE_ACCOUNT_ID,
          api_token: process.env.CLOUDFLARE_API_TOKEN,
          pull_interval: '15s',
        },
        relabel_configs: [
          {
            source_labels: ['script_name'],
            target_label: 'worker',
          },
          {
            source_labels: ['outcome'],
            target_label: 'outcome',
          },
          {
            source_labels: ['environment'],
            target_label: 'environment',
            replacement: config.environment,
          },
        ],
      },
    ],
  };

  const outputDir = join(__dirname, '../../config/monitoring');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  writeFileSync(
    join(outputDir, 'loki.yml'),
    lokiConfig
  );

  console.log('Loki configuration created');
}

/**
 * Deploys Grafana dashboards
 */
function deployDashboards(config: MonitoringConfig): void {
  console.log('\n=== Deploying Grafana Dashboards ===');

  const dashboardPath = join(__dirname, 'dashboards.json');

  if (!existsSync(dashboardPath)) {
    console.warn('Dashboard configuration not found, skipping...');
    return;
  }

  // Load dashboards
  const dashboards = JSON.parse(readFileSync(dashboardPath, 'utf-8'));

  // Deploy each dashboard
  for (const dashboard of dashboards) {
    console.log(`Deploying dashboard: ${dashboard.title}`);

    const payload = {
      dashboard: dashboard,
      overwrite: true,
      message: `Deployed via monitoring setup for ${config.environment}`,
    };

    // POST to Grafana API
    try {
      execSync(
        `curl -X POST "${config.grafana_url}/api/dashboards/db" \
         -H "Content-Type: application/json" \
         -H "Authorization: Bearer ${process.env.GRAFANA_API_TOKEN}" \
         -d '${JSON.stringify(payload)}'`,
        { stdio: 'inherit' }
      );
    } catch (error) {
      console.warn(`Failed to deploy dashboard ${dashboard.title}`);
    }
  }
}

/**
 * Creates alert rules
 */
function createAlertRules(config: MonitoringConfig): void {
  console.log('\n=== Creating Alert Rules ===');

  const alertRulesPath = join(__dirname, 'alerts.json');

  if (!existsSync(alertRulesPath)) {
    console.warn('Alert rules configuration not found, skipping...');
    return;
  }

  // Load alert rules
  const alertRules = JSON.parse(readFileSync(alertRulesPath, 'utf-8'));

  const outputDir = join(__dirname, '../../config/monitoring');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  // Write Prometheus alert rules
  const prometheusRules = {
    groups: alertRules.map((rule: any) => ({
      name: rule.name,
      rules: rule.rules,
    })),
  };

  writeFileSync(
    join(outputDir, 'alert-rules.yml'),
    JSON.stringify(prometheusRules, null, 2)
  );

  console.log('Alert rules created');
}

/**
 * Validates monitoring setup
 */
function validateMonitoring(config: MonitoringConfig): void {
  console.log('\n=== Validating Monitoring Setup ===');

  // Check Prometheus
  try {
    execSync(`curl -f ${config.prometheus_url}/-/healthy`, {
      stdio: 'pipe',
      timeout: 5000,
    });
    console.log('Prometheus: Healthy');
  } catch (error) {
    console.warn('Prometheus: Not responding');
  }

  // Check Grafana
  try {
    execSync(`curl -f ${config.grafana_url}/api/health`, {
      stdio: 'pipe',
      timeout: 5000,
    });
    console.log('Grafana: Healthy');
  } catch (error) {
    console.warn('Grafana: Not responding');
  }

  // Check AlertManager
  try {
    execSync(`curl -f ${config.prometheus_url.replace('9090', '9093')}/-/healthy`, {
      stdio: 'pipe',
      timeout: 5000,
    });
    console.log('AlertManager: Healthy');
  } catch (error) {
    console.warn('AlertManager: Not responding');
  }
}

/**
 * Main setup function
 */
async function main() {
  const args = process.argv.slice(2);
  const environment = args[0] || 'development';

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    process.exit(1);
  }

  console.log(`=== SuperInstance.AI Monitoring Setup ===`);
  console.log(`Environment: ${environment}`);

  const config: MonitoringConfig = {
    environment,
    grafana_url: process.env.GRAFANA_URL || 'http://localhost:3000',
    prometheus_url: process.env.PROMETHEUS_URL || 'http://localhost:9090',
    slack_webhook: process.env.SLACK_WEBHOOK_URL || '',
    pagerduty_key: process.env.PAGERDUTY_INTEGRATION_KEY || '',
  };

  try {
    // Create Grafana datasources
    createGrafanaDatasources(config);

    // Setup Prometheus
    setupPrometheus(config);

    // Setup AlertManager
    setupAlertManager(config);

    // Setup Loki
    setupLoki(config);

    // Deploy dashboards
    deployDashboards(config);

    // Create alert rules
    createAlertRules(config);

    // Validate setup
    validateMonitoring(config);

    console.log('\n=== Monitoring Setup Completed ===');
    console.log('\nAccess URLs:');
    console.log(`- Grafana: ${config.grafana_url}`);
    console.log(`- Prometheus: ${config.prometheus_url}`);
    console.log(`- AlertManager: ${config.prometheus_url.replace('9090', '9093')}`);

  } catch (error) {
    console.error('\n=== Monitoring Setup Failed ===');
    console.error(error);
    process.exit(1);
  }
}

main().catch(console.error);
