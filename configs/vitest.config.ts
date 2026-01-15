import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./configs/test-setup.ts'],
    include: ['**/*.test.{js,ts,jsx,tsx}', '**/*.spec.{js,ts,jsx,tsx}'],
    exclude: ['node_modules', 'dist', 'coverage', '**/*.d.ts'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: [
        'node_modules/',
        'configs/',
        '**/*.d.ts',
        '**/*.config.ts',
        '**/index.ts',
        '**/*.test.{ts,tsx}',
        '**/*.spec.{ts,tsx}'
      ]
    },
    onConsoleLog(log, type) {
      if (type === 'warn') {
        console.log(`[Vitest] Console warn: ${log}`);
      }
      return true;
    }
  },
  resolve: {
    alias: {
      '@superinstance/shared': resolve(__dirname, '../packages/shared/src'),
      '@superinstance/security': resolve(__dirname, '../packages/security/src'),
      '@superinstance/character-sdk': resolve(__dirname, '../packages/character-sdk/src'),
      '@superinstance/ui-components': resolve(__dirname, '../packages/ui-components/src'),
      '@superinstance/design-tokens': resolve(__dirname, '../packages/design-tokens/src')
    }
  },
  css: {
    modules: {
      localsConvention: 'camelCase'
    }
  }
});