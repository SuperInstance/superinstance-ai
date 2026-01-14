#!/usr/bin/env node

/**
 * Console Log Fix Script for Cost Analyzer
 * Replaces all console statements with structured logger calls
 */

import { readFileSync, writeFileSync } from 'fs';

const filePath = '/home/eileen/projects/cognitivemill/scripts/cost/analyzer.ts';
const content = readFileSync(filePath, 'utf8');

// Map of console statements to logger calls
const replacements = [
  {
    pattern: /console\.log\('💰 Fetching cost data\.\.\.'\);/,
    replacement: "logger.cost('Fetching cost data');",
  },
  {
    pattern: /console\.log\('📊 Analyzing costs\.\.\.'\);/,
    replacement: "logger.analytics('Analyzing costs');",
  },
  {
    pattern: /console\.log\('╔══════════════════════════════════════════════════════════════════════════╗'\);/,
    replacement: "// Report header",
  },
  {
    pattern: /console\.log\('║\s+Cost Analysis Report\s+║'\);/,
    replacement: "// Report title",
  },
  {
    pattern: /console\.log\('╚══════════════════════════════════════════════════════════════════════════╝'\);/,
    replacement: "// Report footer",
  },
  {
    pattern: /console\.log\('Environment: (\w+)'\);/,
    replacement: "logger.system(`Environment: $1`);",
  },
  {
    pattern: /console\.log\('Timestamp: (.*)'\);/,
    replacement: "logger.system(`Timestamp: $1`);",
  },
  {
    pattern: /console\.log\('Total Cost: \$([\\d,]+\\.\\d{2}) (\\w+)'\);/,
    replacement: "logger.system(`Total Cost: $$$1 $2`);",
  },
  {
    pattern: /console\.log\('Cost by Type:'\);/,
    replacement: "logger.analytics('Cost by type:');",
  },
  {
    pattern: /console\.log\('────────────────────────────────────────────────────────────────────────────'\);/,
    replacement: "// Separator line",
  },
  {
    pattern: /console\.log\('  (\w+)\\s+\$: \\$([\\d,]+\\.\\d{2})\\.\\s*\\(([\\d]+) services\)'\);/,
    replacement: "logger.analytics(`  $1: $$$2 ($3 services)`);",
  },
  {
    pattern: /console\.log\('Top 5 Services by Cost:'\);/,
    replacement: "logger.analytics('Top 5 services by cost:');",
  },
  {
    pattern: /console\.log\('  (\d+)\\. (\w+)\\s+\$: \\$([\\d,]+\\.\\d{2})\\.\\s*\\(([\\d]+)% efficiency\)'\);/,
    replacement: "logger.analytics(`  $1. $2: $$$3 ($4% efficiency)`);",
  },
  {
    pattern: /console\.log\('Efficiency Analysis:'\);/,
    replacement: "logger.analytics('Efficiency analysis:');",
  },
  {
    pattern: /console\.log\('  Average Efficiency: ([\\d,]+\\.\\d{1})%'\);/,
    replacement: "logger.analytics(`  Average Efficiency: $1%`);",
  },
  {
    pattern: /console\.log\('  Low Efficiency \\(< 80%\\): ([\\d]+) services'\);/,
    replacement: "logger.analytics(`  Low Efficiency (< 80%): $1 services`);",
  },
  {
    pattern: /console\.log\('Budget Compliance:'\);/,
    replacement: "logger.budget('Budget compliance:');",
  },
  {
    pattern: /console\.log\('  Monthly Projection:  \\$([\\d,]+\\.\\d{2})\\.padStart\\(10\)'\);/,
    replacement: "logger.budget(`  Monthly Projection:  $$$1`);",
  },
  {
    pattern: /console\.log\('  Monthly Budget:      \\$([\\d,]+\\.\\d{2})\\.padStart\\(10\)'\);/,
    replacement: "logger.budget(`  Monthly Budget:      $$$1`);",
  },
  {
    pattern: /console\.log\('  Budget Used:         ([\\d,]+\\.\\d{1})%\\.padStart\\(10\)'\);/,
    replacement: "logger.budget(`  Budget Used:         $1%`);",
  },
  {
    pattern: /console\.log\('  Status: (🔴|🟡|🟢) (CRITICAL|WARNING|Within budget)'\);/,
    replacement: "logger.budget(`  Status: $1 $2`);",
  },
  {
    pattern: /console\.log\('📄 Report saved to: (.*)'\);/,
    replacement: "logger.system(`Report saved to: $1`);",
  },
  {
    pattern: /console\.log\('💡 Generating optimization recommendations\.\.\.'\);/,
    replacement: "logger.optimization('Generating optimization recommendations');",
  },
  {
    pattern: /console\.log\('Optimization Recommendations'\);/,
    replacement: "// Optimization recommendations header",
  },
  {
    pattern: /console\.log\('  (💡|🔧|📊|⚡) (.*) \\(([\\d]+) items\)'\);/,
    replacement: "logger.optimization(`$1 $2 ($3 items)`);",
  },
  {
    pattern: /console\.log\('  (\\d+)\\. (\\w+)\\s+'\);/,
    replacement: "logger.optimization(`  $1. $2`);",
  },
  {
    pattern: /console\.log\('     Issue: (.*)'\);/,
    replacement: "logger.optimization(`     Issue: $1`);",
  },
  {
    pattern: /console\.log\('     Recommendation: (.*)'\);/,
    replacement: "logger.optimization(`     Recommendation: $1`);",
  },
  {
    pattern: /console\.log\('     Potential Savings: \\$([\\d,]+\\.\\d{2})'\);/,
    replacement: "logger.optimization(`     Potential Savings: $$$1`);",
  },
  {
    pattern: /console\.log\('     Implementation: (.*)'\);/,
    replacement: "logger.optimization(`     Implementation: $1`);",
  },
  {
    pattern: /console\.log\('────────────────────────────────────────────────────────────────────────────'\);/,
    replacement: "logger.optimization('-------------------------------');",
  },
  {
    pattern: /console\.log\('Total Potential Savings: \\$([\\d,]+\\.\\d{2}) per month'\);/,
    replacement: "logger.optimization(`Total Potential Savings: $$$1 per month`);",
  },
  {
    pattern: /console\.log\('📄 Recommendations saved to: (.*)'\);/,
    replacement: "logger.system(`Recommendations saved to: $1`);",
  },
  {
    pattern: /console\.log\('🔮 Forecasting costs\.\.\.'\);/,
    replacement: "logger.forecast('Forecasting costs');",
  },
  {
    pattern: /console\.log\('Cost Forecast'\);/,
    replacement: "// Forecast header",
  },
  {
    pattern: /console\.log\('Based on current daily cost: \\$([\\d,]+\\.\\d{2})'\);/,
    replacement: "logger.forecast(`Based on current daily cost: $$$1`);",
  },
  {
    pattern: /console\.log\('  (\\w+)\\s+\$: \\$([\\d,]+\\.\\d{2})\\.padStart\\(10\)(\\s*\\[(.*)\\])?'\);/,
    replacement: "logger.forecast(`  $1: $$$2$3`);",
  },
  {
    pattern: /console\.log\('Growth Scenarios:'\);/,
    replacement: "logger.forecast('Growth scenarios:');",
  },
  {
    pattern: /console\.log\('  ([\\d+-]+)% growth:  \\$([\\d,]+\\.\\d{2})\\.padStart\\(10\) per month'\);/,
    replacement: "logger.forecast(`  $1% growth:  $$$2 per month`);",
  },
  {
    pattern: /console\.log\('💳 Checking budget compliance\.\.\.'\);/,
    replacement: "logger.budget('Checking budget compliance');",
  },
  {
    pattern: /console\.log\('Budget Status'\);/,
    replacement: "// Budget status header",
  },
  {
    pattern: /console\.log\('Monthly Budget:      \\$([\\d,]+\\.\\d{2})'\);/,
    replacement: "logger.budget(`Monthly Budget:      $$$1`);",
  },
  {
    pattern: /console\.log\('Current Projection:  \\$([\\d,]+\\.\\d{2})'\);/,
    replacement: "logger.budget(`Current Projection:  $$$1`);",
  },
  {
    pattern: /console\.log\('Budget Utilization:  ([\\d,]+\\.\\d{1})%'\);/,
    replacement: "logger.budget(`Budget Utilization:  $1%`);",
  },
  {
    pattern: /console\.log\('Remaining:           \\$([\\d,]+\\.\\d{2})'\);/,
    replacement: "logger.budget(`Remaining:           $$$1`);",
  },
  {
    pattern: /console\.log\('Budget Breakdown:'\);/,
    replacement: "logger.budget('Budget breakdown:');",
  },
  {
    pattern: /console\.log\(\s*'  (🚨|⚠️|✅) [^']+: \$[^']+ \/ \$[^']+ \([^%]+%\)'\s*\);/,
    replacement: "logger.budget('$1 BUDGET: $$$3 / $$$4 ($5%)');",
  },
  {
    pattern: /console\.log\('🚨 CRITICAL: Budget exceeded! Immediate action required\.'\);/,
    replacement: "logger.budget('🚨 CRITICAL: Budget exceeded! Immediate action required.');",
  },
  {
    pattern: /console\.log\('⚠️  WARNING: Approaching budget limit. Monitor closely\.'\);/,
    replacement: "logger.budget('⚠️  WARNING: Approaching budget limit. Monitor closely.');",
  },
  {
    pattern: /console\.log\('✅ Budget status: Healthy'\);/,
    replacement: "logger.budget('✅ Budget status: Healthy');",
  },
  {
    pattern: /console\.log\('SuperInstance\\.AI - Enterprise Cost Management'\);/,
    replacement: "// Title header",
  },
  {
    pattern: /console\.log\('Command: (.*)'\);/,
    replacement: "logger.system(`Command: $1`);",
  },
  {
    pattern: /console\.log\('Environment: (.*)'\);/,
    replacement: "logger.system(`Environment: $1`);",
  },
  {
    pattern: /console\.error\(`Unknown command: (.*)`\);/,
    replacement: "logger.error('system', `Unknown command: $1`);",
  },
  {
    pattern: /console\.log\('Available commands:'\);/,
    replacement: "logger.system('Available commands:');",
  },
  {
    pattern: /console\.log\('(\\s+\\w+\\s+-.*)'\);/,
    replacement: "logger.system('$1');",
  },
  {
    pattern: /console\.log\('✅ Complete!'\);/,
    replacement: "logger.system('✅ Complete!');",
  },
  {
    pattern: /console\.error\('❌ Error: (.*)'\);/,
    replacement: "logger.error('system', `❌ Error: $1`);",
  },
  {
    pattern: /console\.debug\((.*)\);/,
    replacement: "logger.debug('system', $1);",
  },
  {
    pattern: /console\.warn\((.*)\);/,
    replacement: "logger.warn('system', $1);",
  },
  {
    pattern: /console\.error\((.*)\);/,
    replacement: "logger.error('system', $1);",
  },
];

// Apply all replacements
let modifiedContent = content;
let modified = false;

for (const { pattern, replacement } of replacements) {
  if (pattern.test(modifiedContent)) {
    modifiedContent = modifiedContent.replace(pattern, replacement);
    modified = true;
    console.log(`✅ Replaced: ${pattern}`);
  }
}

// Write the modified content back
if (modified) {
  writeFileSync(filePath, modifiedContent, 'utf8');
  console.log('\n🎉 Console logs successfully replaced with structured logger!');
} else {
  console.log('\nℹ️  No console.log statements found or all were already replaced.');
}

// Count remaining console statements
const remainingConsole = modifiedContent.match(/console\.(log|error|warn|debug)/g);
if (remainingConsole) {
  console.log(`\n⚠️  Found ${remainingConsole.length} console statements still remaining:`);
  console.log('These should be manually reviewed and replaced with appropriate logger calls.');
}