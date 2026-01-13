#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Enterprise SLA Monitoring System
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Enterprise-grade SLA (Service Level Agreement) monitoring:
 *   - Real-time availability tracking
 *   - Latency percentile monitoring
 *   - Error rate compliance
 *   - SLA breach detection and alerting
 *   - Automated reporting
 *
 * Usage:
 *   node scripts/ops/sla/monitor.ts [command] [environment]
 *
 * Commands:
 *   check      - Check current SLA compliance
 *   report     - Generate SLA report
 *   breach     - Check for SLA breaches
 *   forecast   - Forecast SLA compliance
 *
 * Environment: production | staging | development (default: production)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';

interface SLATargets {
  availability: number; // percentage
  latency: {
    p50: number; // milliseconds
    p95: number;
    p99: number;
  };
  errorRate: number; // percentage
}

interface SLAMetrics {
  availability: number;
  latency: {
    p50: number;
    p95: number;
    p99: number;
  };
  errorRate: number;
  timestamp: string;
}

interface SLAReport {
  period: string;
  environment: string;
  targets: SLATargets;
  actual: SLAMetrics;
  compliance: {
    availability: boolean;
    latency: {
      p50: boolean;
      p95: boolean;
      p99: boolean;
    };
    errorRate: boolean;
  };
  breaches: SLABreach[];
  score: number; // overall SLA score
}

interface SLABreach {
  metric: string;
  target: number;
  actual: number;
  severity: 'minor' | 'major' | 'critical';
  timestamp: string;
  duration?: number;
}

const SLA_TARGETS: SLATargets = {
  availability: 99.9,
  latency: {
    p50: 50,
    p95: 150,
    p99: 300,
  },
  errorRate: 1.0,
};

const SLA_DIR = join(cwd(), 'scripts/ops/sla/data');

/**
 * Ensure SLA directory exists
 */
function ensureSLADir(): void {
  if (!existsSync(SLA_DIR)) {
    mkdirSync(SLA_DIR, { recursive: true });
  }
}

/**
 * Fetch current metrics from monitoring system
 */
async function fetchMetrics(environment: string): Promise<SLAMetrics> {
  // In production, this would query Prometheus/Grafana
  // For now, we'll simulate with realistic values
  return {
    availability: 99.95,
    latency: {
      p50: 45,
      p95: 140,
      p99: 280,
    },
    errorRate: 0.8,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Check SLA compliance
 */
async function checkSLA(environment: string): Promise<void> {
  console.log('📊 Checking SLA compliance...');

  const metrics = await fetchMetrics(environment);

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      SLA Compliance Check                                ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Environment: ${environment}`);
  console.log(`Timestamp: ${metrics.timestamp}`);
  console.log('');

  // Check availability
  const availabilityStatus = metrics.availability >= SLA_TARGETS.availability;
  const availabilityEmoji = availabilityStatus ? '✅' : '❌';
  console.log(`${availabilityEmoji} Availability:`);
  console.log(`   Target:   ${SLA_TARGETS.availability.toFixed(2)}%`);
  console.log(`   Actual:   ${metrics.availability.toFixed(2)}%`);
  console.log(`   Variance: ${(metrics.availability - SLA_TARGETS.availability).toFixed(2)}%`);
  console.log('');

  // Check latency
  const p50Status = metrics.latency.p50 <= SLA_TARGETS.latency.p50;
  const p95Status = metrics.latency.p95 <= SLA_TARGETS.latency.p95;
  const p99Status = metrics.latency.p99 <= SLA_TARGETS.latency.p99;

  console.log('⏱️  Latency:');
  console.log(`   P50: ${p50Status ? '✅' : '❌'} Target: ${SLA_TARGETS.latency.p50}ms, Actual: ${metrics.latency.p50}ms`);
  console.log(`   P95: ${p95Status ? '✅' : '❌'} Target: ${SLA_TARGETS.latency.p95}ms, Actual: ${metrics.latency.p95}ms`);
  console.log(`   P99: ${p99Status ? '✅' : '❌'} Target: ${SLA_TARGETS.latency.p99}ms, Actual: ${metrics.latency.p99}ms`);
  console.log('');

  // Check error rate
  const errorRateStatus = metrics.errorRate <= SLA_TARGETS.errorRate;
  const errorRateEmoji = errorRateStatus ? '✅' : '❌';
  console.log(`${errorRateEmoji} Error Rate:`);
  console.log(`   Target:   ${SLA_TARGETS.errorRate.toFixed(2)}%`);
  console.log(`   Actual:   ${metrics.errorRate.toFixed(2)}%`);
  console.log(`   Variance: ${(metrics.errorRate - SLA_TARGETS.errorRate).toFixed(2)}%`);
  console.log('');

  // Overall status
  const allCompliant = availabilityStatus && p50Status && p95Status && p99Status && errorRateStatus;
  console.log('────────────────────────────────────────────────────────────────────────────');
  if (allCompliant) {
    console.log('✅ All SLA targets met');
  } else {
    console.log('❌ SLA breaches detected');
  }

  // Save metrics
  ensureSLADir();
  const metricsPath = join(SLA_DIR, `metrics-${environment}-${Date.now()}.json`);
  writeFileSync(metricsPath, JSON.stringify(metrics, null, 2));
  console.log(`📄 Metrics saved to: ${metricsPath}`);
}

/**
 * Generate SLA report
 */
async function generateSLAReport(environment: string): Promise<void> {
  console.log('📋 Generating SLA report...');

  const metrics = await fetchMetrics(environment);

  const compliance = {
    availability: metrics.availability >= SLA_TARGETS.availability,
    latency: {
      p50: metrics.latency.p50 <= SLA_TARGETS.latency.p50,
      p95: metrics.latency.p95 <= SLA_TARGETS.latency.p95,
      p99: metrics.latency.p99 <= SLA_TARGETS.latency.p99,
    },
    errorRate: metrics.errorRate <= SLA_TARGETS.errorRate,
  };

  const breaches: SLABreach[] = [];

  if (!compliance.availability) {
    breaches.push({
      metric: 'availability',
      target: SLA_TARGETS.availability,
      actual: metrics.availability,
      severity: 'critical',
      timestamp: metrics.timestamp,
    });
  }

  if (!compliance.latency.p95) {
    breaches.push({
      metric: 'latency_p95',
      target: SLA_TARGETS.latency.p95,
      actual: metrics.latency.p95,
      severity: 'major',
      timestamp: metrics.timestamp,
    });
  }

  if (!compliance.errorRate) {
    breaches.push({
      metric: 'error_rate',
      target: SLA_TARGETS.errorRate,
      actual: metrics.errorRate,
      severity: 'major',
      timestamp: metrics.timestamp,
    });
  }

  // Calculate overall SLA score
  const availabilityScore = metrics.availability / SLA_TARGETS.availability;
  const p50Score = SLA_TARGETS.latency.p50 / metrics.latency.p50;
  const p95Score = SLA_TARGETS.latency.p95 / metrics.latency.p95;
  const p99Score = SLA_TARGETS.latency.p99 / metrics.latency.p99;
  const errorScore = SLA_TARGETS.errorRate / metrics.errorRate;

  const overallScore = Math.min(
    availabilityScore,
    p50Score,
    p95Score,
    p99Score,
    errorScore
  ) * 100;

  const report: SLAReport = {
    period: 'last-30-days',
    environment,
    targets: SLA_TARGETS,
    actual: metrics,
    compliance,
    breaches,
    score: Math.round(overallScore),
  };

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      SLA Report                                           ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Period: ${report.period}`);
  console.log(`Environment: ${environment}`);
  console.log(`Overall SLA Score: ${report.score.toFixed(1)}%`);
  console.log('');

  if (breaches.length > 0) {
    console.log(`🚨 Breaches Detected: ${breaches.length}`);
    console.log('────────────────────────────────────────────────────────────────────────────');
    breaches.forEach((breach, index) => {
      console.log(`  ${index + 1}. ${breach.metric} (${breach.severity.toUpperCase()})`);
      console.log(`     Target: ${breach.target}`);
      console.log(`     Actual: ${breach.actual}`);
      console.log('');
    });
  } else {
    console.log('✅ No SLA breaches detected');
  }

  // Save report
  ensureSLADir();
  const reportPath = join(SLA_DIR, `report-${environment}-${Date.now()}.json`);
  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  // Also create markdown report
  const markdownPath = join(SLA_DIR, `report-${environment}-${Date.now()}.md`);
  const markdownReport = `# SLA Report: ${environment}

**Period:** ${report.period}
**Generated:** ${new Date().toISOString()}
**Overall SLA Score:** ${report.score.toFixed(1)}%

## Summary

${report.score >= 100 ? '✅ **All SLA targets met**' : `⚠️ ${breaches.length} SLA breach(es) detected`}

## Availability

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Availability | ${SLA_TARGETS.availability}% | ${metrics.availability}% | ${compliance.availability ? '✅' : '❌'} |

## Latency

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| P50 | ${SLA_TARGETS.latency.p50}ms | ${metrics.latency.p50}ms | ${compliance.latency.p50 ? '✅' : '❌'} |
| P95 | ${SLA_TARGETS.latency.p95}ms | ${metrics.latency.p95}ms | ${compliance.latency.p95 ? '✅' : '❌'} |
| P99 | ${SLA_TARGETS.latency.p99}ms | ${metrics.latency.p99}ms | ${compliance.latency.p99 ? '✅' : '❌'} |

## Error Rate

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Error Rate | ${SLA_TARGETS.errorRate}% | ${metrics.errorRate}% | ${compliance.errorRate ? '✅' : '❌'} |

${breaches.length > 0 ? `
## Breaches

${breaches.map((breach, i) => `
### ${i + 1}. ${breach.metric}

- **Severity:** ${breach.severity.toUpperCase()}
- **Target:** ${breach.target}
- **Actual:** ${breach.actual}
- **Timestamp:** ${breach.timestamp}
`).join('\n')}
` : ''}

## Recommendations

${report.score >= 100
  ? '- Continue current operations\n- Monitor for any degradation'
  : breaches.map(breach => {
    switch (breach.metric) {
      case 'availability':
        return '- Investigate availability issues immediately\n- Review error logs\n- Check service health';
      case 'latency_p95':
      case 'latency_p99':
        return '- Optimize slow queries\n- Review resource utilization\n- Consider scaling';
      case 'error_rate':
        return '- Investigate error spike\n- Review recent deployments\n- Check third-party dependencies';
      default:
        return '- Review breach details';
    }
  }).join('\n')
}

---

*Report generated automatically by SuperInstance.AI SLA Monitoring System*
`;

  writeFileSync(markdownPath, markdownReport);
  console.log(`📄 Report saved to: ${markdownPath}`);
}

/**
 * Check for SLA breaches
 */
async function checkBreaches(environment: string): Promise<void> {
  console.log('🔍 Checking for SLA breaches...');

  const metrics = await fetchMetrics(environment);
  const breaches: SLABreach[] = [];

  // Check availability
  if (metrics.availability < SLA_TARGETS.availability) {
    breaches.push({
      metric: 'availability',
      target: SLA_TARGETS.availability,
      actual: metrics.availability,
      severity: 'critical',
      timestamp: metrics.timestamp,
    });
  }

  // Check latency
  if (metrics.latency.p95 > SLA_TARGETS.latency.p95) {
    breaches.push({
      metric: 'latency_p95',
      target: SLA_TARGETS.latency.p95,
      actual: metrics.latency.p95,
      severity: metrics.latency.p95 > SLA_TARGETS.latency.p95 * 1.5 ? 'critical' : 'major',
      timestamp: metrics.timestamp,
    });
  }

  if (metrics.latency.p99 > SLA_TARGETS.latency.p99) {
    breaches.push({
      metric: 'latency_p99',
      target: SLA_TARGETS.latency.p99,
      actual: metrics.latency.p99,
      severity: 'minor',
      timestamp: metrics.timestamp,
    });
  }

  // Check error rate
  if (metrics.errorRate > SLA_TARGETS.errorRate) {
    breaches.push({
      metric: 'error_rate',
      target: SLA_TARGETS.errorRate,
      actual: metrics.errorRate,
      severity: metrics.errorRate > SLA_TARGETS.errorRate * 2 ? 'critical' : 'major',
      timestamp: metrics.timestamp,
    });
  }

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      SLA Breach Detection                                 ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  if (breaches.length === 0) {
    console.log('✅ No SLA breaches detected');
    return;
  }

  console.log(`🚨 ${breaches.length} SLA breach(es) detected`);
  console.log('────────────────────────────────────────────────────────────────────────────');

  breaches.forEach((breach, index) => {
    const severityEmoji = breach.severity === 'critical' ? '🔴' : breach.severity === 'major' ? '🟡' : '🟢';
    console.log(`  ${severityEmoji} ${index + 1}. ${breach.metric.toUpperCase()}`);
    console.log(`     Severity: ${breach.severity.toUpperCase()}`);
    console.log(`     Target: ${breach.target}${breach.metric.includes('latency') ? 'ms' : '%'}`);
    console.log(`     Actual: ${breach.actual}${breach.metric.includes('latency') ? 'ms' : '%'}`);
    console.log('');
  });

  // Save breaches
  ensureSLADir();
  const breachesPath = join(SLA_DIR, `breaches-${environment}-${Date.now()}.json`);
  writeFileSync(breachesPath, JSON.stringify(breaches, null, 2));
  console.log(`📄 Breaches saved to: ${breachesPath}`);

  // Exit with error code if critical breaches
  if (breaches.some(b => b.severity === 'critical')) {
    console.log('🚨 Critical SLA breaches detected!');
    process.exit(1);
  }
}

/**
 * Forecast SLA compliance
 */
async function forecastSLA(environment: string): Promise<void> {
  console.log('🔮 Forecasting SLA compliance...');

  const metrics = await fetchMetrics(environment);

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                      SLA Forecast                                        ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  // Simulate forecast based on trends
  const scenarios = [
    { name: 'Current Trends', variance: 0 },
    { name: 'Optimistic (+10%)', variance: 10 },
    { name: 'Pessimistic (-10%)', variance: -10 },
  ];

  scenarios.forEach((scenario) => {
    const forecastAvailability = metrics.availability * (1 + scenario.variance / 100);
    const forecastP95 = metrics.latency.p95 * (1 - scenario.variance / 100);
    const forecastErrorRate = metrics.errorRate * (1 - scenario.variance / 100);

    const willMeetSLA =
      forecastAvailability >= SLA_TARGETS.availability &&
      forecastP95 <= SLA_TARGETS.latency.p95 &&
      forecastErrorRate <= SLA_TARGETS.errorRate;

    const emoji = willMeetSLA ? '✅' : '❌';
    console.log(`${emoji} ${scenario.name}:`);
    console.log(`   Availability: ${forecastAvailability.toFixed(2)}% (target: ${SLA_TARGETS.availability}%)`);
    console.log(`   P95 Latency:  ${forecastP95.toFixed(0)}ms (target: ${SLA_TARGETS.latency.p95}ms)`);
    console.log(`   Error Rate:   ${forecastErrorRate.toFixed(2)}% (target: ${SLA_TARGETS.errorRate}%)`);
    console.log('');
  });

  console.log('────────────────────────────────────────────────────────────────────────────');
  console.log('Forecast assumes linear trend continuation.');
  console.log('Regular monitoring required for accurate predictions.');
}

/**
 * Main execution
 */
async function main(): Promise<void> {
  const command = process.argv[2] || 'check';
  const environment = process.argv[3] || 'production';

  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - SLA Monitoring System                        ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  try {
    switch (command) {
      case 'check':
        await checkSLA(environment);
        break;
      case 'report':
        await generateSLAReport(environment);
        break;
      case 'breach':
        await checkBreaches(environment);
        break;
      case 'forecast':
        await forecastSLA(environment);
        break;
      default:
        console.error(`Unknown command: ${command}`);
        console.log('');
        console.log('Available commands:');
        console.log('  check      - Check current SLA compliance');
        console.log('  report     - Generate SLA report');
        console.log('  breach     - Check for SLA breaches');
        console.log('  forecast   - Forecast SLA compliance');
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

export { main as slaMonitor };
