/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/coverage/**',
        '**/dist/**',
        '**/build/**',
        '**/node_modules/**',
        '**/vite.config.ts',
        '**/.eslintrc.js',
        '**/jest.config.js',
        '**/jest.setup.js',
        '**/playwright.config.js',
      ],
      thresholds: {
        global: {
          branches: 85,
          functions: 85,
          lines: 85,
          statements: 85,
        },
        // Higher thresholds for critical services
        perFile: {
          branches: 90,
          functions: 90,
          lines: 90,
          statements: 90,
        },
        // Lower thresholds for external integration files
        100: [
          'backend/workers/memory/src/**/*.ts',
          'backend/workers/slm-swarm/src/**/*.ts',
          'backend/workers/agent-director/src/**/*.ts',
          'backend/workers/asset-generation/src/**/*.ts',
          'backend/workers/voice-pipeline/src/**/*.ts',
          'backend/workers/tracing/src/**/*.ts',
          'backend/workers/langgraph/src/**/*.ts',
          'backend/workers/preference-learning/src/**/*.ts',
          'packages/character-sdk/src/**/*.ts',
          'packages/tool-stdlib/src/**/*.ts',
          'packages/design-tokens/src/**/*.ts',
          'packages/ui-components/src/**/*.tsx',
          'packages/animation/src/**/*.ts',
          'packages/juice/src/**/*.ts',
        ],
        50: [
          'backend/workers/godot-integration/src/**/*.ts',
          'backend/workers/mcp-server/src/**/*.ts',
          'backend/workers/community-marketplace/src/**/*.ts',
          'backend/workers/playtesting-agents/src/**/*.ts',
          'backend/workers/escalation/src/**/*.ts',
          'backend/workers/session/src/**/*.ts',
          'backend/workers/cache-optimizer/src/**/*.ts',
          'backend/workers/lora-training/src/**/*.ts',
        ],
      },
    },
    setupFiles: ['./test/setup.ts'],
    globals: true,
    include: [
      '**/*.{test,spec}.{js,ts,jsx,tsx}',
      'tests/**/*.{test,spec}.{js,ts,jsx,tsx}',
    ],
    exclude: [
      'node_modules/',
      '**/node_modules/**',
      'dist/',
      '**/dist/**',
      'build/',
      '**/build/**',
      'coverage/',
      '**/coverage/**',
    ],
  },
  resolve: {
    alias: {
      '@superinstance/character-sdk': '/home/eileen/projects/cognitivemill/packages/character-sdk/src',
      '@superinstance/tool-stdlib': '/home/eileen/projects/cognitivemill/packages/tool-stdlib/src',
      '@superinstance/design-tokens': '/home/eileen/projects/cognitivemill/packages/design-tokens/src',
      '@superinstance/ui-components': '/home/eileen/projects/cognitivemill/packages/ui-components/src',
      '@superinstance/animation': '/home/eileen/projects/cognitivemill/packages/animation/src',
      '@superinstance/juice': '/home/eileen/projects/cognitivemill/packages/juice/src',
      '@superinstance/holos-toolkit': '/home/eileen/projects/cognitivemill/packages/holos-toolkit/src',
      'backend/workers': '/home/eileen/projects/cognitivemill/backend/workers',
    },
  },
});
