import { FullConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';

/**
 * Global setup for E2E tests
 *
 * This runs once before all tests and handles:
 * - Creating test directories
 * - Setting up test data
 * - Initializing test environment
 */
async function globalSetup(config: FullConfig) {
  const testResultsDir = path.join(process.cwd(), 'test-results');

  // Create test results directory if it doesn't exist
  if (!fs.existsSync(testResultsDir)) {
    fs.mkdirSync(testResultsDir, { recursive: true });
  }

  // Create screenshots directory
  const screenshotsDir = path.join(testResultsDir, 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  // Create traces directory
  const tracesDir = path.join(testResultsDir, 'traces');
  if (!fs.existsSync(tracesDir)) {
    fs.mkdirSync(tracesDir, { recursive: true });
  }

  // Create videos directory
  const videosDir = path.join(testResultsDir, 'videos');
  if (!fs.existsSync(videosDir)) {
    fs.mkdirSync(videosDir, { recursive: true });
  }

  // Create downloads directory
  const downloadsDir = path.join(testResultsDir, 'downloads');
  if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
  }

  // Log environment info
  console.log('='.repeat(60));
  console.log('E2E Test Environment Setup');
  console.log('='.repeat(60));
  console.log(`Base URL: ${process.env.BASE_URL || 'http://localhost:3000'}`);
  console.log(`Test Environment: ${process.env.TEST_ENV || 'local'}`);
  console.log(`CI Environment: ${process.env.CI ? 'Yes' : 'No'}`);
  console.log(`Browser: ${config.projects?.map(p => p.name).join(', ') || 'default'}`);
  console.log('='.repeat(60));

  // Initialize test database or services if needed
  await initializeTestServices();
}

/**
 * Initialize test services
 * This could include:
 * - Seeding test database
 * - Setting up mock APIs
 * - Initializing test fixtures
 */
async function initializeTestServices(): Promise<void> {
  // Add any initialization logic here
  console.log('Test services initialized');

  // Example: Seed test database
  // await seedTestDatabase();

  // Example: Initialize mock API server
  // await startMockServer();
}

export default globalSetup;
