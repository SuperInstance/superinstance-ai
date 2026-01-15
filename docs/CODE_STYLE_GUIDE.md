# SuperInstance.AI - Code Style Guide

**Version**: 1.0.0
**Last Updated**: 2026-01-15
**Purpose**: Establish consistent coding style across the SuperInstance.AI project

---

## Table of Contents

1. [Fundamental Principles](#fundamental-principles)
2. [TypeScript Style](#typescript-style)
3. [Formatting Rules](#formatting-rules)
4. [Naming Conventions](#naming-conventions)
5. [Code Organization](#code-organization)
6. [Comment Style](#comment-style)
7. [Specific Patterns](#specific-patterns)

---

## Fundamental Principles

### 1. Clarity Over Cleverness

```typescript
// GOOD: Clear and straightforward
const isActive = user.status === 'active' && user.lastLogin > thirtyDaysAgo;

// BAD: Clever but confusing
const a = user.s === 'a' && user.l > t;
```

### 2. Explicit Over Implicit

```typescript
// GOOD: Explicit type
function getUser(id: string): Promise<User> {
  return database.findUserById(id);
}

// BAD: Implicit type (acceptable for simple cases)
function getUser(id) {
  return database.findUserById(id);
}
```

### 3. Fail Fast

```typescript
// GOOD: Validate inputs early
function processUser(data: unknown): User {
  if (!isValidUserData(data)) {
    throw new ValidationError('Invalid user data');
  }
  return createUser(data);
}

// BAD: Validate late
function processUser(data: unknown): User {
  const user = createUser(data);
  if (!isValidUserData(user)) {
    throw new ValidationError('Invalid user data');
  }
  return user;
}
```

---

## TypeScript Style

### Type Annotations

```typescript
// GOOD: Explicit return types for exported functions
export function calculateTotal(items: Item[]): number {
  return items.reduce((sum, item) => sum + item.price, 0);
}

// GOOD: Type inference for simple cases
const total = calculateTotal(items);

// GOOD: Explicit types for complex returns
export async function fetchUserData(
  userId: string
): Promise<{ user: User; posts: Post[] } | null> {
  // Implementation
}
```

### Interface vs Type

```typescript
// GOOD: Use interface for object shapes
interface User {
  id: string;
  name: string;
  email: string;
}

// GOOD: Use type for unions and aliases
type Status = 'pending' | 'active' | 'completed';
type ID = string;

// GOOD: Use type for utility types
type PartialUser = Partial<User>;
type UserUpdate = Omit<User, 'id'>;
```

### Generics

```typescript
// GOOD: Descriptive generic names
function mapItems<T, U>(
  items: T[],
  mapper: (item: T) => U
): U[] {
  return items.map(mapper);
}

// GOOD: Generic constraints
function getValue<T extends object, K extends keyof T>(
  obj: T,
  key: K
): T[K] {
  return obj[key];
}
```

---

## Formatting Rules

### Indentation and Spacing

```typescript
// GOOD: 2-space indentation
export class UserService {
  private users: Map<string, User> = new Map();

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }
}

// GOOD: Consistent spacing around operators
const result = a + b * c;
const isValid = value !== null && value !== undefined;

// GOOD: Spacing in function signatures
function functionName(param1: string, param2: number): boolean {
  // Implementation
}
```

### Line Length

```typescript
// GOOD: Lines under 100 characters
const result = await fetchUserData(userId);

// BAD: Lines over 100 characters (when avoidable)
const result = await fetchUserDataAndRelatedPostsAndCommentsAndLikesAndOtherMetadata(userId);

// GOOD: Break long lines
const result = await fetchUserData(
  userId,
  { includePosts: true, includeComments: true }
);
```

### Blank Lines

```typescript
// GOOD: One blank line between logical sections
export class Example {
  private value: string;

  constructor(value: string) {
    this.value = value;
  }

  getValue(): string {
    return this.value;
  }

  setValue(value: string): void {
    this.value = value;
  }
}
```

---

## Naming Conventions

### Variables and Functions

```typescript
// GOOD: Descriptive camelCase names
const userEmailAddress = 'user@example.com';
const isActiveSubscription = true;

function getUserById(userId: string): Promise<User> {
  // Implementation
}

// BAD: Abbreviations and unclear names
const uea = 'user@example.com';
const actSub = true;

function getUsr(id: string): Promise<User> {
  // Implementation
}
```

### Boolean Variables

```typescript
// GOOD: Prefix with is/has/can/should
const isActive = true;
const hasPermission = false;
const canEdit = true;
const shouldUpdate = false;

// BAD: Ambiguous boolean names
const active = true;
const permission = false;
```

### Constants

```typescript
// GOOD: SCREAMING_SNAKE_CASE for constants
const MAX_RETRY_COUNT = 3;
const DEFAULT_TIMEOUT = 5000;
const API_BASE_URL = 'https://api.example.com';

// GOOD: camelCase for constant objects (frozen)
const config = Object.freeze({
  apiVersion: 'v1',
  timeout: 5000,
});

// BAD: Inconsistent casing
const max_retry_count = 3;
const ApiBaseUrl = 'https://api.example.com';
```

### Classes and Interfaces

```typescript
// GOOD: PascalCase for classes and interfaces
class UserService {}
interface UserRepository {}
type UserRole = 'admin' | 'user';

// BAD: Inconsistent casing
class userService {}
interface user_repository {}
```

### Private Members

```typescript
// GOOD: Underscore prefix for private members
class Example {
  private _internalState: State;
  private _helper(): void {}

  // GOOD: Private fields with # syntax (ES2022)
  #privateField: string;
  #privateMethod(): void {}
}
```

---

## Code Organization

### File Structure

```typescript
// GOOD: Consistent file organization
// 1. Imports
import { ExternalClass } from 'external-package';
import { InternalClass } from './internal';

// 2. Type definitions
interface LocalType {}
type LocalAlias = string;

// 3. Constants
const CONSTANT_VALUE = 'value';

// 4. Class/function implementation
export class MainClass {
  // Public methods
  publicMethod(): void {}

  // Protected methods
  protected protectedMethod(): void {}

  // Private methods
  private privateMethod(): void {}
}

// 5. Exports
export { LocalType, LocalAlias };
```

### Import Order

```typescript
// GOOD: Grouped and ordered imports
// 1. Node.js built-ins
import { createServer } from 'http';
import { promises as fs } from 'fs';

// 2. External dependencies
import express from 'express';
import { injectable } from 'inversify';

// 3. Internal imports (other packages)
import { SomeType } from '@superinstance/shared';

// 4. Relative imports
import { helper } from './utils';
import { CONSTANT } from './constants';
```

### Class Organization

```typescript
// GOOD: Logical class member ordering
export class UserService {
  // 1. Public static properties
  public static readonly DEFAULT_PAGE_SIZE = 20;

  // 2. Public properties
  public totalCount: number = 0;

  // 3. Protected properties
  protected cache: Map<string, User> = new Map();

  // 4. Private properties
  private database: Database;

  // 5. Constructor
  constructor(database: Database) {
    this.database = database;
  }

  // 6. Public methods
  public async getUser(id: string): Promise<User> {
    // Implementation
  }

  // 7. Protected methods
  protected validateUser(user: User): boolean {
    // Implementation
  }

  // 8. Private methods
  private async fetchFromDatabase(id: string): Promise<User | null> {
    // Implementation
  }
}
```

---

## Comment Style

### JSDoc Comments

```typescript
// GOOD: Comprehensive JSDoc
/**
 * Calculate the total price of items in a shopping cart.
 *
 * This function sums the prices of all items, applying any discounts
 * and tax rates configured for the store.
 *
 * @param items - Array of cart items to calculate total for
 * @param options - Configuration options for calculation
 * @param options.applyDiscount - Whether to apply discounts (default: true)
 * @param options.includeTax - Whether to include tax (default: true)
 * @returns The total price including discounts and tax
 *
 * @throws {ValidationError} If any item has invalid data
 *
 * @example
 * ```typescript
 * const total = calculateCartTotal(items, {
 *   applyDiscount: true,
 *   includeTax: true
 * });
 * console.log(`Total: $${total.toFixed(2)}`);
 * ```
 *
 * @see {@link applyDiscount} for discount calculation logic
 * @since 1.0.0
 */
export function calculateCartTotal(
  items: CartItem[],
  options?: { applyDiscount?: boolean; includeTax?: boolean }
): number {
  // Implementation
}
```

### Inline Comments

```typescript
// GOOD: Comment explains "why", not "what"
// Use exponential backoff to avoid overwhelming the server
const delay = Math.min(1000 * Math.pow(2, retryCount), 30000);

// BAD: Comment states the obvious
// Increment retry count
retryCount++;
```

### TODO Comments

```typescript
// GOOD: Detailed TODO comments
// TODO[johndoe]: Implement proper error handling for edge cases
// Reference: https://github.com/organization/repo/issues/123

// TODO: Add caching for better performance
// Current complexity: O(n), target: O(1) with cache

// FIXME: Temporary workaround for race condition
// Remove after upgrading to library v2.0
```

---

## Specific Patterns

### Async/Await

```typescript
// GOOD: Use async/await for clarity
async function fetchUserData(userId: string): Promise<User> {
  const user = await database.findUser(userId);
  const posts = await database.findPosts(userId);
  return { ...user, posts };
}

// GOOD: Promise.all for parallel operations
async function fetchUserData(userId: string): Promise<User> {
  const [user, posts] = await Promise.all([
    database.findUser(userId),
    database.findPosts(userId),
  ]);
  return { ...user, posts };
}

// BAD: Mixing promises and async/await
async function fetchUserData(userId: string): Promise<User> {
  return database.findUser(userId).then(user => {
    return database.findPosts(userId).then(posts => {
      return { ...user, posts };
    });
  });
}
```

### Error Handling

```typescript
// GOOD: Specific error types
async function processData(data: string): Promise<Result> {
  try {
    const parsed = JSON.parse(data);
    return validateAndProcess(parsed);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ValidationError('Invalid JSON format');
    }
    throw new ProcessingError('Failed to process data', { cause: error });
  }
}

// GOOD: Error type guards
function isError(error: unknown): error is Error {
  return error instanceof Error;
}

async function safeOperation(): Promise<void> {
  try {
    await riskyOperation();
  } catch (error) {
    if (isError(error)) {
      console.error('Error:', error.message);
    } else {
      console.error('Unknown error:', error);
    }
  }
}
```

### Conditional Logic

```typescript
// GOOD: Early returns for clarity
function processValue(value: number | null): string {
  if (value === null) {
    return 'default';
  }
  if (value < 0) {
    return 'negative';
  }
  if (value === 0) {
    return 'zero';
  }
  return 'positive';
}

// BAD: Deep nesting
function processValue(value: number | null): string {
  if (value !== null) {
    if (value < 0) {
      return 'negative';
    } else {
      if (value === 0) {
        return 'zero';
      } else {
        return 'positive';
      }
    }
  } else {
    return 'default';
  }
}
```

### Object Manipulation

```typescript
// GOOD: Spread operator for immutability
const updatedUser = {
  ...existingUser,
  name: 'New Name',
  email: 'new@example.com',
};

// GOOD: Destructuring for clarity
function processUser(user: User) {
  const { id, name, email } = user;
  console.log(`User ${id}: ${name} (${email})`);
}

// GOOD: Optional chaining
const city = user?.address?.city ?? 'Unknown';
```

### Array Operations

```typescript
// GOOD: Functional array methods
const activeUsers = users
  .filter(user => user.isActive)
  .map(user => ({ id: user.id, name: user.name }))
  .sort((a, b) => a.name.localeCompare(b.name));

// GOOD: Early termination with find
const admin = users.find(user => user.role === 'admin');

// GOOD: Reduce for accumulation
const total = items.reduce((sum, item) => sum + item.price, 0);
```

---

## Quick Reference

### Do's and Don'ts

| DO | DON'T |
|-----|--------|
| Use descriptive names | Use abbreviations |
| Add JSDoc to exports | Leave APIs undocumented |
| Handle errors explicitly | Use generic catch-all |
| Use TypeScript strict mode | Use `any` type |
| Follow import order | Mix import styles |
| Keep functions short | Write 100+ line functions |
| Early return | Deep nesting |
| Use const/by default | Use var |
| Use === for equality | Use == |
| Comment "why" | Comment "what" |

---

**Document Version**: 1.0.0
**Last Updated**: 2026-01-15
**Next Review**: 2026-02-01
