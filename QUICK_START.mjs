#!/usr/bin/env node

/**
 * SuperInstance.AI - Quick Start Script
 *
 * This script helps you quickly get started after a restart
 * by checking the current status and providing next steps
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync, existsSync, readdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 SuperInstance.AI - Quick Start Check');
console.log('='.repeat(50));

// Check if we're in the right directory
if (!existsSync('CLAUDE.md')) {
  console.log('❌ Error: Please run this script from the cognitivemill directory');
  process.exit(1);
}

console.log('✅ Project directory confirmed');

// Check project structure
try {
  const files = readdirSync('.');
  const importantFiles = ['CLAUDE.md', 'package.json', 'README.md'];
  const foundFiles = importantFiles.filter(file => files.includes(file));

  console.log(`📁 Found ${foundFiles.length}/${importantFiles.length} key files`);
  foundFiles.forEach(file => console.log(`   ✅ ${file}`));
} catch (error) {
  console.log('⚠️  Could not check project structure');
}

// Check CLAUDE.md status
try {
  const claudeContent = readFileSync('CLAUDE.md', 'utf8');
  const latestUpdate = claudeContent.match(/Last Updated: (.+)/)?.[1] || 'Unknown';
  console.log(`📊 Project status: ${latestUpdate}`);

  // Check for MiniMax integration status
  if (claudeContent.includes('MiniMax Integration Complete')) {
    console.log('✅ MiniMax integration is complete');
  }

  // Check current priority
  if (claudeContent.includes('Edge-Native Architecture Transformation')) {
    console.log('🎯 Current priority: Edge-Native Transformation');
  }
} catch (error) {
  console.log('⚠️  Could not read CLAUDE.md');
}

// Check if MiniMax integration exists
const minimaxPath = join(__dirname, 'packages/@superinstance/minimax-integration');
if (existsSync(minimaxPath)) {
  console.log('✅ MiniMax integration package exists');

  // Check MiniMax test files
  const minimaxFiles = readdirSync(minimaxPath);
  const testFiles = minimaxFiles.filter(file => file.startsWith('test-') && file.endsWith('.mjs'));
  console.log(`🧪 Found ${testFiles.length} test files`);
  testFiles.forEach(file => console.log(`   📝 ${file}`));

  // Check test summary
  const testSummaryPath = join(minimaxPath, 'TEST_SUMMARY.md');
  if (existsSync(testSummaryPath)) {
    console.log('✅ Test summary available');
  }
} else {
  console.log('❌ MiniMax integration package not found');
}

// Check if package.json exists for dependencies
if (existsSync('package.json')) {
  try {
    const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
    console.log('📦 Dependencies configured');
    if (packageJson.dependencies) {
      console.log(`   ${Object.keys(packageJson.dependencies).length} packages listed`);
    }
  } catch (error) {
    console.log('⚠️  Could not read package.json');
  }
}

// Provide next steps
console.log('\n🎯 Next Steps After Restart:');
console.log('='.repeat(30));

console.log('1. 📖 Read Current Status:');
console.log('   cat CLAUDE.md | head -100');

console.log('\n2. 🧪 Test MiniMax Integration:');
console.log('   cd packages/@superinstance/minimax-integration');
console.log('   node test-basic.mjs');

console.log('\n3. 🚀 Start Development:');
console.log('   pnpm dev');

console.log('\n4. 📚 Check Wave 2 Roadmap:');
console.log('   cat docs/WAVE2_INTEGRATION_ROADMAP.md');

console.log('\n5. 👥 Review Agent Assignments:');
console.log('   grep -A 20 "Current Round Status" CLAUDE.md');

console.log('\n6. 🔧 Environment Setup:');
console.log('   pnpm install');
console.log('   cd apps/theia-ide && yarn install');

// Check environment for MiniMax API key
const apiKey = process.env.MINIMAX_API_KEY;
if (apiKey) {
  console.log('\n🔑 MiniMax API key is set');
  console.log('You can run live tests:');
  console.log('   cd packages/@superinstance/minimax-integration');
  console.log('   node test-live.mjs');
} else {
  console.log('\n⚠️  MINIMAX_API_KEY not set');
  console.log('Set it to enable live API tests:');
  console.log('   export MINIMAX_API_KEY="your-api-key-here"');
}

console.log('\n🎉 Quick start complete! Happy coding!');
console.log('📋 Remember: "Check git, read CLAUDE, test basic, continue work."');