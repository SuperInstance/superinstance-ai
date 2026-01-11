# SuperInstance.AI E2E Tests

Comprehensive end-to-end test suite for the SuperInstance.AI platform using Playwright.

## Table of Contents

- [Overview](#overview)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Running Tests](#running-tests)
- [Test Organization](#test-organization)
- [Page Object Model](#page-object-model)
- [Test Utilities](#test-utilities)
- [API Mocking](#api-mocking)
- [Writing Tests](#writing-tests)
- [CI/CD Integration](#cicd-integration)
- [Best Practices](#best-practices)

## Overview

This E2E test suite provides comprehensive coverage of the SuperInstance.AI platform, including:

- **Cognitive Mill** - Learning flow, visualizations, and quizzes
- **Agent System** - Creation, training, and breeding
- **Bazaar** - Marketplace browsing, installation, and publishing
- **Settings** - Configuration, model router, and API keys
- **Authentication** - Login, logout, and session management
- **Cross-Product** - Memory transfer and cross-session persistence
- **Mobile** - Responsive design and touch interactions

## Project Structure

```
apps/e2e-tests/
├── playwright.config.ts       # Playwright configuration
├── tsconfig.json              # TypeScript configuration
├── package.json               # Dependencies and scripts
├── global-setup.ts            # Global test setup
├── global-teardown.ts         # Global test teardown
├── tests/
│   ├── cognitive-mill/
│   │   ├── learning.spec.ts       # Learning flow tests
│   │   ├── visualization.spec.ts  # Visualization tests
│   │   └── quiz.spec.ts           # Quiz completion tests
│   ├── agents/
│   │   ├── creation.spec.ts       # Agent creation tests
│   │   ├── training.spec.ts       # Agent training tests
│   │   └── breeding.spec.ts       # Breeding tests
│   ├── bazaar/
│   │   ├── browse.spec.ts         # Marketplace browsing
│   │   ├── search.spec.ts         # Search functionality
│   │   ├── install.spec.ts        # Content installation
│   │   └── publish.spec.ts        # Publishing tests
│   ├── settings/
│   │   ├── config.spec.ts         # Settings configuration
│   │   └── model-router.spec.ts   # Model router setup
│   ├── auth/
│   │   ├── login.spec.ts          # Login tests
│   │   └── logout.spec.ts         # Logout tests
│   ├── cross-product/
│   │   └── memory-transfer.spec.ts # Cross-product tests
│   └── mobile/
│       └── mobile.spec.ts         # Mobile-specific tests
├── pages/
│   ├── CognitiveMillPage.ts   # Cognitive Mill page object
│   ├── AgentsPage.ts          # Agents page object
│   ├── BazaarPage.ts          # Bazaar page object
│   ├── SettingsPage.ts        # Settings page object
│   └── AuthPage.ts            # Auth page object
├── utils/
│   ├── test-helpers.ts        # Test helper functions
│   └── api-mocks.ts           # API mocking utilities
└── fixtures/
    └── test-users.ts          # Test user fixtures
```

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm or pnpm
- Chrome, Firefox, or Safari (for local testing)

### Installation

```bash
# Install dependencies
pnpm install

# Install Playwright browsers
pnpm install:browsers
```

### Environment Variables

Create a `.env` file in the e2e-tests directory:

```bash
# Base URL for testing
BASE_URL=http://localhost:3000

# Test environment
TEST_ENV=local
```

## Running Tests

### Basic Commands

```bash
# Run all tests
pnpm test

# Run tests in headed mode
pnpm test:headed

# Run tests with UI
pnpm test:ui

# Debug tests
pnpm test:debug

# Run specific browser
pnpm test:chromium
pnpm test:firefox
pnpm test:webkit

# Run mobile tests
pnpm test:mobile
```

### Filtered Tests

```bash
# Run smoke tests only
pnpm test:smoke

# Run regression tests only
pnpm test:regression

# Run visual regression tests
pnpm test:visual

# Run accessibility tests
pnpm test:a11y
```

### Tag Filtering

```bash
# Run tests with specific tag
npx playwright test --grep @smoke

# Run tests matching pattern
npx playwright test --grep "Cognitive Mill"

# Run tests excluding pattern
npx playwright test --grep-invert @flaky
```

## Test Organization

### Test Tags

Tests are organized with tags for easy filtering:

- `@smoke` - Critical smoke tests
- `@regression` - Regression tests
- `@visual` - Visual regression tests
- `@a11y` - Accessibility tests
- `@mobile` - Mobile-specific tests

### Test Structure

Each test file follows this structure:

```typescript
import { test, expect } from '@playwright/test';
import { PageName } from '../../pages/PageName';
import { helperFunction } from '../../utils/test-helpers';

test.describe('Feature Name', () => {
  test.beforeEach(async ({ page }) => {
    // Setup before each test
    await helperFunction(page);
  });

  test('should do something @smoke', async ({ page }) => {
    // Test implementation
  });

  test.describe('Sub-feature', () => {
    // Nested test groups
  });
});
```

## Page Object Model

The Page Object Model (POM) pattern encapsulates page interactions:

```typescript
import { Page, Locator, expect } from '@playwright/test';

export class ExamplePage {
  readonly page: Page;
  readonly element: Locator;

  constructor(page: Page) {
    this.page = page;
    this.element = page.locator('[data-testid="element"]');
  }

  async goto(): Promise<void> {
    await this.page.goto('/path');
  }

  async clickElement(): Promise<void> {
    await this.element.click();
  }
}
```

### Available Page Objects

- `CognitiveMillPage` - `/learn/cognitive-mill`
- `AgentsPage` - `/agents`
- `BazaarPage` - `/bazaar`
- `SettingsPage` - `/settings`
- `AuthPage` - `/auth/login`

## Test Utilities

Helper functions in `utils/test-helpers.ts`:

### Authentication

```typescript
import { loginAsTestUser, loginAsAdmin } from '../../utils/test-helpers';

// Login as regular test user
await loginAsTestUser(page);

// Login as admin user
await loginAsAdmin(page);
```

### Navigation

```typescript
import { navigateToCognitiveMill } from '../../utils/test-helpers';

// Navigate to specific page
await navigateToCognitiveMill(page);
```

### Waits

```typescript
import { waitForLoading, waitForStable } from '../../utils/test-helpers';

// Wait for loading to complete
await waitForLoading(page);

// Wait for element to stabilize
await waitForStable(element);
```

## API Mocking

The `utils/api-mocks.ts` file provides comprehensive API mocking:

```typescript
import { setupApiMocks } from '../../utils/api-mocks';

// Setup all API mocks
const mocks = await setupApiMocks(page);

// Authenticate as specific user
await mocks.authenticateAs(testUser);
```

### Mock Data

Pre-configured mock data includes:
- Mock users (student, instructor, admin)
- Mock lessons
- Mock agents
- Mock assets (Bazaar)
- Mock memories

### Custom Mocking

```typescript
// Mock specific endpoint
await page.route('**/api/endpoint', async (route) => {
  route.fulfill({
    status: 200,
    body: JSON.stringify({ data: 'mocked' }),
  });
});
```

## Writing Tests

### Basic Test

```typescript
import { test, expect } from '@playwright/test';

test('should display welcome message', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Welcome');
});
```

### Using Page Objects

```typescript
import { test, expect } from '@playwright/test';
import { CognitiveMillPage } from '../../pages/CognitiveMillPage';

test('complete lesson', async ({ page }) => {
  const cognitiveMill = new CognitiveMillPage(page);
  await cognitiveMill.goto();
  await cognitiveMill.startLesson('lesson-id');
  await cognitiveMill.completeLesson();
});
```

### With Fixtures

```typescript
import { test, expect } from '@playwright/test';
import { studentUser } from '../../fixtures/test-users';

test('student can access lessons', async ({ page, studentUser }) => {
  await login(page, studentUser.email, studentUser.password);
  // Test implementation
});
```

### Visual Regression

```typescript
test('should match screenshot @visual', async ({ page }) => {
  await page.goto('/path');
  await expect(page).toHaveScreenshot('name.png', {
    maxDiffPixels: 500,
  });
});
```

### Accessibility Tests

```typescript
test('should be accessible @a11y', async ({ page }) => {
  await page.goto('/path');
  await checkAccessibility(page);
});
```

## CI/CD Integration

### GitHub Actions

```yaml
name: E2E Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      - run: pnpm install
      - run: pnpm install:browsers
      - run: pnpm test
      - uses: actions/upload-artifact@v3
        if: failure()
        with:
          name: test-results
          path: test-results/
```

### Docker

```dockerfile
FROM mcr.microsoft.com/playwright:v1.48.0-jammy

WORKDIR /app
COPY package*.json ./
RUN pnpm install
RUN pnpm install:browsers

COPY . .

CMD ["pnpm", "test"]
```

## Best Practices

### Test Data

1. **Use fixtures** - Define reusable test data in `fixtures/`
2. **Clean up** - Clean up created data after tests
3. **Isolation** - Each test should be independent

### Selectors

1. **Use data-testid** - Prefer `data-testid` attributes
2. **Avoid CSS selectors** - They can break with design changes
3. **Accessible selectors** - Use aria labels when possible

```typescript
// Good
await page.click('[data-testid="submit-button"]');

// Bad
await page.click('button.btn-primary');
```

### Waits

1. **Use explicit waits** - Avoid arbitrary timeouts
2. **Wait for state** - Wait for specific conditions

```typescript
// Good
await expect(page.locator('[data-testid="success"]')).toBeVisible();

// Bad
await page.waitForTimeout(5000);
```

### Assertions

1. **Be specific** - Assert exact values when possible
2. **Use Playwright assertions** - Leverage built-in matchers

```typescript
// Good
await expect(page).toHaveURL('/dashboard');
await expect(page.locator('[data-testid="count"]')).toHaveText('5');

// Bad
expect(page.url()).toContain('dashboard');
```

### Error Handling

1. **Report clearly** - Use descriptive test names
2. **Screenshot on failure** - Automatically captured by Playwright
3. **Retry flaky tests** - Configure retries for unstable tests

## Troubleshooting

### Tests Timeout

```bash
# Increase timeout
npx playwright test --timeout=60000
```

### Browser Not Found

```bash
# Install browsers
pnpm install:browsers
```

### Port Already in Use

```bash
# Skip web server
BASE_URL=http://staging.example.com npx playwright test --skip-web-server
```

## Contributing

When adding new tests:

1. Follow existing patterns and structure
2. Use appropriate test tags
3. Include page object methods for new interactions
4. Update this README with new test suites
5. Ensure accessibility tests cover new features

## License

MIT
