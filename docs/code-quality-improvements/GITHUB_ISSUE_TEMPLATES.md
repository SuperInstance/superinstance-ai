# GitHub Issue Templates for Code Quality Improvements

This document contains templates for creating GitHub issues to track code quality improvements identified in the analysis.

---

## Template 1: Add JSDoc Comments

```markdown
---
title: "[Documentation] Add JSDoc comments to $FILE_PATH"
labels: documentation, good-first-issue
assignees: @username
---

## Issue Description

This file needs comprehensive JSDoc comments added to all exported functions, classes, and interfaces.

**File**: `$FILE_PATH`

**Current JSDoc Coverage**: $CURRENT_COVERAGE%

**Target Coverage**: 100%

## Examples

See the enhanced version of this file at:
`/docs/code-quality-improvements/backend/$ENHANCED_VERSION`

## Tasks

- [ ] Add JSDoc to all exported functions
- [ ] Add JSDoc to all exported classes
- [ ] Add JSDoc to all exported interfaces
- [ ] Include `@param` tags with descriptions
- [ ] Include `@returns` tags with descriptions
- [ ] Include `@throws` for errors that can be thrown
- [ ] Include `@example` for complex functions
- [ ] Include `@see` for related functions

## Checklist

- [ ] All exports have JSDoc comments
- [ ] Comments follow the template in `/docs/CODE_QUALITY_BEST_PRACTICES.md`
- [ ] Examples are tested and work correctly
- [ ] TypeScript compilation passes
- [ ] No ESLint errors

## Related Documentation

- [Code Quality Best Practices](/docs/CODE_QUALITY_BEST_PRACTICES.md)
- [Code Style Guide](/docs/CODE_STYLE_GUIDE.md)
```

---

## Template 2: Replace `any` Types

```markdown
---
title: "[Type Safety] Replace `any` types in $FILE_PATH"
labels: typescript, type-safety
assignees: @username
---

## Issue Description

This file contains `$ANY_COUNT` instances of the `any` type that should be replaced with proper TypeScript interfaces or types.

**File**: `$FILE_PATH`

**Current `any` count**: $ANY_COUNT

**Target**: 0

## Affected Lines

- Line $LINE_1: `$CONTEXT_1`
- Line $LINE_2: `$CONTEXT_2`
- Line $LINE_3: `$CONTEXT_3`

## Example

**Before**:
```typescript
async function processData(data: any): Promise<any> {
  return data.value;
}
```

**After**:
```typescript
interface DataObject {
  value: string;
}

async function processData(data: unknown): Promise<DataObject> {
  if (isDataObject(data)) {
    return data;
  }
  throw new Error('Invalid data format');
}

function isDataObject(data: unknown): data is DataObject {
  return typeof data === 'object' && data !== null && 'value' in data;
}
```

## Tasks

- [ ] Identify all instances of `any` type
- [ ] Create proper interfaces/types for each instance
- [ ] Add type guards where necessary
- [ ] Replace `any` with proper types
- [ ] Test that changes don't break functionality

## Checklist

- [ ] All `any` types replaced
- [ ] New interfaces/types properly documented
- [ ] Type guards implemented where needed
- [ ] TypeScript strict mode passes
- [ ] All tests pass
```

---

## Template 3: Refactor Long Function

```markdown
---
title: "[Refactoring] Break down long function in $FILE_PATH"
labels: refactoring, code-quality
assignees: @username
---

## Issue Description

The function `$FUNCTION_NAME` is `$CURRENT_LENGTH` lines long, which exceeds our target of 100 lines maximum.

**File**: `$FILE_PATH`
**Function**: `$FUNCTION_NAME`
**Current Length**: `$CURRENT_LENGTH` lines
**Target Length**: < 100 lines

## Proposed Approach

The function should be refactored into smaller, more focused functions:

1. `$HELPER_FUNCTION_1` - Extract logic for $PURPOSE_1
2. `$HELPER_FUNCTION_2` - Extract logic for $PURPOSE_2
3. `$HELPER_FUNCTION_3` - Extract logic for $PURPOSE_3

## Example Structure

**Before**:
```typescript
class RPCHandler {
  private registerBuiltInMethods(): void {
    // 379 lines of method registrations
  }
}
```

**After**:
```typescript
class RPCHandler {
  private registerBuiltInMethods(): void {
    this.registerSystemMethods();
    this.registerSceneMethods();
    this.registerResourceMethods();
  }

  private registerSystemMethods(): void {
    // System methods only
  }

  private registerSceneMethods(): void {
    // Scene methods only
  }

  private registerResourceMethods(): void {
    // Resource methods only
  }
}
```

## Tasks

- [ ] Analyze the function to identify logical sections
- [ ] Extract helper functions for each section
- [ ] Add proper JSDoc to new functions
- [ ] Ensure tests still pass
- [ ] Update documentation if needed

## Checklist

- [ ] Main function under 100 lines
- [ ] Helper functions have clear names
- [ ] Helper functions have JSDoc comments
- [ ] All tests pass
- [ ] No change in functionality
```

---

## Template 4: Eliminate Code Duplication

```markdown
---
title: "[Refactoring] Eliminate code duplication in $DIRECTORY"
labels: refactoring, code-quality
assignees: @username
---

## Issue Description

Code duplication detected in the following files. Similar logic should be extracted into shared utility functions.

**Directory**: `$DIRECTORY`
**Duplication Count**: `$DUPLICATION_COUNT` instances
**Duplication Percentage**: `$DUPLICATION_PERCENTAGE%`

## Duplicated Code

### Pattern 1: $PATTERN_NAME

Found in:
- `$FILE_1` (Line $LINE_1)
- `$FILE_2` (Line $LINE_2)
- `$FILE_3` (Line $LINE_3)

**Code**:
```typescript
// Duplicated code here
```

### Pattern 2: $PATTERN_NAME

Found in:
- `$FILE_4` (Line $LINE_4)
- `$FILE_5` (Line $LINE_5)

**Code**:
```typescript
// Duplicated code here
```

## Proposed Solution

Extract common patterns into shared utility functions:

1. Create `utils/common.ts` with helper functions
2. Replace duplicated code with helper function calls
3. Add proper documentation and tests

## Example

**Before**:
```typescript
// File 1
try {
  await operation();
} catch (error) {
  const message = `Failed to ${operationName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
  console.error(message);
}

// File 2
try {
  await operation();
} catch (error) {
  const message = `Failed to ${operationName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
  console.error(message);
}
```

**After**:
```typescript
// utils/common.ts
export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const message = `Failed to ${operationName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
    console.error(message);
    throw error;
  }
}

// File 1
await withErrorHandling(operation, 'operationName');

// File 2
await withErrorHandling(operation, 'operationName');
```

## Tasks

- [ ] Identify all duplicated patterns
- [ ] Create utility functions for common patterns
- [ ] Replace duplicated code with utility calls
- [ ] Add tests for utility functions
- [ ] Update documentation

## Checklist

- [ ] All duplicated code extracted
- [ ] Utility functions have JSDoc comments
- [ ] Utility functions have tests
- [ ] All tests pass
- [ ] No change in functionality
```

---

## Template 5: Add Error Handling

```markdown
---
title: "[Error Handling] Add proper error handling to $FILE_PATH"
labels: error-handling, code-quality
assignees: @username
---

## Issue Description

This file has async operations and/or risky operations that lack proper error handling.

**File**: `$FILE_PATH`
**Functions needing error handling**: `$FUNCTION_COUNT`

## Functions Without Error Handling

1. **$FUNCTION_1** (Line $LINE_1)
   - Current: No error handling
   - Risk: `$RISK_1`

2. **$FUNCTION_2** (Line $LINE_2)
   - Current: Generic catch-all
   - Risk: `$RISK_2`

## Example

**Before**:
```typescript
async function fetchData(url: string): Promise<Data> {
  const response = await fetch(url);
  return response.json();
}
```

**After**:
```typescript
async function fetchData(url: string): Promise<Data> {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new NetworkError(
        `HTTP ${response.status}: ${response.statusText}`,
        { url, status: response.status }
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof NetworkError) {
      throw error;
    }
    throw new DataFetchError(`Failed to fetch data from ${url}`, { cause: error });
  }
}
```

## Error Types to Use

- `NetworkError`: For network-related failures
- `ValidationError`: For invalid input data
- `DatabaseError`: For database operations
- `AuthenticationError`: For auth failures
- `NotFoundError`: For missing resources

## Tasks

- [ ] Identify all functions needing error handling
- [ ] Create appropriate error types
- [ ] Add try-catch blocks
- [ ] Add specific error handling for each error type
- [ ] Add error logging
- [ ] Update tests to cover error cases

## Checklist

- [ ] All async functions have error handling
- [ ] Specific error types used
- [ ] Error messages are descriptive
- [ ] Error logging in place
- [ ] Tests cover error cases
```

---

## Template 6: Add Unit Tests

```markdown
---
title: "[Testing] Add unit tests for $FILE_PATH"
labels: testing, code-coverage
assignees: @username
---

## Issue Description

This file lacks comprehensive unit tests.

**File**: `$FILE_PATH`
**Current Test Coverage**: `$CURRENT_COVERAGE%`
**Target Coverage**: 80%+

## Functions to Test

1. **$FUNCTION_1**
   - Lines: $LINES_1
   - Complexity: $COMPLEXITY_1
   - Test cases needed:
     - [ ] Happy path
     - [ ] Edge case 1
     - [ ] Edge case 2
     - [ ] Error handling

2. **$FUNCTION_2**
   - Lines: $LINES_2
   - Complexity: $COMPLEXITY_2
   - Test cases needed:
     - [ ] Happy path
     - [ ] Edge case 1
     - [ ] Error handling

## Test Structure

```typescript
describe('$FILE_BASENAME', () => {
  describe('$FUNCTION_1', () => {
    it('should $EXPECTED_BEHAVIOR', async () => {
      // Arrange
      const input = {};

      // Act
      const result = await $FUNCTION_1(input);

      // Assert
      expect(result).toEqual($EXPECTED_RESULT);
    });

    it('should throw ValidationError when $CONDITION', async () => {
      // Arrange
      const input = {};

      // Act & Assert
      await expect($FUNCTION_1(input))
        .rejects.toThrow(ValidationError);
    });
  });
});
```

## Tasks

- [ ] Create test file: `$FILE_PATH.test.ts`
- [ ] Add tests for all exported functions
- [ ] Add tests for edge cases
- [ ] Add tests for error handling
- [ ] Achieve 80%+ coverage
- [ ] All tests pass

## Checklist

- [ ] Test file created
- [ ] All functions tested
- [ ] Edge cases covered
- [ ] Error cases covered
- [ ] Coverage target met
- [ ] All tests pass
```

---

## Usage Instructions

1. Copy the appropriate template for the issue you're creating
2. Replace the `$PLACEHOLDER` values with actual information
3. Assign to appropriate team member
4. Add appropriate labels
5. Link to related issues or pull requests

## Labels to Use

- `documentation`: For JSDoc and documentation issues
- `typescript`: For type-related issues
- `refactoring`: For code restructuring
- `error-handling`: For error handling improvements
- `testing`: For test-related issues
- `good-first-issue`: For simpler issues suitable for newcomers
- `priority-high`: For urgent issues
- `priority-medium`: For important but not urgent issues
- `priority-low`: For nice-to-have improvements
