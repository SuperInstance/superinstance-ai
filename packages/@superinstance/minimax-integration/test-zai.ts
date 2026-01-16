#!/usr/bin/env tsx
/**
 * Test z.ai Integration
 *
 * Run with: tsx test-zai.ts
 *
 * Make sure to set these environment variables first:
 * - MINIMAX_API_KEY (your z.ai API key)
 * - MINIMAX_BASE_URL (your z.ai base URL)
 * - PROVIDER=zai (optional, auto-detected from key format)
 */

import { createIntegration } from './src/index';

async function testZai() {
  console.log('🧪 Testing z.ai Integration...\n');

  // Check environment variables
  const apiKey = process.env.MINIMAX_API_KEY;
  const baseURL = process.env.MINIMAX_BASE_URL;
  const provider = process.env.PROVIDER;

  if (!apiKey) {
    console.error('❌ MINIMAX_API_KEY not set');
    console.log('\nPlease set your z.ai API key:');
    console.log('  export MINIMAX_API_KEY=your-key-here');
    process.exit(1);
  }

  console.log('📋 Configuration:');
  console.log(`  API Key: ${apiKey.substring(0, 10)}...`);
  console.log(`  Base URL: ${baseURL || '(default)'}`);
  console.log(`  Provider: ${provider || '(auto-detect)'}`);
  console.log();

  try {
    // Create integration
    console.log('🔌 Creating integration...');
    const integration = createIntegration(apiKey, 'glm-4', {
      provider: 'zai',
      baseURL: 'https://open.bigmodel.cn/api/paas/v4',
    });

    console.log('✅ Integration created\n');

    // Test simple chat
    console.log('💬 Testing chat completion...');
    const result = await integration.chat(
      [{ role: 'user', content: 'Say "Hello from z.ai!" in one sentence.' }],
      { temperature: 0.7 }
    );

    console.log('✅ Chat successful!\n');
    console.log('📝 Response:');
    console.log(`  ${result.data.content}\n`);

    console.log('📊 Usage:');
    console.log(`  Prompt tokens: ${result.usage.promptTokens}`);
    console.log(`  Completion tokens: ${result.usage.completionTokens}`);
    console.log(`  Total tokens: ${result.usage.totalTokens}\n`);

    console.log('💰 Cost Tracking:');
    console.log(`  z.ai cost: $${result.savings.minimaxCost.toFixed(6)}`);
    console.log(`  vs GPT-4o: $${result.savings.premiumCost.toFixed(6)}`);
    console.log(`  Savings: ${result.savings.savingsPercent.toFixed(1)}%\n`);

    console.log('🎉 All tests passed! z.ai is working correctly.\n');
  } catch (error) {
    console.error('❌ Test failed:');
    console.error(error);
    process.exit(1);
  }
}

testZai();
