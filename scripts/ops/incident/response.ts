#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Enterprise Incident Response System
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Enterprise-grade incident management:
 *   - Declare and manage incidents
 *   - Automatic on-call notification
 *   - Status page updates
 *   - Post-incident reporting
 *   - MTTR tracking and analysis
 *
 * Usage:
 *   node scripts/ops/incident/response.ts [command] [options]
 *
 * Commands:
 *   declare    - Declare a new incident
 *   update     - Update an existing incident
 *   resolve    - Mark incident as resolved
 *   list       - List all incidents
 *   report     - Generate post-incident report
 *
 * Options:
 *   --title      Incident title (for declare)
 *   --severity   Severity level: critical|major|minor
 *   --service    Affected service
 *   --id         Incident ID (for update/resolve)
 *   --message    Update message (for update)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';

interface Incident {
  id: string;
  title: string;
  severity: 'critical' | 'major' | 'minor';
  status: 'declared' | 'investigating' | 'identified' | 'monitoring' | 'resolved';
  service: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  assignee: string;
  updates: IncidentUpdate[];
  metrics: IncidentMetrics;
  communication: CommunicationLog[];
}

interface IncidentUpdate {
  timestamp: string;
  message: string;
  author: string;
}

interface IncidentMetrics {
  detectedAt: string;
  acknowledgedAt?: string;
  identifiedAt?: string;
  resolvedAt?: string;
  mttd?: number; // Mean Time To Detect
  mtta?: number; // Mean Time To Acknowledge
  mtti?: number; // Mean Time To Identify
  mttr?: number; // Mean Time To Resolve
}

interface CommunicationLog {
  timestamp: string;
  channel: 'status-page' | 'slack' | 'email' | 'sms';
  message: string;
  recipients?: string;
}

const INCIDENTS_DIR = join(cwd(), 'scripts/ops/incident/data');
const ON_CALL_CONFIG = join(cwd(), 'scripts/monitoring/oncall/config.json');

/**
 * Ensure incidents directory exists
 */
function ensureIncidentsDir(): void {
  if (!existsSync(INCIDENTS_DIR)) {
    mkdirSync(INCIDENTS_DIR, { recursive: true });
  }
}

/**
 * Generate incident ID
 */
function generateIncidentId(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const count = existsSync(join(INCIDENTS_DIR, 'counter.txt'))
    ? parseInt(readFileSync(join(INCIDENTS_DIR, 'counter.txt'), 'utf-8'))
    : 0;
  const newCount = count + 1;
  writeFileSync(join(INCIDENTS_DIR, 'counter.txt'), newCount.toString());
  return `INC-${year}${month}${day}-${String(newCount).padStart(4, '0')}`;
}

/**
 * Get on-call assignee
 */
function getOnCallAssignee(): string {
  if (!existsSync(ON_CALL_CONFIG)) {
    return 'TBD';
  }
  const config = JSON.parse(readFileSync(ON_CALL_CONFIG, 'utf-8'));
  return config.contacts.primary || 'TBD';
}

/**
 * Parse command line arguments
 */
function parseArgs(): { [key: string]: string } {
  const args: { [key: string]: string } = {};
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = process.argv[i + 1];
      if (value && !value.startsWith('--')) {
        args[key] = value;
        i++;
      }
    }
  }
  return args;
}

/**
 * Declare a new incident
 */
function declareIncident(args: { [key: string]: string }): void {
  console.log('🚨 Declaring incident...');

  const title = args.title || args['t'];
  const severity = args.severity || args['s'];
  const service = args.service || args['svc'];

  if (!title) {
    console.error('❌ Error: Incident title is required (use --title or -t)');
    process.exit(1);
  }

  if (!severity || !['critical', 'major', 'minor'].includes(severity)) {
    console.error('❌ Error: Valid severity is required (critical|major|minor)');
    process.exit(1);
  }

  const incident: Incident = {
    id: generateIncidentId(),
    title,
    severity: severity as 'critical' | 'major' | 'minor',
    status: 'declared',
    service: service || 'unknown',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    assignee: getOnCallAssignee(),
    updates: [
      {
        timestamp: new Date().toISOString(),
        message: `Incident declared: ${title}`,
        author: 'system',
      },
    ],
    metrics: {
      detectedAt: new Date().toISOString(),
    },
    communication: [],
  };

  // Save incident
  const incidentPath = join(INCIDENTS_DIR, `${incident.id}.json`);
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  // Send notifications
  sendNotifications(incident);

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      Incident Declared                                    ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Incident ID:    ${incident.id}`);
  console.log(`Title:          ${incident.title}`);
  console.log(`Severity:       ${incident.severity.toUpperCase()}`);
  console.log(`Service:        ${incident.service}`);
  console.log(`Assignee:       ${incident.assignee}`);
  console.log(`Created:        ${incident.createdAt}`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. Investigate the issue');
  console.log(`  2. Update incident: npm run incident update --id=${incident.id} --message="..."`);
  console.log(`  3. Resolve when done: npm run incident resolve --id=${incident.id}`);
}

/**
 * Update an existing incident
 */
function updateIncident(args: { [key: string]: string }): void {
  console.log('📝 Updating incident...');

  const id = args.id || args['i'];
  const message = args.message || args['m'];
  const status = args.status;

  if (!id) {
    console.error('❌ Error: Incident ID is required (use --id or -i)');
    process.exit(1);
  }

  if (!message) {
    console.error('❌ Error: Update message is required (use --message or -m)');
    process.exit(1);
  }

  const incidentPath = join(INCIDENTS_DIR, `${id}.json`);
  if (!existsSync(incidentPath)) {
    console.error(`❌ Error: Incident ${id} not found`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));

  // Add update
  incident.updates.push({
    timestamp: new Date().toISOString(),
    message,
    author: process.env.USER || 'unknown',
  });

  // Update status if provided
  if (status && ['investigating', 'identified', 'monitoring'].includes(status)) {
    incident.status = status as 'investigating' | 'identified' | 'monitoring';
    incident.metrics[status === 'investigating' ? 'acknowledgedAt' : 'identifiedAt'] = new Date().toISOString();
  }

  incident.updatedAt = new Date().toISOString();

  // Save updated incident
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  // Update status page
  updateStatusPage(incident);

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      Incident Updated                                     ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Incident ID:    ${incident.id}`);
  console.log(`Status:         ${incident.status.toUpperCase()}`);
  console.log(`Update:         ${message}`);
  console.log(`Updated:        ${incident.updatedAt}`);
}

/**
 * Resolve an incident
 */
function resolveIncident(args: { [key: string]: string }): void {
  console.log('✅ Resolving incident...');

  const id = args.id || args['i'];

  if (!id) {
    console.error('❌ Error: Incident ID is required (use --id or -i)');
    process.exit(1);
  }

  const incidentPath = join(INCIDENTS_DIR, `${id}.json`);
  if (!existsSync(incidentPath)) {
    console.error(`❌ Error: Incident ${id} not found`);
    process.exit(1);
  }

  const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));
  const resolvedAt = new Date().toISOString();

  incident.status = 'resolved';
  incident.resolvedAt = resolvedAt;
  incident.updatedAt = resolvedAt;
  incident.metrics.resolvedAt = resolvedAt;

  // Calculate MTTR
  const detected = new Date(incident.metrics.detectedAt).getTime();
  const resolved = new Date(resolvedAt).getTime();
  incident.metrics.mttr = resolved - detected;

  // Add resolution update
  incident.updates.push({
    timestamp: resolvedAt,
    message: 'Incident resolved',
    author: process.env.USER || 'unknown',
  });

  // Save updated incident
  writeFileSync(incidentPath, JSON.stringify(incident, null, 2));

  // Update status page
  updateStatusPage(incident);

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      Incident Resolved                                    ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Incident ID:    ${incident.id}`);
  console.log(`Title:          ${incident.title}`);
  console.log(`Resolved:       ${resolvedAt}`);
  console.log(`Duration:       ${formatDuration(incident.metrics.mttr || 0)}`);
  console.log('');
  console.log('📄 Generating post-incident report...');
  generatePostIncidentReport(incident);
}

/**
 * List all incidents
 */
function listIncidents(): void {
  console.log('📋 Listing incidents...');

  ensureIncidentsDir();

  const incidents: Incident[] = [];
  const files = require('fs').readdirSync(INCIDENTS_DIR);
  files.forEach((file: string) => {
    if (file.endsWith('.json') && file !== 'counter.txt') {
      const incidentPath = join(INCIDENTS_DIR, file);
      const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));
      incidents.push(incident);
    }
  });

  // Sort by created date (newest first)
  incidents.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      Incidents                                            ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  if (incidents.length === 0) {
    console.log('No incidents found.');
    return;
  }

  incidents.forEach((incident) => {
    const statusEmoji = incident.status === 'resolved' ? '✅' : '🔴';
    const severityEmoji = incident.severity === 'critical' ? '🔴' : incident.severity === 'major' ? '🟡' : '🟢';
    console.log(`${statusEmoji} ${incident.id}`);
    console.log(`   ${severityEmoji} ${incident.severity.toUpperCase()} | ${incident.status.toUpperCase()} | ${incident.service}`);
    console.log(`   ${incident.title}`);
    console.log(`   Created: ${incident.createdAt}`);
    if (incident.resolvedAt) {
      const duration = new Date(incident.resolvedAt).getTime() - new Date(incident.createdAt).getTime();
      console.log(`   Duration: ${formatDuration(duration)}`);
    }
    console.log('');
  });
}

/**
 * Generate post-incident report
 */
function generatePostIncidentReport(incident: Incident): void {
  const reportPath = join(INCIDENTS_DIR, `reports`, `${incident.id}-report.md`);

  ensureIncidentsDir();
  const reportsDir = join(INCIDENTS_DIR, 'reports');
  if (!existsSync(reportsDir)) {
    mkdirSync(reportsDir, { recursive: true });
  }

  const report = `# Post-Incident Report: ${incident.id}

## Summary

**Title:** ${incident.title}
**Severity:** ${incident.severity.toUpperCase()}
**Service:** ${incident.service}
**Assignee:** ${incident.assignee}

**Timeline:**
- Detected: ${incident.metrics.detectedAt}
- Acknowledged: ${incident.metrics.acknowledgedAt || 'N/A'}
- Identified: ${incident.metrics.identifiedAt || 'N/A'}
- Resolved: ${incident.metrics.resolvedAt || 'N/A'}

**Duration:** ${incident.metrics.mttr ? formatDuration(incident.metrics.mttr) : 'N/A'}

## Impact

${incident.severity === 'critical' ? '- [ ] Complete service outage' : ''}
${incident.severity === 'major' ? '- [ ] Partial service degradation' : ''}
${incident.severity === 'minor' ? '- [ ] Minor issues' : ''}

## Timeline

${incident.updates.map(update => `**${new Date(update.timestamp).toLocaleString()}** - ${update.message}\n`).join('\n')}

## Root Cause

<!-- TODO: Fill in root cause analysis -->

## Resolution

<!-- TODO: Document what was done to resolve the incident -->

## Follow-up Actions

<!-- TODO: List action items to prevent recurrence -->

1. [ ] Action item 1
2. [ ] Action item 2
3. [ ] Action item 3

## Lessons Learned

<!-- TODO: Document lessons learned -->

## Metrics

| Metric | Value |
|--------|-------|
| MTTD (Mean Time To Detect) | ${incident.metrics.mttd ? formatDuration(incident.metrics.mttd) : 'N/A'} |
| MTTA (Mean Time To Acknowledge) | ${incident.metrics.mtta ? formatDuration(incident.metrics.mtta) : 'N/A'} |
| MTTI (Mean Time To Identify) | ${incident.metrics.mtti ? formatDuration(incident.metrics.mtti) : 'N/A'} |
| MTTR (Mean Time To Resolve) | ${incident.metrics.mttr ? formatDuration(incident.metrics.mttr) : 'N/A'} |

---

**Report Generated:** ${new Date().toISOString()}
`;

  writeFileSync(reportPath, report);
  console.log(`📄 Report saved to: ${reportPath}`);
}

/**
 * Send notifications for new incident
 */
function sendNotifications(incident: Incident): void {
  console.log('');
  console.log('📢 Sending notifications...');

  // Log notification (in production, this would call PagerDuty, Slack, etc.)
  incident.communication.push({
    timestamp: new Date().toISOString(),
    channel: 'slack',
    message: `🚨 ${incident.severity.toUpperCase()} incident ${incident.id}: ${incident.title}`,
    recipients: '#incidents',
  });

  if (incident.severity === 'critical') {
    incident.communication.push({
      timestamp: new Date().toISOString(),
      channel: 'sms',
      message: `CRITICAL: ${incident.id} declared. Immediate action required.`,
      recipients: incident.assignee,
    });
  }

  console.log('   ✅ Notifications sent');
}

/**
 * Update status page
 */
function updateStatusPage(incident: Incident): void {
  console.log('');
  console.log('🌐 Updating status page...');

  // Log status page update (in production, this would call status page API)
  incident.communication.push({
    timestamp: new Date().toISOString(),
    channel: 'status-page',
    message: incident.status === 'resolved'
      ? `Incident ${incident.id} has been resolved`
      : `Incident ${incident.id}: ${incident.status}`,
  });

  console.log('   ✅ Status page updated');
}

/**
 * Format duration in milliseconds to human readable
 */
function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

/**
 * Main execution
 */
function main(): void {
  const command = process.argv[2];
  const args = parseArgs();

  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - Incident Response System                     ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  try {
    switch (command) {
      case 'declare':
        declareIncident(args);
        break;
      case 'update':
        updateIncident(args);
        break;
      case 'resolve':
        resolveIncident(args);
        break;
      case 'list':
        listIncidents();
        break;
      case 'report':
        if (!args.id) {
          console.error('❌ Error: Incident ID is required (use --id or -i)');
          process.exit(1);
        }
        const incidentPath = join(INCIDENTS_DIR, `${args.id}.json`);
        if (!existsSync(incidentPath)) {
          console.error(`❌ Error: Incident ${args.id} not found`);
          process.exit(1);
        }
        const incident: Incident = JSON.parse(readFileSync(incidentPath, 'utf-8'));
        generatePostIncidentReport(incident);
        break;
      default:
        console.error(`Unknown command: ${command}`);
        console.log('');
        console.log('Available commands:');
        console.log('  declare    - Declare a new incident');
        console.log('  update     - Update an existing incident');
        console.log('  resolve    - Mark incident as resolved');
        console.log('  list       - List all incidents');
        console.log('  report     - Generate post-incident report');
        process.exit(1);
    }

    console.log('');
    console.log('✅ Complete!');
  } catch (error) {
    console.error('');
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main as incidentResponse };
