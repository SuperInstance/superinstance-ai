/**
 * Vitest Setup File
 *
 * Global setup for all tests
 */

// Set test environment variables
process.env.NODE_ENV = 'test';

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  // Log everything in test mode
  log: console.log,
  warn: console.warn,
  error: console.error,
};

// Add custom matchers if needed
declare global {
  namespace Vi {
    interface Matchers {}
  }
}
