# SuperInstance.AI - Testing Standards

**Version**: 1.0
**Last Updated**: 2026-01-11
**Status**: Active
**Enforced**: Yes

---

## Overview

This document defines the mandatory testing standards for all SuperInstance.AI code. These standards ensure consistent quality across the codebase and align with industry best practices from Google, Meta, and Microsoft.

---

## Table of Contents

1. [General Principles](#general-principles)
2. [Unit Testing Standards](#unit-testing-standards)
3. [Integration Testing Standards](#integration-testing-standards)
4. [E2E Testing Standards](#e2e-testing-standards)
5. [Test Naming Conventions](#test-naming-conventions)
6. [Test Structure Guidelines](#test-structure-guidelines)
7. [Assertion Best Practices](#assertion-best-practices)
8. [Mock and Fixture Standards](#mock-and-fixture-standards)
9. [CI/CD Integration Requirements](#cicd-integration-requirements)
10. [Code Review Checklist](#code-review-checklist)

---

## General Principles

### The Testing Golden Rules

1. **Tests are code** - Maintain the same quality standards as production code
2. **Fast feedback** - Unit tests must run in milliseconds, integration tests in seconds
3. **Isolation** - Each test must be independent and order-independent
4. **Repeatability** - Tests must produce the same result on every run
5. **Clarity** - A failing test should immediately indicate what broke

### Quality Gates

| Gate | Requirement | Enforcement |
|------|-------------|-------------|
| Pre-commit | Format + lint check | Git hook |
| Pre-merge | Unit tests pass | CI required |
| Pre-merge | Coverage threshold met | CI required |
| Pre-deploy | Integration tests pass | Manual approval |
| Production | E2E smoke tests pass | Automated |

---

## Unit Testing Standards

### Coverage Requirements

| Code Type | Minimum Coverage | Target Coverage |
|-----------|------------------|-----------------|
| Business Logic | 80% | 90% |
| Utilities/Helpers | 90% | 95% |
| API Handlers | 70% | 85% |
| Worker Logic | 75% | 85% |
| UI Components | 60% | 75% |
| Types/Interfaces | 50% | 70% |

### What to Unit Test

**Always Test:**
- Pure functions (same input = same output)
- Business logic and validation
- State transformations
- Error handling and edge cases
- Data transformations

**Never Unit Test:**
- External dependencies (use mocks)
- Third-party libraries (trust them)
- UI rendering alone (use component/integration tests)

### Unit Test Template

```typescript
/**
 * Unit tests for [Component/Function]
 *
 * @testsuite [Component Name]
 * @coverage [Current]%
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { functionToTest } from './module';

describe('functionToTest', () => {
  // Arrange: Set up test data
  beforeEach(() => {
    // Initialize test state
  });

  afterEach(() => {
    // Clean up test state
  });

  describe('happy path', () => {
    it('should return expected result for valid input', () => {
      // Arrange
      const input = { /* test data */ };

      // Act
      const result = functionToTest(input);

      // Assert
      expect(result).toEqual({ /* expected */ });
    });
  });

  describe('edge cases', () => {
    it('should handle empty input', () => {
      expect(functionToTest(null)).toEqual({ /* default */ });
    });

    it('should handle maximum valid input', () => {
      const maxInput = createMaxInput();
      expect(functionToTest(maxInput)).not.toThrow();
    });
  });

  describe('error cases', () => {
    it('should throw validation error for invalid input', () => {
      expect(() => functionToTest(invalidInput))
        .toThrow(ValidationError);
    });
  });
});
```

### Unit Test Best Practices

1. **AAA Pattern** - Always use Arrange-Act-Assert structure
2. **One Assertion Per Test** - Tests should verify one behavior
3. **Descriptive Names** - Test names should read like requirements
4. **No Logic in Tests** - Tests should be simple and linear
5. **Test Boundaries** - Test min, max, and zero values

---

## Integration Testing Standards

### Scope Definition

Integration tests verify:
- Worker-to-worker communication
- API contracts
- Database operations
- External service integration (mocked)
- Stateful workflows

### Integration Test Template

```typescript
/**
 * Integration tests for [System]
 *
 * @testsuite [System Name] Integration
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createMockEnv, generateTestId } from '@helpers/fixtures';

describe('[System] Integration', () => {
  let env: IntegrationTestEnv;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    // Setup: Initialize test environment
    env = createMockEnv();
    cleanup = await setupTestData(env);
  });

  afterAll(async () => {
    // Teardown: Clean up test data
    await cleanup();
  });

  describe('API contract', () => {
    it('should conform to OpenAPI spec', async () => {
      const response = await client.callEndpoint({
        method: 'POST',
        path: '/api/resource',
        body: validRequest,
      });

      expect(response.status).toBe(200);
      expect(response.data).toMatchSchema(apiSchema);
    });
  });

  describe('workflow integration', () => {
    it('should complete multi-step workflow', async () => {
      // Step 1: Create resource
      const created = await workflow.createResource(data);
      expect(created.id).toBeDefined();

      // Step 2: Process resource
      const processed = await workflow.processResource(created.id);
      expect(processed.status).toBe('completed');

      // Step 3: Verify result
      const result = await workflow.getResult(created.id);
      expect(result).toMatchObject(expectedResult);
    });
  });

  describe('error handling', () => {
    it('should handle worker failure gracefully', async () => {
      // Simulate worker failure
      env.WORKERS.downstream.failNext = true;

      const response = await client.callEndpoint(endpoint);

      expect(response.status).toBe(503);
      expect(response.data.retryAfter).toBeDefined();
    });
  });
});
```

### Integration Test Requirements

1. **Isolated Test Data** - Each test uses unique data
2. **Cleanup** - Always clean up created resources
3. **Realistic Mocks** - Mocks should mirror production behavior
4. **Timeout Handling** - All async operations must timeout
5. **Idempotency** - Tests can be safely re-run

---

## E2E Testing Standards

### Scope Definition

E2E tests verify:
- Complete user workflows
- Cross-system integration
- UI interactions
- Data persistence across requests
- Real browser behavior

### E2E Test Template

```typescript
/**
 * E2E tests for [Feature]
 *
 * @testsuite [Feature] E2E
 */

import { test, expect } from '@playwright/test';
import { FeaturePage } from '../../pages/FeaturePage';
import { loginAsTestUser } from '../../utils/test-helpers';

test.describe('[Feature] E2E', () => {
  let featurePage: FeaturePage;

  test.beforeEach(async ({ page }) => {
    featurePage = new FeaturePage(page);
    await loginAsTestUser(page);
  });

  test('should complete full user workflow @smoke', async ({ page }) => {
    // Navigate to feature
    await featurePage.goto();
    await expect(featurePage.container).toBeVisible();

    // Perform action
    await featurePage.performAction();
    await expect(featurePage.successMessage).toBeVisible();

    // Verify persistence
    await page.reload();
    await expect(featurePage.result).toContainText(expected);
  });

  test('should handle errors gracefully @regression', async ({ page }) => {
    await featurePage.goto();

    // Trigger error condition
    await featurePage.triggerError();

    // Verify error UI
    await expect(featurePage.errorMessage).toBeVisible();
    await expect(featurePage.errorMessage).toContainText(helpful);
  });
});
```

### E2E Test Requirements

1. **Page Objects** - Use POM for all page interactions
2. **Data Attributes** - Select via `data-testid` attributes
3. **Wait Strategies** - Use explicit waits, never `timeout()`
4. **Cleanup** - Clean up test data via API
5. **Parallel Safe** - Tests must run in parallel

### E2E Test Categories

| Tag | Purpose | Count Target |
|-----|---------|--------------|
| @smoke | Critical path validation | 20-30 |
| @regression | Feature coverage | 100-200 |
| @visual | Visual regression | 50-100 |
| @a11y | Accessibility | All major pages |
| @mobile | Mobile responsive | Key workflows |

---

## Test Naming Conventions

### File Naming

| Test Type | Pattern | Example |
|-----------|---------|---------|
| Unit | `[name].test.ts` | `session-manager.test.ts` |
| Integration | `[name].spec.ts` | `session-workflow.spec.ts` |
| E2E | `[feature].spec.ts` | `learning-flow.spec.ts` |
| Visual | `[feature].visual.spec.ts` | `dashboard.visual.spec.ts` |
| Performance | `[feature].bench.ts` | `worker-latency.bench.ts` |

### Test Naming

Follow the pattern: `should [expected outcome] when [condition/context]`

```typescript
// Good
it('should return session data when session exists', () => {});
it('should throw NotFound when session ID is invalid', () => {});
it('should create new session when no active session exists', () => {});

// Bad
it('test session', () => {});
it('works', () => {});
it('returns correctly', () => {});
```

### Describe Block Naming

```typescript
// Good: Descriptive hierarchy
describe('SessionManager', () => {
  describe('createSession', () => {
    describe('with valid input', () => {
      it('should create session with unique ID');
    });
    describe('with invalid input', () => {
      it('should throw ValidationError');
    });
  });
});

// Bad: Flat structure
describe('SessionManager', () => {
  it('should create session');
  it('should throw error');
  it('should get session');
});
```

---

## Test Structure Guidelines

### The AAA Pattern

Every test should follow the Arrange-Act-Assert pattern:

```typescript
it('should calculate correct total with discount', () => {
  // ARRANGE - Set up test data
  const cart = new Cart();
  cart.addItem({ price: 100, quantity: 2 });
  const discount = { type: 'percent', value: 10 };

  // ACT - Execute the function
  const total = cart.calculateTotal(discount);

  // ASSERT - Verify the result
  expect(total).toBe(180);
});
```

### Given-When-Then (BDD Style)

For complex workflows, use BDD-style structure:

```typescript
describe('Order processing', () => {
  it('should ship order when payment confirmed', async () => {
    // GIVEN
    const order = await createTestOrder();
    await order.confirm();

    // WHEN
    await order.processPayment();
    const result = await order.checkStatus();

    // THEN
    expect(result.status).toBe('shipped');
    expect(result.trackingNumber).toBeDefined();
  });
});
```

### Test Isolation Rules

1. **No shared state** between tests
2. **Independent execution** - any test can run alone
3. **Clean up** in `afterEach` or `afterAll`
4. **Unique identifiers** for all created resources

---

## Assertion Best Practices

### Use Specific Matchers

```typescript
// Good: Specific matcher
expect(value).toBe(42);
expect(array).toHaveLength(5);
expect(obj).toHaveProperty('name', 'test');
expect(fn).toThrow(ValidationError);

// Bad: Generic matcher
expect(value == 42).toBe(true);
expect(array.length == 5).toBe(true);
expect(obj.name == 'test').toBe(true);
```

### Assert One Behavior Per Test

```typescript
// Good: Single behavior
it('should return 404 for non-existent resource', async () => {
  const response = await client.get('/api/missing');
  expect(response.status).toBe(404);
});

// Bad: Multiple behaviors
it('should handle errors', async () => {
  expect(await client.get('/missing')).toHaveStatus(404);
  expect(await client.post('/bad')).toHaveStatus(400);
  expect(await client.put('/invalid')).toHaveStatus(422);
});
```

### Use Custom Matchers

```typescript
// Extend Vitest/Playwright with domain-specific matchers
import { expect } from 'vitest';

interface CustomMatchers {
  toBeValidSession(): void;
  toHaveCompletedPhase(phase: string): void;
}

expect.extend<CustomMatchers>({
  toBeValidSession(received) {
    const pass = isValidSession(received);
    return {
      pass,
      message: () => pass
        ? `Expected ${received} NOT to be a valid session`
        : `Expected ${received} to be a valid session`,
    };
  },
});

// Usage
it('should create valid session', () => {
  const session = createSession();
  expect(session).toBeValidSession();
});
```

---

## Mock and Fixture Standards

### Mock Principles

1. **Mock interfaces, not implementations**
2. **Return realistic values**
3. **Verify important interactions**
4. **Don't over-mock**

### Fixture Organization

```typescript
// fixtures/test-data.ts
export const testFixtures = {
  users: {
    student: {
      id: 'test-student-1',
      role: 'student',
      email: 'student@test.local',
    },
    instructor: {
      id: 'test-instructor-1',
      role: 'instructor',
      email: 'instructor@test.local',
    },
  },
  sessions: {
    active: {
      id: 'test-session-1',
      status: 'active',
      phase: 'cognitive-mill',
    },
  },
};

// Helper function
export function createTestUser(overrides?: Partial<User>): User {
  return {
    ...testFixtures.users.student,
    ...overrides,
    id: generateTestId(),
  };
}
```

### Mock Service Layer

```typescript
// mocks/service.mock.ts
export class MockService {
  private responses = new Map<string, any>();
  private calls: Array<{ method: string; args: any[] }> = [];

  when(method: string, response: any) {
    this.responses.set(method, response);
    return this;
  }

  async call(method: string, ...args: any[]) {
    this.calls.push({ method, args });
    return this.responses.get(method);
  }

  verify(method: string) {
    const calls = this.calls.filter(c => c.method === method);
    if (calls.length === 0) {
      throw new Error(`${method} was not called`);
    }
    return calls;
  }
}
```

---

## CI/CD Integration Requirements

### Pre-commit Hooks

```json
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "vitest related --run"
    ]
  }
}
```

### CI Configuration

```yaml
# .github/workflows/test.yml
name: Test Suite

on: [push, pull_request]

jobs:
  unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: pnpm install
      - run: pnpm test:unit --coverage
      - name: Check coverage
        run: |
          if (( $(echo "$coverage < 70" | bc) )); then
            echo "Coverage below 70%"
            exit 1
          fi

  integration:
    runs-on: ubuntu-latest
    needs: unit
    steps:
      - run: pnpm test:integration

  e2e:
    runs-on: ubuntu-latest
    needs: [unit, integration]
    steps:
      - run: pnpm test:e2e
```

### Coverage Thresholds

```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    coverage: {
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 65,
        statements: 70,
      },
      // Per-file thresholds
      perFile: true,
    },
  },
});
```

---

## Code Review Checklist

### Before Submitting for Review

- [ ] All tests pass locally
- [ ] Coverage threshold met (70%+)
- [ ] No console.log or debug statements
- [ ] Tests follow naming conventions
- [ ] AAA pattern used consistently
- [ ] No hardcoded test data
- [ ] Mocks are realistic
- [ ] Tests are independent
- [ ] Performance acceptable (< 5s per suite)

### During Code Review

- [ ] Test names clearly describe behavior
- [ ] Edge cases covered
- [ ] Error cases tested
- [ ] Assertions are specific
- [ ] No test logic duplication
- [ ] Appropriate use of mocks
- [ ] Tests run quickly
- [ ] Documentation updated if needed

---

## Anti-Patterns to Avoid

### Don't Do This

```typescript
// Anti-pattern 1: Logic in tests
it('should calculate correctly', () => {
  const result = calculate(2, 2);
  // Don't calculate expected value in test
  expect(result).toBe(2 * 2 + 1);
});

// Anti-pattern 2: Multiple assertions testing different things
it('should work', () => {
  expect(user.name).toBe('test');
  expect(user.email).toContain('@');
  expect(user.age).toBeGreaterThan(0);
});

// Anti-pattern 3: Over-mocking
it('should work', async () => {
  const mock1 = mock(fn1);
  const mock2 = mock(fn2);
  const mock3 = mock(fn3);
  const mock4 = mock(fn4);
  // Too many mocks means you're testing mocks, not code
});

// Anti-pattern 4: Fragile selectors (E2E)
it('should click button', async () => {
  // Bad: Breaks with CSS changes
  await page.click('.btn-primary.large');

  // Good: Stable selector
  await page.click('[data-testid="submit-button"]');
});
```

---

## Test Metrics and Reporting

### Dashboard Metrics

Track these metrics weekly:

| Metric | Target | Status |
|--------|--------|--------|
| Unit Test Coverage | > 70% | |
| Integration Test Coverage | > 60% | |
| E2E Test Coverage | > 40% | |
| Flaky Test Rate | < 5% | |
| Average Test Duration | < 10 min | |
| Test Execution Success Rate | > 98% | |

### Flaky Test Policy

1. **First occurrence** - File issue, mark as flaky
2. **Second occurrence** - Quarantine test, assign fix
3. **Third occurrence** - Block PR until fixed

---

## Document References

- [Testing Roadmap](./TESTING_2026_ROADMAP.md)
- [ML Testing Guide](./ML_TESTING_GUIDE.md)
- [Coverage Targets](./COVERAGE_TARGETS.md)
- [E2E Test Plan](./E2E_TEST_PLAN.md)

---

**Change History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | QA Team | Initial standards creation |

---

**Next Review**: 2026-02-01
