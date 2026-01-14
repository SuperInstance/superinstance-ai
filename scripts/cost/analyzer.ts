#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Enterprise Cost Management
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Enterprise-grade cost monitoring and optimization:
 *   - Real-time cost tracking across all services
 *   - Budget alerts and forecasting
 *   - Resource utilization analysis
 *   - Optimization recommendations
 *   - ROI tracking and reporting
 *
 * Usage:
 *   node scripts/cost/analyzer.ts [command] [environment]
 *
 * Commands:
 *   analyze   - Analyze current costs and generate report
 *   forecast  - Forecast costs for next period
 *   optimize  - Generate optimization recommendations
 *   budget    - Check budget compliance
 *
 * Environment: production | staging | development (default: production)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { logger } = require('./logger.js');

interface CostData {
  timestamp: string;
  environment: string;
  services: ServiceCost[];
  total: number;
  currency: string;
}

interface ServiceCost {
  name: string;
  type: 'worker' | 'database' | 'storage' | 'network' | 'other';
  cost: number;
  usage: {
    requests?: number;
    cpuTime?: number;
    memory?: number;
    storage?: number;
    bandwidth?: number;
  };
  unitCost: number;
  efficiency: number;
}

interface BudgetConfig {
  monthly: number;
  alerts: {
    warning: number; // percentage
    critical: number; // percentage
  };
  breakdown: {
    workers: number;
    databases: number;
    storage: number;
    network: number;
    other: number;
  };
}

interface OptimizationRecommendation {
  category: 'immediate' | 'short-term' | 'long-term';
  service: string;
  issue: string;
  recommendation: string;
  potentialSavings: number;
  implementation: string;
}

const BUDGET_CONFIG: BudgetConfig = {
  monthly: 10000, // $10,000 per month
  alerts: {
    warning: 70, // Alert at 70% of budget
    critical: 90, // Alert at 90% of budget
  },
  breakdown: {
    workers: 5000,
    databases: 2000,
    storage: 1500,
    network: 1000,
    other: 500,
  },
};

/**
 * Fetch cost data from Cloudflare
 */
async function fetchCostData(environment: string): Promise<CostData> {
  logger.cost('Fetching cost data');

  // In production, this would call Cloudflare API
  // For now, we'll generate sample data
  const services: ServiceCost[] = [
    {
      name: 'session-worker',
      type: 'worker',
      cost: 450.00,
      usage: {
        requests: 15000000,
        cpuTime: 3600000,
        memory: 512,
      },
      unitCost: 0.00003,
      efficiency: 85,
    },
    {
      name: 'memory-worker',
      type: 'worker',
      cost: 680.00,
      usage: {
        requests: 8000000,
        cpuTime: 5400000,
        memory: 1024,
      },
      unitCost: 0.000085,
      efficiency: 72,
    },
    {
      name: 'escalation-worker',
      type: 'worker',
      cost: 320.00,
      usage: {
        requests: 5000000,
        cpuTime: 1800000,
        memory: 256,
      },
      unitCost: 0.000064,
      efficiency: 90,
    },
    {
      name: 'd1-databases',
      type: 'database',
      cost: 1250.00,
      usage: {
        requests: 25000000,
        storage: 50,
      },
      unitCost: 0.00005,
      efficiency: 88,
    },
    {
      name: 'kv-namespaces',
      type: 'database',
      cost: 420.00,
      usage: {
        requests: 50000000,
        storage: 10,
      },
      unitCost: 0.0000084,
      efficiency: 95,
    },
    {
      name: 'r2-storage',
      type: 'storage',
      cost: 850.00,
      usage: {
        storage: 5000,
        bandwidth: 2000,
      },
      unitCost: 0.00017,
      efficiency: 78,
    },
    {
      name: 'network-egress',
      type: 'network',
      cost: 380.00,
      usage: {
        bandwidth: 5000,
      },
      unitCost: 0.000076,
      efficiency: 92,
    },
  ];

  const total = services.reduce((sum, service) => sum + service.cost, 0);

  return {
    timestamp: new Date().toISOString(),
    environment,
    services,
    total,
    currency: 'USD',
  };
}

/**
 * Analyze cost data and generate report
 */
async function analyzeCosts(environment: string): Promise<void> {
  logger.analytics('Analyzing costs');

  const costData = await fetchCostData(environment);

  logger.system('╔══════════════════════════════════════════════════════════════════════════╗');
  logger.system('║                    Cost Analysis Report                                   ║');
  logger.system('╚══════════════════════════════════════════════════════════════════════════╝');
  logger.system('');
  logger.system(`Environment: ${environment}`);
  logger.system(`Timestamp: ${costData.timestamp}`);
  logger.system(`Total Cost: $${costData.total.toFixed(2)} ${costData.currency}`);
  logger.system('');

  // Group by type
  const byType = costData.services.reduce((acc, service) => {
    acc[service.type] = acc[service.type] || { count: 0, cost: 0 };
    acc[service.type].count++;
    acc[service.type].cost += service.cost;
    return acc;
  }, {} as Record<string, { count: number; cost: number }>);

  console.log('Cost by Type:');
  console.log('────────────────────────────────────────────────────────────────────────────');
  Object.entries(byType).forEach(([type, data]) => {
    console.log(`  ${type.padEnd(12)}: $${data.cost.toFixed(2).padStart(10)} (${data.count} services)`);
  });
  console.log('');

  // Top services by cost
  console.log('Top 5 Services by Cost:');
  console.log('────────────────────────────────────────────────────────────────────────────');
  const sortedByCost = [...costData.services].sort((a, b) => b.cost - a.cost);
  sortedByCost.slice(0, 5).forEach((service, index) => {
    console.log(`  ${index + 1}. ${service.name.padEnd(25)}: $${service.cost.toFixed(2).padStart(8)} (${service.efficiency}% efficiency)`);
  });
  console.log('');

  // Efficiency analysis
  console.log('Efficiency Analysis:');
  console.log('────────────────────────────────────────────────────────────────────────────');
  const avgEfficiency = costData.services.reduce((sum, s) => sum + s.efficiency, 0) / costData.services.length;
  console.log(`  Average Efficiency: ${avgEfficiency.toFixed(1)}%`);
  const lowEfficiency = costData.services.filter((s) => s.efficiency < 80);
  console.log(`  Low Efficiency (< 80%): ${lowEfficiency.length} services`);
  console.log('');

  // Budget comparison
  const monthlyProjection = (costData.total / 30) * 30;
  const budgetPercent = (monthlyProjection / BUDGET_CONFIG.monthly) * 100;
  console.log('Budget Compliance:');
  console.log('────────────────────────────────────────────────────────────────────────────');
  console.log(`  Monthly Projection:  $${monthlyProjection.toFixed(2).padStart(10)}`);
  console.log(`  Monthly Budget:      $${BUDGET_CONFIG.monthly.toFixed(2).padStart(10)}`);
  console.log(`  Budget Used:         ${budgetPercent.toFixed(1).padStart(10)}%`);

  if (budgetPercent >= BUDGET_CONFIG.alerts.critical) {
    console.log(`  Status: 🔴 CRITICAL - Exceeds ${BUDGET_CONFIG.alerts.critical}% of budget`);
  } else if (budgetPercent >= BUDGET_CONFIG.alerts.warning) {
    console.log(`  Status: 🟡 WARNING - Exceeds ${BUDGET_CONFIG.alerts.warning}% of budget`);
  } else {
    console.log(`  Status: 🟢 Within budget`);
  }
  console.log('');

  // Save report
  const reportPath = join(cwd(), 'scripts/cost', 'reports', `cost-report-${Date.now()}.json`);
  writeFileSync(reportPath, JSON.stringify(costData, null, 2));
  console.log(`📄 Report saved to: ${reportPath}`);
}

/**
 * Generate optimization recommendations
 */
async function generateOptimizations(environment: string): Promise<void> {
  console.log('💡 Generating optimization recommendations...');

  const costData = await fetchCostData(environment);
  const recommendations: OptimizationRecommendation[] = [];

  // Analyze each service
  costData.services.forEach((service) => {
    // Low efficiency recommendations
    if (service.efficiency < 70) {
      recommendations.push({
        category: 'immediate',
        service: service.name,
        issue: `Low efficiency (${service.efficiency}%)`,
        recommendation: 'Optimize code or scale resources',
        potentialSavings: service.cost * 0.3,
        implementation: 'Review code for inefficiencies, add caching, or adjust resource allocation',
      });
    }

    // High cost workers
    if (service.type === 'worker' && service.cost > 500) {
      recommendations.push({
        category: 'short-term',
        service: service.name,
        issue: `High worker cost ($${service.cost.toFixed(2)})`,
        recommendation: 'Evaluate request patterns and caching',
        potentialSavings: service.cost * 0.15,
        implementation: 'Analyze request patterns, implement caching for repeated queries, consider batching',
      });
    }

    // Storage optimization
    if (service.type === 'storage' && service.efficiency < 80) {
      recommendations.push({
        category: 'short-term',
        service: service.name,
        issue: 'Storage inefficiency detected',
        recommendation: 'Implement data lifecycle policies',
        potentialSavings: service.cost * 0.2,
        implementation: 'Set up automatic deletion of old data, implement compression, use tiered storage',
      });
    }
  });

  // General recommendations
  recommendations.push({
    category: 'long-term',
    service: 'all',
    issue: 'No committed spend discounts',
    recommendation: 'Negotiate committed spend discounts',
    potentialSavings: costData.total * 0.1,
    implementation: 'Contact Cloudflare sales about committed spend discounts for predictable workloads',
  });

  recommendations.push({
    category: 'long-term',
    service: 'all',
    issue: 'No multi-region redundancy optimization',
    recommendation: 'Optimize data placement',
    potentialSavings: costData.total * 0.05,
    implementation: 'Analyze user geographic distribution and place data closer to users',
  });

  // Sort by potential savings
  recommendations.sort((a, b) => b.potentialSavings - a.potentialSavings);

  // Display recommendations
  logger.system('╔══════════════════════════════════════════════════════════════════════════╗');
  logger.system('║              Optimization Recommendations                                  ║');
  logger.system('╚══════════════════════════════════════════════════════════════════════════╝');
  logger.system('');

  const categories = ['immediate', 'short-term', 'long-term'] as const;
  categories.forEach((category) => {
    const categoryRecs = recommendations.filter((r) => r.category === category);
    if (categoryRecs.length > 0) {
      const emoji = category === 'immediate' ? '🔴' : category === 'short-term' ? '🟡' : '🟢';
      logger.optimization(`${emoji} ${category.toUpperCase()} (${categoryRecs.length} items)`);
      logger.optimization('────────────────────────────────────────────────────────────────────────────');

      categoryRecs.forEach((rec, index) => {
        logger.optimization(`  ${index + 1}. ${rec.service}`);
        logger.optimization(`     Issue: ${rec.issue}`);
        logger.optimization(`     Recommendation: ${rec.recommendation}`);
        logger.optimization(`     Potential Savings: $${rec.potentialSavings.toFixed(2)}`);
        logger.optimization(`     Implementation: ${rec.implementation}`);
        logger.optimization('');
      });
    }
  });

  const totalSavings = recommendations.reduce((sum, rec) => sum + rec.potentialSavings, 0);
  logger.optimization('────────────────────────────────────────────────────────────────────────────');
  logger.optimization(`Total Potential Savings: $${totalSavings.toFixed(2)} per month`);
  logger.optimization('');

  // Save recommendations
  const recommendationsPath = join(cwd(), 'scripts/cost', 'recommendations', `optimizations-${Date.now()}.json`);
  writeFileSync(recommendationsPath, JSON.stringify(recommendations, null, 2));
  logger.system(`📄 Recommendations saved to: ${recommendationsPath}`);
}

/**
 * Forecast costs for next period
 */
async function forecastCosts(environment: string): Promise<void> {
  logger.forecast('🔮 Forecasting costs...');

  const costData = await fetchCostData(environment);

  // Simple linear forecast
  const dailyCost = costData.total / 30;
  const forecasts = {
    '7 days': dailyCost * 7,
    '30 days': dailyCost * 30,
    '90 days': dailyCost * 90,
    '12 months': dailyCost * 365,
  };

  logger.forecast('');
  logger.forecast('╔══════════════════════════════════════════════════════════════════════════╗');
  logger.forecast('║                      Cost Forecast                                         ║');
  logger.forecast('╚══════════════════════════════════════════════════════════════════════════╝');
  logger.forecast('');
  logger.forecast(`Based on current daily cost: $${dailyCost.toFixed(2)}`);
  logger.forecast('');

  Object.entries(forecasts).forEach(([period, cost]) => {
    const budgetPercent = period === '30 days' ? (cost / BUDGET_CONFIG.monthly) * 100 : null;
    const budgetStr = budgetPercent ? ` (${budgetPercent.toFixed(1)}% of budget)` : '';
    logger.forecast(`  ${period.padEnd(12)}: $${cost.toFixed(2).padStart(10)}${budgetStr || ''}`);
  });
  logger.forecast('');

  // Growth scenarios
  logger.forecast('Growth Scenarios:');
  logger.forecast('────────────────────────────────────────────────────────────────────────────');
  const growthRates = [0, 10, 20, 50];
  growthRates.forEach((rate) => {
    const projected30Days = dailyCost * 30 * (1 + rate / 100);
    logger.forecast(`  ${rate > 0 ? `+${rate}%` : 'Current'} growth:  $${projected30Days.toFixed(2).padStart(10)} per month`);
  });
}

/**
 * Check budget compliance
 */
async function checkBudget(environment: string): Promise<void> {
  logger.budget('💳 Checking budget compliance...');

  const costData = await fetchCostData(environment);
  const monthlyProjection = (costData.total / 30) * 30;
  const budgetPercent = (monthlyProjection / BUDGET_CONFIG.monthly) * 100;

  logger.budget('');
  logger.budget('╔══════════════════════════════════════════════════════════════════════════╗');
  logger.budget('║                      Budget Status                                        ║');
  logger.budget('╚══════════════════════════════════════════════════════════════════════════╝');
  logger.budget('');
  logger.budget(`Monthly Budget:      $${BUDGET_CONFIG.monthly.toFixed(2)}`);
  logger.budget(`Current Projection:  $${monthlyProjection.toFixed(2)}`);
  logger.budget(`Budget Utilization:  ${budgetPercent.toFixed(1)}%`);
  logger.budget(`Remaining:           $${(BUDGET_CONFIG.monthly - monthlyProjection).toFixed(2)}`);
  logger.budget('');

  // Breakdown by category
  logger.budget('Budget Breakdown:');
  logger.budget('────────────────────────────────────────────────────────────────────────────');
  const byType = costData.services.reduce((acc, service) => {
    acc[service.type] = acc[service.type] || 0;
    acc[service.type] += service.cost;
    return acc;
  }, {} as Record<string, number>);

  Object.entries(BUDGET_CONFIG.breakdown).forEach(([category, budget]) => {
    const spent = byType[category] || 0;
    const percent = (spent / budget) * 100;
    const status = percent > 100 ? '🔴' : percent > 80 ? '🟡' : '🟢';
    logger.budget(`  ${status} ${category.padEnd(12)}: $${spent.toFixed(2).padStart(8)} / $${budget.toFixed(2)} (${percent.toFixed(1)}%)`);
  });
  logger.budget('');

  // Alert if needed
  if (budgetPercent >= BUDGET_CONFIG.alerts.critical) {
    logger.budget('🚨 CRITICAL: Budget exceeded! Immediate action required.');
    process.exit(1);
  } else if (budgetPercent >= BUDGET_CONFIG.alerts.warning) {
    logger.budget('⚠️  WARNING: Approaching budget limit. Monitor closely.');
    process.exit(1);
  } else {
    logger.budget('✅ Budget status: Healthy');
  }
}

/**
 * Main execution
 */
async function main(): Promise<void> {
  const command = process.argv[2] || 'analyze';
  const environment = process.argv[3] || 'production';

  logger.system('╔══════════════════════════════════════════════════════════════════════════╗');
  logger.system('║          SuperInstance.AI - Enterprise Cost Management                   ║');
  logger.system('╚══════════════════════════════════════════════════════════════════════════╝');
  logger.system('');
  logger.system(`Command: ${command}`);
  logger.system(`Environment: ${environment}`);
  logger.system('');

  try {
    switch (command) {
      case 'analyze':
        await analyzeCosts(environment);
        break;
      case 'optimize':
        await generateOptimizations(environment);
        break;
      case 'forecast':
        await forecastCosts(environment);
        break;
      case 'budget':
        await checkBudget(environment);
        break;
      default:
        logger.error('system', `Unknown command: ${command}`);
        logger.system('');
        logger.system('Available commands:');
        logger.system('  analyze   - Analyze current costs and generate report');
        logger.system('  forecast  - Forecast costs for next period');
        logger.system('  optimize  - Generate optimization recommendations');
        logger.system('  budget    - Check budget compliance');
        process.exit(1);
    }

    logger.system('');
    logger.system('✅ Complete!');
  } catch (error) {
    logger.error('system', '');
    logger.error('system', '❌ Error:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main as costManager };
