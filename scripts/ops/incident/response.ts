#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Incident Response Automation
 *
 * Automates incident response procedures including:
 * - Service restart
 * - Rollback activation
 * - Notification dispatch
 * - Metric collection
 * - Root cause analysis data gathering
 *
 * Usage:
 *   pnpm tsx scripts/ops/incident/response.ts [command] [options]
 *
 * Commands:
 *   declare    - Declare a new incident
 *   update     - Update incident status
 *   resolve    - Mark incident as resolved
 *   metrics    - Collect incident metrics
 *   rollback   - Trigger rollback
 *   notify     - Send incident notification
 */

import { execSync } from 'child_process';
import { writeFileSync, appendFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface Incident {
  id: string;
  title: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: 'declared' | 'investigating' | 'mitigated' | 'resolved';
  service: string;
  environment: string;
  declared_at: string;
  resolved_at?: string;
  affected_workers: string[];
  description: string;
  actions: IncidentAction[];
}

interface IncidentAction {
  timestamp: string;
  action: string;
  actor: string;
  details: string;
}

interface IncidentConfig {
  incident_dir: string;
  slack_webhook: string;
  pagerduty_key: string;
  environment: string;
}

/**
 * Generates a unique incident ID
 */
function generateIncidentId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 7);
  return `INC-${timestamp}-${random}`.toUpperCase();
}

/**
 * Gets the incident storage directory
 */
function getIncidentDir(): string {
  const dir = join(__dirname, '../../../incidents');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Declares a new incident
 */
function declareIncident(config: IncidentConfig, args: string[]): void {
  console.log('\n=== Declaring Incident ===');

  const title = args[0] || 'Untitled Incident';
  const severity = (args[1] || 'high').toLowerCase();
  const service = args[2] || 'unknown';

  const validSeverities = ['critical', 'high', 'medium', 'low'];
  if (!validSeverities.includes(severity)) {
    console.error(`Invalid severity: ${severity}`);
    console.error(`Valid severities: ${validSeverities.join(', ')}`);
    process.exit(1);
  }

  const incident: Incident = {
    id: generateIncidentId(),
    title,
    severity: severity as Incident['severity'],
    status: 'declared',
    service,
    environment: config.environment,
    declared_at: new Date().toISOString(),
    affected_workers: [],
    description: '',
    actions: [
      {
        timestamp: new Date().toISOString(),
        action: 'declared',
        actor: process.env.USER || 'system',
        details: `Incident declared: ${title}`,
      },
    ],
  };

  // Save incident
  const incidentPath = join(getIncidentDir(), `${incident.id}.json`);
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  console.log(`\nIncident ${incident.id} declared successfully`);
  console.log(`Title: ${title}`);
  console.log(`Severity: ${severity}`);
  console.log(`Service: ${service}`);
  console.log(`File: ${incidentPath}`);

  // Send notifications
  sendNotification(config, incident, 'declared');

  // Create metrics collection task
  scheduleMetricsCollection(config, incident);
}

/**
 * Updates an existing incident
 */
function updateIncident(config: IncidentConfig, args: string[]): void {
  console.log('\n=== Updating Incident ===');

  const incidentId = args[0];
  const status = args[1];
  const note = args.slice(2).join(' ');

  if (!incidentId) {
    console.error('Incident ID required');
    process.exit(1);
  }

  const incidentPath = join(getIncidentDir(), `${incidentId}.json`);

  if (!existsSync(incidentPath)) {
    console.error(`Incident not found: ${incidentId}`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

  // Update status if provided
  const validStatuses = ['declared', 'investigating', 'mitigated', 'resolved'];
  if (status && validStatuses.includes(status)) {
    incident.status = status as Incident['status'];
    if (status === 'resolved') {
      incident.resolved_at = new Date().toISOString();
    }
  }

  // Add action
  if (note) {
    incident.actions.push({
      timestamp: new Date().toISOString(),
      action: 'updated',
      actor: process.env.USER || 'system',
      details: note,
    });
  }

  // Save updated incident
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  console.log(`Incident ${incidentId} updated`);
  console.log(`Status: ${incident.status}`);

  // Send notification for significant updates
  if (status === 'resolved') {
    sendNotification(config, incident, 'resolved');
  }
}

/**
 * Resolves an incident
 */
function resolveIncident(config: IncidentConfig, args: string[]): void {
  const incidentId = args[0];
  const resolution = args.slice(1).join(' ');

  if (!incidentId) {
    console.error('Incident ID required');
    process.exit(1);
  }

  const incidentPath = join(getIncidentDir(), `${incidentId}.json`);

  if (!existsSync(incidentPath)) {
    console.error(`Incident not found: ${incidentId}`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

  incident.status = 'resolved';
  incident.resolved_at = new Date().toISOString();
  incident.actions.push({
    timestamp: new Date().toISOString(),
    action: 'resolved',
    actor: process.env.USER || 'system',
    details: resolution || 'Incident resolved',
  });

  // Save updated incident
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  console.log(`Incident ${incidentId} resolved`);

  // Send notification
  sendNotification(config, incident, 'resolved');

  // Generate post-incident report
  generatePostmortem(incident);
}

/**
 * Collects metrics for an incident
 */
function collectMetrics(config: IncidentConfig, args: string[]): void {
  console.log('\n=== Collecting Incident Metrics ===');

  const incidentId = args[0];
  const duration = parseInt(args[1] || '60', 10); // minutes

  if (!incidentId) {
    console.error('Incident ID required');
    process.exit(1);
  }

  const incidentPath = join(getIncidentDir(), `${incidentId}.json`);

  if (!existsSync(incidentPath)) {
    console.error(`Incident not found: ${incidentId}`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

  console.log(`Collecting metrics for incident ${incidentId}`);
  console.log(`Time window: ${duration} minutes`);

  // Query Prometheus for metrics
  const metrics: Record<string, any> = {
    incident_id: incidentId,
    collected_at: new Date().toISOString(),
    time_window_minutes: duration,
  };

  // Error rate metrics
  try {
    const errorRate = execSync(
      `curl -s "${process.env.PROMETHEUS_URL}/api/v1/query_range?query=rate(worker_errors_total[${duration}m])&start=$(date -d '${duration} minutes ago' +%s)&end=$(date +%s)&step=60"`,
      { encoding: 'utf-8' }
    );
    metrics.error_rate = JSON.parse(errorRate);
  } catch (error) {
    console.warn('Failed to collect error rate metrics');
  }

  // Latency metrics
  try {
    const latency = execSync(
      `curl -s "${process.env.PROMETHEUS_URL}/api/v1/query_range?query=histogram_quantile(0.95,rate(worker_request_duration_seconds_bucket[5m]))&start=$(date -d '${duration} minutes ago' +%s)&end=$(date +%s)&step=60"`,
      { encoding: 'utf-8' }
    );
    metrics.latency_p95 = JSON.parse(latency);
  } catch (error) {
    console.warn('Failed to collect latency metrics');
  }

  // Request rate metrics
  try {
    const requestRate = execSync(
      `curl -s "${process.env.PROMETHEUS_URL}/api/v1/query_range?query=rate(worker_requests_total[5m])&start=$(date -d '${duration} minutes ago' +%s)&end=$(date +%s)&step=60"`,
      { encoding: 'utf-8' }
    );
    metrics.request_rate = JSON.parse(requestRate);
  } catch (error) {
    console.warn('Failed to collect request rate metrics');
  }

  // Save metrics
  const metricsPath = join(getIncidentDir(), `${incidentId}-metrics.json`);
  writeFileSync(metricsPath, JSON.stringify(metrics, null, 2));

  console.log(`Metrics saved to: ${metricsPath}`);
}

/**
 * Triggers a rollback
 */
function triggerRollback(config: IncidentConfig, args: string[]): void {
  console.log('\n=== Triggering Rollback ===');

  const incidentId = args[0];
  const service = args[1];

  if (!incidentId || !service) {
    console.error('Incident ID and service required');
    process.exit(1);
  }

  const incidentPath = join(getIncidentDir(), `${incidentId}.json`);

  if (!existsSync(incidentPath)) {
    console.error(`Incident not found: ${incidentId}`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

  console.log(`Triggering rollback for service: ${service}`);

  // Execute rollback script
  const rollbackScript = join(__dirname, '../rollback/rollback.ts');

  if (existsSync(rollbackScript)) {
    try {
      execSync(`pnpm tsx ${rollbackScript} ${service} ${config.environment}`, {
        stdio: 'inherit',
      });

      // Record action in incident
      incident.actions.push({
        timestamp: new Date().toISOString(),
        action: 'rollback',
        actor: process.env.USER || 'system',
        details: `Rollback triggered for ${service}`,
      });

      writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

      console.log('Rollback completed successfully');
    } catch (error) {
      console.error('Rollback failed:', error);

      incident.actions.push({
        timestamp: new Date().toISOString(),
        action: 'rollback_failed',
        actor: process.env.USER || 'system',
        details: `Rollback failed for ${service}: ${error}`,
      });

      writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

      process.exit(1);
    }
  } else {
    console.error('Rollback script not found');
    process.exit(1);
  }
}

/**
 * Sends incident notification
 */
function sendNotification(config: IncidentConfig, incident: Incident, type: 'declared' | 'updated' | 'resolved'): void {
  console.log(`\nSending ${type} notification...`);

  const colors = {
    critical: '#ff0000',
    high: '#ff6600',
    medium: '#ffcc00',
    low: '#00cc00',
  };

  const titles = {
    declared: `\u26A0\uFE0F Incident Declared: ${incident.title}`,
    resolved: `\u2705 Incident Resolved: ${incident.title}`,
    updated: `\u2139\uFE0F Incident Updated: ${incident.title}`,
  };

  const payload = {
    attachments: [
      {
        color: colors[incident.severity],
        title: titles[type],
        fields: [
          { title: 'Incident ID', value: incident.id, short: true },
          { title: 'Severity', value: incident.severity.toUpperCase(), short: true },
          { title: 'Status', value: incident.status, short: true },
          { title: 'Service', value: incident.service, short: true },
          { title: 'Environment', value: incident.environment, short: true },
          { title: 'Declared At', value: incident.declared_at, short: true },
        ],
        footer: 'SuperInstance.AI Incident Response',
        ts: Math.floor(new Date().getTime() / 1000),
      },
    ],
  };

  if (config.slack_webhook) {
    try {
      execSync(
        `curl -X POST '${config.slack_webhook}' -H 'Content-Type: application/json' -d '${JSON.stringify(payload)}'`,
        { stdio: 'pipe' }
      );
      console.log('Slack notification sent');
    } catch (error) {
      console.warn('Failed to send Slack notification');
    }
  }

  if (config.pagerduty_key && incident.severity === 'critical') {
    try {
      const pdPayload = {
        routing_key: config.pagerduty_key,
        event_action: 'trigger',
        payload: {
          summary: `${type}: ${incident.title}`,
          severity: incident.severity,
          source: incident.service,
          custom_details: {
            incident_id: incident.id,
            environment: incident.environment,
          },
        },
      };

      execSync(
        `curl -X POST 'https://events.pagerduty.com/v2/enqueue' -H 'Content-Type: application/json' -d '${JSON.stringify(pdPayload)}'`,
        { stdio: 'pipe' }
      );
      console.log('PagerDuty notification sent');
    } catch (error) {
      console.warn('Failed to send PagerDuty notification');
    }
  }
}

/**
 * Schedules metrics collection for an incident
 */
function scheduleMetricsCollection(config: IncidentConfig, incident: Incident): void {
  // In a real implementation, this would create a scheduled task
  console.log(`\nMetrics collection scheduled for incident ${incident.id}`);
  console.log('Run: pnpm tsx scripts/ops/incident/response.ts metrics ' + incident.id);
}

/**
 * Generates a post-incident report
 */
function generatePostmortem(incident: Incident): void {
  console.log('\n=== Generating Post-Incident Report ===');

  const incidentPath = join(getIncidentDir(), `${incident.id}.json`);
  const metricsPath = join(getIncidentDir(), `${incident.id}-metrics.json`);

  const reportPath = join(getIncidentDir(), `${incident.id}-postmortem.md`);

  let metrics: any = {};
  if (existsSync(metricsPath)) {
    metrics = JSON.parse(readFileSync(metricsPath, 'utf-8'));
  }

  // Calculate incident duration
  const declaredAt = new Date(incident.declared_at);
  const resolvedAt = incident.resolved_at ? new Date(incident.resolved_at) : new Date();
  const duration = Math.floor((resolvedAt.getTime() - declaredAt.getTime()) / 1000 / 60); // minutes

  const report = `# Post-Incident Report: ${incident.title}

## Incident Summary

| Field | Value |
|-------|-------|
| Incident ID | ${incident.id} |
| Title | ${incident.title} |
| Severity | ${incident.severity.toUpperCase()} |
| Status | ${incident.status} |
| Service | ${incident.service} |
| Environment | ${incident.environment} |
| Declared | ${incident.declared_at} |
| Resolved | ${incident.resolved_at || 'N/A'} |
| Duration | ${duration} minutes |

## Timeline

${incident.actions.map(action => `
### ${action.timestamp}

**Action:** ${action.action}
**Actor:** ${action.actor}
**Details:** ${action.details}
`).join('\n')}

## Impact Analysis

TODO: Describe the impact of this incident on users and systems.

## Root Cause Analysis

TODO: Document the root cause of this incident.

## Resolution and Recovery

TODO: Describe the steps taken to resolve the incident.

## Lessons Learned

TODO: What did we learn from this incident?

## Action Items

TODO: List action items to prevent similar incidents in the future.

## Metrics

\`\`\`json
${JSON.stringify(metrics, null, 2)}
\`\`\`

---
*Report generated by SuperInstance.AI Incident Response*
`;

  writeFileSync(reportPath, report);

  console.log(`Post-incident report generated: ${reportPath}`);
}

/**
 * Lists all incidents
 */
function listIncidents(): void {
  console.log('\n=== Incidents ===');

  const incidentDir = getIncidentDir();
  const files = require('fs').readdirSync(incidentDir).filter((f: string) => f.endsWith('.json'));

  if (files.length === 0) {
    console.log('No incidents found');
    return;
  }

  for (const file of files) {
    const incidentPath = join(incidentDir, file);
    const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

    const statusIcon = {
      declared: '\u26A0\uFE0F',
      investigating: '\uD83D\uDD0D',
      mitigated: '\uD83D\uDEE1\uFE0F',
      resolved: '\u2705',
    }[incident.status] || '\u2753';

    const severityColor = {
      critical: '\u001b[31m',
      high: '\u001b[33m',
      medium: '\u001b[33m',
      low: '\u001b[32m',
    }[incident.severity] || '';

    console.log(`\n${statusIcon} ${severityColor}${incident.id}\u001b[0m`);
    console.log(`  Title: ${incident.title}`);
    console.log(`  Severity: ${incident.severity}`);
    console.log(`  Status: ${incident.status}`);
    console.log(`  Service: ${incident.service}`);
    console.log(`  Declared: ${incident.declared_at}`);
  }
}

/**
 * Main incident response function
 */
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'list';

  const config: IncidentConfig = {
    incident_dir: getIncidentDir(),
    slack_webhook: process.env.SLACK_WEBHOOK_URL || '',
    pagerduty_key: process.env.PAGERDUTY_INTEGRATION_KEY || '',
    environment: process.env.ENVIRONMENT || 'development',
  };

  switch (command) {
    case 'declare':
      declareIncident(config, args.slice(1));
      break;
    case 'update':
      updateIncident(config, args.slice(1));
      break;
    case 'resolve':
      resolveIncident(config, args.slice(1));
      break;
    case 'metrics':
      collectMetrics(config, args.slice(1));
      break;
    case 'rollback':
      triggerRollback(config, args.slice(1));
      break;
    case 'list':
    default:
      listIncidents();
      break;
  }
}

main().catch(console.error);
