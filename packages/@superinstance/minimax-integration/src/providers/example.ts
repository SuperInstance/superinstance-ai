/**
 * Z.AI Provider Example
 *
 * This example demonstrates how to use the Z.AI provider
 * as a drop-in replacement for MiniMax.
 */

import { ZAIClient, createZAIClient, getZAIClient } from './zai-provider';
import type { ChatMessage } from '../types';

async function main() {
  // Example 1: Basic usage
  console.log('=== Example 1: Basic Chat Completion ===\n');

  const client1 = new ZAIClient({
    apiKey: process.env.ZAI_API_KEY || 'your-api-key-here',
    model: 'glm-4.5-air',
  });

  const messages: ChatMessage[] = [
    { role: 'user', content: 'What is SuperInstance.AI?' },
  ];

  try {
    const response = await client1.chatCompletion(messages);

    console.log('Response:', response.content);
    console.log('Tokens:', response.usage.totalTokens);
    console.log('Cost:', `$${response.usage.estimatedCost.toFixed(6)}`);
    console.log('Savings:', `${response.savings?.savingsPercent.toFixed(1)}% vs GPT-4o`);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
  }

  // Example 2: Streaming
  console.log('\n=== Example 2: Streaming Response ===\n');

  const client2 = createZAIClient({
    apiKey: process.env.ZAI_API_KEY || 'your-api-key-here',
    model: 'glm-4.5-air',
  });

  console.log('Streaming: ');
  try {
    const streamResponse = await client2.chatCompletionStream(
      [{ role: 'user', content: 'Count from 1 to 10' }],
      {},
      (chunk) => process.stdout.write(chunk)
    );

    console.log('\n\nTotal tokens:', streamResponse.usage.totalTokens);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
  }

  // Example 3: Model comparison
  console.log('\n=== Example 3: Model Information ===\n');

  const models = ['glm-4-plus', 'glm-4.5-air', 'glm-4-flash'] as const;

  for (const model of models) {
    const client = new ZAIClient({
      apiKey: process.env.ZAI_API_KEY || 'your-api-key-here',
      model,
    });

    const info = client.getModelInfo();
    console.log(`\n${info.displayName}:`);
    console.log(`  Context: ${info.contextWindow.toLocaleString()} tokens`);
    console.log(`  Input: $${info.pricing.inputCostPerMillion}/M`);
    console.log(`  Output: $${info.pricing.outputCostPerMillion}/M`);
    console.log(`  Streaming: ${info.features.streaming ? '✅' : '❌'}`);
    console.log(`  Vision: ${info.features.vision ? '✅' : '❌'}`);
  }

  // Example 4: Cost tracking
  console.log('\n=== Example 4: Cost Tracking ===\n');

  const client4 = new ZAIClient({
    apiKey: process.env.ZAI_API_KEY || 'your-api-key-here',
    model: 'glm-4.5-air',
  });

  // Simulate multiple requests
  const testMessages = [
    'What is AI?',
    'Explain TypeScript',
    'Best practices for coding',
  ];

  for (const msg of testMessages) {
    try {
      await client4.chatCompletion([{ role: 'user', content: msg }]);
    } catch (error) {
      // Ignore errors in demo
    }
  }

  const totalCost = client4.getTotalCost();
  console.log(`Total requests: ${totalCost.totalRequests}`);
  console.log(`Total tokens: ${totalCost.totalTokens.toLocaleString()}`);
  console.log(`Total cost: $${totalCost.totalCost.toFixed(4)}`);
  console.log(`Avg cost/request: $${totalCost.averageCostPerRequest.toFixed(6)}`);
  console.log(`Avg tokens/request: ${Math.round(totalCost.averageTokensPerRequest)}`);

  // Example 5: Environment variable client
  console.log('\n=== Example 5: Environment Variable Client ===\n');

  try {
    const envClient = getZAIClient(); // Reads ZAI_API_KEY from env
    console.log('Model:', envClient.getModelInfo().model);
    console.log('Use set ZAI_API_KEY=your-key to test this example');
  } catch (error) {
    console.log('Note: Set ZAI_API_KEY environment variable to use getZAIClient()');
  }

  console.log('\n=== Examples Complete ===\n');
}

// Run examples if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { main };
